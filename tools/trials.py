"""What stands in the chambers under the third floor: the giant chessmen, cut from the likenesses of people
and creatures already in the game, and the mountain troll, modelled here.

  python3 -I tools/trials.py chess public/castle/chessmen.glb     (needs numpy, and node for the simplifying)
  python3 -I tools/trials.py troll public/castle/troll.glb        (needs scikit-image as well)

Chessmen are meshes named pawn, rook and so on with a box-projected picture; the troll is L0 and L1 in vertex colours.
"""
import gzip, json, os, struct, subprocess, sys, tempfile
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); what, target = sys.argv[1:3]

def load(path):
    b = gzip.open(path).read() if path.endswith(".gz") else open(path, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]
    def acc(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; t = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        w = np.dtype(t).itemsize * c; s = v.get("byteStride", w); raw = np.frombuffer(data, "u1", s * (a["count"] - 1) + w, v.get("byteOffset", 0) + a.get("byteOffset", 0))
        x = np.lib.stride_tricks.as_strided(raw, (a["count"], w), (s, 1)).copy().view(t).reshape(a["count"], c)
        return np.maximum(x / {"i1": 127, "u1": 255, "<i2": 32767, "<u2": 65535}[t], -1) if a.get("normalized") else x
    return j, acc

def normals(P, F):
    n = np.zeros_like(P); c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], c)
    return n / np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))
def weld(P, F, step=1e-4):
    _, first, back = np.unique(np.round(P / step).astype(np.int64), axis=0, return_index=True, return_inverse=True); F = back.ravel()[F]
    return P[first], F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
def islands(P, F):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    return connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(len(P),) * 2), directed=False)[1]
def lighter(P, F, *wants):
    with tempfile.TemporaryDirectory() as d:
        P.astype("<f4").tofile(d + "/p"); np.hstack([normals(P, F), np.zeros((len(P), 2))]).astype("<f4").tofile(d + "/a"); F.astype("<u4").tofile(d + "/i")
        subprocess.run(["node", HERE + "/lods.mjs", d, *map(str, wants)], check=True)
        out = []
        for i in range(len(wants)):
            f = np.fromfile(f"{d}/o{i}", "<u4").reshape(-1, 3); used, back = np.unique(f, return_inverse=True); out.append((P[used], back.reshape(-1, 3), used))
        return out

def person(name, level=1, frame=0, arms=None):
    j, acc = load(f"{ROOT}/public/people/{name}.glb"); nodes = j["nodes"]; parent = {c: i for i, n in enumerate(nodes) for c in n.get("children", [])}
    turn = {}; clip = next(a for a in j["animations"] if a["name"] == "Idle")
    for c in clip["channels"]: turn[(c["target"]["node"], c["target"]["path"])] = acc(clip["samplers"][c["sampler"]]["output"])[frame]
    def local(i):
        n = nodes[i]; x, y, z, w = turn.get((i, "rotation"), n.get("rotation", [0, 0, 0, 1])); s = n.get("scale", [1, 1, 1]); M = np.eye(4)
        M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s
        M[:3, 3] = turn.get((i, "translation"), n.get("translation", [0, 0, 0])); return M
    def world(i): return world(parent[i]) @ local(i) if i in parent else local(i)
    skin = j["skins"][0]; inv = acc(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1); bones = np.array([world(b) @ inv[k] for k, b in enumerate(skin["joints"])])
    q = j["meshes"][level]["primitives"][0]; at = q["attributes"]; P = np.c_[acc(at["POSITION"]).astype(float), np.ones(j["accessors"][at["POSITION"]]["count"])]
    J, W = acc(at["JOINTS_0"]).astype(int), acc(at["WEIGHTS_0"]).astype(float); W = W / np.maximum(1e-9, W.sum(1, keepdims=True))
    P = np.einsum("nk,nkij,nj->ni", W, bones[J], P)[:, :3]; where = {nodes[b]["name"]: world(b)[:3, 3] for b in skin["joints"]}
    return (*weld(P, acc(q["indices"]).astype(int).reshape(-1, 3)), where)

# ---- small shapes to add
def lathe(profile, n=20, at=(0, 0, 0), flat=False):
    p = np.array(profile, float); a = np.arange(n) * 2 * np.pi / n
    P = np.stack([np.sin(a)[None] * p[:, :1], np.repeat(p[:, 1:], n, 1), np.cos(a)[None] * p[:, :1]], -1).reshape(-1, 3); F = []
    for i in range(len(p) - 1):
        for k in range(n): a_, b_ = i * n + k, i * n + (k + 1) % n; F += [(a_, b_, b_ + n), (a_, b_ + n, a_ + n)]
    return P + np.array(at), np.array(F)
def box(size, at=(0, 0, 0), M=np.eye(3), taper=1.):
    c = np.array([[x, y, z] for y in (0, 1) for z in (-1, 1) for x in (-1, 1)], float); c[:, [0, 2]] *= np.where(c[:, 1:2] > 0, taper, 1); c[:, [0, 2]] *= .5
    F = np.array([(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)])[:, ::-1]
    return (c * np.array(size)) @ np.asarray(M).T + np.array(at), F
def join(parts):
    P, F, n = [], [], 0
    for p, f in parts: P.append(p); F.append(f + n); n += len(p)
    return np.vstack(P), np.vstack(F)
def tip(x=0, z=0):
    c, s, C, S_ = np.cos(x), np.sin(x), np.cos(z), np.sin(z); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) @ np.array([[C, -S_, 0], [S_, C, 0], [0, 0, 1]])
def split(P, F, crease=.62):
    """Corners where two faces meet sharply stay sharp."""
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); l = np.linalg.norm(fn, axis=1, keepdims=True); un = fn / np.maximum(l, 1e-12); by = [[] for _ in P]
    for i, f in enumerate(F):
        for k in f: by[k].append(i)
    Q, N, G = [], [], np.zeros_like(F)
    for i, f in enumerate(F):
        for c, k in enumerate(f):
            near = [t for t in by[k] if un[t] @ un[i] > crease]; n = fn[near].sum(0); G[i, c] = len(Q); Q.append(P[k]); N.append(n / max(1e-12, np.linalg.norm(n)))
    Q, N = np.array(Q), np.array(N); _, first, back = np.unique(np.round(np.hstack([Q, N]) * 5e3).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return Q[first], N[first], back.ravel()[G]
def write(meshes):
    out, views, accessors = bytearray(), [], []
    def accessor(a, kind, t):
        a = np.ascontiguousarray(a)
        while len(out) % 4: out.append(0)
        views.append({"buffer": 0, "byteOffset": len(out), "byteLength": a.nbytes, "target": t}); out.extend(a.tobytes())
        accessors.append({"bufferView": len(views) - 1, "componentType": {"<f4": 5126, "<u2": 5123, "<u4": 5125}[a.dtype.str], "count": len(a), "type": kind, **({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if kind == "VEC3" else {})}); return len(accessors) - 1
    made = [{"name": n, "primitives": [{"attributes": {"POSITION": accessor(P.astype("<f4"), "VEC3", 34962), "NORMAL": accessor(N.astype("<f4"), "VEC3", 34962), **{k: accessor(v.astype("<f4"), f"VEC{v.shape[1]}", 34962) for k, v in more.items()}}, "indices": accessor(F.ravel().astype("<u2" if len(P) < 65536 else "<u4"), "SCALAR", 34963)}]} for n, P, N, F, more in meshes]
    while len(out) % 4: out.append(0)
    j = json.dumps({"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(made)))}], "nodes": [{"name": m["name"], "mesh": i} for i, m in enumerate(made)], "meshes": made, "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(out)}]}, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
    open(target, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(out), 0x004E4942) + out); print(target, os.path.getsize(target) // 1024, "kB", [(m[0], len(m[3])) for m in meshes])

if what == "chess":
    base = lambda r: lathe([(0, 0), (r, 0), (r, .1), (r * .93, .16), (r * .95, .24), (r * .8, .33), (r * .76, .42), (r * .82, .47), (r * .82, .53), (0, .53)], 24)
    top = .53
    def statue(P, F, high, n):
        P = P - [(P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), (P[:, 2].min() + P[:, 2].max()) / 2]; k = high / P[:, 1].max(); P, F, _ = lighter(P, F, n)[0]; return P * k + [0, top, 0], F, k
    def sword(at, l=1.7, w=.13): x, y, z = at; return [box((w, l - .4, .035), (x, y, z), taper=1), box((.42, .07, .08), (x, y + l - .4, z)), lathe([(.03, 0), (.036, .15), (.03, .3), (.07, .33), (.07, .4), (0, .43)], 8, (x, y + l - .36, z)), box((w, -.18, .035), (x, y, z), taper=.1)]
    men = {}
    j, acc = load(f"{ROOT}/public/castle/knight.glb"); q = j["meshes"][1]["primitives"][0]; P, F = weld(acc(q["attributes"]["POSITION"]).astype(float), acc(q["indices"]).astype(int).reshape(-1, 3)); P, F, _ = statue(P, F, 1.75, 2600)
    men["pawn"] = join([base(.62), (P, F)])
    # A round keep with a parapet.
    n = 10; teeth = [box((.24, .3, .15), (np.sin(a) * .6, 2.42, np.cos(a) * .6), np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])) for a in np.arange(n) * 2 * np.pi / n]
    men["rook"] = join([base(.78), lathe([(.66, top), (.6, .62), (.52, .8), (.46, 1.5), (.44, 1.95), (.5, 2.05), (.5, 2.12), (.68, 2.28), (.68, 2.43), (.53, 2.43), (.5, 2.2), (0, 2.2)], 24), *teeth, *[lathe([(.47, h), (.5, h + .03), (.5, h + .09), (.46, h + .12)], 24) for h in (1.0, 1.5)]])
    # A horse's head and neck, without the horn or the loose hair.
    j, acc = load(f"{ROOT}/public/creatures/unicorn.glb.gz"); q = j["meshes"][0]["primitives"][0]; P, F = weld(acc(q["attributes"]["POSITION"]).astype(float), acc(q["indices"]).astype(int).reshape(-1, 3), 2e-4); of = islands(P, F); size = np.bincount(of); big = np.argsort(-size)[:6]
    for b in big: print("island", size[b], P[of == b].min(0).round(2), P[of == b].max(0).round(2))
    F = F[of[F[:, 0]] == big[0]]; mid = P[F].mean(1); F = F[(mid[:, 1] - 1.16) * .5 + (mid[:, 2] - .6) > 0]
    used, F = np.unique(F, return_inverse=True); P = P[used]; F = F.reshape(-1, 3);
    edge = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); key = np.sort(edge, 1); _, i, c = np.unique(key, axis=0, return_index=True, return_counts=True); rim = edge[i[c == 1]]; low = rim[(P[rim[:, 0], 1] - 1.16) * .5 + (P[rim[:, 0], 2] - .6) < .06]
    # The cut edge runs down into the plinth.
    foot = P.copy(); foot[:, 1] = P[:, 1].min() - .16; c_ = foot[np.unique(low)].mean(0); foot = c_ + (foot - c_) * [1.2, 1, .5] + [0, 0, .12]; m_ = len(P); P, F = np.vstack([P, foot]), np.vstack([F, np.c_[low[:, 1], low[:, 0], low[:, 0] + m_], np.c_[low[:, 1], low[:, 0] + m_, low[:, 1] + m_]]); used, F = np.unique(F, return_inverse=True); P, F = P[used], F.reshape(-1, 3)
    P, F, _ = statue(P, F, 2.05, 4200); men["knight"] = join([base(.78), (P * [1.08, 1.08, 1.08] + [0, -.42, .04], F)])
    P, F, at = person("monk"); y = P[:, 1].max(); h = at["Head"]; lo = P[:, 1].min(); x_, z_ = (P[:, 0].min() + P[:, 0].max()) / 2, (P[:, 2].min() + P[:, 2].max()) / 2; P, F, k = statue(P, F, 2.05, 4200)
    H = lambda p: ((np.array(p) - [x_, lo, z_]) * k + [0, top, 0]); c_ = H(h)
    # A mitre, split at the top, and a crook.
    men["bishop"] = join([base(.74), (P, F), lathe([(.15, 0), (.17, .1), (.185, .24), (.15, .42), (.08, .56), (0, .66)], 14, c_ + [0, .13, .02]), box((.045, 2.5, .045), (.52, top, .18)), *[box((.05, .11, .05), (.52 + .14 * np.sin(a) * (1 - i * .07) - .1, top + 2.6 + .14 * -np.cos(a) * (1 - i * .07), .18), tip(0, a - 1.57)) for i, a in enumerate(np.linspace(1.5, 6.6, 12))]])
    for who, name, high, spikes in (("ghost2", "queen", 2.3, 9), ("ghost1", "king", 2.42, 5)):
        P, F, at = person(who); lo = P[:, 1].min(); x_, z_ = (P[:, 0].min() + P[:, 0].max()) / 2, (P[:, 2].min() + P[:, 2].max()) / 2; crown = P[np.hypot(P[:, 0] - at["Head"][0], P[:, 2] - at["Head"][2]) < .09][:, 1].max(); P, F, k = statue(P, F, high, 5200); c_ = (np.array(at["Head"]) - [x_, lo, z_]) * k + [0, top, 0]; c_[1] = (crown - lo) * k + top - .1
        ring = [box((.075, .24 if name == "queen" else .3, .04), c_ + [np.sin(a) * .155, .06, np.cos(a) * .155 + .0], np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]), taper=.12) for a in np.arange(spikes) * 2 * np.pi / spikes]
        men[name] = join([base(.8), (P, F), lathe([(.15, 0), (.18, 0), (.185, .09), (.15, .09), (.15, 0)], 16, c_), *ring, *(sword((0, top + .18, .62), 1.75) if name == "king" else [])])
        if name == "king": men[name] = join([men[name], box((.1, .1, .05), c_ + [-.05, .32, 0]), box((.045, .3, .045), c_ + [0, .2, 0]), box((.2, .05, .045), c_ + [0, .37, 0])])
    meshes = []
    for name, (P, F) in men.items():
        P, N, F = split(P, F, .45); a = np.abs(N); x = (a[:, 0] >= a[:, 2]) & (a[:, 0] > a[:, 1]); y = (a[:, 1] >= a[:, 0]) & (a[:, 1] > a[:, 2])
        uv = np.where(y[:, None], P[:, [0, 2]], np.where(x[:, None], P[:, [2, 1]], P[:, [0, 1]])) / 1.6; meshes.append((name, P, N, F, {"TEXCOORD_0": uv}))
    write(meshes)

if what == "troll":
    from skimage.measure import marching_cubes; from scipy.ndimage import gaussian_filter
    # Flat on his back, his head to the north (-z), y up. Everything in metres: twelve feet of him.
    h = .035; lo, hi = np.array([-2.1, -.1, -2.35]), np.array([2.1, 1.75, 2.45]); n = ((hi - lo) / h).astype(int); X = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing="ij"), -1).astype("f4")
    D = np.full(n, 9., "f4"); part = np.zeros(n, "u1")
    def melt(d, k, tag=None):
        global D, part
        if tag is not None: part = np.where(d < D, tag, part)
        q = np.clip(.5 + .5 * (D - d) / k, 0, 1); D = D * (1 - q) + d * q - k * q * (1 - q)
    def bone(a, b, r0, r1, flat=1.):  # a rounded limb, thicker at one end
        a, b = np.array(a, "f4"), np.array(b, "f4"); e = b - a; t = np.clip(((X - a) @ e) / (e @ e), 0, 1); q = X - a - t[..., None] * e; q[..., 1] /= flat; return np.linalg.norm(q, axis=-1) - (r0 + (r1 - r0) * t)
    def lump(c, r, yaw=0.):
        q = X - np.array(c, "f4"); c_, s_ = np.cos(yaw), np.sin(yaw); q = np.stack([q[..., 0] * c_ - q[..., 2] * s_, q[..., 1], q[..., 0] * s_ + q[..., 2] * c_], -1) / np.array(r, "f4"); l = np.linalg.norm(q, axis=-1); return (l - 1) * min(r)
    # Trunk: a great belly fallen to either side, heavy chest and shoulders.
    melt(lump((0, .62, .25), (.92, .68, .86)), .1, 1); melt(lump((0, .56, -.6), (.95, .52, .62)), .3, 1); melt(lump((0, .5, .85), (.72, .46, .5)), .25, 4)
    for s in (-1, 1):
        melt(lump((s * .4, .86, -.62), (.44, .26, .36)), .16, 1); melt(lump((s * .92, .48, -.82), (.38, .36, .4)), .2, 1)
        # Arms: one flung out, one along his side with the knuckles on the floor.
        el, wr = ((-1.5, .3, -.35), (-1.72, .22, .5)) if s < 0 else ((1.42, .3, -.1), (1.3, .24, .95))
        melt(bone((s * .95, .46, -.82), el, .3, .23), .14, 1); melt(bone(el, wr, .22, .25), .1, 1); melt(lump((wr[0], .24, wr[2] + .2), (.29, .19, .28)), .1, 1)
        for i in range(4): x = wr[0] + (i - 1.5) * .145; z = wr[2] + .36; melt(bone((x, .3, z), (x * 1.0 + (i - 1.5) * .03, .27, z + .2), .085, .08), .03, 1); melt(bone((x + (i - 1.5) * .03, .27, z + .2), (x + (i - 1.5) * .02, .1, z + .28), .078, .06), .025, 1)
        melt(bone((wr[0] - s * .24, .28, wr[2] + .12), (wr[0] - s * .38, .16, wr[2] + .34), .1, .07), .04, 1)
        # Short legs like tree trunks, feet flat and horny with the toes up.
        kn, an = (s * .56, .5, 1.35), (s * .62, .3, 1.95); melt(bone((s * .42, .46, .92), kn, .42, .34), .16, 4); melt(bone(kn, an, .32, .27), .12, 1); melt(lump((s * .64, .42, 2.12), (.3, .46, .17)), .1, 2)
        for i in range(4): x = s * .64 + (i - 1.5) * .15; melt(lump((x, .86 - .05 * abs(i - 1.2 * (s > 0) - .9), 2.1), (.085, .11, .1)), .03, 2)
    # Head: small and bald, like a coconut on a wall, fallen a little to one side with the mouth open.
    c = np.array([.1, .44, -1.5]); melt(bone((.02, .48, -.95), (.08, .44, -1.35), .36, .27), .14, 1); melt(lump(c, (.31, .34, .36)), .08, 3)
    melt(lump(c + [.0, .16, .2], (.27, .2, .2)), .09, 3); melt(lump(c + [0, .33, .03], (.12, .19, .13)), .05, 3)      # jaw and nose
    for s in (-1, 1): melt(lump(c + [s * .14, .29, -.1], (.15, .1, .07)), .04, 3); melt(lump(c + [s * .33, .02, .0], (.06, .14, .12)), .04, 3); melt(lump(c + [s * .11, .24, -.03], (.055, .05, .045)), .015, 5)
    melt(lump(c + [-.1, .2, -.24], (.16, .13, .15)), .07, 6)                                                        # the bump
    d = lump(c + [0, .36, .19], (.2, .15, .075)); q = np.clip(.5 - .5 * (D + d) / .03, 0, 1); part = np.where((d < .02) & (D < .08), 7, part); D = D * (1 - q) - d * q + .03 * q * (1 - q)
    for x in (-.1, .02, .11): melt(lump(c + [x, .33, .235], (.028, .05, .022)), .008, 8)
    # Warts, folds and hide.
    rng = np.random.default_rng(5); f = lambda s, k: (lambda g: g / g.std())(gaussian_filter(rng.standard_normal(n).astype("f4"), s)) * k
    D += f(9, .026) + f(3.2, .009) + f((1.3, 1.3, 2.4), .0035)
    wob = f(5, .4); D += (.012 * np.sin(X[..., 2] * 26 + wob * 3 + X[..., 0] * 3) * np.clip(1 - np.abs(X[..., 2] - .3) / 1.6, 0, 1) * (part == 1)).astype("f4")
    D = np.maximum(D, .0 - X[..., 1])
    P, F, _, _ = marching_cubes(D, 0); at = np.clip(np.round(P).astype(int), 0, n - 1); P = P * h + lo; F = F[:, ::-1] if ((np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) * P[F].mean(1)).sum() < 0) else F
    of = islands(P, F); F = F[of[F[:, 0]] == np.bincount(of).argmax()]; used, F = np.unique(F, return_inverse=True); P, at, F = P[used], at[used], F.reshape(-1, 3)
    N = normals(P, F); tag = part[tuple(at.T)]; soft = gaussian_filter(D, 3.5)[tuple(at.T)] - D[tuple(at.T)]; soft = np.clip(soft / .03, -1, 1); grain = f(1.1, .5)[tuple(at.T)]; blot = f(7, .5)[tuple(at.T)]
    # Dull granite grey, darker in the folds, browner at hands and feet. A hide about his middle.
    C = np.array([.215, .222, .2]) * (1 + .14 * blot + .12 * grain)[:, None]; C = C * (1 + np.array([.12, .02, -.12]) * np.clip(blot, -1, 1)[:, None])
    end = np.clip((np.abs(P[:, 0]) - 1.1) * 2, 0, 1) * (P[:, 2] > .3) + (tag == 2); C = C * (1 - end[:, None] * [.1, .22, .34])
    hide = (tag == 4) | ((P[:, 2] > .62 + .07 * np.sin(P[:, 0] * 9)) & (P[:, 2] < 1.28 + .06 * np.sin(P[:, 0] * 23)) & (tag != 2)); hide &= np.abs(P[:, 0]) < 1.05
    hide &= P[:, 2] < 1.28 + .06 * np.sin(P[:, 0] * 23); C[hide] = np.array([.12, .075, .042]) * (1 + .3 * grain + .2 * blot)[hide, None]
    C[tag == 6] = [.17, .105, .125]; C[tag == 7] = [.07, .025, .022]; C[tag == 8] = [.42, .36, .22]; C[tag == 5] *= .8
    C *= (np.clip(1 + .75 * soft, .3, 1.25) * (.55 + .45 * np.clip(P[:, 1] / .5, 0, 1)))[:, None]
    # His club, where it rolled.
    club = lathe([(0, 0), (.07, .02), (.075, .5), (.1, 1.0), (.17, 1.5), (.21, 1.9), (.19, 2.1), (.08, 2.2), (0, 2.21)], 14); cp = club[0].copy(); cp += np.sin(cp * 17 + 2) * .014; spikes = []
    rot = lambda p: np.stack([p[:, 0] * np.cos(.5) + p[:, 1] * np.sin(.5) - 0, p[:, 2], -p[:, 0] * np.sin(.5) + p[:, 1] * np.cos(.5)], -1) + [1.75, .2, -.9]
    out = []
    for i, (p, f_, used) in enumerate(lighter(P, F, 15000, 5000)):
        q = np.vstack([p, rot(cp)]); g = np.vstack([f_, club[1] + len(p)]); nn = np.vstack([N[used], normals(rot(cp), club[1])]); wood = np.array([.12, .08, .05]) * (1 + .35 * np.sin(cp[:, :1] * 60 + cp[:, 1:2] * 7)); out.append((f"L{i}", q, nn, g, {"COLOR_0": np.vstack([C[used], wood]).clip(0, 1), "TEXCOORD_0": np.zeros((len(q), 2))}))
    write(out)
