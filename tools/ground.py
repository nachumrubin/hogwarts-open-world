# Packs CC0 Poly Haven ground scans for the terrain. Each output picture has
# the colour on top and the height map, stretched to full range, underneath.
#   python3 tools/ground.py <folder with NAME.d.jpg and NAME.h.jpg> public/art/ground
# It prints each scan's mean linear brightness for src/world/GroundCover.js.
import sys
import numpy as np
from PIL import Image

SIZE = 768
NAMES = """ganges_river_pebbles coast_sand_04 grass_ground aerial_grass_rock rocky_trail grass_path_2
rock_ground_02 mossy_rock aerial_rocks_02 leaves_forest_ground forest_leaves_02 dry_decay_leaves
brown_mud_leaves_01 burned_ground_01 leaf_scattered_gravel wood_chip_path forrest_ground_03 snow_02""".split()
source, out = sys.argv[1:3]
for name in NAMES:
    colour = Image.open(f"{source}/{name}.d.jpg").convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)
    high = Image.open(f"{source}/{name}.h.jpg")
    high = np.asarray(high.convert("F") if high.mode.startswith("I") else high.convert("L"), float)
    low, top = np.percentile(high, [0.5, 99.5])
    high = Image.fromarray((np.clip((high - low) / max(top - low, 1e-6), 0, 1) * 255).astype("uint8")).resize((SIZE, SIZE), Image.LANCZOS)
    page = Image.new("RGB", (SIZE, SIZE * 2))
    page.paste(colour, (0, 0))
    page.paste(high.convert("RGB"), (0, SIZE))
    page.save(f"{out}/{name}.jpg", quality=80, optimize=True)
    c = np.asarray(colour) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).reshape(-1, 3).mean(0)
    print(f'["{name}", {c @ [0.2126, 0.7152, 0.0722]:.3f}],', c.round(3), round(np.asarray(high).mean() / 255, 2))
