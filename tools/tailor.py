"""Cut a Meshy girl's robe free of her skirt before tools/cast.py rigs her.

  python3 tools/tailor.py tools/cast/girl.json MODEL.glb OUT.glb

Meshy closes robe and skirt into one bell with nothing inside. This opens it:
the robe becomes a shell with a lining, a whole pleated skirt is sewn from the
cloth that showed at the front, and the legs go on up inside it. It also trims
loose hairs back to where they grow. Heights and places are in the JSON, in the
model's own units. Needs numpy, scipy and Pillow.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra

who = json.load(open(sys.argv[1])); cut = who["tailor"]
raw = open(sys.argv[2], "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); blob = raw[28 + n:]
def read(i):
    a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
    return np.frombuffer(blob, {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]], a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c)
def picture(ref):
    v = doc["bufferViews"][doc["images"][doc["textures"][ref["index"]]["source"]]["bufferView"]]; o = v.get("byteOffset", 0); return Image.open(io.BytesIO(blob[o:o + v["byteLength"]])).convert("RGB")
prim = doc["meshes"][0]["primitives"][0]; P, N, UV = (read(prim["attributes"][k]).astype(float) for k in ("POSITION", "NORMAL", "TEXCOORD_0")); F = read(prim["indices"]).reshape(-1, 3).astype(int)
mat = doc["materials"][0]; base, normal = picture(mat["pbrMetallicRoughness"]["baseColorTexture"]), picture(mat["normalTexture"]); big = base.width; ink = np.array(base)
ramp = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))
def slice_(h, where):
    """Cut every face that crosses a height, so that what is taken out leaves a clean edge."""
    global P, N, UV, F
    t = P[F]; s = t[:, :, 1] - h; s[np.abs(s) < 4e-4] = 0; hit = (s.min(1) < 0) & (s.max(1) > 0) & where(t.mean(1)); made, faces, extra = {}, [], []
    def point(a, b):
        key = (min(a, b), max(a, b))
        if key not in made: a, b = key; k = (h - P[a, 1]) / (P[b, 1] - P[a, 1]); made[key] = len(P) + len(extra); extra.append(np.r_[P[a] + (P[b] - P[a]) * k, N[a] + (N[b] - N[a]) * k, UV[a] + (UV[b] - UV[a]) * k])
        return made[key]
    for f, v in zip(F[hit], s[hit]):
        poly = {1: [], -1: []}
        for i in range(3):
            a, b = f[i], f[(i + 1) % 3]
            for e in (1, -1):
                if v[i] * e >= 0: poly[e].append(a)
            if v[i] * v[(i + 1) % 3] < 0: m = point(a, b); poly[1].append(m); poly[-1].append(m)
        for q in poly.values(): faces += [(q[0], q[i], q[i + 1]) for i in range(1, len(q) - 1)]
    x = np.array(extra); P, N, UV = np.r_[P, x[:, :3]], np.r_[N, x[:, 3:6]], np.r_[UV, x[:, 6:]]; F = np.r_[F[~hit], np.array(faces)]
cut_ = who["tailor"]; slice_(cut_["waistband"], lambda c: (np.abs(c[:, 0]) < 0.14) & (c[:, 2] > 0.09)); slice_(cut_["legs"], lambda c: np.abs(c[:, 0]) < 0.4); slice_(cut_["sock"], lambda c: np.abs(c[:, 0]) < 0.4)
_, weld = np.unique(np.round(P * 1e5).astype(int), axis=0, return_inverse=True); weld = weld.ravel(); PART = np.zeros(len(P))
def more(p, nn, uv, part=0):
    """Add points and say where they start."""
    global P, N, UV, PART, weld
    k = len(P); P = np.r_[P, p]; N = np.r_[N, nn]; UV = np.r_[UV, uv]; PART = np.r_[PART, np.full(len(p), part)]; weld = np.r_[weld, weld.max() + 1 + np.arange(len(p))]; return k
def rim(F):
    """Directed edges with a face on one side only."""
    W = weld[F]; a = np.r_[W[:, 0], W[:, 1], W[:, 2]]; b = np.r_[W[:, 1], W[:, 2], W[:, 0]]; own = np.r_[F[:, 0], F[:, 1], F[:, 2]], np.r_[F[:, 1], F[:, 2], F[:, 0]]; M = weld.max() + 1; lone = ~np.isin(a * M + b, b * M + a) & (a != b); return np.c_[own[0][lone], own[1][lone]]

# ---- loose hairs: follow each from its tip until it stops being a thread
lo, hi, back_ = cut.get("hairs", (0, 0, 0))
for _ in range(14 if "hairs" in cut else 0):
    W = weld[F]; c = weld.max() + 1; Q = np.zeros((c, 3)); Q[weld] = P; e = np.r_[W[:, :2], W[:, 1:], W[:, ::2]]; d = np.linalg.norm(Q[e[:, 0]] - Q[e[:, 1]], axis=1) + 1e-9
    used = np.unique(W); used = used[(Q[used, 1] > lo) & (Q[used, 1] < hi) & (Q[used, 2] > back_) & (Q[used, 2] < 0.05) & (np.abs(Q[used, 0]) > 0.04)]; near_ = coo_matrix((np.ones(len(d)), (e[:, 0], e[:, 1])), (c, c)).tocsr(); near_.data[:] = 1; i_, j_ = near_.nonzero(); near_ = coo_matrix((np.linalg.norm(Q[i_] - Q[j_], axis=1) + 1e-9, (i_, j_)), (c, c)).tocsr()
    head_ = W[(np.abs(Q[W].mean(1)[:, 1] - (lo + hi) / 2) < (hi - lo) / 2 + 0.06)]
    def girth(far, h):
        s = far[head_] - h; hit = np.isfinite(s).all(1) & (s.min(1) < 0) & (s.max(1) > 0); t, v = Q[head_[hit]], s[hit]; odd = np.where((v > 0).sum(1) == 1, v.argmax(1), v.argmin(1)); r_ = np.arange(len(t)); o, vo = t[r_, odd], v[r_, odd]
        ends = [o + (t[r_, (odd + k) % 3] - o) * (vo / (vo - v[r_, (odd + k) % 3] + 1e-12))[:, None] for k in (1, 2)]; return np.linalg.norm(ends[0] - ends[1], axis=1).sum()
    steps = np.arange(0.006, 0.115, 0.003); best = (0, None)
    for start in used:
        far = dijkstra(near_, False, start, limit=0.05); g = [girth(far, h) for h in (0.009, 0.015, 0.021)]
        if min(g) > 0.004 and max(g) < 0.036:
            far = dijkstra(near_, False, start, limit=0.12); g = np.array([girth(far, h) for h in steps]); stop = next((i for i in range(5, len(g)) if g[i] > 1.75 * np.median(g[:i]) and g[i] > 0.03), 0)
            if stop > best[0]: best = (stop, far, g, start)
    if not best[0]: break
    stop, far, g, start = best
    gone = (far[W] < steps[stop - 1]).any(1); before = set(map(tuple, weld[rim(F)])); F = F[~gone]; r = np.array([q for q in rim(F) if tuple(weld[q]) not in before]); mid = P[r].mean((0, 1)); face = N[r].mean((0, 1)); face /= np.linalg.norm(face)
    ink_ = ink[np.minimum(big - 1, (UV[r[:, 0]] % 1 * big).astype(int))[:, 1], np.minimum(big - 1, (UV[r[:, 0]] % 1 * big).astype(int))[:, 0]].sum(1); same = UV[r[np.argsort(ink_)[len(r) // 2], 0]]
    k = more(np.r_[P[r[:, 0]], P[r[:, 1]], mid[None]], np.r_[N[r[:, 0]], N[r[:, 1]], face[None]], np.repeat(same[None], 2 * len(r) + 1, 0)); weld[k:k + len(r)] = weld[r[:, 0]]; weld[k + len(r):k + 2 * len(r)] = weld[r[:, 1]]
    i = np.arange(len(r)); F = np.r_[F, np.c_[k + len(r) + i, k + i, np.full(len(r), k + 2 * len(r))]]; print("hair trimmed", Q[start].round(3), steps[stop - 1].round(3), "girth", g[:stop + 1].round(3), "ring", len(r))

# ---- skin colour that was painted on the collar by mistake: white again
if "collar" in cut:
    ex, ey, slope, up = cut["collar"]; m = P[F].mean(1); wiped = 0
    for t in F[(m[:, 1] > ey - 0.02) & (m[:, 1] < up + 0.02) & (m[:, 2] > 0) & (np.abs(m[:, 0]) < 0.08)]:
        uv = UV[t] % 1 * big; a, b, c = uv; det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(det) < 1e-6: continue
        gx, gy = np.meshgrid(np.arange(int(uv[:, 0].min()) - 1, int(uv[:, 0].max()) + 3), np.arange(int(uv[:, 1].min()) - 1, int(uv[:, 1].max()) + 3)); gx = np.clip(gx, 0, big - 1); gy = np.clip(gy, 0, big - 1)
        w1 = ((gx - a[0]) * (c[1] - a[1]) - (gy - a[1]) * (c[0] - a[0])) / det; w2 = ((b[0] - a[0]) * (gy - a[1]) - (b[1] - a[1]) * (gx - a[0])) / det; p = P[t[0]] + w1[..., None] * (P[t[1]] - P[t[0]]) + w2[..., None] * (P[t[2]] - P[t[0]]); e = 2 / max(4, abs(det) ** 0.5)
        ok = (w1 > -e) & (w2 > -e) & (w1 + w2 < 1 + e) & (p[..., 1] > ey) & (p[..., 1] < up) & (np.abs(p[..., 0]) > ex + (p[..., 1] - ey) * slope + 0.003); q = ink[gy, gx].astype(int); ok &= (q[..., 0] - q[..., 2] > 9) & (q.sum(-1) > 200); ink[gy[ok], gx[ok]] = (247, 246, 247); wiped += ok.sum()
    base = Image.fromarray(ink); print("collar wiped", wiped)

# ---- take out the front of the skirt, and whatever closes the bell from below
top, hem, open_ = cut["waistband"], cut["hem"], cut["legs"]; half = cut["front"]
C = P[F].mean(1); uv = np.minimum(big - 1, (UV[F].mean(1) % 1 * big).astype(int)); shade = ink[uv[:, 1], uv[:, 0]].mean(1); x, y, z = C.T
panel = (np.abs(x) < half + 0.012) & (z > 0.09) & (z < cut["depth"] + 0.02) & (y < top) & (y > hem - 0.03) & (shade > cut["shade"])
cloth = F[panel]  # kept to read the weave from
ring = np.zeros((40, 72)); turn = lambda x, z: ((np.arctan2(x, z) / (2 * np.pi) % 1) * 72).astype(int) % 72; level = lambda y: np.clip(((y + 0.6) / 0.02).astype(int), 0, 39)
body = (np.abs(P[:, 0]) < 0.32) & (P[:, 1] < -0.1) & (P[:, 1] > -0.6); np.maximum.at(ring, (level(P[body, 1]), turn(P[body, 0], P[body, 2])), np.hypot(P[body, 0], P[body, 2]))
near = np.max([np.roll(np.roll(ring, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1)], 0); near[0] = ring[0]
way = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-12; out = (way[:, 0] * x + way[:, 2] * z) / np.hypot(x, z)
inside = (y < hem + 0.09) & (y > open_) & (np.abs(x) < 0.3) & (np.hypot(x, z) < near[level(y), turn(x, z)] - np.where(out > 0.3, 0.06, 0.024)) & ~((z > 0.12) & (np.abs(x) < half + 0.025) & (y > hem))
F = F[~(panel | inside)]; print("front of the skirt", panel.sum(), "inside", inside.sum())
W = weld[F]; lab = connected_components(coo_matrix((np.ones(2 * len(F)), (np.r_[W[:, 0], W[:, 1]], np.r_[W[:, 1], W[:, 2]])), (weld.max() + 1,) * 2), False)[1]; size = np.bincount(lab[W[:, 0]]); print("pieces", sorted(size[size > 0])[::-1][:8])
crumbs = size[lab[W[:, 0]]] < 60; F = F[~crumbs]
W = weld[F]; stand = np.unique(lab[weld[P[:, 1] < P[:, 1].min() + 0.02]]); F = F[~(np.isin(lab[W[:, 0]], stand) & (P[F].mean(1)[:, 1] > cut["sock"]))]; sheath = ~np.isin(lab[weld[F[:, 0]]], stand)

# ---- a lining, so that an open robe has an inside
C = P[F].mean(1); x, y, z = C.T; way = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-12; out = (way[:, 0] * x + way[:, 2] * z) / np.hypot(x, z)
pit = who["armpit"]; shell = (y < cut["waistband"] + 0.03) & (y > open_ - 0.01) & (np.abs(x) < pit[0] + (pit[1] - y) * 0.35) & (out > 0.25) & ~((np.abs(x) < half) & (z > 0.1)) & (np.hypot(x, z) > 0.14) & sheath
G = F[shell]; w = weld[G]; u, back = np.unique(w, return_inverse=True); back = back.reshape(-1, 3); q = np.zeros((len(u), 3)); m = np.zeros((len(u), 3)); q[back.ravel()] = P[G.ravel()]; np.add.at(m, back.ravel(), np.repeat(way[shell], 3, 0)); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-12
q = q - m * [1, 0.2, 1] * (0.007 + 0.022 * ramp(-0.2, open_, q[:, 1]))[:, None]; SIDE = 1024; full = big + SIDE; black = np.c_[full - 80 + 60 * (q[:, 0] + 0.3) / 0.6, 20 + 60 * (0.1 - q[:, 1]) / 0.7]
k = more(q, -m, black / big, 2); F = np.r_[F, k + back[:, ::-1]]; print("lining", shell.sum())

# ---- legs, on up under the skirt
feet = stand; r = rim(F); r = r[weld[r[:, 0]] < len(lab)]; r = r[np.isin(lab[weld[r[:, 0]]], feet)]
print("legs", len(feet), "rims", len(r), "at", P[r[:, 0], 1].min().round(3), P[r[:, 0], 1].max().round(3))
for s in (1, -1):
    q = r[P[r[:, 0], 0] * s > 0]; mid = P[q[:, 0]].mean(0); last = None; flesh = np.array([[full - 80 + 30, 130]]) / big
    for h in np.linspace(cut["sock"], cut["thigh"], 7):
        t = (h - cut["sock"]) / (cut["thigh"] - cut["sock"]); at = np.array([mid[0] + (s * cut["hipwidth"] - mid[0]) * t, h, mid[2] + (0.0 - mid[2]) * t]); new = []
        for v in (q[:, 0], q[:, 1]): d = (P[v] - mid) * [1, 0, 1]; new.append((at + d * (0.95 - cut.get("taper", 0.24) * min(1, 2 * t)), d / np.maximum(1e-9, np.linalg.norm(d, axis=1, keepdims=True)), np.repeat(flesh, len(v), 0)))
        k = more(np.r_[new[0][0], new[1][0]], np.r_[new[0][1], new[1][1]], np.r_[new[0][2], new[1][2]], 3); i = np.arange(len(q)); a, b = k + i, k + len(q) + i
        if last: F = np.r_[F, np.c_[last[1], last[0], a], np.c_[last[1], a, b]]
        last = (a, b)

# ---- the skirt: knife pleats round an oval, cut from the cloth at the front
wide, tall = 380, 1500; strip = np.zeros((tall, wide, 3)); have = np.zeros((tall, wide), bool); x0, x1 = cut["strip"]
gx = x0 + (np.arange(wide) + 0.5) / wide * (x1 - x0); gy = top - 0.004 - (np.arange(tall) + 0.5) / tall * (top - hem - 0.008); cross = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
for t in cloth:
    a, b, c = P[t][:, :2]; area = cross(b - a, c - a)
    if area < 1e-9: continue
    i = np.flatnonzero((gx >= min(a[0], b[0], c[0])) & (gx <= max(a[0], b[0], c[0]))); j = np.flatnonzero((gy >= min(a[1], b[1], c[1])) & (gy <= max(a[1], b[1], c[1])))
    if not len(i) or not len(j): continue
    p = np.stack(np.meshgrid(gx[i], gy[j]), -1); w1 = cross(p - a, c - a) / area; w2 = cross(b - a, p - a) / area; ok = (w1 >= -0.01) & (w2 >= -0.01) & (w1 + w2 <= 1.01); v = UV[t[0]] * (1 - w1 - w2)[..., None] + UV[t[1]] * w1[..., None] + UV[t[2]] * w2[..., None]
    jj, ii = np.meshgrid(j, i, indexing="ij"); pix = np.minimum(big - 1, (v[ok] % 1 * big).astype(int)); strip[jj[ok], ii[ok]] = ink[pix[:, 1], pix[:, 0]]; have[jj[ok], ii[ok]] = True
mean = strip[have].mean(0); strip[~have] = mean; low = np.array(Image.fromarray(strip.astype("u1")).resize((6, 24), Image.BOX).resize((wide, tall), Image.BICUBIC)).astype(float); strip = np.clip(strip - low + mean, 0, 255); print("cloth", have.mean().round(3), mean.round())
across = (np.arange(wide) + 0.5) / wide; edge = 300; tone = np.where(np.arange(wide) < edge, 0.52 + 0.5 * ramp(0, 0.45, across * wide / edge) + 0.16 * ramp(0.9, 0.97, across * wide / edge), 0.5); strip = strip * tone[None, :, None] * (1.04 - 0.1 * (np.abs(np.arange(tall) / tall - 0.985) < 0.004))[:, None, None]
sheet = Image.new("RGB", (full, full), (9, 9, 12)); sheet.paste(tuple(cut["skin"]), (full - 100, 100, full, 160)); sheet.paste(base, (0, 0)); sheet.paste(Image.fromarray(np.clip(strip, 0, 255).astype("u1")), (big + 20, 20)); bumps = Image.new("RGB", (full, full), (128, 128, 255)); bumps.paste(normal, (0, 0))
rows, pleats = 11, cut["pleats"]; hs = np.linspace(top + 0.03, hem, rows); v = 20 + (np.arange(rows) / (rows - 1)) * tall; p, uv, nn, f = [], [], [], []
def oval(a, t, push): w, d, c = (cut["oval"][0][i] + (cut["oval"][1][i] - cut["oval"][0][i]) * t for i in range(3)); return np.stack([(w + push) * np.sin(a), hs[0] + (hs[-1] - hs[0]) * t, c + (d + push) * np.cos(a)], -1)
even = np.linspace(0, 2 * np.pi, 2000); spot = oval(even, np.full(2000, 0.7), 0); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(spot, axis=0), axis=1))]; angle = lambda s: np.interp(np.asarray(s) % 1, run / run[-1], even) + 2 * np.pi * np.floor(s)
for i in range(pleats):
    for cols, tex in (((0, 0.3, 0.62, 0.93), (3, 100, 200, 296)), ((0.93, 1.0), (306, wide - 4))):
        k0 = sum(map(len, p)); grid = []
        for r_ in range(rows):
            t = r_ / (rows - 1); deep = 0.003 + 0.0075 * t; push = [(-deep + 2 * deep * min(1, c / 0.93)) if c <= 0.93 else -deep for c in cols]
            if len(cols) == 2: push = [deep, -deep]
            grid.append(np.array([oval(angle((i + c) / pleats), t, h) for c, h in zip(cols, push)])); uv.append(np.c_[big + 20 + np.array(tex), np.full(len(cols), v[r_])])
        g = np.array(grid); du = np.gradient(g, axis=1); dv = np.gradient(g, axis=0); nr = np.cross(dv, du); nr /= np.linalg.norm(nr, axis=-1, keepdims=True); p.append(g.reshape(-1, 3)); nn.append(nr.reshape(-1, 3)); c_ = len(cols)
        for r_ in range(rows - 1):
            for q_ in range(c_ - 1): a = k0 + r_ * c_ + q_; f += [(a, a + c_, a + c_ + 1), (a, a + c_ + 1, a + 1)]
# A panel closes the skirt from inside, a little above the hem.
k0 = sum(map(len, p)); a = np.linspace(0, 2 * np.pi, 32, endpoint=False); q = np.r_[[oval(b, 0.93, -0.012) for b in a], [oval(0.0, 0.93, 0) * [0, 1, 0]]]; p.append(q); nn.append(np.tile([0.0, -1, 0], (33, 1))); uv.append(np.tile([big + 20 + 350.0, 900.0], (33, 1))); f += [(k0 + i, k0 + 32, k0 + (i + 1) % 32) for i in range(32)]
k = more(np.concatenate(p), np.concatenate(nn), np.concatenate(uv) / big, 1); F = np.r_[F, np.array(f) + k]; UV = UV * big / full; print("skirt", len(f), "facing out", float((np.concatenate(nn)[:, [0, 2]] * np.concatenate(p)[:, [0, 2]]).sum(1).mean().round(3)))

# ---- write only what is used
use, back = np.unique(F, return_inverse=True); F = back.reshape(-1, 3); buffer, views, acc = bytearray(), [], []
def view(d):
    while len(buffer) % 4: buffer.append(0)
    views.append({"buffer": 0, "byteOffset": len(buffer), "byteLength": len(d)}); buffer.extend(d); return len(views) - 1
def put(a, kind): a = np.ascontiguousarray(a); acc.append({"bufferView": view(a.tobytes()), "componentType": 5126 if a.dtype.kind == "f" else 5125, "count": len(a), "type": kind} | ({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if kind == "VEC3" else {})); return len(acc) - 1
def png(im): b = io.BytesIO(); im.save(b, "PNG", compress_level=1); return view(b.getvalue())
N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
at = {"POSITION": put(P[use].astype("<f4"), "VEC3"), "NORMAL": put(N[use].astype("<f4"), "VEC3"), "TEXCOORD_0": put(UV[use].astype("<f4"), "VEC2"), "_PART": put(PART[use].astype("<f4"), "SCALAR")}
new = {"asset": {"version": "2.0", "generator": "tools/tailor.py"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}], "meshes": [{"primitives": [{"attributes": at, "indices": put(F.ravel().astype("<u4"), "SCALAR"), "material": 0}]}],
       "images": [{"bufferView": png(sheet), "mimeType": "image/png"}, {"bufferView": png(bumps), "mimeType": "image/png"}], "textures": [{"source": 0}, {"source": 1}], "materials": [{"doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0}, "normalTexture": {"index": 1}}], "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(buffer)}]}
while len(buffer) % 4: buffer.append(0)
new["buffers"][0]["byteLength"] = len(buffer); text = json.dumps(new).encode(); text += b" " * (-len(text) % 4)
open(sys.argv[3], "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(buffer)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(buffer), b"BIN\0") + bytes(buffer)); print(sys.argv[3], "points", len(use), "triangles", len(F))
