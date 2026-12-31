"""What stands in the chambers under the third floor: the giant chessmen, cut from the likenesses of people
already in the game, the mountain troll, and the winged keys.

  python3 -I tools/trials.py chess public/castle/chessmen.glb STONE-HORSE.glb     (needs numpy, and node for the simplifying)
  python3 -I tools/trials.py troll public/castle/troll.glb MOUNTAIN-TROLL.glb EYES     (Pillow as well; EYES: [[x, y, z], [x, y, z]])
  python3 -I tools/trials.py key public/castle/winged-key.glb WINGED-KEY.glb
  python3 -I tools/trials.py vials public/castle/vials.glb FOLDER-OF-POTIONS     (and `frame public/castle/erised-frame.glb ERISED-FRAME.glb`)
  python3 -I tools/trials.py harp public/castle/harp.glb GOLDEN-HARP.glb

Chessmen are meshes named pawn, rook and so on with a box-projected picture; the troll is L0 and L1, the key fine and plain, each with one picture.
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
def lighter(P, F, *wants, uv=None):
    with tempfile.TemporaryDirectory() as d:
        P.astype("<f4").tofile(d + "/p"); np.hstack([normals(P, F), np.zeros((len(P), 2)) if uv is None else uv]).astype("<f4").tofile(d + "/a"); F.astype("<u4").tofile(d + "/i")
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
def meshy(path):
    from PIL import Image; import io
    j, acc = load(path); q = j["meshes"][0]["primitives"][0]; m = j["materials"][q["material"]]["pbrMetallicRoughness"].get("baseColorTexture", {}).get("index")
    if m is None: P = acc(q["attributes"]["POSITION"]).astype(float); return P, acc(q["indices"]).astype(int).reshape(-1, 3), np.zeros((len(P), 2)), None
    t = j["textures"][m]; v = j["bufferViews"][j["images"][t["source"] if "source" in t else t["extensions"]["EXT_texture_webp"]["source"]]["bufferView"]]
    b = open(path, "rb").read(); o = 28 + struct.unpack("<I", b[12:16])[0] + v.get("byteOffset", 0)
    return acc(q["attributes"]["POSITION"]).astype(float), acc(q["indices"]).astype(int).reshape(-1, 3), acc(q["attributes"]["TEXCOORD_0"]).astype(float), Image.open(io.BytesIO(b[o:o + v["byteLength"]])).convert("RGB")
def smooth(P, F):  # normals that take no notice of seams in the picture
    _, back = np.unique(np.round(P / 1e-4).astype(np.int64), axis=0, return_inverse=True); back = back.ravel(); n = np.zeros((back.max() + 1, 3)); c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for k in range(3): np.add.at(n, back[F[:, k]], c)
    return (n / np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True)))[back]
def write(meshes, picture=None):
    out, views, accessors = bytearray(), [], []
    def accessor(a, kind, t):
        a = np.ascontiguousarray(a)
        while len(out) % 4: out.append(0)
        views.append({"buffer": 0, "byteOffset": len(out), "byteLength": a.nbytes, "target": t}); out.extend(a.tobytes())
        accessors.append({"bufferView": len(views) - 1, "componentType": {"<f4": 5126, "<u2": 5123, "<u4": 5125}[a.dtype.str], "count": len(a), "type": kind, **({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if kind == "VEC3" else {})}); return len(accessors) - 1
    made = [{"name": n, "primitives": [{"attributes": {"POSITION": accessor(P.astype("<f4"), "VEC3", 34962), "NORMAL": accessor(N.astype("<f4"), "VEC3", 34962), **{k: accessor(v.astype("<f4"), f"VEC{v.shape[1]}", 34962) for k, v in more.items()}}, "indices": accessor(F.ravel().astype("<u2" if len(P) < 65536 else "<u4"), "SCALAR", 34963)}]} for n, P, N, F, more in meshes]
    more = {}
    if picture is not None:
        import io; f = io.BytesIO(); picture.save(f, "JPEG", quality=86, optimize=True); a = f.getvalue()
        while len(out) % 4: out.append(0)
        views.append({"buffer": 0, "byteOffset": len(out), "byteLength": len(a)}); out.extend(a); more = {"images": [{"bufferView": len(views) - 1, "mimeType": "image/jpeg"}], "samplers": [{}], "textures": [{"source": 0, "sampler": 0}], "materials": [{"pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0}}]}
        for q in made: q["primitives"][0]["material"] = 0
    while len(out) % 4: out.append(0)
    j = json.dumps({**more, "asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(made)))}], "nodes": [{"name": m["name"], "mesh": i} for i, m in enumerate(made)], "meshes": made, "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(out)}]}, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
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
    # The owner's carved horse, on its own plinth with ours under it.
    P, F, _, _ = meshy(sys.argv[3]); P, F = weld(P, F); of = islands(P, F); F = F[of[F[:, 0]] == np.bincount(of).argmax()]; used, F = np.unique(F, return_inverse=True); P, F = P[used], F.reshape(-1, 3)
    # It looks over its shoulder. The board is straight ahead.
    c_, s_ = np.cos(-.62), np.sin(-.62); P = np.stack([P[:, 0] * c_ + P[:, 2] * s_, P[:, 1], -P[:, 0] * s_ + P[:, 2] * c_], -1)
    P = P - [0, P[:, 1].min(), 0]; k = 2.62 / P[:, 1].max(); r_ = np.hypot(P[:, 0], P[:, 2]); low = P[:, 1] < .3; edge = np.percentile(r_[P[:, 1] < .12], 60); P[:, [0, 2]] *= np.where(low & (r_ > edge), edge / np.maximum(r_, 1e-6), 1)[:, None]; P, F, _ = lighter(P, F, 6000)[0]; men["knight"] = (P * k, F)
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
    # The owner's troll stands and roars. Here he is laid on his back, washed, and put to sleep.
    P, F, UV, im = meshy(sys.argv[3]); ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); x0, y0, z0 = P.T.copy()
    def turn(axis, at, angle):  # each corner by its own angle about a line through `at`
        global P; q = P - at; c, s_ = np.cos(angle), np.sin(angle); a, b = {0: (1, 2), 1: (2, 0), 2: (0, 1)}[axis]; r = q.copy(); r[:, a] = q[:, a] * c - q[:, b] * s_; r[:, b] = q[:, a] * s_ + q[:, b] * c; P = r + at
    a = np.asarray(im).astype(float); tint = a[tuple((UV[F].mean(1)[:, ::-1] % 1 * [im.size[1], im.size[0]]).astype(int).T)]; m_ = P[F].mean(1); F = F[~((m_[:, 1] < .285) & (m_[:, 1] > .02) & (m_[:, 2] > .30) & (np.abs(m_[:, 0] - .14) < .22) & (tint[:, 0] > 1.25 * tint[:, 1]))]  # what drips from his mouth
    # The lids: whatever of the picture lies on the eyes is painted over with brow.
    eyes = [np.array(v) for v in json.loads(sys.argv[4])]; mid = P[F].mean(1); from PIL import Image, ImageDraw, ImageFilter; mask = Image.new("L", im.size); d = ImageDraw.Draw(mask)
    for f in F[np.min([np.linalg.norm(mid - e, axis=1) for e in eyes], 0) < .034]: d.polygon([tuple(UV[k] % 1 * im.size) for k in f], fill=255, outline=255)
    lid = np.asarray(mask.filter(ImageFilter.GaussianBlur(3))).astype(float)[..., None] / 255
    leg = 1 - ease(-.35, -.15, y0); low = 1 - ease(-.02, .12, y0); arm = np.where(y0 > -.62, ease(.36, .5, np.abs(x0)) * (1 - low) + ease(.485, .52, np.abs(x0)) * low, 0); s_ = np.sign(x0); head = ease(.02, .2, z0) * ease(.3, .42, y0) * (1 - ease(.27, .36, np.abs(x0 - .12)))
    turn(0, np.array([.15, .50, .24]), -.52 * (1 - ease(.41, .50, y0)) * ease(.25, .36, z0) * (y0 > .2) * (np.abs(x0 - .15) < .3))   # the jaw, most of the way shut
    turn(0, np.array([.12, .42, .05]), -.30 * head)                       # chin up
    for e in (-1, 1): w = arm * (x0 * e > 0); turn(0, np.array([e * .42, .48, -.02]), .62 * w); turn(2, np.array([e * .42, .48, 0]), e * .42 * w)
    turn(0, np.array([0, -.2, -.12]), -.42 * ease(-.35, .45, y0))         # the back straightened out
    turn(0, np.array([0, -.3, 0]), .34 * leg)
    P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], -1); k = 3.75 / np.ptp(P[:, 2]); P *= k; P[:, [0, 2]] -= (P[:, [0, 2]].min(0) + P[:, [0, 2]].max(0)) / 2; low = np.percentile(P[:, 1], 3); P[:, 1] -= low; P[:, 1] = np.where(P[:, 1] < .12, .12 * np.exp((P[:, 1] - .12) / .12), P[:, 1])
    # Granite, not flesh; and the blood is off him.
    g = a @ [.3, .59, .11]; red = np.clip((a[..., 0] - 1.2 * a[..., 1] - 6) / 9, 0, 1)[..., None]; skin = g[..., None] * np.array([.60, .625, .57]); hide = g[..., None] * np.array([.78, .66, .50]); brown = np.clip((a[..., 0] - a[..., 2] - 22) / 26, 0, 1)[..., None] * (g[..., None] < 135)
    out = skin * (1 - brown) + hide * brown; out = out * (1 - red) + (np.minimum(g * 1.9 + 44, 165)[..., None] * [.62, .60, .54]) * red; out = out * (1 - lid) + np.array([62, 60, 54]) * lid
    im = Image.fromarray(out.clip(0, 255).astype("u1")).resize((1024, 1024), Image.LANCZOS); N = smooth(P, F); made = []
    for i, (p, f_, used) in enumerate(lighter(P, F, 16000, "5000p", uv=UV)): made.append((f"L{i}", p, N[used], f_, {"TEXCOORD_0": UV[used]}))
    write(made, im)
if what == "key":
    # One winged key, fine and plain: it flies along +x with its ring behind and its wings out to either side.
    P, F, UV, im = meshy(sys.argv[3]); P = np.stack([-P[:, 1], P[:, 2], P[:, 0]], -1); P *= .82 / np.ptp(P[:, 0]); N = smooth(P, F); g = np.asarray(im.convert("L")).astype(float); g = np.clip((g / np.percentile(g, 82)) ** .8, .25, 1.6) * 150; from PIL import Image
    write([(n, p, N[used], f_, {"TEXCOORD_0": UV[used]}) for n, (p, f_, used) in zip(("fine", "plain"), lighter(P, F, 2600, "420s", uv=UV))], Image.fromarray(g.clip(0, 255).astype("u1")).convert("RGB").resize((256, 256), Image.LANCZOS))
if what == "harp":
    # A harp of blue glass and foam, gilded all over: only the light and dark of its picture are kept. The game strings it.
    P, F, UV, im = meshy(sys.argv[3]); m_ = P[F].mean(1); a = np.asarray(im).astype(float); t = a[tuple((UV[F].mean(1)[:, ::-1] % 1 * [im.size[1], im.size[0]]).astype(int).T)]; F = F[~((t[:, 2] > t[:, 0] + 30) & (np.abs(m_[:, 2]) < .035) & (m_[:, 0] < .27) & (m_[:, 0] > -.36) & (np.abs(m_[:, 1]) < .46))]; P = P - [0, P[:, 1].min(), 0]; P *= 1.86 / P[:, 1].max(); N = smooth(P, F); from PIL import Image
    a = np.asarray(im).astype(float); g = a @ [.3, .59, .11]; blue = np.clip((a[..., 2] - a[..., 0]) / 60, 0, 1); g = g * (1 - .25 * blue); g = np.clip((g / np.percentile(g, 70)) ** .75, .2, 1.45)[..., None]
    out = np.array([158, 112, 44]) * g * (1 - .12 * blue[..., None])
    write([(n, p, N[used], f_, {"TEXCOORD_0": UV[used]}) for n, (p, f_, used) in zip(("L0", "L1"), lighter(P, F, 9000, 3000, uv=UV))], Image.fromarray(out.clip(0, 255).astype("u1")).resize((512, 512), Image.LANCZOS))
if what == "vials":
    # Seven bottles with one picture between them, a square each. Three came badly painted, and are painted here as
    # old glass, by height: cork, clear neck, and what is in them.
    from PIL import Image, ImageFilter; import glob; rng = np.random.default_rng(3); sheet = Image.new("RGB", (1024, 512)); made = []
    PAINT = {1: ((.80, .845), (112, 62, 14), (116, 98, 62)), 3: ((.80, .86), (112, 14, 12), (128, 96, 88)), 5: ((.80, .805), (92, 12, 34), (120, 84, 86))}; TALL = {1: .43, 2: .36, 3: .15, 4: .32, 5: .40, 6: .60, 7: .46}
    for i in range(1, 8):
        P, F, UV, im = meshy(glob.glob(f"{sys.argv[3]}/potion-{i}-*.glb")[0]); P = P * TALL[i] / P[:, 1].max(); N = smooth(P, F); h = P[:, 1] / P[:, 1].max(); cell = np.array([(i - 1) % 4, (i - 1) // 4])
        if i in PAINT:
            (wet, stop), full, clear = PAINT[i]; y = 1 - (np.arange(256) + .5) / 256; row = np.where(y[:, None] > stop, [134, 98, 62], np.where(y[:, None] > wet - .16, clear, np.array(full) * (.55 + .6 * y[:, None])))
            a = np.repeat(row[:, None], 256, 1) * (1 + .10 * np.asarray(Image.fromarray(rng.integers(0, 255, (24, 24), "u1")).resize((256, 256), Image.BICUBIC))[..., None] / 255 - .05); im = Image.fromarray(a.clip(0, 255).astype("u1")).filter(ImageFilter.GaussianBlur(1.2))
            UV = np.stack([np.abs(np.arctan2(P[:, 0], P[:, 2])) / np.pi, 1 - h], -1)
        else: UV = UV % 1.00001; im = im.resize((256, 256), Image.LANCZOS)
        if i == 2: im = Image.fromarray((np.asarray(im) * [.62, .55, .62]).astype("u1"))
        sheet.paste(im, tuple(int(c) * 256 for c in cell)); UV = (cell + .012 + UV * .976) / [4, 2]
        if i == 4:  # it comes to a point, so it has a stand; the cork of the third bottle does for wood
            p, f = lathe([[.0, .0], [.085, .0], [.09, .012], [.06, .03], [.052, .07], [.072, .115], [.064, .118], [.0, .06]], 16); P[:, 1] += .035; n = normals(p, f); c = np.tile((np.array([2, 0]) + [.4, .06]) / [4, 2], (len(p), 1)); F = np.r_[F, f + len(P)]; P, N, UV = np.r_[P, p], np.r_[N, n], np.r_[UV, c]
        made.append((f"V{i - 1}", P, N, F, {"TEXCOORD_0": UV}))
    write(made, sheet)
if what == "frame":
    # The frame of the Mirror of Erised, a quarter as large again as it came, and gilded afresh.
    P, F, UV, im = meshy(sys.argv[3]); P = P * 1.25; N = smooth(P, F); from PIL import Image
    g = np.asarray(im.convert("L").resize((1024, 1024), Image.LANCZOS)).astype(float); g = np.clip((g / np.percentile(g, 75)) ** .7, .12, 1.5)[..., None]; out = np.array([168, 118, 44]) * g + np.array([46, 44, 34]) * np.clip(g - 1, 0, 1)
    write([("L0", p, N[used], f_, {"TEXCOORD_0": UV[used]}) for p, f_, used in lighter(P, F, 15000, uv=UV)], Image.fromarray(out.clip(0, 255).astype("u1")))
