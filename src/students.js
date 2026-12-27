import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import catalog from "../tools/lab/meshy/catalog.json";
import { rigCharacter } from "../tools/lab/character";
import { dress, dyeSweater, dyeTie } from "../tools/lab/wardrobe";
import { loadPerson, studentLook as newLook } from "./people";
import { accessories, studentLook } from "../tools/lab/studentLooks";

// Which of the four classmates somebody is, scattered so that neighbours differ.
const slotOf = (number) => (number * 17) % 39;
// All four classmates and both teachers have been recast with new models. Only the faces of the
// Quidditch players still come from the old ones.
const RECAST = { 0: ["girl2", 1.65], 1: ["boy", 1.75], 2: ["girl", 1.65], 3: ["boy2", 1.75] };
// The two teachers keep the hair and skin they were made with.
const TEACHERS = [["teacher2", 1.8, "blue"], ["teacher1", 1.68, "green"]];
export async function loadPeople() {
  const [create, teachers, ...made] = await Promise.all([loadSchool(), Promise.all(TEACHERS.map(([id]) => loadPerson(id))), ...Object.values(RECAST).map(([id]) => loadPerson(id))]);
  const recast = Object.fromEntries(Object.entries(RECAST).map(([slot, [, height]], i) => [slot, (number, style) => made[i](number, newLook(number, style, height))]));
  const teach = (number) => {
    const who = Math.abs(number) % 2;
    const made = teachers[who](number, { eyes: TEACHERS[who][2], house: "Gryffindor", hair: 0, skin: 0, scale: 1 });
    made.actor.name = "Teacher " + number;
    return made;
  };
  return (number, style, professor = false) => (professor ? teach(number) : (recast[slotOf(number) % 4] ?? create)(number, style));
}

// One shared set of source buffers, with independent skeletons and clocks.
let school;
export function loadSchool() {
  return (school ??= loadModels().catch((error) => {
    school = null;
    throw error;
  }));
}
async function loadModels() {
  const files = import.meta.glob(
    "../tools/lab/meshy/{student-[abcd],professor-*,uniform-*,school-tie,carved-wand,hair-*,round-glasses}.glb",
    {
      query: "?url",
      import: "default",
      eager: true,
    },
  );
  const loader = new GLTFLoader(new T.LoadingManager());
  const sources = {};
  await Promise.all(
    Object.entries(files).map(async ([path, url]) => {
      const id = path.split("/").pop().slice(0, -4);
      const gltf = await loader.loadAsync(url);
      const mask = gltf.asset.extras?.houseStripeTexture;
      sources[id] = {
        scene: gltf.scene,
        mesh: gltf.scene.getObjectByProperty("isMesh", true),
        stripeMask: Number.isInteger(mask)
          ? await gltf.parser.getDependency("texture", mask)
          : null,
      };
    }),
  );

  const bodies = new Map(),
    uniforms = new Map();
  function create(face, look) {
    const id = "student-" + face;
    const base = sources[id].scene.clone();
    const geometry = new Set();
    const anchor = dress(
      base,
      catalog[id],
      { ...look, house: null },
      sources,
      new Set(),
      new Set(),
      geometry,
    );
    const clips = rigCharacter(
      base,
      catalog[id],
      look,
      geometry,
      sources["carved-wand"].mesh,
    );
    return { base, anchor, clips };
  }

  return (number, style, professor = false) => {
    if (professor) {
      const id = number % 2 ? "professor-tartan" : "professor-waistcoat";
      if (!bodies.has(id)) {
        const base = sources[id].scene.clone();
        const clips = rigCharacter(
          base,
          catalog[id],
          {},
          new Set(),
          sources["carved-wand"].mesh,
        );
        bodies.set(id, { base, clips });
      }
      const { base, clips } = bodies.get(id);
      const actor = clone(base);
      actor.name = catalog[id].name;
      actor.userData.professor = id;
      actor.scale.setScalar(
        style?.height ? style.height / catalog[id].height : 1,
      );
      return animate(actor, clips, number);
    }
    // Scatter classmates across routes instead of assigning each row one style.
    const slot = slotOf(number);
    const face = "abcd"[slot % 4];
    const index = Math.floor(slot / 4);
    const look = studentLook(face, index);
    look.outfit = "ac".includes(face) ? "Pleated skirt" : "Trousers";
    look.tie = true;
    if (style?.house) look.house = style.house;
    if (style?.glasses !== undefined) look.glasses = style.glasses;
    if (style?.height)
      look.scale = style.height / catalog["student-" + face].height;
    if (style?.build) look.width = style.build;
    const key =
      face + (look.hairstyle === "Original" ? "-original" : "-cropped");
    const dye = look.outfit + look.house;
    if (!bodies.has(key)) bodies.set(key, create(face, look));
    const { base, anchor, clips } = bodies.get(key);
    if (!uniforms.has(dye)) {
      const outfit = base.getObjectByName(look.outfit).material.clone();
      const tie = base.getObjectByName("House tie").material.clone();
      const garment =
        sources[
          look.outfit === "Trousers" ? "uniform-trousers" : "uniform-skirt"
        ];
      dyeSweater(outfit, garment.stripeMask, look.house, new Set());
      tie.map = dyeTie(tie.map, look.house);
      uniforms.set(dye, [outfit, tie]);
    }
    const actor = clone(base);
    actor.name = "Student " + (number + 1);
    actor.userData.student = { face, ...look };
    [
      actor.getObjectByName(look.outfit).material,
      actor.getObjectByName("House tie").material,
    ] = uniforms.get(dye);
    accessories(actor, anchor, look, sources, new Set(), new Set(), new Set());
    actor.scale.set(look.scale * look.width, look.scale, look.scale);
    return { ...animate(actor, clips, number), anchor };
  };
  function animate(actor, clips, number) {
    actor.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true;
      if (o.isSkinnedMesh) {
        o.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.3);
        o.frustumCulled = true;
      }
    });
    const mixer = new T.AnimationMixer(actor);
    const actions = Object.fromEntries(
      clips.map((c) => [c.name, mixer.clipAction(c)]),
    );
    let playing;
    function pose(dt, moving, gathering, t, pace, override) {
      const moment = (t + number * 7.7) % 36;
      const name =
        override ??
        (moving
          ? "Walk"
          : gathering && moment < 2.8
            ? "Wave wand"
            : !gathering && moment < 3.4
              ? "Greet"
              : "Idle");
      const action = actions[name];
      if (action !== playing) {
        playing?.fadeOut(0.22);
        action.reset().play();
        if (playing) action.fadeIn(0.22);
        action.time =
          name === "Walk" || name === "Idle"
            ? (number * 0.53) % action.getClip().duration
            : moment;
        playing = action;
      }
      action.timeScale = moving ? pace / (1.2 * actor.scale.y) : 1;
      mixer.update(dt);
    }
    return { actor, pose };
  }
}
