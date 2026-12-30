"""Slim a Meshy GLB for the game: levels of detail, small JPEG textures, metres, and bones if it needs them.

  python3 -I tools/furnish.py KIND MODEL.glb public/castle/KIND.glb

KIND is one of those below. Needs numpy and Pillow, and node for the simplifying.
Each level of detail is a mesh named L0, L1 and so on, with one material.
"""
import io, json, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# pictured: the coarsest level has a small picture of its own, copied from the whole model. size: metres along `axis`. base: whether it stands on the ground or is measured from its middle.
KINDS = {
    "platter": dict(size=0.36, axis=0, levels=[5000, 1300, 520], picture=1024),
    "breakfast": dict(size=0.42, axis=0, levels=[6000, 1500, 600], picture=1024),
    "pancakes": dict(size=0.34, axis=0, levels=[5000, 1200, 480], picture=1024),
    "knight": dict(size=2.02, axis=1, levels=[15000, 4500, 1100], picture=1024, lift=(0.42, 0)),
    # Furniture. fit: metres across, up and through, so a mason can stretch it to its place. row: which row of a sheet of bottles.
    "chair": dict(size=1.62, axis=1, levels=[6000, 1500, 420], picture=1024),
    "armchair": dict(fit=(.96, 1.04, .9), levels=[6000, 1700, 480], picture=1024),
    "sofa": dict(fit=(2.2, .84, .95), levels=[8000, 2200, 600], picture=1024),
    "bookcase": dict(fit=(1, 1, 1), levels=[9000, 2600], picture=1024, card=(400, 360)),
    "desk": dict(fit=(1, 1, 1), levels=[5000, 1200, 300], picture=1024),
    "bench": dict(fit=(1, 1, 1), levels=[4000, 1000, 240], picture=1024),
    "torch": dict(size=.88, axis=1, levels=[5000, 1400, 420], picture=512, turn="wall"),
    "chandelier": dict(size=1.88 / .87, axis=0, levels=[6500, 2400, 900], picture=512, still=True),
    "goblet": dict(size=.17, axis=1, levels=[2400, 500, 130], picture=512),
    "cauldron": dict(size=1, axis=0, levels=[1316, 700, 260], picture=512),
    "phials": dict(size=.24, axis=1, levels=[4000, 1500, 420], picture=1024, row=1),
    "potions": dict(size=.24, axis=1, levels=[4000, 1500, 420], picture=1024, row=0),
    "trunk": dict(fit=(1.1, .5, .54), levels=[6000, 1600, 400], picture=1024),
    "fireplace": dict(fit=(3.6, 4.75, 1.3), levels=[16000, 5000, 1100], picture=1024),
    "oven": dict(fit=(2.87, 3.2, 2), levels=[14000, 4000, 1000], picture=1024),
    "dummy": dict(size=1.9, axis=1, levels=[12000, 4000, 1000], picture=1024, still=True),
    "crystal": dict(size=1, axis=1, levels=[1514, 800, 300], picture=1024),
    "broom": dict(size=1.95, axis=2, levels=[5100, 1500, 400], picture=512, turn="broom"),
    "bust": dict(size=.78, axis=1, levels=[7000, 2000, 500], picture=512),
    # seat: how high the seat should come, in parts of the whole and in metres. dyed: what is blue in the picture turns this colour.
    "throne": dict(size=2.15, axis=1, levels=[14000, 4500, 1100], picture=1024, seat=(.32, .49)),
    "jug": dict(size=.36, axis=1, levels=[4000, 1000, 260], picture=512),
    "bed": dict(fit=(1.54, 2.5, 2.4), levels=[18000, "9000p", "2000p"], picture=1024, dyed=(150, 20, 26), cloth=True),
    "telescope": dict(size=1.8, axis=1, levels=[12000, 4000, 1000], picture=1024, turn="ahead"),
    "lectern": dict(size=1.62, axis=1, levels=[12000, 4000, 1000], picture=1024),
    "readstand": dict(size=1.3, axis=1, levels=[5164, 1800, 500], picture=512),
    "appletree": dict(fit=(7.6, 6.3, 6), levels=[8081, 4500, 1600], picture=1024),
    "stove": dict(size=2.5, axis=1, levels=[12000, 4000, 1000], picture=1024),
    "nightstand": dict(fit=(.54, .64, .5), levels=[7000, 2000, 500], picture=1024),
    "cage": dict(size=1.75, axis=1, levels=[14000, "6000p", "2000p"], picture=512),
    "mandrake": dict(size=1.05, axis=1, levels=[8000, 2500, 700], picture=1024),
    "succulent": dict(size=.92, axis=1, levels=[7000, 2200, 600], picture=1024),
    "clover": dict(size=1, axis=1, levels=[4000, 1200, 350], picture=512),
    "firebowl": dict(size=1.15, axis=1, levels=[8000, 2500, 700], picture=512),
    "candlestand": dict(size=1.95, axis=1, levels=[8000, 2500, 700], picture=512),
    "orb": dict(size=1.4, axis=1, levels=["12000p", "5000p", "1200p"], picture=1024),
    "cushion": dict(size=.84, axis=0, levels=[5000, 1500, 400], picture=512),
    # hollow: what lies within this radius between these heights, in the model's own units, is taken out. The castle blows its own glass.
    "hourglass": dict(size=5.3, axis=1, levels=[14000, 4500, 1200], picture=1024, hollow=(.33, -.665, .775)),
    # One half of a round-headed door, hung from its edge, a metre by a metre. arch: how the top falls away.
    "leaf": dict(size=1, axis=1, levels=[9000, 2600, 600], picture=1024, leaf=.516),
    "piano": dict(size=1.36, axis=1, levels=[14000, 4500, 1000], picture=1024, outward=True),
    "suitcases": dict(size=.9, axis=1, levels=[8000, 2200, 500], picture=1024),
    "owlcage": dict(size=.56, axis=1, levels=[9999, "5000p", "1600p"], picture=512),
    "trolley": dict(size=1.78, axis=1, levels=[10176, 3600, 900], picture=1024),
    # plush: the cushions go from black to the Express's red, the green paint to dark wood.
    "trainseat": dict(fit=(2, 1.08, .58), levels=[10000, 2800, 700], picture=1024, plush=True, outward=True),
    # What the shops of Hogsmeade sell, and what they sell it from.
    **{k: dict(size=z, axis=a, levels=[n, f"{n * 2 // 5}q", f"{max(340, n // 8)}s"], picture=512, pictured=True, **more) for k, z, a, n, more in (
        ("jar", .26, 1, 2600, {}), ("lollipops", .5, 1, 3000, {}), ("frog", .15, 2, 2400, dict(dyed_all=(92, 46, 24))), ("chocbox", .3, 0, 2600, {}), ("fudge", .56, 1, 5000, {}), ("sweets", .52, 0, 4000, {}), ("wreath", .8, 0, 6000, {}),
        ("bottle", .3, 1, 3000, {}), ("butterbeer", .19, 1, 2200, {}), ("cask", .92, 1, 4000, dict(turn="quarter")), ("stool", .64, 1, 2400, {}), ("round", .78, 1, 3000, {}), ("teatable", 1.02, 1, 4500, {}),
        ("teapot", .21, 1, 2600, {}), ("teacup", .09, 1, 1800, {}), ("macarons", .4, 0, 4000, {}), ("biter", .15, 1, 2200, dict(turn="wall")), ("quill", .4, 1, 2400, {}), ("ink", .13, 1, 1800, {}),
        ("scrolls", .36, 2, 2400, dict(dyed_all=(214, 192, 146))), ("cloth", .62, 2, 2400, {}), ("robe", 1.55, 1, 6000, {}), ("hatstand", 1.95, 1, 6000, {}), ("socks", .7, 0, 4000, {}), ("parcel", .62, 0, 3000, {}), ("letters", .2, 0, 1800, {}),
        ("perch", 1.02, 1, 3600, {}), ("armillary", .56, 1, 6000, {}), ("top", .2, 1, 2400, {}), ("radio", .4, 1, 2600, {}), ("gadget", .62, 0, 5000, {}), ("gramophone", .72, 1, 4500, {}), ("box_", .42, 1, 3600, {}),
        ("rocket", .52, 1, 5000, {}), ("bombs", .21, 1, 1600, {}), ("toychest", .62, 1, 6000, {}), ("till", .4, 1, 4500, {}), ("scales", .4, 1, 4500, {}), ("books", .26, 1, 2400, {}), ("spellbook", .5, 0, 3000, {}), ("balls", .62, 0, 3600, {}),
        ("writingdesk", 1.2, 0, 3000, {}), ("boar", .8, 1, 5000, {}), ("cherub", .6, 1, 5000, {}))},
    "counter": dict(fit=(1, 1, 1), levels=[902, "700q", "200s"], pictured=True, picture=1024), "shelf": dict(size=2.1, axis=1, levels=[5000, "2600q", "650s"], pictured=True, picture=1024),
    "goat": dict(size=1.02, axis=1, levels=[6000, "2400q", "780s"], pictured=True, picture=1024, turn="quarter"),
    # The railway. Everything looks along +z; carriages and motor cars lie along it.
    "luggage-cart": dict(size=1.3, axis=2, levels=[4500, "1800q", "585s"], pictured=True, picture=512, turn="wall"), "platform-bench": dict(size=1.9, axis=0, levels=[6000, "2400q", "780s"], pictured=True, picture=512),
    "platform-lamp": dict(size=3.6, axis=1, levels=[5000, "2000q", "650s"], pictured=True, picture=512), "commuter-man": dict(size=1.82, axis=1, levels=["9000q", 3500, 900], pictured=True, picture=1024), "commuter-woman": dict(size=1.74, axis=1, levels=["9000q", 3500, 900], pictured=True, picture=1024),
    "paper-box": dict(size=1.9, axis=1, levels=[3600, "1800q", "468s"], pictured=True, picture=1024), "ticket-booth": dict(size=3.1, axis=1, levels=["8000q", "4500q", "1040s"], pictured=True, picture=1024),
    "buffer-stop": dict(size=2.7, axis=0, levels=[6000, "3000q", "780s"], pictured=True, picture=512), "phone-box": dict(size=2.4, axis=1, levels=[6000, "2400q", "780s"], pictured=True, picture=512), "post-box": dict(size=1.6, axis=1, levels=[3000, "1500q", "400s"], pictured=True, picture=512),
    "station-clock": dict(size=4.2, axis=1, levels=[6000, "2400q", "780s"], pictured=True, picture=512), "london-taxi": dict(size=4.6, axis=2, levels=[8000, "4000q", "1040s"], pictured=True, picture=1024, turn="quarter"), "london-bus": dict(fit=(2.6, 4.4, 9.8), levels=["10000q", "5500q", "1300s"], pictured=True, picture=1024, turn="quarter"),
    "diesel": dict(fit=(2.75, 3.9, 19.5), levels=[10000, "5500q", "1300s"], pictured=True, picture=1024, turn="quarter"), "green-coach": dict(fit=(2.8, 3.7, 19.8), levels=[6000, "3500q", "900s"], pictured=True, picture=1024), "railcar": dict(fit=(2.8, 4.7, 19.8), levels=[10000, "5500q", "1300s"], pictured=True, picture=1024, turn="quarter"),
    # Diagon Alley and the London street before it. Fronts look along +z.
    "pub-front": dict(size=13.2, axis=1, levels=["14000q", "6000q", "1500s"], pictured=True, picture=1024), "wand-shop": dict(size=10.4, axis=1, levels=["13000q", "6000q", "1500s"], pictured=True, picture=1024),
    "book-shop": dict(size=12.4, axis=1, levels=["12000q", "5000q", "1300s"], pictured=True, picture=1024), "brick-shop": dict(size=9.6, axis=1, levels=["11000q", "5000q", "1300s"], pictured=True, picture=1024), "crooked-shop": dict(size=8.2, axis=1, levels=[7226, "4000q", "1200s"], pictured=True, picture=1024),
    "bank-counter": dict(size=3.84, axis=0, levels=[9997, "4000q", "900s"], pictured=True, picture=1024), "mine-cart": dict(fit=(1.2, 1.12, 2.15), levels=[9000, "3500q", "800s"], pictured=True, picture=1024, turn="quarter"),
    "vault-door": dict(size=2.8, axis=1, levels=[8000, "3000q", "700s"], pictured=True, picture=1024), "coin-heap": dict(size=1.7, axis=0, levels=[10000, "3600p", "900s"], pictured=True, picture=1024), "gold-bars": dict(size=.92, axis=0, levels=[9000, "2400q", "500s"], pictured=True, picture=1024),
    "money-bag": dict(size=.78, axis=1, levels=[9000, "2800q", "600s"], pictured=True, picture=1024), "silver-ingots": dict(size=.6, axis=0, levels=[7000, "1800q", "400s"], pictured=True, picture=1024),
    "dark-shop": dict(size=10.6, axis=1, levels=["14000q", "6000q", "1500s"], pictured=True, picture=1024), "book-cart": dict(size=2.05, axis=1, levels=["8000q", "3500q", "800s"], pictured=True, picture=1024),
    "cafe-set": dict(size=2.05, axis=0, levels=["8000q", "3500q", "900s"], pictured=True, picture=512), "crates": dict(size=1.75, axis=0, levels=[9996, "4500p", "700s"], pictured=True, picture=1024),
    "barrel-goods": dict(size=1.35, axis=0, levels=[3931, "2000q", "600s"], pictured=True, picture=512), "book-pile": dict(size=.95, axis=1, levels=["6000q", "2400q", "600s"], pictured=True, picture=1024),
    "dark-cabinet": dict(size=2.5, axis=1, levels=[8378, "3500q", "800s"], pictured=True, picture=1024), "drawers": dict(size=2.6, axis=1, levels=[10000, "4500p", "800s"], pictured=True, picture=1024),
    "sundae": dict(size=.3, axis=1, levels=["4000q", "1500q", "400s"], pictured=True, picture=512), "ladder": dict(size=3.6, axis=1, levels=["5000q", "2400q", "700s"], pictured=True, picture=512),
    "quidditch-gear": dict(size=1.75, axis=1, levels=[5000, "2400q", "600s"], pictured=True, picture=1024), "toad": dict(size=.24, axis=2, levels=["4500q", "1800q", "450s"], pictured=True, picture=512),
    "spice-stall": dict(size=2.5, axis=1, levels=["30000p", "12000p", "1800s"], pictured=True, picture=1024), "hag": dict(size=1.64, axis=1, levels=["14000p", "4000p", "900s"], pictured=True, picture=1024),
    "orrery": dict(size=1.1, axis=1, levels=[10000, "4000p", "900s"], pictured=True, picture=512), "rat-cage": dict(size=.92, axis=1, levels=[27674, "14000p", "1500s"], pictured=True, picture=512),
    "glass-case": dict(size=2.2, axis=0, levels=[9997, "3000q", "700s"], pictured=True, picture=1024), "snowy-owl": dict(size=.58, axis=1, levels=[10000, "3500p", "900s"], pictured=True, picture=1024),
    "green-house": dict(size=10.8, axis=0, levels=[30000, "15000p", "3000p"], pictured=True, picture=1024), "corner-shop": dict(size=9.4, axis=1, levels=[30000, "14000p", "2500p"], pictured=True, picture=1024),
    "pub-bar": dict(size=2.6, axis=0, levels=[15142, "6000p", "900s"], pictured=True, picture=1024), "jar-dresser": dict(size=2.3, axis=1, levels=["16000p", "5000p", "1000s"], pictured=True, picture=1024),
    "pantry": dict(size=2.2, axis=1, levels=["16000p", "5000p", "1000s"], pictured=True, picture=1024), "iron-cage": dict(size=.95, axis=1, levels=["14000p", "6000p", "1400s"], pictured=True, picture=512),
    "ice-counter": dict(size=3.2, axis=0, levels=[3960, "2000p", "500s"], pictured=True, picture=1024), "withered-hand": dict(size=.24, axis=1, levels=[5000, "2000p", "500s"], pictured=True, picture=512),
    "mistletoe": dict(size=.55, axis=1, levels=["12000p", "3500p", "900s"], pictured=True, picture=512),
    # The Leaky Cauldron's own.
    "great-bar": dict(fit=(4.6, 2.9, 2.75), levels=["18000p", "7000p", "1600s"], pictured=True, picture=1536), "candle-ring": dict(size=2, axis=0, levels=["11000p", "4500p", "1400s"], pictured=True, picture=1024, still=True),
    "pub-table": dict(fit=(1.06, .77, 1.06), levels=["4000q", "1200q", "360s"], pictured=True, picture=1024), "pub-chair": dict(size=.98, axis=1, levels=["5000p", "1700p", "480s"], pictured=True, picture=1024),
    # The country along the line.
    "barn": dict(size=15, axis=2, levels=["6000q", "3500q", "900s"], pictured=True, picture=1024), "farmhouse": dict(size=13, axis=0, levels=["9000q", "4500q", "1040s"], pictured=True, picture=1024), "country-station": dict(size=20, axis=0, levels=["15000q", "7000q", "1560s"], pictured=True, picture=1024),
    "terraced-houses": dict(size=44, axis=0, levels=["12000q", "7000q", "1560s"], pictured=True, picture=1024), "warehouse": dict(size=19, axis=1, levels=["11000q", "5000q", "1170s"], pictured=True, picture=1024), "ruined-tower": dict(size=13, axis=1, levels=["7000q", "4000q", "910s"], pictured=True, picture=1024),
    "signal-box": dict(size=4.6, axis=0, levels=["9000q", "4000q", "910s"], pictured=True, picture=512), "signal": dict(size=4.6, axis=1, levels=["5000q", "2600q", "650s"], pictured=True, picture=512), "telegraph-pole": dict(size=7.6, axis=1, levels=[1200, "480q", "160s"], pictured=True, picture=512),
    "hay-bale": dict(size=1.5, axis=1, levels=[1500, "600q", "300s"], pictured=True, picture=512), "shed": dict(size=11, axis=0, levels=[2600, "1700q", "400s"], pictured=True, picture=512), "windmill": dict(size=17, axis=1, levels=["11000q", "5000q", "1200s"], pictured=True, picture=1024),
    # For the Burrow.
    "cabbage": dict(size=.42, axis=0, levels=[4589, "1500q", "300s"], pictured=True, picture=512), "poppies": dict(size=.8, axis=1, levels=["4800p", "1500p", "300s"], pictured=True, picture=512), "gold-poppies": dict(size=.7, axis=1, levels=["4800p", "1500p", "300s"], pictured=True, picture=512),
    "runner-beans": dict(size=2.05, axis=1, levels=["2600p", "1000p", "300s"], pictured=True, picture=512),
    "kitchen-island": dict(fit=(1.66, .84, .31), levels=[5000, "1800q", "400s"], pictured=True, picture=1024), "cottage-bed": dict(fit=(1.36, 1.1, 2.1), vivid=2.4, levels=[3800, "1700q", "500s"], pictured=True, picture=1024),
    "gnome": dict(size=.42, axis=1, levels=["8000q", "3000q", "700s"], pictured=True, picture=1024, mend=True),
    "bouquet": dict(size=.3, axis=1, vivid=1.35, levels=["12000p", "4500p", "900s"], pictured=True, picture=1024, mend=True), "daisy-clump": dict(size=.42, axis=1, levels=["4600p", "1500p", "300s"], pictured=True, picture=512, mend=True), "carrot-bed": dict(size=.95, axis=0, levels=["7000p", "2400p", "420s"], pictured=True, picture=512, mend=True),
    "foxglove": dict(size=.95, axis=1, levels=["3400p", "1100p", "300s"], pictured=True, picture=512),
    "hen": dict(size=.42, axis=1, levels=[4400, "1700q", "500s"], pictured=True, picture=512), "kitchen-sink": dict(fit=(1.65, 1.25, .84), levels=[9000, "3200q", "700s"], pictured=True, picture=1024),
    "farm-table": dict(fit=(2.9, .79, 1.12), levels=[7000, "2600q", "600s"], pictured=True, picture=1024), "writing-stand": dict(size=1.28, axis=1, levels=[9000, "3000q", "700s"], pictured=True, picture=1024),
    "cow": dict(size=1.45, axis=1, levels=[4000, "1600q", "520s"], pictured=True, picture=512), "highland-cow": dict(size=1.3, axis=1, levels=[4000, "1600q", "520s"], pictured=True, picture=512), "sheep": dict(size=.95, axis=1, levels=[3600, "1440q", "468s"], pictured=True, picture=512), "stag": dict(size=1.95, axis=1, levels=[5000, "2000q", "650s"], pictured=True, picture=512, turn="quarter"),
    "clatter": dict(size=1.45, axis=1, levels=[], picture=2048, normal=1024, lift=(0.9, 3), bones=True),
}
# The jester's joints, in his own units, given for his left. The last figure is how far a bone's flesh reaches.
BONES = [("Hips", None, (0, -.16, -.01), (0, -.02, -.01), .21), ("Spine", "Hips", (0, -.02, -.01), (0, .2, -.01), .22), ("Chest", "Spine", (0, .2, -.01), (0, .47, -.02), .2),
         ("Neck", "Chest", (0, .49, -.02), (0, .57, -.01), .09), ("Head", "Neck", (0, .57, -.01), (0, .84, 0), .2)]
for s, e in ((1, "L"), (-1, "R")):
    BONES += [("Arm" + e, "Chest", (s * .165, .46, -.02), (s * .345, .21, -.02), .085), ("Forearm" + e, "Arm" + e, (s * .345, .21, -.02), (s * .475, .02, .02), .08), ("Hand" + e, "Forearm" + e, (s * .475, .02, .02), (s * .56, -.09, .05), .06),
              ("Thigh" + e, "Hips", (s * .095, -.2, 0), (s * .115, -.52, 0), .12), ("Shin" + e, "Thigh" + e, (s * .115, -.52, 0), (s * .135, -.83, -.02), .08), ("Foot" + e, "Shin" + e, (s * .135, -.83, -.02), (s * .165, -.91, .14), .08)]

# His face, in the same units: the lash lines, the irises, and the line under his upper teeth where the mouth parts.
FACE = {"upper": [[(.0265, .671), (.034, .6755), (.045, .6782), (.055, .6762), (.061, .6725), (.066, .669)], [(-.065, .6705), (-.058, .6755), (-.047, .6782), (-.036, .677), (-.028, .673), (-.023, .670)]],
        "lower": [[(.0265, .671), (.034, .6665), (.045, .6653), (.055, .6663), (.061, .6677), (.066, .669)], [(-.065, .6705), (-.058, .6672), (-.047, .665), (-.036, .6653), (-.028, .668), (-.023, .670)]],
        "iris": [(.0452, .6712), (-.0455, .6712)], "lips": [(-.046, .6017), (-.036, .5945), (-.02, .5892), (0, .5872), (.02, .5892), (.036, .5945), (.047, .602)]}

kind, source, target = sys.argv[1:4]; K = KINDS[kind]
raw = open(source, "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); blob = raw[28 + n:]
def read(i):
    a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    t = np.dtype({5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]); step = v.get("byteStride") or c * t.itemsize; o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    return np.stack([np.frombuffer(blob, t, a["count"], o + k * t.itemsize) for k in range(c)], 1) if step == c * t.itemsize == t.itemsize else np.ndarray((a["count"], c), t, blob, o, (step, t.itemsize)).copy()
prim = doc["meshes"][0]["primitives"][0]
P, N, UV = (read(prim["attributes"][k]).astype("<f4") for k in ("POSITION", "NORMAL", "TEXCOORD_0")); F = read(prim["indices"]).astype("<u4").ravel()

if K.get("outward"):     # some of its faces are wound inside out. Their normals know better.
    T_ = F.reshape(-1, 3); wrong = (np.cross(P[T_[:, 1]] - P[T_[:, 0]], P[T_[:, 2]] - P[T_[:, 0]]) * N[T_].sum(1)).sum(1) < 0; print("turned", wrong.sum()); T_[wrong] = T_[wrong][:, ::-1]

def weigh():
    """Each point goes with the bones it lies closest to, measured in the thickness of each."""
    D = []
    for name, _, a, b, r in BONES:
        a, b = np.array(a), np.array(b); t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        d = np.linalg.norm(P - (a + t[:, None] * (b - a)), axis=1) / r
        x, y = P[:, 0] * (-1 if name.endswith("R") else 1), P[:, 1]
        if name[-1] in "LR": d = d + 60 * np.clip(-x - .0, 0, 1)
        if name.startswith(("Forearm", "Hand")): d = d + 30 * np.clip(.255 - x, 0, 1)        # the coat's side is not his arm
        if name.startswith("Arm"): d = d + 25 * np.clip(.165 - x, 0, 1) + 25 * np.clip(.1 - y, 0, 1)
        if name.startswith(("Thigh", "Shin", "Foot")): d = d + 30 * np.clip(y + .3, 0, 1)      # nor are its skirts his legs
        if name in ("Hips", "Spine", "Chest"): d = d + 40 * np.clip(np.abs(x) - (.3 if y.mean() > 9 else .275), 0, 1)
        if name == "Head": d = d - 3 * np.clip(y - .58, 0, .2)
        if name == "Chest": d = d + 30 * np.clip(y - .56, 0, 1)
        D.append(d)
    W = 1 / np.maximum(np.stack(D, 1), .05) ** 7; return W / W.sum(1, keepdims=True)
def strongest(W):
    J = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, J, 1); w /= w.sum(1, keepdims=True)
    w = np.where(w < .03, 0, w); return J.astype("u1"), (w / w.sum(1, keepdims=True)).astype("<f4")
if K.get("turn") in ("wall", "ahead"):      # held out from the wall behind it, along z
    P, N = (np.stack([a[:, 2], a[:, 1], -a[:, 0]], 1) for a in (P, N))
if K.get("turn") == "quarter": P, N = (np.stack([-a[:, 2], a[:, 1], a[:, 0]], 1) for a in (P, N))      # what looks along x looks along z
if K.get("turn") == "broom":     # lying along z with its twigs behind, its bend upright
    a, c = np.linalg.svd(P[:, :2] - P[:, :2].mean(0), full_matrices=False)[2][0], P[:, :2].mean(0); a = a if a[0] > 0 else -a
    P, N = (np.stack([q[:, 2], q[:, :2] @ [-a[1], a[0]], -(q[:, :2] @ a)], 1).astype("<f4") for q in (P, N))
if "row" in K:                   # four bottles of the eight, set side by side
    t = P[F.reshape(-1, 3)].mean(1); mid = np.ptp(P[:, 1]) / 2 + P[:, 1].min(); mine = (t[:, 1] > mid) == bool(K["row"]); F = F.reshape(-1, 3)[mine].ravel()
    keep, F = np.unique(F, return_inverse=True); F = F.ravel().astype("<u4"); P, N, UV = P[keep].copy(), N[keep], UV[keep]
    x = np.sort(P[:, 0]); gaps = np.argsort(-np.diff(x))[:3]; cut = np.sort((x[gaps] + x[gaps + 1]) / 2); which = np.searchsorted(cut, P[:, 0]); tall = np.ptp(P[:, 1])
    for i in range(4): q = which == i; P[q, 0] += (i - 1.5) * .2 * tall / K["size"] - (P[q, 0].min() + P[q, 0].max()) / 2; P[q, 1] -= P[q, 1].min()
def without(gone):
    global P, N, UV, F
    F = F.reshape(-1, 3)[~gone].ravel(); keep, F = np.unique(F, return_inverse=True); F = F.ravel().astype("<u4"); P, N, UV = P[keep].copy(), N[keep].copy(), UV[keep]
if "hollow" in K: r, lo, hi = K["hollow"]; t = P[F.reshape(-1, 3)].mean(1); without((np.hypot(t[:, 0], t[:, 2]) < r) & (t[:, 1] > lo) & (t[:, 1] < hi))
if "leaf" in K:
    without((P[F.reshape(-1, 3)][..., 0] <= 0).all(1)); wide = P[:, 0].max(); P[:, 1] = (P[:, 1] - P[:, 1].min()) / np.ptp(P[:, 1]); u = np.clip(P[:, 0] / wide, 0, 1); column = np.minimum(15, (u * 16).astype(int))
    was = np.interp(u, (np.arange(16) + .5) / 16, [P[column == i, 1].max() for i in range(16)]); now = 1 - K["leaf"] * (1 - np.sqrt(np.maximum(0, 1 - u * u))) - .008; rise = np.clip((P[:, 1] - .45) / (was - .45), 0, 1)
    P[:, 1] = np.where(P[:, 1] > .45, .45 + rise * (now - .45), P[:, 1]); P[:, 0] = u - 1; P[:, 2] *= .13 / np.ptp(P[:, 2]); K["still"] = True
fit = np.array(K["fit"]) / np.ptp(P, 0) if "fit" in K else None
if "fit" in K: K["size"], K["axis"] = np.ptp(P[:, 1]), 1
scale = K["size"] / np.ptp(P[:, K["axis"]]); still = K.get("bones") or K.get("still"); base = np.array([0 if still else (P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), 0 if still else (P[:, 2].min() + P[:, 2].max()) / 2])
Q = ((P - base) * scale).astype("<f4")
if K.get("bones"):
    from face import face
    mm = lambda q: [[(x - base[0]) * scale * 1000, (y - base[1]) * scale * 1000] for x, y in q]
    def deep(x, y): # how far forward the skin is at a point of the front view
        t = P[F.reshape(-1, 3)]; a, b, c = t[:, 0], t[:, 1], t[:, 2]; k = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); k = np.where(np.abs(k) < 1e-14, 1e-14, k)
        u = ((x - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (y - a[:, 1])) / k; v = ((b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (x - a[:, 0]) * (b[:, 1] - a[:, 1])) / k; hit = (u >= 0) & (v >= 0) & (u + v <= 1)
        return float((a[:, 2] + u * (b[:, 2] - a[:, 2]) + v * (c[:, 2] - a[:, 2]))[hit].max() - base[2]) * scale * 1000
    who = dict(eyelids=[dict(upper=mm(FACE["upper"][i]), lower=mm(FACE["lower"][i]), iris=mm(FACE["iris"][i:i + 1])[0], depth=deep(*FACE["iris"][i]), tilt=.15) for i in (0, 1)], lips=mm(FACE["lips"]), lipfront=deep(0, .585), front=deep(.045, .671) - 34, chinline=mm([(0, .553)])[0][1], hinge=[mm([(0, .64)])[0][1], 5], teeth=-14, cavity=24, hollow=15)
    LOOK = face(who, F.reshape(-1, 3).astype(int), Q.astype(float), N.astype(float), UV.astype(float), weigh(), np.zeros((len(Q), 4)))
    Q, N, UV = (LOOK[k].astype("<f4") for k in ("P", "N", "UV")); N /= np.maximum(1e-6, np.linalg.norm(N, axis=1, keepdims=True)); JOINT, WEIGHT = strongest(LOOK["G"]); LEVELS = [LOOK["F"].astype("<u4").ravel()]

if K["levels"]:
    with tempfile.TemporaryDirectory() as d:
        Q.tofile(d + "/p"); np.hstack([N, UV]).astype("<f4").tofile(d + "/a"); F.tofile(d + "/i")
        subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "lods.mjs"), d, *map(str, K["levels"])], check=True)
        LEVELS = [np.fromfile(f"{d}/o{i}", "<u4") for i in range(len(K["levels"]))]
        slack = [n if isinstance(n, str) or len(l) < 3 * n * 1.35 else f"{n}p" for n, l in zip(K["levels"], LEVELS)]     # what stayed too heavy is done again with a freer hand
        if slack != K["levels"]:
            subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "lods.mjs"), d, *map(str, slack)], check=True)
            LEVELS = [np.fromfile(f"{d}/o{i}", "<u4") for i in range(len(slack))]

if K.get("mend"):     # a face simplified along the edge of its patch of the picture shows a corner of somebody else's patch: draw it in towards its own
    from PIL import ImageDraw
    t = F.reshape(-1, 3); patch = np.arange(len(UV))
    while True:
        low = patch.copy(); m = patch[t].min(1)
        for c in range(3): np.minimum.at(low, t[:, c], m)
        low = low[low]
        if (low == patch).all(): break
        patch = low
    whose = Image.new("I", (2048, 2048), -1); pen = ImageDraw.Draw(whose)
    for f in t: pen.polygon([tuple(v) for v in UV[f] * 2048], fill=int(patch[f[0]]), outline=int(patch[f[0]]))
    whose = np.asarray(whose); grid = np.array([(a, b, 6 - a - b) for a in range(7) for b in range(7 - a)]) / 6
    def strays(q, own): at_ = np.clip(np.einsum("gc,fcd->fgd", grid, q) * 2048, 0, 2047).astype(int); seen = whose[at_[..., 1], at_[..., 0]]; return ((seen != own[:, None]) & (seen >= 0)).any(1)
    for l, t in enumerate(LEVELS[:2]):
        t = t.reshape(-1, 3).copy(); own = patch[t[:, 0]]; bad = strays(UV[t], own) | (patch[t] != own[:, None]).any(1); old, own = t[bad], own[bad]; best = np.repeat(UV[old[:, :1]], 3, 1); todo = np.ones(len(old), bool)
        for k in (.8, .6, .4, .25, .1):
            for c in range(3): q = UV[old[:, c:c + 1]] * (1 - k) + UV[old] * k; good = todo & (patch[old] == patch[old[:, :1]]).all(1) & ~strays(q, own); best[good] = q[good]; todo &= ~good
        print("mended", bad.sum(), "flat", todo.sum()); t[bad] = len(Q) + np.arange(len(old) * 3).reshape(-1, 3); LEVELS[l] = t.astype("<u4").ravel()
        Q, N, UV = np.concatenate([Q, Q[old.ravel()]]), np.concatenate([N, N[old.ravel()]]), np.concatenate([UV, best.reshape(-1, 2).astype("<f4")]); patch = np.concatenate([patch, patch[old.ravel()]])

if K.get("turn") == "wall" and kind == "torch": Q[:, 2] -= Q[:, 2].min()
if "seat" in K: a, b = K["seat"]; h = Q[:, 1].max(); Q[:, 1] = np.interp(Q[:, 1], [0, a * h, h], [0, b, h])
if fit is not None: Q = (Q * fit).astype("<f4"); N = N / fit; N = (N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))).astype("<f4")

out, views, accessors = bytearray(), [], []
def view(b, t=None):
    while len(out) % 4: out.append(0)
    views.append({"buffer": 0, "byteOffset": len(out), "byteLength": len(b), **({"target": t} if t else {})}); out.extend(b); return len(views) - 1
def accessor(a, kind_, t=34962):
    c = {"<f4": 5126, "<u2": 5123, "<u4": 5125, "|u1": 5121}[a.dtype.str]
    accessors.append({"bufferView": view(a.tobytes(), t), "componentType": c, "count": len(a), "type": kind_, **({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if kind_ == "VEC3" else {})}); return len(accessors) - 1
def drape(im):
    """The bed's curtains and covers in house colours. Tassels, trimmings and linen stay as they are."""
    from PIL import ImageDraw
    a = np.asarray(im).astype(float); t = F.reshape(-1, 3); x, y, z = P[t].mean(1).T; x = np.abs(x); lum = a.mean(-1)
    curtain = (x < .505) & (y > -.5) & (y < .665) & (np.abs(z) > np.where(y < .02, .6, .7)) & (np.abs(z) < np.where(y < .02, .88, .835)) & ((z > 0) | (y > .06) | (x > .3)); cover = (x < .55) & (y > -.7) & (y < -.33) & (z > -.72) & (z < np.where(x < .5, .93, .85))
    for part, colour, light in ((curtain, (104, 12, 18), 80), (cover, (98, 11, 17), 80)):
        mask = Image.new("L", im.size); pen = ImageDraw.Draw(mask)
        for f in t[part]: q = [tuple((UV[i] % 1) * im.size[0]) for i in f]; pen.polygon(q, fill=255); pen.line(q + q[:1], fill=255, width=5)
        k = (np.asarray(mask) / 255 * np.clip((132 - lum) / 14, 0, 1) * np.clip((34 - (a[..., 0] - a[..., 2])) / 8, 0, 1))[..., None]; a = a * (1 - k) + k * (lum / light)[..., None] * np.array(colour)
    return Image.fromarray(a.clip(0, 255).astype("u1"))
def vivid(im): a = np.asarray(im).astype(float); g = a.mean(-1, keepdims=True); return Image.fromarray((g + (a - g) * K.get("vivid", 1)).clip(0, 255).astype("u1"))
def tinted(im): a = np.asarray(im).astype(float).mean(-1, keepdims=True); return Image.fromarray((np.minimum(1.5, a / np.median(a)) ** .8 * np.array(K["dyed_all"], float)).clip(0, 255).astype("u1"))
def picture(ref, size, lift=None):
    v = doc["bufferViews"][doc["images"][(lambda t: t["source"] if "source" in t else t["extensions"]["EXT_texture_webp"]["source"])(doc["textures"][ref["index"]])]["bufferView"]]; o = v.get("byteOffset", 0)
    im = Image.open(io.BytesIO(blob[o:o + v["byteLength"]])).convert("RGB"); im = (drape(im) if K.get("cloth") else im).resize((size, size), Image.LANCZOS)
    if lift: a = np.asarray(im).astype(float) * lift[0] + lift[1]; im = Image.fromarray((255 * (1 - np.exp(-a / 255 * 1.15)) / (1 - np.exp(-1.15))).clip(0, 255).astype("u1"))
    if K.get("plush"):
        from PIL import ImageDraw
        a = np.asarray(im).astype(float); t = F.reshape(-1, 3); x, y = np.abs(P[t][..., 0]).min(1), P[t][..., 1].min(1); light = a.mean(-1, keepdims=True); mid = P[:, 1].min() + .24 * np.ptp(P[:, 1]); teal = (a[..., 1:2] > a[..., :1] * 1.12) & (light > 34)
        def part(faces):
            mask = Image.new("L", im.size); pen = ImageDraw.Draw(mask)
            for f in t[faces]: q = [tuple((UV[i] % 1) * size) for i in f]; pen.polygon(q, fill=255); pen.line(q + q[:1], fill=255, width=2)
            return np.asarray(mask)[..., None] > 0
        paint = np.clip((a[..., 1:2] / np.maximum(1, a[..., :1]) - 1.1) / .1, 0, 1) * np.clip((light - 30) / 16, 0, 1); a = a * (1 - paint) + paint * light / 118 * np.array((104, 52, 34.))
        front = N[t].mean(1)[:, 2] > .2; low = P[t][..., 1].mean(1) < mid - .05
        wood, soft = part((x < .8) & low & front), part((x < .93) & ~(low & front)) & (light < 46) & ~teal   # its back shows through in places, so that is red too
        a = np.where(wood, np.minimum(1.1, .25 + light / 130) * np.array((92, 46, 30.)), a); a = np.where(soft, np.minimum(1.5, .6 + light / 45) * np.array((104, 17, 25.)), a)
        im = Image.fromarray(a.clip(0, 255).astype("u1"))
    if K.get("dyed_all"):      # one colour throughout, as light and dark as it was
        im = tinted(im)
    if K.get("dyed"):
        a = np.asarray(im).astype(float); blue = np.clip((a[..., 2] / np.maximum(1, a[..., 0]) - 1.12) / .2, 0, 1)[..., None]; light = a.max(-1, keepdims=True)
        im = Image.fromarray((a * (1 - blue) + blue * np.minimum(1, light / 160 + .1) * np.array(K["dyed"])).clip(0, 255).astype("u1"))
    if K.get("vivid"): im = vivid(im)
    global FLAT; FLAT = im.resize((256, 256), Image.BOX) if not K.get("bones") else None
    f = io.BytesIO(); im.save(f, "JPEG", quality=86, optimize=True); return {"bufferView": view(f.getvalue()), "mimeType": "image/jpeg"}
m = doc["materials"][0]; images = [picture(m["pbrMetallicRoughness"]["baseColorTexture"], K["picture"], K.get("lift"))]
if K.get("normal"): images.append(picture(m["normalTexture"], K["normal"]))
def copied(f):
    """A picture for a coarse level: two triangles to a square, each point coloured like the place on the full model nearest to it."""
    from scipy.spatial import cKDTree
    t = f.reshape(-1, 3); cols = int(np.ceil(np.sqrt((len(t) + 1) // 2))); size = 256 if cols <= 18 else 512; cell = size / cols; rng = np.random.default_rng(1)
    v = doc["bufferViews"][doc["images"][(lambda q: q["source"] if "source" in q else q["extensions"]["EXT_texture_webp"]["source"])(doc["textures"][doc["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"]])]["bufferView"]]; o = v.get("byteOffset", 0)
    art = Image.open(io.BytesIO(blob[o:o + v["byteLength"]])).convert("RGB").resize((1024, 1024), Image.BOX); art = np.asarray(tinted(art) if K.get("dyed_all") else vivid(art) if K.get("vivid") else art).astype(float)
    whole = F.reshape(-1, 3); p, u = Q[whole], UV[whole]; n_ = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); area = np.linalg.norm(n_, axis=1); n_ = n_ / np.maximum(1e-12, area)[:, None]
    k = rng.choice(len(whole), 260000, p=area / area.sum()); w = rng.random((len(k), 2)); w = np.where(w.sum(1, keepdims=True) > 1, 1 - w, w); w = np.c_[1 - w.sum(1), w]; reach = np.ptp(Q, 0).max() * .06
    near = cKDTree(np.c_[np.einsum("ij,ijk->ik", w, p[k]), n_[k] * reach]); at = np.einsum("ij,ijk->ik", w, u[k]) % 1; paint = art[(at[:, 1] * 1023).astype(int), (at[:, 0] * 1023).astype(int)]
    y, x = np.mgrid[:size, :size] + .5; i, j = np.minimum(cols - 1, (x / cell).astype(int)), np.minimum(cols - 1, (y / cell).astype(int)); a, b = ((x / cell - i) * cell - 1) / (cell - 3), ((y / cell - j) * cell - 1) / (cell - 3)
    over = a + b > 1; which = np.minimum(len(t) - 1, (j * cols + i) * 2 + over); a, b = np.where(over, 1 - a, a), np.where(over, 1 - b, b); c = Q[t]; m_ = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); m_ = m_ / np.maximum(1e-12, np.linalg.norm(m_, axis=1))[:, None]
    q = c[which]; spot = q[..., 0, :] + a[..., None] * (q[..., 1, :] - q[..., 0, :]) + b[..., None] * (q[..., 2, :] - q[..., 0, :])
    _, hit = near.query(np.c_[spot.reshape(-1, 3), m_[which].reshape(-1, 3) * reach], k=6); images.append(encoded(Image.fromarray(np.median(paint[hit], 1).reshape(size, size, 3).clip(0, 255).astype("u1"))))
    e = np.arange(len(t)); left, top = (e // 2 % cols) * cell + 1, (e // 2 // cols) * cell + 1; far = cell - 3; flip = (e % 2)[:, None]
    X, Y = left[:, None] + np.where(flip, [[far, 0, far]], [[0, far, 0]]), top[:, None] + np.where(flip, [[far, far, 0]], [[0, 0, far]])
    return Q[t].reshape(-1, 3), N[t].reshape(-1, 3), (np.stack([X, Y], 2) / size).reshape(-1, 2).astype("<f4")
def encoded(im): f = io.BytesIO(); im.save(f, "JPEG", quality=84, optimize=True); return {"bufferView": view(f.getvalue()), "mimeType": "image/jpeg"}
meshes = []
for i, f in enumerate(LEVELS):
    if i == 2 and K.get("pictured"):
        p, n_, u = copied(f); meshes.append({"name": "L2", "primitives": [{"attributes": {"POSITION": accessor(p, "VEC3"), "NORMAL": accessor(n_, "VEC3"), "TEXCOORD_0": accessor(u, "VEC2")}, "indices": accessor(np.arange(len(p), dtype="<u2"), "SCALAR", 34963), "material": 1}]}); print(kind, "level", i, len(p) // 3); continue
    keep, f = np.unique(f, return_inverse=True); f = f.ravel().astype("<u2" if len(keep) < 65536 else "<u4"); at = {"POSITION": accessor(Q[keep], "VEC3"), "NORMAL": accessor(N[keep], "VEC3"), "TEXCOORD_0": accessor(UV[keep], "VEC2")}
    if i == 2 and not K.get("pictured"): # Too coarse for the picture, so each corner carries its own colour.
        im = np.asarray(FLAT).astype(float) / 255; h = len(im); q = im[(UV[keep][:, 1] % 1 * h).astype(int) % h, (UV[keep][:, 0] % 1 * h).astype(int) % h]
        at["COLOR_0"] = accessor((q ** 2.2).astype("<f4"), "VEC3")
    if K.get("bones"): at.update(JOINTS_0=accessor(JOINT[keep], "VEC4"), WEIGHTS_0=accessor(WEIGHT[keep], "VEC4"))
    more, about = {}, {}
    if K.get("bones"): # the inside of the lips is dark
        at["COLOR_0"] = accessor(np.where(LOOK["dye"][keep][:, :1] > 128, [[.09, .012, .012]], [[1., 1, 1]]).astype("<f4"), "VEC3")
        more["targets"] = [{"POSITION": accessor(LOOK[k][keep].astype("<f4"), "VEC3")} for k in ("blink", "open")]; about["extras"] = {"targetNames": ["blink", "open"]}
    meshes.append({"name": f"L{i}", "primitives": [{"attributes": at, "indices": accessor(f, "SCALAR", 34963), "material": 0, **more}], **about}); print(kind, "level", i, len(f) // 3)
if K.get("card"): # From afar, a plain box with a picture of its front.
    W, H = K["card"]; full = Image.open(io.BytesIO(blob[(v := doc["bufferViews"][doc["images"][(lambda t: t["source"] if "source" in t else t["extensions"]["EXT_texture_webp"]["source"])(doc["textures"][m["pbrMetallicRoughness"]["baseColorTexture"]["index"]])]["bufferView"]])["byteOffset"]:v["byteOffset"] + v["byteLength"]])).convert("RGB"); art = np.asarray(full).astype(float)
    t = F.reshape(-1, 3); rng = np.random.default_rng(1); p, u, n_ = Q[t], UV[t], np.cross(Q[t[:, 1]] - Q[t[:, 0]], Q[t[:, 2]] - Q[t[:, 0]]); lo, hi = Q.min(0), Q.max(0); area = np.abs(n_[:, 2]) / 2; k = rng.choice(len(t), 4000000, p=area / area.sum()); w = rng.random((len(k), 2)); w = np.where(w.sum(1, keepdims=True) > 1, 1 - w, w); w = np.c_[1 - w.sum(1), w]
    at, uv = np.einsum("ij,ijk->ik", w, p[k]), np.einsum("ij,ijk->ik", w, u[k]); px = ((at[:, 0] - lo[0]) / (hi[0] - lo[0]) * W).astype(int).clip(0, W - 1); py = ((hi[1] - at[:, 1]) / (hi[1] - lo[1]) * H).astype(int).clip(0, H - 1); o_ = np.argsort(at[:, 2]); h_, w_ = art.shape[:2]
    front = np.full((H, W, 3), 12.); deep = np.full((H, W), 0.); c = art[(uv[:, 1] % 1 * h_).astype(int) % h_, (uv[:, 0] % 1 * w_).astype(int) % w_]; front[py[o_], px[o_]] = c[o_]; deep[py[o_], px[o_]] = (at[o_, 2] - lo[2]) / (hi[2] - lo[2])
    front *= (.35 + .65 * np.clip(deep, 0, 1))[..., None]; f = io.BytesIO(); Image.fromarray(front.clip(0, 255).astype("u1")).save(f, "JPEG", quality=84); images.append({"bufferView": view(f.getvalue()), "mimeType": "image/jpeg"})
    (a, b, c0), (d_, e, z) = lo, hi; box = [([(a, b, z), (d_, b, z), (d_, e, z), (a, e, z)], (0, 0, 1), [(0, 1), (1, 1), (1, 0), (0, 0)]), ([(a, b, c0), (a, b, z), (a, e, z), (a, e, c0)], (-1, 0, 0), [(.004, .97)] * 4), ([(d_, b, z), (d_, b, c0), (d_, e, c0), (d_, e, z)], (1, 0, 0), [(.004, .97)] * 4), ([(a, e, z), (d_, e, z), (d_, e, c0), (a, e, c0)], (0, 1, 0), [(.004, .97)] * 4)]
    meshes.append({"name": "L2", "primitives": [{"attributes": {"POSITION": accessor(np.array([q for s_ in box for q in s_[0]], "<f4"), "VEC3"), "NORMAL": accessor(np.array([s_[1] for s_ in box for _ in range(4)], "<f4"), "VEC3"), "TEXCOORD_0": accessor(np.array([q for s_ in box for q in s_[2]], "<f4"), "VEC2")}, "indices": accessor(np.array([i * 4 + j for i in range(4) for j in (0, 1, 2, 0, 2, 3)], "<u2"), "SCALAR", 34963), "material": 1}]})
nodes = [{"name": q["name"], "mesh": i, **({"skin": 0} if K.get("bones") else {})} for i, q in enumerate(meshes)]; g = {"asset": {"version": "2.0"}, "scene": 0, "nodes": nodes, "meshes": meshes}; roots = list(range(len(nodes)))
if K.get("bones"):
    first = len(nodes); names = [b[0] for b in BONES]; at = [(np.array(b[2]) - base) * scale for b in BONES]
    for k, (name, parent, *_) in enumerate(BONES):
        q = names.index(parent) if parent else None; nodes.append({"name": name, "translation": [float(v) for v in at[k] - (at[q] if parent else 0)], "children": [first + j for j, b in enumerate(BONES) if b[1] == name]})
        if not nodes[-1]["children"]: del nodes[-1]["children"]
    # Eyes, teeth and tongue ride on the head.
    head = first + names.index("Head"); origin = at[names.index("Head")]
    for part, names_ in (("eyes", []), ("mouth", ["open", "tongue"])):
        q = LOOK[part]; p, f = (q["P"] - origin).astype("<f4"), q["F"].astype(int); n_ = np.zeros((len(p), 3)); c_ = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
        for k in range(3): np.add.at(n_, f[:, k], c_)
        n_ /= np.maximum(1e-12, np.linalg.norm(n_, axis=1, keepdims=True)); C = np.asarray(q["C"], float); C = np.repeat(C[:, None], 3, 1) if C.ndim == 1 else C
        a_ = {"POSITION": accessor(p, "VEC3"), "NORMAL": accessor(n_.astype("<f4"), "VEC3"), "COLOR_0": accessor(C.astype("<f4"), "VEC3")}
        if part == "eyes": a_["TEXCOORD_0"] = accessor(q["UV"].astype("<f4"), "VEC2")
        meshes.append({"name": part.title(), "primitives": [{"attributes": a_, "indices": accessor(f.ravel().astype("<u2"), "SCALAR", 34963), "material": 1, **({"targets": [{"POSITION": accessor(q[k].astype("<f4"), "VEC3")} for k in names_]} if names_ else {})}], **({"extras": {"targetNames": names_}} if names_ else {})})
        nodes[head].setdefault("children", []).append(len(nodes)); nodes.append({"name": part.title(), "mesh": len(meshes) - 1})
    I = np.tile(np.eye(4, dtype="<f4"), (len(BONES), 1, 1)); I[:, 3, :3] = -np.array(at); accessors.append({"bufferView": view(I.tobytes()), "componentType": 5126, "count": len(BONES), "type": "MAT4"})
    g["skins"] = [{"joints": list(range(first, first + len(BONES))), "inverseBindMatrices": len(accessors) - 1}]; roots.append(first)
g.update(scenes=[{"nodes": roots}], accessors=accessors, bufferViews=views, images=images, samplers=[{}], textures=[{"source": i, "sampler": 0} for i in range(len(images))],
         materials=[{"doubleSided": kind in ("knight", "clatter"), "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": .7}, **({"normalTexture": {"index": 1}} if K.get("normal") else {})}] + ([{"doubleSided": True, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": .45}}] if K.get("bones") else [{"pbrMetallicRoughness": {"baseColorTexture": {"index": 1}, "metallicFactor": 0, "roughnessFactor": .8}}] if K.get("card") or K.get("pictured") else []))
while len(out) % 4: out.append(0)
g["buffers"] = [{"byteLength": len(out)}]; j = json.dumps(g, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
os.makedirs(os.path.dirname(target), exist_ok=True)
open(target, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(out), 0x004E4942) + out)
