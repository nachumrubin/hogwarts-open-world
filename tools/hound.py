"""Give the owner's boarhound a skeleton, a brindle coat and five ways of being a dog.

  python3 -I tools/hound.py HOUND.glb hound.glb
  node tools/menagerie.mjs FOLDER hound        # the folder that holds hound.glb

His file came without bones or colours. Needs numpy, scipy and Pillow.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

b = open(sys.argv[1], "rb").read(); n = struct.unpack("<I", b[12:16])[0]; g = json.loads(b[20:20 + n]); B = b[28 + n:]
def read(i):
    a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]; t = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]
    return np.frombuffer(B, t, a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c)
p = g["meshes"][0]["primitives"][0]; turned = lambda v: np.c_[v[:, 0], -v[:, 2], v[:, 1]].astype(float)
P, N, UV, F = turned(read(p["attributes"]["POSITION"])), turned(read(p["attributes"]["NORMAL"])), read(p["attributes"]["TEXCOORD_0"]).astype(float), read(p["indices"]).reshape(-1, 3).astype(int)
ramp = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))

# ---- joints: parent, place, and how thick the dog is there
J = {"Hips": (None, (0, .15, -.42), .16), "Loin": ("Hips", (0, .16, -.2), .15), "Ribs": ("Loin", (0, .1, .05), .18), "Chest": ("Ribs", (0, .1, .3), .19), "Neck": ("Chest", (0, .23, .47), .12), "Nape": ("Neck", (0, .4, .56), .1), "Head": ("Nape", (0, .53, .64), .1)}
for s, e in (("L", 1), ("R", -1)):
    J |= {"Ear" + s: ("Head", (e * .12, .62, .64), .03), "Shoulder" + s: ("Chest", (e * .125, .05, .49), .085), "Elbow" + s: ("Shoulder" + s, (e * .14, -.1, .39), .05), "Wrist" + s: ("Elbow" + s, (e * .15, -.46, .42), .035), "Paw" + s: ("Wrist" + s, (e * .155, -.595, .435), .04),
          "Hip" + s: ("Hips", (e * .105, .11, -.42), .11), "Knee" + s: ("Hip" + s, (e * .14, -.1, -.33), .06), "Hock" + s: ("Knee" + s, (e * .15, -.385, -.625), .035), "Foot" + s: ("Hock" + s, (e * .155, -.6, -.605), .04)}
tail = [(0, .19, -.53), (0, .06, -.65), (0, -.07, -.69), (0, -.18, -.78), (0, -.24, -.87), (0, -.275, -.965)]
for i in range(5): J[f"Tail{i + 1}"] = (f"Tail{i}" if i else "Hips", tail[i], .035)
names = list(J); X = {k: np.array(v[1], float) for k, v in J.items()}
END = {"Head": (0, .45, .9), "Tail5": tail[5]} | {q + s: (e * .16, -.645, z) for s, e in (("L", 1), ("R", -1)) for q, z in (("Paw", .55), ("Foot", -.5))} | {"Ear" + s: (e * .17, .46, .65) for s, e in (("L", 1), ("R", -1))}
ends = {k: [np.array(END[k])] if k in END else [X[c] for c in names if J[c][0] == k and not c.startswith(("Ear", "Hip", "Shoulder", "Tail1"))] or [X[k]] for k in names}

# ---- which bone moves which skin
_, weld = np.unique(np.round(P * 1e5).astype(int), axis=0, return_inverse=True); weld = weld.ravel(); count = weld.max() + 1; Q = np.zeros((count, 3)); Q[weld] = P; W = weld[F]
e_ = np.r_[W[:, :2], W[:, 1:], W[:, ::2]]; touch = coo_matrix((np.ones(2 * len(e_)), (np.r_[e_[:, 0], e_[:, 1]], np.r_[e_[:, 1], e_[:, 0]])), (count, count)).tocsr(); touch.data[:] = 1; touch = diags(1 / np.maximum(1, np.asarray(touch.sum(1)).ravel())) @ touch
G = np.zeros((count, len(names))); x, y, z = Q.T
for i, k in enumerate(names):
    d = np.full(count, 9.)
    for q in ends[k]: a = X[k]; u = q - a; t = np.clip((Q - a) @ u / max(1e-9, u @ u), 0, 1)[:, None]; d = np.minimum(d, np.linalg.norm(Q - a - u * t, axis=1))
    w = (np.maximum(d, .004) / J[k][2]) ** -5.0
    if k[-1] in "LR": w = w * ramp(-.01, .02, x * (1 if k[-1] == "L" else -1))
    leg = k[:-1]
    if leg in ("Elbow", "Wrist", "Paw"): w = w * ramp(-.02, -.12, y) * (z > .1)
    if leg in ("Hock", "Foot"): w = w * ramp(-.02, -.2, y) * (z < 0)
    if leg == "Knee": w = w * ramp(.06, -.08, y) * (z < 0) * ramp(.04, .1, np.abs(x))
    if leg == "Ear": w = w * ramp(.115, .135, np.abs(x)) * (y > .43) * (z > .54)
    if k in ("Ribs", "Chest", "Loin", "Hips"): w = w * ramp(-.3, -.12, y)
    if k.startswith("Tail"): w = w * (z < -.5) * ramp(.045, .03, np.abs(x))
    if k in ("Neck", "Nape", "Head"): w = w * (z > .3)
    G[:, i] = w
G /= G.sum(1, keepdims=True)
for _ in range(7): G = .45 * G + .55 * (touch @ G)
order = np.argsort(-G, 1)[:, :4]; weight = np.take_along_axis(G, order, 1); weight /= weight.sum(1, keepdims=True); joint, weight = order[weld], weight[weld]

# ---- poses, as world rotations of each bone
def about(axis, a): u = np.array(axis, float); u /= np.linalg.norm(u); K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
RX, RY, RZ = (lambda a, u=u: about(u, a) for u in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
class Dog:
    def __init__(s): s.own = {k: np.eye(3) for k in names}; s.root = X["Hips"].copy()
    def bend(s, k, R): s.own[k] = R @ s.own[k]  # in the parent's frame
    def world(s, k):
        m = J[k][0]
        if m is None: return s.own[k], s.root
        R, q = s.world(m); return R @ s.own[k], q + R @ (X[k] - X[m])
    def leg(s, side, hind, at, heel, pad, out=0.0):
        """Put a paw at (z, y). `heel` tips the lowest bone, `pad` the paw. `out` spreads the knee."""
        a, b_, c, d = (k + side for k in (("Hip", "Knee", "Hock", "Foot") if hind else ("Shoulder", "Elbow", "Wrist", "Paw"))); e = 1 if side == "L" else -1
        ang = lambda v: np.arctan2(v[1], v[2]); Rp, H = s.world(a); Rp = s.world(J[a][0])[0]; low = X[d] - X[c]; l3 = np.hypot(low[1], low[2]); f3 = ang(low) + heel
        az, ay = at[0] - l3 * np.cos(f3) - H[2], at[1] - l3 * np.sin(f3) - H[1]; r1, r2 = X[b_] - X[a], X[c] - X[b_]; l1, l2 = np.hypot(r1[1], r1[2]), np.hypot(r2[1], r2[2])
        D = np.clip(np.hypot(az, ay), abs(l1 - l2) * 1.03, (l1 + l2) * .998); lean = np.arccos(np.clip((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)) * (1 if hind else -1); f1 = np.arctan2(ay, az) + lean
        kz, ky = l1 * np.cos(f1), l1 * np.sin(f1); f2 = np.arctan2(ay * D / np.hypot(az, ay) - ky, az * D / np.hypot(az, ay) - kz); S_ = RZ(e * out)
        W1, W2, W3, W4 = S_ @ RX(ang(r1) - f1), RZ(e * out * .4) @ RX(ang(r2) - f2), RX(-heel), RX(-pad); s.own[a] = Rp.T @ W1; s.own[b_] = W1.T @ W2; s.own[c] = W2.T @ W3; s.own[d] = W3.T @ W4
    def neck(s, down, side=0.0, tilt=0.0, level=0.0):
        for k, w in (("Neck", .4), ("Nape", .35), ("Head", .25)): s.bend(k, RY(side * w) @ RX(down * w))
        s.bend("Head", RZ(tilt) @ RX(level))
    def tail(s, lift, curl=0.0, wag=0.0, w=0.0):
        for i in range(5): s.bend(f"Tail{i + 1}", RY(wag * np.sin(w - i * .6) * (.6 + .2 * i)) @ RX((lift if i == 0 else curl)))
FORE, HIND = X["PawL"][[2, 1]], X["FootL"][[2, 1]]; TAU = 2 * np.pi; swell = lambda t, a, b: np.sin(np.pi * np.clip((t - a) / (b - a), 0, 1)) ** 2; soft = lambda q: ramp(0, 1, q); wrap = lambda t: t % 1.0
def stand(t):
    d = Dog(); w = TAU * t; d.root[1] -= .008 + .003 * np.cos(2 * w); d.neck(.12, .4 * swell(t, .1, .5) - .45 * swell(t, .5, .95)); d.tail(.1, -.05, .3, 6 * w)
    for s in "LR": d.leg(s, False, FORE, 0, 0); d.leg(s, True, HIND, 0, 0)
    return d
def walk(t):
    d = Dog(); w = TAU * t; d.root[1] -= .03 - .008 * np.cos(2 * w); d.own["Hips"] = RY(.05 * np.sin(w)) @ RZ(.03 * np.sin(w)); d.bend("Ribs", RY(-.07 * np.sin(w))); d.neck(.34 + .05 * np.sin(2 * w + 1), .03 * np.sin(w)); d.tail(.25, -.12, .12, w)
    for s, hind, phase in (("L", True, 0), ("L", False, .25), ("R", True, .5), ("R", False, .75)):
        f = wrap(t + phase); q0 = HIND if hind else FORE; step = .48
        if f < .66: q = f / .66; push = soft((q - .66) / .34); z_, y_, heel, pad = .5 - q, .035 * push, -.55 * push, .5 * push
        else: q = (f - .66) / .34; up = np.sin(np.pi * q ** .85); z_, y_, heel, pad = -.5 + soft(q), .07 * up + .035 * (1 - soft(q * 3)), -.55 * (1 - soft(q * 1.7)) - (.25 if hind else .95) * up, .5 * (1 - soft(q * 2)) - .8 * up
        d.leg(s, hind, q0 + [z_ * step + (.03 if hind else -.03), y_], heel, pad)
    return d
def lie(t, asleep):
    d = Dog(); w = TAU * t; breath = np.sin(w * 2); d.root += [0, -.445 + .004 * breath, 0]; d.own["Hips"] = RX(.04) @ RZ(.09); d.bend("Loin", RY(.1)); d.bend("Chest", RX(.05))
    if asleep: d.neck(1.6 + .02 * breath, .1, .05, -1.42)
    else: d.neck(.16 + .03 * breath, .55 * swell(t, .08, .45) - .6 * swell(t, .5, .92), .12 * swell(t, .2, .4))
    for s, e in (("L", 1), ("R", -1)):
        d.leg(s, False, np.array([.955 - .05 * (e > 0), -.6]), 1.42, 0.02, .06); d.leg(s, True, np.array([-.3 + .04 * e, -.605]), 1.34, .02, .34)
        d.bend("Ear" + s, RZ(e * (.12 if asleep else 0)))
    d.own["Tail1"] = RY(.35) @ RX(.52); d.own["Tail2"] = RX(-.38) @ RY(.25)
    for i, a in ((3, -.1), (4, -.32), (5, -.25)): d.own[f"Tail{i}"] = RY(.3 + (0 if asleep else .16 * np.sin(4 * w - i))) @ RX(a)
    return d
def sit(t):
    # Rump, hocks and all four paws on the ground: the front legs are only so long.
    d = Dog(); w = TAU * t; d.root += [0, -.505, -.04]; d.own["Hips"] = RX(-.7); d.bend("Ribs", RX(.16)); d.bend("Chest", RX(.16)); d.neck(.55 + .02 * np.sin(2 * w), .3 * swell(t, .1, .45) - .3 * swell(t, .55, .9), .16 * swell(t, .5, .8))
    for s, e in (("L", 1), ("R", -1)): d.leg(s, False, np.array([.24, FORE[1]]), 0, 0); d.leg(s, True, np.array([-.26, -.567]), 1.2, .02, .3)
    d.own["Tail1"] = RX(1.15)
    for i, a in ((2, .1), (3, .05), (4, -.05), (5, -.1)): d.own[f"Tail{i}"] = RY(.22 * np.sin(6 * w - i * .6)) @ RX(a)
    return d
CLIPS = {"Stand": (6, stand), "Walk": (.9, walk), "Lie": (9, lambda t: lie(t, False)), "Doze": (7, lambda t: lie(t, True)), "Sit": (6, sit)}

# ---- a brindle coat, painted straight onto his sheet
SIZE = 1024; rng = np.random.default_rng(11); lattice = rng.random((64, 64, 64))
def noise(q):
    i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); out = 0
    for a in (0, 1):
        for b_ in (0, 1):
            for c in (0, 1): out = out + lattice[(i[:, 0] + a) % 64, (i[:, 1] + b_) % 64, (i[:, 2] + c) % 64] * np.abs(1 - a - f[:, 0]) * np.abs(1 - b_ - f[:, 1]) * np.abs(1 - c - f[:, 2])
    return out
spot, side_ = np.full((SIZE, SIZE, 3), np.nan), np.zeros((SIZE, SIZE, 3)); T_ = UV % 1.0000001 * SIZE
for f in F:
    q = T_[f]; lo, hi = np.maximum(0, np.floor(q.min(0) - 1)).astype(int), np.minimum(SIZE - 1, np.ceil(q.max(0) + 1)).astype(int); gx, gy = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); u, v = q[1] - q[0], q[2] - q[0]; det = u[0] * v[1] - u[1] * v[0]
    if abs(det) < 1e-9: continue
    dx, dy = gx + .5 - q[0, 0], gy + .5 - q[0, 1]; a = (dx * v[1] - dy * v[0]) / det; c = (u[0] * dy - u[1] * dx) / det; slack = min(.6, 1.2 / np.sqrt(abs(det))); m = (a > -slack) & (c > -slack) & (a + c < 1 + slack); r = np.stack([1 - a - c, a, c], -1)[m]
    spot[gy[m], gx[m]] = r @ P[f]; side_[gy[m], gx[m]] = r @ N[f]
full = ~np.isnan(spot[..., 0]); K = spot[full]; X_, Y_, Z_ = np.abs(K[:, 0]), K[:, 1], K[:, 2]; n_ = side_[full]
wob = noise(K * 7) - .5; stripe = noise(np.c_[K[:, 0] * 5 + 3, K[:, 1] * 4 + wob * 2, (Z_ + .16 * Y_ + .05 * wob) * 46]); thin = noise(np.c_[K[:, 0] * 9 + 20, K[:, 1] * 7, (Z_ + .2 * Y_ + .06 * wob) * 85]); hair = noise(np.c_[K[:, 0] * 260, K[:, 1] * 200, Z_ * 110])
tawny = np.array([112, 80, 53.]) * (1 + .22 * (noise(K * 11) - .5))[:, None] * (1 - .16 * ramp(-.1, .3, Y_))[:, None]; dark = np.array([44, 34, 28.]); s_ = np.clip(.34 + (ramp(.42, .68, stripe) * .5 + ramp(.45, .66, thin) * .5) * (.45 + .9 * noise(K * 13 + 9)), 0, .92) * ramp(-.62, -.35, Y_) * (1 - .35 * ramp(.6, .75, Z_)); c = tawny * (1 - s_[:, None]) + dark * s_[:, None]
def lay(colour, k): global c; c = c * (1 - np.asarray(k)[:, None]) + np.array(colour, float) * np.asarray(k)[:, None]
lay((176, 150, 120), .75 * ramp(.06, .02, X_ + .04 * wob) * ramp(.25, .1, Y_) * ramp(-.12, -.04, Y_) * ramp(.42, .52, Z_))  # a pale blaze on the chest
lay((30, 24, 22), .92 * ramp(.745, .86, Z_ - .25 * (Y_ - .45) + .03 * wob))  # mask
lay((33, 26, 23), .8 * ramp(.118, .135, X_) * (Y_ > .43) * (Z_ > .55) * (Z_ < .74))  # ears
lay((36, 28, 24), .6 * ramp(-.6, -.645, Y_))
lay((14, 12, 13), ramp(.905, .925, Z_) * ramp(.44, .455, Y_))  # nose
lay((24, 17, 16), ramp(.012, .004, np.abs(Y_ - (.392 - .02 * ramp(.9, .74, Z_)))) * (Z_ > .74) * .9)  # lips
c = c * (.9 + .24 * hair[:, None]) * (.82 + .18 * ramp(-.7, .5, n_[:, 1]))[:, None]
# Eyes: on the skin where it lies nearest to them.
head = P[(P[:, 2] > .74) & (P[:, 1] > .5)]
for e in (1, -1):
    front = head[np.argsort(np.hypot(head[:, 0] - e * .075, head[:, 1] - .562) - .15 * head[:, 2])[0]]; r = np.linalg.norm(K - front, axis=1)
    lay((20, 14, 12), ramp(.03, .02, r)); lay((92, 52, 20), ramp(.0165, .013, r)); lay((8, 6, 6), ramp(.0095, .007, r)); lay((235, 235, 230), ramp(.0045, .003, np.linalg.norm(K - front - [.004, .006, 0], axis=1)))
im = np.zeros((SIZE, SIZE, 3)); im[full] = c; from scipy.ndimage import distance_transform_edt
idx = distance_transform_edt(~full, return_distances=False, return_indices=True); im = im[idx[0], idx[1]]; shot = io.BytesIO(); Image.fromarray(np.clip(im, 0, 255).astype("u1")).save(shot, "PNG")

# ---- write, one metre tall at the shoulder
blob, views, accs = bytearray(), [], []
def view(d):
    while len(blob) % 4: blob.append(0)
    views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(d)}); blob.extend(d); return len(views) - 1
def put(a, kind):
    a = np.ascontiguousarray(a); accs.append({"bufferView": view(a.tobytes()), "componentType": {"float32": 5126, "uint32": 5125, "uint8": 5121}[a.dtype.name], "count": len(a), "type": kind} | ({"min": a.reshape(len(a), -1).min(0).tolist(), "max": a.reshape(len(a), -1).max(0).tolist()} if kind in ("VEC3", "SCALAR") else {})); return len(accs) - 1
def quats(m):
    from scipy.spatial.transform import Rotation; q = Rotation.from_matrix(m).as_quat()
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0: q[i] *= -1
    return q.astype("f4")
nodes = [{"name": k, "translation": (X[k] - (X[J[k][0]] if J[k][0] else 0)).tolist(), "children": [names.index(c) for c in names if J[c][0] == k]} for k in names]
for q in nodes:
    if not q["children"]: del q["children"]
inverse = np.tile(np.eye(4), (len(names), 1, 1)); inverse[:, 3, :3] = [-X[k] for k in names]
prim = {"attributes": {"POSITION": put(P.astype("f4"), "VEC3"), "NORMAL": put(N.astype("f4"), "VEC3"), "TEXCOORD_0": put(UV.astype("f4"), "VEC2"), "JOINTS_0": put(joint.astype("u1"), "VEC4"), "WEIGHTS_0": put(weight.astype("f4"), "VEC4")}, "indices": put(F.ravel().astype("u4"), "SCALAR"), "material": 0}
skin = put(inverse.astype("f4"), "MAT4"); anims = []
for name, (length, pose) in CLIPS.items():
    n = max(24, int(length * 12)); t = np.linspace(0, 1, n + 1); dogs = [pose(u % 1) for u in t]; when = put((t * length).astype("f4"), "SCALAR"); samplers, channels = [], []
    for i, k in enumerate(names): samplers.append({"input": when, "output": put(quats(np.array([d.own[k] for d in dogs])), "VEC4")}); channels.append({"sampler": len(samplers) - 1, "target": {"node": i, "path": "rotation"}})
    samplers.append({"input": when, "output": put(np.array([d.root for d in dogs]).astype("f4"), "VEC3")}); channels.append({"sampler": len(samplers) - 1, "target": {"node": 0, "path": "translation"}}); anims.append({"name": name, "samplers": samplers, "channels": channels})
nodes.append({"name": "Hound", "mesh": 0, "skin": 0}); picture = view(shot.getvalue())
j = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0, len(nodes) - 1]}], "nodes": nodes, "meshes": [{"primitives": [prim]}], "skins": [{"joints": list(range(len(names))), "inverseBindMatrices": skin}], "materials": [{"pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": .7}}], "textures": [{"source": 0}], "images": [{"bufferView": picture, "mimeType": "image/png"}], "animations": anims, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}
s = json.dumps(j).encode(); s += b" " * (-len(s) % 4); blob += b"\0" * (-len(blob) % 4)
open(sys.argv[2], "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(s) + len(blob)) + struct.pack("<II", len(s), 0x4E4F534A) + s + struct.pack("<II", len(blob), 0x4E4942) + blob); print("bones", len(names), "bytes", len(blob))
