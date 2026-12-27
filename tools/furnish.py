"""Slim a Meshy GLB for the game: levels of detail, small JPEG textures, metres, and bones if it needs them.

  python3 -I tools/furnish.py KIND MODEL.glb public/castle/KIND.glb

KIND is one of those below. Needs numpy and Pillow, and node for the simplifying.
Each level of detail is a mesh named L0, L1 and so on, with one material.
"""
import io, json, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# size: metres along `axis`. base: whether it stands on the ground or is measured from its middle.
KINDS = {
    "platter": dict(size=0.36, axis=0, levels=[5000, 1300, 520], picture=1024),
    "breakfast": dict(size=0.42, axis=0, levels=[6000, 1500, 600], picture=1024),
    "pancakes": dict(size=0.34, axis=0, levels=[5000, 1200, 480], picture=1024),
    "knight": dict(size=2.02, axis=1, levels=[15000, 4500, 1100], picture=1024, lift=(0.42, 0)),
    "clatter": dict(size=1.45, axis=1, levels=[], picture=2048, normal=1024, lift=(0.9, 3), bones=True),
}
# The jester's joints, in his own units, given for his left. The last figure is how far a bone's flesh reaches.
BONES = [("Hips", None, (0, -.16, -.01), (0, -.02, -.01), .21), ("Spine", "Hips", (0, -.02, -.01), (0, .2, -.01), .22), ("Chest", "Spine", (0, .2, -.01), (0, .47, -.02), .2),
         ("Neck", "Chest", (0, .49, -.02), (0, .57, -.01), .09), ("Head", "Neck", (0, .57, -.01), (0, .84, 0), .2)]
for s, e in ((1, "L"), (-1, "R")):
    BONES += [("Arm" + e, "Chest", (s * .165, .46, -.02), (s * .345, .21, -.02), .085), ("Forearm" + e, "Arm" + e, (s * .345, .21, -.02), (s * .475, .02, .02), .08), ("Hand" + e, "Forearm" + e, (s * .475, .02, .02), (s * .56, -.09, .05), .06),
              ("Thigh" + e, "Hips", (s * .095, -.2, 0), (s * .115, -.52, 0), .12), ("Shin" + e, "Thigh" + e, (s * .115, -.52, 0), (s * .135, -.83, -.02), .08), ("Foot" + e, "Shin" + e, (s * .135, -.83, -.02), (s * .165, -.91, .14), .08)]

# His face, in the same units: the lash lines, the irises, and the line under his upper teeth where the mouth parts.
FACE = {"upper": [[(.0265, .671), (.034, .6755), (.045, .6782), (.055, .6762), (.061, .6725), (.066, .669)], [(-.065, .6705), (-.058, .6755), (-.047, .6782), (-.036, .677), (-.028, .673), (-.023, .670)]],
        "lower": [[(.0265, .671), (.034, .6665), (.045, .6653), (.055, .6663), (.061, .6677), (.066, .669)], [(-.065, .6705), (-.058, .6672), (-.047, .665), (-.036, .6653), (-.028, .668), (-.023, .670)]],
        "iris": [(.0452, .6712), (-.0455, .6712)], "lips": [(-.046, .6017), (-.036, .5945), (-.02, .5892), (0, .5872), (.02, .5892), (.036, .5945), (.047, .602)]}

kind, source, target = sys.argv[1:4]; K = KINDS[kind]
raw = open(source, "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); blob = raw[28 + n:]
def read(i):
    a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    t = np.dtype({5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]); step = v.get("byteStride") or c * t.itemsize; o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    return np.stack([np.frombuffer(blob, t, a["count"], o + k * t.itemsize) for k in range(c)], 1) if step == c * t.itemsize == t.itemsize else np.ndarray((a["count"], c), t, blob, o, (step, t.itemsize)).copy()
prim = doc["meshes"][0]["primitives"][0]
P, N, UV = (read(prim["attributes"][k]).astype("<f4") for k in ("POSITION", "NORMAL", "TEXCOORD_0")); F = read(prim["indices"]).astype("<u4").ravel()

def weigh():
    """Each point goes with the bones it lies closest to, measured in the thickness of each."""
    D = []
    for name, _, a, b, r in BONES:
        a, b = np.array(a), np.array(b); t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        d = np.linalg.norm(P - (a + t[:, None] * (b - a)), axis=1) / r
        x, y = P[:, 0] * (-1 if name.endswith("R") else 1), P[:, 1]
        if name[-1] in "LR": d = d + 60 * np.clip(-x - .0, 0, 1)
        if name.startswith(("Forearm", "Hand")): d = d + 30 * np.clip(.255 - x, 0, 1)        # the coat's side is not his arm
        if name.startswith("Arm"): d = d + 25 * np.clip(.165 - x, 0, 1) + 25 * np.clip(.1 - y, 0, 1)
        if name.startswith(("Thigh", "Shin", "Foot")): d = d + 30 * np.clip(y + .3, 0, 1)      # nor are its skirts his legs
        if name in ("Hips", "Spine", "Chest"): d = d + 40 * np.clip(np.abs(x) - (.3 if y.mean() > 9 else .275), 0, 1)
        if name == "Head": d = d - 3 * np.clip(y - .58, 0, .2)
        if name == "Chest": d = d + 30 * np.clip(y - .56, 0, 1)
        D.append(d)
    W = 1 / np.maximum(np.stack(D, 1), .05) ** 7; return W / W.sum(1, keepdims=True)
def strongest(W):
    J = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, J, 1); w /= w.sum(1, keepdims=True)
    w = np.where(w < .03, 0, w); return J.astype("u1"), (w / w.sum(1, keepdims=True)).astype("<f4")
scale = K["size"] / np.ptp(P[:, K["axis"]]); base = np.array([0 if K.get("bones") else (P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), 0 if K.get("bones") else (P[:, 2].min() + P[:, 2].max()) / 2])
Q = ((P - base) * scale).astype("<f4")
if K.get("bones"):
    from face import face
    mm = lambda q: [[(x - base[0]) * scale * 1000, (y - base[1]) * scale * 1000] for x, y in q]
    def deep(x, y): # how far forward the skin is at a point of the front view
        t = P[F.reshape(-1, 3)]; a, b, c = t[:, 0], t[:, 1], t[:, 2]; k = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); k = np.where(np.abs(k) < 1e-14, 1e-14, k)
        u = ((x - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (y - a[:, 1])) / k; v = ((b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (x - a[:, 0]) * (b[:, 1] - a[:, 1])) / k; hit = (u >= 0) & (v >= 0) & (u + v <= 1)
        return float((a[:, 2] + u * (b[:, 2] - a[:, 2]) + v * (c[:, 2] - a[:, 2]))[hit].max() - base[2]) * scale * 1000
    who = dict(eyelids=[dict(upper=mm(FACE["upper"][i]), lower=mm(FACE["lower"][i]), iris=mm(FACE["iris"][i:i + 1])[0], depth=deep(*FACE["iris"][i]), tilt=.15) for i in (0, 1)], lips=mm(FACE["lips"]), lipfront=deep(0, .585), front=deep(.045, .671) - 34, chinline=mm([(0, .553)])[0][1], hinge=[mm([(0, .64)])[0][1], 5], teeth=-14, cavity=24, hollow=15)
    LOOK = face(who, F.reshape(-1, 3).astype(int), Q.astype(float), N.astype(float), UV.astype(float), weigh(), np.zeros((len(Q), 4)))
    Q, N, UV = (LOOK[k].astype("<f4") for k in ("P", "N", "UV")); N /= np.maximum(1e-6, np.linalg.norm(N, axis=1, keepdims=True)); JOINT, WEIGHT = strongest(LOOK["G"]); LEVELS = [LOOK["F"].astype("<u4").ravel()]

if K["levels"]:
    with tempfile.TemporaryDirectory() as d:
        Q.tofile(d + "/p"); np.hstack([N, UV]).astype("<f4").tofile(d + "/a"); F.tofile(d + "/i")
        subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "lods.mjs"), d, *map(str, K["levels"])], check=True)
        LEVELS = [np.fromfile(f"{d}/o{i}", "<u4") for i in range(len(K["levels"]))]

out, views, accessors = bytearray(), [], []
def view(b, t=None):
    while len(out) % 4: out.append(0)
    views.append({"buffer": 0, "byteOffset": len(out), "byteLength": len(b), **({"target": t} if t else {})}); out.extend(b); return len(views) - 1
def accessor(a, kind_, t=34962):
    c = {"<f4": 5126, "<u2": 5123, "<u4": 5125, "|u1": 5121}[a.dtype.str]
    accessors.append({"bufferView": view(a.tobytes(), t), "componentType": c, "count": len(a), "type": kind_, **({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if kind_ == "VEC3" else {})}); return len(accessors) - 1
def picture(ref, size, lift=None):
    v = doc["bufferViews"][doc["images"][doc["textures"][ref["index"]]["source"]]["bufferView"]]; o = v.get("byteOffset", 0)
    im = Image.open(io.BytesIO(blob[o:o + v["byteLength"]])).convert("RGB").resize((size, size), Image.LANCZOS)
    if lift: a = np.asarray(im).astype(float) * lift[0] + lift[1]; im = Image.fromarray((255 * (1 - np.exp(-a / 255 * 1.15)) / (1 - np.exp(-1.15))).clip(0, 255).astype("u1"))
    global FLAT; FLAT = im.resize((256, 256), Image.BOX) if not K.get("bones") else None
    f = io.BytesIO(); im.save(f, "JPEG", quality=86, optimize=True); return {"bufferView": view(f.getvalue()), "mimeType": "image/jpeg"}
m = doc["materials"][0]; images = [picture(m["pbrMetallicRoughness"]["baseColorTexture"], K["picture"], K.get("lift"))]
if K.get("normal"): images.append(picture(m["normalTexture"], K["normal"]))
meshes = []
for i, f in enumerate(LEVELS):
    keep, f = np.unique(f, return_inverse=True); f = f.ravel().astype("<u2" if len(keep) < 65536 else "<u4"); at = {"POSITION": accessor(Q[keep], "VEC3"), "NORMAL": accessor(N[keep], "VEC3"), "TEXCOORD_0": accessor(UV[keep], "VEC2")}
    if i == 2: # Too coarse for the picture, so each corner carries its own colour.
        im = np.asarray(FLAT).astype(float) / 255; h = len(im); q = im[(UV[keep][:, 1] % 1 * h).astype(int) % h, (UV[keep][:, 0] % 1 * h).astype(int) % h]
        at["COLOR_0"] = accessor((q ** 2.2).astype("<f4"), "VEC3")
    if K.get("bones"): at.update(JOINTS_0=accessor(JOINT[keep], "VEC4"), WEIGHTS_0=accessor(WEIGHT[keep], "VEC4"))
    more, about = {}, {}
    if K.get("bones"): # the inside of the lips is dark
        at["COLOR_0"] = accessor(np.where(LOOK["dye"][keep][:, :1] > 128, [[.09, .012, .012]], [[1., 1, 1]]).astype("<f4"), "VEC3")
        more["targets"] = [{"POSITION": accessor(LOOK[k][keep].astype("<f4"), "VEC3")} for k in ("blink", "open")]; about["extras"] = {"targetNames": ["blink", "open"]}
    meshes.append({"name": f"L{i}", "primitives": [{"attributes": at, "indices": accessor(f, "SCALAR", 34963), "material": 0, **more}], **about}); print(kind, "level", i, len(f) // 3)
nodes = [{"name": q["name"], "mesh": i, **({"skin": 0} if K.get("bones") else {})} for i, q in enumerate(meshes)]; g = {"asset": {"version": "2.0"}, "scene": 0, "nodes": nodes, "meshes": meshes}; roots = list(range(len(nodes)))
if K.get("bones"):
    first = len(nodes); names = [b[0] for b in BONES]; at = [(np.array(b[2]) - base) * scale for b in BONES]
    for k, (name, parent, *_) in enumerate(BONES):
        q = names.index(parent) if parent else None; nodes.append({"name": name, "translation": [float(v) for v in at[k] - (at[q] if parent else 0)], "children": [first + j for j, b in enumerate(BONES) if b[1] == name]})
        if not nodes[-1]["children"]: del nodes[-1]["children"]
    # Eyes, teeth and tongue ride on the head.
    head = first + names.index("Head"); origin = at[names.index("Head")]
    for part, names_ in (("eyes", []), ("mouth", ["open", "tongue"])):
        q = LOOK[part]; p, f = (q["P"] - origin).astype("<f4"), q["F"].astype(int); n_ = np.zeros((len(p), 3)); c_ = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
        for k in range(3): np.add.at(n_, f[:, k], c_)
        n_ /= np.maximum(1e-12, np.linalg.norm(n_, axis=1, keepdims=True)); C = np.asarray(q["C"], float); C = np.repeat(C[:, None], 3, 1) if C.ndim == 1 else C
        a_ = {"POSITION": accessor(p, "VEC3"), "NORMAL": accessor(n_.astype("<f4"), "VEC3"), "COLOR_0": accessor(C.astype("<f4"), "VEC3")}
        if part == "eyes": a_["TEXCOORD_0"] = accessor(q["UV"].astype("<f4"), "VEC2")
        meshes.append({"name": part.title(), "primitives": [{"attributes": a_, "indices": accessor(f.ravel().astype("<u2"), "SCALAR", 34963), "material": 1, **({"targets": [{"POSITION": accessor(q[k].astype("<f4"), "VEC3")} for k in names_]} if names_ else {})}], **({"extras": {"targetNames": names_}} if names_ else {})})
        nodes[head].setdefault("children", []).append(len(nodes)); nodes.append({"name": part.title(), "mesh": len(meshes) - 1})
    I = np.tile(np.eye(4, dtype="<f4"), (len(BONES), 1, 1)); I[:, 3, :3] = -np.array(at); accessors.append({"bufferView": view(I.tobytes()), "componentType": 5126, "count": len(BONES), "type": "MAT4"})
    g["skins"] = [{"joints": list(range(first, first + len(BONES))), "inverseBindMatrices": len(accessors) - 1}]; roots.append(first)
g.update(scenes=[{"nodes": roots}], accessors=accessors, bufferViews=views, images=images, samplers=[{}], textures=[{"source": i, "sampler": 0} for i in range(len(images))],
         materials=[{"doubleSided": kind in ("knight", "clatter"), "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": .7}, **({"normalTexture": {"index": 1}} if K.get("normal") else {})}] + ([{"doubleSided": True, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": .45}}] if K.get("bones") else []))
while len(out) % 4: out.append(0)
g["buffers"] = [{"byteLength": len(out)}]; j = json.dumps(g, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
os.makedirs(os.path.dirname(target), exist_ok=True)
open(target, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(out), 0x004E4942) + out)
