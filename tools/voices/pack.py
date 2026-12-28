"""Turn the recordings from speak.py into what the game loads.

  python3 tools/voices/pack.py WORK_FOLDER [person ...]

With names, only those are made again and the rest is left as it was.

One sound file for each person, with a list of what is said where (src/voices.json),
and three loops of many voices at once: a full hall, a village street and a classroom.
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
work, *only = sys.argv[1:]; here = os.path.dirname(os.path.abspath(__file__)); root = here + "/../.."; out = root + "/public/voices"; os.makedirs(out, exist_ok=True)
R = 24000; rng = np.random.default_rng(5); lines = json.load(open(here + "/lines.json")); index, said = {}, {}
if only: index = json.load(open(root + "/src/voices.json"))
def pitched(path, k):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-af", f"asetrate={int(R * k)},aresample={R},atempo={1 / k:.4f},highpass=f=70", "-f", "f32le", "-ac", "1", "-"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, "<f4").copy(); loud = np.where(np.abs(a) > .012)[0]; a = a[max(0, loud[0] - 700):loud[-1] + 2600]; n = 500; a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
    return a * (.11 / np.sqrt(np.mean(a[np.abs(a) > .01] ** 2)))
def save(name, a, rate):
    a = np.tanh(a * 1.1); sf.write(f"{work}/_.wav", a, R); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{work}/_.wav", "-ac", "1", "-b:a", rate, "-map_metadata", "-1", f"{out}/{name}.mp3"], check=True)
for who, spec in lines.items():
    if only and who not in only: continue
    at, parts, index[who], said[who] = 0.25, [np.zeros(R // 4)], {}, []
    for kind, all_ in spec.items():
        if not isinstance(all_, list): continue
        index[who][kind] = []
        for i, text in enumerate(all_):
            a = pitched(f"{work}/{who}.{kind}.{i}.wav", spec["pitch"]); said[who].append(a); index[who][kind].append([round(at, 3), round(len(a) / R, 3), text]); parts += [a, np.zeros(R // 4)]; at += len(a) / R + .25
    save(who, np.concatenate(parts), "40k")

# ---- a young mandrake: a very cross baby with something of a rusty hinge about it
def cry(long, pitch, seed):
    g = np.random.default_rng(seed); n = int(R * long); t = np.arange(n) / R; f = np.zeros(n); loud = np.zeros(n); at = 0.0
    while at < long - .25:  # one breath after another, each rising, holding and breaking
        d = min(g.uniform(.55, .95), long - at); i, j = int(at * R), min(n, int((at + d) * R)); u = np.linspace(0, 1, j - i)
        f[i:j] = pitch * (0.72 + .42 * np.sin(np.pi * np.minimum(1, u * 1.25)) ** .7 - .22 * np.maximum(0, u - .75) * 4) * g.uniform(.94, 1.08)
        loud[i:j] = np.minimum(1, u * 14) * np.minimum(1, (1 - u) * 6) * g.uniform(.8, 1); at += d + g.uniform(.05, .12)
    f *= 1 + .025 * np.sin(2 * np.pi * 7.5 * t) + .012 * np.interp(t, np.arange(0, long + .02, .012), g.standard_normal(int(long / .012) + 3)[:len(np.arange(0, long + .02, .012))])
    ph = np.cumsum(f) / R; a = 2 * (ph % 1) - 1; a += .5 * (2 * ((ph * .5) % 1) - 1) * np.clip(np.sin(2 * np.pi * .9 * t + seed), 0, 1) + .16 * g.standard_normal(n)
    F = np.fft.rfftfreq(n, 1 / R); shape = sum(k / (1 + ((F - c) / w) ** 2) for c, w, k in [(1050, 170, 1), (1750, 220, .8), (3300, 380, .55), (4600, 500, .25)]) + .04
    a = np.fft.irfft(np.fft.rfft(a) * shape * (F > 200) * (F < 8000), n) * loud; return a * .1 / np.sqrt(np.mean(a ** 2))
if not only or "mandrake" in only:
    at, parts, index["mandrake"] = .25, [np.zeros(R // 4)], {"cry": []}
    for i, (long, pitch) in enumerate([(3.0, 520), (3.4, 610), (2.8, 470), (3.2, 560)]):
        a = cry(long, pitch, i + 1); index["mandrake"]["cry"].append([round(at, 3), long, "Waaah!"]); parts += [a, np.zeros(R // 4)]; at += len(a) / R + .25
    save("mandrake", np.concatenate(parts), "48k")
json.dump(index, open(root + "/src/voices.json", "w"), ensure_ascii=False, separators=(",", ":"))
if only: sys.exit()

# ---- many voices at once, as a loop without a seam
def crowd(name, seconds, count, who, low, echo, wet, laughs=0):
    n = seconds * R; bed = np.zeros(n); pool = [a for w in who for a in said[w]]
    for i in range(count + laughs):
        a = pool[rng.integers(len(pool))]; k = rng.uniform(.9, 1.14); a = np.interp(np.arange(0, len(a) - 1, k), np.arange(len(a)), a)
        if i >= count:  # laughter: one short syllable, over and over, falling
            v = a[2400:2400 + int(R * .1)] * np.hanning(int(R * .1)); m = rng.integers(4, 8); a = np.zeros(int(R * .19 * (m + 1)))
            for j in range(m): q = np.interp(np.linspace(0, len(v) - 1, int(len(v) * (1 + j * .03))), np.arange(len(v)), v); s = int(R * .19 * j); a[s:s + len(q)] += q * 1.6 * .88 ** j
        at = rng.integers(n); far = rng.uniform(.25, 1) ** 1.6; ix = (at + np.arange(len(a))) % n; bed[ix] += a * far
    # Room and distance, worked out round the loop so that the end runs into the start.
    f = np.fft.rfftfreq(n, 1 / R); tail = np.zeros(n); L = int(R * echo * 3); tail[:L] = rng.standard_normal(L) * np.exp(-np.arange(L) / (R * echo)); tail /= np.sqrt((tail ** 2).sum())
    dry = np.fft.rfft(bed); both = dry * (1 - wet) + dry * np.fft.rfft(tail) * wet; a = np.fft.irfft(both / (1 + (f / low) ** 2) * (f > 90), n); a *= .13 / np.sqrt(np.mean(a ** 2))
    # A little of the start again after the end: the game fades across it.
    save(name, np.r_[a, a[:R]], "48k")
young = ["girl", "boy", "girl2", "boy2"]; town = ["shopkeeper", "granny", "villager"]
crowd("hall", 24, 170, young + ["marrowby"], 2300, .5, .55, 14); crowd("street", 24, 34, young + town + town, 2900, .16, .35, 10); crowd("class", 20, 22, young, 1500, .25, .5, 2)
print({w: len(v) for w, v in said.items()}, sum(os.path.getsize(f"{out}/{f}") for f in os.listdir(out)) // 1024, "KB")
