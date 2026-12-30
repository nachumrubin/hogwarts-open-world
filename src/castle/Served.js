// The owner's models that stand about the castle in numbers: suits of armour, plates of
// food and all the furniture. A mason notes where each one goes; they are drawn together, plainer the farther off they are.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clock } from "../kit";
import { furnished } from "./Stone";

const files = new Map();
export function fetchModel(kind) {
  if (!files.has(kind)) {
    const url = globalThis.highlandSport?.["castle." + kind] || import.meta.env.BASE_URL + "castle/" + kind + ".glb";
    files.set(kind, new GLTFLoader(new T.LoadingManager()).loadAsync(url).catch((e) => { files.delete(kind); throw e; }));
  }
  return files.get(kind);
}
// What a room is furnished with, fetched before anybody goes in: what they would miss first, first, and a few at a time.
export function prepare(stands) {
  const main = (k) => /table|chair|bar|stool|counter|desk/.test(k), list = Object.keys(stands ?? {}).sort((a, b) => main(b) - main(a));
  const next = () => { const kind = list.shift(); return kind && fetchModel(kind).catch(() => {}).then(next); };
  for (let i = 0; i < 4; i++) next();
}
// How far each level of detail is good for, in metres.
const REACH = { piano: [6, 20], suitcases: [4, 14], owlcage: [4, 14], trolley: [6, 20], trainseat: [5, 12], knight: [7, 18], platter: [2.2, 5.5], breakfast: [2.2, 5.5], pancakes: [2.2, 5.5], goblet: [1.8, 6], jug: [2.2, 7], throne: [5, 26], bed: [14, 40], leaf: [5, 24], lectern: [6, 26], readstand: [4, 18], appletree: [14, 40], stove: [6, 22], nightstand: [4, 14], cage: [5, 16], mandrake: [4, 14], succulent: [4, 14], clover: [4, 14], firebowl: [5, 18], candlestand: [5, 24], orb: [5, 16], cushion: [4, 14], hourglass: [8, 34], bookcase: [2.4, 5.5], bench: [2.4, 11], torch: [5, 22], phials: [2.6, 9], potions: [2.6, 9], bust: [5, 60], chair: [4, 26], chandelier: [7, 40] };
// Furniture is lit by the room it stands in. mean: how light it is as a rule, against which a dye is judged.
const LOOK = {
  piano: { gain: 1.5, sheen: 0.12 }, suitcases: { gain: 1.9, sheen: 0.08 }, owlcage: { gain: 1.8, sheen: 0.4 }, trolley: { gain: 1.25, sheen: 0.12 }, trainseat: { gain: 1.3, sheen: 0.12 },
  chair: { gain: 2.3, mean: 0.05 }, armchair: { gain: 2, mean: 0.055, sheen: 0.16 }, sofa: { gain: 1.7, mean: 0.12, sheen: 0.16 }, bookcase: { gain: 1.15 }, desk: { gain: 1.7, sheen: 0.1 }, bench: { gain: 1.7 },
  torch: { gain: 1.9, sheen: 0.2 }, chandelier: { gain: 1.9 }, goblet: { gain: 1.5, sheen: 0.9 }, cauldron: { gain: 2.2, sheen: 0.25 }, phials: { gain: 1.6, sheen: 0.4, glow: 0.22 }, potions: { gain: 1.6, sheen: 0.4, glow: 0.22 },
  trunk: { gain: 1.8 }, fireplace: { gain: 1.6, sheen: 0 }, oven: { gain: 2, sheen: 0, mean: 0.06 }, dummy: { gain: 1.4, sheen: 0 }, throne: { gain: 1.7 }, jug: { gain: 1.7, sheen: 0.9, mean: 0.45 }, bed: { gain: 2.4, sheen: 0 }, telescope: { gain: 1.5, sheen: 0.5 }, leaf: { gain: 2.6, mean: 0.05 }, lectern: { gain: 1.9, sheen: 0.5 }, readstand: { gain: 1.5 }, appletree: { gain: 1.1, sheen: 0 }, stove: { gain: 2.2, sheen: 0.2 }, nightstand: { gain: 1.8 }, cage: { gain: 1.7, sheen: 0.6 },
  mandrake: { gain: 1.4, sheen: 0.04 }, succulent: { gain: 0.95, sheen: 0.04 }, clover: { gain: 1, sheen: 0.04 }, firebowl: { gain: 2, sheen: 0.1 }, candlestand: { gain: 1.9, sheen: 0.4 }, orb: { gain: 1.4, sheen: 0.4, glow: 0.1 }, cushion: { gain: 1.3, mean: 0.12, sheen: 0 }, hourglass: { gain: 1.5, sheen: 0.2 }, crystal: { gain: 1.4, sheen: 0.6, mean: 0.2, glow: 0.8 }, bust: { gain: 1.1, sheen: 0.15 },
};
const FURNITURE = ["knight", "goblet", ...Object.keys(LOOK)];
export const fetchFurniture = () => { for (const kind of FURNITURE) fetchModel(kind).catch(() => {}); };
// What the shops sell is only fetched by whoever goes in: how far the two finer levels reach, then gain, sheen and glow.
for (const [kinds, near, far, gain, sheen = 0.12, glow = 0] of [
  ["jar lollipops chocbox butterbeer teapot teacup macarons biter ink letters bombs top fudge", 3.4, 7, 1.9, 0.3], ["frog", 3.4, 9, 1.8, 0.5], ["sweets socks cloth scrolls parcel books quill spellbook wreath", 3.4, 8, 1.6, 0.05],
  ["bottle box_ rocket radio balls till", 3.4, 8, 1.7, 0.25], ["scales gadget armillary gramophone", 3.4, 9, 1.9, 0.5], ["cask stool round writingdesk hatstand perch toychest counter", 4, 12, 1.7, 0.1], ["teatable cherub", 4.5, 12, 2.1, 0.15], ["shelf", 4, 14, 2.6, 0.08], ["robe boar goat", 4, 12, 1.7, 0.04], ["bank-counter", 5, 14, 1.5, 0.12], ["kitchen-sink", 5, 13, 1.2, 0.2], ["farm-table", 5, 14, 1.35, 0.1], ["writing-stand", 4, 12, 1.7, 0.12], ["vault-door", 5, 15, 1.5, 0.5], ["mine-cart", 6, 20, 3, 0.3], ["coin-heap", 4, 12, 1.6, 0.9, 0.05], ["gold-bars", 4, 12, 1.7, 1.1, 0.06], ["money-bag", 4, 12, 1.7, 0.4, 0.03], ["silver-ingots", 4, 12, 1.5, 1, 0.03],
  ["kitchen-island", 4, 11, 1.7, 0.12], ["bouquet", 2.6, 8, 1.7, 0.08], ["cottage-bed", 5, 13, 1.35, 0.04], ["ladder quidditch-gear", 5, 14, 1.6, 0.08], ["dark-cabinet", 5, 14, 3, 0.15], ["drawers", 5, 14, 1.5, 0.15], ["book-pile", 4, 11, 1.7, 0.06], ["sundae", 3, 8, 1.3, 0.35], ["toad", 3, 8, 1.8, 0.35],
  ["rat-cage", 3, 8, 2.1, 0.35], ["glass-case", 5, 14, 1.6, 0.25], ["pub-bar", 6, 14, 1.5, 0.3], ["great-bar", 7, 16, 2.1, 0.3], ["candle-ring", 6, 18, 2.4, 0.2], ["pub-table", 4, 12, 1.5, 0.2], ["pub-chair", 3.5, 10, 2.6, 0.08], ["jar-dresser", 5, 13, 2.2, 0.15], ["pantry", 5, 13, 1.7, 0.15], ["iron-cage", 3, 8, 2, 0.25], ["ice-counter", 6, 14, 1.25, 0.25], ["withered-hand", 4, 9, 2.2, 0.15], ["mistletoe", 3.4, 8, 1.4, 0.06], ["snowy-owl", 4, 12, 3.4, 0.03],
]) for (const kind of kinds.split(" ")) { REACH[kind] = [near, far]; LOOK[kind] = { gain, sheen, glow }; }
const cooked = new Map(), warm = new WeakMap();
export async function parts(kind, room) {
  const { scene } = await fetchModel(kind);
  if (!cooked.has(kind)) {
    const levels = []; let map, card;
    scene.traverse((o) => { if (!o.isMesh) return; levels[+o.name.slice(1)] = o.geometry; if (o.name === "L0") map = o.material.map; else if (o.name === "L2" && !o.geometry.attributes.color) card = o.material.map; });
    map.anisotropy = 6;
    if (LOOK[kind]) cooked.set(kind, { levels, map, card });
    else {
      const gloss = kind === "knight" ? { side: T.DoubleSide, specular: 0x5c6066, shininess: 30 } : { specular: 0x1c1a18, shininess: 40 };
      cooked.set(kind, { levels, near: new T.MeshPhongMaterial({ map, ...gloss }), far: new T.MeshPhongMaterial({ vertexColors: true, ...gloss, specular: 0x111111 }) });
    }
  }
  const made = cooked.get(kind);
  if (made.near) return made;
  // One pair of materials for each kind in each room.
  if (!warm.has(room)) warm.set(room, {});
  const { levels, map, card } = made, [near, far] = (warm.get(room)[kind] ??= [furnished(room, map, LOOK[kind]), furnished(room, card, LOOK[kind])]);
  return { levels, near, far, dyed: true };
}
// `spots`: a matrix for each one.
export function serve(room, kind, spots) {
  let state = 0, retry = 0, meshes, next = 0;
  const at = spots.map((m) => new T.Vector3().setFromMatrixPosition(m)), swinging = spots.filter((m) => m.swing), colour = new T.Color();
  const dyes = spots.map((m) => m.dye ? [...colour.set(m.dye[0]).toArray(), m.dye[1]] : [0, 0, 0, 0]);
  room.updates.push((dt, p) => {
    const t = clock.value;
    if (!meshes) {
      if (state || t < retry) return;
      state = 1;
      parts(kind, room).then(({ levels, near, far, dyed }) => {
        meshes = levels.map((g, l) => {
          if (dyed) { const own = new T.BufferGeometry(); own.index = g.index; Object.assign(own.attributes, g.attributes); own.setAttribute("dye", new T.InstancedBufferAttribute(new Float32Array(spots.length * 4), 4)); g = own; }
          const o = new T.InstancedMesh(g, l < 2 ? near : far, spots.length); o.name = kind; o.count = 0; o.frustumCulled = false; o.layers.enable(1); room.group.add(o); return o;
        });
        next = 0;
      }).catch((e) => { state = 0; retry = t + 8; console.warn("Not served", kind, e); });
      return;
    }
    // Sorted again a few times a second. In a house of several floors, another floor is far away.
    if (t < next && next - t < 1 && !swinging.some((m) => m.swing.moved)) return;
    for (const m of swinging) m.swing.moved = false;
    next = t + 0.2;
    const full = [0, 0, 0], [near, far] = REACH[kind] ?? [6, 60];
    spots.forEach((m, i) => { const e = Math.abs(at[i].y - p.y), d = Math.hypot(at[i].x - p.x, room.storeys ? e + 5 * Math.max(0, e - 1.9) : e, at[i].z - p.z), l = d < near ? 0 : d < far ? 1 : 2, n = full[l]++; meshes[l].setMatrixAt(n, m); meshes[l].geometry.attributes.dye?.setXYZW(n, ...dyes[i]); });
    meshes.forEach((o, l) => { o.count = full[l]; o.instanceMatrix.needsUpdate = true; if (o.geometry.attributes.dye) o.geometry.attributes.dye.needsUpdate = true; });
  });
}
// One by itself that can be moved about. What lies below `foot` stays put.
export function figure(room, kind, x, y, z, foot) {
  const still = new T.Group(), turning = new T.Group();
  still.position.set(x, y, z); still.add(turning); room.extras.push(still);
  let state = 0, retry = 0;
  room.updates.push(() => {
    const t = clock.value;
    if (state || t < retry) return;
    state = 1;
    parts(kind, room).then(({ levels: [g], near }) => {
      const low = [], high = [], { array } = g.index, h = g.attributes.position;
      for (let i = 0; i < array.length; i += 3) ((h.getY(array[i]) + h.getY(array[i + 1]) + h.getY(array[i + 2])) / 3 < foot ? low : high).push(array[i], array[i + 1], array[i + 2]);
      for (const [to, index] of [[still, low], [turning, high]]) { const own = new T.BufferGeometry(); Object.assign(own.attributes, g.attributes); own.setIndex(index); const o = new T.Mesh(own, near); o.layers.enable(1); to.add(o); }
    }).catch((e) => { state = 0; retry = t + 8; console.warn("Not served", kind, e); });
  });
  return turning;
}
