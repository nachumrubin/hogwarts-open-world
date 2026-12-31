"""Pack the small things of a house that go about by themselves into one box: many shapes, one picture.

  python3 -I tools/toolbox.py FOLDER public/castle/burrow-tools.glb

FOLDER holds the Meshy models. Every shape is a mesh of its own name, drawn about the point it is held by, in
metres; src/Works.js puts together those that a room wants and draws them all at once.
"""
import io, json, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); folder, target = sys.argv[1:3]

def load(k):
    raw = open(f"{folder}/{k}.glb", "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); blob = raw[28 + n:]
    def read(i, c):
        a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; t = np.dtype({5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]])
        return np.ndarray((a["count"], c), t, blob, v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or c * t.itemsize, t.itemsize)).copy()
    p = doc["meshes"][0]["primitives"][0]; at = p["attributes"]; 
    if "materials" not in doc:     # nothing but its shape
        P, F = read(at["POSITION"], 3).astype(float), read(p["indices"], 1).astype(int).reshape(-1, 3); _, same = np.unique(P.round(5), axis=0, return_inverse=True); same = same.ravel(); n = np.zeros_like(P); c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        for k in range(3): np.add.at(n, same[F[:, k]], c)
        return P, unit(n[same]), None, F, None
    t = doc["textures"][doc["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]; s = t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))
    v = doc["bufferViews"][doc["images"][s]["bufferView"]]; o = v.get("byteOffset", 0)
    return read(at["POSITION"], 3).astype(float), read(at["NORMAL"], 3).astype(float), read(at["TEXCOORD_0"], 2).astype(float), read(p["indices"], 1).astype(int).reshape(-1, 3), Image.open(io.BytesIO(blob[o:o + v["byteLength"]])).convert("RGB")
def lighter(P, N, UV, F, want):
    with tempfile.TemporaryDirectory() as d:
        P.astype("<f4").tofile(d + "/p"); np.hstack([N, UV]).astype("<f4").tofile(d + "/a"); F.astype("<u4").tofile(d + "/i")
        subprocess.run(["node", here + "/lods.mjs", d, str(want)], check=True); return np.fromfile(d + "/o0", "<u4").reshape(-1, 3).astype(int)
unit = lambda a: a / np.maximum(1e-9, np.linalg.norm(a, axis=1, keepdims=True))
def turned(P, N, m): m = np.array(m, float); return P @ m.T, N @ m.T
def fitted(P, N, s, about):   # s: metres to a unit, across, up and through
    s = np.broadcast_to(np.array(s, float), 3); return (P - about) * s, unit(N / s)

def vivid(im, k):     # the same cloth before twenty years of washing
    a = np.asarray(im).astype(float); g = a.mean(-1, keepdims=True); return Image.fromarray((g + (a - g) * k).clip(0, 255).astype("u1"))
SHEET = Image.new("RGB", (2048, 1536), (90, 80, 70)); ART = {}
def cell(im, x, y, s, dark=14):
    from scipy.ndimage import distance_transform_edt     # the black between the patches would creep in from afar
    a = np.asarray(im); bare = a.max(-1) < dark
    if bare.mean() > .02: a = a[tuple(distance_transform_edt(bare, return_distances=False, return_indices=True))]; im = Image.fromarray(a)
    SHEET.paste(im.resize((s, s), Image.LANCZOS), (x, y))
    return lambda uv: (np.array([x, y]) + 1 + np.clip(uv, 0, 1) * (s - 2)) / np.array(SHEET.size)
SHAPES = {}
HOE = [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]
def cut(P, N, UV, F, z):     # every face that lies across the line is parted along it
    P, N, UV = list(P), list(N), list(UV); out = []
    for f in F.tolist():
        s = [P[i][2] - z for i in f]
        if min(s) >= 0 or max(s) <= 0: out.append(f); continue
        sides = ([], [])
        for a in range(3):
            i, j, p, q = f[a], f[(a + 1) % 3], s[a], s[(a + 1) % 3]
            if p >= 0: sides[0].append(i)
            if p <= 0: sides[1].append(i)
            if p * q < 0: k = p / (p - q); P.append(P[i] + (P[j] - P[i]) * k); N.append(N[i] + (N[j] - N[i]) * k); UV.append(UV[i] + (UV[j] - UV[i]) * k); sides[0].append(len(P) - 1); sides[1].append(len(P) - 1)
        for q in sides: out += [[q[0], q[k], q[k + 1]] for k in range(1, len(q) - 1)]
    return np.array(P), np.array(N), np.array(UV), np.array(out)
def shape(name, P, N, UV, F): keep, f = np.unique(F, return_inverse=True); SHAPES[name] = (P[keep], unit(N[keep]), UV[keep], f.reshape(-1, 3)); print(name, len(F), P[keep].min(0).round(3), P[keep].max(0).round(3))

def one(name, k, want, spot, frame, scale, about):
    P, N, UV, F, im = load(k); P, N = turned(P, N, frame); to = cell(im, *spot, 130 if name == "bowl" else 14); F = lighter(P, N, UV, F, want); P, N = fitted(P, N, scale, about(P)); UV = to(UV); shape(name, P, N, UV, F); return P, N, UV, F
SAME = np.eye(3); mid = lambda P: (P.min(0) + P.max(0)) / 2; foot = lambda P: np.array([mid(P)[0], P[:, 1].min(), mid(P)[2]])
one("pan", "copper-pan", 900, (0, 0, 512), SAME, .63, lambda P: np.array([-.185, P[:, 1].min(), 0]))
one("can", "watering-can", "1500p", (512, 0, 256), [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], .245, lambda P: np.array([-.15, -.19, 0]))
one("clothes", "folded-clothes", 1000, (1024, 0, 512), SAME, (.4, .3, .4), foot)
one("board", "chess-board", "3600q", (0, 512, 512), SAME, (.274, .3, .274), foot)
one("ironing", "ironing-board", "2400q", (1536, 512, 256), SAME, (.73, .73, .52), foot)
one("spade", "spade", 700, (1792, 512, 256), SAME, .58, foot)
one("bowl", "mixing-bowl", "2400q", (1536, 768, 256), SAME, (.43, .42, .43), foot)
one("horse", "chess-knight", "700q", (1792, 768, 256), SAME, .054, foot)
P, *_ = load("wooden-spoon"); d = np.linalg.svd(P - P.mean(0), full_matrices=False)[2]; a = d[0]; along = P @ a; wide = lambda q: np.ptp(P[q] @ d[1])
if wide(along > np.quantile(along, .9)) > wide(along < np.quantile(along, .1)): a = -a
one("spoon", "wooden-spoon", "1000q", (1792, 0, 256), [np.cross(a, d[2]), a, d[2]], .155, lambda P: np.array([0, P[:, 1].min() + .35, 0]))
one("pin", "rolling-pin", "900q", (1536, 256, 256), [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], (.3, .3, .3), mid)
one("knife", "kitchen-knife", "1200q", (1792, 256, 256), [[0, 1, 0], [0, 0, 1], [1, 0, 0]], (.2, .3, -.21), lambda P: np.array([0, P[:, 2 - 1].min(), .1]))
P, N, UV, F = SHAPES["knife"]; SHAPES["knife"] = (P, N, UV, F[:, ::-1])
# The owl comes apart at the shoulders.
P, N, UV, F, im = load("tiny-owl"); to = cell(im, 512, 512, 256); F = lighter(P, N, UV, F, "2400p"); x = P[F][..., 0].mean(1); hub = np.array([.26, .1, -.12]); s = .15; wing = np.abs(x) > .27; low = P[F][..., 1].mean(1) < -.3; wing &= ~low
shape("owl", (P - [0, -.1, 0]) * s, N, to(UV), F[~wing])
for e, w in ((-1, "wing-l"), (1, "wing-r")): shape(w, (P - hub * [e, 1, 1]) * s, N, to(UV), F[wing & (np.sign(x) == e)])
# The quilt, in seven breadths, and the pillow, lifted off the bed that furnish.py makes.
P, N, UV, F, im = load("cottage-bed"); to = cell(vivid(im, 2.4), 1024, 512, 512); size = np.array([1.36, 1.1, 2.1]) / np.ptp(P, 0); P, N = fitted(P, N, size, foot(P)); mean = P[F].mean(1); up = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); up = up[:, 1] / np.maximum(1e-9, np.linalg.norm(up, axis=1))
top = np.median(mean[(np.abs(mean[:, 0]) < .4) & (mean[:, 2] > 0) & (up > .8), 1]); print("mattress", top); A, B = -.24, 1.06
for j in range(8): P, N, UV, F = cut(P, N, UV, F, A + (B - A) * j / 7)
mean = P[F].mean(1)
for j in range(7):
    lo, hi = A + (B - A) * j / 7, A + (B - A) * (j + 1) / 7; mine = (mean[:, 2] >= lo) & (mean[:, 2] < hi) & (mean[:, 1] > .1); shape(f"quilt{j}", (P - [0, top, (lo + hi) / 2]) * [1.015, 1, 1] + [0, .012, 0], N, to(UV), F[mine])
shape("pillow", P - [0, top, -.66], N, to(UV), F[(mean[:, 2] > -.92) & (mean[:, 2] < -.42) & (mean[:, 1] > top - .06) & (np.abs(mean[:, 0]) < .56)])
# A pair of boots, each by itself; the hoe, its head at the foot; a book in two halves, that it may flap; the chicken; the mirror's frame.
P, N, UV, F, im = load("old-boots"); to = cell(im, 0, 1024, 512); F = lighter(P, N, UV, F, "2600q"); x = P[F][..., 0].mean(1)
for e, w in ((-1, "boot-l"), (1, "boot-r")): f = F[np.sign(x) == e]; q = P[f].reshape(-1, 3); shape(w, (P - [mid(q)[0], q[:, 1].min(), mid(q)[2]]) * .19, N, to(UV), f)
one("hoe", "hoe", "900q", (1536, 1024, 256), HOE, .74, lambda P: np.array([0, P[:, 1].min(), .08]))
P, N, UV, F, im = load("open-book"); to = cell(im, 1792, 1024, 256); P = (P - [0, P[:, 1].min(), mid(P)[2]]) * .24; x = P[F][..., 0].mean(1)
for e, w in ((-1, "page-l"), (1, "page-r")): shape(w, P, N, to(UV), F[np.sign(x) == e])
one("chicken", "rubber-chicken", "1300q", (1536, 1280, 256), SAME, .17, foot)
P, N, UV, F, im = load("wall-mirror"); to = cell(im, 512, 1024, 512); F = lighter(P, N, UV, F, "2600q"); s = 1 / np.ptp(P[:, 1]); shape("mirror", (P - [mid(P)[0], mid(P)[1], P[:, 2].min()]) * s, N, to(UV), F)
# Things the shops have as well. The besom stands on its twigs.
folder = here + "/../public/castle"; turnabout = [[-1, 0, 0], [0, 1, 0], [0, 0, -1]]
one("teapot", "teapot", "1100q", (768, 0, 256), turnabout, 1.05, foot)
one("teacup", "teacup", "560q", (512, 256, 256), SAME, 1, foot)
one("pancakes", "pancakes", "1500q", (768, 256, 256), SAME, 1, foot)
P, N, UV, F, im = load("broom"); z = P[:, 2]; low = np.ptp(P[z < -.6][:, 0]) > np.ptp(P[z > .6][:, 0]); one("besom", "broom", "1500p", (768, 512, 256), [[1, 0, 0], [0, 0, 1], [0, -1, 0]] if low else [[1, 0, 0], [0, 0, -1], [0, 1, 0]], .8, foot)
folder = sys.argv[1]
one("scrub", "scrub-brush", "1500p", (512, 768, 256), SAME, .11, lambda P: np.array([0, P[:, 1].min(), 0]))
one("hairbrush", "hairbrush", "1500p", (768, 768, 256), [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], .165, lambda P: np.array([0, -.15, 0]))
# Five jumpers with a letter on each, knitted from a patch of those that are folded.
from PIL import ImageDraw, ImageFont
P, N, _, F, _ = load("knitted-jumper"); F = lighter(P, N, np.zeros((len(P), 2)), F, "900s"); P, N = fitted(P, N, .78 / np.ptp(P[:, 0]), np.array([mid(P)[0], P[:, 1].max(), mid(P)[2]]))
knit = np.asarray(load("folded-clothes")[4].resize((512, 512), Image.LANCZOS)).astype(float)[182:326, 140:262].mean(-1); knit = np.kron(np.ones((3, 3)), (knit / knit.mean()).T ** 3)[:256, :256]
for i, (letter, wool, ink) in enumerate((("R", (122, 32, 48), (224, 176, 64)), ("G", (42, 74, 138), (224, 176, 64)), ("F", (42, 74, 138), (224, 176, 64)), ("P", (42, 90, 58), (232, 220, 192)), ("H", (58, 122, 74), (224, 192, 80)))):
    m = Image.new("L", (256, 256)); ImageDraw.Draw(m).text((128, 112), letter, fill=255, anchor="mm", font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", 84)); k = np.asarray(m)[..., None] / 255
    to = cell(Image.fromarray(((np.array(wool) * (1 - k) + np.array(ink) * k) * knit[..., None]).clip(0, 255).astype("u1")), *[(1024, 1024), (1280, 1024), (1024, 1280), (1280, 1280), (1792, 1280)][i], 256)
    h = np.ptp(P[:, 1]); shape("jumper" + letter, P, N, to(np.c_[.5 + P[:, 0] / .82, .5 + (-P[:, 1] / h - .5) * .96]), F)
# The plate had holes in it, so a sound one is turned, and has the picture of the old one put on it.
P, N, UV, F, im = load("dinner-plate"); art = np.asarray(im).astype(float); rng = np.random.default_rng(1); t = P[F]; n_ = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); face = 1 if N[:, 2].mean() >= 0 else -1; best = None
for face in (1, -1):
    area = np.maximum(0, n_[:, 2] * face); k = rng.choice(len(F), 900000, p=area / area.sum()); w = rng.random((len(k), 2)); w = np.where(w.sum(1, keepdims=True) > 1, 1 - w, w); w = np.c_[1 - w.sum(1), w]; q = np.einsum("ij,ijk->ik", w, t[k]); u = np.einsum("ij,ijk->ik", w, UV[F][k]); c = art[(u[:, 1] % 1 * (art.shape[0] - 1)).astype(int), (u[:, 0] % 1 * (art.shape[1] - 1)).astype(int)]
    G = 256; px = ((q[:, 0] * face / .95 + 1) / 2 * (G - 1)).astype(int).clip(0, G - 1); py = ((1 - q[:, 1] / .95) / 2 * (G - 1)).astype(int).clip(0, G - 1); full = np.zeros((G, G, 3)); many = np.zeros((G, G)); np.add.at(full, (py, px), c); np.add.at(many, (py, px), 1); blue = np.clip(c[:, 2] - c[:, 0] - 12, 0, None).mean(); print("plate", face, "blue", blue.round(2), "seen", (many > 0).mean().round(2))
    if best is None or blue > best[0]: best = (blue, np.where(many[..., None] > 0, full / np.maximum(1, many)[..., None], np.nan))
full = best[1]; y, x = np.mgrid[:G, :G]; X, Y = (x - 127.5) / 127.5, (y - 127.5) / 127.5; R = np.hypot(X, Y)
for a in np.radians([90, 180, 270, 45, 135, 225, 315, 20, 70, 110, 160, 200, 250, 290, 340]):   # what is missing in one place is there in another
    u, v = X * np.cos(a) - Y * np.sin(a), X * np.sin(a) + Y * np.cos(a); other = best[1][(v * 127.5 + 127.5).round().astype(int).clip(0, 255), (u * 127.5 + 127.5).round().astype(int).clip(0, 255)]; full = np.where(np.isnan(full), other, full)
white = np.nanmedian(best[1][R < .45], 0); full = np.where((R < .56)[..., None] | np.isnan(full), white, full); to = cell(Image.fromarray(full.clip(0, 255).astype("u1")), 1536, 0, 256)
ring = [(0, .008, 0), (.085, .008, 0), (.1, .012, -.3), (.148, .026, -.25), (.15, .024, 1), (.09, 0, -.2), (0, 0, 0)]; n = 26; P, N, UV, F = [], [], [], []
for j, (r, h, lean) in enumerate(ring):
    for i in range(n): a = i * 2 * np.pi / n; P.append((r * np.sin(a), h, r * np.cos(a))); up = -1 if j > 4 else 1; N.append((lean * np.sin(a), up, lean * np.cos(a))); q = min(.97, r / .15) if j < 5 else .3; UV.append((.5 + .5 * q * np.sin(a), .5 + .5 * q * np.cos(a)))
for j in range(len(ring) - 1):
    for i in range(n):
        a, b, c, d = j * n + i, j * n + (i + 1) % n, (j + 1) * n + i, (j + 1) * n + (i + 1) % n
        if j: F.append((a, c, b))
        if j < len(ring) - 2: F.append((b, c, d))
shape("plate", np.array(P), np.array(N, float), to(np.array(UV)), np.array(F))

out, views, accessors, meshes = bytearray(), [], [], []
def view(b, t=None):
    while len(out) % 4: out.append(0)
    views.append({"buffer": 0, "byteOffset": len(out), "byteLength": len(b), **({"target": t} if t else {})}); out.extend(b); return len(views) - 1
def accessor(a, kind, t=34962): accessors.append({"bufferView": view(a.tobytes(), t), "componentType": {"<f4": 5126, "<u2": 5123}[a.dtype.str], "count": len(a), "type": kind, **({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if kind == "VEC3" else {})}); return len(accessors) - 1
for name, (P, N, UV, F) in SHAPES.items(): meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": accessor(P.astype("<f4"), "VEC3"), "NORMAL": accessor(N.astype("<f4"), "VEC3"), "TEXCOORD_0": accessor(UV.astype("<f4"), "VEC2")}, "indices": accessor(F.astype("<u2").ravel(), "SCALAR", 34963), "material": 0}]})
f = io.BytesIO(); SHEET.save(f, "JPEG", quality=88, optimize=True); g = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(meshes)))}], "nodes": [{"name": q["name"], "mesh": i} for i, q in enumerate(meshes)], "meshes": meshes, "accessors": accessors,
    "images": [{"bufferView": view(f.getvalue()), "mimeType": "image/jpeg"}], "samplers": [{}], "textures": [{"source": 0, "sampler": 0}], "materials": [{"doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": .7}}]}
while len(out) % 4: out.append(0)
g.update(bufferViews=views, buffers=[{"byteLength": len(out)}]); j = json.dumps(g, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
open(target, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(out), 0x004E4942) + out); print(len(out) // 1024, "KB")
