import * as T from "three";

// Midtone of the original albedo, accent bones, and paired coat / marking colors.
// Use the source skin for masks so later weight edits never shift the markings.
const profiles = {
  owl: [
    133,
    /^(Wing|Tail)/,
    [
      "Frost efece3 8996a7",
      "Ember e5b580 8d4024",
      "Dusk 8c919c 313441",
      "Chestnut c29a76 563826",
      "Moonstone d1dbdf 4b6174",
    ],
  ],
  griff: [
    117,
    /^(Wing|Wrist|Tail)/,
    [
      "Osprey d5c5a5 573827",
      "Slate 9aa9b5 384754",
      "Kestrel b17649 532d20",
      "Raven 565566 292933",
      "Ivory e7ddd1 9d866c",
    ],
  ],
  unicorn: [
    214,
    /^(Tail|Hoof)/,
    [
      "Pearl ead8ce b29a87",
      "Mist c8d5df 8491a9",
      "Ash 78818f 373b48",
      "Palomino c69b63 efe4c7",
      "Silver b8b1aa 655c62",
    ],
  ],
  centaur: [
    49,
    /^(Tail|Knee|Hoof)/,
    [
      "Bay 84472a 271d1a",
      "Dun ad8559 433122",
      "Roan a09790 453531",
      "Sable 413534 18151a",
      "Sorrel 9e5031 573322",
    ],
  ],
  night: [
    57,
    /^(Wing|Wrist)/,
    [
      "Obsidian 363740 1c1b27",
      "Twilight 49455b 332838",
      "Smoke 726e71 37333a",
      "Iron 424f59 202933",
      "Ochre 58453b 302527",
    ],
  ],
  twig: [
    137,
    /^Leaf/,
    [
      "Birch 979446 b5bf54",
      "Autumn 9c6836 c95726",
      "Willow 617b44 88a836",
      "Rowan 894e38 b23328",
      "Alder 756633 d9a237",
    ],
  ],
  mer: [
    119,
    /^Fin[3-5]/,
    [
      "Lagoon 487d79 91c1ac",
      "Reef 4a6579 ac7459",
      "Abalone 687698 c19ca1",
      "Kelp 557463 b1a465",
      "Tide 325e79 6fb4bd",
    ],
  ],
  spider: [
    72,
    /^(Tibia|Palp)/,
    [
      "Auburn 713a22 c98346",
      "Coal 343338 867667",
      "Moss 57563e aa9f69",
      "Russet 4f2d27 a3482d",
      "Flint 676267 282935",
    ],
  ],
  weaver: [
    101,
    /^(Tibia|Palp)/,
    [
      "Bark 685440 a58c64",
      "Cinder 363232 914128",
      "Dust 9a846e 4a3a30",
      "Granite 555966 9a9692",
      "Peat 484139 998458",
    ],
  ],
};
export const patterns = ["Mottled", "Dappled", "Banded"];
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const mix = (a, b, f) => a + (b - a) * f;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function hash(x) {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}
function seedFor(id, text) {
  let n = 0;
  for (const ch of id + "/" + text) n = hash(n ^ ch.codePointAt(0));
  return n;
}
export function generate(id, seed) {
  const key = seedFor(id, seed);
  let n = key;
  const random = () => hash(++n) / 4294967296;
  const options = profiles[id][2];
  const [name, body, accent] = options[key % options.length].split(" ");
  const shade = (hex) => {
    const v = 0.92 + random() * 0.16;
    return (
      "#" +
      rgb("#" + hex)
        .map((x) =>
          Math.min(255, Math.round(x * v * (0.96 + random() * 0.08)))
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  };
  return {
    name: name + " " + seed,
    seed,
    body: shade(body),
    accent: shade(accent),
    pattern: patterns[Math.floor(random() * patterns.length)],
    amount: Math.round(38 + random() * 47),
  };
}
export function validLook(v) {
  return (
    v &&
    typeof v.name === "string" &&
    v.name.trim().length > 0 &&
    v.name.length <= 48 &&
    typeof v.seed === "string" &&
    v.seed.trim().length > 0 &&
    v.seed.length <= 32 &&
    [v.body, v.accent].every(
      (c) => typeof c === "string" && /^#[\da-f]{6}$/i.test(c),
    ) &&
    patterns.includes(v.pattern) &&
    Number.isInteger(v.amount) &&
    v.amount >= 0 &&
    v.amount <= 100
  );
}

// Value noise in rest space gives both sides of a texture seam the same pattern.
function noise(x, y, z, key) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const u = smooth(x - i),
    v = smooth(y - j),
    w = smooth(z - k);
  const at = (x, y, z) =>
    hash(
      key ^
        Math.imul(x, 73856093) ^
        Math.imul(y, 19349663) ^
        Math.imul(z, 83492791),
    ) / 4294967296;
  const row = (y, z) => mix(at(i, y, z), at(i + 1, y, z), u);
  return mix(
    mix(row(j, k), row(j + 1, k), v),
    mix(row(j, k + 1), row(j + 1, k + 1), v),
    w,
  );
}
function fields(rig, look) {
  const { position: p, skinWeight, skinIndex } = rig.original.attributes;
  const field = new Float32Array(p.count * 3);
  const key = seedFor(rig.id, look.seed),
    freq = (8 + (key % 7)) / rig.size;
  const zones = rig.initial.bones.map((b) => {
    if (rig.id === "centaur" && /^(Chest|Head)/.test(b.name)) return -1;
    if (rig.id === "mer" && /^(Spine|Head|Arm|Elbow)/.test(b.name)) return -1;
    return profiles[rig.id][1].test(b.name) ? 1 : 0;
  });
  for (let i = 0; i < p.count; i++) {
    let coverage = 1,
      accent = 0;
    for (let j = 0; j < 4; j++) {
      const zone = zones[skinIndex.getComponent(i, j)],
        weight = skinWeight.getComponent(i, j);
      if (zone < 0) coverage -= weight;
      if (zone > 0) accent += weight;
    }
    const x = p.getX(i) * freq,
      y = p.getY(i) * freq,
      z = p.getZ(i) * freq;
    const a = noise(x, y, z, key),
      b = noise(x * 2.8, y * 2.8, z * 2.8, key + 1);
    let f = mix(a, b, 0.32);
    if (look.pattern === "Banded")
      f =
        0.5 +
        0.5 *
          Math.sin(y * 4.2 + z * 1.8 + Math.abs(x) * 1.9 + f * 4 + (key % 17));
    if (look.pattern === "Dappled") f = smooth((f - 0.52) * 5);
    field[i * 3] = coverage;
    field[i * 3 + 1] = accent;
    field[i * 3 + 2] = f;
  }
  return field;
}

// Bake the three interpolated masks into UV space, including a small gutter
// for mipmapping. This avoids a custom shader or extra animation attributes.
function raster(rig, look, width, height) {
  const mask = new Uint8ClampedArray(width * height * 3),
    uv = rig.original.attributes.uv;
  const faces = rig.original.index.array,
    field = fields(rig, look);
  const inside = new Uint8Array(width * height);
  for (let t = 0; t < faces.length; t += 3) {
    const a = faces[t],
      b = faces[t + 1],
      c = faces[t + 2];
    const x = uv.getX(a) * width - 0.5,
      y = uv.getY(a) * height - 0.5;
    const bx = uv.getX(b) * width - 0.5,
      by = uv.getY(b) * height - 0.5;
    const cx = uv.getX(c) * width - 0.5,
      cy = uv.getY(c) * height - 0.5;
    const det = (by - cy) * (x - cx) + (cx - bx) * (y - cy);
    if (Math.abs(det) < 1e-8) continue;
    const left = Math.max(0, Math.floor(Math.min(x, bx, cx)) - 1),
      right = Math.min(width - 1, Math.ceil(Math.max(x, bx, cx)) + 1);
    const top = Math.max(0, Math.floor(Math.min(y, by, cy)) - 1),
      bottom = Math.min(height - 1, Math.ceil(Math.max(y, by, cy)) + 1);
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const pixel = j * width + i;
        let u = ((by - cy) * (i - cx) + (cx - bx) * (j - cy)) / det,
          v = ((cy - y) * (i - cx) + (x - cx) * (j - cy)) / det,
          w = 1 - u - v;
        if (Math.min(u, v, w) < 0) {
          if (inside[pixel]) continue;
          u = clamp(u);
          v = clamp(v);
          w = clamp(w);
          const sum = u + v + w;
          u /= sum;
          v /= sum;
          w /= sum;
          if (
            (u * x + v * bx + w * cx - i) ** 2 +
              (u * y + v * by + w * cy - j) ** 2 >
            5
          )
            continue;
        } else inside[pixel] = 1;
        for (let k = 0; k < 3; k++)
          mask[pixel * 3 + k] =
            255 *
            (u * field[a * 3 + k] +
              v * field[b * 3 + k] +
              w * field[c * 3 + k]);
      }
  }
  return mask;
}

export class Coat {
  constructor(rig) {
    this.rig = rig;
    this.source = rig.material.map;
    const canvas = document.createElement("canvas");
    const { width, height } = this.source.image;
    canvas.width = width;
    canvas.height = height;
    this.ctx = canvas.getContext("2d", { willReadFrequently: true });
    this.ctx.drawImage(this.source.image, 0, 0);
    this.original = this.ctx.getImageData(0, 0, width, height).data;
    this.output = this.ctx.createImageData(width, height);
    this.map = new T.CanvasTexture(canvas);
    this.map.flipY = this.source.flipY;
    this.map.colorSpace = this.source.colorSpace;
  }
  apply(look) {
    const { width, height, data } = this.output;
    const key = look.seed + "/" + look.pattern;
    if (this.key !== key) {
      this.mask = raster(this.rig, look, width, height);
      this.key = key;
    }
    const body = rgb(look.body),
      accent = rgb(look.accent);
    const { original: base, mask, rig } = this,
      mid = profiles[rig.id][0];
    const amount = look.amount / 100;
    data.set(base);
    for (let i = 0, j = 0; i < base.length; i += 4, j += 3) {
      if (!mask[j]) continue;
      const l = 0.213 * base[i] + 0.715 * base[i + 1] + 0.072 * base[i + 2];
      const strength = (mask[j] / 255) * smooth(l / Math.min(46, mid * 0.56));
      let region = mask[j + 1] / 255;
      // Keep the owl's facial disc pale and follow the original ochre feathers.
      if (rig.id === "owl")
        region = Math.max(
          region * 0.78,
          smooth((base[i] - base[i + 2] - 42) / 90) * 0.86,
        );
      const f = mask[j + 2] / 255;
      const blend = clamp(region + (1 - 2 * region) * amount * f * f * 0.86);
      const shade = (l / mid) ** 0.82 * (1 + (f - 0.5) * amount * 0.32);
      for (let k = 0; k < 3; k++) {
        const tint =
          mix(body[k], accent[k], blend) * shade + (base[i + k] - l) * 0.08;
        // Compress the brightest tones without flattening fine texture detail.
        data[i + k] = mix(
          base[i + k],
          tint > 220 ? 220 + (35 * (tint - 220)) / (tint - 185) : tint,
          strength,
        );
      }
    }
    this.ctx.putImageData(this.output, 0, 0);
    this.map.needsUpdate = true;
    rig.material.map = this.map;
  }
  dispose() {
    this.rig.material.map = this.source;
    this.map.dispose();
  }
}
