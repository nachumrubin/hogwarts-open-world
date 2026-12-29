// Who has which house in Diagon Alley: from `s0` to `s1` up the street, on which side, how it is
// built and what its front says. `enter`: the room behind the door, for the shops that let you in.
import { ALLEY, KNOCK, SQUARE, X, Z, alleyGround, crook, edge, mouth } from "./AlleyLand";

const { sin, cos, atan2, hypot } = Math;
const CREAM = 0xf2e6cc, WHITE = 0xf4f0e6, OCHRE = 0xe8cf9c, PINK = 0xe8c4b0, SAGE = 0xc8d0b4, GREY = 0xd2cdc2, OAK = 0x6b5848, BLACK = 0x3c342e, RED = 0xf0dcd0;
const L = [
  [0.7, 7.6, { name: "Potage’s Cauldron Shop", enter: "cauldrons", colour: 0x2c3a34, goods: "cauldrons", sign: "cauldron", floors: 2, frame: BLACK, tone: WHITE, door: 1 }],
  [7.6, 13, { name: "Slug & Jiggers Apothecary", enter: "apothecary", colour: 0x4a3a26, goods: "jars", sign: "mortar", floors: 3, wall: "brick", tone: RED, roof: "eaves", door: -1 }],
  [13, 19.4, { name: "Eeylops Owl Emporium", enter: "eeylops", colour: 0x1f2f3c, goods: "cages", sign: "owl", floors: 2, frame: OAK, tone: OCHRE, door: 1, lean: 0.42 }],
  [19.4, 25.4, { name: "Twilfitt & Tatting’s", colour: 0x5a2438, goods: "robes", sign: "robe", floors: 3, tone: GREY, trim: 0xf0ece0, roof: "eaves", door: -1, shutters: 0x5a3a44 }],
  [25.4, 34.6, { name: "Flourish & Blotts", enter: "flourish", colour: 0x7a1f1c, goods: "books", sign: "book", floors: 2, frame: BLACK, tone: CREAM, door: 1, pitch: 0.6, every: 1.9 }],
  [34.6, 41, { name: "Obscurus Books", colour: 0x33472e, goods: "books", sign: "quill", floors: 3, wall: "brick", tone: 0xe8d0c0, roof: "eaves", door: 1 }],
  [41, 49, { name: "Gambol & Japes · Wizarding Jokes", enter: "gambol", colour: 0x8c4a14, goods: "jokes", sign: "joker", floors: 2, frame: OAK, tone: SAGE, door: -1, awning: 0xb8402c }],
  [49, 55.2, { name: "Rosa Lee Teabag", colour: 0x6a4a5a, goods: "tea", sign: "teapot", floors: 3, tone: PINK, trim: 0xf8f0e4, roof: "eaves", door: 1, flowers: true, deep: 4 }],
  [55.2, 65.8, { name: "Florean Fortescue’s Ice-Cream Parlour", enter: "fortescue", colour: 0x7fae9c, field: "#3f6f62", goods: "ices", sign: "cone", floors: 2, tone: WHITE, trim: 0xffffff, frame: 0x8a6a50, door: 0, awning: 0xd98a94, flowers: true, pitch: 0.55, bow: false, sill: 0.5 }],
  [65.8, 71.6, { name: "Wiseacre’s Wizarding Equipment", colour: 0x243a52, goods: "brass", sign: "scales", floors: 3, wall: "brick", tone: RED, roof: "eaves", door: -1, deep: 4 }],
  [71.6, 78, { name: "Broomstix", colour: 0x3c5a2c, goods: "jars", sign: "broom", floors: 2, frame: BLACK, tone: OCHRE, door: 1 }],
  [78, 88, { name: "Weasleys’ Wizard Wheezes", enter: "wheezes", colour: 0xc85a10, field: "#5a1f7a", ink: "#ffd24a", leaf: 0x6a2a8a, goods: "jokes", sign: "star", floors: 3, tone: 0xe0a0c0, trim: 0xffd060, frame: 0x7a3a9a, door: 0, bow: false, sill: 0.45, pitch: 0.5, wide: 1.25, tiles: 0xb07ac0 }],
  [88, 95, { name: "Second-Hand Robes", colour: 0x5a4a3a, goods: "robes", sign: "robe", floors: 2, tone: GREY, frame: OAK, door: -1, lean: 0.46 }],
  [95, 106.4, { name: "The Daily Prophet", colour: 0x22262a, goods: "papers", sign: "quill", floors: 3, wall: "brick", tone: 0xd8c8bc, roof: "eaves", door: 1, wide: 1.15 }],
  [106.4, 111.2, { floors: 3, tone: CREAM, frame: BLACK, deep: 4, door: 1 }],
  [111.2, 120, { name: "Eylander & Sons · Moneychangers", colour: 0x2a4038, goods: "brass", sign: "scales", floors: 3, wall: "brick", tone: RED, roof: "eaves", door: 1 }],
  [120, 131, { floors: 3, tone: OCHRE, frame: OAK, door: -1, shutters: 0x3c5a4c }],
], R = [
  [0.7, 8, { name: "Madam Malkin’s Robes for All Occasions", enter: "malkin", colour: 0x4a2a5c, goods: "robes", sign: "robe", floors: 2, tone: PINK, frame: OAK, door: -1, trim: 0xf0ece0 }],
  [8, 14.4, { name: "Scribbulus Writing Instruments", colour: 0x24344c, goods: "quills", sign: "quill", floors: 3, wall: "brick", tone: RED, roof: "eaves", door: 1 }],
  [14.4, 20.6, { name: "Magical Menagerie", enter: "menagerie", colour: 0x2f4a26, goods: "cages", sign: "cat", floors: 2, tone: OCHRE, frame: BLACK, door: -1, lean: 0.4 }],
  [20.6, 29, { name: "Quality Quidditch Supplies", enter: "quidditch", colour: 0x20406a, goods: "quidditch", sign: "broom", floors: 2, tone: WHITE, frame: BLACK, door: 1, pitch: 0.62 }],
  [29, 33.8, { name: "Ollivanders", enter: "ollivander", colour: 0x2a221c, ink: "#c9a45a", goods: "wand", sign: "wand", floors: 3, tone: 0xc8baa0, model: "wand-shop", set: 0.9, board: 2.95, door: 0 }],
  [33.8, 41, { name: "Amanuensis Quills", colour: 0x51604a, goods: "quills", sign: "quill", floors: 2, tone: GREY, roof: "eaves", door: 1, shutters: 0x46584a, flowers: true }],
  [41, 47.2, { name: "Whizz Hard Books", colour: 0x6a3a1c, goods: "books", sign: "book", floors: 3, tone: CREAM, frame: OAK, door: -1 }],
  [47.2, 53, { name: "Junk Shop", colour: 0x55504a, goods: "brass", sign: "bottle", floors: 2, wall: "brick", tone: 0xd0bcb0, door: 1, roof: "eaves", lean: 0.44 }],
  [53, 61, { name: "Mr Mulpepper’s Apothecary", colour: 0x26503c, goods: "jars", sign: "mortar", floors: 2, tone: WHITE, frame: BLACK, door: -1 }],
  [61, 68, { name: "Sugarplum’s Sweets Shop", colour: 0xb0607a, field: "#7a2f4a", goods: "sweets", sign: "cone", floors: 3, tone: 0xf4dcd4, trim: 0xffffff, roof: "eaves", door: 1, awning: 0xd06a88, flowers: true }],
  [68, 74.6, { name: "J. Pippin’s Potions", colour: 0x3c2a52, goods: "jars", sign: "bottle", floors: 2, tone: SAGE, frame: OAK, door: -1 }],
  [74.6, 82, { name: "Globus Mundi Travel", colour: 0x1c4a5a, goods: "brass", sign: "star", floors: 3, model: "corner-shop", set: 3.3, back: 5, board: 3.35, door: 0 }],
  [82, 89.4, { name: "Eagle Owl Post", colour: 0x6a5020, goods: "papers", sign: "owl", floors: 2, tone: OCHRE, frame: BLACK, door: -1 }],
  [89.4, 100, { name: "Magical Instruments", colour: 0x4a2a1c, goods: "brass", sign: "star", floors: 3, tone: CREAM, frame: OAK, door: 1, deep: 5 }],
  [104.4, 106.6, { floors: 3, tone: GREY, frame: BLACK, deep: 2, every: 1.4 }],
  [106.6, 111.2, { floors: 3, wall: "brick", tone: RED, deep: 1.6, roof: "eaves", door: 1 }],
  [111.2, 120, { name: "Gringotts Exchange & Pledges", colour: 0x2c2c34, goods: "brass", sign: "scales", floors: 3, tone: WHITE, frame: BLACK, deep: 4, door: -1 }],
  [120, 131, { floors: 3, model: "green-house", set: 3.7, back: 5, door: 0 }],
];
// What two hundred years of tenants have built on to them, and in what colours.
const TEAL = 0x2f6a68, PLUM = 0x7a2148, CLARET = 0x8a2226, MUSTARD = 0xc08a2a, BLUE = 0x34608a, MOSS = 0x4c6a34, WEATHER = 0x8a8076;
// Fresh gloss: the same colours, stronger and lighter than the shade they stand in.
const bright = (c) => { const q = [c >> 16, (c >> 8) & 255, c & 255], m = Math.max(...q), k = Math.max(1, 116 / m); return q.reduce((a, v) => a * 256 + Math.round(Math.min(255, (v * 0.94 + m * 0.06) * k)), 0); };
const ADDED = {
  "Potage’s Cauldron Shop": { big: "cauldrons", hung: 0.12, pent: true, bays: [[-0.2, 1, 1.9, CLARET]], tone: 0xd8b09a, frame: WEATHER, floors: 3 },
  "Slug & Jiggers Apothecary": { big: "mortar", hung: -0.25, bays: [[0.05, 0, 2.1, MOSS], [0.05, 1, 1.7, MOSS]] },
  "Eeylops Owl Emporium": { pent: true, balcony: 1, floors: 3, frame: WEATHER, turret: 1, tiles: 0x7c8a98 },
  "Twilfitt & Tatting’s": { big: "scissors", hung: -0.1, bays: [[-0.22, 0, 1.7, PLUM], [0.24, 1, 1.7, PLUM]], tone: 0xc0a8b4 },
  "Flourish & Blotts": { big: "book", hung: 0.28, bays: [[-0.26, 0, 2.2, CLARET], [0.24, 0, 2.2, CLARET]], floors: 3, frame: 0x4a3c34 },
  "Obscurus Books": { pent: true, tin: true, balcony: 1, bays: [[0.18, 0, 1.8, TEAL]] },
  "Gambol & Japes · Wizarding Jokes": { big: "star", hung: -0.2, bays: [[0, 0, 2.4, MUSTARD]], frame: 0x7a3a2a, tone: 0xe0c070, tiles: 0x9a4a3a },
  "Rosa Lee Teabag": { big: "teapot", hung: 0.1, balcony: 0, bays: [[-0.2, 1, 1.7, 0xb0607a]] },
  "Florean Fortescue’s Ice-Cream Parlour": { big: "cone", hung: 0.34, bays: [[-0.27, 0, 2.2, 0xd88a98], [0.02, 0, 2, 0x8ac0a8]], balcony: 1, turret: -1, tiles: 0xb07a8a },
  "Wiseacre’s Wizarding Equipment": { pent: true, bays: [[0.1, 1, 1.9, BLUE]], big: "key", hung: -0.3 },
  Broomstix: { big: "broom", hung: 0, pent: true, floors: 3, frame: WEATHER, balcony: 1 },
  "Weasleys’ Wizard Wheezes": { bays: [[-0.32, 0, 1.9, 0xd86a10], [0.32, 0, 1.9, 0x6a2a8a]] },
  "Second-Hand Robes": { pent: true, big: "hat", hung: 0.2, bays: [[-0.2, 1, 1.8, MOSS]], floors: 3 },
  "The Daily Prophet": { big: "quill", hung: -0.2, balcony: 1, bays: [[0.24, 0, 2.2, 0x2c3a44]] },
  "Eylander & Sons · Moneychangers": { bays: [[0, 0, 2.2, TEAL]], balcony: 1, big: "key", hung: 0.3 },
  "Madam Malkin’s Robes for All Occasions": { big: "scissors", hung: -0.1, bays: [[0.22, 0, 2, PLUM]], pent: true, tin: true, floors: 3, frame: 0x5a4048 },
  "Scribbulus Writing Instruments": { big: "quill", hung: 0.2, balcony: 1, bays: [[-0.2, 0, 1.8, BLUE]] },
  "Magical Menagerie": { pent: true, floors: 3, bays: [[0.1, 1, 2, MOSS]], tiles: 0x6a8a6a },
  "Quality Quidditch Supplies": { big: "broom", hung: -0.05, bays: [[-0.28, 0, 2, BLUE], [0.28, 0, 2, BLUE]], balcony: 1, floors: 3, frame: 0x3c4a5a },
  "Amanuensis Quills": { pent: true, bays: [[0.2, 1, 1.8, TEAL]], turret: 1, floors: 3, tone: 0xb8c4a8 },
  "Whizz Hard Books": { big: "book", hung: -0.22, bays: [[0.16, 0, 2, CLARET], [0.16, 1, 1.7, CLARET]] },
  "Junk Shop": { pent: true, tin: true, floors: 3, balcony: 1, big: "key", hung: 0.2 },
  "Mr Mulpepper’s Apothecary": { big: "bottle", hung: 0.24, bays: [[-0.16, 0, 2.3, TEAL]], frame: WEATHER, tiles: 0x5a8a84, tone: 0xc8dccc },
  "Sugarplum’s Sweets Shop": { big: "cone", hung: -0.26, balcony: 1, bays: [[0.2, 0, 1.9, 0xd0607c]] },
  "J. Pippin’s Potions": { big: "bottle", hung: -0.2, pent: true, floors: 3, bays: [[0.2, 1, 1.8, 0x5a3a8a]], frame: 0x4a3a5a },
  "Eagle Owl Post": { floors: 3, turret: 1, balcony: 1, bays: [[-0.2, 0, 1.9, MUSTARD]] },
  "Magical Instruments": { big: "star", hung: 0.1, bays: [[-0.28, 0, 2.2, BLUE], [0.28, 1, 2, CLARET]], balcony: 2 },
  "Gringotts Exchange & Pledges": { balcony: 1, bays: [[0.2, 0, 2.1, 0x2c3a5a]] },
};
for (const l of [L, R]) for (const [, , o] of l) if (!o.model) { Object.assign(o, ADDED[o.name] ?? (o.name ? {} : { bays: [[0, 0, 1.8, TEAL]], balcony: 1 })); if (o.colour && o.name !== "Weasleys’ Wizard Wheezes") o.colour = bright(o.colour); o.lean = (o.lean ?? 0.34) * (o.floors > 2 ? 1.12 : 1.4); }
const DIM = 0x8f8678;
// Knockturn Alley, by `q`. North of it first, then the south side, then the end.
const N = [
  [0.6, 6.4, { floors: 2, tone: DIM, frame: 0x3a322c, deep: 2, door: 1 }],
  [6.4, 13.6, { name: "Noggin & Bonce · Shrunken Heads", colour: 0x2a2620, goods: "skulls", sign: "skull", floors: 2, wall: "brick", tone: 0x8a7c74, door: 1, deep: 2, roof: "eaves" }],
  [13.6, 23, { name: "Borgin and Burkes", enter: "borgin", colour: 0x1c1e1c, ink: "#a8a07c", goods: "dark", sign: "skull", floors: 2, tone: 0x857a6c, model: "dark-shop", set: 3, back: 4, board: 3.5, door: 0 }],
  [23, 30, { name: "Poisonous Candles", colour: 0x24301f, goods: "candles", sign: "bottle", floors: 2, tone: DIM, model: "crooked-shop", set: 2.6, board: 3.9, door: 0 }],
  [30, 38, { floors: 3, wall: "brick", tone: 0x857870, door: 1, deep: 4, roof: "eaves" }],
  [38, 46, { name: "Ye Olde Curiosities", colour: 0x32241c, goods: "dark", sign: "star", floors: 2, tone: DIM, frame: 0x302822, door: -1, deep: 4 }],
], S = [
  [0.6, 8, { floors: 2, tone: 0x9a8f80, frame: 0x3a322c, door: -1, deep: 2 }],
  [8, 15, { name: "Cobweb & Bones", colour: 0x26222c, goods: "skulls", sign: "skull", floors: 3, wall: "brick", tone: 0x8a7c74, door: 1, deep: 3, roof: "eaves" }],
  [15, 24, { name: "The White Wyvern", colour: 0x3a2f26, goods: "bottles", sign: "bottle", floors: 2, tone: DIM, frame: 0x2e2824, door: -1, deep: 5 }],
  [24, 32, { name: "Spiders · Large and Small", colour: 0x1f2420, goods: "cages", sign: "star", floors: 2, tone: 0x857a6c, frame: 0x302822, door: 1, deep: 5 }],
  [32, 46, { floors: 3, wall: "brick", tone: 0x80746c, door: -1, deep: 5, roof: "eaves" }],
];
const row = (side, list) => list.map(([a, b, o]) => ({ ...o, side, from: side < 0 ? [X(edge(-1, b)), Z(b)] : [X(edge(1, a)), Z(a)], to: side < 0 ? [X(edge(-1, a)), Z(a)] : [X(edge(1, b)), Z(b)], at: (a + b) / 2 }));
const lane = (k, list) => list.map(([a, b, o]) => { const P = (q) => [X(mouth + q), Z(crook(q) + k * (KNOCK.half + 0.5))]; return { ...o, dark: true, from: P(k > 0 ? b : a), to: P(k > 0 ? a : b), at: KNOCK.s }; });
export const LOTS = [...row(-1, L), ...row(1, R), ...lane(1, N), ...lane(-1, S)];
for (const o of LOTS) {
  const [a, b] = [o.from, o.to]; o.w = hypot(b[0] - a[0], b[1] - a[1]); o.yaw = atan2(b[1] - a[1], -(b[0] - a[0])); o.x = (a[0] + b[0]) / 2; o.z = (a[1] + b[1]) / 2;
  // Where its door is, across the front, and how high the ground is there.
  const dw = o.enter ? 1.16 : 1.02; o.dx = o.door ? o.door * (o.w / 2 - (o.name ? dw / 2 + 0.34 : 0.95)) : 0; o.out = (u, v) => [o.x + u * cos(o.yaw) + v * sin(o.yaw), o.z - u * sin(o.yaw) + v * cos(o.yaw)];
  o.y = alleyGround(...o.out(o.dx, 0.8)) + 0.02;
}
export const doors = Object.fromEntries(LOTS.filter((o) => o.enter).map((o) => { const [x, z] = o.out(o.dx, 0.22); return [o.enter, { x, z, y: o.y - 0.02, yaw: o.yaw, name: o.name }]; }));
