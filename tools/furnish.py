"""Slim a Meshy GLB for the game: levels of detail, small JPEG textures, metres, and bones if it needs them.

  python3 -I tools/furnish.py KIND MODEL.glb public/castle/KIND.glb

KIND is one of those below. Needs numpy and Pillow, and node for the simplifying.
Each level of detail is a mesh named L0, L1 and so on, with one material.
"""
import io, json, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image

# size: metres along `axis`. base: whether it stands on the ground or is measured from its middle.
KINDS = {
    "platter": dict(size=0.36, axis=0, levels=[5000, 1300, 520], picture=1024),
    "breakfast": dict(size=0.42, axis=0, levels=[6000, 1500, 600], picture=1024),
    "pancakes": dict(size=0.34, axis=0, levels=[5000, 1200, 480], picture=1024),
    "knight": dict(size=2.02, axis=1, levels=[15000, 4500, 1100], picture=1024, lift=(0.42, 0)),
    "clatter": dict(size=1.45, axis=1, levels=[20000, 5000], picture=2048, normal=1024, lift=(0.9, 3), bones=True),
}
# The jester's joints, in his own units, given for his left. The last figure is how far a bone's flesh reaches.
BONES = [("Hips", None, (0, -.16, -.01), (0, -.02, -.01), .21), ("Spine", "Hips", (0, -.02, -.01), (0, .2, -.01), .22), ("Chest", "Spine", (0, .2, -.01), (0, .47, -.02), .2),
         ("Neck", "Chest", (0, .49, -.02), (0, .57, -.01), .09), ("Head", "Neck", (0, .57, -.01), (0, .84, 0), .2)]
for s, e in ((1, "L"), (-1, "R")):
    BONES += [("Arm" + e, "Chest", (s * .165, .46, -.02), (s * .345, .21, -.02), .085), ("Forearm" + e, "Arm" + e, (s * .345, .21, -.02), (s * .475, .02, .02), .08), ("Hand" + e, "Forearm" + e, (s * .475, .02, .02), (s * .56, -.09, .05), .06),
              ("Thigh" + e, "Hips", (s * .095, -.2, 0), (s * .115, -.52, 0), .12), ("Shin" + e, "Thigh" + e, (s * .115, -.52, 0), (s * .135, -.83, -.02), .08), ("Foot" + e, "Shin" + e, (s * .135, -.83, -.02), (s * .165, -.91, .14), .08)]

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
    W = 1 / np.maximum(np.stack(D, 1), .05) ** 7; J = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, J, 1); w /= w.sum(1, keepdims=True)
    w = np.where(w < .03, 0, w); return J.astype("u1"), (w / w.sum(1, keepdims=True)).astype("<f4")
if K.get("bones"): JOINT, WEIGHT = weigh()
scale = K["size"] / np.ptp(P[:, K["axis"]]); base = np.array([0 if K.get("bones") else (P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), 0 if K.get("bones") else (P[:, 2].min() + P[:, 2].max()) / 2])
Q = ((P - base) * scale).astype("<f4")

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
    meshes.append({"name": f"L{i}", "primitives": [{"attributes": at, "indices": accessor(f, "SCALAR", 34963), "material": 0}]}); print(kind, "level", i, len(f) // 3)
nodes = [{"name": q["name"], "mesh": i, **({"skin": 0} if K.get("bones") else {})} for i, q in enumerate(meshes)]; g = {"asset": {"version": "2.0"}, "scene": 0, "nodes": nodes, "meshes": meshes}; roots = list(range(len(nodes)))
if K.get("bones"):
    first = len(nodes); names = [b[0] for b in BONES]; at = [(np.array(b[2]) - base) * scale for b in BONES]
    for k, (name, parent, *_) in enumerate(BONES):
        q = names.index(parent) if parent else None; nodes.append({"name": name, "translation": [float(v) for v in at[k] - (at[q] if parent else 0)], "children": [first + j for j, b in enumerate(BONES) if b[1] == name]})
        if not nodes[-1]["children"]: del nodes[-1]["children"]
    I = np.tile(np.eye(4, dtype="<f4"), (len(BONES), 1, 1)); I[:, 3, :3] = -np.array(at); accessors.append({"bufferView": view(I.tobytes()), "componentType": 5126, "count": len(BONES), "type": "MAT4"})
    g["skins"] = [{"joints": list(range(first, first + len(BONES))), "inverseBindMatrices": len(accessors) - 1}]; roots.append(first)
g.update(scenes=[{"nodes": roots}], accessors=accessors, bufferViews=views, images=images, samplers=[{}], textures=[{"source": i, "sampler": 0} for i in range(len(images))],
         materials=[{"doubleSided": kind in ("knight", "clatter"), "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": .7}, **({"normalTexture": {"index": 1}} if K.get("normal") else {})}])
while len(out) % 4: out.append(0)
g["buffers"] = [{"byteLength": len(out)}]; j = json.dumps(g, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
os.makedirs(os.path.dirname(target), exist_ok=True)
open(target, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(out), 0x004E4942) + out)
