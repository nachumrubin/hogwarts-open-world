"""Turn a Meshy person in an A-pose into someone who can walk about the game.

  python3 tools/cast.py tools/cast/boy.json MODEL.glb AnimationLibrary_Godot_Standard.gltf public/people/boy.glb

The JSON holds what has to be read off each model: where the joints are, and a
few heights. The clips are from Quaternius' Universal Animation Library (CC0).
Needs numpy, scipy and Pillow, and node for the levels of detail.
"""
import io, json, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from face import face

FPS = 30
COMPONENT = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
TYPE = {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}


def reader(j, blob):
    def read(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]
        c = COMPONENT[a["type"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        t = np.dtype(TYPE[a["componentType"]]); step = v.get("byteStride", c * t.itemsize)
        if step == c * t.itemsize:
            return np.frombuffer(blob, t, a["count"] * c, o).reshape(-1, c)
        return np.stack([np.frombuffer(blob, t, c, o + k * step) for k in range(a["count"])])
    return read


# ---- quaternions, xyzw
def mul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0); bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
                     aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def inv(q): return np.asarray(q, float) * [-1, -1, -1, 1]
def rot(q, v):
    q = np.asarray(q, float); v = np.asarray(v, float); u = q[..., :3]; t = 2 * np.cross(u, v)
    return v + q[..., 3:] * t + np.cross(u, t)
def between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    q = np.r_[np.cross(a, b), 1 + a @ b]; return q / np.linalg.norm(q)
def lerp(times, values, t):
    i = np.clip(np.searchsorted(times, t, "right") - 1, 0, max(0, len(times) - 2))
    if len(times) == 1: return np.repeat(values[:1], len(t), 0)
    k = np.clip((t - times[i]) / (times[i + 1] - times[i]), 0, 1)[:, None]; a, b = values[i], values[i + 1]
    if values.shape[1] == 4:
        b = np.where((a * b).sum(1, keepdims=True) < 0, -b, b); q = a + (b - a) * k
        return q / np.linalg.norm(q, axis=1, keepdims=True)
    return a + (b - a) * k


who = json.load(open(sys.argv[1])); source, library, target = sys.argv[2:5]; SIZE = who["height"]
raw = open(source, "rb").read(); size = struct.unpack("<I", raw[12:16])[0]
doc = json.loads(raw[20:20 + size]); blob = raw[28 + size:]; read = reader(doc, blob)
prim = doc["meshes"][0]["primitives"][0]
P, N, UV = (read(prim["attributes"][k]).astype(float) for k in ("POSITION", "NORMAL", "TEXCOORD_0"))
F = read(prim["indices"]).reshape(-1, 3).astype(int)
# What tools/tailor.py added: 1 skirt, 2 lining, 3 bare leg.
PART = read(prim["attributes"]["_PART"]).ravel().round().astype(int) if "_PART" in prim["attributes"] else np.zeros(len(P), int)
def picture(ref):
    v = doc["bufferViews"][doc["images"][(lambda t: t["source"] if "source" in t else t["extensions"]["EXT_texture_webp"]["source"])(doc["textures"][ref["index"]])]["bufferView"]]; o = v.get("byteOffset", 0)
    return Image.open(io.BytesIO(blob[o:o + v["byteLength"]])).convert("RGB")
material = doc["materials"][0]; base = picture(material["pbrMetallicRoughness"]["baseColorTexture"]); normal = picture(material["normalTexture"]) if "normalTexture" in material else Image.new("RGB", base.size, (128, 128, 255))
ramp = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))

for ex, ey, wide in who.get("pupils", []):  # eyes left blank in the picture, for when he is too far off to have real ones
    im = np.array(base); rng = np.random.default_rng(1); m_ = P[F].mean(1); f_ = F[(np.hypot(m_[:, 0] - ex, m_[:, 1] - ey) < wide * 1.6) & (m_[:, 2] > 0) & (N[F].mean(1)[:, 2] > 0.2)]
    w_ = rng.dirichlet((1, 1, 1), (len(f_), 30000)); at_ = np.einsum("fkc,fcd->fkd", w_, P[f_]).reshape(-1, 3); uv_ = np.einsum("fkc,fcd->fkd", w_, UV[f_]).reshape(-1, 2); d_ = np.hypot(at_[:, 0] - ex, at_[:, 1] - ey) / wide
    q_ = (uv_ % 1 * [base.width, base.height]).astype(int); ring = d_ < 1; im[q_[ring, 1], q_[ring, 0]] = np.where(d_[ring, None] < 0.45, [[12, 12, 14]], [[74, 104, 66]]); base = Image.fromarray(im); print("pupil", len(f_), ring.sum())
if "beard" in who:  # bald patches in a beard are painted over with the hair beside them
    im = np.array(base).astype(float); h_ = len(im); mask = Image.new("1", base.size); pen = ImageDraw.Draw(mask); m_ = P[F].mean(1); (y0, y1), (mx_, my_) = who["beard"]["y"], who["beard"]["mouth"]
    for f_ in F[(m_[:, 1] > y0) & (m_[:, 1] < y1) & (m_[:, 2] > 0) & ~((np.abs(m_[:, 0]) < mx_) & (m_[:, 1] > my_))]: pen.polygon([tuple(q * h_) for q in UV[f_] % 1], fill=1, outline=1)
    bald = np.array(mask) & (im[..., 0] > 95) & (im[..., 0] - im[..., 2] > 28); bald = np.array(Image.fromarray(bald).filter(ImageFilter.MaxFilter(7))) & np.array(mask)
    grain = np.random.default_rng(3).normal(0, 1, im.shape[:2]); im[bald] = (np.array([52, 42, 35]) + 9 * grain[..., None])[bald]; base = Image.fromarray(np.clip(im, 0, 255).astype("u1")); print("beard", bald.sum())

# ---- skeleton, in the model's own units. Joints at the side are given for his left.
J = {}
def joint(name, parent, at): J[name] = (parent, np.array(at, float))
TREE = {"Hips": None, "Spine1": "Hips", "Spine2": "Spine1", "Chest": "Spine2", "Neck": "Chest", "Head": "Neck"}
SIDES = {"Clavicle": "Chest", "Arm": "Clavicle", "Forearm": "Arm", "Hand": "Forearm", "Fingers": "Hand", "Tips": "Fingers", "Thumb": "Hand", "Thigh": "Hips", "Shin": "Thigh", "Foot": "Shin", "Toe": "Foot"}
for n, m in TREE.items(): joint(n, m, who["joints"][n])
for s, e in ((1, "L"), (-1, "R")):
    for n, m in SIDES.items(): a = who["joints"][n]; joint(n + e, m if m in TREE else m + e, (s * a[0], a[1], a[2]))
# The robe hangs from the waist in seven strips of three.
HANG = [(n, *v) for n, v in who["robe"]["strips"].items()]
HANG = [(n.replace("L", "R"), -a, b, -c, d) for n, a, b, c, d in HANG[:0:-1]] + HANG
LEVEL = who["robe"]["levels"]
for n, x0, z0, x1, z1 in HANG:
    for i in range(3):
        k = (LEVEL[0] - LEVEL[i]) / (LEVEL[0] - LEVEL[3])
        joint(f"{n}{i + 1}", f"{n}{i}" if i else "Hips", (x0 + (x1 - x0) * k, LEVEL[i], z0 + (z1 - z0) * k))
RAISED = None
if "tpose" in who:  # arms held straight out are first let down to where the rest of this expects them
    q_ = who["tpose"]; a_ = np.radians(q_["angle"]); sx, sy = who["joints"]["Arm"][:2]
    def lower(v, share):
        s_ = np.where(v[:, 0] < 0, -1, 1); c, d = np.cos(a_ * share), np.sin(a_ * share); u, w = np.abs(v[:, 0]) - sx, v[:, 1] - sy
        return np.c_[s_ * (sx + u * c + w * d), sy - u * d + w * c, v[:, 2]]
    RAISED = ramp(*q_["blend"], np.abs(P[:, 0]) - q_.get("slope", 0) * (P[:, 1] - sy)) * np.where(np.abs(P[:, 0]) > q_["free"], 1, ramp(q_["under"] - 0.02, q_["under"] + 0.06, P[:, 1])) * ramp(q_.get("over", 9), q_.get("over", 9) - 0.04, P[:, 1]); tip = P + N * 1e-3; P = lower(P, RAISED); N = lower(tip, RAISED) - P; N /= np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))
    for n in ("Forearm", "Hand", "Fingers", "Tips", "Thumb"):
        who["joints"][n] = lower(np.array([who["joints"][n]], float), np.ones(1))[0].tolist()
        for e in "LR": J[n + e] = (J[n + e][0], np.array(who["joints"][n]) * [1 if e == "L" else -1, 1, 1])
names = list(J); at = {n: k for k, n in enumerate(names)}; pos = np.array([J[n][1] for n in names]); parent = [at.get(J[n][0], -1) for n in names]

# ---- which part is which
_, weld = np.unique(np.round(P * 1e5).astype(int), axis=0, return_inverse=True); weld = weld.ravel(); W = weld[F]; count = weld.max() + 1
Q = np.zeros((count, 3)); Q[weld] = P; Nw = np.zeros((count, 3)); np.add.at(Nw, weld, N); x, y, z = Q.T; side = np.abs(x); P = Q[weld]
edge = np.unique(np.sort(np.r_[W[:, :2], W[:, 1:], W[:, ::2]], 1), axis=0); edge = edge[edge[:, 0] != edge[:, 1]]
touch = coo_matrix((np.ones(2 * len(edge)), (np.r_[edge[:, 0], edge[:, 1]], np.r_[edge[:, 1], edge[:, 0]])), (count, count)).tocsr()
touch = diags(1 / np.maximum(1, np.asarray(touch.sum(1)).ravel())) @ touch
def pieces(mask):
    e = edge[mask[edge].all(1)]; return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (count, count)), False)[1]
waist = LEVEL[0]; pit = who["armpit"]
border = np.where(y < pit[1], pit[0] + (pit[1] - y) * who.get("flare", 0.35), pit[0] - (y - pit[1]) * who.get("shoulder", 0.29))
if who.get("held"): border = border + 9
if RAISED is not None: arms_ = np.zeros(count); arms_[weld] = RAISED; border = np.where(arms_ > 0.5, 0, 9)
if "hands" in who:  # hands that rest on the cloth: told apart by their light colour, and cut loose from it
    box = who["hands"]; tone = np.asarray(base.convert("L"), float); tone = tone[np.clip((UV[:, 1] % 1 * tone.shape[0]).astype(int), 0, tone.shape[0] - 1), np.clip((UV[:, 0] % 1 * tone.shape[1]).astype(int), 0, tone.shape[1] - 1)]
    light = np.bincount(weld, tone, count) / np.bincount(weld, minlength=count); zone = (y < box["top"]) & (y > box["bottom"]) & (z > box["back"]) & (side > box["in"]); hand = zone & (light > box["light"])
    for _ in range(4): hand = zone & (np.asarray(touch @ hand.astype(float)) > 0.45)
    part = pieces(hand); big = np.bincount(part[hand], minlength=count); hand &= big[part] > 40
    border = np.where(y < box["top"], np.where(hand, 0, 9), border); mixed = hand[W].any(1) & ~hand[W].all(1) & (y[W].max(1) < box["top"]); F, W = F[~mixed], W[~mixed]; print("hands", hand.sum(), "cut", mixed.sum())
    edge = np.unique(np.sort(np.r_[W[:, :2], W[:, 1:], W[:, ::2]], 1), axis=0); edge = edge[edge[:, 0] != edge[:, 1]]; touch = coo_matrix((np.ones(2 * len(edge)), (np.r_[edge[:, 0], edge[:, 1]], np.r_[edge[:, 1], edge[:, 0]])), (count, count)).tocsr(); touch = diags(1 / np.maximum(1, np.asarray(touch.sum(1)).ravel())) @ touch
if "cut" in who:  # sleeves that have grown together with the coat below this height
    out_ = (side > border) & (y < pit[1] - 0.05); mixed = out_[W].any(1) & ~out_[W].all(1) & (y[W].max(1) < who["cut"]); F, W = F[~mixed], W[~mixed]; print("cut", mixed.sum())
    e_ = np.r_[W[:, :2], W[:, 1:]]; lot = connected_components(coo_matrix((np.ones(len(e_)), (e_[:, 0], e_[:, 1])), (count, count)), False)[1][W[:, 0]]; keep = (np.bincount(lot)[lot] > 160) | (y[W].min(1) > who["cut"]); print("scraps", (~keep).sum()); F, W = F[keep], W[keep]
    edge = np.unique(np.sort(np.r_[W[:, :2], W[:, 1:], W[:, ::2]], 1), axis=0); edge = edge[edge[:, 0] != edge[:, 1]]; touch = coo_matrix((np.ones(2 * len(edge)), (np.r_[edge[:, 0], edge[:, 1]], np.r_[edge[:, 1], edge[:, 0]])), (count, count)).tocsr(); touch = diags(1 / np.maximum(1, np.asarray(touch.sum(1)).ravel())) @ touch
skirt = np.zeros(count, bool); skirt[weld[PART == 1]] = True
low = (y < waist) & (side < border) & ~skirt; clear = low & (y < who["robe"]["clear"]); part = pieces(clear); legs = set(part[clear & (y < LEVEL[3] - 0.12)])
bare = np.zeros(count, bool); bare[weld[PART == 3]] = True
if who["robe"].get("whole"): legs = set()  # nothing but dress, for one who floats
leg = clear & (np.isin(part, list(legs)) | bare); robe = clear & ~leg
if "legs" in who["robe"]: a, b = who["robe"]["legs"]; leg = clear & (side < a) & (z > b); robe = clear & ~leg  # a cloak that has grown together with the shoes
if "shoes" in who["robe"]: leg = clear & (y < who["robe"]["shoes"]); robe = clear & ~leg  # a gown that has grown together with the shoes
# Between there and the waist, each point belongs to whichever it is closer to along the cloth.
for _ in range(60):
    near = [np.asarray((touch @ m.astype(float))) for m in (leg, robe)]; free = low & ~leg & ~robe & (near[0] + near[1] > 0)
    if not free.any(): break
    leg |= free & (near[0] >= near[1]); robe |= free & (near[0] < near[1])
print("leg", leg.sum(), "robe", robe.sum(), "pieces", len(set(part[clear])))
stiff = np.zeros(count, bool)
if who["robe"].get("stiff"): stiff, leg, robe = robe, leg | robe, stiff  # leather lies on the thighs and does not swing by itself
G = np.zeros((count, len(names)))
def add(name, w, by_side=False):
    if by_side:
        # Between the legs the two sides share.
        l = ramp(-0.025, 0.025, x); G[:, at[name + "L"]] += w * l; G[:, at[name + "R"]] += w * (1 - l)
    else: G[:, at[name]] += w
def stack(value, stops):
    """Shares along a limb. stops: (where the next joint takes over, half the blend)."""
    left = np.ones(count); out = []
    for where, soft in stops: t = ramp(where - soft, where + soft, value); out.append(left * (1 - t)); left = left * t
    return out + [left]
A = [np.array(who["joints"][n], float) for n in ("Arm", "Forearm", "Hand", "Fingers", "Tips")]; M = np.c_[side, y, z]; unit = lambda v: v / np.linalg.norm(v)
def past(i, a, b): return ramp(a, b, (M - A[i]) @ unit(unit(A[i] - A[i - 1]) + unit(A[min(i + 1, 4)] - A[i] if i < 4 else A[4] - A[3])))
reach_ = (M - A[0]) @ unit(A[1] - A[0]); arm = ramp(-0.04, 0.04, side - border) * ramp(-0.06, 0.08, reach_)
arm = np.where(y < pit[1] - 0.05, side > border, arm) * ~skirt
if RAISED is not None: arm = arms_
if who.get("held"): arm = arm * 0  # arms that keep their pose: hands on the hips, or full
f, h, g, t = past(1, -0.07, 0.07), past(2, -0.025, 0.025), past(3, -0.02, 0.02), past(4, -0.015, 0.015)
tx, tz = who["thumb"]; thumb = ramp(tz - 0.008, tz + 0.01, z) * ramp(tx + 0.006, tx - 0.006, side) * h * (y < A[2][1] - 0.03)
for name, w in (("Arm", 1 - f), ("Forearm", f * (1 - h)), ("Hand", f * h * (1 - g) * (1 - thumb)), ("Fingers", h * g * (1 - t) * (1 - thumb)), ("Tips", h * g * t * (1 - thumb)), ("Thumb", h * thumb)): add(name, arm * w, True)
far_ = side > who.get("raised", 9)  # hands held up beside the face go with the shoulders, not with the head
trunk = (1 - arm) * ~leg * ~robe * ~skirt; JY = {n: who["joints"][n][1] for n in TREE}
hips, s1, s2, chest, neck = stack(np.where(far_, np.minimum(y, JY["Neck"] - 0.05), y), [(JY["Spine1"] - 0.02, 0.09), (JY["Spine2"] - 0.01, 0.07), (JY["Chest"] - 0.01, 0.07), (JY["Neck"] + 0.015, 0.03)])
# The jaw goes with the head, so the neck gives way along a slope.
head = ramp(who["jaw"], who["jaw"] + 0.05, y + 0.55 * z) * (y > JY["Neck"] - 0.02)
if "curls" in who:  # a bob hangs beside the neck, and turns with the head
    head = np.maximum(head, ramp(who["curls"], who["curls"] + 0.012, y) * ramp(0.075, 0.09, np.hypot(x, np.minimum(0, z + 0.0) * 1.15)) * (z < 0.06))
head = np.where(np.isin(np.arange(count), weld[PART == 4]), 1.0, head)  # a bun
if "cowl" in who: head = head * ramp(who["cowl"] + 0.05, who["cowl"], side)  # a hood turns with the head, but the cape below it lies on the shoulders
head = np.where(far_, 0, head)
collar = ramp(0.05, 0.17, side) * 0.5 * (y > JY["Chest"]) * (y < JY["Neck"] + 0.02)
for name, w in (("Hips", hips), ("Spine1", s1), ("Spine2", s2), ("Neck", neck)): add(name, trunk * w * (1 - head))
add("Chest", trunk * chest * (1 - collar) * (1 - head)); add("Clavicle", trunk * chest * collar * (1 - head), True); add("Head", trunk * head)
K = {n: who["joints"][n] for n in ("Thigh", "Shin", "Foot", "Toe")}
pelvis, thigh, shin, foot = stack(-y, [(-K["Thigh"][1] + 0.045, 0.085), (-K["Shin"][1], 0.07), (-K["Foot"][1] - 0.005, 0.03)]); thigh = thigh + shin * stiff; shin = shin * ~stiff; toe = ramp(K["Toe"][2] - 0.03, K["Toe"][2] + 0.03, z) * foot
add("Hips", leg * pelvis)
for name, w in (("Thigh", thigh), ("Shin", shin), ("Foot", foot - toe), ("Toe", toe)): add(name, leg * w, True)
# A skirt goes with both thighs, more with the nearer one, and hangs from the hips.
sway = ramp(-K["Thigh"][1] - 0.02, -K["Thigh"][1] + 0.2, -y) * 0.98 * skirt; share = ramp(-0.12, 0.12, x)
G[:, at["ThighL"]] += sway * share; G[:, at["ThighR"]] += sway * (1 - share); add("Hips", skirt * (1 - sway))
# Robe: around the body by angle, down it by height.
turn = lambda px, pz: np.arctan2(px, -np.asarray(pz)); drop = np.clip((LEVEL[0] - y) / (LEVEL[0] - LEVEL[3]), 0, 1)
posts = np.array([turn(x0 + (x1 - x0) * drop, z0 + (z1 - z0) * drop) for _, x0, z0, x1, z1 in HANG]); posts[3] = 0; angle = turn(x, z)
place = np.array([np.interp(angle[i], posts[:, i], np.arange(7)) if robe[i] else 0 for i in range(count)])
i0 = np.minimum(5, place.astype(int)); kx = ramp(0, 1, place - i0); i1 = i0 + 1
if who["robe"].get("closed"):  # a gown goes on across the front, from the last strip to the first
    gap = 2 * np.pi + posts[0] - posts[6]; past_ = np.where(angle > 0, angle - posts[6], angle + 2 * np.pi - posts[6]) / gap; front = robe & (past_ > 0) & (past_ < 1); i0 = np.where(front, 6, i0); i1 = np.where(front, 0, i1); kx = np.where(front, ramp(0, 1, past_), kx)
hang = ramp(waist, waist - 0.13, y) * robe
for level, w in enumerate(stack(-y, [(-LEVEL[1], 0.09), (-LEVEL[2], 0.09)])):
    for c in range(7): add(f"{HANG[c][0]}{level + 1}", w * hang * ((i0 == c) * (1 - kx) + (i1 == c) * kx))
add("Hips", robe * (1 - hang))
G /= np.maximum(1e-9, G.sum(1, keepdims=True))
# Smooth every border, but keep hands, head and feet crisp.
still = (h > 0.5) & (arm > 0.5) | (head > 0.98) | leg & (y < K["Foot"][1] + 0.05) | robe & (y < waist - 0.02) | skirt
for _ in range(9): G = np.where(still[:, None], G, 0.45 * G + 0.55 * (touch @ G))
order = np.argsort(-G, 1)[:, :4]; weight = np.take_along_axis(G, order, 1); weight /= weight.sum(1, keepdims=True)

# ---- what can be dyed: tie, hair, skin, and the lining of the robe
tone = np.array(base.resize((2048, 2048), Image.BOX)).astype(float); px = (UV % 1 * 2047).astype(int); r_, g_, b_ = tone[px[:, 1], px[:, 0]].T
Y, X_, Z = P[:, 1], np.abs(P[:, 0]), P[:, 2]; lum = (r_ + g_ + b_) / 3; T_ = who["tie"]; E_ = who["eyes"]
tie = (X_ < T_[0]) & (Y > T_[1]) & (Y < T_[2]) & (Z > 0.05); skull = head[weld] > 0.5; even = (Nw / np.maximum(1e-9, np.linalg.norm(Nw, axis=1, keepdims=True)))[weld]
crease = np.zeros(count, bool); np.logical_or.at(crease, weld, (even * N).sum(1) < 0.93); N = np.where((skull & ~crease[weld])[:, None], even, N); eyes = (X_ < E_[0]) & (Y > E_[1]) & (Y < E_[2]) & (Z > 0.05)
neck_ = (Y - Y.min() > 0.777 * np.ptp(Y)) & (np.hypot(X_, Z) < 0.13); skin = (skull | neck_ | ((h * arm)[weld] > 0.3) | (PART == 3) | bool(who.get("rolled")) & ((f * arm)[weld] > 0.02)); hair = skull & ~eyes
inner = robe[weld] & ((N[:, [0, 2]] * P[:, [0, 2]]).sum(1) < 0) | (PART == 2)
if who.get("plain"): tie = tie & False; inner = inner & False  # no house colours on a teacher
dye = (np.c_[tie, hair, skin, inner] * 255).astype("u1")

# ---- a new sheet: skin and hair keep every pixel, plain cloth gives up its room
SHEET = 2048; big = base.width; island = connected_components(coo_matrix((np.ones(2 * len(F)), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (len(P), len(P))), False)[1]
for q in (1, 2): island[PART == q] = island.max() + 1  # pleats share one piece of cloth
charts = []
for i in np.unique(island[F]):
    v = np.flatnonzero(island == i); lo, hi = UV[v].min(0) * big, UV[v].max(0) * big; f_ = F[island[F[:, 0]] == i]
    charts.append([i, v, f_, np.floor(lo) - 1, np.ceil(hi) + 1, skull[v].mean() > 0.4, (skin[v] | tie[v]).mean() > 0.4])
def pack(k):
    spots, X0, Y0, row = {}, 0, 0, 0; todo = []
    for c in charts:
        s = min(1.0, k * (1.0 if c[5] else 0.6 if c[6] else who.get("cloth", 0.27))); s = s if not c[5] else min(1.0, max(s, 0.0)); w, h_ = np.ceil((c[4] - c[3]) * s).astype(int) + 6; todo.append((h_, w, s, c))
    for h_, w, s, c in sorted(todo, key=lambda q: -q[0]):
        if X0 + w > SHEET: X0, Y0, row = 0, Y0 + row, 0
        spots[c[0]] = (X0 + 3, Y0 + 3, s); X0 += w; row = max(row, h_)
        if Y0 + row > SHEET or w > SHEET: return None
    return spots
lo_, hi_ = 0.1, 3.0
for _ in range(14):
    k = (lo_ + hi_) / 2
    if pack(k): lo_ = k
    else: hi_ = k
spots = pack(lo_); print("charts", len(charts), "scale", round(lo_, 2), {s: round(max(v[2] for c, v in zip(charts, [spots[c[0]] for c in charts]) if c[n]), 2) for s, n in (("face", 5), ("skin", 6))})
lift = who.get("lift", 0)
def redraw(image, colour):
    image = image.resize((big, big)) if image.width != big else image
    if colour and "specks" in who:  # pale flecks on dark cloth
        from scipy.ndimage import median_filter
        light = np.array(image.convert("L")).astype(int); calm = np.array(image.convert("L").resize((big // 4, big // 4), Image.BOX)); calm = np.repeat(np.repeat(median_filter(calm, 11), 4, 0), 4, 1).astype(int); fleck = (calm < 62) & (light > calm + who["specks"]) & (light < calm + 95)
        fleck = np.array(Image.fromarray(fleck).convert("L").filter(ImageFilter.MaxFilter(5))) > 0; soft = np.stack([np.repeat(np.repeat(median_filter(np.array(c.resize((big // 4, big // 4), Image.BOX)), 11), 4, 0), 4, 1) for c in image.split()], -1); cleaned = Image.fromarray(np.where(fleck[..., None], soft, np.array(image)))
    out = np.zeros((SHEET, SHEET, 3), "f4"); full = np.zeros((SHEET, SHEET), bool)
    for i, v, f_, a, b, *_ in charts:
        X0, Y0, s = spots[i]; w, h_ = np.maximum(1, np.ceil((b - a) * s).astype(int))
        source_ = cleaned if colour and "specks" in who and not _[0] else image; got = np.array(source_.crop((int(a[0]), int(a[1]), int(a[0] + round(w / s)), int(a[1] + round(h_ / s)))).resize((w, h_), Image.LANCZOS)); mask = Image.new("1", (int(w), int(h_)))
        pen = ImageDraw.Draw(mask)
        for q in f_: pen.polygon([tuple((UV[n] * big - a) * s) for n in q], fill=1, outline=1)
        m = np.array(mask); out[Y0:Y0 + h_, X0:X0 + w][m] = got[m]; full[Y0:Y0 + h_, X0:X0 + w] |= m
    # Bleed the edges outward, so smaller copies of the sheet show no seams.
    for step in range(6):
        s_, n_ = np.zeros_like(out), np.zeros((SHEET, SHEET), "f4")
        for dx, dy in ((0, 1), (1, 0), (0, -1), (-1, 0)): s_ += np.roll(out * full[..., None], (dy, dx), (0, 1)); n_ += np.roll(full, (dy, dx), (0, 1))
        new = ~full & (n_ > 0); out[new] = s_[new] / n_[new][:, None]; full |= new
    out[~full] = out[full].mean(0) if colour else (128, 128, 255)
    # Black wool still shows its folds in daylight.
    if colour and lift: l = out.mean(-1, keepdims=True); out = out + lift * np.clip(1 - l / 70, 0, 1) * np.array([0.98, 0.97, 1.06])
    return Image.fromarray(np.clip(out, 0, 255).astype("u1"))
base, normal = redraw(base, True), redraw(normal, False)
fresh = np.zeros_like(UV)
for i, v, f_, a, b, *_ in charts: X0, Y0, s = spots[i]; fresh[v] = ((UV[v] * big - a) * s + [X0, Y0]) / SHEET
UV = fresh

# ---- metres, standing on the ground
k = SIZE / (P[:, 1].max() - P[:, 1].min()); floor_ = P[:, 1].min(); place_ = lambda v: (v - [0, floor_, 0]) * k; V = place_(P); X = place_(pos)

# ---- a face that moves, for when he is near
look = face(who["face"], F, V.copy(), N, UV, G[weld], dye.astype(float)); count_ = len(V); V, N, UV, full = look["P"], look["N"], look["UV"], look["G"]; N = N / np.maximum(1e-6, np.linalg.norm(N, axis=1, keepdims=True)); dye = np.round(look["dye"]).astype("u1")
order_ = np.argsort(-full, 1)[:, :4]; weight_ = np.take_along_axis(full, order_, 1); weight_ /= weight_.sum(1, keepdims=True)

# ---- clips
folder = os.path.dirname(library); lib = json.load(open(library)); lread = reader(lib, open(os.path.join(folder, lib["buffers"][0]["uri"]), "rb").read())
nodes = lib["nodes"]; up = {c: i for i, n in enumerate(nodes) for c in n.get("children", [])}; find = {n.get("name"): i for i, n in enumerate(nodes)}
MAP = {"Hips": "hips", "Spine1": "spine.001", "Spine2": "spine.002", "Chest": "spine.003", "Neck": "neck", "Head": "head"}
for s in "LR": MAP |= {"Clavicle" + s: "shoulder." + s, "Arm" + s: "upper_arm." + s, "Forearm" + s: "forearm." + s, "Hand" + s: "hand." + s, "Fingers" + s: "f_middle.01." + s, "Tips" + s: "f_middle.02." + s, "Thumb" + s: "thumb.02." + s, "Thigh" + s: "thigh." + s, "Shin" + s: "shin." + s, "Foot" + s: "foot." + s, "Toe" + s: "toe." + s}
MAP = {a: find["DEF-" + b] for a, b in MAP.items()}
def pose(clip, times):
    local = {i: (np.repeat([n.get("translation", [0, 0, 0])], len(times), 0).astype(float), np.repeat([n.get("rotation", [0, 0, 0, 1])], len(times), 0).astype(float)) for i, n in enumerate(nodes)}
    if clip:
        for c in clip["channels"]:
            path, s = c["target"]["path"], clip["samplers"][c["sampler"]]
            if path == "scale": continue
            v = lerp(lread(s["input"]).ravel().astype(float), lread(s["output"]).astype(float), times); a, b = local[c["target"]["node"]]
            local[c["target"]["node"]] = (v, b) if path == "translation" else (a, v)
    world = {}
    def solve(i):
        if i not in world:
            t, q = local[i]
            if i in up: pt, pq = solve(up[i]); world[i] = (pt + rot(pq, t), mul(pq, q))
            else: world[i] = (t, q)
        return world[i]
    for i in MAP.values(): solve(i)
    return world
clips = {a["name"]: a for a in lib["animations"]}
ref = pose(None, np.zeros(1)); rp = {n: ref[i][0][0] for n, i in MAP.items()}; rq = {n: ref[i][1][0] for n, i in MAP.items()}
NEXT = {}
for s in "LR": NEXT |= {"Arm" + s: "Forearm" + s, "Forearm" + s: "Hand" + s, "Hand" + s: "Fingers" + s, "Fingers" + s: "Tips" + s, "Thigh" + s: "Shin" + s, "Shin" + s: "Foot" + s}
fix = {}
for n in MAP:
    if n in NEXT: fix[n] = between(X[at[NEXT[n]]] - X[at[n]], rp[NEXT[n]] - rp[n])
    elif n[:-1] == "Tips": fix[n] = fix["Fingers" + n[-1]]
    elif n[:-1] == "Thumb": fix[n] = fix["Hand" + n[-1]]
    else: fix[n] = np.array([0, 0, 0, 1.0])
reach = lambda p: sum(np.linalg.norm(p[b] - p[a]) for a, b in (("ThighL", "ShinL"), ("ShinL", "FootL")))
ratio = reach({n: X[at[n]] for n in MAP}) / reach(rp)
sole = {s: np.flatnonzero((leg * foot)[weld] > 0.5) for s in "LR"}; sole = {s: v[(P[v, 1] < P[:, 1].min() + 0.03) & ((P[v, 0] > 0) == (s == "L"))] for s, v in sole.items()}
def forward(quats, hips):
    wq, wp = {}, {}
    for i, n in enumerate(names):
        q = quats.get(n)
        if parent[i] < 0: wq[n], wp[n] = q, hips
        else:
            m = names[parent[i]]; wq[n] = mul(wq[m], q) if q is not None else wq[m]; wp[n] = wp[m] + rot(wq[m], X[i] - X[parent[i]])
    return wq, wp
def retarget(name, loop=True):
    clip = clips[name]; length = max(lread(s["input"]).max() for s in clip["samplers"]); frames = max(2, int(round(length * FPS))); times = np.linspace(0, length, frames + 1)
    w = pose(clip, times); world = {n: mul(mul(w[i][1], inv(rq[n])), fix[n]) for n, i in MAP.items()}; quats = {}
    for n in MAP:
        m = J[n][0]; quats[n] = mul(inv(world[m]), world[n]) if m else world[n]
        q = quats[n]
        for f in range(1, len(q)):
            if q[f] @ q[f - 1] < 0: q[f] *= -1
    hips = X[0] + (w[MAP["Hips"]][0] - rp["Hips"]) * ratio
    return times, quats, hips
def feet(quats, hips):
    wq, wp = forward(quats, hips); out = {}
    for s in "LR":
        pick = sole[s]; g = np.stack([wp[b + s][:, None] + rot(wq[b + s][:, None], (V[pick] - X[at[b + s]])[None]) for b in ("Foot", "Toe")]); f = G[weld][pick][:, at["Toe" + s]][None, :, None]
        out[s] = g[0] * (1 - f) + g[1] * f
    return out
def frame(d, side):
    """Rotation matrices whose columns are the limb's own axes."""
    y = -d / np.linalg.norm(d, axis=-1, keepdims=True); x = side - (side * y).sum(-1, keepdims=True) * y; x /= np.linalg.norm(x, axis=-1, keepdims=True)
    return np.stack([x, y, np.cross(x, y)], -1)
def quat(m):
    out = []
    for a in m:
        w, v = np.linalg.eigh(np.array([[a[0, 0] - a[1, 1] - a[2, 2], a[1, 0] + a[0, 1], a[2, 0] + a[0, 2], a[2, 1] - a[1, 2]], [a[1, 0] + a[0, 1], a[1, 1] - a[0, 0] - a[2, 2], a[2, 1] + a[1, 2], a[0, 2] - a[2, 0]],
                                        [a[2, 0] + a[0, 2], a[2, 1] + a[1, 2], a[2, 2] - a[0, 0] - a[1, 1], a[1, 0] - a[0, 1]], [a[2, 1] - a[1, 2], a[0, 2] - a[2, 0], a[1, 0] - a[0, 1], a[0, 0] + a[1, 1] + a[2, 2]]]) / 3)
        q = v[:, 3]; out.append(q if q[3] >= 0 else -q)
    return np.array(out)
def relax(quats, hips):
    """The library's idle is a fighter's stance. Stand him square, at ease."""
    q = quats["Hips"]; yaw = np.arctan2(*(rot(q, [0, 0, 1.0]).mean(0)[[0, 2]])); back = np.array([0, np.sin(-yaw / 2), 0, np.cos(yaw / 2)]); quats["Hips"] = mul(back, q)
    hips = (hips - hips.mean(0)) * [0.6, 0.6, 0.6] + X[0] - [0, 0.012, 0]
    return plant(quats, hips, lambda sign, c: c + [-sign * who.get("stance", 0.035), 0, 0.03 * sign], 0.16)
def plant(quats, hips, where, splay):
    """Put both feet flat where asked, and bend the knees to suit."""
    for s, sign in (("L", 1), ("R", -1)):
        a, b, c = (X[at[n + s]] for n in ("Thigh", "Shin", "Foot")); l1, l2 = np.linalg.norm(b - a), np.linalg.norm(c - b); out = sign * splay
        hip = hips + rot(quats["Hips"], a - X[0]); goal = where(sign, c); d = goal - hip; D = np.minimum(np.linalg.norm(d, axis=1, keepdims=True), (l1 + l2) * 0.9995); d /= np.linalg.norm(d, axis=1, keepdims=True)
        side = np.array([np.cos(out), 0, -np.sin(out)]); fore = np.cross(side, -d); fore /= np.linalg.norm(fore, axis=1, keepdims=True); fore *= np.sign(fore[:, 2:])
        along = (l1 ** 2 + D ** 2 - l2 ** 2) / (2 * D); u1 = d * along + fore * np.sqrt(np.maximum(0, l1 ** 2 - along ** 2)); u2 = d * D - u1
        side = np.repeat(side[None], len(d), 0); ex = np.array([[1.0, 0, 0]])
        w1 = quat(frame(u1, side) @ np.swapaxes(frame((b - a)[None], ex), 1, 2)); w2 = quat(frame(u2, side) @ np.swapaxes(frame((c - b)[None], ex), 1, 2)); w3 = np.array([0, np.sin(out / 2), 0, np.cos(out / 2)])
        quats["Thigh" + s] = mul(inv(quats["Hips"]), w1); quats["Shin" + s] = mul(inv(w1), w2); quats["Foot" + s] = mul(inv(w2), w3); quats["Toe" + s] = np.repeat([[0, 0, 0, 1.0]], len(d), 0)
    return quats, hips
about = lambda axis, a: np.r_[unit(np.array(axis, float)) * np.sin(a / 2), np.cos(a / 2)]
def ease_arms(quats, a):
    """Hold the wide sleeves clear of the robe, the hands loose and the chin up."""
    for n in quats:
        if n[:-1] in ("Fingers", "Tips", "Thumb"): q = quats[n] * np.sign(quats[n][:, 3:] + 1e-9); q = 0.4 * q + [0, 0, 0, 0.6]; quats[n] = q / np.linalg.norm(q, axis=1, keepdims=True)
    quats["Head"] = mul(about((1, 0, 0), -who["chin"]), quats["Head"])
    for s, e in (("L", 1), ("R", -1)): quats["Arm" + s] = mul(about((0, 0, 1), e * a), quats["Arm" + s])
def aim(quats, hips, name, child, goal, share):
    """Turn one bone so that its child lies in the direction asked for, in world space."""
    wq, _ = forward(quats, hips); m = J[name][0]; d = X[at[child]] - X[at[name]]; goal = np.asarray(goal, float)
    out = []
    for i in range(len(hips)): now = rot(wq[name][i], d); q = mul(between(now, goal[i] if goal.ndim > 1 else goal), wq[name][i]); a, b = quats[name][i], mul(inv(wq[m][i]), q); b = b if a @ b >= 0 else -b; o = a + (b - a) * share[i]; out.append(unit(o))
    quats[name] = np.array(out)
def stand(quats, hips):
    if who["robe"].get("whole"): return hips
    ground = feet(quats, hips); hips = hips.copy(); hips[:, 1] -= min(np.sort(v[..., 1].ravel())[5] for v in ground.values()); return hips
def tread(quats, hips):
    """The same for walking, where one foot or the other is always down."""
    if who["robe"].get("whole"): return hips
    low = np.min([np.sort(v[..., 1], 1)[:, 3] for v in feet(quats, hips).values()], 0)[:-1]; low = sum(np.roll(low, k) * w for k, w in ((-1, 0.25), (0, 0.5), (1, 0.25))); hips = hips.copy(); hips[:, 1] -= np.r_[low, low[0]]; return hips
done, facts = {}, {}
times, quats, hips = retarget("Idle_Loop"); quats, hips = relax(quats, hips); ease_arms(quats, who["sleeves"]); done["Idle"] = (times, quats, stand(quats, hips)); facts["Idle"] = {}
# Talking: the arms and head of the library's talker over his own easy stance.
times, talk, _ = retarget("Idle_Talking_Loop"); ease_arms(talk, who["sleeves"]); n_ = len(times); idle = {n: q[np.arange(n_) % (len(q) - 1)] for n, q in done["Idle"][1].items()}; still_ = done["Idle"][2][np.arange(n_) % (len(done["Idle"][2]) - 1)]
fade = np.minimum(1, np.minimum(times, times[-1] - times) / 0.5)[:, None]
quats = {n: (lambda a, b: (lambda o: o / np.linalg.norm(o, axis=1, keepdims=True))(a + (np.where((a * b).sum(1, keepdims=True) < 0, -b, b) - a) * fade))(q, talk[n]) if n.rstrip("LR") in ("Clavicle", "Arm", "Forearm", "Hand", "Fingers", "Tips", "Thumb", "Neck", "Head") else q for n, q in idle.items()}
done["Talk"] = (times, quats, still_); facts["Talk"] = {}
times, quats, hips = retarget("Walk_Loop"); ease_arms(quats, who["sleeves"]); swing_ = lambda: 1.0 if who["robe"].get("whole") else np.mean([np.ptp(f_[:, :, 2].mean(1)) for f_ in feet(quats, stand(quats, hips)).values()]); stride = swing_()
if "stride" in who:  # shorter steps under a long gown
    for n in quats:
        if n[:-1] in ("Thigh", "Shin", "Foot", "Toe"): a_ = done["Idle"][1][n][:1]; b_ = np.where((quats[n] * a_).sum(1, keepdims=True) < 0, -quats[n], quats[n]); b_ = a_ + (b_ - a_) * who["stride"]; quats[n] = b_ / np.linalg.norm(b_, axis=1, keepdims=True)
short = swing_() / stride if "stride" in who else 1; hips = tread(quats, hips); v = []
for f_ in ({} if who["robe"].get("whole") else feet(quats, hips)).values():
    for i in range(len(times) - 1):
        j_ = f_[i, :, 1].argmin()
        if f_[i, j_, 1] < 0.03 and f_[i + 1, j_, 1] < 0.035: v.append((f_[i, j_, 2] - f_[i + 1, j_, 2]) / (times[1] - times[0]))
done["Walk"] = (times, quats, hips); facts["Walk"] = {"speed": who["speed"] * short if "stride" in who else float(np.median(v)) if v else 1.0}
def acted(length, build):
    times = np.linspace(0, length, int(length * FPS) + 1); n = len(times); src, h0 = done["Idle"][1], done["Idle"][2]; pick = np.arange(n) % (len(h0) - 1); quats = {a: q[pick].copy() for a, q in src.items()}; hips = h0[pick]; build(times, quats, hips); return times, quats, hips
def wave(t, quats, hips):
    up = ramp(0.1, 0.7, t) * ramp(3.3, 2.6, t); swing = np.sin((t - 0.6) * 9.5) * 0.3 * up
    aim(quats, hips, "ArmR", "ForearmR", (-0.62, -0.5, 0.42), up); aim(quats, hips, "ForearmR", "HandR", np.c_[-0.2 + swing, np.ones(len(t)), 0.28 + 0 * t], up); aim(quats, hips, "HandR", "FingersR", np.c_[-0.05 + 1.5 * swing, np.ones(len(t)), 0.05 + 0 * t], up)
def cast(t, quats, hips):
    """Raise the wand, draw a loop, and flick."""
    up = ramp(0.0, 0.5, t) * ramp(2.8, 2.3, t); a = (t - 0.5) * 4.2; flick = ramp(1.65, 1.85, t); r = 0.24 * (1 - flick)
    aim(quats, hips, "ArmR", "ForearmR", (-0.42, -0.72, 0.5), up); goal = np.c_[-0.1 + r * np.sin(a), 0.42 + r * np.cos(a) - 0.4 * flick, np.ones(len(t))]
    aim(quats, hips, "ForearmR", "HandR", goal, up); aim(quats, hips, "HandR", "FingersR", goal * [1.4, 1.2, 1] - [0, 0.25, 0], up)
    for n, a_ in (("FingersR", 1.0), ("TipsR", 1.2)):
        axis = np.cross(X[at["FingersR"]] - X[at["HandR"]], [0, 0, 1.0]); quats[n] = np.array([mul(quats[n][i], about(axis, who["grip"] * a_ * up[i])) for i in range(len(t))])
done["Greet"] = acted(3.4, wave); done["Wave wand"] = acted(2.8, cast); facts["Greet"] = facts["Wave wand"] = {}
if who.get("chores"):  # a keeper bends to his pumpkins, waters them, and pats his dog
    def grasp_(quats, hips, s, goal, out_, share):
        _, wp = forward(quats, hips); a = wp["Arm" + s]; l1, l2 = (np.linalg.norm(X[at[q + s]] - X[at[p + s]]) for p, q in (("Arm", "Forearm"), ("Forearm", "Hand")))
        d = goal - a; D = np.minimum(np.linalg.norm(d, axis=1, keepdims=True), (l1 + l2) * 0.985); d /= np.linalg.norm(d, axis=1, keepdims=True); side = np.array(out_, float) - d * (d @ np.array(out_, float))[:, None]; side /= np.linalg.norm(side, axis=1, keepdims=True)
        along = (l1 ** 2 + D ** 2 - l2 ** 2) / (2 * D); elbow = a + d * along + side * np.sqrt(np.maximum(0, l1 ** 2 - along ** 2)); aim(quats, hips, "Arm" + s, "Forearm" + s, elbow - a, share); aim(quats, hips, "Forearm" + s, "Hand" + s, a + d * D - elbow, share)
    def stoop(quats, hips, lean, sink, split=0.0):
        """Bend at the hips and the back with both boots where they stand."""
        n = len(hips); hips[:] = hips + np.c_[0 * lean, -sink, -0.2 * lean]; quats["Hips"] = np.array([mul(about((1, 0, 0), 0.55 * a), q) for a, q in zip(lean, quats["Hips"])])
        for b, w_ in (("Spine1", 0.2), ("Spine2", 0.2), ("Chest", 0.15), ("Neck", -0.12), ("Head", -0.08)): quats[b] = np.array([mul(q, about((1, 0, 0), w_ * a)) for a, q in zip(lean, quats[b])])
        plant(quats, hips, lambda sign, c: c + [sign * 0.045, 0, 0.05 + sign * split], 0.2)
    TAU = 2 * np.pi
    def tend(t, quats, hips):
        w = TAU * t / 8; full = np.ones(len(t)); stoop(quats, hips, 1.12 + 0.05 * np.sin(w), 0.17 + 0.015 * np.sin(2 * w), 0.1)
        # He turns the pumpkin, feels round it, and brushes off the leaves.
        for s, e in (("L", 1), ("R", -1)):
            q = 2 * w + (0 if e > 0 else 1.9); goal = np.c_[e * (0.17 + 0.05 * np.sin(q)), 0.4 + 0.07 * np.sin(q + 1) * np.sin(w), 0.56 + 0.06 * np.cos(q)]
            grasp_(quats, hips, s, goal, (e, 0.35, -0.3), full); aim(quats, hips, "Hand" + s, "Fingers" + s, np.c_[-e * (0.5 + 0.2 * np.sin(q)), -0.75 + 0 * t, 0.45 + 0 * t], full)
        quats["Head"] = np.array([mul(q, about((0, 1, 0), 0.16 * np.sin(a))) for a, q in zip(w, quats["Head"])])
    def water(t, quats, hips):
        w = TAU * t / 6; full = np.ones(len(t)); stoop(quats, hips, 0.3 + 0.03 * np.sin(w), 0.02 + 0 * t)
        grasp_(quats, hips, "R", np.c_[-0.17 + 0.09 * np.sin(w), 0.86 + 0.02 * np.sin(2 * w), 0.42 + 0.03 * np.cos(w)], (-1, -0.4, -0.5), full); aim(quats, hips, "HandR", "FingersR", (0.05, -1, 0.12), full)
        for n, a_ in (("FingersR", 1.0), ("TipsR", 1.3)): axis = np.cross(X[at["FingersR"]] - X[at["HandR"]], [0, 0, 1.0]); quats[n] = np.array([mul(q, about(axis, a_)) for q in quats[n]])
        grasp_(quats, hips, "L", np.c_[0.3 + 0 * t, 0.96 + 0 * t, 0.02 + 0 * t], (1, -0.1, -0.7), full); aim(quats, hips, "HandL", "FingersL", (-0.8, -0.45, 0.35), full)
    def pat(t, quats, hips):
        w = TAU * t / 6; full = np.ones(len(t)); stoop(quats, hips, 1.15 + 0.03 * np.sin(w), 0.24 + 0.01 * np.sin(2 * w), 0.12); q = 3 * w
        grasp_(quats, hips, "R", np.c_[-0.1 + 0.03 * np.sin(q), 0.3 + 0.035 * np.maximum(0, np.cos(q)), 0.52 + 0.1 * np.sin(q)], (-1, 0.4, -0.3), full); aim(quats, hips, "HandR", "FingersR", (0.25, -0.35, 1), full)
        grasp_(quats, hips, "L", np.c_[0.17 + 0 * t, 0.56 + 0 * t, 0.3 + 0 * t], (1, 0.2, -0.4), full); aim(quats, hips, "HandL", "FingersL", (-0.3, -0.8, 0.5), full)
    for n, l, f_ in (("Tend", 8, tend), ("Water", 6, water), ("Pat", 6, pat)):
        done[n] = acted(l, f_); q_ = done[n][1]; facts[n] = {}
        for a in q_: q_[a][-1] = q_[a][0]  # so that it goes round
        done[n][2][-1] = done[n][2][0]
# ---- sitting: on a bench 0.455 m high, knees together, the robe tucked under and laid over the knees
UNIT = SIZE / np.ptp(P[:, 1]); BENCH = 0.455
def grasp(quats, hips, s, goal, out_):
    """Reach for a point with the wrist. The elbow goes towards `out_`."""
    _, wp = forward(quats, hips); a = wp["Arm" + s]; l1, l2 = (np.linalg.norm(X[at[q + s]] - X[at[p + s]]) for p, q in (("Arm", "Forearm"), ("Forearm", "Hand")))
    d = goal - a; D = np.minimum(np.linalg.norm(d, axis=1, keepdims=True), (l1 + l2) * 0.998); d /= np.linalg.norm(d, axis=1, keepdims=True); side = np.array(out_, float) - d * (d @ np.array(out_, float))[:, None]; side /= np.linalg.norm(side, axis=1, keepdims=True)
    along = (l1 ** 2 + D ** 2 - l2 ** 2) / (2 * D); elbow = a + d * along + side * np.sqrt(np.maximum(0, l1 ** 2 - along ** 2)); full = np.ones(len(a))
    aim(quats, hips, "Arm" + s, "Forearm" + s, elbow - a, full); aim(quats, hips, "Forearm" + s, "Hand" + s, a + d * D - elbow, full)
def seated(quats, hips, lap):
    hips = (hips - hips.mean(0)) * 0.5 + [0, BENCH + 0.112 * UNIT + X[0][1] - X[at["ThighL"]][1], X[0][2] - 0.02]; long = X[at["ThighL"]][1] - X[at["ShinL"]][1]
    quats["Hips"] = np.repeat([about((1, 0, 0), -0.05)], len(hips), 0); quats, hips = plant(quats, hips, lambda sign, c: np.array([sign * 0.085, c[1], X[0][2] + long - 0.03]), 0.05)
    for s, e in (("L", 1), ("R", -1)):
        if lap: grasp(quats, hips, s, np.array([e * 0.085, BENCH + 0.245 * UNIT, long * 0.62 + 0.02 * e]), (e * 0.8, -0.5, -0.45)); aim(quats, hips, "Hand" + s, "Fingers" + s, (-e * 0.35, -0.42, 1), np.ones(len(hips)))
    # The robe, in the model's own units from the waist: where each strip bends and ends.
    dip = (BENCH / UNIT + 0.112 - (X[at["ShinL"]][1] / UNIT)); on = lambda z: 0.105 - dip * z / 0.43
    lap_x = 0.125 if skirt.any() else 0.19  # over a skirt the two fronts nearly meet
    path = {"Back": [(0, -0.09, -0.19), (0, -0.1, 0.04), (0, -0.1, 0.3)], "BackL": [(0.17, -0.09, -0.16), (0.17, -0.1, 0.07), (0.165, -0.105, 0.3)], "SideL": [(0.25, -0.07, 0.1), (0.225, -0.06, 0.3), (0.205, -0.2, 0.45)], "FrontL": [(lap_x, on(0.3), 0.32), (lap_x, on(0.5) - 0.02, 0.53), (lap_x, -0.4, 0.56)]}
    path |= {n.replace("L", "R"): [(-a, b, c) for a, b, c in v] for n, v in path.items() if n != "Back"}
    for n, x0, z0, x1, z1 in HANG:
        rest = [np.array([x0 + (x1 - x0) * k, l, z0 + (z1 - z0) * k]) for l in LEVEL for k in [(LEVEL[0] - l) / (LEVEL[0] - LEVEL[3])]]; here = rest[0]; above = np.array([0, 0, 0, 1.0])
        for i in range(3):
            step = rest[i + 1] - rest[i]; goal = unit(np.array(path[n][i]) - here); q = between(step, goal); quats[f"{n}{i + 1}"] = np.repeat([mul(inv(above), q)], len(hips), 0); above = q; here = here + goal * np.linalg.norm(step)
    return quats, hips
times, quats, hips = acted(5.0, lambda *a: None); done["Sit"] = (times, *seated(quats, hips, True))
times, quats, hips = done["Talk"]; done["Sit talk"] = (times, *seated({n: q.copy() for n, q in quats.items()}, hips, False)); facts["Sit"] = facts["Sit talk"] = {}
print({n: (round(float(c[0][-1]), 2), facts[n]) for n, c in done.items()}, "ratio", round(ratio, 3))

# ---- levels of detail: shorter lists of triangles over the same points
with tempfile.TemporaryDirectory() as d:
    for n, a in (("p", V[:count_].astype("<f4")), ("a", np.c_[N, UV][:count_].astype("<f4")), ("i", F.astype("<u4"))): a.tofile(os.path.join(d, n))
    subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "lods.mjs"), d, *map(str, who["levels"])], check=True)
    LOD = [look["F"]] + [np.fromfile(os.path.join(d, f"o{i}"), "<u4").reshape(-1, 3) for i in range(len(who["levels"]))]
print("triangles", [len(l) for l in LOD])

# ---- write
buffer = bytearray(); views, accessors = [], []
def view(data, target_=None, stride=None):
    while len(buffer) % 4: buffer.append(0)
    views.append({"buffer": 0, "byteOffset": len(buffer), "byteLength": len(data)} | ({"target": target_} if target_ else {}) | ({"byteStride": stride} if stride else {})); buffer.extend(data); return len(views) - 1
def put(a, kind, target_=None, bounds=False, normalized=False):
    a = np.ascontiguousarray(a); t = {"float32": 5126, "uint16": 5123, "uint8": 5121, "int16": 5122, "int8": 5120}[a.dtype.name]
    accessors.append({"bufferView": view(a.tobytes(), target_, 4 if kind == "VEC3" and a.dtype.name == "int8" else None), "componentType": t, "count": len(a), "type": kind} | ({"normalized": True} if normalized else {}) | ({"min": a.reshape(len(a), -1).min(0).tolist(), "max": a.reshape(len(a), -1).max(0).tolist()} if bounds else {})); return len(accessors) - 1
f32 = lambda a: np.asarray(a, "f4")
def jpeg(im, size, quality):
    b = io.BytesIO(); im.resize((size, size), Image.LANCZOS).save(b, "JPEG", quality=quality, subsampling=0); return view(b.getvalue())
w8 = np.floor(weight_ * 255 + 0.5).astype(int); w8[:, 0] += 255 - w8.sum(1)
attributes = {"POSITION": put(f32(V), "VEC3", 34962, True), "NORMAL": put(np.c_[np.round(N * 127), np.zeros(len(N))].astype("i1"), "VEC3", 34962, normalized=True), "TEXCOORD_0": put(np.round(UV * 65535).astype("u2"), "VEC2", 34962, normalized=True),
              "JOINTS_0": put(order_.astype("u1"), "VEC4", 34962), "WEIGHTS_0": put(w8.astype("u1"), "VEC4", 34962, normalized=True), "_DYE": put(dye, "VEC4", 34962, normalized=True)}
bind = np.repeat(np.eye(4, dtype="f4")[None], len(names), 0); bind[:, 3, :3] = -X
accessors_bind = put(bind.reshape(-1, 16), "MAT4")
gnodes = [{"name": n, "translation": (X[i] - (X[parent[i]] if parent[i] >= 0 else 0)).tolist()} | ({"children": [k for k in range(len(names)) if parent[k] == i]} if i in parent else {}) for i, n in enumerate(names)]
def sparse(d):
    """Only the points that move are written."""
    hit = np.flatnonzero(np.abs(d).max(1) > 2e-5); hit = hit if len(hit) else np.array([0]); accessors.append({"componentType": 5126, "count": len(d), "type": "VEC3", "min": np.minimum(0, d[hit].min(0)).tolist(), "max": np.maximum(0, d[hit].max(0)).tolist(),
        "sparse": {"count": len(hit), "indices": {"bufferView": view(hit.astype("u2").tobytes()), "componentType": 5123}, "values": {"bufferView": view(f32(d[hit]).tobytes())}}}); return len(accessors) - 1
faces_ = [{"POSITION": sparse(look["blink"])}, {"POSITION": sparse(look["open"])}]
# Eyes and mouth ride on the head bone.
def shade(P, F): n = np.zeros_like(P); c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(n, F[:, k], c) for k in range(3)]; return n / np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))
E_, M_ = look["eyes"], look["mouth"]; skull_ = X[at["Head"]]; tri = lambda F: put(F.ravel().astype("u2"), "SCALAR", 34963)
inner_ = [{"name": "Eyes", "primitives": [{"attributes": {"POSITION": put(f32(E_["P"] - skull_), "VEC3", 34962, True), "NORMAL": put(f32(shade(E_["P"], E_["F"])), "VEC3", 34962), "TEXCOORD_0": put(f32(E_["UV"]), "VEC2", 34962), "COLOR_0": put(f32(np.repeat(E_["C"][:, None], 3, 1)), "VEC3", 34962)}, "indices": tri(E_["F"]), "material": 1}]},
          {"name": "Mouth", "primitives": [{"attributes": {"POSITION": put(f32(M_["P"] - skull_), "VEC3", 34962, True), "NORMAL": put(f32(shade(M_["P"], M_["F"])), "VEC3", 34962), "COLOR_0": put(f32(M_["C"]), "VEC3", 34962)}, "indices": tri(M_["F"]), "material": 2, "targets": [{"POSITION": put(f32(M_[k]), "VEC3", None, True)} for k in ("open", "tongue")]}], "extras": {"targetNames": ["open", "tongue"]}}]
gnodes += [{"name": "Body" + str(i), "mesh": i, "skin": 0} for i in range(len(LOD))] + [{"name": "Eyes", "mesh": len(LOD)}, {"name": "Mouth", "mesh": len(LOD) + 1}]
gnodes[at["Head"]].setdefault("children", []).extend([len(gnodes) - 2, len(gnodes) - 1])
animations = []
for name, (times, quats, hips) in done.items():
    s, c = [], []; clock = put(f32(times), "SCALAR", bounds=True)
    for n, q in quats.items(): s.append({"input": clock, "output": put(np.round(q * 32767).astype("i2"), "VEC4", normalized=True), "interpolation": "LINEAR"}); c.append({"sampler": len(s) - 1, "target": {"node": at[n], "path": "rotation"}})
    s.append({"input": clock, "output": put(f32(hips), "VEC3"), "interpolation": "LINEAR"}); c.append({"sampler": len(s) - 1, "target": {"node": 0, "path": "translation"}})
    animations.append({"name": name, "samplers": s, "channels": c, "extras": {k: v for k, v in facts[name].items() if k == "speed"}})
images = [{"bufferView": jpeg(base, SHEET, 90), "mimeType": "image/jpeg"}, {"bufferView": jpeg(normal, SHEET, 86), "mimeType": "image/jpeg"}]
out = {"asset": {"version": "2.0", "generator": "tools/cast.py", "extras": {"animation": "Quaternius Universal Animation Library, CC0"}}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"extras": {"look": who.get("look", {})}, "nodes": [0] + [len(names) + i for i in range(len(LOD))]}], "nodes": gnodes,
       "meshes": [{"primitives": [{"attributes": attributes, "indices": put(l.ravel().astype("u2"), "SCALAR", 34963), "material": 0} | ({"targets": faces_} if i == 0 else {})]} | ({"extras": {"targetNames": ["blink", "open"]}} if i == 0 else {}) for i, l in enumerate(LOD)] + inner_, "skins": [{"joints": list(range(len(names))), "inverseBindMatrices": accessors_bind, "skeleton": 0}],
       "materials": [{"name": "Person", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 0.84}, "normalTexture": {"index": 1}}, {"name": "Eyes", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.12}}, {"name": "Mouth", "doubleSided": True, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.85}}],
       "textures": [{"source": 0}, {"source": 1}], "images": images, "animations": animations, "accessors": accessors, "bufferViews": views}
while len(buffer) % 4: buffer.append(0)
out["buffers"] = [{"byteLength": len(buffer)}]; text = json.dumps(out, separators=(",", ":")).encode(); text += b" " * (-len(text) % 4)
os.makedirs(os.path.dirname(target), exist_ok=True)
open(target, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(buffer)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(buffer), b"BIN\0") + bytes(buffer))
print(target, os.path.getsize(target) // 1024, "KB", {n: int((order[:, 0] == at[n]).sum()) for n in names})
