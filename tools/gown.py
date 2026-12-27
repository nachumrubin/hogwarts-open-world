"""Open the closed bell of a long gown before tools/cast.py rigs it, and tie up the hair.

  python3 tools/gown.py tools/cast/teacher1.json MODEL.glb OUT.glb

Meshy closes a floor-length robe from below and only the shoes stick out. This
takes the floor out, runs stockinged legs up inside, and can add a bun made of
the hair on the back of the head. Places are in the JSON, in the model's own
units. Needs numpy, scipy and Pillow.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

who = json.load(open(sys.argv[1])); cut = who["gown"]
raw = open(sys.argv[2], "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); blob = raw[28 + n:]
def read(i):
    a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
    return np.frombuffer(blob, {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]], a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c)
prim = doc["meshes"][0]["primitives"][0]; P, N, UV = (read(prim["attributes"][k]).astype(float) for k in ("POSITION", "NORMAL", "TEXCOORD_0")); F = read(prim["indices"]).reshape(-1, 3).astype(int)
PART = np.zeros(len(P)); weld = np.unique(np.round(P * 1e5).astype(int), axis=0, return_inverse=True)[1].ravel()
def more(p, nn, uv, part):
    """Add points and say where they start."""
    global P, N, UV, PART
    k = len(P); P = np.r_[P, p]; N = np.r_[N, nn]; UV = np.r_[UV, uv]; PART = np.r_[PART, np.full(len(p), part)]; return k

# ---- the floor of the bell: whatever lies well inside its outline, apart from the shoes
C = P[F].mean(1); x, y, z = C.T; way = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-12
turn = lambda x, z: ((np.arctan2(x, z) / (2 * np.pi) % 1) * 72).astype(int) % 72; ring = np.zeros(72); hem = cut["hem"]
near = (np.abs(P[:, 1] - hem) < 0.09); np.maximum.at(ring, turn(P[near, 0], P[near, 2]), np.hypot(P[near, 0], P[near, 2])); ring = np.minimum(ring, np.minimum(np.roll(ring, 1), np.roll(ring, -1)) + 0.02)
out = (way[:, 0] * x + way[:, 2] * z) / np.hypot(x, z); deep = np.hypot(x, z) < ring[turn(x, z)] - np.where((out > 0.3) | (z > 0.05), *cut.get("margin", (0.09, 0.03)))
floor = (y < cut["inside"]) & (y > cut["shoe"]) & deep; F = F[~floor]
W = weld[F]; lab = connected_components(coo_matrix((np.ones(2 * len(F)), (np.r_[W[:, 0], W[:, 1]], np.r_[W[:, 1], W[:, 2]])), (weld.max() + 1,) * 2), False)[1]; size = np.bincount(lab[W[:, 0]]); F = F[size[lab[W[:, 0]]] > 60]
shoes = np.unique(lab[weld[P[:, 1] < P[:, 1].min() + 0.02]]); print("floor", floor.sum(), "pieces", sorted(size[size > 0])[::-1][:8], "shoes", len(shoes))

# ---- legs, on up inside
W = weld[F]; a = np.r_[W[:, 0], W[:, 1], W[:, 2]]; b = np.r_[W[:, 1], W[:, 2], W[:, 0]]; own = np.r_[F[:, 0], F[:, 1], F[:, 2]], np.r_[F[:, 1], F[:, 2], F[:, 0]]; M = weld.max() + 1; lone = ~np.isin(a * M + b, b * M + a) & (a != b) & np.isin(lab[a], shoes); r = np.c_[own[0][lone], own[1][lone]]
dark = UV[np.argmin(np.linalg.norm(P - cut["cloth"], axis=1))]; print("rims", len(r), P[r[:, 0], 1].min().round(3), P[r[:, 0], 1].max().round(3))
for s in (1, -1):
    q = r[P[r[:, 0], 0] * s > 0]; mid = P[q[:, 0]].mean(0); last = None; y0 = P[q[:, 0], 1].max()
    for h in np.linspace(0, 1, 8):
        goal = np.array([s * cut["hip"][0], cut["hip"][1], cut["hip"][2]]); wide = cut.get("leg", 0.052) + 0.02 * h; new = []
        for v in (q[:, 0], q[:, 1]):
            d = (P[v] - mid) * [1, 0, 1]; d /= np.maximum(1e-9, np.linalg.norm(d, axis=1, keepdims=True)); p = P[v] if h == 0 else np.array([mid[0], y0, mid[2]]) * (1 - h) + goal * h + d * wide; new.append((p, d))
        k = more(np.r_[new[0][0], new[1][0]], np.r_[new[0][1], new[1][1]], np.repeat(dark[None], 2 * len(q), 0), 3); i = np.arange(len(q)); a, b = k + i, k + len(q) + i
        if last: F = np.r_[F, np.c_[last[1], last[0], a], np.c_[last[1], a, b]]
        last = (a, b)

# ---- a bun: the back of the head again, small, wound up and set on behind
if "bun" in cut:
    b = cut["bun"]; c0 = np.array(b["skull"]); axis = np.array(b["axis"], float); axis /= np.linalg.norm(axis); d = P[:, :3] - c0; long = np.linalg.norm(d, axis=1, keepdims=True); d = d / long; lean = np.arccos(np.clip(d @ axis, -1, 1))
    pick = F[((lean < b["reach"]) & (long[:, 0] < 0.2) & (P[:, 1] > b["above"]))[F].all(1)]; use, back = np.unique(pick, return_inverse=True)
    side = np.cross([0, 1.0, 0], axis); side /= np.linalg.norm(side); up = np.cross(axis, side); t = lean[use]; a = np.arctan2(d[use] @ up, d[use] @ side) + b["twist"] * t / b["reach"]; t = t / b["reach"] * 2.5  # wrap the patch nearly all the way round a ball
    flat = np.array(b["size"]); ball = np.c_[np.sin(t) * np.cos(a), np.sin(t) * np.sin(a), np.cos(t)]
    fold = 1 + 0.035 * np.sin(3 * a + 5 * t) * np.sin(t); p = (ball * flat * fold[:, None]) @ np.array([side, up, axis]) + b["at"]; nn = (ball / flat) @ np.array([side, up, axis]); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    k = more(p, nn, UV[use], 4); F = np.r_[F, k + back.reshape(-1, 3)]; print("bun", len(pick))

# ---- skin colour that was painted along the rim of the collar by mistake
pictures = {}
if "collar" in cut:
    which = doc["textures"][doc["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]; v = doc["bufferViews"][doc["images"][which]["bufferView"]]; o = v.get("byteOffset", 0); ink = np.array(Image.open(io.BytesIO(blob[o:o + v["byteLength"]])).convert("RGB")); big = len(ink)
    around, radius, height = (np.array(q, float) for q in zip(*cut["collar"]["rim"])); cx = cut["collar"]["middle"]
    def beyond(p, spare=0): a = np.degrees(np.abs(np.arctan2(p[..., 0], p[..., 2] - cx))); return (np.hypot(p[..., 0], p[..., 2] - cx) > np.interp(a, around, radius) - spare) & (p[..., 1] < np.interp(a, around, height) + spare) & (p[..., 1] > np.interp(a, around, height) - 0.05)
    spots = []
    for t in F[beyond(P[F], 0.01).any(1)]:
        uv = UV[t] % 1 * big; a, b, c = uv; det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(det) < 1e-6: continue
        gx, gy = np.meshgrid(np.arange(int(uv[:, 0].min()) - 2, int(uv[:, 0].max()) + 4), np.arange(int(uv[:, 1].min()) - 2, int(uv[:, 1].max()) + 4)); gx = np.clip(gx, 0, big - 1); gy = np.clip(gy, 0, big - 1)
        w1 = ((gx - a[0]) * (c[1] - a[1]) - (gy - a[1]) * (c[0] - a[0])) / det; w2 = ((b[0] - a[0]) * (gy - a[1]) - (b[1] - a[1]) * (gx - a[0])) / det; p = P[t[0]] + w1[..., None] * (P[t[1]] - P[t[0]]) + w2[..., None] * (P[t[2]] - P[t[0]]); e = 2 / max(4, abs(det) ** 0.5)
        ok = (w1 > -e) & (w2 > -e) & (w1 + w2 < 1 + e) & beyond(p); spots.append(np.c_[gy[ok], gx[ok]])
    spots = np.unique(np.concatenate(spots), axis=0); q = ink[spots[:, 0], spots[:, 1]].astype(int); pale = q[:, 0] - q[:, 2] > 5; wool = q[~pale & (q.sum(1) < 180)]; ink[spots[pale, 0], spots[pale, 1]] = wool[np.random.default_rng(1).integers(0, len(wool), pale.sum())]
    b_ = io.BytesIO(); Image.fromarray(ink).save(b_, "PNG", compress_level=1); pictures[which] = b_.getvalue(); print("collar wiped", pale.sum(), "of", len(spots), "wool", np.median(wool, 0))

# ---- write only what is used; the pictures are passed on as they are
use, back = np.unique(F, return_inverse=True); F = back.reshape(-1, 3); buffer, views, acc = bytearray(), [], []
def view(d):
    while len(buffer) % 4: buffer.append(0)
    views.append({"buffer": 0, "byteOffset": len(buffer), "byteLength": len(d)}); buffer.extend(d); return len(views) - 1
def put(a, kind): a = np.ascontiguousarray(a); acc.append({"bufferView": view(a.tobytes()), "componentType": 5126 if a.dtype.kind == "f" else 5125, "count": len(a), "type": kind} | ({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if kind == "VEC3" else {})); return len(acc) - 1
at = {"POSITION": put(P[use].astype("<f4"), "VEC3"), "NORMAL": put(N[use].astype("<f4"), "VEC3"), "TEXCOORD_0": put(UV[use].astype("<f4"), "VEC2"), "_PART": put(PART[use].astype("<f4"), "SCALAR")}
images = []
for i, im in enumerate(doc["images"]): v = doc["bufferViews"][im["bufferView"]]; o = v.get("byteOffset", 0); images.append({"bufferView": view(pictures.get(i) or blob[o:o + v["byteLength"]]), "mimeType": "image/png" if i in pictures else im["mimeType"]})
new = {"asset": {"version": "2.0", "generator": "tools/gown.py"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}], "meshes": [{"primitives": [{"attributes": at, "indices": put(F.ravel().astype("<u4"), "SCALAR"), "material": 0}]}], "images": images, "textures": doc["textures"], "samplers": doc.get("samplers", []), "materials": doc["materials"], "accessors": acc, "bufferViews": views}
while len(buffer) % 4: buffer.append(0)
new["buffers"] = [{"byteLength": len(buffer)}]; new = {k: v for k, v in new.items() if v != []}; text = json.dumps(new).encode(); text += b" " * (-len(text) % 4)
open(sys.argv[3], "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(buffer)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(buffer), b"BIN\0") + bytes(buffer)); print(sys.argv[3], "points", len(use), "triangles", len(F))
