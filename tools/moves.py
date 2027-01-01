"""Gathers the movements everybody can share into public/people/moves.glb.

  python3 -I tools/moves.py AnimationLibrary_Godot_Standard.gltf UAL2_Standard.glb public/people/moves.glb

Both files are Quaternius' Universal Animation Library, 1 and 2 (CC0). Their two
skeletons differ, so each movement is first turned into how far every joint has
turned from rest, and then put on one plain skeleton that stands with no joint
turned at all, as the game's people do. src/moves.js fits it to each of them.
"""
import json, os, struct, sys
import numpy as np

FPS = 20
unit = lambda v: v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))
def mul(a, b):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float)); ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
inv = lambda q: np.asarray(q, float) * [-1, -1, -1, 1]
def rot(q, v):
    q = np.asarray(q, float); u, w = q[..., :3], q[..., 3:]; t = 2 * np.cross(u, v); return v + w * t + np.cross(u, t)
def between(a, b):
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float)); return unit(np.r_[np.cross(a, b), 1 + a @ b])

NAMES = ["Hips", "Spine1", "Spine2", "Chest", "Neck", "Head"]; PARENT = {"Hips": None, "Spine1": "Hips", "Spine2": "Spine1", "Chest": "Spine2", "Neck": "Chest", "Head": "Neck"}
FIRST = {"Hips": "DEF-hips", "Spine1": "DEF-spine.001", "Spine2": "DEF-spine.002", "Chest": "DEF-spine.003", "Neck": "DEF-neck", "Head": "DEF-head"}
SECOND = {"Hips": "pelvis", "Spine1": "spine_01", "Spine2": "spine_02", "Chest": "spine_03", "Neck": "neck_01", "Head": "Head"}
LIMBS = [("Clavicle", "Chest", "shoulder", "clavicle"), ("Arm", "Clavicle", "upper_arm", "upperarm"), ("Forearm", "Arm", "forearm", "lowerarm"), ("Hand", "Forearm", "hand", "hand"), ("Fingers", "Hand", "f_middle.01", "middle_01"), ("Tips", "Fingers", "f_middle.02", "middle_02"), ("Thumb", "Hand", "thumb.02", "thumb_02"),
         ("Thigh", "Hips", "thigh", "thigh"), ("Shin", "Thigh", "shin", "calf"), ("Foot", "Shin", "foot", "foot"), ("Toe", "Foot", "toe", "ball")]
NEXT = {}
for s in "LR":
    for n, p, a, b in LIMBS: NAMES.append(n + s); PARENT[n + s] = p if p in ("Chest", "Hips") else p + s; FIRST[n + s] = f"DEF-{a}.{s}"; SECOND[n + s] = f"{b}_{s.lower()}"
    NEXT |= {"Arm" + s: "Forearm" + s, "Forearm" + s: "Hand" + s, "Hand" + s: "Fingers" + s, "Fingers" + s: "Tips" + s, "Thigh" + s: "Shin" + s, "Shin" + s: "Foot" + s}

class Library:
    def __init__(self, path, names):
        b = open(path, "rb").read()
        if b[:4] == b"glTF": n = struct.unpack("<I", b[12:16])[0]; self.g = json.loads(b[20:20 + n]); self.b = b[28 + n:]
        else: self.g = json.loads(b); self.b = open(os.path.join(os.path.dirname(path), self.g["buffers"][0]["uri"]), "rb").read()
        nodes = self.nodes = self.g["nodes"]; self.up = {c: i for i, n in enumerate(nodes) for c in n.get("children", [])}; find = {n.get("name"): i for i, n in enumerate(nodes)}
        self.map = {a: find[b] for a, b in names.items()}; self.clips = {a["name"]: a for a in self.g["animations"]}
        w = self.pose(None, np.zeros(1)); self.rp = {n: w[i][0][0] for n, i in self.map.items()}; self.rq = {n: w[i][1][0] for n, i in self.map.items()}
    def read(self, i):
        a = self.g["accessors"][i]; v = self.g["bufferViews"][a["bufferView"]]; t = {5126: "<f4", 5122: "<i2", 5120: "<i1"}[a["componentType"]]; m = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
        x = np.frombuffer(self.b, t, a["count"] * m, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, m).astype(float)
        return x / {"<i2": 32767, "<i1": 127}[t] if a.get("normalized") else x
    def pose(self, clip, times):
        local = {i: [np.repeat([n.get("translation", [0, 0, 0])], len(times), 0).astype(float), np.repeat([n.get("rotation", [0, 0, 0, 1])], len(times), 0).astype(float)] for i, n in enumerate(self.nodes)}; scale = {i: np.array(n.get("scale", [1, 1, 1]), float) for i, n in enumerate(self.nodes)}
        for c in clip["channels"] if clip else []:
            path, s = c["target"]["path"], clip["samplers"][c["sampler"]]
            if path == "scale" or c["target"]["node"] not in local: continue
            x, y = self.read(s["input"]).ravel(), self.read(s["output"]); i = np.clip(np.searchsorted(x, times, "right") - 1, 0, max(0, len(x) - 2)); j = np.minimum(i + 1, len(x) - 1); k = np.clip((times - x[i]) / np.maximum(1e-9, x[j] - x[i]), 0, 1)[:, None]
            a, b = y[i], y[j]
            if path == "rotation": b = np.where((a * b).sum(1, keepdims=True) < 0, -b, b); v = unit(a + (b - a) * k)
            else: v = a + (b - a) * k
            local[c["target"]["node"]][path == "rotation"] = v
        world = {}
        def solve(i):
            if i not in world:
                t, q = local[i]
                if i in self.up: pt, pq, ps = solve(self.up[i]); world[i] = (pt + rot(pq, t * ps), mul(pq, q), ps * scale[i])
                else: world[i] = (t, q, scale[i])
            return world[i]
        for i in self.map.values(): solve(i)
        return world
    def long(self, name): return max(self.read(s["input"]).max() for s in self.clips[name]["samplers"])

one, two = Library(sys.argv[1], FIRST), Library(sys.argv[2], SECOND)
REST = one.rp; legs = lambda p: sum(np.linalg.norm(p[b] - p[a]) for a, b in (("ThighL", "ShinL"), ("ShinL", "FootL")))
# What the game calls it, where it comes from, and its name there.
WANTED = [("Fold", two, "Idle_FoldArms_Loop"), ("Yes", two, "Yes"), ("No", two, "Idle_No_Loop"), ("Lantern", two, "Idle_Lantern_Loop"), ("Lean", two, "Idle_Rail_Loop"), ("Call", two, "Idle_Rail_Call"), ("Carry", two, "Walk_Carry_Loop"),
          ("Plant", two, "Farm_PlantSeed"), ("Sprinkle", two, "Farm_Watering"), ("Gather", two, "Farm_Harvest"), ("Chop", two, "TreeChopping_Loop"), ("Blown", two, "Hit_Knockback"), ("Rise", two, "LayToIdle"),
          ("Cast", one, [("Spell_Simple_Enter", 1), ("Spell_Simple_Idle_Loop", 0.3), ("Spell_Simple_Shoot", 1), ("Spell_Simple_Exit", 1)]), ("Formal", one, "Walk_Formal_Loop"), ("Take", one, "PickUp_Table"), ("Handle", one, "Interact")]
# These are done with the left hand there. Here the wand is in the right.
MIRRORED = {"Cast"}
buffer, views, accessors, animations = bytearray(), [], [], []
def put(a, kind, bounds=False, normalized=False):
    while len(buffer) % 4: buffer.append(0)
    a = np.ascontiguousarray(a); views.append({"buffer": 0, "byteOffset": len(buffer), "byteLength": a.nbytes}); buffer.extend(a.tobytes())
    accessors.append({"bufferView": len(views) - 1, "componentType": {"float32": 5126, "int16": 5122}[a.dtype.name], "count": len(a), "type": kind} | ({"normalized": True} if normalized else {}) | ({"min": [float(a.min())], "max": [float(a.max())]} if bounds else {})); return len(accessors) - 1
for name, lib, source in WANTED:
    size = legs(REST) / legs(lib.rp); world = {n: [] for n in NAMES}; hips, at = [], 0
    for part, share in source if isinstance(source, list) else [(source, 1)]:
        length = lib.long(part) * share; frames = max(2, int(round(length * FPS))); t = np.linspace(0, length, frames + 1); t = t if part == source else t[:-1]; w = lib.pose(lib.clips[part], t)
        for n, i in lib.map.items():
            m = "Fingers" + n[-1] if n[:-1] == "Tips" else "Hand" + n[-1] if n[:-1] == "Thumb" else n
            fix = between(REST[NEXT[m]] - REST[m], lib.rp[NEXT[m]] - lib.rp[m]) if m in NEXT else [0, 0, 0, 1.0]
            world[n].append(mul(mul(w[i][1], inv(lib.rq[n])), fix))
        hips.append(REST["Hips"] + (w[lib.map["Hips"]][0] - lib.rp["Hips"]) * size)
    world = {n: np.concatenate(q) for n, q in world.items()}; hips = np.concatenate(hips); times = np.arange(len(hips)) * (length / frames if not isinstance(source, list) else 1 / FPS); length = times[-1]
    if name in MIRRORED:
        other = lambda n: n[:-1] + {"L": "R", "R": "L"}[n[-1]] if n[-1] in "LR" else n
        world = {n: world[other(n)] * [1, -1, -1, 1] for n in NAMES}; hips = hips * [-1, 1, 1]
    clock = put(times.astype("f4"), "SCALAR", True); samplers, channels = [], []
    for k, n in enumerate(NAMES):
        q = mul(inv(world[PARENT[n]]), world[n]) if PARENT[n] else world[n].copy(); q = unit(q)
        for f in range(1, len(q)):
            if q[f] @ q[f - 1] < 0: q[f] *= -1
        samplers.append({"input": clock, "output": put(np.round(q * 32767).astype("i2"), "VEC4", normalized=True), "interpolation": "LINEAR"}); channels.append({"sampler": len(samplers) - 1, "target": {"node": k, "path": "rotation"}})
    hips = REST["Hips"] + (w[lib.map["Hips"]][0] - lib.rp["Hips"]) * size
    samplers.append({"input": clock, "output": put(hips.astype("f4"), "VEC3"), "interpolation": "LINEAR"}); channels.append({"sampler": len(samplers) - 1, "target": {"node": 0, "path": "translation"}})
    animations.append({"name": name, "samplers": samplers, "channels": channels}); print(f"{name:9}{length:5.2f} s  hips {hips[:, 1].min():.2f} to {hips[:, 1].max():.2f}")
nodes = [{"name": n, "translation": (REST[n] - (REST[PARENT[n]] if PARENT[n] else 0)).tolist()} | ({"children": [NAMES.index(c) for c in NAMES if PARENT[c] == n]} if n in PARENT.values() else {}) for n in NAMES]
while len(buffer) % 4: buffer.append(0)
out = {"asset": {"version": "2.0", "generator": "tools/moves.py", "extras": {"animation": "Quaternius Universal Animation Library 1 and 2, CC0"}}, "extensionsUsed": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": [0]}], "nodes": nodes, "animations": animations, "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(buffer)}]}
text = json.dumps(out, separators=(",", ":")).encode(); text += b" " * (-len(text) % 4)
open(sys.argv[3], "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(buffer)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(buffer), b"BIN\0") + bytes(buffer)); print(os.path.getsize(sys.argv[3]) // 1024, "KB")
