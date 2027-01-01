"""Packs the trees of the open hills into one file: python3 -I tools/hilltrees.py FOLDER OUT.glb.gz

FOLDER holds one folder per tree (names in TREES), each the "All 5 LODs" export of
https://freetreegenerator.com with its textures beside the models. Needs NumPy, SciPy and Pillow.

All barks go on one picture and all leaves on another, so that every tree shares two
materials. Leaves keep only their light and dark: the season gives them their colour. Each
vertex of a leaf carries (how lit it is, which leaf it is, whether it is a twig, how it sways).
"""
import glob, gzip, io, json, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

# name: the picture of its bark, and where on that the bark begins (left of it: soil and dead wood)
TREES = {"oak2": ("oak2", .55), "lime": ("oak2", .55), "birch": ("birch", .625), "spruce": ("spruce", .495), "fir": ("fir", .495), "scots": ("spruce", .495)}
BARKS = ["oak2", "birch", "spruce", "fir"]
# Soil heaped round the roots, which our own ground replaces.
SOIL = {"oak2": (.15, .52), "lime": (.15, .52), "birch": (.3, .6), "spruce": (.3, .47), "fir": (.3, .47), "scots": (.3, .47)}
CELL = (2048 // len(BARKS), 1024)
TYPES = {5126: ("f4", 4), 5123: ("u2", 2), 5121: ("u1", 1), 5125: ("u4", 4)}
MANY = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def load(path):
    b = open(path, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j, body = json.loads(b[20:20 + n]), b[28 + n:]

    def get(a):
        a = j["accessors"][a]
        v = j["bufferViews"][a["bufferView"]]
        t, s = TYPES[a["componentType"]]
        m = MANY[a["type"]]
        x = np.ndarray((a["count"], m), "<" + t, body, v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or s * m, s))
        return x.astype(float) / ({5123: 65535, 5121: 255}[a["componentType"]] if a.get("normalized") else 1)

    out = {}
    for m in j["meshes"]:
        for p in m["primitives"]:
            a = p["attributes"]
            out[m["name"]] = dict(p=get(a["POSITION"]), n=get(a["NORMAL"]), uv=get(a["TEXCOORD_0"]), c=get(a["COLOR_0"])[:, :3], i=get(p["indices"]).astype(int).reshape(-1, 3))
    return out


def tidy(m, keep=None):
    i = m["i"] if keep is None else m["i"][keep]
    used, back = np.unique(i, return_inverse=True)
    return {**{k: v[used] for k, v in m.items() if k != "i"}, "i": back.reshape(-1, 3)}


linear = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - .055)


def picture(im, kind):
    f = io.BytesIO()
    im.save(f, kind, quality=90) if kind != "PNG" else im.save(f, kind, optimize=True)
    return f.getvalue()


def main(folder, out):
    source = lambda tree, what: Image.open(glob.glob(f"{folder}/{tree}/{what}")[0])
    # ---- barks, side by side
    bark, bumps = Image.new("RGB", (2048, 1024)), Image.new("RGB", (1024, 512), (128, 128, 255))
    for k, tree in enumerate(BARKS):
        x0 = TREES[tree][1]
        for sheet, what, (w, h) in ((bark, "bark_*_alb.jpg", CELL), (bumps, "bark_*_nrm.jpg", (CELL[0] // 2, CELL[1] // 2))):
            im = source(tree, what).convert("RGB")
            # A few dark columns at the right edge are never used.
            sheet.paste(im.crop((round(x0 * im.width), 0, round(.992 * im.width), im.height)).resize((w, h), Image.LANCZOS), (k * w, 0))
    # ---- leaves, on a grid of three by two
    W, H = 400, 500
    leaves = Image.new("RGBA", (W * 3, H * 2))
    order = list(TREES)
    for k, tree in enumerate(order):
        a = np.asarray(source(tree, "foliage_*_alb.png").convert("RGBA")).astype(float) / 255
        rgb, alpha = linear(a[..., :3]), a[..., 3]
        light = rgb @ [.3, .6, .1]
        on = alpha > .5
        light = np.clip(light / light[on].mean() * .33, 0, 1)
        # A little of the leaf's own hue stays: veins, and one leaf yellower than the next.
        hue = rgb / np.maximum(rgb @ [.3, .6, .1], 1e-4)[..., None]
        hue = hue / hue[on].mean(0)
        col = srgb(np.clip(light[..., None] * (1 + (np.clip(hue, .5, 2) - 1) * .3), 0, 1))
        rest = col[on].mean(0)
        col[alpha < .02] = rest
        # Between the needles there is air, which the shrunken pictures used to fill in.
        if k > 2: alpha = np.clip((alpha - .5) / .4, 0, 1)
        im = Image.fromarray((np.dstack([col, alpha]) * 255).round().astype("u1"))
        # Colour and outline are resized apart, so that no dark seam is left round a leaf.
        r = Image.merge("RGBA", [c.resize((W, H), Image.LANCZOS) for c in im.split()])
        leaves.paste(r, (k % 3 * W, k // 3 * H))
    # ---- shapes
    doc = dict(asset=dict(version="2.0", generator="tools/hilltrees.py"), extensionsUsed=["KHR_mesh_quantization", "EXT_texture_webp"], extensionsRequired=["KHR_mesh_quantization", "EXT_texture_webp"],
               scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], buffers=[], images=[], textures=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=10497)])
    body = bytearray()

    def view(data, **more):
        while len(body) % 4: body.append(0)
        doc["bufferViews"].append(dict(buffer=0, byteOffset=len(body), byteLength=len(data), **more))
        body.extend(data)
        return len(doc["bufferViews"]) - 1

    def accessor(x, kind, component, **more):
        x = np.ascontiguousarray(x)
        pad = -x.itemsize * x.shape[1] % 4 if kind != "SCALAR" else 0
        flat = np.pad(x, ((0, 0), (0, pad // x.itemsize))) if pad else x
        v = view(flat.tobytes(), **(dict(target=34963) if kind == "SCALAR" else dict(target=34962, byteStride=flat.itemsize * flat.shape[1])))
        doc["accessors"].append(dict(bufferView=v, componentType=component, count=len(x), type=kind, **more))
        return len(doc["accessors"]) - 1

    def mesh(name, m, material, uv16):
        # Coarser steps than a millimetre are not seen, and pack far better.
        p = np.round(m["p"] * 512) / 512
        n = m["n"] / np.maximum(np.linalg.norm(m["n"], axis=1, keepdims=True), 1e-6)
        a = dict(POSITION=accessor(p.astype("<f4"), "VEC3", 5126, min=p.min(0).tolist(), max=p.max(0).tolist()),
                 NORMAL=accessor((n * 127).round().astype("i1"), "VEC3", 5120, normalized=True),
                 TEXCOORD_0=accessor((np.clip(m["uv"], 0, 1) * 65535).round().astype("<u2"), "VEC2", 5123, normalized=True) if uv16 else accessor((np.round(m["uv"] * 4096) / 4096).astype("<f4"), "VEC2", 5126),
                 COLOR_0=accessor((np.clip(m["c"], 0, 1) * 255).round().astype("u1"), "VEC4", 5121, normalized=True))
        i = accessor(m["i"].reshape(-1, 1).astype("<u2" if len(p) < 65536 else "<u4"), "SCALAR", 5123 if len(p) < 65536 else 5125)
        doc["meshes"].append(dict(name=name, primitives=[dict(attributes=a, indices=i, material=material)]))
        doc["nodes"].append(dict(mesh=len(doc["meshes"]) - 1, name=name))
        doc["scenes"][0]["nodes"].append(len(doc["nodes"]) - 1)

    facts = {}
    for k, tree in enumerate(order):
        sheet, x0 = TREES[tree]
        for level, lod in enumerate((2, 3, 4)):
            parts = load(f"{folder}/{tree}/lod{lod}.glb")
            t = parts["trunk_static"]
            u = t["uv"][t["i"]].mean(1)[:, 0]
            t = tidy(t, ~((u > SOIL[tree][0]) & (u < SOIL[tree][1])))
            u = t["uv"][:, 0]
            own = BARKS.index(sheet)
            # Dead stubs and bare twigs take bark as well. Twigs of a birch are dark.
            inside = u >= x0
            w = (u - x0) / (.992 - x0)
            stub = .06 + .3 * np.clip(u / max(SOIL[tree][0], .2), 0, 1)
            t["uv"][:, 0] = np.where(inside, own + np.clip(w, .004, .996), (BARKS.index("oak2") if tree == "birch" else own) + stub) / len(BARKS)
            t["c"] = np.column_stack([t["c"] @ [.3, .6, .1], np.zeros((len(u), 2)), np.zeros(len(u))])
            if level == 0: mesh(f"{tree}_{level}_bark", t, 0, False)
            if level == 0:
                p = t["p"]
                low = p[(p[:, 1] > 1) & (p[:, 1] < 1.9) & (np.hypot(p[:, 0], p[:, 2]) < 1.6)]
                mid = (low.min(0) + low.max(0)) / 2
                every = np.concatenate([q["p"] for q in parts.values()])
                facts[tree] = dict(high=round(float(every[:, 1].max()), 2), thick=round(float(np.hypot(low[:, 0] - mid[0], low[:, 2] - mid[2]).mean()), 2), wide=round(float(np.percentile(np.hypot(every[:, 0], every[:, 2]), 99)), 2))
            # ---- leaves
            green = [q for n, q in parts.items() if n != "trunk_static"]
            at, m = 0, dict(p=[], n=[], uv=[], c=[], i=[])
            for q in green:
                for key in "pnc": m[key].append(q[key])
                m["uv"].append(q["uv"]); m["i"].append(q["i"] + at); at += len(q["p"])
            m = {key: np.concatenate(v) for key, v in m.items()}
            i, p, uv = m["i"], m["p"], m["uv"]
            count = len(p)
            _, leaf = connected_components(coo_matrix((np.ones(i.size), (i.ravel(), np.roll(i, 1, 1).ravel())), (count, count)), False)
            chance = np.random.default_rng(7).random(leaf.max() + 1)[leaf]
            # Strips of plain wood among the leaves, drawn for the thinnest twigs.
            twig = {"oak2": uv[:, 0] > .735, "birch": uv[:, 0] > .735, "lime": (uv[:, 1] > .92) & (uv[:, 0] > .26)}.get(tree, np.zeros(count, bool)) & (uv[:, 1] > .7)
            # Deep inside the crown it is darker, and on top brighter.
            top, foot = p[:, 1].max(), p[:, 1].min()
            rise = (p[:, 1] - foot) / (top - foot)
            rim = np.zeros(count)
            bands = np.minimum((rise * 12).astype(int), 11)
            r = np.hypot(p[:, 0], p[:, 2])
            for b in range(12):
                s = bands == b
                if s.any(): rim[s] = r[s] / max(np.percentile(r[s], 92), .3)
            lit = (.5 + .5 * np.clip(rim, 0, 1) ** 1.4) * (.72 + .28 * rise) * np.sqrt(np.clip(m["c"] @ [.3, .6, .1], 0, 1))
            m["c"] = np.column_stack([lit, chance, twig, np.clip(r / 8, 0, 1)])
            m["uv"] = (np.clip(uv, 0, 1) + [k % 3, k // 3]) / [3, 2]
            if level == 0: mesh(f"{tree}_{level}_leaf", m, 1, True)
            else:
                # Further off wood and leaves are one shape, drawn in one go. A half marks the wood.
                t["c"][:, 2] = .5
                whole = {key: np.concatenate([t[key], m[key]]) for key in ("p", "n", "uv", "c")}
                whole["i"] = np.concatenate([t["i"], m["i"] + len(t["p"])])
                mesh(f"{tree}_{level}_tree", whole, 1, False)
            print(tree, level, len(t["i"]), "+", len(i))
    for im, kind in ((bark, "WEBP"), (bumps, "WEBP"), (leaves, "WEBP")):
        doc["images"].append(dict(bufferView=view(picture(im, kind)), mimeType="image/webp"))
        doc["textures"].append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(doc["images"]) - 1))))
    doc["materials"] = [dict(name="bark", pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0), normalTexture=dict(index=1)),
                        dict(name="leaf", pbrMetallicRoughness=dict(baseColorTexture=dict(index=2), metallicFactor=0), alphaMode="MASK", alphaCutoff=.45, doubleSided=True)]
    doc["extras"] = dict(trees=facts)
    while len(body) % 4: body.append(0)
    doc["buffers"] = [dict(byteLength=len(body))]
    head = json.dumps(doc, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    glb = b"glTF" + struct.pack("<II", 2, 28 + len(head) + len(body)) + struct.pack("<I", len(head)) + b"JSON" + head + struct.pack("<I", len(body)) + b"BIN\0" + bytes(body)
    open(out, "wb").write(gzip.compress(glb, 9, mtime=0))
    print(json.dumps(facts), len(glb) // 1024, "KB", sep="\n")


main(*sys.argv[1:])
