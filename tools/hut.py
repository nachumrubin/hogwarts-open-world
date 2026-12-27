"""Close up the owner's hut: keep its furnished inside, and build a real outside round it.

  python3 -I tools/hut.py HUT.glb public/village/keeper_hut.glb

The model ("Hagrid's hut" by Katydid, Sketchfab) is a stage set: one layer of wall, with
shelves, frames and a bucket poking through it. This drops the unpainted backs of the walls,
lights the room by its fire, and adds thick stone walls, glazed windows, one shut door, one
open door, a full roof and a chimney. Needs numpy, scipy and Pillow.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SCALE = 3.0
b = open(sys.argv[1], "rb").read(); n = struct.unpack("<I", b[12:16])[0]; g = json.loads(b[20:20 + n]); B = b[28 + n:]
def read(i):
    a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]; t = {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}[a["componentType"]]
    st = v.get("byteStride") or c * np.dtype(t).itemsize; return np.array(np.ndarray((a["count"], c), t, B, v.get("byteOffset", 0) + a.get("byteOffset", 0), (st, np.dtype(t).itemsize)))
parts = []
def walk(i, M):
    d = g["nodes"][i]; M = M @ (np.array(d["matrix"]).reshape(4, 4).T if "matrix" in d else np.eye(4))
    for p in g["meshes"][d["mesh"]]["primitives"] if "mesh" in d else []:
        m = g["materials"][p["material"]]; tex = m["pbrMetallicRoughness"].get("baseColorTexture")
        if "TEXCOORD_0" not in p["attributes"] or m["name"].startswith("edge"): continue
        parts.append(dict(P=read(p["attributes"]["POSITION"]).astype(float) @ M[:3, :3].T + M[:3, 3], N=read(p["attributes"]["NORMAL"]) @ M[:3, :3].T, UV=read(p["attributes"]["TEXCOORD_0"]).astype(float), F=read(p["indices"]).reshape(-1, 3).astype(int), image=g["textures"][tex["index"]]["source"] if tex else None, colour=m["pbrMetallicRoughness"].get("baseColorFactor", [1, 1, 1, 1])))
    for c in d.get("children", []): walk(c, M)
for r in g["scenes"][0]["nodes"]: walk(r, np.eye(4))
A = np.concatenate([o["P"] for o in parts]); mid = (A.min(0) + A.max(0)) / 2; mid[1] = A[:, 1].min()
for o in parts: o["P"] -= mid
def picture(i): v = g["bufferViews"][g["images"][i]["bufferView"]]; return Image.open(io.BytesIO(B[v.get("byteOffset", 0):][:v["byteLength"]]))
blank = {i for i in range(len(g["images"])) if max(picture(i).size) < 64}  # the backs of the walls were never painted

# ---- inside: lit by the fire, a lantern, and what comes in at the door
at = lambda a, off, along=0.0, y=0.0: np.array([np.sin(np.radians(a)) * off + np.cos(np.radians(a)) * along, y, np.cos(np.radians(a)) * off - np.sin(np.radians(a)) * along])
HEARTH, DOOR, BACK, PANES = 115.5, -19.5, 70.5, (25.5, -109.5)
LIGHTS = [(at(HEARTH, .8, 0, .32), (1.9, .92, .34), .62), (np.array([0, 1.25, 0]), (.95, .66, .36), .75), (at(DOOR, .95, 0, .75), (.5, .56, .62), .5), (at(PANES[0], .95, 0, .7), (.3, .3, .28), .5), (at(PANES[1], .95, 0, .7), (.3, .3, .28), .5)]
def lit(P, N):
    c = np.full((len(P), 3), 1.0) * [.2, .165, .14]
    for q, colour, reach in LIGHTS: d = q - P; l = np.linalg.norm(d, axis=1); k = (.35 + .65 * np.abs((d * N).sum(1) / np.maximum(l, 1e-6))) / (1 + (l / reach) ** 2); c += k[:, None] * colour
    return c * (1 - .45 * np.clip((P[:, 1] - 1.35) / .9, 0, 1))[:, None]
def fine(o, limit):
    P, N, UV, F = o["P"], o["N"], o["UV"], o["F"]
    for _ in range(5):
        e = np.stack([F, np.roll(F, -1, 1)], -1); long = np.linalg.norm(P[e[..., 0]] - P[e[..., 1]], axis=-1); worst = long.argmax(1); cut = long.max(1) > limit
        if not cut.any(): break
        f = F[cut]; k = worst[cut]; r = np.arange(len(f)); a, b_, c = f[r, k], f[r, (k + 1) % 3], f[r, (k + 2) % 3]; m = len(P) + r; P = np.r_[P, (P[a] + P[b_]) / 2]; N = np.r_[N, (N[a] + N[b_]) / 2]; UV = np.r_[UV, (UV[a] + UV[b_]) / 2]; F = np.r_[F[~cut], np.c_[a, m, c], np.c_[m, b_, c]]
    return P, N, UV, F
groups = {}
def join(key, P, N, UV, C, F): q = groups.setdefault(key, dict(P=[], N=[], UV=[], C=[], F=[], n=0)); q["P"].append(P); q["N"].append(N); q["UV"].append(UV); q["C"].append(C); q["F"].append(F + q["n"]); q["n"] += len(P)
for o in parts:
    if o["image"] in blank or o["image"] is None: continue
    P, N, UV, F = fine(o, .28); T_ = P[F]
    def beside(a, lo): off = T_[..., 0] * np.sin(np.radians(a)) + T_[..., 2] * np.cos(np.radians(a)); al = T_[..., 0] * np.cos(np.radians(a)) - T_[..., 2] * np.sin(np.radians(a)); return (off.min(1) > lo) & (np.abs(al).max(1) < .285) & (T_[..., 1].max(1) < 1.09)
    F = F[~(beside(DOOR, 1.16) & (o["image"] in (0,)))]  # the way in stands open
    if o["image"] == 17: # a density to match for the new masonry
        t = UV[F]; area = lambda q: .5 * np.linalg.norm(np.cross(np.c_[q[:, 1] - q[:, 0], np.zeros(len(q))] if q.shape[2] == 2 else q[:, 1] - q[:, 0], np.c_[q[:, 2] - q[:, 0], np.zeros(len(q))] if q.shape[2] == 2 else q[:, 2] - q[:, 0]), axis=1); DENSE = np.sqrt(np.median(area(t) / np.maximum(1e-9, area(P[F]))))
    N = N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True)); used, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); join(f"in{o['image']}", P[used], N[used], UV[used], np.minimum(1.6, lit(P, N))[used] / 1.6, F)

# ---- outside
rng = np.random.default_rng(5)
def quad(key, a, b_, c, d, uv, shade=1.0, split=1):
    """Corners go round anticlockwise as seen from outside. shade: one value, or four."""
    q = np.array([a, b_, c, d], float); uv = np.array(uv, float); s = np.array(np.broadcast_to(np.asarray(shade, float), (4,))); k = split; u, v = np.meshgrid(np.linspace(0, 1, k + 1), np.linspace(0, 1, k + 1)); u, v = u.ravel()[:, None], v.ravel()[:, None]
    mix_ = lambda w: (1 - v) * ((1 - u) * w[0] + u * w[1]) + v * ((1 - u) * w[3] + u * w[2]); P = mix_(q); nn = np.cross(q[1] - q[0], q[3] - q[0]) + np.cross(q[3] - q[2], q[1] - q[2]); nn /= max(1e-9, np.linalg.norm(nn)); i = (np.arange(k)[:, None] * (k + 1) + np.arange(k)).ravel()
    join(key, P, np.repeat(nn[None], len(P), 0), mix_(uv), np.repeat(mix_(s[:, None]), 3, 1), np.r_[np.c_[i, i + 1, i + k + 2], np.c_[i, i + k + 2, i + k + 1]])
def beam(key, a, b_, w, h, up=(0, 1, 0), tone=1.0, grain=1.0):
    """A squared timber from a to b, w wide and h deep."""
    a, b_ = np.array(a, float), np.array(b_, float); L = b_ - a; l = np.linalg.norm(L); d = L / l; s = np.cross(d, up); s /= np.linalg.norm(s); t = np.cross(s, d); s, t = s * w / 2, t * h / 2; u0 = rng.random(); k = grain
    for p, q, r_ in ((s, t, w), (-s, -t, w), (t, -s, h), (-t, s, h)): quad(key, a + p - q, b_ + p - q, b_ + p + q, a + p + q, [(u0, 0), (u0, l * k), (u0 + r_ * k, l * k), (u0 + r_ * k, 0)], tone)
    for e, f in ((a, -1), (b_, 1)): quad(key, *([e - s - t, e - s + t, e + s + t, e + s - t] if f < 0 else [e - s - t, e + s - t, e + s + t, e - s + t]), [(u0, 0), (u0 + w, 0), (u0 + w, h), (u0, h)], tone * .7)
T225 = np.tan(np.radians(22.5)); INNER, FOOT, TOP, WALL = 1.31, 1.475, 1.43, 1.30; reach = lambda y: FOOT + (TOP - FOOT) * y / WALL
shadow = lambda y: float(np.interp(y, [0, .12, .5, 1.0, 1.3], [.5, .8, 1.0, .9, .45]))
holes = {DOOR: (-.265, .265, 0, 1.085), BACK: (-.265, .265, 0, 1.085), PANES[0]: (-.32, .30, .3, .975), PANES[1]: (-.32, .29, .3, .975)}
for i in range(8):
    a = 25.5 + 45 * i; a = a - 360 if a > 180 else a; hole = next((v for k, v in holes.items() if abs((k - a + 180) % 360 - 180) < 1), None)
    span = i * 2 * TOP * T225; pt = lambda al, y, off=None: at(a, reach(y) if off is None else off, al, y); uv = lambda al, y: ((al + span) * DENSE, y * DENSE)
    def wall(l0, l1, y0, y1):  # l may be None for the corner, which leans with the wall
        e = lambda l, y: (np.sign(l) * reach(y) * T225 if abs(l) == 9 else l); c = [(e(l0, y0), y0), (e(l1, y0), y0), (e(l1, y1), y1), (e(l0, y1), y1)]; quad("stone", *(pt(*q) for q in c), [uv(*q) for q in c], [shadow(q[1]) for q in c], 3)
    ys = [0, .35, .75, WALL]
    if not hole:
        for y0, y1 in zip(ys, ys[1:]): wall(-9, 9, y0, y1)
        continue
    l0, l1, h0, h1 = hole; rows = sorted({*ys, h0, h1})
    for y0, y1 in zip(rows, rows[1:]):
        if y0 >= h0 and y1 <= h1: wall(-9, l0, y0, y1); wall(l1, 9, y0, y1)
        else: wall(-9, 9, y0, y1)
    deep = 1.1
    for al, s in ((l0, 1), (l1, -1)): c = [(deep, h0), (reach(h0), h0), (reach(h1), h1), (deep, h1)]; c = c if s < 0 else c[::-1]; quad("stone", *(at(a, o_, al, y) for o_, y in c), [((o_ + al) * DENSE, y * DENSE) for o_, y in c], .62)
    quad("stone", at(a, deep, l0, h1), at(a, reach(h1), l0, h1), at(a, reach(h1), l1, h1), at(a, deep, l1, h1), [(0, 0), (.3, 0), (.3, 1), (0, 1)], .4)
    if h0: quad("stone", at(a, reach(h0), l0, h0), at(a, reach(h0), l1, h0), at(a, deep, l1, h0), at(a, deep, l0, h0), [(0, 0), (1, 0), (1, .3), (0, .3)], .85)
    else: quad("stone", at(a, reach(0) + .16, l0 - .06, .02), at(a, reach(0) + .16, l1 + .06, .02), at(a, 1.0, l1 + .06, .022), at(a, 1.0, l0 - .06, .022), [(0, 0), (1, 0), (1, .6), (0, .6)], .85, 2)
    # Heavy timber round every opening.
    r = lambda y: reach(y) + .012; beam("wood", at(a, r(h1), l0 - .1, h1 + .035), at(a, r(h1), l1 + .1, h1 + .035), .1, .095, tone=.8)
    for al in (l0 - .02, l1 + .02): beam("wood", at(a, r(h0), al, h0), at(a, r(h1), al, h1), .05, .07, up=at(a, 1), tone=.78)
    if h0:
        beam("wood", at(a, r(h0) + .02, l0 - .08, h0 - .02), at(a, r(h0) + .02, l1 + .08, h0 - .02), .12, .045, tone=.85)
        o_ = 1.37; quad("glass", at(a, o_, l0, h0), at(a, o_, l1, h0), at(a, o_, l1, h1), at(a, o_, l0, h1), [(0, 1), (1, 1), (1, 0), (0, 0)]); m = (l0 + l1) / 2
        beam("wood", at(a, o_ + .012, m, h0), at(a, o_ + .012, m, h1), .028, .03, up=at(a, 1), tone=.7); beam("wood", at(a, o_ + .012, l0, (h0 + h1) / 2 + .05), at(a, o_ + .012, l1, (h0 + h1) / 2 + .05), .028, .028, tone=.7)
def leaf(key, hinge, out, across, w, h):
    """A plank door hung at `hinge`. out: the way its outer face looks."""
    boards = 5; t = .034
    for k in range(boards): c = hinge + across * (w * (k + .5) / boards); tone = .78 + .22 * rng.random(); beam("wood", c + [0, .025, 0], c + [0, h - .01, 0], w / boards - .006, t, up=out, tone=tone)
    for y in (.2, .86): beam("iron", hinge + [0, y, 0] + out * .022, hinge + across * w * .9 + [0, y, 0] + out * .022, .008, .045, tone=1); beam("wood", hinge + across * .03 + [0, y, 0] - out * .03, hinge + across * (w - .03) + [0, y, 0] - out * .03, .03, .075, tone=.7)
    ring = hinge + across * (w * .87) + [0, .53, 0] + out * .035
    for k in range(8): a0, a1 = k * np.pi / 4, (k + 1) * np.pi / 4; beam("iron", ring + across * .03 * np.sin(a0) + np.array([0, .03 * np.cos(a0), 0]), ring + across * .03 * np.sin(a1) + np.array([0, .03 * np.cos(a1), 0]), .008, .008, up=out)
side = lambda a: at(a, 0, 1)
leaf("wood", at(BACK, 1.36, -.262), at(BACK, 1), side(BACK), .524, 1.08)
turn = np.radians(118); o_, s_ = at(DOOR, 1), side(DOOR); leaf("wood", at(DOOR, reach(.5) + .03, .285), np.cos(turn) * o_ + np.sin(turn) * s_, -np.cos(turn) * s_ + np.sin(turn) * o_, .53, 1.07)
# Roof: a tall witch's-hat of shingles over wide eaves, thick at the edge.
RIM = [(1.8, 1.12), (1.52, 1.29), (1.27, 1.47), (1.0, 1.69), (.72, 1.95), (.44, 2.27), (.2, 2.62), (0, 2.98)]
flow = np.r_[0, np.cumsum([np.hypot(a[0] - b_[0], a[1] - b_[1]) for a, b_ in zip(RIM, RIM[1:])])]; COURSE = 8.5
for i in range(8):
    a = 25.5 + 45 * i
    for k in range(len(RIM) - 1):
        (r0, y0), (r1, y1) = RIM[k], RIM[k + 1]; rows = 3 if k < 4 else 2
        for j in range(rows):  # each course laps over the one below
            f0, f1 = j / rows, (j + 1) / rows; ra, rb = r0 + (r1 - r0) * f0, r0 + (r1 - r0) * f1; ya, yb = y0 + (y1 - y0) * f0, y0 + (y1 - y0) * f1; la, lb = flow[k] + (flow[k + 1] - flow[k]) * f0, flow[k] + (flow[k + 1] - flow[k]) * f1; lip = .024; jig = .92 + .16 * rng.random()
            A_, B_ = at(a, ra + .008, -(ra + .008) * T225, ya + lip), at(a, ra + .008, (ra + .008) * T225, ya + lip); quad("roof", A_, B_, at(a, rb, rb * T225, yb + .004), at(a, rb, -rb * T225, yb + .004), [(-ra * T225 * 2.2 + i * .37, la * 2.2), (ra * T225 * 2.2 + i * .37, la * 2.2), (rb * T225 * 2.2 + i * .37, lb * 2.2), (-rb * T225 * 2.2 + i * .37, lb * 2.2)], [.78 * jig, .78 * jig, 1.0 * jig, 1.0 * jig], 2)
            quad("roof", A_ - [0, lip + .006, 0], B_ - [0, lip + .006, 0], B_, A_, [(0, 0), (1, 0), (1, .03), (0, .03)], .35)
    r0, y0 = RIM[0]; quad("wood", at(a, r0, r0 * T225, y0), at(a, r0, -r0 * T225, y0), at(a, 1.40, -1.40 * T225, 1.30), at(a, 1.40, 1.40 * T225, 1.30), [(0, 0), (1.4, 0), (1.2, .4), (.2, .4)], .34)
    quad("wood", at(a, r0 + .01, -(r0 + .01) * T225, y0 - .035), at(a, r0 + .01, (r0 + .01) * T225, y0 - .035), at(a, r0 + .01, (r0 + .01) * T225, y0 + .03), at(a, r0 + .01, -(r0 + .01) * T225, y0 + .03), [(0, 0), (0, 1.5), (.07, 1.5), (.07, 0)], .7)
    for al in (-.45, 0, .45): beam("wood", at(a, 1.38, al, 1.262), at(a, 1.77, al * 1.12, 1.108), .055, .06, tone=.62)
    c_ = a + 22.5; ring_ = 1 / np.cos(np.radians(22.5)); beam("wood", at(c_, 1.43 * ring_, 0, 0), at(c_, 1.40 * ring_, 0, 1.28), .085, .085, up=at(c_, 1), tone=.66)
# Chimney, built up from the ground behind the hearth.
h_ = [(0, .36, 1.66), (.95, .34, 1.62), (1.2, .2, 1.56), (2.55, .17, 1.52)]
for (y0, w0, o0), (y1, w1, o1) in zip(h_, h_[1:]):
    i0, i1 = o0 - .34, o1 - .34; ring = lambda y, w, o, i_: [at(HEARTH, i_, -w, y), at(HEARTH, o, -w, y), at(HEARTH, o, w, y), at(HEARTH, i_, w, y)]; lo, up = ring(y0, w0, o0, i0), ring(y1, w1, o1, i1)
    for k in range(4): m = (k + 1) % 4; l = np.linalg.norm(lo[m] - lo[k]); quad("stone", lo[k], lo[m], up[m], up[k], [(k * .7, y0 * DENSE), (k * .7 + l * DENSE, y0 * DENSE), (k * .7 + l * DENSE, y1 * DENSE), (k * .7, y1 * DENSE)], [shadow(y0) if y0 < .2 else .9] * 2 + [.95, .95], 3)
for y, w in ((2.55, .215), (2.6, .19)): beam("stone", at(HEARTH, 1.35 - w, 0, y), at(HEARTH, 1.35 + w, 0, y), 2 * w, .05, tone=.85, grain=DENSE)

# ---- pictures
def jpeg(im, size, q=84): f = io.BytesIO(); im.convert("RGB").resize((size, size), Image.LANCZOS).save(f, "JPEG", quality=q, subsampling=0); return "image/jpeg", f.getvalue()
def grade(im, mul, add=0): return Image.fromarray(np.clip(np.asarray(im.convert("RGB")).astype(float) * mul + add, 0, 255).astype("u1"))
pane = Image.new("RGB", (512, 512)); q = np.zeros((512, 512, 3)); yy, xx = np.mgrid[0:512, 0:512] / 512; u, v = (xx * 5 + yy * 6), (xx * 5 - yy * 6); cell = np.random.default_rng(2).random((40, 40)); tone = cell[np.floor(u).astype(int) + 10, np.floor(v).astype(int) + 14]
glow = (.62 + .5 * np.exp(-((xx - .5) ** 2 + (yy - .62) ** 2) * 5)) * (.8 + .3 * tone); lead = np.minimum(np.minimum(u % 1, 1 - u % 1), np.minimum(v % 1, 1 - v % 1)) < .045; q = np.array([255, 172, 84.])[None, None] * glow[..., None]; q[lead] = (22, 17, 14); pane = Image.fromarray(np.clip(q, 0, 255).astype("u1")).filter(ImageFilter.GaussianBlur(.8))
def sheet(key):
    if key == "glass": return jpeg(pane, 512)
    if key == "stone": return jpeg(grade(picture(17), [1.62, 1.54, 1.42]), 1024, 86)
    if key == "roof": return jpeg(grade(picture(15), [.92, .87, .8]), 512, 86)
    if key == "wood": return jpeg(grade(picture(15).rotate(90, expand=True), [1.0, .82, .64]), 512)
    if key == "iron": return jpeg(Image.new("RGB", (8, 8), (44, 43, 45)), 8)
    i = int(key[2:]); im = picture(i)
    if im.mode == "RGBA": f = io.BytesIO(); im.resize((256, 256), Image.LANCZOS).save(f, "PNG"); return "image/png", f.getvalue()
    return jpeg(im, min(512, im.width), 80)

# ---- write
blob, views, accs = bytearray(), [], []
def view(d):
    while len(blob) % 4: blob.append(0)
    views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(d)}); blob.extend(d); return len(views) - 1
def put(a, kind, **more):
    a = np.ascontiguousarray(a); accs.append({"bufferView": view(a.tobytes()), "componentType": {"float32": 5126, "uint32": 5125, "uint8": 5121, "int8": 5120}[a.dtype.name], "count": len(a), "type": kind} | more | ({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if kind == "VEC3" and a.dtype.name == "float32" else {})); return len(accs) - 1
j = {"asset": {"version": "2.0", "copyright": "Interior: Hagrid's hut by Katydid (sketchfab.com/Katydid.), Sketchfab Standard licence"}, "scene": 0, "nodes": [], "meshes": [], "materials": [], "textures": [], "images": []}; total = 0
for key, q in groups.items():
    P, N, UV, C, F = (np.concatenate(q[k]) for k in ("P", "N", "UV", "C", "F")); mime, data = sheet(key); j["images"].append({"bufferView": view(data), "mimeType": mime}); i = len(j["images"]) - 1; j["textures"].append({"source": i}); total += len(F)
    j["materials"].append({"name": key, "doubleSided": key.startswith("in") or key in ("glass",), "pbrMetallicRoughness": {"baseColorTexture": {"index": i}, "metallicFactor": 0, "roughnessFactor": .9}} | ({"alphaMode": "MASK"} if mime.endswith("png") else {}))
    j["meshes"].append({"primitives": [{"attributes": {"POSITION": put((P * SCALE).astype("<f4"), "VEC3"), "NORMAL": put(N.astype("<f4"), "VEC3"), "TEXCOORD_0": put(UV.astype("<f4"), "VEC2"), "COLOR_0": put(np.c_[np.clip(C, 0, 1) * 255, np.full(len(C), 255)].astype("u1"), "VEC4", normalized=True)}, "indices": put(F.ravel().astype("<u4"), "SCALAR"), "material": i}]}); j["nodes"].append({"name": key, "mesh": i})
j["scenes"] = [{"nodes": list(range(len(j["nodes"])))}]; j |= {"accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(blob) + (-len(blob) % 4)}]}
s = json.dumps(j).encode(); s += b" " * (-len(s) % 4); blob += b"\0" * (-len(blob) % 4); out = struct.pack("<III", 0x46546C67, 2, 28 + len(s) + len(blob)) + struct.pack("<II", len(s), 0x4E4F534A) + s + struct.pack("<II", len(blob), 0x4E4942) + blob
open(sys.argv[2], "wb").write(out); print("triangles", total, "groups", len(groups), "density", round(float(DENSE), 2), "MB", round(len(out) / 1e6, 2))
