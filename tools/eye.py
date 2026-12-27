"""Lay the front of a modelled eyeball out flat, for the people made by cast.py.

  python3 tools/eye.py EYEBALL.glb public/people/eye.jpg

The iris faces +z. Distance from the middle of the picture is the angle from
the middle of the iris, up to a right angle at the edge. Needs numpy and Pillow.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image

SIZE = 512
cross = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
raw = open(sys.argv[1], "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); blob = raw[28 + n:]
def read(i):
    a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
    return np.frombuffer(blob, {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]], a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c)
prim = doc["meshes"][0]["primitives"][0]; P = read(prim["attributes"]["POSITION"]).astype(float); UV = read(prim["attributes"]["TEXCOORD_0"]).astype(float); F = read(prim["indices"]).reshape(-1, 3)
v = doc["bufferViews"][doc["images"][doc["textures"][doc["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]]["bufferView"]]
skin = np.array(Image.open(io.BytesIO(blob[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert("RGB")).astype(float); H, W = skin.shape[:2]
P /= np.linalg.norm(P, axis=1, keepdims=True); angle = np.arccos(np.clip(P[:, 2], -1, 1)); flat = np.hypot(P[:, 0], P[:, 1]) + 1e-9
at = np.c_[P[:, 0] / flat, -P[:, 1] / flat] * (angle / (np.pi / 2) * SIZE / 2)[:, None] + SIZE / 2
out = np.zeros((SIZE, SIZE, 3)); full = np.zeros((SIZE, SIZE), bool)
for t in F:
    if angle[t].max() > 2.3: continue
    a, b, c = at[t]; lo = np.maximum(0, np.floor(at[t].min(0)).astype(int)); hi = np.minimum(SIZE - 1, np.ceil(at[t].max(0)).astype(int)); area = cross(b - a, c - a)
    if (hi < lo).any() or abs(area) < 1e-9: continue
    X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); q = np.stack([X, Y], -1) + 0.5
    w1 = cross(q - a, c - a) / area; w2 = cross(b - a, q - a) / area; ok = (w1 > -0.01) & (w2 > -0.01) & (w1 + w2 < 1.01)
    uv = UV[t[0]] * (1 - w1 - w2)[..., None] + UV[t[1]] * w1[..., None] + UV[t[2]] * w2[..., None]
    out[Y[ok], X[ok]] = skin[(uv[ok][:, 1] % 1 * H).astype(int) % H, (uv[ok][:, 0] % 1 * W).astype(int) % W]; full[Y[ok], X[ok]] = True
Y, X = np.mgrid[:SIZE, :SIZE] + 0.5; far = np.hypot(X - SIZE / 2, Y - SIZE / 2) / (SIZE / 2)
# A rested eye: the white keeps only a trace of its veins.
white = np.clip((far - 0.33) / 0.05, 0, 1)[..., None]; calm = np.array([226, 219, 214.0]) * (1 - 0.13 * np.clip(far, 0, 1)[..., None])
grey = out.mean(-1, keepdims=True); out = out * (1 - white) + white * (0.8 * calm + 0.2 * (0.5 * out + 0.5 * grey)); out[~full & (far > 0.9)] = calm[~full & (far > 0.9)]
Image.fromarray(np.clip(out, 0, 255).astype("u1")).save(sys.argv[2], quality=93); print(sys.argv[2])
