"""Rig the owner's wizard student and move CC0 clips onto him.

  python3 tools/player.py WIZARD.glb AnimationLibrary_Godot_Standard.gltf public/player/student.glb

The clips are from Quaternius' Universal Animation Library (CC0). Needs numpy,
scipy and Pillow.
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import dijkstra

SIZE = 1.8  # metres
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


source, library, target = sys.argv[1:4]
raw = open(source, "rb").read(); size = struct.unpack("<I", raw[12:16])[0]
doc = json.loads(raw[20:20 + size]); blob = raw[28 + size:]; read = reader(doc, blob)
prim = doc["meshes"][0]["primitives"][0]
P, N, UV = (read(prim["attributes"][k]).astype(float) for k in ("POSITION", "NORMAL", "TEXCOORD_0"))
F = read(prim["indices"]).reshape(-1, 3).astype(int)
def refine(P, N, UV, F, limit):
    """Halve long edges, so cloth has enough points to fold."""
    P, N, UV = list(P), list(N), list(UV)
    for _ in range(4):
        spot = {}; out = []; split = False
        def middle(a, b):
            nonlocal split
            if np.linalg.norm(P[a] - P[b]) <= limit or max(P[a][1], P[b][1]) > 0.6 or min(P[a][1], P[b][1]) < -0.7: return None
            split = True; key = (min(a, b), max(a, b))
            if key not in spot:
                spot[key] = len(P); P.append((P[a] + P[b]) / 2); UV.append((UV[a] + UV[b]) / 2); n = N[a] + N[b]; N.append(n / max(1e-6, np.linalg.norm(n)))
            return spot[key]
        for f in F:
            a, b, c = f; m = [middle(a, b), middle(b, c), middle(c, a)]; hit = [k for k in range(3) if m[k] is not None]
            if not hit: out.append((a, b, c))
            elif len(hit) == 3: out += [(a, m[0], m[2]), (m[0], b, m[1]), (m[2], m[1], c), (m[0], m[1], m[2])]
            else:
                k = hit[0] if len(hit) == 1 else (3 - sum(hit) + 1) % 3
                a, b, c = f[k], f[(k + 1) % 3], f[(k + 2) % 3]; ab, bc = m[k], m[(k + 1) % 3]
                if len(hit) == 1: out += [(a, ab, c), (ab, b, c)]
                else: out += [(ab, b, bc), (a, ab, bc), (a, bc, c)]
        F = np.array(out)
        if not split: break
    return np.array(P), np.array(N), np.array(UV), F
P, N, UV, F = refine(P, N, UV, F, 0.05)
def picture(i):
    v = doc["bufferViews"][doc["images"][i]["bufferView"]]
    return Image.open(io.BytesIO(blob[v["byteOffset"]:v["byteOffset"] + v["byteLength"]])).convert("RGB")
material = doc["materials"][0]
image = lambda ref: picture(doc["textures"][ref["index"]]["source"])
base = image(material["pbrMetallicRoughness"]["baseColorTexture"]); normal = image(material["normalTexture"])

# ---- skeleton, in the model's own units
J = {}
def joint(name, parent, at): J[name] = (parent, np.array(at, float))
joint("Hips", None, (0, 0.03, 0))
joint("Spine1", "Hips", (0, 0.16, 0)); joint("Spine2", "Spine1", (0, 0.29, -0.005)); joint("Chest", "Spine2", (0, 0.41, -0.015))
joint("Neck", "Chest", (0, 0.6, -0.02)); joint("Head", "Neck", (0, 0.69, 0.005))
for s, n in ((1, "L"), (-1, "R")):
    joint("Clavicle" + n, "Chest", (s * 0.04, 0.52, -0.01))
    joint("Arm" + n, "Clavicle" + n, (s * 0.185, 0.475, -0.015)); joint("Forearm" + n, "Arm" + n, (s * 0.415, 0.305, -0.005))
    joint("Hand" + n, "Forearm" + n, (s * 0.625, 0.14, 0.075)); joint("Fingers" + n, "Hand" + n, (s * 0.693, 0.075, 0.125))
    joint("Tips" + n, "Fingers" + n, (s * 0.727, 0.035, 0.14)); joint("Thumb" + n, "Hand" + n, (s * 0.645, 0.1, 0.125))
    joint("Thigh" + n, "Hips", (s * 0.1, -0.005, 0.01)); joint("Shin" + n, "Thigh" + n, (s * 0.122, -0.43, 0.015))
    joint("Foot" + n, "Shin" + n, (s * 0.158, -0.86, -0.035)); joint("Toe" + n, "Foot" + n, (s * 0.18, -0.915, 0.09))
# The robe hangs from the waist in seven strips of three.
HANG = [("Back", 0, -0.165, 0, -0.2), ("BackL", 0.17, -0.15, 0.2, -0.205), ("SideL", 0.25, -0.03, 0.35, -0.07), ("FrontL", 0.235, 0.15, 0.4, 0.1)]
HANG = [(n.replace("L", "R"), -a, b, -c, d) for n, a, b, c, d in HANG[:0:-1]] + HANG
LEVEL = [0.13, -0.11, -0.34, -0.575]
for n, x0, z0, x1, z1 in HANG:
    for i in range(3):
        k = i / 3
        joint(f"{n}{i + 1}", f"{n}{i}" if i else "Hips", (x0 + (x1 - x0) * k, LEVEL[i], z0 + (z1 - z0) * k))
names = list(J); at = {n: k for k, n in enumerate(names)}; pos = np.array([J[n][1] for n in names]); parent = [at.get(J[n][0], -1) for n in names]

# ---- weights
key, weld = np.unique(np.round(P * 1e5).astype(int), axis=0, return_inverse=True); weld = weld.ravel(); W = weld[F]; count = weld.max() + 1
first = np.zeros(count, int); first[weld[::-1]] = np.arange(len(P))[::-1]; Q = P[first]
edge = np.unique(np.sort(np.r_[W[:, :2], W[:, 1:], W[:, ::2]], 1), axis=0); edge = edge[edge[:, 0] != edge[:, 1]]
long = np.linalg.norm(Q[edge[:, 0]] - Q[edge[:, 1]], axis=1)
graph = coo_matrix((np.r_[long, long], (np.r_[edge[:, 0], edge[:, 1]], np.r_[edge[:, 1], edge[:, 0]])), (count, count)).tocsr()
touch = coo_matrix((np.ones(2 * len(edge)), (np.r_[edge[:, 0], edge[:, 1]], np.r_[edge[:, 1], edge[:, 0]])), (count, count)).tocsr()
touch = diags(1 / np.maximum(1, np.asarray(touch.sum(1)).ravel())) @ touch
# Colour tells trousers from robe. A face's own colour is sampled at its middle.
small = np.array(base.resize((1024, 1024))).astype(float); mid = (UV[F].mean(1) % 1 * 1023).astype(int); tone = small[mid[:, 1], mid[:, 0]]
red, green, blue = tone.T
cloth = ((green < 0.5 * red) & (red > 35)) | ((red > 60) & (blue < 0.56 * red))
vote = np.zeros(count); total = np.zeros(count)
for k in range(3): np.add.at(vote, W[:, k], cloth * 1.0); np.add.at(total, W[:, k], 1)
vote /= total
gold = np.zeros(count)
for k in range(3): np.add.at(gold, W[:, k], ((red > 90) & (blue < 0.56 * red) & (green > 0.5 * red)) * 1.0)
gold = gold / total > 0.4
for _ in range(3): vote = 0.5 * vote + 0.5 * (touch @ vote)
x, y, z = Q.T; side = np.abs(x)
near = lambda seeds: dijkstra(graph, indices=np.flatnonzero(seeds), min_only=True)
ramp = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
hand = (side > 0.42) & (y > -0.03)
arm = near(hand) < near(((side < 0.15) & (y > 0.05)) | ((y < 0.12) & (side < 0.4)))
robe = ~arm & ((vote > 0.5) | (z < -0.13) | (side > 0.235)) & (y > -0.7) & (y < 0.24) & ~((side < 0.2) & (z > 0.03) & (y > -0.14) & (side < 0.05 + 0.6 * (0.24 - y)))
leg = ~arm & ~robe & (y < 0.0)
G = np.zeros((count, len(names)))
def chain(mask, value, stops):
    """Blend along a limb. stops: (joint, where it takes over, half the blend)."""
    left = np.ones(count)
    for name, where, soft in stops[::-1]:
        take = ramp(where - soft, where + soft, value) if where is not None else np.ones(count)
        for m, column in name(mask): G[m, column] += (left * take)[m]
        left = left * (1 - take)
def one(name): return lambda mask: [(mask, at[name])]
def pair(name): return lambda mask: [(mask & (x > 0), at[name + "L"]), (mask & (x <= 0), at[name + "R"])]
body = ~arm & ~leg & ~robe
chain(body, y, [(one("Hips"), None, 0), (one("Spine1"), 0.14, 0.09), (one("Spine2"), 0.28, 0.07), (one("Chest"), 0.4, 0.07), (one("Neck"), 0.615, 0.035)])
# The jaw goes with the head, so the neck gives way along a slope.
head = body * ramp(0.665, 0.725, y + 0.55 * z) * (y > 0.6); G[body] *= (1 - head)[body][:, None]; G[body, at["Head"]] += head[body]
upper = body & (y > 0.4) & (y < 0.62); share = ramp(0.05, 0.17, side) * 0.55 * upper
for s, n in ((x > 0, "L"), (x <= 0, "R")): G[s & upper, at["Clavicle" + n]] += share[s & upper] * 1.0
G[upper] /= G[upper].sum(1, keepdims=True)
chain(leg, -y, [(pair("Thigh"), None, 0), (pair("Shin"), 0.43, 0.075), (pair("Foot"), 0.85, 0.035)])
toe = leg & (y < -0.84); k = ramp(0.06, 0.12, z) * G[:, at["FootL"]]; G[toe, at["ToeL"]] = k[toe]; G[toe, at["FootL"]] -= k[toe]
k = ramp(0.06, 0.12, z) * G[:, at["FootR"]]; G[toe, at["ToeR"]] = k[toe]; G[toe, at["FootR"]] -= k[toe]
A = [J[n + "L"][1] for n in ("Arm", "Forearm", "Hand", "Fingers", "Tips")]; M = np.c_[side, y, z]
def past(i, a, b):
    d = (A[i] - A[i - 1]) / np.linalg.norm(A[i] - A[i - 1]) + (A[min(i + 1, 4)] - A[i] if i < 4 else A[4] - A[3]) / np.linalg.norm(A[min(i + 1, 4)] - A[i] if i < 4 else A[4] - A[3])
    return ramp(a, b, (M - A[i]) @ (d / np.linalg.norm(d)))
# The wide outer sleeve belongs to the upper arm and swings clear of the elbow.
axis = (A[1] - A[0]) / np.linalg.norm(A[1] - A[0]); away = np.linalg.norm(np.cross(M - A[0], axis), axis=1); sleeve = np.maximum(ramp(0.06, 0.085, away), gold) * (side < 0.49)
f, h, g, t = past(1, -0.06, 0.06) * (1 - 0.95 * sleeve), past(2, -0.03, 0.025), past(3, -0.02, 0.015), past(4, -0.012, 0.012)
thumb = np.linalg.norm(np.cross(M - [0.632, 0.11, 0.1], (lambda v: v / np.linalg.norm(v))(np.array([0.02, -0.045, 0.06]))), axis=1)
thumb = ((z > 0.118 + 0.55 * np.clip(side - 0.655, 0, 1)) & (side > 0.6) & (side < 0.705)) * h
for s, n in ((x > 0, "L"), (x <= 0, "R")):
    m = arm & s
    for name, w in (("Arm", 1 - f), ("Forearm", f * (1 - h)), ("Hand", f * h * (1 - g) * (1 - thumb)), ("Fingers", h * g * (1 - t) * (1 - thumb)), ("Tips", h * g * t * (1 - thumb)), ("Thumb", h * thumb)): G[m, at[name + n]] = w[m]
# Robe: around the body by angle, down it by height.
turn = lambda px, pz: np.arctan2(px, -(np.asarray(pz) - 0.0) + 0.0)
angle = turn(x, z - 0.0); posts = []
for n, x0, z0, x1, z1 in HANG:
    k = np.clip((LEVEL[0] - y) / (LEVEL[0] - LEVEL[3]), 0, 1); posts.append(turn(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k))
posts = np.array(posts); posts[3] = 0
place = np.zeros(count)
for i in range(count): place[i] = np.interp(angle[i], posts[:, i], np.arange(7))
i0 = np.minimum(5, place.astype(int)); kx = ramp(0, 1, place - i0)
down = [1 - 0 * y, ramp(LEVEL[1] + 0.09, LEVEL[1] - 0.09, y), ramp(LEVEL[2] + 0.09, LEVEL[2] - 0.09, y)]
rows = [down[0] * (1 - down[1]), down[1] * (1 - down[2]), down[2]]; hang = ramp(0.22, 0.04, y)
R = np.zeros_like(G)
for level, w in enumerate(rows):
    for c in range(7):
        n = at[f"{HANG[c][0]}{level + 1}"]; R[:, n] += w * ((i0 == c) * (1 - kx) + (i0 + 1 == c) * kx)
trunk = np.zeros_like(G); u = ramp(0.05, 0.23, y); trunk[:, at["Hips"]] = 1 - u; trunk[:, at["Spine1"]] = u
G[robe] = (R * hang[:, None] + trunk * (1 - hang[:, None]))[robe]
# Smooth every border, but keep hands, head and feet crisp.
still = (side > 0.6) & arm | (y > 0.66) & (z > 0) | (y > 0.74) | robe & (y < 0.2) | (y < -0.8)
for _ in range(10): G = np.where(still[:, None], G, 0.45 * G + 0.55 * (touch @ G))
order = np.argsort(-G, 1)[:, :4]; weight = np.take_along_axis(G, order, 1); weight /= weight.sum(1, keepdims=True)

# ---- metres, standing on the ground
k = SIZE / (P[:, 1].max() - P[:, 1].min()); low = P[:, 1].min()
place_ = lambda v: (v - [0, low, 0]) * k
# Tuck the sleeve linings in, so an arm at his side does not push them through.
m = np.c_[np.abs(P[:, 0]), P[:, 1:]]; h = (m - A[0]) @ axis; toward = (A[0] + h[:, None] * axis) - m; far = np.linalg.norm(toward, axis=1)
inside = arm[weld] & (np.einsum("ij,ij->i", np.c_[N[:, 0] * np.sign(P[:, 0]), N[:, 1:]], toward) > 0.3 * far) & (far > 0.05)
pull = np.zeros(count); np.add.at(pull, weld, inside * 1.0); pull /= np.bincount(weld); pull = (pull * (1 - ramp(0.2, 0.29, h[first])))[weld]
shift = toward * (np.minimum(0.03, 0.35 * far) / np.maximum(far, 1e-6) * pull)[:, None]; shift[:, 0] *= np.sign(P[:, 0])
P = P + shift
V = place_(P); X = place_(pos)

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
sole = {s: np.flatnonzero(leg[weld] & (P[:, 1] < -0.88) & ((P[:, 0] > 0) == (s == "L"))) for s in "LR"}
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
    for s, sign in (("L", 1), ("R", -1)):
        a, b, c = (X[at[n + s]] for n in ("Thigh", "Shin", "Foot")); l1, l2 = np.linalg.norm(b - a), np.linalg.norm(c - b); out = sign * 0.16
        hip = hips + rot(quats["Hips"], a - X[0]); goal = c + [-sign * 0.035, 0, 0.03 * sign]; d = goal - hip; D = np.minimum(np.linalg.norm(d, axis=1, keepdims=True), (l1 + l2) * 0.9995); d /= np.linalg.norm(d, axis=1, keepdims=True)
        side = np.array([np.cos(out), 0, -np.sin(out)]); fore = np.cross(side, -d); fore /= np.linalg.norm(fore, axis=1, keepdims=True); fore *= np.sign(fore[:, 2:])
        along = (l1 ** 2 + D ** 2 - l2 ** 2) / (2 * D); u1 = d * along + fore * np.sqrt(np.maximum(0, l1 ** 2 - along ** 2)); u2 = d * D - u1
        side = np.repeat(side[None], len(d), 0); ex = np.array([[1.0, 0, 0]])
        w1 = quat(frame(u1, side) @ np.swapaxes(frame((b - a)[None], ex), 1, 2)); w2 = quat(frame(u2, side) @ np.swapaxes(frame((c - b)[None], ex), 1, 2)); w3 = np.array([0, np.sin(out / 2), 0, np.cos(out / 2)])
        quats["Thigh" + s] = mul(inv(quats["Hips"]), w1); quats["Shin" + s] = mul(inv(w1), w2); quats["Foot" + s] = mul(inv(w2), w3); quats["Toe" + s] = np.repeat([[0, 0, 0, 1.0]], len(d), 0)
    return quats, hips
done, facts = {}, {}
for out, name in {"Idle": "Idle_Loop", "Walk": "Walk_Loop", "Jog": "Jog_Fwd_Loop", "Sprint": "Sprint_Loop", "Tread": "Swim_Idle_Loop", "Swim": "Swim_Fwd_Loop"}.items():
    times, quats, hips = retarget(name); info = {"duration": float(times[-1])}
    if out == "Idle": quats, hips = relax(quats, hips)
    if out in ("Idle", "Walk", "Jog", "Sprint"):
        ground = feet(quats, hips); drop = min(np.sort(g[..., 1].ravel())[5] for g in ground.values()); hips[:, 1] -= drop
        if out != "Idle":
            # How fast the planted boot travels back is how fast he walks.
            v = []
            for f in ground.values():
                for t in range(len(times) - 1):
                    i = f[t, :, 1].argmin()
                    if f[t, i, 1] - drop < 0.03 and f[t + 1, i, 1] - drop < 0.035: v.append((f[t, i, 2] - f[t + 1, i, 2]) / (times[1] - times[0]))
            info["speed"] = float(np.median(v)); 
            # Start each stride as the left heel is furthest forward, so gaits blend in step.
            lead = int((forward(quats, hips)[1]["FootL"][:-1, 2] - hips[:-1, 2]).argmax()); info["lead"] = lead
            turn_ = lambda a: np.r_[a[lead:-1], a[:lead + 1]]
            quats = {n: turn_(q) for n, q in quats.items()}; hips = turn_(hips)
            for q in quats.values():
                for f in range(1, len(q)):
                    if q[f] @ q[f - 1] < 0: q[f] *= -1
        info["drift"] = (hips[-1] - hips[0]).round(3).tolist()
    done[out] = (times, quats, hips); facts[out] = info
print(json.dumps(facts, indent=1), "ratio", ratio)

# ---- write
buffer = bytearray(); views, accessors = [], []
def view(data, target_=None):
    while len(buffer) % 4: buffer.append(0)
    views.append({"buffer": 0, "byteOffset": len(buffer), "byteLength": len(data)} | ({"target": target_} if target_ else {})); buffer.extend(data); return len(views) - 1
def put(a, kind, target_=None, bounds=False, normalized=False):
    a = np.ascontiguousarray(a); t = {"float32": 5126, "uint16": 5123, "uint8": 5121, "int16": 5122}[a.dtype.name]
    accessors.append({"bufferView": view(a.tobytes(), target_), "componentType": t, "count": len(a), "type": kind} | ({"normalized": True} if normalized else {}) | ({"min": a.reshape(len(a), -1).min(0).tolist(), "max": a.reshape(len(a), -1).max(0).tolist()} if bounds else {})); return len(accessors) - 1
f32 = lambda a: np.asarray(a, "f4")
def jpeg(im, size, quality):
    b = io.BytesIO(); im.resize((size, size), Image.LANCZOS).save(b, "JPEG", quality=quality, subsampling=0); return view(b.getvalue())
w8 = np.round(weight[weld] * 65535); w8[:, 0] += 65535 - w8.sum(1)
attributes = {"POSITION": put(f32(V), "VEC3", 34962, True), "NORMAL": put(f32(N), "VEC3", 34962), "TEXCOORD_0": put(f32(UV), "VEC2", 34962), "JOINTS_0": put(order[weld].astype("u2"), "VEC4", 34962), "WEIGHTS_0": put(w8.astype("u2"), "VEC4", 34962, normalized=True)}
bind = np.repeat(np.eye(4, dtype="f4")[None], len(names), 0); bind[:, 3, :3] = -X
accessors_bind = put(bind.reshape(-1, 16), "MAT4")
gnodes = [{"name": n, "translation": (X[i] - (X[parent[i]] if parent[i] >= 0 else 0)).tolist()} | ({"children": [k for k in range(len(names)) if parent[k] == i]} if i in parent else {}) for i, n in enumerate(names)]
gnodes += [{"name": "Student", "mesh": 0, "skin": 0}]
animations = []
for name, (times, quats, hips) in done.items():
    s, c = [], []; clock = put(f32(times), "SCALAR", bounds=True)
    for n, q in quats.items(): s.append({"input": clock, "output": put(np.round(q * 32767).astype("i2"), "VEC4", normalized=True), "interpolation": "LINEAR"}); c.append({"sampler": len(s) - 1, "target": {"node": at[n], "path": "rotation"}})
    s.append({"input": clock, "output": put(f32(hips), "VEC3"), "interpolation": "LINEAR"}); c.append({"sampler": len(s) - 1, "target": {"node": 0, "path": "translation"}})
    animations.append({"name": name, "samplers": s, "channels": c, "extras": {k: v for k, v in facts[name].items() if k == "speed"}})
images = [{"bufferView": jpeg(base, 2048, 90), "mimeType": "image/jpeg"}, {"bufferView": jpeg(normal, 1024, 88), "mimeType": "image/jpeg"}]
index = put(weld_index := F.ravel().astype("u2"), "SCALAR", 34963)
out = {"asset": {"version": "2.0", "generator": "tools/player.py", "extras": {"animation": "Quaternius Universal Animation Library, CC0"}}, "scene": 0, "scenes": [{"nodes": [0, len(names)]}], "nodes": gnodes,
       "meshes": [{"primitives": [{"attributes": attributes, "indices": index, "material": 0}]}], "skins": [{"joints": list(range(len(names))), "inverseBindMatrices": accessors_bind, "skeleton": 0}],
       "materials": [{"name": "Student", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 0.86}, "normalTexture": {"index": 1}}],
       "textures": [{"source": 0}, {"source": 1}], "images": images, "animations": animations, "accessors": accessors, "bufferViews": views}
while len(buffer) % 4: buffer.append(0)
out["buffers"] = [{"byteLength": len(buffer)}]; text = json.dumps(out, separators=(",", ":")).encode(); text += b" " * (-len(text) % 4)
os.makedirs(os.path.dirname(target), exist_ok=True)
open(target, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(buffer)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(buffer), b"BIN\0") + bytes(buffer))
print(target, os.path.getsize(target) // 1024, "KB", {n: int((order[:, 0] == at[n]).sum()) for n in names})
