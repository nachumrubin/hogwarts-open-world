"""Rig and teach the werewolf that walks by the Shrieking Shack.

  python3 -I tools/werewolf.py MODEL.glb werewolf.glb
  node tools/menagerie.mjs FOLDER werewolf     # the folder that holds werewolf.glb

The model is "Feral Werewolf in Tattered Clothes" by bravedrifter872 (Meshy Community, CC0), which
comes without bones. He gets them here, with five clips. Needs numpy, scipy and Pillow.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix, diags
from scipy.spatial.transform import Rotation

ramp = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))
raw = open(sys.argv[1], "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); blob = raw[28 + n:]
def read(i):
    a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]; t = np.dtype({5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]])
    return np.ndarray((a["count"], c), t, blob, v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or c * t.itemsize, t.itemsize)).copy()
prim = doc["meshes"][0]["primitives"][0]; P, N, UV = (read(prim["attributes"][k]).astype(float) for k in ("POSITION", "NORMAL", "TEXCOORD_0")); F = read(prim["indices"]).reshape(-1, 3).astype(int)

# One corner for each place on him and in his picture, with the shading smoothed over it, or he cannot be made simpler.
_, first, same = np.unique(np.round(np.c_[P, UV], 5), axis=0, return_index=True, return_inverse=True); F = same.ravel()[F]; P, UV = P[first], UV[first]; spot = np.unique(np.round(P, 5), axis=0, return_inverse=True)[1].ravel()
c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); n = np.zeros((spot.max() + 1, 3)); [np.add.at(n, spot[F[:, k]], c) for k in range(3)]; N = (n / np.maximum(1e-15, np.linalg.norm(n, axis=1))[:, None])[spot]; print("corners", len(first))

# ---- joints: parent, place, and how thick he is there, in his own units, two from sole to ear
J = {"Hips": (None, (0, -.02, -.21), .2), "Loin": ("Hips", (0, .16, -.24), .19), "Ribs": ("Loin", (0, .36, -.24), .2), "Chest": ("Ribs", (0, .56, -.2), .22), "Neck": ("Chest", (0, .74, -.06), .17), "Nape": ("Neck", (0, .79, .08), .16), "Head": ("Nape", (0, .79, .2), .16), "Jaw": ("Head", (0, .665, .25), .06)}
for s, e in (("L", 1), ("R", -1)):
    J |= {"Ear" + s: ("Head", (e * .14, .875, .18), .04), "Shoulder" + s: ("Chest", (e * .29, .62, -.2), .12), "Elbow" + s: ("Shoulder" + s, (e * .6, .42, -.2), .085), "Wrist" + s: ("Elbow" + s, (e * .81, .34, .02), .06), "Paw" + s: ("Wrist" + s, (e * .885, .29, .1), .06),
          "Hip" + s: ("Hips", (e * .15, -.13, -.2), .15), "Knee" + s: ("Hip" + s, (e * .3, -.5, -.1), .11), "Hock" + s: ("Knee" + s, (e * .305, -.81, -.4), .08), "Foot" + s: ("Hock" + s, (e * .35, -.94, -.2), .07)}
# In metres, standing on the ground.
SCALE = 1.075; low = P[:, 1].min(); place = lambda q: (np.asarray(q, float) - [0, low, -.2]) * SCALE
P = place(P); names = list(J); J = {k: (m, place(q), r * SCALE) for k, (m, q, r) in J.items()}; X = {k: v[1] for k, v in J.items()}
tips = {"Head": (0, .7, .46), "Jaw": (0, .55, .37)}
for s, e in (("L", 1), ("R", -1)): tips |= {"Paw" + s: (e * .94, .18, .14), "Foot" + s: (e * .42, -.97, -.07), "Ear" + s: (e * .16, .99, .2)}
ends = {k: [place(tips[k])] if k in tips else [X[c] for c in names if J[c][0] == k and not c.startswith(("Ear", "Hip", "Shoulder", "Jaw"))] for k in names}

# ---- which bone moves which skin
G = np.zeros((len(P), len(names))); own = P / SCALE + [0, low, -.2]; x, y, z = own.T
for i, k in enumerate(names):
    d = np.full(len(P), 9.)
    for q in ends[k]: a = X[k]; u = q - a; t = np.clip((P - a) @ u / (u @ u), 0, 1)[:, None]; d = np.minimum(d, np.linalg.norm(P - a - u * t, axis=1))
    w = (np.maximum(d, .004) / J[k][2]) ** -5.; b_ = k[:-1] if k[-1] in "LR" else k
    if k[-1] in "LR": w = w * ramp(-.01, .03, x * (1 if k[-1] == "L" else -1))
    if b_ == "Shoulder": w = w * ramp(.2, .34, np.abs(x)) * ramp(.3, .42, y + .35 * (np.abs(x) - .3))
    if b_ in ("Elbow", "Wrist", "Paw"): w = w * (np.abs(x) > .45) * (y > 0)
    if b_ in ("Hips", "Loin", "Ribs", "Chest"): w = w * ramp(.5, .36, np.abs(x)) * ramp(-.3, -.12, y)
    if b_ in ("Hip", "Knee", "Hock", "Foot"): w = w * ramp(.06, -.1, y)
    # The shirt's tails hang from his back, whatever his legs do.
    if b_ in ("Hip", "Knee"): w = w * (1 - ramp(-.37, -.42, z) * ramp(-.16, -.12, y))
    if b_ == "Ear": w = w * ramp(.865, .9, y) * (np.abs(x) > .09)
    if b_ in ("Head", "Nape", "Neck"): w = w * ramp(.36, .24, np.abs(x))
    if b_ == "Head": w = w * ramp(.1, .22, z)
    if b_ == "Jaw":
        # Below a line from the corner of the mouth, behind it only the underside of the chin.
        w = w * (z > .24) * ramp(.012, -.004, y - np.interp(z, [.24, .345, .352, .4], [.575, .6, .652, .652])) * (y > .5) * 60
    G[:, i] = w
G /= G.sum(1, keepdims=True)
# Points in one place move as one, and neighbours nearly so.
_, first, same = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True); same = same.ravel(); f = same[F]; G = G[first]; e_ = np.r_[f[:, :2], f[:, 1:], f[:, ::2]]; m = len(first)
touch = coo_matrix((np.ones(2 * len(e_)), (np.r_[e_[:, 0], e_[:, 1]], np.r_[e_[:, 1], e_[:, 0]])), (m, m)).tocsr(); touch.data[:] = 1; touch = diags(1 / np.maximum(1, np.asarray(touch.sum(1)).ravel())) @ touch
mouth = ((z > .33) & (y < .72) & (y > .5) & (np.abs(x) < .13))[first]
for _ in range(9): G = np.where(mouth[:, None], G, .4 * G + .6 * (touch @ G))
for _ in range(2): G = .6 * G + .4 * (touch @ G)
# Loose scraps of cloth go with the body beneath them.
G = G[same]; order = np.argsort(-G, 1)[:, :4]; weight = np.take_along_axis(G, order, 1); weight /= weight.sum(1, keepdims=True); joint = order

# ---- his picture, and the light in his eyes
def picture(ref):
    t = doc["textures"][ref["index"]]; v = doc["bufferViews"][doc["images"][t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))]["bufferView"]]
    return Image.open(io.BytesIO(blob[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert("RGB")
im = np.asarray(picture(doc["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"])).astype(float); size = len(im); im = 255 * (im / 255) ** .74
em = np.zeros_like(im); c = own[F].mean(1); eye = (np.abs(np.abs(c[:, 0]) - .056) < .03) & (np.abs(c[:, 1] - .766) < .02) & (c[:, 2] > .33)
from PIL import ImageDraw
mask = Image.new("L", (size, size)); pen = ImageDraw.Draw(mask); [pen.polygon([tuple(q) for q in UV[t] % 1 * size], fill=255) for t in F[eye]]
hot = np.clip((im[..., 0] - im[..., 2] - 60) / 60, 0, 1) * (np.asarray(mask) > 0); em[:] = hot[..., None] * np.array([255, 120, 30.])
print("eye faces", eye.sum(), "lit", (hot > .3).sum())
def png(a): s = io.BytesIO(); Image.fromarray(np.clip(a, 0, 255).astype("u1")).save(s, "PNG"); return s.getvalue()

# ---- poses, as world rotations of each bone
def about(axis, a): return Rotation.from_rotvec(np.array(axis, float) * a).as_matrix()
RX, RY, RZ = (lambda a, u=u: about(u, a) for u in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
TAU = 2 * np.pi; swell = lambda t, a, b: np.sin(np.pi * np.clip((t - a) / (b - a), 0, 1)) ** 2; soft = lambda q: ramp(0, 1, q)
# He was modelled with his arms out. These turn each part of an arm to where it hangs.
HANG = {"Shoulder": (.32, -1, -.06), "Elbow": (.12, -.9, .44), "Wrist": (.05, -.85, .5)}
def between(a, b): a, b = (np.array(q, float) / np.linalg.norm(q) for q in (a, b)); return Rotation.align_vectors([b, np.cross(a, b)], [a, np.cross(a, b)])[0].as_matrix()
LOOSE = {k: np.eye(3) for k in names}; REST = X; X = dict(X)
for s, e in (("L", 1), ("R", -1)):
    for k, c_ in (("Shoulder", "Elbow"), ("Elbow", "Wrist"), ("Wrist", "Paw")):
        d = REST[c_ + s] - REST[k + s]; way = np.array(HANG[k]) * [e, 1, 1]; way = way / np.linalg.norm(way); LOOSE[k + s] = between(d, way)
        # The palms, which faced the ground, turn in to his sides.
        if k != "Shoulder": LOOSE[k + s] = Rotation.from_rotvec(way * e * -.9).as_matrix() @ LOOSE[k + s]
        X[c_ + s] = X[k + s] + way * np.linalg.norm(d)
    LOOSE["Paw" + s] = LOOSE["Wrist" + s]
class Wolf:
    def rest(s): return {k: (LOOSE[J[k][0]].T if J[k][0] else np.eye(3)) @ s.own[k] @ LOOSE[k] for k in names}
    def __init__(s): s.own = {k: np.eye(3) for k in names}; s.root = X["Hips"].copy()
    def bend(s, k, R): s.own[k] = R @ s.own[k]
    def world(s, k):
        m = J[k][0]
        if m is None: return s.own[k], s.root
        R, q = s.world(m); return R @ s.own[k], q + R @ (X[k] - X[m])
    def leg(s, side, hind, at, heel, pad, out=0.):
        a, b_, c, d = (k + side for k in (("Hip", "Knee", "Hock", "Foot") if hind else ("Shoulder", "Elbow", "Wrist", "Paw"))); e = 1 if side == "L" else -1
        ang = lambda v: np.arctan2(v[1], v[2]); H = s.world(a)[1]; Rp = s.world(J[a][0])[0]; low = X[d] - X[c]; l3 = np.hypot(low[1], low[2]); f3 = ang(low) + heel
        az, ay = at[0] - l3 * np.cos(f3) - H[2], at[1] - l3 * np.sin(f3) - H[1]; r1, r2 = X[b_] - X[a], X[c] - X[b_]; l1, l2 = np.hypot(r1[1], r1[2]), np.hypot(r2[1], r2[2])
        D = np.clip(np.hypot(az, ay), abs(l1 - l2) * 1.03, (l1 + l2) * .998); lean = np.arccos(np.clip((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)) * (1 if hind else -1); f1 = np.arctan2(ay, az) + lean
        kz, ky = l1 * np.cos(f1), l1 * np.sin(f1); f2 = np.arctan2(ay * D / np.hypot(az, ay) - ky, az * D / np.hypot(az, ay) - kz); S_ = RZ(e * out)
        W1, W2, W3, W4 = S_ @ RX(ang(r1) - f1), RZ(e * out * .4) @ RX(ang(r2) - f2), RX(-heel), RX(-pad); s.own[a] = Rp.T @ W1; s.own[b_] = W1.T @ W2; s.own[c] = W2.T @ W3; s.own[d] = W3.T @ W4
    def spine(s, a, twist=0.): [s.bend(k, RY(twist * .33) @ RX(a * .33)) for k in ("Loin", "Ribs", "Chest")]
    def neck(s, down, side=0., tilt=0., level=0.):
        for k, w in (("Neck", .4), ("Nape", .35), ("Head", .25)): s.bend(k, RY(side * w) @ RX(down * w))
        s.bend("Head", RZ(tilt) @ RX(level))
    def arm(s, side, swing, spread, elbow, wrist=0.): e = 1 if side == "L" else -1; s.bend("Shoulder" + side, RZ(e * spread) @ RX(-swing)); s.bend("Elbow" + side, RX(-elbow)); s.bend("Wrist" + side, RX(-wrist))
    def tail(s, *_): pass
FORE, HIND = X["PawL"][[2, 1]], X["FootL"][[2, 1]]
def stand(t):
    d = Wolf(); w = TAU * t; b = np.sin(2 * w); d.root += [.015 * np.sin(w), -.06 + .008 * b, 0]; d.spine(.22 + .03 * b, .06 * np.sin(w)); d.neck(-.2 + .16 * swell(t, .55, .95), .65 * swell(t, .06, .42) - .6 * swell(t, .5, .9), .1 * np.sin(w), .05); d.bend("Jaw", RX(-.22 + .06 * b)); d.tail(.05, .12, w)
    for s, e in (("L", 1), ("R", -1)): d.leg(s, True, HIND + [.1 * e, 0], 0, 0); d.arm(s, .25 + .05 * np.sin(w + e), .1, .35 + .05 * b, .1)
    return d
def walk(t):
    d = Wolf(); w = TAU * t; d.root += [.03 * np.sin(w), -.1 - .02 * np.cos(2 * w), 0]; d.own["Hips"] = RY(.12 * np.sin(w)) @ RX(.12); d.spine(.4, -.3 * np.sin(w)); d.neck(-.45 + .05 * np.sin(2 * w), .1 * np.sin(w)); d.bend("Jaw", RX(-.18)); d.tail(.2, .15, w)
    for s, phase, e in (("L", 0, 1), ("R", .5, -1)):
        f = (t + phase) % 1; step = .95
        if f < .62: q = f / .62; push = soft((q - .6) / .4); z_, y_, heel, pad = .5 - q, .05 * push, -.5 * push, .45 * push
        else: q = (f - .62) / .38; up = np.sin(np.pi * q ** .85); z_, y_, heel, pad = -.5 + soft(q), .14 * up + .05 * (1 - soft(q * 3)), -.5 * (1 - soft(q * 1.7)) - .35 * up, .45 * (1 - soft(q * 2)) - .5 * up
        d.leg(s, True, HIND + [z_ * step, y_], heel, pad); d.arm(s, .35 - .45 * e * np.cos(w), .1, .45 + .2 * e * np.sin(w), .2)
    return d
def run(t):
    # On all fours, a long bounding gallop.
    d = Wolf(); w = TAU * t; d.root = np.array([0, .84 + .07 * np.sin(w + .6), -.35]); d.own["Hips"] = RX(1.12 + .16 * np.sin(w + 2.2)); d.spine(.1 + .34 * np.sin(w + 3.6)); d.neck(-1.1 - .2 * np.sin(w + 3.6), .0, 0, -.25); d.bend("Jaw", RX(.02)); d.tail(-.75 + .15 * np.sin(w), .05, w)
    for s, hind, phase in (("L", True, .0), ("R", True, .09), ("L", False, .5), ("R", False, .62)):
        f = (t + phase) % 1; mid = -.45 if hind else .55; reach = .62
        if f < .3: q = f / .3; z_, y_, heel, pad = .5 - q, 0, -.5 * soft((q - .5) * 2), .4 * soft((q - .5) * 2)
        else: q = (f - .3) / .7; up = np.sin(np.pi * q ** .8); z_, y_, heel, pad = -.5 + soft(q), .32 * up, -.5 * (1 - soft(q * 2)) - (.5 if hind else .9) * up, -.7 * up
        base = np.array((mid, HIND[1])) if hind else np.array((mid, .2)); d.leg(s, hind, base + [z_ * reach * 1.7, y_], heel if hind else heel - .15, pad if hind else pad - .9, .1)
    return d
def howl(t):
    d = Wolf(); w = TAU * t; k = ramp(.08, .3, t) * ramp(.97, .8, t); dip = swell(t, .0, .2); d.root += [0, -.05 - .06 * dip + .02 * k, 0]; d.spine(.25 + .25 * dip - .75 * k); d.neck(.2 * dip - 1.0 * k + .03 * k * np.sin(9 * w), .12 * k * np.sin(2 * w), 0, -.2 * k); d.bend("Jaw", RX(-.1 + .3 * k)); d.tail(-.1 * k, .1, w)
    for s, e in (("L", 1), ("R", -1)): d.leg(s, True, HIND + [.09 * e, 0], 0, 0); d.arm(s, .2 - .7 * k, .12 + .4 * k, .4 + .25 * k, .3); d.bend("Ear" + s, RX(-.5 * k))
    return d
def snarl(t):
    d = Wolf(); w = TAU * t; k = ramp(0, .12, t) * ramp(1, .88, t); sh = .02 * np.sin(17 * w); a = swell(t, .3, .55); b = swell(t, .55, .8); d.root += [0, -.16 * k, .06 * (a + b)]; d.spine(.3 + .3 * k, .5 * a - .5 * b); d.neck(-.3 - .3 * k + sh, -.35 * a + .35 * b, sh, .1); d.bend("Jaw", RX(-.12 + .3 * k + 2 * sh)); d.tail(-.25 * k, .2, 3 * w)
    for s, e, q in (("L", 1, a), ("R", -1, b)): d.leg(s, True, HIND + [.16 * e, 0], 0, 0, .06); d.arm(s, .35 + .75 * q, .42 * k + .5 * q, .75 - .35 * q, .3 - .6 * q); d.bend("Ear" + s, RX(-.9 * k))
    return d
CLIPS = {"Stand": (7, stand), "Walk": (1.15, walk), "Run": (.62, run), "Howl": (5, howl), "Snarl": (2.6, snarl)}

# ---- write
blob, views, accs = bytearray(), [], []
def view(d):
    while len(blob) % 4: blob.append(0)
    views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(d)}); blob.extend(d); return len(views) - 1
def put(a, kind):
    a = np.ascontiguousarray(a); accs.append({"bufferView": view(a.tobytes()), "componentType": {"float32": 5126, "uint32": 5125, "uint8": 5121}[a.dtype.name], "count": len(a), "type": kind} | ({"min": a.reshape(len(a), -1).min(0).tolist(), "max": a.reshape(len(a), -1).max(0).tolist()} if a.dtype.name == "float32" else {})); return len(accs) - 1
def quats(m):
    q = Rotation.from_matrix(m).as_quat()
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0: q[i] *= -1
    return q.astype("f4")
nodes = [{"name": k, "translation": (REST[k] - (REST[J[k][0]] if J[k][0] else 0)).tolist(), "children": [names.index(c) for c in names if J[c][0] == k]} for k in names]
for q in nodes:
    if not q["children"]: del q["children"]
inverse = np.tile(np.eye(4), (len(names), 1, 1)); inverse[:, 3, :3] = [-REST[k] for k in names]
prim = {"attributes": {"POSITION": put(P.astype("f4"), "VEC3"), "NORMAL": put(N.astype("f4"), "VEC3"), "TEXCOORD_0": put(UV.astype("f4"), "VEC2"), "JOINTS_0": put(joint.astype("u1"), "VEC4"), "WEIGHTS_0": put(weight.astype("f4"), "VEC4")}, "indices": put(F.ravel().astype("u4")[:, None], "SCALAR"), "material": 0}
skin = put(inverse.astype("f4"), "MAT4"); anims = []
for name, (length, pose) in CLIPS.items():
    n = max(24, int(length * 12)); t = np.linspace(0, 1, n + 1); all_ = [pose(u % 1) for u in t]; turns = [d.rest() for d in all_]; when = put((t * length).astype("f4")[:, None], "SCALAR"); samplers, channels = [], []
    for i, k in enumerate(names): samplers.append({"input": when, "output": put(quats(np.array([q[k] for q in turns])), "VEC4")}); channels.append({"sampler": len(samplers) - 1, "target": {"node": i, "path": "rotation"}})
    samplers.append({"input": when, "output": put(np.array([d.root for d in all_]).astype("f4"), "VEC3")}); channels.append({"sampler": len(samplers) - 1, "target": {"node": 0, "path": "translation"}}); anims.append({"name": name, "samplers": samplers, "channels": channels})
nodes.append({"name": "Werewolf", "mesh": 0, "skin": 0}); pictures = [view(png(im)), view(png(em))]
j = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0, len(nodes) - 1]}], "nodes": nodes, "meshes": [{"primitives": [prim]}], "skins": [{"joints": list(range(len(names))), "inverseBindMatrices": skin}], "materials": [{"pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": .9}, "emissiveTexture": {"index": 1}, "emissiveFactor": [1, 1, 1]}],
     "textures": [{"source": 0}, {"source": 1}], "images": [{"bufferView": q, "mimeType": "image/png"} for q in pictures], "animations": anims, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(blob) + (-len(blob) % 4)}]}
s = json.dumps(j).encode(); s += b" " * (-len(s) % 4); blob += b"\0" * (-len(blob) % 4)
open(sys.argv[2], "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(s) + len(blob)) + struct.pack("<II", len(s), 0x4E4F534A) + s + struct.pack("<II", len(blob), 0x4E4942) + blob); print("bones", len(names), "triangles", len(F), "bytes", len(blob))
