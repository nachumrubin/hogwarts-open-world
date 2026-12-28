"""Model, coat and teach the werewolf that walks by the Shrieking Shack.

  python3 tools/werewolf.py werewolf.glb
  node tools/menagerie.mjs FOLDER werewolf     # the folder that holds werewolf.glb

He is made here from nothing: a body of blended limbs, tufts of hair laid over it, a painted
coat and five clips. Needs numpy, scipy, Pillow, scikit-image and xatlas.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.sparse import coo_matrix, diags
from scipy.spatial.transform import Rotation
from skimage.measure import marching_cubes
import xatlas

rng = np.random.default_rng(7)
ramp = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))
# ---- joints: parent, place, and how thick he is there. He stands, hunched, and looks along +z.
J = {"Hips": (None, (0, 1.12, -.1), .15), "Loin": ("Hips", (0, 1.28, -.09), .12), "Ribs": ("Loin", (0, 1.46, -.03), .17), "Chest": ("Ribs", (0, 1.66, .06), .2), "Neck": ("Chest", (0, 1.85, .2), .12), "Nape": ("Neck", (0, 1.95, .31), .1), "Head": ("Nape", (0, 2.03, .4), .11), "Jaw": ("Head", (0, 1.985, .45), .05)}
for s, e in (("L", 1), ("R", -1)):
    J |= {"Ear" + s: ("Head", (e * .075, 2.13, .38), .03), "Shoulder" + s: ("Chest", (e * .23, 1.72, .09), .09), "Elbow" + s: ("Shoulder" + s, (e * .33, 1.36, .02), .05), "Wrist" + s: ("Elbow" + s, (e * .37, .98, .17), .04), "Paw" + s: ("Wrist" + s, (e * .375, .86, .22), .05),
          "Hip" + s: ("Hips", (e * .11, 1.08, -.1), .11), "Knee" + s: ("Hip" + s, (e * .17, .66, .12), .065), "Hock" + s: ("Knee" + s, (e * .17, .32, -.19), .04), "Foot" + s: ("Hock" + s, (e * .175, .075, -.1), .05)}
tail = [(0, 1.13, -.2), (0, 1.0, -.32), (0, .84, -.39), (0, .68, -.43), (0, .5, -.48)]
for i in range(4): J[f"Tail{i + 1}"] = (f"Tail{i}" if i else "Hips", tail[i], .045)
names = list(J); X = {k: np.array(v[1], float) for k, v in J.items()}
ends = {k: [X[c] for c in names if J[c][0] == k and not c.startswith(("Ear", "Hip", "Shoulder", "Tail1", "Jaw"))] for k in names}
ends |= {"Head": [np.array((0, 1.98, .68))], "Jaw": [np.array((0, 1.92, .63))], "Tail4": [np.array(tail[4])]} | {q + s: [np.array((e * x, y, z))] for s, e in (("L", 1), ("R", -1)) for q, x, y, z in (("Paw", .38, .66, .3), ("Foot", .18, .03, .14), ("Ear", .1, 2.25, .34))}

# ---- the body: cones with round ends, run together
H = .0085; lo, hi = np.array((-.56, -.03, -.62)), np.array((.56, 2.34, .84)); dims = np.ceil((hi - lo) / H).astype(int)
field = np.full(dims, 9., np.float32)
def limb(a, b, ra, rb, k=.03, flat=1., out=False):
    """A limb from a to b. `flat` squeezes it sideways. `out` cuts it away instead."""
    a, b = np.array(a, float), np.array(b, float); pad = max(ra, rb) + .1; i0 = np.maximum(0, ((np.minimum(a, b) - pad - lo) / H).astype(int)); i1 = np.minimum(dims, ((np.maximum(a, b) + pad - lo) / H).astype(int) + 1)
    gx, gy, gz = np.meshgrid(*[lo[i] + H * np.arange(i0[i], i1[i]) for i in range(3)], indexing="ij", sparse=True); u = b - a; L = u @ u
    t = np.clip(((gx - a[0]) * u[0] + (gy - a[1]) * u[1] + (gz - a[2]) * u[2]) / L, 0, 1); d = np.sqrt(((gx - a[0] - t * u[0]) / flat) ** 2 + (gy - a[1] - t * u[1]) ** 2 + (gz - a[2] - t * u[2]) ** 2) * min(1, flat) - (ra + (rb - ra) * t) * min(1, flat)
    cut = tuple(slice(p, q) for p, q in zip(i0, i1)); f = field[cut]
    if out: field[cut] = np.maximum(f, -d)
    else: h = np.clip(.5 + .5 * (f - d) / k, 0, 1); field[cut] = f * (1 - h) + d * h - k * h * (1 - h)
limb((0, 1.1, -.1), (0, 1.3, -.09), .125, .1, .05, 1.1); limb((0, 1.3, -.09), (0, 1.48, -.03), .1, .155, .06, 1.12); limb((0, 1.48, -.02), (0, 1.68, .05), .16, .185, .06, 1.25); limb((0, 1.72, -.03), (0, 1.86, .14), .13, .11, .06, 1.2)
limb((0, 1.5, .1), (0, 1.74, .17), .07, .1, .05, 1.35)  # breastbone
limb((0, 1.8, .13), (0, 2.0, .35), .12, .085, .06); limb((0, 2.03, .4), (0, 2.045, .44), .098, .088, .04, .95)
limb((0, 2.03, .48), (0, 1.995, .675), .062, .036, .035, .82); limb((0, 2.0, .665), (0, 1.997, .685), .03, .026, .01)
for e in (1, -1):
    limb((e * .05, 2.085, .46), (e * .02, 2.075, .53), .024, .012, .02); limb((e * .055, 2.0, .43), (e * .045, 1.99, .53), .038, .022, .03)  # brow, cheek
    limb((e * .07, 2.12, .385), (e * .098, 2.265, .335), .034, .004, .015)
    limb((e * .09, 1.75, .04), (e * .22, 1.73, .09), .1, .1, .06); limb((e * .23, 1.72, .09), (e * .33, 1.38, .02), .088, .05, .05); limb((e * .325, 1.38, .02), (e * .37, .99, .17), .058, .034, .03); limb((e * .33, 1.33, .03), (e * .345, 1.2, .1), .05, .045, .04)
    limb((e * .37, .98, .17), (e * .378, .87, .22), .036, .045, .02, .8)
    for j, (q, r) in enumerate(((-.036, .0), (-.012, .012), (.014, .01), (.04, -.004))): limb((e * (.378 + q * .7), .85, .225 + r), (e * (.38 + q * 1.3), .755, .275 + r), .019, .015, .01); limb((e * (.38 + q * 1.3), .755, .275 + r), (e * (.38 + q * 1.5), .68, .275 + r), .015, .01, .008)
    limb((e * .35, .92, .22), (e * .31, .83, .27), .018, .012, .01)
    limb((e * .1, 1.1, -.1), (e * .165, .68, .1), .115, .062, .05); limb((e * .13, .95, -.06), (e * .165, .76, .03), .085, .06, .05); limb((e * .17, .66, .11), (e * .17, .33, -.18), .062, .033, .03); limb((e * .17, .6, .04), (e * .17, .48, -.07), .055, .04, .04)
    limb((e * .17, .32, -.19), (e * .175, .08, -.1), .036, .032, .02); limb((e * .175, .06, -.1), (e * .18, .045, .05), .04, .042, .02, 1.15)
    for q in (-.04, 0, .04): limb((e * (.18 + q * .7), .045, .04), (e * (.18 + q * 1.3), .03, .135), .026, .02, .012)
for a, b_, r in zip(tail, tail[1:], (.05, .055, .055, .045)): limb(a, b_, r, r * .8, .03)
limb((0, 1.962, .5), (0, 1.952, .74), .012, .02, out=True, flat=2.6)  # the mouth
limb((0, 1.95, .44), (0, 1.918, .615), .048, .024, .004, .85); limb((0, 1.91, .45), (0, 1.86, .33), .045, .06, .04)
P, F, N, _ = marching_cubes(field, 0, spacing=(H,) * 3); P = P + lo; F = F[:, ::-1].astype(int)
n_ = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); centre = P[F].mean(1)
if (n_ * (centre - [0, 1.3, 0]))[:, 0].sum() < 0: F = F[:, ::-1]
def normals(P, F):
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); o = np.zeros_like(P)
    for i in range(3): np.add.at(o, F[:, i], n)
    return o / np.maximum(1e-12, np.linalg.norm(o, axis=1))[:, None]
lattice = rng.random((64, 64, 64))
def noise(q):
    i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); out = 0
    for a in (0, 1):
        for b_ in (0, 1):
            for c in (0, 1): out = out + lattice[(i[:, 0] + a) % 64, (i[:, 1] + b_) % 64, (i[:, 2] + c) % 64] * np.abs(1 - a - f[:, 0]) * np.abs(1 - b_ - f[:, 1]) * np.abs(1 - c - f[:, 2])
    return out
N = normals(P, F); P = P + N * ((noise(P * np.array((34, 11, 34)) + 7) - .5) * .02 * (1 - ramp(.42, .5, P[:, 2]) * (P[:, 1] > 1.8)) * ramp(.1, .3, P[:, 1]))[:, None]; N = normals(P, F)
import fast_simplification
P, F = fast_simplification.simplify(P.astype("f4"), F.astype("i4"), target_count=17000); P, F = P.astype(float), F.astype(int); N = normals(P, F)

# ---- which bone moves which skin
G = np.zeros((len(P), len(names)))
for i, k in enumerate(names):
    d = np.full(len(P), 9.)
    for q in ends[k]: a = X[k]; u = q - a; t = np.clip((P - a) @ u / (u @ u), 0, 1)[:, None]; d = np.minimum(d, np.linalg.norm(P - a - u * t, axis=1))
    w = (np.maximum(d, .004) / J[k][2]) ** -5.; x, y, z = P.T; b_ = k[:-1] if k[-1] in "LR" else k
    if k[-1] in "LR": w = w * ramp(-.01, .02, x * (1 if k[-1] == "L" else -1))
    if b_ in ("Elbow", "Wrist", "Paw"): w = w * (np.abs(x) > .26)
    if b_ in ("Hips", "Loin", "Ribs"): w = w * (np.abs(x) < .3) * ramp(.85, 1, y)
    if b_ in ("Hip", "Knee", "Hock", "Foot"): w = w * (np.abs(x) < .28) * ramp(1.24, 1.1, y)
    if b_.startswith("Tail"): w = w * ramp(-.17, -.24, z) * (np.abs(x) < .09)
    if b_ == "Ear": w = w * ramp(2.11, 2.15, y)
    if b_ == "Jaw": w = w * (z > .42) * ramp(1.962, 1.952, y) * 30
    if b_ == "Head": w = w * (z > .3)
    G[:, i] = w
G /= G.sum(1, keepdims=True); e_ = np.r_[F[:, :2], F[:, 1:], F[:, ::2]]; touch = coo_matrix((np.ones(2 * len(e_)), (np.r_[e_[:, 0], e_[:, 1]], np.r_[e_[:, 1], e_[:, 0]])), (len(P),) * 2).tocsr(); touch.data[:] = 1; touch = diags(1 / np.asarray(touch.sum(1)).ravel()) @ touch
keep = (P[:, 2] > .46) & (P[:, 1] > 1.86)
for _ in range(6): G = np.where(keep[:, None], G, .45 * G + .55 * (touch @ G))
order = np.argsort(-G, 1)[:, :4]; weight = np.take_along_axis(G, order, 1); weight /= weight.sum(1, keepdims=True); joint = order

# ---- his coat
SIZE = 1024; vm, ix, uv = xatlas.parametrize(P.astype("f4"), F.astype("u4"), N.astype("f4")); P, N, joint, weight, F = P[vm], N[vm], joint[vm], weight[vm], ix.astype(int); UV = uv.astype(float) * [1, .93]
spot = np.full((SIZE, SIZE, 3), np.nan); T_ = UV * SIZE
for f in F:
    q = T_[f]; a0, a1 = np.maximum(0, np.floor(q.min(0) - 1)).astype(int), np.minimum(SIZE - 1, np.ceil(q.max(0) + 1)).astype(int); gx, gy = np.meshgrid(np.arange(a0[0], a1[0] + 1), np.arange(a0[1], a1[1] + 1)); u, v = q[1] - q[0], q[2] - q[0]; det = u[0] * v[1] - u[1] * v[0]
    if abs(det) < 1e-9: continue
    dx, dy = gx + .5 - q[0, 0], gy + .5 - q[0, 1]; a = (dx * v[1] - dy * v[0]) / det; c = (u[0] * dy - u[1] * dx) / det; slack = min(.6, 1.2 / np.sqrt(abs(det))); m = (a > -slack) & (c > -slack) & (a + c < 1 + slack)
    spot[gy[m], gx[m]] = np.stack([1 - a - c, a, c], -1)[m] @ P[f]
full = ~np.isnan(spot[..., 0]); K = spot[full]; x_, y_, z_ = np.abs(K[:, 0]), K[:, 1], K[:, 2]
strand = .5 * noise(K * (190, 26, 190)) + .5 * noise(K * (90, 14, 90) + 5); wob = noise(K * 9) - .5
c = np.array([74, 66, 60.]) * (.45 + 1.1 * strand)[:, None] * (1 + .5 * wob)[:, None]
def lay(colour, k): global c; c = c * (1 - np.asarray(k)[:, None]) + np.array(colour, float) * np.asarray(k)[:, None]
belly = ramp(.02, .12, z_ - .1 * (y_ - 1.2)) * ramp(.16, .06, x_ + .05 * wob) * ramp(1.02, 1.15, y_) * ramp(1.84, 1.7, y_)
c = c * (1 + .75 * belly)[:, None] * (1 - .35 * ramp(.03, -.12, z_) * ramp(1.2, 1.6, y_))[:, None]
paws = np.maximum(ramp(.98, .86, y_) * (x_ > .29), ramp(.12, .06, y_)); lay((38, 32, 30), .85 * paws); lay((24, 20, 19), .7 * ramp(.55, .64, z_) * (y_ > 1.9)); lay((9, 8, 9), ramp(.678, .692, z_) * (y_ > 1.975))
lay((58, 14, 14), ramp(.012, .006, np.abs(y_ - (1.956 - .16 * np.maximum(0, .5 - z_)) )) * (z_ > .47) * (y_ > 1.9) * (x_ < .05)); lay((20, 9, 9), .9 * ramp(.012, .004, np.abs(y_ - 1.955)) * (z_ > .47) * (z_ < .53))
glow = np.zeros_like(c)
for e in (1, -1):
    head = P[(P[:, 2] > .47) & (P[:, 1] > 2.03) & (P[:, 0] * e > .025)]; front = head[np.argmin(np.linalg.norm(head - (e * .052, 2.062, .515), axis=1))]; r = np.linalg.norm(K - front, axis=1)
    lay((12, 9, 9), ramp(.026, .016, r)); lay((235, 178, 40), ramp(.0125, .01, r)); lay((8, 6, 4), ramp(.0048, .0035, r)); glow = glow + np.array([200, 130, 20.]) * (ramp(.0125, .01, r) * (1 - ramp(.0048, .0035, r)))[:, None]
im, em = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE, 3)); im[full] = c; em[full] = glow; idx = distance_transform_edt(~full, return_distances=False, return_indices=True); im = im[idx[0], idx[1]]; em[~full] = 0
# A strip for hair (dark root, pale tip) and one each for claws and teeth.
top = int(SIZE * .945); gx = np.linspace(0, 1, SIZE)
for r in range(top, SIZE): tone = .55 + 1.1 * ((r - top) // 8 % 5) / 5; im[r] = np.array([66, 58, 53]) * tone * (.35 + .95 * gx[:, None])
im[-16:, : SIZE // 2] = (30, 26, 24); im[-16:, SIZE // 2:] = (205, 192, 160); em[top - 4:] = 0
def png(a): s = io.BytesIO(); Image.fromarray(np.clip(a, 0, 255).astype("u1")).save(s, "PNG"); return s.getvalue()

# ---- hair, claws and teeth, each riding on the skin or bone beneath it
extra = [[] for _ in range(6)]; at = len(P)
def spike(base, way, side, long, wide, js, ws, u0, u1, v, bend=(0, 0, 0), three=False):
    global at
    way = np.array(way, float) / np.linalg.norm(way); side = np.cross(way, side); side /= max(1e-6, np.linalg.norm(side)); up = np.cross(side, way); b0 = np.array(base, float); mid = b0 + way * long * .55 + np.array(bend) * long * .3; tip = b0 + way * long + np.array(bend) * long
    pts = [b0 - side * wide, b0 + side * wide, b0 + up * wide * (1.2 if three else .7), mid - side * wide * .6, mid + side * wide * .6, mid + up * wide * .5, tip]; un = [u0, u0, u0, (u0 + u1) / 2, (u0 + u1) / 2, (u0 + u1) / 2, u1]
    extra[0] += pts; extra[1] += [up - side, up + side, up, up - side * .7, up + side * .7, up, way + up]; extra[2] += [(q, v) for q in un]; extra[3] += [js] * 7; extra[4] += [ws] * 7
    extra[5] += [[at + a for a in t] for t in ((0, 2, 5), (0, 5, 3), (2, 1, 4), (2, 4, 5), (1, 0, 3), (1, 3, 4), (3, 5, 6), (5, 4, 6), (4, 3, 6))]; at += 7
area = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1); mids = P[F].mean(1); ax, ay, az = np.abs(mids[:, 0]), mids[:, 1], mids[:, 2]
shag = 1.0 * (ay > 1.6) * (az < .33 + .1 * (ay - 1.9)) * (ax < .28) + .55 * (ay > 1.05) * (ay < 1.7) * (az < 0) * (ax < .22) + .5 * (ax > .26) * (ay > 1.0) * (ay < 1.72) + .55 * (ay > .4) * (ay < 1.05) * (ax < .26) * (az < .06) + 1.1 * (az < -.24) * (ay > .45) + .35 * (ay > 1.86) * (az > .3) * (az < .47) + .3 * (az > .1) * (ay > 1.4) * (ay < 1.8)
pick = rng.choice(len(F), 1500, p=area * shag / (area * shag).sum())
for f in pick:
    w = rng.dirichlet((1, 1, 1)); q = w @ P[F[f]]; n = w @ N[F[f]]; n /= np.linalg.norm(n); near = F[f][np.argmax(w)]; flow = np.array((0, -1., -.55)) if q[1] < 1.95 else np.array((0, -.25, -1.)); flow = flow - n * (flow @ n) + rng.normal(0, .22, 3); flow /= np.linalg.norm(flow)
    mane = ramp(1.6, 1.8, q[1]) * (q[2] < .34) + .5 * (q[2] < -.24); long = (.055 + .07 * mane) * rng.uniform(.7, 1.35); spike(q - n * .006, flow + n * (.32 + .25 * mane), n, long, .007 + .005 * mane, joint[near], weight[near], .02, .95, .95 + .03 * rng.random(), bend=-n * .25 + np.array((0, -.12, 0)))
one = lambda k: (np.array([names.index(k), 0, 0, 0]), np.array([1., 0, 0, 0]))
for s, e in (("L", 1), ("R", -1)):
    for q, r in ((-.036, .0), (-.012, .012), (.014, .01), (.04, -.004)): spike((e * (.38 + q * 1.5), .688, .275 + r), (0, -1, -.12), (0, 0, 1), .062, .0075, *one("Paw" + s), .1, .3, .995, (0, 0, -.25), True)
    spike((e * .311, .835, .268), (0, -1, .25), (0, 0, 1), .045, .007, *one("Paw" + s), .1, .3, .995, (0, 0, -.2), True)
    for q in (-.04, 0, .04): spike((e * (.18 + q * 1.3), .032, .145), (0, -.25, 1), (0, 1, 0), .048, .008, *one("Foot" + s), .1, .3, .995, (0, -.3, 0), True)
    for z_0, l in ((.665, .02), (.645, .036), (.62, .017), (.6, .019), (.58, .016), (.56, .014)): spike((e * (.012 + .16 * (.69 - z_0)), 1.978, z_0), (0, -1, 0), (0, 0, 1), l, .0045, *one("Head"), .6, .9, .995, three=True)
    for z_0, l in ((.605, .018), (.59, .032), (.568, .016), (.55, .016), (.53, .014)): spike((e * (.008 + .16 * (.63 - z_0)), 1.932, z_0), (0, 1, 0), (0, 0, 1), l, .0045, *one("Jaw"), .6, .9, .995, three=True)
e0 = [np.array(q, float) for q in extra[:5]]; P, N, UV = np.r_[P, e0[0]], np.r_[N, e0[1] / np.linalg.norm(e0[1], axis=1)[:, None]], np.r_[UV, e0[2]]; joint, weight, F = np.r_[joint, e0[3].astype(int)], np.r_[weight, e0[4]], np.r_[F, np.array(extra[5])]

# ---- poses, as world rotations of each bone
def about(axis, a): return Rotation.from_rotvec(np.array(axis, float) * a).as_matrix()
RX, RY, RZ = (lambda a, u=u: about(u, a) for u in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
TAU = 2 * np.pi; swell = lambda t, a, b: np.sin(np.pi * np.clip((t - a) / (b - a), 0, 1)) ** 2; soft = lambda q: ramp(0, 1, q)
class Wolf:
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
    def tail(s, lift, wag, w): [s.bend(f"Tail{i + 1}", RY(wag * np.sin(w - i * .7)) @ RX(lift if i == 0 else lift * .3)) for i in range(4)]
FORE, HIND = X["PawL"][[2, 1]], X["FootL"][[2, 1]]
def stand(t):
    d = Wolf(); w = TAU * t; b = np.sin(2 * w); d.root += [.015 * np.sin(w), -.06 + .008 * b, 0]; d.spine(.22 + .03 * b, .06 * np.sin(w)); d.neck(-.2 + .16 * swell(t, .55, .95), .65 * swell(t, .06, .42) - .6 * swell(t, .5, .9), .1 * np.sin(w), .05); d.bend("Jaw", RX(.12 + .06 * b)); d.tail(.05, .12, w)
    for s, e in (("L", 1), ("R", -1)): d.leg(s, True, HIND + [.1 * e, 0], 0, 0); d.arm(s, .25 + .05 * np.sin(w + e), .1, .35 + .05 * b, .1)
    return d
def walk(t):
    d = Wolf(); w = TAU * t; d.root += [.03 * np.sin(w), -.1 - .02 * np.cos(2 * w), 0]; d.own["Hips"] = RY(.12 * np.sin(w)) @ RX(.12); d.spine(.4, -.3 * np.sin(w)); d.neck(-.45 + .05 * np.sin(2 * w), .1 * np.sin(w)); d.bend("Jaw", RX(.16)); d.tail(.2, .15, w)
    for s, phase, e in (("L", 0, 1), ("R", .5, -1)):
        f = (t + phase) % 1; step = .95
        if f < .62: q = f / .62; push = soft((q - .6) / .4); z_, y_, heel, pad = .5 - q, .05 * push, -.5 * push, .45 * push
        else: q = (f - .62) / .38; up = np.sin(np.pi * q ** .85); z_, y_, heel, pad = -.5 + soft(q), .14 * up + .05 * (1 - soft(q * 3)), -.5 * (1 - soft(q * 1.7)) - .35 * up, .45 * (1 - soft(q * 2)) - .5 * up
        d.leg(s, True, HIND + [z_ * step, y_], heel, pad); d.arm(s, .35 - .45 * e * np.cos(w), .1, .45 + .2 * e * np.sin(w), .2)
    return d
def run(t):
    # On all fours, a long bounding gallop.
    d = Wolf(); w = TAU * t; d.root = np.array([0, .84 + .07 * np.sin(w + .6), -.35]); d.own["Hips"] = RX(1.12 + .16 * np.sin(w + 2.2)); d.spine(.2 + .5 * np.sin(w + 3.6)); d.neck(-1.15 - .15 * np.sin(w), .0, 0, -.25); d.bend("Jaw", RX(.3)); d.tail(-.75 + .15 * np.sin(w), .05, w)
    for s, hind, phase in (("L", True, .0), ("R", True, .09), ("L", False, .5), ("R", False, .62)):
        f = (t + phase) % 1; mid = -.45 if hind else .55; reach = .62
        if f < .3: q = f / .3; z_, y_, heel, pad = .5 - q, 0, -.5 * soft((q - .5) * 2), .4 * soft((q - .5) * 2)
        else: q = (f - .3) / .7; up = np.sin(np.pi * q ** .8); z_, y_, heel, pad = -.5 + soft(q), .32 * up, -.5 * (1 - soft(q * 2)) - (.5 if hind else .9) * up, -.7 * up
        base = np.array((mid, HIND[1])) if hind else np.array((mid, .16)); d.leg(s, hind, base + [z_ * reach * 1.7, y_], heel if hind else heel - .15, pad if hind else pad - .9, .1)
    return d
def howl(t):
    d = Wolf(); w = TAU * t; k = ramp(.08, .3, t) * ramp(.97, .8, t); dip = swell(t, .0, .2); d.root += [0, -.05 - .06 * dip + .02 * k, 0]; d.spine(.25 + .25 * dip - .75 * k); d.neck(.2 * dip - 1.35 * k + .03 * k * np.sin(9 * w), .12 * k * np.sin(2 * w), 0, -.5 * k); d.bend("Jaw", RX(.1 + .42 * k)); d.tail(-.1 * k, .1, w)
    for s, e in (("L", 1), ("R", -1)): d.leg(s, True, HIND + [.09 * e, 0], 0, 0); d.arm(s, .2 - .7 * k, .12 + .4 * k, .4 + .25 * k, .3); d.bend("Ear" + s, RX(-.5 * k))
    return d
def snarl(t):
    d = Wolf(); w = TAU * t; k = ramp(0, .12, t) * ramp(1, .88, t); sh = .02 * np.sin(17 * w); a = swell(t, .3, .55); b = swell(t, .55, .8); d.root += [0, -.16 * k, .06 * (a + b)]; d.spine(.3 + .3 * k, .5 * a - .5 * b); d.neck(-.3 - .3 * k + sh, -.35 * a + .35 * b, sh, .1); d.bend("Jaw", RX(.12 + .4 * k + 2 * sh)); d.tail(-.25 * k, .2, 3 * w)
    for s, e, q in (("L", 1, a), ("R", -1, b)): d.leg(s, True, HIND + [.16 * e, 0], 0, 0, .06); d.arm(s, .5 + 1.3 * q, .3 * k + .35 * q, .9 - .5 * q, .5 - .7 * q); d.bend("Ear" + s, RX(-.9 * k))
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
nodes = [{"name": k, "translation": (X[k] - (X[J[k][0]] if J[k][0] else 0)).tolist(), "children": [names.index(c) for c in names if J[c][0] == k]} for k in names]
for q in nodes:
    if not q["children"]: del q["children"]
inverse = np.tile(np.eye(4), (len(names), 1, 1)); inverse[:, 3, :3] = [-X[k] for k in names]
prim = {"attributes": {"POSITION": put(P.astype("f4"), "VEC3"), "NORMAL": put(N.astype("f4"), "VEC3"), "TEXCOORD_0": put(UV.astype("f4"), "VEC2"), "JOINTS_0": put(joint.astype("u1"), "VEC4"), "WEIGHTS_0": put(weight.astype("f4"), "VEC4")}, "indices": put(F.ravel().astype("u4")[:, None], "SCALAR"), "material": 0}
skin = put(inverse.astype("f4"), "MAT4"); anims = []
for name, (length, pose) in CLIPS.items():
    n = max(24, int(length * 12)); t = np.linspace(0, 1, n + 1); all_ = [pose(u % 1) for u in t]; when = put((t * length).astype("f4")[:, None], "SCALAR"); samplers, channels = [], []
    for i, k in enumerate(names): samplers.append({"input": when, "output": put(quats(np.array([d.own[k] for d in all_])), "VEC4")}); channels.append({"sampler": len(samplers) - 1, "target": {"node": i, "path": "rotation"}})
    samplers.append({"input": when, "output": put(np.array([d.root for d in all_]).astype("f4"), "VEC3")}); channels.append({"sampler": len(samplers) - 1, "target": {"node": 0, "path": "translation"}}); anims.append({"name": name, "samplers": samplers, "channels": channels})
nodes.append({"name": "Werewolf", "mesh": 0, "skin": 0}); pictures = [view(png(im)), view(png(em))]
j = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0, len(nodes) - 1]}], "nodes": nodes, "meshes": [{"primitives": [prim]}], "skins": [{"joints": list(range(len(names))), "inverseBindMatrices": skin}], "materials": [{"pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": .9}, "emissiveTexture": {"index": 1}, "emissiveFactor": [1, 1, 1]}],
     "textures": [{"source": 0}, {"source": 1}], "images": [{"bufferView": q, "mimeType": "image/png"} for q in pictures], "animations": anims, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(blob) + (-len(blob) % 4)}]}
s = json.dumps(j).encode(); s += b" " * (-len(s) % 4); blob += b"\0" * (-len(blob) % 4)
open(sys.argv[1], "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(s) + len(blob)) + struct.pack("<II", len(s), 0x4E4F534A) + s + struct.pack("<II", len(blob), 0x4E4942) + blob); print("bones", len(names), "triangles", len(F), "bytes", len(blob))
