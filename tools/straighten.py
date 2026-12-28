"""Turn the head of a Meshy person to the front and set it over the shoulders, before tools/cast.py.

  python3 -I tools/straighten.py IN.glb OUT.glb BODY  RX RY  LX LY  Y0 Y1

BODY: degrees to turn the whole model by. Then the two pupils as seen from the front of the
untouched model (the one on the left of the picture first), and the heights between which the neck gives way.
"""
import json, struct, sys
import numpy as np

source, target = sys.argv[1:3]; body, rx, ry, lx, ly, y0, y1 = map(float, sys.argv[3:10])
raw = bytearray(open(source, "rb").read()); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); prim = doc["meshes"][0]["primitives"][0]["attributes"]
def points(name):
    a = doc["accessors"][prim[name]]; v = doc["bufferViews"][a["bufferView"]]
    return np.ndarray((a["count"], 3), "<f4", raw, 28 + n + v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or 12, 4))
P, N = points("POSITION"), points("NORMAL"); p, m = P.astype(float), N.astype(float)
def about(axis, a):
    c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]] if axis == "y" else [[c, -s, 0], [s, c, 0], [0, 0, 1]])
def pupil(x, y):
    near = np.argsort(np.hypot(p[:, 0] - x, p[:, 1] - y) + 9 * (p[:, 2] < 0))[:12]; return np.array([x, y, np.median(p[near, 2])])
E = np.array([pupil(rx, ry), pupil(lx, ly)]); R = about("y", np.radians(body)); p, m, E = p @ R.T, m @ R.T, E @ R.T
d = E[1] - E[0]; yaw = np.arctan2(d[2], d[0]); roll = -np.arctan2(d[1], np.hypot(d[0], d[2])); print("turned by", np.degrees(yaw).round(1), "tilted by", np.degrees(roll).round(1))
t = np.clip((p[:, 1] - y0) / (y1 - y0), 0, 1); t = t * t * (3 - 2 * t); pivot = np.array([E[:, 0].mean() - np.sin(-yaw) * .1, (y0 + y1) / 2, E[:, 2].mean() - np.cos(yaw) * .1])
turned = lambda v, k: np.stack([about("z", roll * q) @ about("y", yaw * q) @ w for w, q in zip(v, np.broadcast_to(k, len(v)))])
aim = turned(E - pivot, 1).mean(0) + pivot
P[:] = turned(p - pivot, t) + pivot - t[:, None] * [aim[0], 0, 0]; N[:] = turned(m, t)
a = doc["accessors"][prim["POSITION"]]; a["min"], a["max"] = P.min(0).tolist(), P.max(0).tolist()
text = json.dumps(doc, separators=(",", ":")).encode(); text += b" " * (-len(text) % 4); rest = bytes(raw[20 + n:])
open(target, "wb").write(struct.pack("<4sII", b"glTF", 2, 20 + len(text) + len(rest)) + struct.pack("<I4s", len(text), b"JSON") + text + rest)
