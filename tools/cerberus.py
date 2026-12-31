"""Give the owner's three-headed dog a brown coat, a skeleton and ways of guarding a door.

  python3 -I tools/cerberus.py CERBERUS.glb cerberus.glb
  node tools/menagerie.mjs FOLDER cerberus     # the folder that holds cerberus.glb

His file came white, without bones and without a sheet to paint on.
Needs numpy, scipy, Pillow, xatlas, trimesh and embreex.
"""
import io, json, struct, sys
import numpy as np, trimesh, xatlas
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.sparse import coo_matrix, diags
from scipy.spatial.transform import Rotation

b = open(sys.argv[1], "rb").read(); n = struct.unpack("<I", b[12:16])[0]; g = json.loads(b[20:20 + n]); B = b[28 + n:]
def read(i):
    a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC3": 3}[a["type"]]; t = np.dtype({5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]])
    return np.ndarray((a["count"], c), t, B, v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or c * t.itemsize, t.itemsize)).copy()
p = g["meshes"][0]["primitives"][0]; Q, QN, W = read(p["attributes"]["POSITION"]).astype(float), read(p["attributes"]["NORMAL"]).astype(float), read(p["indices"]).reshape(-1, 3).astype(int)
QN /= np.maximum(1e-9, np.linalg.norm(QN, axis=1))[:, None]
ramp = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
x, y, z = Q.T; MID = .028; X_ = np.abs(x - MID)

# ---- the three heads: eyes, the hinge of the jaw, and which way each looks
EYES = {"C": ((-.043, .468, .796), (.085, .468, .8)), "R": ((-.425, .4154, .739), (-.33, .4261, .789)), "L": ((.34, .4247, .7806), (.43, .417, .7373))}
NOSE = {"C": (.028, .436, .94), "R": (-.418, .388, .885), "L": (.425, .372, .872)}
HEAD = {}
for k, (a, c) in EYES.items():
    m = (np.array(a) + c) / 2; s = unit(np.subtract(c, a) * (1, 0, 1)); f = np.cross(s, (0, 1, 0)); HEAD[k] = {"eyes": (np.array(a), np.array(c)), "mid": m, "side": s, "fwd": f, "hinge": m - .098 * f - (0, .128, 0)}
def local(k, q): h = HEAD[k]; d = q - h["hinge"]; return d @ h["fwd"], d[:, 1], d @ h["side"]

# ---- joints: parent, place, and how thick he is there
J = {"Hips": (None, (MID, -.02, -.36), .2), "Loin": ("Hips", (MID, -.03, -.12), .2), "Ribs": ("Loin", (MID, .05, .12), .24), "Chest": ("Ribs", (MID, .15, .32), .24)}
for k, e in (("C", 0), ("L", 1), ("R", -1)):
    h = HEAD[k]; neck = np.array((MID + e * .15, .3 - .05 * abs(e), .43)); head = h["mid"] - .16 * h["fwd"] - (0, .06, 0)
    J |= {"Neck" + k: ("Chest", neck, .13), "Head" + k: ("Neck" + k, head, .105), "Jaw" + k: ("Head" + k, h["hinge"], .03)}
J |= {"ShoulderL": ("Chest", (.29, .05, .36), .1), "ElbowL": ("ShoulderL", (.33, -.13, .32), .075), "WristL": ("ElbowL", (.355, -.185, .62), .06), "PawL": ("WristL", (.33, -.365, .665), .055),
      "ShoulderR": ("Chest", (-.24, .05, .31), .1), "ElbowR": ("ShoulderR", (-.31, -.11, .25), .075), "WristR": ("ElbowR", (-.38, -.165, .52), .06), "PawR": ("WristR", (-.4, -.31, .565), .055),
      "HipL": ("Hips", (.17, -.06, -.36), .14), "KneeL": ("HipL", (.23, -.31, -.21), .085), "HockL": ("KneeL", (.265, -.375, -.6), .055), "FootL": ("HockL", (.28, -.56, -.63), .055),
      "HipR": ("Hips", (-.11, -.06, -.36), .14), "KneeR": ("HipR", (-.17, -.31, -.19), .085), "HockR": ("KneeR", (-.21, -.375, -.52), .055), "FootR": ("HockR", (-.225, -.56, -.55), .055)}
tail = [(MID, .05, -.5), (.04, -.06, -.6), (.045, -.15, -.7), (.045, -.21, -.79), (.045, -.22, -.88), (.045, -.18, -.95)]
for i in range(5): J[f"Tail{i + 1}"] = (f"Tail{i}" if i else "Hips", tail[i], .05)
names = list(J); X = {k: np.array(v[1], float) for k, v in J.items()}
END = {"Tail5": tail[5], "PawL": (.31, -.48, .685), "PawR": (-.41, -.42, .57), "FootL": (.28, -.6, -.5), "FootR": (-.225, -.6, -.42)} | {"Head" + k: NOSE[k] for k in "CLR"} | {"Jaw" + k: HEAD[k]["hinge"] + .17 * HEAD[k]["fwd"] - (0, .09, 0) for k in "CLR"}
ends = {k: [np.array(END[k])] if k in END else [X[c] for c in names if J[c][0] == k and not c.startswith(("Hip", "Shoulder", "Tail1"))] or [X[k]] for k in names}

# ---- which bone moves which skin
count = len(Q); e_ = np.r_[W[:, :2], W[:, 1:], W[:, ::2]]; touch = coo_matrix((np.ones(2 * len(e_)), (np.r_[e_[:, 0], e_[:, 1]], np.r_[e_[:, 1], e_[:, 0]])), (count, count)).tocsr(); touch.data[:] = 1; touch = diags(1 / np.maximum(1, np.asarray(touch.sum(1)).ravel())) @ touch
G = np.zeros((count, len(names)))
for i, k in enumerate(names):
    d = np.full(count, 9.)
    for q in ends[k]: a = X[k]; u = q - a; t = np.clip((Q - a) @ u / max(1e-9, u @ u), 0, 1)[:, None]; d = np.minimum(d, np.linalg.norm(Q - a - u * t, axis=1))
    w = (np.maximum(d, .004) / J[k][2]) ** -5.0; leg = k[:-1]; e = {"L": 1, "R": -1}.get(k[-1], 0)
    if leg in ("Shoulder", "Elbow", "Wrist", "Paw", "Hip", "Knee", "Hock", "Foot"): w = w * ramp(-.01, .03, (x - MID) * e)
    if leg == "Shoulder": w = w * ramp(.14, .2, X_) * ramp(.22, .08, y) * (z > .1)
    if leg in ("Elbow", "Wrist", "Paw"): w = w * np.maximum(ramp(.17, .22, X_), ramp(.08, .12, X_) * (z > .45)) * ramp(.0, -.08, y) * (z > .1)
    if leg == "Hip": w = w * ramp(.04, .1, X_) * ramp(.1, -.05, y) * (z < 0)
    if leg == "Knee": w = w * ramp(.05, .09, X_) * ramp(-.12, -.24, y) * (z < 0)
    if leg in ("Hock", "Foot"): w = w * ramp(-.25, -.34, y) * (z < -.3)
    if leg in ("Neck", "Head"): w = w * ramp(.36, .46, z + .3 * np.maximum(0, y - .3)) * ramp(-.02, .1, y)
    if leg == "Jaw": w = w * 0
    if k in ("Hips", "Loin", "Ribs", "Chest"): w = w * np.where(X_ > .2, ramp(-.24, -.05, y), 1) * ramp(-.42, -.3, y)
    if k in ("Hips", "Loin", "Ribs", "Chest"): w = w * np.where((X_ > .13) & (z > .47) & (y < -.08), 0, 1)
    if k.startswith("Tail"): w = w * (z < -.46) * ramp(.1, .07, X_) * (1 if k != "Tail1" else ramp(-.47, -.53, z)); w = np.where((z < -.56) & (X_ < .1) & (y > -.35), w * 60, w)
    G[:, i] = w
G /= np.maximum(1e-12, G.sum(1, keepdims=True))
for _ in range(9): G = .45 * G + .55 * (touch @ G)
# The jaws open along the line of the lips, so they are cut out more sharply than the rest.
jaw = {}
for k in "CLR":
    f, u, s = local(k, Q); turn = np.degrees(np.arctan2(u, np.maximum(f, 1e-6) + .012)); jaw[k] = ramp(-3, -17, turn) * ramp(-.012, .03, f + .25 * np.minimum(0, u + .05)) * (np.abs(s) < .1) * (np.hypot(f, u) < .27) * ramp(-88, -66, turn)
    for _ in range(2): jaw[k] = .5 * jaw[k] + .5 * (touch @ jaw[k])
    G *= 1 - jaw[k][:, None]; G[:, names.index("Jaw" + k)] += jaw[k]
order = np.argsort(-G, 1)[:, :4]; weight = np.take_along_axis(G, order, 1); weight /= weight.sum(1, keepdims=True)

# ---- poses, as world rotations of each bone
def about(axis, a): u = unit(axis); K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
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
        ang = lambda v: np.arctan2(v[1], v[2]); Rp, H = s.world(J[a][0])[0], s.world(a)[1]; low = X[d] - X[c]; l3 = np.hypot(low[1], low[2]); f3 = ang(low) + heel
        az, ay = at[0] - l3 * np.cos(f3) - H[2], at[1] - l3 * np.sin(f3) - H[1]; r1, r2 = X[b_] - X[a], X[c] - X[b_]; l1, l2 = np.hypot(r1[1], r1[2]), np.hypot(r2[1], r2[2])
        D = np.clip(np.hypot(az, ay), abs(l1 - l2) * 1.03, (l1 + l2) * .998); s.short = max(getattr(s, "short", 0), np.hypot(az, ay) - (l1 + l2)); lean = np.arccos(np.clip((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)) * (1 if hind else -1); f1 = np.arctan2(ay, az) + lean
        kz, ky = l1 * np.cos(f1), l1 * np.sin(f1); f2 = np.arctan2(ay * D / np.hypot(az, ay) - ky, az * D / np.hypot(az, ay) - kz); S_ = RZ(e * out)
        W1, W2, W3, W4 = S_ @ RX(ang(r1) - f1), RZ(e * out * .4) @ RX(ang(r2) - f2), RX(-heel), RX(-pad); s.own[a] = Rp.T @ W1; s.own[b_] = W1.T @ W2; s.own[c] = W2.T @ W3; s.own[d] = W3.T @ W4
    def head(s, k, down, side=0.0, tilt=0.0, level=0.0, jaw=0.0):
        """`jaw`: 0 as wide as he was carved, 1 shut."""
        f, r = HEAD[k]["fwd"], HEAD[k]["side"]; s.bend("Neck" + k, RY(side * .5) @ about(r, down * .6)); s.bend("Head" + k, about(f, tilt) @ RY(side * .5) @ about(r, down * .4 + level)); s.bend("Jaw" + k, about(r, -.6 * jaw))
    def tail(s, lift, curl=0.0, wag=0.0, w=0.0):
        for i in range(5): s.bend(f"Tail{i + 1}", RY(wag * np.sin(w - i * .6) * (.6 + .2 * i)) @ RX(lift if i == 0 else curl))
TAU = 2 * np.pi; swell = lambda t, a, b: np.sin(np.pi * np.clip((t - a) / (b - a), 0, 1)) ** 2
def feet(d, hands=((.5, 0), (.42, 0)), heel=.62, pad=1.38):
    for s, (hz, hy) in zip("LR", hands): d.leg(s, False, (hz, -.572 + hy), heel - 2.2 * hy, pad - 2.6 * hy, .04); d.leg(s, True, X["Foot" + s][[2, 1]], 0, 0, .02)
def stand(t):
    d = Dog(); w = TAU * t; d.root += [0, -.05 + .004 * np.cos(2 * w), .02]; d.own["Hips"] = RX(.1); d.bend("Ribs", RX(.012 * np.sin(2 * w))); d.tail(-.05, .03, .14, 3 * w); feet(d)
    pant = lambda f, a=0: .6 + .16 * np.sin(f * w + a)
    d.head("C", .1 + .02 * np.sin(2 * w), .34 * swell(t, .08, .4) - .34 * swell(t, .5, .86), 0, 0, pant(10)); d.head("L", .12, .22 * swell(t, .3, .62) - .5 * swell(t, .68, .98), .12 * swell(t, .3, .6), 0, pant(12, 1)); d.head("R", .08, .45 * swell(t, .02, .34) - .2 * swell(t, .55, .8), -.16 * swell(t, .5, .9), 0, .92 - .35 * swell(t, .4, .75)); return d
def snarl(t):
    # Heads low, one after another snapping at whoever is in front.
    d = Dog(); w = TAU * t; push = swell(t, .1, .5) + .8 * swell(t, .55, .9); d.root += [0, -.09, .01 + .05 * push]; d.own["Hips"] = RX(.13 - .03 * push) @ RY(.03 * np.sin(w)); d.tail(-.2, -.05, .06, 4 * w); feet(d, ((.55, .1 * swell(t, .12, .42)), (.47, .08 * swell(t, .58, .86))))
    for k, a, s in (("C", .1, 0), ("R", .38, .16), ("L", .64, -.16)):
        bite = swell(t, a, a + .3); d.head(k, .3 - .3 * bite, s + .05 * np.sin(3 * w + a * 9), .05 * np.sin(2 * w + a * 5), -.1, .3 - .42 * swell(t, a, a + .2) + .72 * swell(t, a + .14, a + .3) + .05 * np.sin(20 * w))
    return d
def doze(t):
    d = Dog(); w = TAU * t; breath = np.sin(2 * w); d.root += [0, -.3 + .004 * breath, 0]; d.own["Hips"] = RX(.24); d.bend("Ribs", RX(.05 + .012 * breath)); d.bend("Chest", RX(.04))
    for s, e in (("L", 1), ("R", -1)): d.leg(s, False, (.9 - .06 * (e < 0), -.572), 1.2, 1.4, .1); d.leg(s, True, (X["Foot" + s][2] + .37, -.555), 1.5, .06, .42)
    d.tail(-.55, .13, .02, w); d.own["Tail1"] = RY(.3) @ d.own["Tail1"]
    d.head("C", 1.2 + .012 * breath, .05, .06, -.92, 1); d.head("L", 1.3 + .012 * np.sin(2 * w + 1), .1, .2, -.98, .96); d.head("R", 1.26 + .012 * np.sin(2 * w + 2), -.12, -.16, -.94, 1 - .1 * swell(t, .5, .7)); return d
CLIPS = {"Stand": (8, stand), "Snarl": (3.2, snarl), "Doze": (8, doze)}
for k, (_, f) in CLIPS.items(): print(k, "legs short by", round(max(f(t).short for t in np.linspace(0, 1, 9)), 3))

# ---- what lies in shade, and how thin each part is
solid = trimesh.Trimesh(Q, W, process=False); ray = solid.ray; rng = np.random.default_rng(7); m = 40; k_ = np.arange(m) + .5; el, tw = np.arccos(np.sqrt(1 - k_ / m)), k_ * 2.39996; hemi = np.c_[np.sin(el) * np.cos(tw), np.sin(el) * np.sin(tw), np.cos(el)]
t1 = np.cross(QN, np.where(np.abs(QN[:, :1]) > .8, [[0, 1., 0]], [[1., 0, 0]])); t1 /= np.linalg.norm(t1, axis=1)[:, None]; t2 = np.cross(QN, t1); dirs = hemi[:, 0][None, :, None] * t1[:, None] + hemi[:, 1][None, :, None] * t2[:, None] + hemi[:, 2][None, :, None] * QN[:, None]
from_ = np.repeat(Q + QN * .0015, m, 0); at, who, _ = ray.intersects_location(from_, dirs.reshape(-1, 3), multiple_hits=False); far = np.full(len(from_), 9.); far[who] = np.linalg.norm(at - from_[who], axis=1); open_ = ramp(0, .3, far).reshape(-1, m).mean(1)
at, who, _ = ray.intersects_location(Q - QN * .0008, -QN, multiple_hits=False); thin = np.full(count, 9.); thin[who] = np.linalg.norm(at - (Q - QN * .0008)[who], axis=1)
mouth, fang, tongue = np.zeros((3, count))
for k in "CLR":
    f, u, s = local(k, Q); n_ = (QN @ HEAD[k]["fwd"], QN[:, 1], QN @ HEAD[k]["side"]); r = np.hypot(f, u); zone = (f > -.03) & (r < .26) & (np.abs(s) < .078) & (np.degrees(np.arctan2(u, f + .03)) > -62) & (u < .075)
    along = np.maximum(.01, f * .97 - u * .23); cf, cu = along * .97, -along * .23; facing = (cf - f) * n_[0] + (cu - u) * n_[1] - s * n_[2]; inside = zone & (facing > .004) & (np.hypot(cf - f, cu - u) < .085) & (open_ < .8)
    lick = (np.abs(s) < .05) & zone & (f > .015) & (n_[0] + n_[1] > -.3) & (open_ < .6) & (np.degrees(np.arctan2(u, f)) < 12); mid_ = (jaw[k] > .5) & (np.abs(s) < .034) & (f < {"C": .15, "L": .118, "R": .118}[k]) & (u > -.1 - .2 * (f - .1)); inside = inside | lick; mouth += inside; tongue += mid_ & inside; fang += zone & (thin < .02) & (f > .035) & (u < .045) & (open_ > .1) & (np.abs(s) < .056) & ~mid_; tongue += inside & (jaw[k] > .5) & (np.abs(s) < .033) & (n_[1] > .2)
mouth, fang, tongue = (np.clip(v, 0, 1) for v in (mouth, fang, tongue)); mouth = .5 * mouth + .5 * (touch @ mouth)
claw = ((thin < .017) & (y < -.3) & (X_ > .1) & (z > -.52)).astype(float)

# ---- a sheet to paint on, then the coat
SIZE = 2048; atlas = xatlas.Atlas(); atlas.add_mesh(Q.astype("f4"), W.astype("u4"), QN.astype("f4")); chart, pack = xatlas.ChartOptions(), xatlas.PackOptions(); chart.max_cost = 6; pack.resolution, pack.padding, pack.bilinear = SIZE, 3, True; atlas.generate(chart, pack); vm, F, UV = atlas[0]; vm, F = vm.astype(int), F.astype(int)
print("sheet", atlas.width, atlas.height, "patches", atlas.chart_count, "corners", len(vm), "of", count); assert atlas.atlas_count == 1
P, N, joint, weight = Q[vm], QN[vm], order[vm], weight[vm]
extra = np.c_[open_, mouth, fang, tongue, claw][vm]
lattice = rng.random((64, 64, 64))
def noise(q):
    i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); out = 0
    for a in (0, 1):
        for b_ in (0, 1):
            for c in (0, 1): out = out + lattice[(i[:, 0] + a) % 64, (i[:, 1] + b_) % 64, (i[:, 2] + c) % 64] * np.abs(1 - a - f[:, 0]) * np.abs(1 - b_ - f[:, 1]) * np.abs(1 - c - f[:, 2])
    return out
spot = np.full((SIZE, SIZE, 11), np.nan, "f4"); T_ = UV * SIZE; every = np.c_[P, N, extra]
for f in F:
    q = T_[f]; lo, hi = np.maximum(0, np.floor(q.min(0) - 1)).astype(int), np.minimum(SIZE - 1, np.ceil(q.max(0) + 1)).astype(int); gx, gy = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); u, v = q[1] - q[0], q[2] - q[0]; det = u[0] * v[1] - u[1] * v[0]
    if abs(det) < 1e-9: continue
    dx, dy = gx + .5 - q[0, 0], gy + .5 - q[0, 1]; a = (dx * v[1] - dy * v[0]) / det; c = (u[0] * dy - u[1] * dx) / det; slack = min(.6, 1.2 / np.sqrt(abs(det))); m = (a > -slack) & (c > -slack) & (a + c < 1 + slack); m &= np.isnan(spot[gy, gx, 0]) | ((a >= 0) & (c >= 0) & (a + c <= 1))
    spot[gy[m], gx[m]] = np.stack([1 - a - c, a, c], -1)[m] @ every[f]
full = ~np.isnan(spot[..., 0]); S = spot[full].astype(float); K, n_, (shade, mouth_, fang_, tongue_, claw_) = S[:, :3], S[:, 3:6], S[:, 6:].T; px, py, pz = K.T; ax = np.abs(px - MID)
# Hair lies back along him, and down his legs.
legs = ramp(-.05, -.22, py) * ramp(.12, .2, ax); body = np.c_[px, py * .93 - pz * .36, pz * .93 + py * .36]; limb = np.c_[px, pz, py]
wob = noise(K * 9) - .5; hair = lambda q, k: noise(np.c_[q[:, 0] * k + wob * 1.2, q[:, 1] * k, q[:, 2] * k * .1 + 7]); strand = lambda k: hair(body, k) * (1 - legs) + hair(limb, k) * legs
lock, fine, big = strand(70), strand(230), noise(K * 5 + 30)
c = np.array([92, 68, 49.]) * (1 + .5 * (big - .5))[:, None] * (.62 + .5 * lock + .34 * fine)[:, None]
def lay(colour, k): global c; c = c * (1 - np.asarray(k)[:, None]) + np.array(colour, float) * np.asarray(k)[:, None]
def tint(colour, k): lay(np.array(colour, float) * (.62 + .5 * lock + .34 * fine)[:, None], k)
mane = ramp(.2, .36, py + .25 * (pz - .3) + .1 * wob) * ramp(.72, .6, pz) * (pz > .1); tint((52, 36, 26), .8 * mane)  # the ruff
tint((55, 39, 28), .7 * ramp(.08, .0, ax + .05 * wob) * ramp(.05, .15, py - .3 * pz) * (pz < .4))  # a dark line down the back
tint((58, 41, 29), .65 * (pz < -.5) * (ax < .12) * (py > -.4))  # tail
tint((146, 114, 82), .6 * ramp(-.1, -.7, n_[:, 1] + .4 * wob) * ramp(.18, -.02, py) * (1 - legs))  # paler beneath
tint((66, 46, 33), .75 * ramp(-.38, -.55, py + .05 * wob))  # dark feet
for k in "CLR":
    h = HEAD[k]; f, u, s = local(k, K); a = np.abs(s); near = (np.linalg.norm(K - h["mid"], axis=1) < .26) & (f > -.06)
    tint((138, 102, 70), .7 * near * ramp(.0, .07, f) * ramp(.115, .07, u - .0 * f) * ramp(.02, .05, a + .02 * wob))  # tan cheeks
    tint((50, 30, 20), .85 * near * ramp(.13, .2, f + .3 * a + .02 * wob) * ramp(-.03, .01, u))  # dark muzzle
    tint((46, 28, 19), .7 * near * ramp(.03, .012, a + .01 * wob) * (u > .1))  # and brow
    for e in (1, -1): tint((138, 102, 70), .6 * ramp(.02, .008, np.linalg.norm(K - h["mid"] - h["side"] * e * .045 - h["fwd"] * .0 - np.array([0, .035, 0]), axis=1)))  # the two spots over his eyes
    ear = near * ramp(.215, .25, u) * ramp(.05, .075, a); tint((52, 32, 21), .7 * ear); lay((96, 58, 48), .6 * ear * ramp(.75, .5, shade) * (n_ @ h["fwd"] > 0))
    c = c * (1 - .55 * (near * ramp(.14, .2, f) * ramp(.6, .3, shade)))[:, None]
c = c * (.42 + .58 * ramp(.05, .85, shade))[:, None]
wet = .75 + .4 * noise(K * 60)
lay(np.array([112, 40, 40.]) * wet[:, None], ramp(.35, .6, mouth_)); lay(np.array([168, 78, 80.]) * (.8 + .3 * noise(K * 120))[:, None], ramp(.4, .7, tongue_)); 
for k in "CLR":  # the throat goes dark
    f, u, s = local(k, K); c = c * (1 - .85 * ramp(.35, .6, mouth_) * (1 - .75 * ramp(.3, .6, tongue_)) * ramp(.075, .0, f) * (np.hypot(f, u) < .15))[:, None]
lay(np.array([222, 206, 168.]) * (.78 + .25 * noise(K * 90))[:, None], ramp(.45, .7, fang_)); lay(np.array([44, 36, 30.]) * wet[:, None], ramp(.4, .7, claw_))
for k in "CLR":
    h = HEAD[k]; d = np.linalg.norm((K - NOSE[k]) * (1, 1.15, 1), axis=1); lay(np.array([20, 16, 16.]) * wet[:, None], ramp(.036, .029, d) * (1 - ramp(.3, .5, mouth_)))
    for e in h["eyes"]:
        # Under the brow: a dark rim, amber, a round pupil and a spark.
        d = K - e; r = np.sqrt((d @ h["side"]) ** 2 + (1.25 * d[:, 1]) ** 2 + (.35 * (d @ h["fwd"])) ** 2); lid = ramp(.0072, .0056, d[:, 1] + .22 * (np.abs(d @ h["side"] - np.sign((e - h["mid"]) @ h["side"]) * .013)) - .0016); lay((16, 11, 10), .95 * ramp(.021, .0145, r)); lay((190, 112, 24), ramp(.0118, .0102, r) * lid); lay((104, 52, 12), ramp(.009, .0116, r) * (r < .0118) * lid); lay((8, 6, 6), ramp(.0054, .0042, r) * lid); lay((236, 228, 210), ramp(.0026, .0016, np.linalg.norm(d - h["side"] * .003 - [0, .003, 0], axis=1) * .9))
im = np.zeros((SIZE, SIZE, 3)); im[full] = c; idx = distance_transform_edt(~full, return_distances=False, return_indices=True); im = im[idx[0], idx[1]]; shot = io.BytesIO(); Image.fromarray(np.clip(im, 0, 255).astype("u1")).save(shot, "PNG")

# ---- write
blob, views, accs = bytearray(), [], []
def view(d):
    while len(blob) % 4: blob.append(0)
    views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(d)}); blob.extend(d); return len(views) - 1
def put(a, kind):
    a = np.ascontiguousarray(a); accs.append({"bufferView": view(a.tobytes()), "componentType": {"float32": 5126, "uint32": 5125, "uint8": 5121}[a.dtype.name], "count": len(a), "type": kind} | ({"min": a.reshape(len(a), -1).min(0).tolist(), "max": a.reshape(len(a), -1).max(0).tolist()} if kind in ("VEC3", "SCALAR") else {})); return len(accs) - 1
def quats(m):
    q = Rotation.from_matrix(m).as_quat()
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
nodes.append({"name": "Cerberus", "mesh": 0, "skin": 0}); picture = view(shot.getvalue())
j = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0, len(nodes) - 1]}], "nodes": nodes, "meshes": [{"primitives": [prim]}], "skins": [{"joints": list(range(len(names))), "inverseBindMatrices": skin}], "materials": [{"pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": .8}}], "textures": [{"source": 0}], "images": [{"bufferView": picture, "mimeType": "image/png"}], "animations": anims, "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": accs}
s = json.dumps(j).encode(); s += b" " * (-len(s) % 4); blob += b"\0" * (-len(blob) % 4)
open(sys.argv[2], "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(s) + len(blob)) + struct.pack("<II", len(s), 0x4E4F534A) + s + struct.pack("<II", len(blob), 0x4E4942) + blob); print("bones", len(names), "bytes", len(blob))

if "--low" in sys.argv:  # which corners go through the floor
    for name, (_, f) in CLIPS.items():
        d = f(.13); M = [d.world(k) for k in names]; at = sum(weight[:, i:i + 1] * np.einsum("nij,nj->ni", np.array([m[0] for m in M])[joint[:, i]], P - np.array([X[k] for k in names])[joint[:, i]]) + weight[:, i:i + 1] * np.array([m[1] for m in M])[joint[:, i]] for i in range(4))
        print(name, "belly", at[(np.abs(P[:, 0] - MID) < .1) & (np.abs(P[:, 2]) < .2), 1].min().round(3), "chins", at[[abs(P - (HEAD[k]["hinge"] + .15 * HEAD[k]["fwd"] - (0, .09, 0))).sum(1).argmin() for k in "CLR"], 1].round(3))
        for i in np.argsort(at[:, 1])[:300:60]: print(name, at[i].round(3), P[i].round(3), [(names[a], round(b, 2)) for a, b in zip(joint[i], weight[i]) if b > .05])
