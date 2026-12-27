"""Turns the renders of tools/portraits/sit.mjs into small oils: a painted ground, broad
brushwork, varnish. Twelve moments to a sheet, four across.
   python3 tools/portraits/paint.py <in folder> public/art/castle/portraits"""
import sys, os, colorsys
import numpy as np
from multiprocessing import Pool
from PIL import Image
from scipy.ndimage import uniform_filter, gaussian_filter, map_coordinates

src, out = sys.argv[1:3]
only = sys.argv[3].split(",") if len(sys.argv) > 3 else None

def noise(w, h, size, seed, stretch=(1, 1)):
    r = np.random.default_rng(seed); o = np.zeros((h, w)); a = 1; t = 0
    while size > 1.5:
        g = gaussian_filter(r.standard_normal((h, w)), (size * stretch[1], size * stretch[0]), mode="wrap"); g /= g.std() + 1e-9
        o += g * a; t += a; a *= .55; size /= 2.1
    return o / t

def mix(a, b, k): return a + (b - a) * np.clip(k, 0, 1)[..., None]
def smooth(a, b, x): k = np.clip((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)
C = lambda *v: np.array(v, float)

def ground(kind, w, h, seed):
    y, x = np.mgrid[0:h, 0:w]; u = x / w; v = y / h; n = noise(w, h, w * .16, seed); f = noise(w, h, w * .05, seed + 1)
    if kind[0] == "wall":      # scumbled ground, lighter behind the shoulder
        c = mix(C(*kind[1]) * .42, C(*kind[1]), np.exp(-(((u - .66) / .42) ** 2 + ((v - .42) / .42) ** 2)) + n * .16)
    elif kind[0] == "drape":   # a heavy curtain to one side
        c = mix(C(.13, .1, .07), C(.3, .23, .15), .35 + n * .22 + (1 - v) * .3)
        fold = np.sin((u + .05 * np.sin(v * 3.1 + 1)) * 52 + n * .8) * .5 + .5; edge = .36 + .16 * v ** 1.6 + .015 * n
        c = mix(c, C(*kind[1]) * (.28 + .95 * fold ** 1.6)[..., None], smooth(edge + .02, edge - .02, 1 - u if kind[2] else u))
    elif kind[0] == "land":    # far hills under a low sun
        sky, low, near = (C(*k) for k in kind[1:4]); c = mix(sky, low, v / .58 + n * .12); c = mix(c, C(.95, .86, .68), smooth(.35, 1.3, f + n * .6) * .5 * (1 - v))
        for i, (at, k) in enumerate([(.56, .3), (.64, .6), (.75, 1)]):
            line = at + .05 * np.sin(u * (4 + i * 3) + i * 2 + seed) + .02 * noise(w, h, w * .1, seed + 5 + i)[h // 2][None] ; c = mix(c, mix(low * .75, near, np.full_like(u, k)) * (1 + .16 * f)[..., None], smooth(line - .004, line + .004, v))
        if kind[4]:            # a castle on the nearest hill
            for cx, tw, top in [(.13, .05, .4), (.2, .035, .47), (.255, .06, .44), (.075, .03, .5)]:
                body = (abs(u - cx) < tw / 2) & (v > top) & (v < .74); cone = (v <= top) & (abs(u - cx) < (v - top + .1) * tw * 6.2)
                c = np.where((body | cone)[..., None], mix(low * .5, near, np.full_like(u, .5)) * .8, c)
    elif kind[0] == "wood":    # trunks in green dusk
        c = mix(C(.36, .4, .27), C(.06, .085, .05), v * .7 + n * .22 + abs(u - .4))
        r = np.random.default_rng(seed)
        for i in range(13):
            at, wd, k = r.random(), r.uniform(.012, .04) * (.5 + i / 11), i / 13; c = mix(c, mix(C(.2, .23, .15), C(.05, .045, .03), np.full_like(u, k)), smooth(wd, wd * .7, abs(u - at - .03 * np.sin(v * 4 + i))))
        c = mix(c, C(.16, .2, .08) * (1 + .4 * f)[..., None], smooth(.78, .9, v + .02 * n))
    elif kind[0] == "study":   # shelves of old books in shadow
        c = np.zeros((h, w, 3)); r = np.random.default_rng(seed); rows = 5
        for j in range(rows):
            at = 0
            while at < 1:
                t = r.uniform(.022, .05); top = r.uniform(.12, .34); hue = colorsys.hsv_to_rgb(r.choice([.02, .06, .1, .3, .6]), r.uniform(.35, .7), r.uniform(.16, .4)); a, b = int(at * w), int((at + t) * w); y0, y1 = int((j + top) / rows * h), int((j + .92) / rows * h)
                q = np.linspace(-1, 1, max(1, min(b, w) - a)); c[y0:y1, a:b] = C(*hue) * (1 - .6 * q ** 2)[None, :, None]; c[y0 + 8:y0 + 11, a:b] *= 1.9; at += t
            c[int((j + .92) / rows * h):int((j + 1) / rows * h)] = C(.2, .13, .07)
        c = gaussian_filter(c, (1.5, 1.5, 0)) * (.45 + .6 * np.exp(-((u - .75) ** 2 + (v - .3) ** 2) / .15))[..., None]
    return np.clip(c, 0, 1)

def dye(rgb, colour, gain, from_y=.0, reach=(.3, .5)):
    """Changes the coloured cloth and leaves skin, lace, hair and gilding."""
    h, w, _ = rgb.shape; l = rgb @ C(.3, .55, .15); mx, mn = rgb.max(2), rgb.min(2); sat = (mx - mn) / (mx + 1e-6)
    red = (rgb[..., 0] - rgb[..., 1]) / (mx + 1e-6); blue = (rgb[..., 1] - rgb[..., 2]) / (mx + 1e-6)
    k = smooth(*reach, red) * smooth(.3, .16, blue) * smooth(.62, .45, l) * smooth(from_y - .02, from_y + .02, np.mgrid[0:h, 0:w][0] / h)
    return mix(rgb, np.clip(C(*colour) * (l * gain)[..., None] + .12 * (l ** 3)[..., None], 0, 1), gaussian_filter(k, 1.2))

def brush(img, r):
    """Kuwahara: every point takes the calmest of the patches round it, as a flat brush does."""
    best = None
    l = img @ C(.3, .55, .15); m = np.stack([uniform_filter(img[..., i], r) for i in range(3)], -1); s = uniform_filter(l * l, r) - uniform_filter(l, r) ** 2
    d = r // 2; acc = np.zeros_like(img); W = np.zeros_like(l)
    for a in np.arange(8) * np.pi / 4:
        dy, dx = int(round(np.sin(a) * d)), int(round(np.cos(a) * d)); k = 1 / (1e-5 + np.roll(s, (dy, dx), (0, 1))) ** 2
        acc += np.roll(m, (dy, dx), (0, 1)) * k[..., None]; W += k
    return acc / W[..., None]

SITTERS = {
    "lady": (("land", (.42, .5, .55), (.86, .7, .5), (.2, .24, .13), 0), ((1.7, .92, 1.0), 2.1, .3, (.2, .34)), False),
    "abbot": (("study",), None, False), "baroness": (("drape", (.2, .3, .24), 0), None, False),
    "scholar": (("study",), None, True), "witch": (("wall", (.42, .4, .24)), None, False), "merchant": (("land", (.38, .47, .55), (.84, .72, .52), (.24, .24, .13), 1), None, True),
    "youth": (("wall", (.44, .3, .18)), None, False), "countess": (("wall", (.46, .38, .28)), ((.42, 1.05, .82), 1.25, .3, (.2, .34)), True), "hermit": (("land", (.2, .26, .33), (.5, .46, .4), (.11, .13, .1), 1), ((.5, .72, 1.25), 1.15, .3, (.2, .34)), False),
    "captain": (("land", (.4, .52, .62), (.8, .76, .6), (.24, .3, .14), 0), None, False), "maid": (("drape", (.42, .12, .1), 1), ((.45, .72, 1.25), 1.2, .3, (.5, .62)), True), "unicorn": (("wood",), None, True), "lion": (("land", (.56, .3, .16), (.93, .62, .26), (.2, .11, .06), 1), None, False),
}

def work(name):
    kind, cloth, flip = SITTERS[name]; seed = sum(map(ord, name)); first = Image.open(f"{src}/{name}_0.png"); w, h = first.size; W, H = w // 2, h // 2
    back = ground(kind, w, h, seed); sheet = Image.new("RGB", (W * 4, H * 3)); y, x = np.mgrid[0:h, 0:w]
    weave = (noise(w, h, 2.4, seed + 9, (3.2, .5)) + noise(w, h, 2.4, seed + 10, (.5, 3.2))) * .5; strokes = noise(w, h, 7, seed + 11, (2.6, .6)); crack = noise(w, h, w * .1, 7)
    edge = 1 - .5 * smooth(.62, 1.02, np.hypot((x / w - .5) * 1.25, (y / h - .47) * 1.1) * 1.35)
    for i in range(12):
        c = back.copy(); path = f"{src}/{name}_{i}.png"
        if os.path.exists(path):
            a = np.asarray(Image.open(path).convert("RGBA"), float) / 255; rgb, m = a[..., :3], a[..., 3]
            rgb = np.where(rgb > .5, .5 + .42 * (1 - np.exp(-(rgb - .5) / .42)), rgb) ** 1.12
            if name == "lion": l = rgb @ C(.3, .55, .15); rgb = np.clip(C(1.5, 1.02, .5) * l[..., None] ** .92 + .1 * l[..., None] ** 3, 0, 1)
            if cloth: rgb = dye(rgb, *cloth)
            if flip: rgb, m = rgb[:, ::-1], m[:, ::-1]
            shade = np.roll(gaussian_filter(m, w * .03), (int(w * .02), int(w * .045)), (0, 1)); c *= (1 - .5 * shade)[..., None]
            c = c * (1 - m[..., None]) + rgb * m[..., None]
            soft = brush(c, 7 if w < 700 else 9); fine = brush(c, 3); l = c @ C(.3, .55, .15)
            detail = np.clip(gaussian_filter(abs(l - gaussian_filter(l, 3)), 2) * 22, 0, 1) * m
            c = mix(soft, fine * .7 + c * .3, detail)
        else: c = brush(c, 9)
        l = (c @ C(.3, .55, .15))[..., None]
        c = c * (1 + (.075 * strokes + .03 * weave)[..., None]) * edge[..., None]
        # Old varnish: warm lights, brown darks, never quite black or white.
        c = mix(c, l * C(1.12, .98, .72), np.full((h, w), .14)) * C(1.03, .985, .87); c = .028 + c * .93 + C(.012, .006, 0); c = np.clip(c, 0, 1) ** .94
        sheet.paste(Image.fromarray((np.clip(c, 0, 1) * 255).astype("uint8")).resize((W, H), Image.LANCZOS), ((i % 4) * W, (i // 4) * H))
    os.makedirs(out, exist_ok=True); sheet.save(f"{out}/{name}.jpg", quality=84, optimize=True, progressive=True); return name

if __name__ == "__main__":
    with Pool(4) as p: print(*p.imap_unordered(work, only or SITTERS))
