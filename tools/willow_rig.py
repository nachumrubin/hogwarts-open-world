"""Rig the supplied Meshy willow. Run python3 tools/willow_rig.py source.glb."""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from creature_rigs import source, smooth

# Coordinates in the uploaded model, before planting the roots and scaling to metres.
ORIGIN = np.array([.175, -.814, -.045])
SCALE = 12
# Shoulder, fork and the main striking switch on each side of the two trunks.
LIMBS = [
    ((.035, -.208, .025), (-.30, -.191, .042), (-.537, .659, -.079)),
    ((.147, -.152, .081), (.555, -.073, .216), (.816, .629, .451)),
    ((.155, -.048, -.21), (-.179, .086, -.264), (-.241, .892, -.481)),
    ((.271, -.084, -.07), (.452, .135, .029), (.5, .805, -.124)),
]


def rig(points, faces):
    # Weld UV seams for the solve only. Use paths over the bark to keep crossing
    # branches on separate bones even where they nearly touch in space.
    p, remap = np.unique(points.round(5), axis=0, return_inverse=True)
    remap = remap.ravel()
    tri = remap[faces]
    a, b = tri.ravel(), tri[:, [1, 2, 0]].ravel()
    edges = coo_matrix((np.ones(len(a)), (a, b)), shape=(len(p),) * 2).tocsr()
    edges = edges + edges.T
    edges.data[:] = 1
    graph = edges.copy()
    i, j = graph.nonzero()
    graph.data[:] = np.linalg.norm(p[i] - p[j], axis=1)
    nearest = cKDTree(p)
    bones = {}
    seeds = []

    def joint(name, parent, position, anchors):
        bones[name] = (parent, np.array(position))
        seeds.append(nearest.query(anchors)[1])

    joint("Roots", None, ORIGIN, p[p[:, 1] < -.55])
    joint("Trunk", "Roots", [.21, -.54, -.043], [
        [.10, -.34, -.09], [.28, -.35, -.01], [.11, -.23, .01],
        [.235, -.2, -.14], [.27, -.10, -.055], [.13, -.06, -.19],
    ])
    for k, (shoulder, fork, tip) in enumerate(LIMBS):
        delta = np.subtract(fork, shoulder)
        joint(f"Bough{k}", "Trunk", shoulder, [shoulder + t * delta for t in (.29, .5, .72)])
        joint(f"Fan{k}", f"Bough{k}", fork, [fork, np.add(fork, [0, .084, 0]), tip])

    # A cut across the crown isolates the thin switches. Assign each by its
    # attachment on the surface, then taper from the parent into its own bend.
    dist = np.array([dijkstra(graph, indices=ids, min_only=True) for ids in seeds])
    weights = np.eye(len(bones))[dist.argmin(axis=0)]
    cut = np.flatnonzero(p[:, 1] > .29)
    count, labels = connected_components(edges[cut][:, cut])
    tips = {}
    for n in range(count):
        ids = cut[labels == n]
        top = ids[p[ids, 1].argmax()]
        if p[top, 1] < .395:
            continue
        start = ids[p[ids, 1].argmin()]
        k = dist[3::2, start].argmin()
        pivot = p[start]
        fan = f"Fan{k}"
        name = f"Switch{n}"
        bones[name] = (fan, pivot)
        weights[ids] = 0
        weights[ids, 3 + 2*k] = 1
        weights = np.pad(weights, ((0, 0), (0, 1)))
        bend = smooth(p[ids, 1], pivot[1], pivot[1] + .19)
        weights[ids, -1] = bend
        weights[ids, 3 + 2*k] -= bend
        if np.linalg.norm(p[top] - LIMBS[k][2]) < .005:
            tips[fan] = (name, (p[top] - pivot) * SCALE)
    # The source includes one detached sliver of the front right switch.
    # Give it its neighbour's weights instead of pinning it to the ground.
    loose = ~np.isfinite(dist.min(axis=0))
    attached = np.flatnonzero(~loose)
    weights[loose] = weights[attached[cKDTree(p[attached]).query(p[loose])[1]]]
    assert len(tips) == 4
    avg = edges.multiply(1 / edges.sum(axis=1)).tocsr()
    for _ in range(4):
        weights = .46 * weights + .54 * (avg @ weights)
    indices = (-weights).argsort(axis=1)[:, :4]
    weights = np.take_along_axis(weights, indices, axis=1)
    weights /= weights.sum(axis=1, keepdims=True)
    assert np.isfinite(weights).all()
    return bones, tips, indices[remap].astype('u1'), weights[remap].astype('f')


def build(path):
    doc, view, faces, (points, _, _) = source(path)
    assert len(faces) == 8068 and len(points) == 8542, 'Expected the textured Meshy willow'
    bones, tips, joints, weights = rig(points, faces)
    data = bytearray()
    views = []

    def store(raw):
        views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(raw)))
        data.extend(raw)
        data.extend(bytes(-len(data) % 4))
        return len(views)-1

    def attribute(array, kind, bounds=False):
        a = np.asarray(array)
        acc = dict(bufferView=store(a.tobytes()), count=len(a),
                   componentType=5121 if a.dtype == np.uint8 else 5126, type=kind)
        if bounds:
            acc.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        doc["accessors"].append(acc)
        return len(doc["accessors"])-1

    # Retain the original UVs, normals, tangents and base colour. Reduce the
    # supporting PBR maps for mobile without introducing external texture files.
    for i, original in enumerate(doc["bufferViews"]):
        raw = view(i)
        if i in (5, 6):
            img = Image.open(io.BytesIO(raw)).convert("RGB")
            img.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
            out = io.BytesIO()
            img.save(out, format="JPEG", quality=91, subsampling=0)
            raw = out.getvalue()
            doc["images"][i-4]["mimeType"] = "image/jpeg"
        store(raw)
    doc["bufferViews"] = views
    prim = doc["meshes"][0]["primitives"][0]
    vertices = ((points - ORIGIN) * SCALE).astype("f")
    pos = doc["accessors"][prim["attributes"]["POSITION"]]
    start = views[pos["bufferView"]]["byteOffset"]
    data[start:start + vertices.nbytes] = vertices.tobytes()
    pos.update(min=vertices.min(0).tolist(), max=vertices.max(0).tolist())
    prim["attributes"].update(JOINTS_0=attribute(joints, "VEC4"), WEIGHTS_0=attribute(weights, "VEC4"))

    nodes = [dict(name="WillowBark", mesh=0, skin=0)]
    doc.update(nodes=nodes, scenes=[dict(nodes=[0, 1])], animations=[])
    ids = {name: i for i, name in enumerate(bones, 1)}
    inverse = []
    for name, (parent, pivot) in bones.items():
        base = ORIGIN
        if parent:
            base = bones[parent][1]
            nodes[ids[parent]].setdefault("children", []).append(ids[name])
        nodes.append(dict(name=name, translation=((pivot-base)*SCALE).tolist()))
        if name in tips:
            switch, tip = tips[name]
            nodes[-1]["extras"] = dict(switch=switch, end=tip.tolist())
        matrix = np.eye(4)
        matrix[3, :3] = (ORIGIN-pivot)*SCALE
        inverse.append(matrix)
    doc["skins"] = [dict(joints=list(ids.values()), skeleton=1,
                         inverseBindMatrices=attribute(np.array(inverse, 'f'), "MAT4"))]

    # Two portable clips. In the game a player-directed swing overlays Wind.
    for clip, duration in [("Wind", 6.), ("Slam", 2.4)]:
        track = dict(name=clip, samplers=[], channels=[])
        doc["animations"].append(track)
        time = np.linspace(0, duration, 61, dtype='f')
        timeline = attribute(time[:, None], "SCALAR", True)
        for name, i in ids.items():
            if name == "Roots":
                continue
            phase = 2*np.pi*time/duration
            amp = .013 if name == "Trunk" else .032 if i <= 10 else .085
            angles = np.array([amp*np.sin(phase+i), amp*.52*np.sin(phase*2+i),
                               amp*np.cos(phase*2-i)]).T
            if clip == "Slam":
                delay = .09 if name.startswith("Switch") else 0
                t = time-delay
                strike = (-.5*smooth(t, 0, .68) + 1.55*smooth(t, .68, 1.1)
                          - .20*smooth(t, 1.12, 1.29) - .85*smooth(t, 1.36, 2.28))
                amount = {"Trunk": .095, "Bough1": .71, "Fan1": .94}.get(name, 0)
                if bones[name][0] == "Fan1":
                    amount = .27
                angles[:, 2] -= amount*strike
                angles[:, 0] += amount*.43*strike
            quat = Rotation.from_euler("xyz", angles).as_quat().astype("f")
            track["channels"].append(dict(sampler=len(track["samplers"]), target=dict(node=i, path="rotation")))
            track["samplers"].append(dict(input=timeline, output=attribute(quat, "VEC4")))
    doc["buffers"] = [dict(byteLength=len(data))]
    meta = json.dumps(doc, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    header = struct.pack('<4s4I', b'glTF', 2, len(meta)+len(data)+28, len(meta), 0x4E4F534A)
    dest = Path('public/creatures/willow.glb')
    dest.write_bytes(header + meta + struct.pack('<2I', len(data), 0x004E4942) + data)
    print(dest, len(bones), 'bones', dest.stat().st_size, 'bytes')


if __name__ == "__main__":
    build(sys.argv[1])
