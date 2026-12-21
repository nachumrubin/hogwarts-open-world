import { accessories, appearance } from "./studentLooks";
import { rigCharacter } from "./character";
import { wardrobeFields, dress, dyeSweater } from "./wardrobe";
import {
  riderPreview,
  uniform,
  uniforms,
  positions,
  wingBeat,
} from "../../src/quidditch";
import { houses } from "../../src/world/approved";
import * as T from "three";
import { human } from "../../src/life";
import { house } from "../../src/region";
import { tower } from "../../src/castle";
import { solid, flush, brick, plain, stone, rock, scene } from "../../src/kit";
import { seeded, rand } from "../../src/land";
import { leaves, grass } from "../../src/nature";
import { specimen } from "../../src/world/specimens";
import { generate, patterns } from "../variants";
import { clone } from "three/addons/utils/SkeletonUtils.js";

export const categories = {
  Creatures: Object.fromEntries(
    [...document.querySelector("#animal").options].map((o) => [
      o.value,
      o.text,
    ]),
  ),
  Humans: { student: "Student", professor: "Professor", ghost: "School ghost" },
  Architecture: {
    cottage: "Timber cottage",
    shop: "Village shop",
    hut: "Stone lodge",
    tower: "Castle tower",
  },
  Props: {},
  Foliage: {
    pine: "Scots pine",
    oak: "Autumn oak",
    birch: "Silver birch",
    meadow: "Meadow grass",
    heather: "Heather",
  },
};
// Register titles at startup. Decode each GLB only when first selected.
export const bundled = globalThis.labModels || {};
for (const [id, asset] of Object.entries(bundled)) {
  categories[asset.category] ??= {};
  categories[asset.category][id] = asset.name;
}
export const garments = Object.entries(bundled).filter(([, a]) => a.garment || a.wearable);
const wand = Object.entries(bundled).find(([, a]) => a.prop === "wand");
export function dependencies(asset) {
  if (!asset?.student && !asset?.rig) return [];
  return [...(asset.student ? garments : []), wand];
}
export const imports = new Map();
export function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
export const isRig = (id) => Object.hasOwn(globalThis.assets, id);
export const category = (id) =>
  Object.keys(categories).find((k) => Object.hasOwn(categories[k], id));
export const groupNames = [
  "Geometry",
  "Palette",
  "Markings",
  "Materials",
  "Accessories",
  "Motion",
];
const common = {
  scale: [1, 0.3, 2, 0.01],
  width: [1, 0.65, 1.4, 0.01],
  depth: [1, 0.65, 1.4, 0.01],
};
const surface = {
  tint: "#ffffff",
  roughness: [0.85, 0, 1, 0.01],
  metalness: [0, 0, 1, 0.01],
  glow: [0, 0, 1, 0.01],
};

export function fields(id) {
  const cat = category(id),
    file = imports.get(id);
  if (file) {
    const m = {};
    file.names.forEach(
      (name, i) => (m["material " + (i + 1) + " · " + name] = file.colors[i]),
    );
    const surfaceDefaults = { ...surface };
    if (bundled[id]) {
      const mat = file.materials[0];
      surfaceDefaults.roughness = [mat.roughness, 0, 1, 0.01];
      surfaceDefaults.metalness = [mat.metalness, 0, 1, 0.01];
    }
    const morph = {};
    for (const name of file.morphs) morph["shape · " + name] = [0, 0, 1, 0.01];
    return {
      ...(bundled[id]?.student
        ? { Appearance: appearance, Wardrobe: wardrobeFields(bundled[id].student, uniforms) }
        : file.stripeMask
          ? { Wardrobe: { house: uniforms } }
          : {}),
      ...(bundled[id]?.sport === "rider"
        ? {
            Quidditch: {
              house: uniforms,
              position: positions,
              throw: ["Pass", "Shot"],
              look: [0, -1, 1, 0.05],
              reach: [0, 0, 1, 0.05],
            },
          }
        : {}),
      ...(bundled[id]?.sport === "snitch"
        ? { Motion: { wingbeats: [6, 1, 12, 0.5] } }
        : {}),
      Geometry: bundled[id]?.student ? {scale:[1,0.82,1.18,0.01], width:[1,0.86,1.14,0.01], depth:[1,0.88,1.12,0.01]} : common,
      Palette: m,
      Materials: surfaceDefaults,
      ...(file.morphs.size ? { Morphs: morph } : {}),
    };
  }
  if (isRig(id))
    return {
      Geometry: {
        ...common,
        ...(id === "weaver" || id === "spider"
          ? { abdomen: [1, 0.85, 1.2, 0.01], legSpan: [1, 0.88, 1.12, 0.01] }
          : { head: [1, 0.88, 1.14, 0.01] }),
        ...(["night", "griff", "unicorn"].includes(id)
          ? { neck: [1, 0.9, 1.1, 0.01] }
          : {}),
        ...(["night", "owl", "griff"].includes(id)
          ? { wings: [1, 0.83, 1.17, 0.01] }
          : {}),
        ...(["night", "owl", "griff", "unicorn", "centaur"].includes(id)
          ? { tail: [1, 0.78, 1.22, 0.01] }
          : {}),
      },
      Palette: { body: "#c19876", accent: "#654838" },
      Markings: { pattern: patterns, intensity: [50, 0, 100, 1] },
      Materials: surface,
      Motion: {
        tempo: [1, 0.4, 1.6, 0.01],
        breathing: [0, 0, 0.025, 0.001],
        ...(!["spider", "weaver"].includes(id)
          ? { curiosity: [0, 0, 1, 0.01], alertRadius: [3, 0.5, 12, 0.1] }
          : {}),
      },
    };
  if (cat === "Humans")
    return {
      Geometry: {
        height: [id === "professor" ? 1.95 : 1.68, 1.25, 2.2, 0.01],
        build: [1, 0.8, 1.25, 0.01],
        posture: [0, -8, 8, 1],
      },
      Palette: {
        skin: "#d59973",
        hair: "#492b21",
        eyes: "#392720",
        robe:
          id === "ghost" ? "#b3f1ff" : id === "student" ? "#202332" : "#43354d",
        house: houses,
      },
      Accessories: { glasses: false, longHair: false },
      Motion: {
        activity: ["Idle", "Walking", "Reading", "Greeting"],
        pace: [1, 0.4, 1.7, 0.05],
        stride: [0.4, 0.15, 0.65, 0.01],
      },
    };
  if (cat === "Architecture")
    return {
      Geometry:
        id === "tower"
          ? {
              radius: [6, 3, 14, 0.1],
              height: [28, 10, 60, 0.5],
              spire: [18, 3, 45, 0.5],
            }
          : {
              width: [id === "shop" ? 9 : 8, 6, 16, 0.1],
              depth: [9, 6, 16, 0.1],
              height: [id === "hut" ? 5 : 8, 4, 14, 0.1],
              pitch: [0.75, 0.46, 1.15, 0.01],
            },
      Palette:
        id === "tower"
          ? { tint: "#ffffff" }
          : { wall: "#cfb696", timber: "#523529", roof: "#555562" },
      Materials: {
        weathering: [0, 0, 1, 0.01],
        moss: [0, 0, 1, 0.01],
        windowLight: [1, 0, 2, 0.05],
      },
      ...(id === "tower"
        ? {}
        : {
            Accessories: {
              chimney: true,
              masonry:
                id === "hut"
                  ? ["Stone", "Plaster", "Brick"]
                  : ["Plaster", "Stone", "Brick"],
              sign: id === "shop" ? "The Copper Kettle" : "",
            },
          }),
    };
  const trunk = !["heather", "meadow"].includes(id);
  return {
    Geometry: {
      height: trunk
        ? [id === "pine" ? 30 : 22, 3, 48, 0.1]
        : [0.6, 0.1, 2, 0.01],
      spread: [trunk ? (id === "pine" ? 0.58 : 0.79) : 2, 0.32, 2.4, 0.01],
      density: [3, 2, 7, 1],
      ...(trunk
        ? {
            radius: [0.47, 0.09, 1.4, 0.01],
            taper: [0.27, 0.05, 0.8, 0.01],
            roots: [5, 0, 12, 1],
          }
        : {}),
    },
    Palette: {
      leaf: {
        pine: "#5d7969",
        oak: "#d09339",
        birch: "#99aa4e",
        heather: "#bf8bb4",
        meadow: "#939953",
      }[id],
      ...(trunk ? { bark: id === "birch" ? "#c6c0aa" : "#493928" } : {}),
    },
    Motion: { sway: [1, 0, 3, 0.05], lean: [0, -12, 12, 1] },
    Ecology: {
      spacing: [trunk ? 13 : 1, 0.3, 30, 0.1],
      jitter: [0.55, 0, 1, 0.05],
    },
  };
}
export function defaults(id) {
  const p = {};
  for (const block of Object.values(fields(id)))
    for (const [key, s] of Object.entries(block))
      p[key] = Array.isArray(s) ? s[0] : s;
  return p;
}
export function vary(id, base, seed, locks = {}, seeds = {}, strength = 1) {
  const p = { ...base };
  for (const [group, block] of Object.entries(fields(id))) {
    if (locks[group]) continue;
    if (bundled[id]?.student && (group === "Palette" || group === "Materials")) continue;
    const key = seeds[group] || seed;
    seeded(hash(id + ":" + group + ":" + key), () => {
      for (const [k, v] of Object.entries(block)) {
        if (group === "Wardrobe" && k === "outfit") continue;
        if (Array.isArray(v)) {
          if (typeof v[0] === "string") p[k] = v[Math.floor(rand() * v.length)];
          else {
            const [mid, lo, hi, step] = v;
            const x = mid + (rand() - 0.5) * (hi - lo) * strength * 0.45;
            p[k] = +Math.min(
              hi,
              Math.max(lo, Math.round(x / step) * step),
            ).toFixed(4);
          }
        } else if (typeof v === "boolean") p[k] = rand() > 0.5;
        else if (v.startsWith("#")) {
          const c = new T.Color(v);
          c.offsetHSL(
            (rand() - 0.5) * strength * (k === "skin" ? 0.036 : 0.19),
            (rand() - 0.5) * 0.22 * strength,
            (rand() - 0.5) * 0.19 * strength,
          );
          p[k] = "#" + c.getHexString();
        }
      }
      if (isRig(id)) {
        const look = generate(id, String(key).slice(0, 32));
        if (group === "Palette") {
          p.body = look.body;
          p.accent = look.accent;
          p.tint = "#ffffff";
        }
        if (group === "Markings") {
          p.pattern = look.pattern;
          p.intensity = Math.min(100, Math.round(look.amount * strength));
          p.patternSeed = look.seed;
        }
      }
    });
  }
  if (!locks.Materials && "roughness" in p) p.surfaceEdited = true;
  if (!locks.Geometry) p.shapeSeed = seeds.Geometry || seed;
  return p;
}
const cards = new Map();
export function build(id, p, count = 1, season = "Summer", individuals = []) {
  const root = new T.Group(),
    motions = [],
    source = imports.get(id);
  const ownedGeometries = new Set(),
    ownedMaterials = new Set(),
    ownedTextures = new Set();
  let mixer,
    clips = source?.model.animations || [];
  if (source) {
    const credit = bundled[id];
    if (credit)
      root.userData.attribution = {
        title: credit.original,
        creator: credit.author || "Meshy",
        source: credit.url || "Meshy task " + credit.task,
        license:
          credit.licenseUrl ||
          credit.license ||
          "https://creativecommons.org/publicdomain/zero/1.0/",
        changes:
          credit.changes ||
          "Mesh simplified, textures resized and model rescaled",
      };
    const subject = clone(source.model.scene);
    root.add(subject);
    const colors = Object.entries(p)
      .filter(([k]) => k.startsWith("material "))
      .map(([, v]) => v);
    const mats = new Map();
    const copy = (m) => {
      if (!mats.has(m)) {
        const n = m.clone();
        n.color
          ?.set(colors[source.materials.indexOf(m)])
          .multiply(new T.Color(p.tint));
        if (n.roughness !== undefined && p.surfaceEdited) {
          n.roughness = p.roughness;
          n.metalness = p.metalness;
        }
        if (n.emissive && p.glow)
          n.emissive.copy(n.color).multiplyScalar(p.glow);
        if (n.map && source.stripeMask)
          dyeSweater(n, source.stripeMask, p.house, ownedTextures);
        mats.set(m, n);
        ownedMaterials.add(n);
      }
      return mats.get(m);
    };
    subject.traverse((o) => {
      if (o.material)
        o.material = Array.isArray(o.material)
          ? o.material.map(copy)
          : copy(o.material);
      for (const [k, i] of Object.entries(o.morphTargetDictionary || {}))
        if (p["shape · " + k] !== undefined)
          o.morphTargetInfluences[i] = p["shape · " + k];
    });
    let wardrobe, anchor;
    if (credit?.student) {
      wardrobe = Object.fromEntries(
        garments.map(([key, asset]) => {
          const garment = imports.get(key);
          return [
            asset.garment || asset.wearable,
            {
              mesh: garment.model.scene.getObjectByProperty("isMesh", true),
              stripeMask: garment.stripeMask,
            },
          ];
        }),
      );
      anchor = dress(
        subject,
        credit,
        p,
        wardrobe,
        ownedMaterials,
        ownedTextures,
        ownedGeometries,
      );
    }
    if (credit?.student || credit?.rig)
      clips = rigCharacter(
        subject,
        credit,
        p,
        ownedGeometries,
        imports.get(wand[0]).model.scene.getObjectByProperty("isMesh", true),
      );
    if (anchor) accessories(subject,anchor,p,wardrobe,ownedMaterials,ownedGeometries,ownedTextures);
    if (credit?.sport === "rider") {
      const material = subject.getObjectByName("Rider").material;
      const map = uniform(material.map, p.house);
      if (map !== material.map) ownedTextures.add(map);
      material.map = map;
      const preview = riderPreview(subject, p);
      preview(0);
      motions.push(preview);
    }
    if (credit?.sport === "snitch") {
      const beat = wingBeat(subject);
      motions.push((t) => beat(t, p.wingbeats));
    }
    root.scale.set(p.width * p.scale, p.scale, p.depth * p.scale);
    const bounds = new T.Box3().setFromObject(root, true),
      c = bounds.getCenter(new T.Vector3());
    root.position.set(-c.x, -bounds.min.y, -c.z);
    if (clips.length) mixer = new T.AnimationMixer(subject);
  } else if (category(id) === "Humans") {
    for (let i = 0; i < count; i++) {
      const q = individuals[i] || p;
      const { group, pose } = human(
        id === "ghost" ? 0 : id === "professor" ? 1 : q.longHair ? 3 : 2,
        q,
      );
      root.add(group);
      const scale = q.height / (id === "professor" ? 2.06 : 1.73);
      group.scale.set(scale * q.build, scale, scale * q.build);
      const cols = Math.ceil(Math.sqrt(count));
      group.position.set(
        ((i % cols) - (cols - 1) * 0.5) * 1.3,
        0,
        (Math.floor(i / cols) - (Math.ceil(count / cols) - 1) * 0.5) * 1.55,
      );
      motions.push((t) => {
        t = t * q.pace + i * 0.51;
        pose(
          q.activity === "Walking",
          q.activity === "Reading",
          t * 5,
          t,
          q.stride,
        );
        if (q.activity === "Greeting") {
          group.children[3].rotation.x = -2.25;
          group.children[3].rotation.z = 0.32 + 0.21 * Math.sin(t * 5);
        }
        group.rotation.x = (q.posture * Math.PI) / 180;
        group.position.y =
          id === "ghost"
            ? 0.25 + Math.sin(t * 2) * 0.14
            : q.activity === "Walking"
              ? 0.028 * Math.abs(Math.cos(t * 5))
              : 0.006 * Math.sin(t * 2);
      });
    }
  } else
    seeded(hash(p.shapeSeed || id), () => {
      const before = solid.length,
        first = scene.children.length;
      if (category(id) === "Architecture") {
        if (id === "tower") tower(0, 0, p.radius, p.height, p.spire, 0);
        else
          house(
            0,
            0,
            p.width,
            p.depth,
            p.height,
            0,
            p.sign,
            { Stone: stone, Brick: brick, Plaster: plain }[p.masonry],
            { ...p, base: 0 },
          );
      } else {
        const trunk = !!p.radius;
        if (!cards.has(id))
          cards.set(
            id,
            seeded(hash(id), () =>
              trunk ? leaves(id === "pine") : grass(id === "heather"),
            ),
          );
        const leaf = new T.Color(p.leaf);
        if (season !== "Summer")
          leaf.lerp(
            new T.Color(
              { Spring: 0x97c954, Autumn: 0xd56721, Winter: 0xcad9db }[season],
            ),
            id === "pine" ? 0.25 : 0.62,
          );
        const n = Math.ceil(Math.sqrt(count));
        for (let i = 0; i < count; i++) {
          const x =
              ((i % n) - (n - 1) / 2 + (rand() - 0.5) * p.jitter) * p.spacing,
            z =
              (Math.floor(i / n) - (n - 1) / 2 + (rand() - 0.5) * p.jitter) *
              p.spacing;
          specimen(
            { ...p, trunk, leaf },
            cards.get(id),
            count === 1 ? 0 : x,
            0,
            count === 1 ? 0 : z,
            count === 1 ? 1 : 0.72 + rand() * 0.55,
            rand() * Math.PI,
          );
        }
        motions.push(
          (t, wind) =>
            (root.rotation.z =
              ((p.lean + Math.sin(t * 1.45) * wind * p.sway * 0.78) * Math.PI) /
              180),
        );
      }
      flush(true, root);
      solid.length = before;
      for (const o of scene.children.slice(first)) root.add(o);
      if (category(id) === "Architecture")
        root.traverse((o) => {
          if (!o.isInstancedMesh) return;
          const m = o.material;
          if (m.isMeshBasicMaterial || p.tint) {
            o.material = m.clone();
            ownedMaterials.add(o.material);
            o.material.onBeforeCompile = m.onBeforeCompile;
            o.material.customProgramCacheKey = m.customProgramCacheKey;
            if (m.isMeshBasicMaterial)
              o.material.color.multiplyScalar(p.windowLight);
            if (p.tint) o.material.color.multiply(new T.Color(p.tint));
          }
          const mat = new T.Matrix4(),
            c = new T.Color();
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, mat);
            o.getColorAt(i, c);
            c.multiplyScalar(1 - p.weathering * rand() * 0.7);
            if (mat.elements[13] < 3)
              c.lerp(new T.Color(0x44502c), rand() * p.moss);
            o.setColorAt(i, c);
          }
        });
    });
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return {
    root,
    clips,
    mixer,
    update(t, w) {
      motions.forEach((fn) => fn(t, w));
    },
    dispose() {
      mixer?.stopAllAction();
      mixer?.uncacheRoot(mixer.getRoot());
      for (const geometry of ownedGeometries) geometry.dispose();
      for (const texture of ownedTextures) texture.dispose();
      for (const material of ownedMaterials) material.dispose();
      root.removeFromParent();
      const skeletons = new Set();
      root.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.customDepthMaterial?.dispose();
        if (!source && !o.isInstancedMesh && o.isMesh) o.geometry.dispose();
        if (source && o.skeleton) skeletons.add(o.skeleton);
        if (
          o.isInstancedMesh &&
          o.material.isMeshBasicMaterial &&
          o.material.map?.image?.width === 512
        )
          o.material.map.dispose();
      });
      for (const skeleton of skeletons) skeleton.dispose();
    },
  };
}
