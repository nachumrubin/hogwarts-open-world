"""Three cloths from Poly Haven in one picture: linen in the red, heathered wool in the green, shaggy pile in the blue.

  python3 -I tools/fabrics.py FOLDER public/art/castle/fabrics.jpg

Each is only its light and shade, a half being as bright as the whole on average, so that it can be dyed any
colour (see WEFT in src/castle/Mason.js). FOLDER holds rough_linen, jersey_melange and curly_teddy_natural.
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
folder, target = sys.argv[1:]; N = 512; out = []
for name, k in (("rough_linen", .17), ("jersey_melange", .2), ("curly_teddy_natural", .17)):
    im = Image.open(f"{folder}/{name}.jpg").convert("RGB"); s = min(im.size); a = np.asarray(im.crop((0, 0, s, s)).resize((N, N), Image.LANCZOS)).astype(float).mean(-1)
    a = a / gaussian_filter(a, 90, mode="wrap"); a = (a - a.mean()) / a.std()     # no light or dark side to it
    v = np.clip(.5 * (1 + a * k), .02, 1); out.append(np.where(v < .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055))
Image.fromarray((np.dstack(out) * 255).round().astype("u1")).save(target, quality=90, subsampling=0); print(target)
