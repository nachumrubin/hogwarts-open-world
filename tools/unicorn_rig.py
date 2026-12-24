"""Paint, rig and animate the unicorn from unicorn_model.py's meshes and bakes.
  python tools/unicorn_rig.py workdir
Writes rigs/unicorn.glb, public/creatures/unicorn.glb.gz and unicorn.lod.gz.
The model is ikkiz's "Unicorn (of Jill Janus)", CC BY 3.0. The coat, hair cards,
skeleton and animation cycles are new.
"""
import gzip, io, json, struct, sys
from math import pi
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

work = Path(sys.argv[1])
D = np.load(work / 'unicorn.npz')
SIZE, BODY = 2048, .8
UNIT = .12        # metres per source unit: 1.58 m at the withers
MID = 1.5         # halfway between the front and hind hooves
rng = np.random.default_rng(72281)

def smooth(x, a, b):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)
def game(p):
    """Source axes to metres, Y up and facing +Z."""
    p = np.asarray(p, float)
    return np.stack([p[..., 0], p[..., 2], MID - p[..., 1]], -1) * UNIT
def turned(n):
    return np.stack([n[..., 0], n[..., 2], -n[..., 1]], -1)
def unit(v):
    return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))

# ---------------------------------------------------------------- the coat
def noise(cell, size, seed):
    r = np.random.default_rng(seed)
    n = max(2, int(size / cell))
    im = Image.fromarray((r.random((n, n)) * 255).astype('u1')).resize((size, size), Image.BICUBIC)
    return np.asarray(im, 'f4') / 255
def blur(a, r):
    if a.ndim == 3: return np.stack([blur(a[..., i], r) for i in range(a.shape[2])], -1)
    lo, hi = float(a.min()), float(a.max()) + 1e-6
    im = Image.fromarray(((a - lo) / (hi - lo) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(r))
    return np.asarray(im, 'f4') / 255 * (hi - lo) + lo
def mix(a, b, t):
    return a + (np.asarray(b, 'f4') - a) * t[..., None]
def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], 'f4') / 255

def coat():
    load = lambda n: np.load(work / (n + '.npy')).astype('f4')
    normal, ao, where, region = load('normal'), load('ao')[..., 0], load('position'), load('regions')
    n = ao.shape[0]
    ao = .28 + .72 * blur(ao, 1.2)
    skin, hoof = region[..., 0], smooth(region[..., 2], .35, .6)
    x, y, z = (where[..., i] for i in range(3))
    grain = np.asarray(Image.open(work / 'fur.png').convert('L').resize((n, n), Image.LANCZOS), 'f4') / 255
    grain -= blur(grain, 5)
    patches, mottle, fine = noise(170, n, 1), noise(46, n, 2), noise(9, n, 3)
    # A white horse: clean hair over darker skin, with only a breath of grey.
    c = np.tile(rgb('f3f1ea'), (n, n, 1))
    c = mix(c, rgb('e6dfd2'), smooth(patches, .35, .75) * .5)
    # Faint dapples over the quarters, barrel and shoulder.
    cells = np.random.default_rng(8).random((520, 2)) * n
    yy, xx = np.mgrid[0:n:4, 0:n:4]
    d = np.sqrt(((np.stack([yy, xx], -1)[..., None, :] - cells) ** 2).sum(-1))
    d.sort(-1)
    ring = np.asarray(Image.fromarray((smooth(d[..., 1] - d[..., 0], 2, 30) * 255).astype('u1')).resize((n, n), Image.BICUBIC), 'f4') / 255
    flank = smooth(z, 6.5, 9) * (1 - smooth(z, 12.2, 13.4)) * smooth(np.abs(x), .9, 1.8) * (y > -4.5)
    c = mix(c, rgb('888a89'), (1 - ring) * flank * (.05 + .1 * smooth(mottle, .3, .7)))
    # Points: smoky knees, hocks and pasterns, then the stain of wet grass.
    leg = 1 - smooth(z, 2.2, 7.2)
    c = mix(c, rgb('7f7a78'), leg * (.1 + .14 * mottle))
    c = mix(c, rgb('6c5a43'), (1 - smooth(z, .6, 3.6)) * smooth(mottle * .6 + fine * .4, .3, .75) * .3)
    c = mix(c, rgb('8a765a'), (1 - smooth(z, 6.5, 8.4)) * smooth(z, 5, 7) * smooth(patches, .3, .8) * .12)
    # Bare skin round the lips, nostrils, eyes and inside the ears. Paler below.
    skin = skin * np.where(y < -6, 1, .45)
    c = mix(c, rgb('6d5f60'), smooth(skin, .08, .75) * (.74 + .2 * mottle))
    c = mix(c, rgb('a9817b'), smooth(skin, .5, 1) * smooth(noise(26, n, 5), .5, .72) * .5)
    eye = np.min([np.sqrt((x - s * .62) ** 2 + (y + 9.15) ** 2 + (z - 13.94) ** 2) for s in (-1, 1)], 0)
    c = mix(c, rgb('3f3838'), (1 - smooth(eye, .2, .42)) * .6)
    # Horn hooves, ringed by their growth.
    rings = .5 + .5 * np.sin(z * 34 + 3 * mottle)
    c = mix(c, rgb('4a4038') * 1.0, hoof)
    c = mix(c, rgb('75675a'), hoof * rings * .35)
    c = mix(c, rgb('5b4a35'), hoof * (1 - smooth(z, 0, .3)) * .6)
    c *= (1 + grain * (1.5 - hoof) * .55)[..., None]
    c *= (.955 + .07 * fine)[..., None]
    c *= mix(np.ones(3, 'f4'), rgb('7a6456'), (1 - ao) * .85)
    rough = .9 - .16 * smooth(skin, .4, 1) - .26 * hoof + .05 * (mottle - .5)
    # Mouth lining and cavities baked from the wrong side stay flat.
    bad = normal[..., 2] < .6
    normal[bad] = (.5, .5, 1)
    v = normal * 2 - 1
    gy, gx = np.gradient(blur(grain, .7))
    v[..., 0] -= gx * 3.2
    v[..., 1] += gy * 3.2
    return c.clip(0, 1), unit(v), np.stack([ao, rough], -1)

def strands(w, h, seed, tips=.22):
    """One lock of hair seen flat: colour, coverage and a rounded normal."""
    r = np.random.default_rng(seed)
    alpha, shade, lean = np.zeros((h, w), 'f4'), np.full((h, w), .5, 'f4'), np.zeros((h, w), 'f4')
    t = np.linspace(0, 1, h)
    X = np.arange(w)
    for _ in range(62):
        a, b = r.normal(.5, .2), r.normal(.5, .16)
        mid = r.normal(0, .06)
        path = (a + (b - a) * t + mid * np.sin(pi * t * r.uniform(.8, 2.4)) + .012 * np.sin(t * r.uniform(20, 45) + r.random() * 6)) * w
        if not (.05 < a < .95): continue
        end = 1 - tips * r.random() ** 1.4
        wide = r.uniform(.7, 1.9) * np.where(t < end - .16, 1, np.clip((end - t) / .16, 0, 1) ** .7)
        off = (X[None] - path[:, None]) / np.maximum(wide[:, None], 1e-3)
        on = (np.abs(off) < 1) & (wide[:, None] > .15)
        tone = r.beta(1.6, 1.3)
        shade[on] = (tone * (1 - .35 * off * off))[on]
        lean[on] = off[on] * .55
        alpha[on] = 1
    return alpha, shade, lean

HAIR = [(.822 + i * .0435, .0415) for i in range(4)]   # u and width of each lock
def atlas():
    n = SIZE
    colour = np.tile(rgb('cfc8bb'), (n, n, 1))
    alpha = np.ones((n, n), 'f4')
    nor = np.zeros((n, n, 3), 'f4')
    nor[..., 2] = 1
    orm = np.zeros((n, n, 3), 'f4')
    orm[..., 0], orm[..., 1] = 1, .9
    c, v, m = coat()
    k = c.shape[0]
    colour[n - k:, :k], nor[n - k:, :k], orm[n - k:, :k, :2] = c, v, m
    for i, (u, w) in enumerate(HAIR):
        a, b = int(u * n), int((u + w) * n)
        al, sh, le = strands(b - a, n, 20 + i, (.3, .45, .6, .4)[i])
        t = np.linspace(0, 1, n)[:, None]
        tone = mix(np.tile(rgb('b3aca1'), (n, b - a, 1)), rgb('f6f3eb'), sh)
        tone = mix(tone, rgb('8c8072'), np.broadcast_to((1 - smooth(t, 0, .1)) * .45, sh.shape))
        tone = mix(tone, rgb('d3c8b4'), np.broadcast_to(smooth(t, .6, 1) * .4, sh.shape))
        colour[:, a:b], alpha[:, a:b], orm[:, a:b, 1] = tone, al, .82
        nor[:, a:b, 0] = le
        nor[:, a:b] = unit(nor[:, a:b])
        # Keep the gaps the colour of hair, so shrinking never adds dark rims.
        colour[:, a:b][al < .5] = tone.reshape(-1, 3)[al.ravel() > .5].mean(0)
    # The horn: old ivory, dark in the spiral groove. v runs from base to tip.
    top = n - k
    a, b = 0, int(.5 * n)
    h = top - 16
    s, r = np.meshgrid(np.linspace(0, 1, b), np.linspace(0, 1, h))
    streak = np.asarray(Image.fromarray((np.random.default_rng(4).random((h, 60)) * 255).astype('u1')).resize((b, h), Image.BICUBIC), 'f4') / 255
    ivory = mix(np.tile(rgb('b3a184'), (h, b, 1)), rgb('dccfb4'), smooth(s, 0, .7))
    ivory = mix(ivory, rgb('7d674b'), smooth(streak, .55, .95) * .35)
    ivory = mix(ivory, rgb('6d5840'), (1 - smooth(s, 0, .12)) * .7)
    colour[8:8 + h, a:b], orm[8:8 + h, a:b, 1] = ivory, .62
    # An eye: nearly black, with a brown iris and a wide pupil.
    e = h
    q, r = np.meshgrid(np.linspace(-1, 1, e), np.linspace(1, -1, e))
    d = np.hypot(q, r)
    ball = np.tile(rgb('2a1a10'), (e, e, 1))
    ball = mix(ball, rgb('4b2f1a'), smooth(noise(14, e, 9), .3, .8) * .6)
    ball = mix(ball, rgb('060505'), 1 - smooth(np.hypot(q / .62, r / .36), .82, 1))
    ball = mix(ball, rgb('0d0908'), smooth(d, .72, .86))
    ball = mix(ball, rgb('7c6a62'), smooth(d, .93, 1) * .6)
    x0 = int(.52 * n)
    colour[8:8 + e, x0:x0 + e], orm[8:8 + e, x0:x0 + e, 1] = ball, .16
    # Eyelashes borrow a plain dark patch.
    colour[8:8 + e, int(.75 * n):int(.79 * n)] = rgb('2d2624')
    def pack(im, **o):
        f = io.BytesIO()
        im.save(f, 'WEBP', method=6, **o)
        return f.getvalue()
    byte = lambda a: (a.clip(0, 1) * 255 + .5).astype('u1')
    base = Image.fromarray(np.dstack([byte(colour), byte(alpha)]), 'RGBA')
    base.save(work / 'base.png')
    small = lambda a: Image.fromarray(byte(a)).resize((1024, 1024), Image.LANCZOS)
    return [pack(base, quality=88, exact=True), pack(Image.fromarray(byte(nor * .5 + .5)), quality=90), pack(small(orm), quality=88)]

# ------------------------------------------------------------- the skeleton
H = dict(zip(D['bones'].tolist(), D['bone_head']))
E = dict(zip(D['bones'].tolist(), D['bone_tail']))
bones, parent, pivot, old = [], {}, {}, {}
def bone(name, up, at, source=None):
    bones.append(name)
    parent[name] = up
    pivot[name] = np.array(at, float)
    if source: old[source] = name
bone('Chest', None, H['DEF-żebra'], 'DEF-żebra')
bone('Loin', 'Chest', H['DEF-siodlo'], 'DEF-siodlo')
bone('Pelvis', 'Loin', H['DEF-zad'], 'DEF-zad')
bone('Tail0', 'Pelvis', H['DEF-ogon.001'], 'DEF-ogon.001')
bone('Tail1', 'Tail0', H['DEF-ogon.002'], 'DEF-ogon.002')
bone('Tail2', 'Tail1', (0, 7.85, 7.6))
bone('Tail3', 'Tail2', (0, 7.7, 5))
for i, k in enumerate(['szyja.001', 'szyja.002', 'szyja.004', 'szyja.003']):
    bone('Neck' + str(i), 'Neck' + str(i - 1) if i else 'Chest', H['DEF-' + k], 'DEF-' + k)
bone('Head', 'Neck3', H['DEF-łeb'], 'DEF-łeb')
bone('Horn', 'Head', (0, -8.75, 14.75))
bone('EarL', 'Head', (.5, -8.4, 15.1))
bone('EarR', 'Head', (-.5, -8.4, 15.1))
bone('Forelock', 'Head', (0, -8.1, 15.35))
crest = [('Neck0', (-.1, -3.2, 13.45)), ('Neck1', (-.1, -4.7, 14.3)), ('Neck2', (-.1, -6.2, 15.1)), ('Neck3', (-.1, -7.4, 15.5))]
for i, (up, at) in enumerate(crest):
    bone(f'Mane{i}', up, at)
    bone(f'ManeTip{i}', f'Mane{i}', (-1.3, at[1], at[2] - 3.6))
for i, s in enumerate('LR'):
    for name, up, src in [('Shoulder', 'Chest', 'def-łopatka'), ('Arm', 'Shoulder', 'DEF-ramienna'), ('Knee', 'Arm', 'DEF-promieniowa'), ('Cannon', 'Knee', 'DEF-nadpęcinowa'), ('Pastern', 'Cannon', 'DEF-pęcinowa'), ('Hoof', 'Pastern', 'DEF-kopytoprzod')]:
        bone(name + str(i), up + ('' if up == 'Chest' else str(i)), H[f'{src}.{s}'], f'{src}.{s}')
    j = i + 2
    for name, up, src in [('Thigh', 'Pelvis', 'DEF-udowa'), ('Shin', 'Thigh', 'DEF-piszczelowa'), ('Cannon', 'Shin', 'DEF-t-śródstopia'), ('Pastern', 'Cannon', 'DEF-t-palec.001'), ('Hoof', 'Pastern', 'DEF-t-palec.002')]:
        bone(name + str(j), up + ('' if up == 'Pelvis' else str(j)), H[f'{src}.{s}'], f'{src}.{s}')
old.update({'def-biceps.L': 'Arm0', 'def-biceps.R': 'Arm1', 'def-nadg.R': 'Cannon1', 'ik-palec_przedni.L': 'Cannon0', 'ik-palec_przedni.R': 'Cannon1'})
at = {b: game(p) for b, p in pivot.items()}
index = {b: i for i, b in enumerate(bones)}
remap = np.zeros((len(D['groups']), len(bones)))
for i, g in enumerate(D['groups']): remap[i, index[old[g]]] = 1

# ---------------------------------------------------------------- the mesh
def body(level):
    g = {k: D[f'body{level}_{k}'] for k in ('p', 'n', 'uv', 'w', 'f')}
    w = g['w'] @ remap
    x, y, z = g['p'].T
    for i, s in enumerate((1, -1)):
        ear = smooth(z, 15.02, 15.4) * smooth(x * s, .24, .42) * (y < -7.8)
        w *= (1 - ear)[:, None]
        w[:, index['Ear' + 'LR'[i]]] += ear
    uv = np.stack([g['uv'][:, 0] * BODY, 1 - g['uv'][:, 1] * BODY], -1)
    return dict(p=game(g['p']), n=turned(g['n']), uv=uv, w=w, f=g['f'])
def horn(level):
    g = {k: D[f'horn{level}_{k}'] for k in ('p', 'n', 'uv', 'f')}
    base, tip = np.array([0, -8.67, 14.9]), np.array([0, -13.72, 17.16])
    t = np.clip((g['p'] - base) @ (tip - base) / ((tip - base) ** 2).sum(), 0, 1)
    round_ = g['uv'][:, 0] if np.ptp(np.corrcoef(g['uv'][:, 1], t)[0]) < .9 else g['uv'][:, 1]
    top = (1 - BODY) - .012
    w = np.zeros((len(t), len(bones)))
    w[:, index['Horn']] = 1
    return dict(p=game(g['p']), n=turned(g['n']), uv=np.stack([.01 + t * .48, .008 + round_ * (top - .008)], -1), w=w, f=g['f'])
def eye(i, rings, around):
    c, r = D[f'eye{i}']
    r = r.max() * 1.04
    s = 1 if c[0] > 0 else -1
    # Turned a little forward, as a horse's are.
    out = unit(np.array([s, -.42, .02]))
    up = unit(np.array([0, 0, 1.]) - out * out[2])
    side = np.cross(out, up) * s
    p, uv = [], []
    e = (1 - BODY) - 16 / SIZE
    for a in range(rings + 1):
        for b in range(around + 1):
            th, ph = a / rings * pi * .56, b / around * 2 * pi
            v = out * np.cos(th) + (side * np.cos(ph) + up * np.sin(ph)) * np.sin(th)
            p.append(v)
            q = a / rings * .5
            uv.append((.52 + e * (.5 + q * np.cos(ph)), 8 / SIZE + e * (.5 - q * np.sin(ph))))
    p = np.array(p)
    f = []
    for a in range(rings):
        for b in range(around):
            j = a * (around + 1) + b
            f += [(j, j + around + 1, j + 1), (j + 1, j + around + 1, j + around + 2)]
    f = np.array(f)
    t = p[f]
    flip = (np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * t.mean(1)).sum(1) < 0
    f[flip] = f[flip][:, ::-1]
    w = np.zeros((len(p), len(bones)))
    w[:, index['Head']] = 1
    return dict(p=game(c + p * r), n=turned(p), uv=np.array(uv), w=w, f=f)

def along(path, m):
    """Resample a strand to m evenly spaced points."""
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    t = np.linspace(0, d[-1], m)
    return np.stack([np.interp(t, d, path[:, i]) for i in range(3)], -1), t
def ribbon(path, normal, near, points, width, lock, weight, twist, rise=.03, taper=.5):
    p, d = along(path, points)
    s = np.linspace(0, 1, points)
    src = np.linspace(0, 1, len(path))
    n = unit(np.stack([np.interp(s, src, normal[:, i]) for i in range(3)], -1))
    tan = unit(np.gradient(p, axis=0))
    n = unit(n - tan * (n * tan).sum(1)[:, None])
    side = np.cross(tan, n)
    a = twist * (.4 + .6 * s)[:, None]
    side, n2 = side * np.cos(a) + n * np.sin(a), n * np.cos(a) - side * np.sin(a)
    half = width * .5 * (.55 + .45 * smooth(s, 0, .22)) * (1 - taper * s ** 3)
    # Stay just off the hide wherever the lock lies on it.
    q = np.stack([np.interp(s, src, near[:, i]) for i in range(3)], -1)
    gap = ((p - q) * n).sum(1)
    p = p + n * np.maximum(0, rise * (1 + 2 * (1 - s)) - gap)[:, None] * (gap > -.6)[:, None]
    u, w = HAIR[lock]
    P = np.concatenate([p - side * half[:, None], p + side * half[:, None]])
    # Shade a lock like the mass it belongs to, slightly rounded.
    N = np.concatenate([unit(n * 1.0 - side * .35), unit(n * 1.0 + side * .35)])
    UV = np.concatenate([np.stack([np.full(points, u + .001), s * .985 + .004], -1), np.stack([np.full(points, u + w - .001), s * .985 + .004], -1)])
    f = []
    for i in range(points - 1): f += [(i, i + points, i + 1), (i + points, i + points + 1, i + 1)]
    return dict(p=game(P), n=turned(N), uv=UV, w=np.concatenate([weight(p, s, d)] * 2), f=np.array(f))

def hair(level):
    out = []
    r = np.random.default_rng(5)
    def pieces(name, count, wide):
        guide = D[name + '_guide']
        ids = np.flatnonzero(guide)
        rest = np.flatnonzero(~guide)
        r.shuffle(rest)
        ids = np.r_[ids, rest][:count] if count >= len(ids) else r.permutation(ids)[:count]
        for i in ids: yield i, D[name + '_p'][i], D[name + '_normal'][i], D[name + '_near'][i], D[name + '_w'][i] @ remap, wide * r.uniform(.8, 1.25), r.normal(0, .35), int(r.integers(4))
    one = lambda b: np.eye(len(bones))[index[b]]
    # Mane: rooted in the neck, swinging from four pairs of hinges.
    for i, P, N, Q, w, wide, twist, lock in pieces('grzywa', [420, 140, 50][level], [.42, .72, 1.25][level]):
        root = P[0]
        P = root + (P - root) * np.array([1, 1, .86])
        if root[1] < -7.75:
            a, b, t = 'Forelock', None, 0
        else:
            ys = np.array([-crest[k][1][1] for k in range(4)])
            f = np.interp(-root[1], ys, range(4))
            a, b, t = int(min(2, f)), int(min(2, f)) + 1, smooth(f - int(min(2, f)), .25, .75)
        def weigh(p, s, d, w=w, a=a, b=b, t=t):
            free = smooth(d, .3, 2.2)[:, None]
            low = smooth(d, 3, 5.4)[:, None]
            if a == 'Forelock': return w * (1 - free) + one(a) * free
            hang = lambda k: one(f'Mane{k}') * (1 - low) + one(f'ManeTip{k}') * low
            return w * (1 - free) + (hang(a) * (1 - t) + hang(b) * t) * free
        out.append(ribbon(P, N, Q, [9, 6, 5][level], wide, lock, weigh, twist))
    for i, P, N, Q, w, wide, twist, lock in pieces('ogon', [150, 60, 24][level], [.5, .8, 1.3][level]):
        if P[-1, 1] > 9.6 or P[-1, 2] > 8: continue
        # Below the dock the hair hangs free, so shade it as a round tassel.
        axis = np.stack([np.zeros(len(P)), np.interp(-P[:, 2], [-11.5, -8, -3], [7.4, 7.7, 7.5]), P[:, 2]], -1)
        N = unit(P - axis + N * .25)
        def weigh(p, s, d, w=w):
            z = p[:, 2]
            a = smooth(-z, -11.2, -9.4)[:, None]
            b = smooth(-z, -8.8, -6.6)[:, None]
            c = smooth(-z, -5.8, -4)[:, None]
            hang = one('Tail1') * (1 - b) + (one('Tail2') * (1 - c) + one('Tail3') * c) * b
            return (w * (1 - a) + hang * a)
        out.append(ribbon(P, N, Q, [9, 6, 5][level], wide, lock, weigh, twist * 1.6, 0))
    for i, P, N, Q, w, wide, twist, lock in pieces('peciny', [420, 130, 0][level], [.2, .34, .5][level]):
        out.append(ribbon(P, N, Q, [4, 3, 3][level], wide, lock, lambda p, s, d, w=w: np.repeat(w[None], len(p), 0), twist * .5, .02))
    if level == 0:
        for P, N, Q in zip(D['rzesy_p'], D['rzesy_normal'], D['rzesy_near']):
            q = ribbon(P, N, Q, 3, .022, 0, lambda p, s, d: np.repeat(one('Head')[None], len(p), 0), 0, 0, 1)
            q['uv'][:] = (.77, .1)
            out.append(q)
    return out

def join(parts):
    size = np.cumsum([0] + [len(p['p']) for p in parts])
    o = {k: np.concatenate([p[k] for p in parts]) for k in ('p', 'n', 'uv', 'w')}
    o['f'] = np.concatenate([p['f'] + s for p, s in zip(parts, size)])
    order = np.argsort(-o['w'], axis=1)[:, :4]
    w = np.take_along_axis(o['w'], order, 1)
    w[w < .01] = 0
    w /= w.sum(1, keepdims=True)
    order[w == 0] = 0
    row = np.hstack([o['p'].round(5), o['n'].round(3), o['uv'].round(5)]).astype('f4')
    _, idx, rev = np.unique(row, axis=0, return_index=True, return_inverse=True)
    f = rev.ravel()[o['f']]
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    return dict(p=o['p'][idx].astype('f4'), n=unit(o['n'][idx]).astype('f4'), uv=o['uv'][idx].astype('f4'), j=order[idx].astype('u1'), w=w[idx].astype('f4'), f=f.astype('u4'))

# ------------------------------------------------------------ moving the rig
# Legs bend in the plane of travel, so they are solved there: f forward, u up.
def qx(a): return np.array([np.sin(a / 2), 0, 0, np.cos(a / 2)])
def euler(x, y, z):
    a, b, c = (np.array([np.sin(v / 2) if i == k else 0 for k in range(3)] + [np.cos(v / 2)]) for i, v in enumerate((x, y, z)))
    return mul(b, mul(a, c))
def mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
def inv(q): return q * [-1, -1, -1, 1]
def turn(q, v):
    t = 2 * np.cross(q[:3], v)
    return v + q[3] * t + np.cross(q[:3], t)
flat = lambda v: np.array([v[2], v[1]])
heading = lambda v: np.arctan2(v[..., 0], v[..., 1])
def spin(v, a):
    """Turn (forward, up) the way a rotation about +X does."""
    c, s = np.cos(a), np.sin(a)
    return np.stack([v[..., 0] * c + v[..., 1] * s, v[..., 1] * c - v[..., 0] * s], -1)
wrap = lambda a: np.arctan2(np.sin(a), np.cos(a))
toe = [game(E[k]) for k in ('DEF-kopytoprzod.L', 'DEF-kopytoprzod.R', 'DEF-t-palec.002.L', 'DEF-t-palec.002.R')]
for t in toe: t[1] = 0

LEGS = [[f'{n}{i}' for n in (['Shoulder', 'Arm', 'Knee', 'Cannon', 'Pastern', 'Hoof'] if i < 2 else ['Thigh', 'Shin', 'Cannon', 'Pastern', 'Hoof'])] for i in range(4)]
def two(a, c, l1, l2, bend):
    """Where the middle joint goes between a and c. bend is +1 for a joint that points forward."""
    v = c - a
    d = np.linalg.norm(v, axis=-1)
    k = np.clip(d, abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4)
    along_ = (l1 * l1 - l2 * l2 + k * k) / (2 * k)
    h = np.sqrt(np.maximum(0, l1 * l1 - along_ ** 2))
    u = v / d[..., None]
    side = np.stack([-u[..., 1], u[..., 0]], -1) * bend
    return a + u * along_[..., None] + side * h[..., None], d - k

def leg(i, hip, tip, hoof, pastern, swing=0):
    """Turn a toe position into the pitch of every bone, hip to hoof."""
    front = i < 2
    names = LEGS[i]
    p = [flat(at[n]) for n in names] + [flat(toe[i])]
    link = [b - a for a, b in zip(p, p[1:])]
    size = [np.linalg.norm(v) for v in link]
    rest = [heading(v) for v in link]
    coffin = tip - spin(link[-1], hoof)
    fetlock = coffin - spin(link[-2], pastern)
    reach = (fetlock - p[-3])[0]
    if front:
        s, a = np.meshgrid(np.linspace(-.4, .4, 81), np.linspace(-.75, .6, 109))
        point = hip + spin(link[0], s)
        elbow = point + spin(link[1], a)
        knee, miss = two(elbow, np.broadcast_to(fetlock, elbow.shape), size[2], size[3], 1)
        want = -.27 * reach / .4
        # A standing knee is all but locked. Only a lifted leg folds.
        d = np.linalg.norm(fetlock - elbow, axis=-1)
        slack = np.maximum(0, (size[2] + size[3]) * .999 - d) * (1 - swing)
        cost = 1.2 * (s - want) ** 2 + (a - want * .55 + .55 * swing * .4) ** 2 + 4e3 * miss ** 2 + 60 * slack ** 2
        k = np.unravel_index(np.argmin(cost), cost.shape)
        # Refine between the grid's steps so the motion stays smooth.
        w = np.exp(-(cost - cost[k]) * 900)
        w /= w.sum()
        sa, aa = (s * w).sum(), (a * w).sum()
        point = hip + spin(link[0], sa)
        elbow = point + spin(link[1], aa)
        knee, _ = two(elbow, fetlock, size[2], size[3], 1)
        angles = [sa, aa, wrap(heading(knee - elbow) - rest[2]), wrap(heading(fetlock - knee) - rest[3])]
    else:
        c = np.linspace(-1.3, 1.5, 561)
        hock = fetlock - spin(np.repeat(link[2][None], len(c), 0), c)
        stifle, miss = two(np.broadcast_to(hip, hock.shape), hock, size[0], size[1], 1)
        t = wrap(heading(stifle - hip) - rest[0])
        n = wrap(heading(hock - stifle) - rest[1])
        # Stifle and hock are tied together and fold as one.
        cost = (wrap(n - t) + wrap(c - n)) ** 2 + 4e3 * miss ** 2 + .12 * t ** 2
        k = np.argmin(cost)
        w = np.exp(-(cost - cost[k]) * 900)
        w /= w.sum()
        ca = (c * w).sum()
        hock = fetlock - spin(link[2], ca)
        stifle, _ = two(hip, hock, size[0], size[1], 1)
        angles = [wrap(heading(stifle - hip) - rest[0]), wrap(heading(hock - stifle) - rest[1]), ca]
    return dict(zip(names, angles + [pastern, hoof])), fetlock

def step(u, duty, travel, lift, front):
    """Toe path for one leg. u runs from landing, through stance, to the next landing."""
    if u < duty:
        s = u / duty
        off = smooth(s, .8, 1)
        load = np.sin(pi * np.clip(s / .85, 0, 1)) * .16
        return travel * (.5 - s), 0, .5 * off, -load + .32 * off, 0
    s = (u - duty) / (1 - duty)
    slope = -travel / duty * (1 - duty)
    h = lambda a, b, c, d: a * (2 * s ** 3 - 3 * s ** 2 + 1) + b * (s ** 3 - 2 * s ** 2 + s) + c * (3 * s ** 2 - 2 * s ** 3) + d * (s ** 3 - s ** 2)
    fwd = h(-travel / 2, slope * .55, travel / 2, slope * .4)
    up = lift * np.sin(pi * s ** .8) ** 1.25
    fold = np.sin(pi * np.clip(s * .9 + .1, 0, 1)) ** 1.2 * (1 - smooth(s, .55, 1))
    start = 1 - smooth(s, 0, .3)
    hoof = (1.25 if front else .95) * fold + .5 * start - .1 * smooth(s, .75, .95) * (1 - smooth(s, .95, 1))
    return fwd, up, hoof, .7 * fold + .32 * start, np.sin(pi * s)

CLIPS = dict(Idle=6, Walk=1.36, Trot=.74, Graze=7, Listen=4.5, Gallop=.56, Lie=8, Down=2.7, Up=2.2)
STRIDE = dict(Walk=1.32, Trot=2.25, Gallop=2.95)
ONCE = ('Down', 'Up')
# How far the trunk sinks to rest, and the pitch of each folded leg from hip to hoof.
SINK = .81
FOLD = [[.1, .15, -1.62, 1.5, 1.95, 2.0], [-1.12, .82, -1.42, -1.05, -.8]]
reported = {}
def sample(a, t):
    ph = t * 2 * pi
    v, u = np.sin(ph), np.cos(ph)
    wave = lambda k, o=0: np.sin(k * ph + o)
    r = {b: [0., 0., 0.] for b in bones}
    move = np.zeros(3)
    gait = a in STRIDE
    trot = a == 'Trot'
    run = a == 'Gallop'
    # Horses kneel first, and get up front end first.
    lie = dict(Lie=(1, 1), Down=(smooth(t, .05, .55), smooth(t, .42, .97)), Up=(1 - smooth(t, .03, .5), 1 - smooth(t, .36, .92))).get(a, (0, 0))
    # Feet first: toe offset, height, hoof and pastern pitch.
    feet = [(0, 0, 0, 0, 0)] * 4
    if gait:
        duty = .33 if run else .4 if trot else .64
        travel = STRIDE[a] * duty
        late = [.36, .49, 0, .11] if run else [0, .5, .5, 0] if trot else [.25, .75, 0, .5]
        feet = [step((t + 1 - late[i]) % 1, duty, travel, (.27 if run else .16 if trot else .1) if i < 2 else (.22 if run else .14 if trot else .075), i < 2) for i in range(4)]
    beat = 2 * ph
    if a == 'Walk':
        move = np.array([.012 * np.sin(ph - .4), -.03 + .011 * np.cos(beat + 2.2), 0])
        r['Chest'] = [.012 * np.sin(beat + .8), .022 * np.sin(ph + .3), .02 * np.sin(ph - .6)]
        r['Loin'] = [.01 * np.sin(beat), .035 * np.sin(ph + 2.4), .012 * v]
        r['Pelvis'] = [.022 * np.sin(beat + 1.9), .035 * np.sin(ph + 2.4), .045 * np.sin(ph + .5)]
        nod = .05 * np.sin(beat + 2.6)
        neck, head = .26 + nod, .02 - nod * .5
    elif trot:
        move = np.array([0, -.035 + .034 * np.cos(beat - .5), 0])
        r['Chest'] = [.012 * np.sin(beat), .012 * v, .012 * v]
        r['Loin'] = [.01 * np.cos(beat), .014 * v, 0]
        r['Pelvis'] = [.03 + .014 * np.sin(beat), .018 * v, .02 * u]
        nod = .018 * np.sin(beat + .6)
        neck, head = .02 + nod, -.02 - nod
    elif run:
        # The back rounds and the trunk rocks as the hind legs and forelegs take over.
        rock = np.sin(ph - .25)
        move = np.array([0, -.06 + .05 * np.cos(ph + 1.05), 0])
        r['Chest'] = [.075 * rock, 0, .015 * v]
        r['Loin'] = [-.1 * np.cos(ph - .5), 0, 0]
        r['Pelvis'] = [-.1 * np.cos(ph - .7), 0, 0]
        neck, head = .34 - .1 * np.sin(ph - .1), -.3 + .06 * np.sin(ph - .1)
    elif a in ('Lie', 'Down', 'Up'):
        front, back = lie
        breath = wave(2) if a == 'Lie' else 0
        # The trunk hangs between the shoulders and the hips.
        ahead, behind = .33, .69
        move = np.array([0, -SINK * (front * behind + back * ahead) / (ahead + behind) - .006 * (1 - front) + .006 * breath, .05 * front])
        tip = np.arctan2(SINK * (front - back), ahead + behind)
        r['Chest'] = [tip + .006 * breath, 0, .1 * back + .004 * breath]
        r['Pelvis'] = [-.05 * back, .06 * back, .06 * back]
        doze = (.5 - .5 * np.cos(ph)) if a == 'Lie' else 0
        effort = np.sin(pi * t) if a != 'Lie' else 0
        neck = .3 + .1 * back + .16 * doze - tip * .8 - (.22 * effort if a == 'Up' else 0)
        head = .06 + .1 * doze - tip * .2
        feet = [(0, 0, 0, 0, 0), (.02 * (1 - back), 0, 0, 0, 0), (0, 0, 0, 0, 0), (.1 if a == 'Down' and back < 1 else 0, 0, 0, 0, 0)]
    elif a == 'Graze':
        # One foreleg forward and the chest a little lower to reach the grass.
        move = np.array([0, STOOP[1], .02 + .008 * v])
        r['Chest'] = [STOOP[0], 0, .012 * v]
        r['Loin'] = [-.05, 0, 0]
        r['Pelvis'] = [-.05, 0, -.01 * v]
        feet = [(.36, 0, 0, 0, 0), (-.27, 0, .02, .05, 0), (-.03, 0, 0, 0, 0), (.09, 0, 0, 0, 0)]
        neck = head = 0
    else:
        shift = .5 - .5 * u
        move = np.array([.012 * v, -.006 + .003 * wave(2), 0])
        r['Chest'] = [.006 * wave(2), .006 * v, .008 * v]
        r['Pelvis'] = [0, 0, -.014 * v]
        if a == 'Idle':
            # A hind leg rests on its toe.
            feet = [(0, 0, 0, 0, 0), (.02, 0, 0, 0, 0), (0, 0, 0, 0, 0), (.1, 0, .52, .3, .6)]
            r['Pelvis'] = [0, 0, -.05 - .008 * v]
            neck, head = .3 + .035 * v, .06 + .03 * wave(1, 1)
        else: neck, head = -.13 + .02 * v, .1 + .02 * wave(2)
    if a == 'Graze':
        chew = wave(5)
        neck, head = GRAZE[0] + .012 * v, GRAZE[1] + .018 * chew
        shares, sway = BOW, .05 * v
    else: shares, sway = (.42, .28, .2, .1), dict(Idle=.05, Listen=.1, Lie=.07).get(a, .014) * v
    r['Chest'][0] += 0
    for i, s in enumerate(shares): r[f'Neck{i}'] = [neck * s, sway * s, sway * .3 * s]
    r['Head'] = [head, dict(Listen=.2, Idle=.06, Lie=.09).get(a, .02) * np.sin(ph + .5), .03 * v if a != 'Graze' else .05 * wave(1, .8)]
    # Ears turn on their own.
    flick = lambda c, w: np.exp(-((t - c) / w) ** 2)
    for i, s in enumerate((1, -1)):
        e = [0, 0, 0]
        if a == 'Idle': e = [-.12 - .22 * flick(.3 + .33 * i, .035), s * (.25 + .2 * flick(.7 - .2 * i, .08)), 0]
        elif a == 'Lie': e = [-.2 - .2 * flick(.25 + .4 * i, .03), s * (.4 + .3 * flick(.6 - .3 * i, .05)), 0]
        elif run: e = [-.75, s * .1, 0]
        elif a == 'Graze': e = [-.25 + .3 * flick(.4 + .3 * i, .04), s * (.45 + .5 * flick(.55 - .3 * i, .05)), 0]
        elif a == 'Listen': e = [.12, -s * .12 + .45 * s * flick(.35 + .3 * i, .07), 0]
        else: e = [-.1, s * (.2 + .12 * v), 0]
        r['Ear' + 'LR'[i]] = e
    q, where = {}, {}
    def place(b):
        p = parent[b]
        if p is None:
            q[b], where[b] = euler(*r[b]), at[b] + move
        else:
            q[b] = mul(q[p], euler(*r[b]))
            where[b] = where[p] + turn(q[p], at[b] - at[p])
    local = {}
    for b in bones[:bones.index('Shoulder0')]:
        place(b)
        # Loose hair answers to gravity more than to the neck it grows from.
        if b == 'Forelock' or b.startswith('Mane') or b in ('Tail1', 'Tail2', 'Tail3'):
            lag, pitch, roll, yaw = .55, 0, 0, 0
            if b.startswith('Tail'):
                k = int(b[-1])
                swish = np.sin(ph * (1 if gait else 2) - .75 * k)
                # A resting tail lies back along the ground.
                pitch += lie[1] * (.35, 1.0, 1.42)[k - 1]
                if a in ONCE: swish = 0
                if a in ('Idle', 'Graze', 'Lie'): swish = swish * (.35 + .9 * flick(.5, .16))
                amp = (.035 if run else .05 if trot else .045 if gait else .075) * k
                pitch = (.95 if run else .3 if trot else .06 if gait else 0) * (1.1 - .2 * k) + (.03 * np.sin(beat - .7 * k) if gait else 0)
                roll = amp * swish
            else:
                k = 0 if b == 'Forelock' else int(b[-1])
                tip = 'Tip' in b
                if gait:
                    pitch = (.62 if run else .2 if trot else .05) * (1.35 if tip else 1) + (.13 if run else .09 if trot else .035) * np.sin(beat - .5 * k - (1.0 if tip else 0))
                    roll = (.05 if trot else .035) * np.sin(ph - .4 * k - (.8 if tip else 0))
                else: roll = .016 * wave(2, -.6 * k - (.8 if tip else 0))
                pitch += .12 * sum(r[f'Neck{j}'][0] for j in range(4)) if a != 'Graze' else .1
                if a == 'Graze' or max(lie) > 0:
                    # The long locks fold where they meet the grass.
                    room = where[b][1] - .03
                    length = (3.6 if not tip else 4.6) * UNIT if b != 'Forelock' else 4.6 * UNIT
                    if room < length: roll -= np.arccos(np.clip(room / length, .04, 1)) * (1 if tip or b == 'Forelock' else .75)
            q[b] = euler(pitch, yaw, roll)
            local[b] = mul(inv(q[parent[b]]), q[b])
        else: local[b] = euler(*r[b])
    slip = 0
    for i in range(4):
        fwd, up, hoof, pastern, swing = feet[i]
        first = ('Shoulder' if i < 2 else 'Thigh') + str(i)
        up_ = parent[first]
        hip = where[up_] + turn(q[up_], at[first] - at[up_])
        base = flat(toe[i])
        # A tipped hoof stands on its toe, so the toe is the point that is placed.
        aim = np.array([base[0] + fwd, up])
        fold = float(lie[i // 2])
        # Forelegs tuck early. Hind hooves stay planted until the last moment.
        bent = float(smooth(fold, 0, .62) if i < 2 else smooth(fold, .66, 1))
        if bent == 1: pitches = dict.fromkeys(LEGS[i], 0)
        else: pitches, fetlock = leg(i, flat(hip), aim, hoof, pastern, swing)
        if fold:
            pitches = {b: (1 - bent) * x + bent * f for (b, x), f in zip(pitches.items(), FOLD[i // 2])}
        for b, angle in pitches.items():
            # Folded hind legs lie out to the sides.
            w = mul(euler(0, 0, fold * (.3 if i > 1 else .08) * (1 if i % 2 == 0 else -1)), qx(angle))
            local[b] = mul(inv(q[parent[b]]), w)
            q[b], where[b] = w, (hip if b == first else where[parent[b]] + turn(q[parent[b]], at[b] - at[parent[b]]))
        end = where[f'Hoof{i}'] + turn(q[f'Hoof{i}'], toe[i] - at[f'Hoof{i}'])
        if not fold: slip = max(slip, np.hypot(*(flat(end) - aim)))
    where['low'] = min(where[f'{n}{i}'][1] for i in range(4) for n in ('Cannon', 'Pastern', 'Hoof'))
    where['mouth'] = where['Head'] + turn(q['Head'], game((0, -10.25, 11.75)) - at['Head'])
    where['horn'] = where['Horn'] + turn(q['Horn'], game((0, -13.72, 17.16)) - at['Horn'])
    return local, move, where, slip

GRAZE = [1.6, .0]
STOOP = [.14, -.11]        # chest pitch and drop
BOW = (.46, .3, .18, .06)  # how the bend is shared along the neck
def reach_grass():
    """Bend the neck until the lips are in the grass with the face near upright."""
    best = None
    for neck in np.linspace(1.3, 2.7, 57):
        for head in np.linspace(-1.9, .3, 45):
            GRAZE[:] = neck, head
            c = CHAIN(neck, head)
            face = c['mouth'] - c['Head']
            lean = np.arctan2(face[2], -face[1])
            cost = 400 * (c['mouth'][1] - .035) ** 2 + .25 * (lean - .3) ** 2 + .02 * (neck - 1.5) ** 2
            if best is None or cost < best[0]: best = cost, neck, head, c['mouth'], lean
    GRAZE[:] = best[1:3]
    print('graze', [round(float(x), 3) for x in best[1:3]], 'lips', best[3].round(3), 'face', round(float(best[4]), 2))
def CHAIN(neck, head):
    a = {'Chest': (STOOP[0], at['Chest'] + [0, STOOP[1], .02])}
    prev = 'Chest'
    for b, s in [*zip(('Neck0', 'Neck1', 'Neck2', 'Neck3'), BOW), ('Head', None)]:
        ang, p = a[prev]
        a[b] = (ang + (neck * s if s else head), p + turn(qx(ang), at[b] - at[prev]))
        prev = b
    ang, p = a['Head']
    return dict(Head=p, mouth=p + turn(qx(ang), game((0, -10.25, 11.75)) - at['Head']))

# ------------------------------------------------------------- the GLB files
def build():
    images = atlas()
    lods = [join([body(l), horn(l), eye(0, *[(6, 18), (4, 10), (2, 6)][l]), eye(1, *[(6, 18), (4, 10), (2, 6)][l]), *hair(l)]) for l in range(3)]
    for l in lods: print('level', len(l['p']), 'points', len(l['f']), 'triangles')
    data = bytearray()
    g = dict(asset=dict(version='2.0', generator='Highlands creature workshop', copyright='Model by ikkiz (Blend Swap 72281), CC BY 3.0. Modified.'), buffers=[], bufferViews=[], accessors=[], nodes=[], scenes=[dict(nodes=[0, 1])], scene=0, animations=[], extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp'])
    def push(b):
        g['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=len(b)))
        data.extend(b)
        data.extend(bytes(-len(data) % 4))
        return len(g['bufferViews']) - 1
    def attr(a, kind, span=False):
        a = np.ascontiguousarray(a)
        acc = dict(bufferView=push(a.tobytes()), count=len(a), componentType={'f': 5126, 'I': 5125, 'H': 5123, 'B': 5121}[a.dtype.char], type=kind)
        if span: acc.update(min=a.reshape(len(a), -1).min(0).tolist(), max=a.reshape(len(a), -1).max(0).tolist())
        g['accessors'].append(acc)
        return len(g['accessors']) - 1
    m = lods[0]
    f = m['f'].ravel()
    g['meshes'] = [dict(name='unicorn', primitives=[dict(material=0, indices=attr(f.astype('u2') if len(m['p']) < 65536 else f, 'SCALAR'), attributes=dict(POSITION=attr(m['p'], 'VEC3', True), NORMAL=attr(m['n'], 'VEC3'), TEXCOORD_0=attr(m['uv'], 'VEC2'), JOINTS_0=attr(m['j'], 'VEC4'), WEIGHTS_0=attr(m['w'], 'VEC4')))])]
    g['nodes'].append(dict(name='unicorn', mesh=0, skin=0))
    ibm = []
    for b in bones:
        base = at[parent[b]] if parent[b] else np.zeros(3)
        g['nodes'].append(dict(name=b, translation=(at[b] - base).tolist()))
        if parent[b]: g['nodes'][index[parent[b]] + 1].setdefault('children', []).append(index[b] + 1)
        mat = np.eye(4, dtype='f4')
        mat[3, :3] = -at[b]
        ibm.append(mat)
    g['skins'] = [dict(joints=list(range(1, len(bones) + 1)), inverseBindMatrices=attr(np.array(ibm, 'f4'), 'MAT4'), skeleton=1)]
    reach_grass()
    for a, length in CLIPS.items():
        count = max(32, int(length * 14)) if a in STRIDE else int(length * (20 if a in ONCE else 12))
        ts = np.linspace(0, 1, count + 1)
        frames = [sample(a, t if a in ONCE else t % 1) for t in ts]
        time = attr((ts * length).astype('f4'), 'SCALAR', True)
        track = dict(name=a, channels=[], samplers=[])
        if a in STRIDE: track['extras'] = dict(stride=STRIDE[a])
        def add(b, path, values):
            track['channels'].append(dict(sampler=len(track['samplers']), target=dict(node=index[b] + 1, path=path)))
            track['samplers'].append(dict(input=time, output=attr(np.asarray(values, 'f4'), 'VEC4' if path == 'rotation' else 'VEC3')))
        jump = 0
        for b in bones:
            if b == 'Horn': continue
            qs = np.array([fr[0][b] for fr in frames])
            for i in range(1, len(qs)):
                if qs[i] @ qs[i - 1] < 0: qs[i] *= -1
            step_ = 2 * np.arccos(np.clip(np.abs((qs[1:] * qs[:-1]).sum(1)), 0, 1)).max()
            if step_ > jump: jump, worst = step_, b
            add(b, 'rotation', qs)
        add('Chest', 'translation', [at['Chest'] + fr[1] for fr in frames])
        g['animations'].append(track)
        print(a, count, 'keys, worst hoof miss %.1f mm,' % (1000 * max(fr[3] for fr in frames)), 'largest turn between keys %.2f' % jump, worst, 'joints %.2f' % min(fr[2]['low'] for fr in frames), 'lips %.2f' % min(fr[2]['mouth'][1] for fr in frames), 'horn tip', frames[0][2]['horn'].round(2))
    g['images'] = [dict(bufferView=push(b), mimeType='image/webp') for b in images]
    g['textures'] = [dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(3)]
    g['materials'] = [dict(name='Coat', doubleSided=True, alphaMode='MASK', alphaCutoff=.42, normalTexture=dict(index=1), occlusionTexture=dict(index=2), pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=2), metallicFactor=0, roughnessFactor=1))]
    g['buffers'] = [dict(byteLength=len(data))]
    meta = json.dumps(g, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    glb = struct.pack('<4s4I', b'glTF', 2, len(meta) + len(data) + 28, len(meta), 0x4E4F534A) + meta + struct.pack('<2I', len(data), 0x004E4942) + data
    Path('rigs/unicorn.glb').write_bytes(glb)
    Path('public/creatures/unicorn.glb.gz').write_bytes(gzip.compress(glb, 9, mtime=0))
    far = b''
    for l in lods[1:]:
        far += struct.pack('<2I', len(l['p']), l['f'].size) + b''.join(l[k].tobytes() for k in ('p', 'n', 'uv', 'j', 'w', 'f'))
    Path('public/creatures/unicorn.lod.gz').write_bytes(gzip.compress(far, 9, mtime=0))
    print('images', [len(i) // 1024 for i in images], 'KB, glb', len(glb) // 1024, 'KB')
if __name__ == '__main__': build()
