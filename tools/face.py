"""Give a cast member a face that moves: eyelids over real eyes, and a mouth.

Works in metres on the standing model. The outlines in the JSON are read off a
front view, in millimetres, along the painted lashes and between the lips.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

ramp = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))
MM = 0.001


class Skin:
    """A mesh whose edges can be split. Everything a point carries is blended."""
    def __init__(self, F, **data): self.F = F; self.data = {k: [np.asarray(v, float)] for k, v in data.items()}; self.n = len(data["P"])
    def get(self, k): self.data[k] = [np.concatenate(self.data[k])]; return self.data[k][0]
    def split(self, where):
        """where(edges) gives how far along each edge to cut, or nan."""
        F = self.F; E = np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2); lo, hi = E.min(1), E.max(1); key, back = np.unique(lo * (1 << 32) + hi, return_inverse=True); back = back.ravel()
        a, b = (key >> 32).astype(int), (key & 0xffffffff).astype(int); t = where(a, b); cut = np.flatnonzero(~np.isnan(t))
        if not len(cut): return False
        new = np.full(len(key), -1); new[cut] = self.n + np.arange(len(cut)); u = t[cut][:, None]
        for k in self.data: v = self.get(k); self.data[k].append(v[a[cut]] * (1 - u) + v[b[cut]] * u)
        self.n += len(cut); M = new[back].reshape(-1, 3); out = [F[(M < 0).all(1)]]
        for f, m in zip(F[(M >= 0).any(1)], M[(M >= 0).any(1)]):
            hit = [i for i in range(3) if m[i] >= 0]; a_, b_, c_ = f
            if len(hit) == 3: out.append([(a_, m[0], m[2]), (m[0], b_, m[1]), (m[2], m[1], c_), (m[0], m[1], m[2])])
            else:
                k = hit[0] if len(hit) == 1 else (3 - sum(hit) + 1) % 3; a_, b_, c_ = f[k], f[(k + 1) % 3], f[(k + 2) % 3]; ab, bc = m[k], m[(k + 1) % 3]
                out.append([(a_, ab, c_), (ab, b_, c_)] if len(hit) == 1 else [(ab, b_, bc), (a_, ab, bc), (a_, bc, c_)])
        self.F = np.concatenate([np.asarray(o, int).reshape(-1, 3) for o in out]); return True
    def refine(self, limit):
        for _ in range(6):
            P = self.get("P")
            def long(a, b): m = (P[a] + P[b]) / 2; return np.where(np.linalg.norm(P[a] - P[b], axis=1) > limit(m), 0.5, np.nan)
            if not self.split(long): break
    def slice(self, curve, area):
        """Cut along y = curve(x) inside an area. Points on the cut sit exactly on it."""
        P = self.get("P"); v = P[:, 1] - curve(P[:, 0]); close = np.abs(v) < 0.25 * MM; v[close] = 0; close &= area(P); P[close, 1] = curve(P[close, 0]); old = self.n
        def cross(a, b): return np.where((v[a] * v[b] < 0) & (area(P[a]) | area(P[b])), v[a] / np.where(v[a] == v[b], 1, v[a] - v[b]), np.nan)
        if self.split(cross): P = self.get("P"); P[old:, 1] = curve(P[old:, 0])


def patch(nx, ny, at):
    """A sheet of nx by ny cells. at(u, v), both from 0 to 1, gives the points."""
    u, v = (q.ravel() for q in np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, ny + 1))); i = (np.arange(ny)[:, None] * (nx + 1) + np.arange(nx)).ravel()
    return at(u, v), np.concatenate([np.c_[i, i + 1, i + nx + 2], np.c_[i, i + nx + 2, i + nx + 1]])


def face(who, F, P, N, UV, G, dye):
    skin = Skin(F, P=P, N=N, UV=UV, G=G, dye=dye); eyes = []
    for e in who["eyelids"]:
        U, L = (np.array(e[k], float) * MM for k in ("upper", "lower")); up, down = PchipInterpolator(*U.T), PchipInterpolator(*L.T); x0, x1 = U[0, 0], U[-1, 0]
        clip = lambda f, x0=x0, x1=x1: lambda x: f(np.clip(x, x0, x1)); c = np.array(e["iris"], float) * MM; out = np.sign(c[0]); z0, tilt, big = e["depth"] * MM, e["tilt"], e.get("big", 1)  # big: how much larger than life
        ball = lambda x, y, c=c, z0=z0, tilt=tilt, out=out, big=big: z0 + 12 * big * MM * (np.sqrt(np.maximum(0.05, 1 - ((x - c[0]) / (24 * big * MM)) ** 2 - ((y - c[1]) / (20 * big * MM)) ** 2)) - 1) - tilt * (x - c[0]) * out
        eyes.append(dict(up=clip(up), down=clip(down), x0=x0, x1=x1, c=c, ball=ball, big=big))
    lip = np.array(who["lips"], float) * MM; line = PchipInterpolator(*lip.T); lx0, lx1 = lip[0, 0], lip[-1, 0]; between = lambda x: line(np.clip(x, lx0, lx1)); mx, my = (lx0 + lx1) / 2, between((lx0 + lx1) / 2)
    front = who["front"] * MM
    def limit(m):
        size = np.full(len(m), 1.0); ahead = m[:, 2] > front
        for e in eyes:
            dx = np.maximum(np.maximum(e["x0"] - m[:, 0], m[:, 0] - e["x1"]), 0); dy = np.maximum(np.maximum(m[:, 1] - e["up"](m[:, 0]), e["down"](m[:, 0]) - m[:, 1]), 0); d = np.hypot(dx, dy)
            size = np.where(ahead & (d < 11 * MM), np.minimum(size, 1.7 * MM + 0.18 * d), size)
        d = np.hypot(np.maximum(np.abs(m[:, 0] - mx) - (lx1 - lx0) / 2, 0), np.abs(m[:, 1] - between(m[:, 0]))); return np.where(ahead & (d < 34 * MM), np.minimum(size, 2.2 * MM + 0.16 * d), size)
    skin.refine(limit)
    for e in eyes:
        area = lambda p, e=e: (p[:, 2] > front) & (p[:, 0] > e["x0"]) & (p[:, 0] < e["x1"]) & (np.abs(p[:, 1] - e["c"][1]) < 12 * e["big"] * MM)
        for k in ("up", "down"): skin.slice(e[k], area)
    here = lambda p: (p[:, 2] > front) & (p[:, 0] > lx0) & (p[:, 0] < lx1) & (np.abs(p[:, 1] - my) < 12 * MM)
    skin.slice(between, here)
    # Take out what was painted between the lids.
    P = skin.get("P"); F = skin.F; m = P[F].mean(1); keep = np.ones(len(F), bool)
    for e in eyes: keep &= ~((m[:, 2] > front) & (m[:, 0] > e["x0"]) & (m[:, 0] < e["x1"]) & (m[:, 1] < e["up"](m[:, 0])) & (m[:, 1] > e["down"](m[:, 0])))
    F = F[keep]; m = m[keep]
    # Part the lips: points on the line are doubled, one for each lip.
    on = here(P) & (np.abs(P[:, 1] - between(P[:, 0])) < 0.09 * MM) & (P[:, 0] > lx0 + 0.6 * MM) & (P[:, 0] < lx1 - 0.6 * MM); under = m[:, 1] < between(m[:, 0]); twin = np.arange(len(P)); pick = np.flatnonzero(on); twin[pick] = len(P) + np.arange(len(pick))
    F = np.where(under[:, None], twin[F], F); data = {k: np.r_[skin.get(k), skin.get(k)[pick]] for k in skin.data}; P = data["P"]; N = data["N"]; n = len(P); upper, lower = pick, twin[pick]
    # ---- lids
    x, y, z = P.T; ahead = z > front; blink = np.zeros_like(P); rims = []
    for e in eyes:
        up, down = e["up"](x), e["down"](x); wide = np.maximum(np.maximum(e["x0"] - x, x - e["x1"]), 0); above, below = y - up, down - y; d = np.hypot(wide, np.maximum(np.maximum(above, below), 0)); near = ahead & (d < 16 * MM) & (z > e["ball"](x, y) - who.get("deep", 999) * MM)  # and not the hood behind the face
        # The skin settles against the eye behind it.
        P[near, 2] += ((e["ball"](x, y) + 0.9 * MM - z) * np.exp(-(d / (4.5 * MM)) ** 2))[near]; z = P[:, 2]
        gap = up - down; shut = down + 0.16 * gap; u = near & (above >= -0.1 * MM) & (wide <= 0); w = 1 - ramp(0, 10 * MM, above); y1 = y - (up - shut - 0.1 * MM) * w * (gap > 0)
        blink[u, 1] += (y1 - y)[u]; blink[u, 2] += (np.maximum((1 - w) * z + w * (e["ball"](x, y1) + 1.0 * MM), np.where(above < 7 * MM, e["ball"](x, y1) + 0.9 * MM, -1)) - z)[u]
        l = near & (below >= -0.1 * MM) & (wide <= 0) & ~u; w = 1 - ramp(0, 6 * MM, below); y1 = y + 0.16 * gap * w; blink[l, 1] += (y1 - y)[l]; blink[l, 2] += (w * (e["ball"](x, y1) - e["ball"](x, y)))[l]
        edge = np.flatnonzero(near & (np.minimum(np.abs(above), np.abs(below)) < 0.09 * MM) & (x > e["x0"] - 0.3 * MM) & (x < e["x1"] + 0.3 * MM)); rims.append(edge)
    # ---- jaw: a smooth field between what the chin does and what stays put
    pairs = cKDTree(P).query_pairs(6e-6, output_type="ndarray"); W_ = connected_components(coo_matrix((np.ones(len(pairs)), pairs.T), (len(P), len(P))), False)[1].astype(int); W_[lower] = W_.max() + 1 + np.arange(len(lower)); W_ = np.unique(W_, return_inverse=True)[1].ravel(); c = W_.max() + 1; Q = np.zeros((c, 3)); Q[W_] = P; f = W_[F]
    e_ = np.r_[f[:, :2], f[:, 1:], f[:, ::2]]; A = coo_matrix((np.ones(2 * len(e_)), (np.r_[e_[:, 0], e_[:, 1]], np.r_[e_[:, 1], e_[:, 0]])), (c, c)).tocsr(); A.data[:] = 1; A = diags(1 / np.maximum(1, np.asarray(A.sum(1)).ravel())) @ A
    bow = lambda x: np.maximum(0, 1 - ((x - mx) / ((lx1 - lx0) / 2)) ** 2) ** 0.6; chin = who["chinline"] * MM; X, Y, Z = Q.T
    fix = np.zeros(c, bool); val = np.zeros(c); a = (Y > my + 17 * MM) | (Y < chin - 38 * MM) | (np.abs(X - mx) > 60 * MM) | (Z < front - 55 * MM); fix |= a
    a = (np.abs(X - mx) < 20 * MM) & (Y < my - 15 * MM) & (Y > chin + 1 * MM) & (Z > front); fix |= a; val[a] = 1
    fix[W_[upper]] = fix[W_[lower]] = True; val[W_[upper]] = -0.1 * bow(P[upper, 0]); val[W_[lower]] = bow(P[lower, 0])
    free = np.flatnonzero(~fix); I = diags(np.ones(c)).tocsr(); K = (I * (1 + 1e-7) - A).tocsr(); val[free] = spsolve(K[free][:, free].tocsc(), -K[free][:, fix] @ val[fix])
    hinge = np.array([0, who["hinge"][0], who["hinge"][1]]) * MM; swing = np.radians(8)
    drop = lambda p: np.c_[np.zeros(len(p)), -(p[:, 2] - hinge[2]) * swing, (p[:, 1] - hinge[1]) * swing]
    open_ = drop(P) * val[W_][:, None]
    # ---- the inner edge of lids and lips, so that no gap shows
    extra = {k: [data[k]] for k in data}; B, O, faces, n = [blink], [open_], [F], len(P)
    e_ = np.r_[F[:, :2], F[:, 1:], F[:, 2::-2]]; code = np.minimum(e_[:, 0], e_[:, 1]) * (1 << 32) + np.maximum(e_[:, 0], e_[:, 1]); _, first, times = np.unique(code, return_index=True, return_counts=True); lone = e_[first[times == 1]]
    for ring, back, spread in [(r, 3.0, 0) for r in rims] + [(upper, 7.0, 0.8), (lower, 7.0, -0.8)]:
        inside = np.isin(lone, np.r_[ring] if spread == 0 else np.r_[ring, np.flatnonzero(here(P))]).all(1) & np.isin(lone, ring).any(1); s = lone[inside]; idx, inv = np.unique(s, return_inverse=True); inv = inv.reshape(-1, 2) + n
        for k in data: v = data[k][idx].copy(); extra[k].append(v)
        extra["P"][-1][:, 2] -= back * MM; extra["P"][-1][:, 1] += spread * MM
        if spread: extra["dye"][-1][:] = [255, 0, 0, 255]  # tie and lining at once: the inside of the mouth
        B.append(blink[idx]); O.append(open_[idx]); faces.append(np.r_[np.c_[s[:, 0], s[:, 1], inv[:, 1]], np.c_[s[:, 0], inv[:, 1], inv[:, 0]]]); n += len(idx)
    out = {k: np.concatenate(v) for k, v in extra.items()}; out |= {"F": np.concatenate(faces), "blink": np.concatenate(B), "open": np.concatenate(O)}
    # ---- eyes: a shallow dome each. The picture is laid on by distance from the iris.
    EP, EU, EC, EF, n = [], [], [], [], 0
    for e in eyes:
        def at(u, v, e=e): xx = e["x0"] - 2 * MM + (e["x1"] - e["x0"] + 4 * MM) * u; a, b = e["down"](xx) - 3 * MM, e["up"](xx) + 3 * MM; yy = a + (b - a) * v; return np.c_[xx, yy, e["ball"](xx, yy)]
        p, f = patch(28, 16, at); EP.append(p); EU.append((p[:, :2] - e["c"]) / MM / e["big"]); lid = e["up"](p[:, 0]) - p[:, 1]; side = np.minimum(p[:, 0] - e["x0"], e["x1"] - p[:, 0])
        EC.append(np.clip(0.42 + 0.58 * ramp(-0.5 * MM, 3.6 * MM, lid), 0, 1) * (0.62 + 0.38 * ramp(0, 6 * MM, side)) * (0.8 + 0.2 * ramp(0, 2 * MM, p[:, 1] - e["down"](p[:, 0])))); EF.append(f + n); n += len(p)
    if not eyes: EP, EU, EC, EF = [np.repeat([[0, my, 0]], 3, 0)], [np.zeros((3, 2))], [np.ones(3)], [np.array([[0, 1, 2]])]  # painted ones
    out["eyes"] = dict(P=np.concatenate(EP), UV=np.concatenate(EU), C=np.concatenate(EC), F=np.concatenate(EF))
    # ---- mouth: a dark hollow, two rows of teeth and a tongue
    T = dict(P=[], C=[], F=[], open=[], tongue=[]); n = 0; lipz = who["lipfront"] * MM
    def part(p, f, colour, jaw, lift=None):
        nonlocal n; T["P"].append(p); T["C"].append(np.broadcast_to(colour, (len(p), 3)).astype(float)); T["F"].append(f + n); T["open"].append(drop(p) * jaw); T["tongue"].append(np.zeros_like(p) if lift is None else lift); n += len(p)
    def hollow(u, v): a, b = (u - 0.5) * np.pi, (v - 0.5) * np.pi; return np.c_[mx + who.get("cavity", 28.5) * MM * np.sin(a), my - 5 * MM + who.get("hollow", 17) * MM * np.sin(b) * np.maximum(0.25, np.cos(a)) ** 0.4, lipz - 10 * MM - 38 * MM * np.cos(a) * np.cos(b) - 7.5 * MM * np.sin(a) ** 2]
    p, f = patch(16, 12, hollow); part(p, f, np.c_[0.13 - 0.1 * ramp(0, 30 * MM, lipz - 14 * MM - p[:, 2])] * [1, 0.24, 0.24], (1 - ramp(my - 14 * MM, my - 2 * MM, p[:, 1]))[:, None])
    arch = lambda x: lipz - 7.5 * MM - 30 * x ** 2
    for top in (True, False):
        widths = np.array([4.2, 3.6, 4.0, 3.6, 3.6] if top else [2.9, 3.1, 3.6, 3.5, 3.5]) * MM; start = np.r_[0, np.cumsum(widths * 1.9)]
        for s in (1, -1):
            for i, w in enumerate(widths * 1.9):
                a, b = start[i] + 0.12 * MM, start[i] + w - 0.12 * MM; h = [8.6, 7.8, 8.6, 7.4, 7][i] * MM if top else 7 * MM; edge = (my - (1.6 + who.get("teeth", 0)) * MM + [0, 0.7, 0.1, 0.8, 1][i] * MM) if top else my - 3.4 * MM
                def tooth(u, v):
                    xx = a + (b - a) * u; r = np.minimum(1, 4 * u * (1 - u) * 1.6) ** 0.35; yy = edge + (1 - v) * h if top else edge - (1 - v) * h; yy = yy + (1 if top else -1) * (1 - r) * v * 1.1 * MM
                    return np.c_[mx + s * xx, yy, arch(xx) - (0 if top else 4 * MM) - (1 - np.sin(np.pi * u) ** 0.5) * 1.1 * MM - (v ** 6) * 0.5 * MM]
                p, f = patch(6, 5, tooth); shade = 0.62 * (1 - 0.55 * ramp(0, 20 * MM, np.abs(p[:, 0] - mx))); part(p, f, shade[:, None] * [1, 0.95, 0.86], 0 if top else 1)
    def tongue(u, v):
        a, b = u * 2 * np.pi, v * np.pi; r = np.sin(b) ** 0.7; along = -np.cos(b); xx = 17.5 * MM * r * np.cos(a); return np.c_[mx + xx, my - 11 * MM + 4.5 * MM * r * np.sin(a) - 1.4 * MM * np.exp(-(xx / (3.5 * MM)) ** 2) * (np.sin(a) > 0) * r - 2 * MM * (along > 0) * along ** 2, lipz - 40 * MM + 25 * MM * along]
    p, f = patch(22, 16, tongue); k = ramp(-0.4, 1, (p[:, 2] - (lipz - 37 * MM)) / (25 * MM)); part(p, f, np.c_[0.2 - 0.12 * ramp(10 * MM, 45 * MM, lipz - p[:, 2])] * [1, 0.3, 0.3], 1, np.c_[0 * k, 4.5 * MM * k, 1.5 * MM * k])
    out["mouth"] = {k: np.concatenate(v) for k, v in T.items()}
    print("face: points", len(P), "to", len(out["P"]), "triangles", len(out["F"]), "rims", [len(r) for r in rims], "lips", len(upper), "widest", (out["blink"][:, 1].min() / MM).round(1), (out["open"][:, 1].min() / MM).round(1)); return out
