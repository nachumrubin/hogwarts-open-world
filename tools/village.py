"""Prepares the pictures of the Hogsmeade kit: python3 tools/village.py KIT_DIR OUT_DIR

KIT_DIR holds the twelve GLB files. For each model it writes one RGBA picture
whose alpha marks lit window glass, and for the shop sign a sheet of eight
emblems. tools/village.mjs then packs the models with them.
"""
import glob, io, json, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

SIZE = dict(narrow_shop=2048, corner_inn=2048, tall_townhouse=2048, hillside_tower_house=2048, small_cottage=1024, stone_arch_bridge=1024, stone_parapet=1024)
# Nothing above this share of the height is glass: chimney pots are the same orange.
GLASS = dict(narrow_shop=0.72, corner_inn=0.86, tall_townhouse=0.8, small_cottage=0.7, hillside_tower_house=0.95)

# How bright and how orange the glass was painted.
TONE = dict(narrow_shop=(108, 0.4), corner_inn=(112, 0.42), hillside_tower_house=(150, 0.2), tall_townhouse=(150, 0.27))

def read(path):
    b = open(path, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]
    def acc(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; t = {5126: "f4", 5125: "u4", 5123: "u2"}[a["componentType"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
        return np.frombuffer(data, t, a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c)
    p = j["meshes"][0]["primitives"][0]; v = j["bufferViews"][j["images"][0]["bufferView"]]
    return acc(p["attributes"]["POSITION"]), acc(p["attributes"]["TEXCOORD_0"]), acc(p["indices"]).reshape(-1, 3), Image.open(io.BytesIO(data[v.get("byteOffset", 0):][:v["byteLength"]])).convert("RGB")

def glass(P, UV, F, picture, top, low_):
    """Warm, bright, saturated pixels that belong to walls and not to pots or the sky side of a roof."""
    n = picture.width; where = Image.new("L", picture.size, 0); pen = ImageDraw.Draw(where); high = P[:, 1].max() * top
    t = P[F]; normal = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); steep = np.abs(normal[:, 1]) / (np.linalg.norm(normal, axis=1) + 1e-9)
    for f, low, s in zip(F, t[:, :, 1].mean(1), steep):
        if low < high and s < 0.75: pen.polygon([tuple(x) for x in UV[f] * n], fill=255, outline=255)
    c = np.asarray(picture, float); r, g, b = c[..., 0], c[..., 1], c[..., 2]
    m = (r > low_[0]) & (r - b > low_[1] * r) & (g > 0.42 * r) & (g < 0.93 * r) & (np.asarray(where) > 0)
    m = ndimage.binary_opening(m, iterations=2); m = ndimage.binary_dilation(m, iterations=2)
    label, k = ndimage.label(m); size = ndimage.sum(m, label, range(1, k + 1)); m &= np.isin(label, 1 + np.flatnonzero(size > 160))
    # Glazing bars stay dark.
    return ndimage.gaussian_filter(m * np.clip((r - low_[0] + 25) / 70, 0, 1), 0.8)

def emblem(kind, n=512):
    im = Image.new("L", (n, n), 0); d = ImageDraw.Draw(im); w = 255
    def line(p, t=16): d.line(p, fill=w, width=t, joint="curve")
    if kind == "books":
        for i, (x, l) in enumerate([(70, 372), (96, 356), (58, 380)]):
            y = 330 - i * 88; d.rounded_rectangle((x, y, x + l, y + 72), 12, fill=w); d.rectangle((x + 40, y + 12, x + l, y + 60), fill=0); d.rectangle((x + 56, y + 20, x + l - 10, y + 27), fill=w); d.rectangle((x + 56, y + 40, x + l - 10, y + 47), fill=w)
    elif kind == "cauldron":
        d.ellipse((90, 150, 422, 440), fill=w); d.rectangle((90, 130, 422, 215), fill=0); d.rounded_rectangle((72, 190, 440, 236), 20, fill=w)
        for x in (150, 336): d.rectangle((x, 415, x + 26, 470), fill=w)
        for x, y, r in ((200, 140, 26), (262, 100, 34), (322, 150, 20)): d.ellipse((x - r, y - r, x + r, y + r), outline=w, width=11)
    elif kind == "flask":
        d.ellipse((116, 200, 396, 470), fill=w); d.rectangle((216, 70, 296, 240), fill=w); d.rounded_rectangle((196, 52, 316, 88), 12, fill=w); d.pieslice((140, 224, 372, 446), 180, 360, fill=0); d.rectangle((234, 96, 278, 250), fill=0)
        for x, y, r in ((210, 380, 20), (282, 400, 14), (300, 352, 11)): d.ellipse((x - r, y - r, x + r, y + r), fill=0)
    elif kind == "quill":
        d.polygon([(420, 44), (300, 80), (176, 220), (150, 344), (262, 300), (390, 170)], fill=w); line([(424, 40), (210, 270), (92, 470)], 13)
        for i in range(5): d.line([(210 + i * 36, 290 - i * 46), (270 + i * 30, 262 - i * 42)], fill=0, width=9)
        d.line([(400, 72), (170, 326)], fill=0, width=7); line([(92, 470), (300, 470)], 12)
    elif kind == "kettle":
        d.ellipse((120, 190, 390, 440), fill=w); d.polygon([(370, 300), (478, 196), (498, 214), (392, 400)], fill=w); d.arc((40, 220, 190, 400), 80, 280, fill=w, width=24); d.pieslice((160, 150, 350, 260), 180, 360, fill=w); d.ellipse((236, 116, 274, 156), fill=w); d.rectangle((160, 430, 350, 452), fill=w); d.line([(134, 292), (376, 292)], fill=0, width=9)
    elif kind == "moon":
        d.ellipse((70, 80, 420, 430), fill=w); d.ellipse((165, 50, 475, 370), fill=0)
        for x, y, r in ((330, 200, 74), (410, 330, 34)):
            d.polygon([(x + (r if i % 2 == 0 else r * 0.42) * np.sin(i * np.pi / 5), y - (r if i % 2 == 0 else r * 0.42) * np.cos(i * np.pi / 5)) for i in range(10)], fill=w)
    elif kind == "broom":
        line([(440, 60), (214, 296)], 24); d.polygon([(236, 262), (262, 296), (190, 410), (70, 462), (54, 440), (104, 330)], fill=w); d.line([(226, 312), (196, 282)], fill=0, width=11)
        for i in range(4): d.line([(186 - i * 8, 320 + i * 14), (84 + i * 24, 440 + i * 4)], fill=0, width=7)
    return im

def signs(picture):
    base = np.asarray(picture, float); gold = (base[..., 0] > 125) & (base[..., 0] > 1.55 * base[..., 2]); y, x = np.mgrid[:2048, :2048]; near = (x > 1040) & (x < 1640) & (y < 1560); gold |= near & (base[..., 0] > 92) & (base[..., 0] > 1.4 * base[..., 2]); gold = ndimage.binary_dilation(gold, iterations=9)
    wood = base.copy()
    # Fill the owl with the boards beside it, one block to the side.
    for dy, dx in ((0, -560), (0, 420), (-560, 0), (380, 0), (0, 0)):
        from_ = np.roll(base, (-dy, -dx), (0, 1)); free = ~np.roll(gold, (-dy, -dx), (0, 1)) & (from_[..., 0] > 1.12 * from_[..., 2]) & (from_.sum(2) > 130)
        take = gold & free; wood[take] = from_[take]; gold = gold & ~take
    left = ndimage.gaussian_filter(wood, (30, 30, 0)); wood[gold] = left[gold]
    panel = ndimage.gaussian_filter(((wood[..., 0] > 1.1 * wood[..., 2]) & (np.arange(2048)[None] > 780)) * 1.0, 3)[..., None]
    sheet = Image.new("RGB", (2048, 1024))
    looks = [("owl", (1, 1, 1)), ("books", (0.42, 0.95, 1.0)), ("cauldron", (1, 1, 1)), ("flask", (0.55, 0.98, 0.72)), ("quill", (0.55, 0.68, 1.25)), ("kettle", (1.3, 0.62, 0.62)), ("moon", (0.8, 0.58, 1.1)), ("broom", (1.25, 1.0, 0.7))]
    for i, (kind, tint) in enumerate(looks):
        if kind == "owl": c = picture
        else:
            grey = wood.mean(2, keepdims=True); body = np.clip(wood * (1 - panel) + (0.6 * wood + 0.4 * grey) * (0.35 + 0.65 * np.array(tint)) * panel, 0, 255); c = Image.fromarray(body.astype("u1")); mark = emblem(kind).filter(ImageFilter.GaussianBlur(1))
            grain = 0.86 + 0.28 * (wood.mean(2) / max(1, np.median(wood.mean(2)))); leaf = Image.fromarray(np.clip(np.array([206, 160, 84]) * np.clip(grain, 0.7, 1.35)[..., None] * 0.9, 0, 255).astype("u1"))
            for box, turn in (((1080, 150, 1600, 670), 90), ((1130, 960, 1650, 1480), 180)):
                m = mark.rotate(turn).resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS); c.paste(leaf.crop(box), box, m)
        sheet.paste(c.resize((512, 512), Image.LANCZOS), (i % 4 * 512, i // 4 * 512))
    return sheet

src, out = sys.argv[1:3]
for path in sorted(glob.glob(src + "/**/*.glb", recursive=True)):
    name = path.split("/")[-1][3:-4]; P, UV, F, picture = read(path)
    if name == "hanging_shop_sign": signs(picture).convert("RGBA").save(f"{out}/{name}.png"); continue
    n = SIZE.get(name, 512); rgba = np.dstack([np.asarray(picture), np.full(picture.size, 255, "u1")])
    if name in GLASS: rgba[..., 3] = 255 * glass(P, UV, F, picture, GLASS[name], TONE.get(name, (128, 0.4)))
    im = Image.fromarray(rgba)
    r, a = im.convert("RGB").resize((n, n), Image.LANCZOS), im.getchannel("A").resize((n, n), Image.LANCZOS); r.putalpha(a); r.save(f"{out}/{name}.png"); print(name, n, "glass %.2f%%" % (100 * (np.asarray(a) > 90).mean() if name in GLASS else 0))
