"""Bring a Meshy person caught in mid-stride to a stand, with the head up, before tools/cast.py.

  python3 -I tools/halt.py tools/cast/potioneer.stride.json IN.glb OUT.glb

The JSON follows each leg down the model, [height, x, z, radius], and says where it should hang instead,
how far the back foot has to roll to lie flat, and how the head is turned, all in the model's own units.
"""
import json, struct, sys
import numpy as np

who = json.load(open(sys.argv[1])); source, target = sys.argv[2:4]
raw = bytearray(open(source, "rb").read()); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); prim = doc["meshes"][0]["primitives"][0]["attributes"]
def points(name):
    a = doc["accessors"][prim[name]]; v = doc["bufferViews"][a["bufferView"]]
    return np.ndarray((a["count"], 3), "<f4", raw, 28 + n + v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or 12, 4))
P, N = points("POSITION"), points("NORMAL"); p, m = P.astype(float), N.astype(float)
ramp = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def about(axis, a):
    c, s = np.cos(a), np.sin(a); return np.array({"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis])
floor = p[:, 1].min(); top, full = who["blend"]; was = p.copy()
for leg in who["legs"]:
    line = np.array(leg["line"])[::-1]; y = was[:, 1]; cx, cz, r = (np.interp(y, line[:, 0], line[:, i]) for i in (1, 2, 3))
    mine = (np.hypot(was[:, 0] - cx, was[:, 2] - cz) < r) & (y < top); k = ramp(top, full, y) * mine
    if "roll" in leg: # the heel comes down
        q = np.array([line[0, 1], leg["ankle"][0], leg["ankle"][1]]); boot = mine & (y < leg["ankle"][0] + .04); R = about("x", -np.radians(leg["roll"])); p[boot] = (p[boot] - q) @ R.T + q; m[boot] = m[boot] @ R.T; p[boot, 1] += floor - p[boot, 1].min()
    p[:, 0] += k * (leg["to"][0] - cx); p[:, 2] += k * (leg["to"][1] - cz); print("leg", mine.sum())
h = who["head"]; t = ramp(*h["neck"], p[:, 1]); pivot = np.array(h["pivot"]); a = np.radians(h["turn"])
def turned(v):
    out = np.zeros_like(v)
    for q in np.unique(np.round(t, 2)): i = np.round(t, 2) == q; out[i] = v[i] @ (about("z", a[2] * q) @ about("x", a[0] * q) @ about("y", a[1] * q)).T
    return out
P[:] = turned(p - pivot) + pivot + t[:, None] * np.array(h["move"]); N[:] = turned(m)
a = doc["accessors"][prim["POSITION"]]; a["min"], a["max"] = P.min(0).tolist(), P.max(0).tolist(); print("height", a["min"][1], a["max"][1])
text = json.dumps(doc, separators=(",", ":")).encode(); text += b" " * (-len(text) % 4); rest = bytes(raw[20 + n:])
open(target, "wb").write(struct.pack("<4sII", b"glTF", 2, 20 + len(text) + len(rest)) + struct.pack("<I4s", len(text), b"JSON") + text + rest)
