import { studentLook } from "./studentLooks";
import { modelBytes } from "./resources";
import { levels } from "../../src/creatures";
import * as T from "three";
import {
  lab,
  render,
  camera,
  scene,
  controls,
  rig,
  load,
  dispose as disposeRig,
  refresh,
  applyVariant,
  session,
  time,
  paused,
  pause,
  message,
  download,
} from "../turntable";
import { layout } from "./layout";
import {
  categories,
  bundled,
  dependencies,
  category,
  isRig,
  imports,
  fields,
  defaults,
  build,
  vary,
} from "./catalog";
import { readModel, encodeFiles, exportModel, unloadModel } from "./files";
import {
  env,
  stages,
  weather,
  settings,
  bounds,
  fit,
  tick,
  environment,
} from "./stage";
layout();
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const button = (text, click) => {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = click;
  return b;
};
const press = (b, v) => b.setAttribute("aria-pressed", !!v);
const options = (el, values) =>
  el.replaceChildren(...values.map((v) => new Option(v, v)));
const title = (s) =>
  s.replace(/[A-Z]/g, (m) => " " + m).replace(/^./, (s) => s.toUpperCase());
const copy = structuredClone;
let lodMode = "Original",
  detail = [],
  lodPending,
  activeLOD = 0;
function clearDetail() {
  if (detail.length && rig) rig.mesh.geometry = detail[0];
  for (const geo of detail.slice(1)) geo.dispose();
  detail = [];
  lodMode = "Original";
  activeLOD = 0;
  lodPending = null;
}
async function loadDetail() {
  const target = rig;
  if (detail.length || lodPending) return;
  lodPending = target;
  try {
    const path = globalThis.distances[target.id];
    const raw = await modelBytes(
      globalThis.hostedLab
        ? path
        : "data:application/octet-stream;base64," + path,
    );
    if (target !== rig || !isRig(id) || editing) return;
    detail = [rig.mesh.geometry, ...levels(raw)];
  } catch (e) {
    message("Distance meshes unavailable");
  } finally {
    if (lodPending === target) lodPending = null;
  }
}
function updateDetail() {
  if (!detail.length || editing) return;
  const d = camera.position.distanceTo(controls.target) / size;
  const index =
    lodMode === "Auto"
      ? d < 4
        ? 0
        : d < 9
          ? 1
          : 2
      : ["Original", "Medium", "Low"].indexOf(lodMode);
  if (index === activeLOD) return;
  activeLOD = index;
  rig.mesh.geometry = detail[index];
  rig.mesh.boundingSphere = null;
  rig.mesh.boundingBox = null;
  measure();
}
lab.changed = () => persist();
lab.shortcut = (e) => {
  if (!editing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    $(e.shiftKey ? "#nextStep" : "#backStep").click();
    return true;
  }
  return env.walk && e.code === "Space";
};

const originalFiles = new Map();
const docs = new Map(),
  thumbs = new Map();
let galleryCategory = "Creatures";
let id = $("#animal").value,
  doc,
  subject,
  item,
  size = 1,
  page = "design",
  favor = false,
  editing = false,
  waiting = false,
  dirtyTimer,
  elapsed = 0,
  sim = 0,
  clipTime = 0,
  manual = false,
  clipAction,
  groupSize = 1,
  statsLast = 0,
  frames = 0,
  pinned,
  previewing = false;
const state = () => ({
  p: doc.p,
  locks: doc.locks,
  seeds: doc.seeds,
  seed: doc.seed,
  strength: doc.strength,
  looks: doc.looks,
  record: doc.record,
});
function newDoc(key) {
  return {
    p: defaults(key),
    locks: {},
    seeds: {},
    seed: "1",
    strength: "Natural",
    looks: [],
    record: {
      tags: bundled[key]?.tags || "",
      source: bundled[key]
        ? "Meshy · " + bundled[key].original + " · " + bundled[key].task
        : isRig(key)
          ? "Meshy"
          : imports.has(key)
            ? "Local import"
            : "Highlands",
      license: bundled[key]
        ? bundled[key].license || "CC0 1.0"
        : imports.has(key)
          ? "Unverified"
          : isRig(key)
            ? "Private"
            : "Project",
      ...(bundled[key]?.author || bundled[key]?.licenseUrl
        ? {
            creator: bundled[key].author || "Meshy",
            sourceUrl: bundled[key].url || "",
            licenseUrl: bundled[key].licenseUrl || "",
            changes:
              bundled[key].changes ||
              "Mesh simplified, textures resized and model rescaled",
          }
        : {}),
      favorite: false,
      approved: false,
    },
    undo: [],
    redo: [],
  };
}
const name = () => categories[category(id)][id];
const savedCamera = () => ({
  eye: camera.position.toArray(),
  target: controls.target.toArray(),
});
function restoreCamera(v) {
  if (!v) return;
  camera.position.fromArray(v.eye);
  controls.target.fromArray(v.target);
  controls.update();
}
function project(full = true) {
  return {
    format: "highlands-asset",
    version: 1,
    id,
    category: category(id),
    name: name(),
    ...state(),
    env,
    bookmark: doc.bookmark,
    camera: savedCamera(),
    rig: isRig(id) ? session?.data : undefined,
    files:
      full && !bundled[id]
        ? originalFiles.get(id) || imports.get(id)?.files
        : undefined,
  };
}
function persist() {
  if (previewing || waiting || !subject) return;
  clearTimeout(dirtyTimer);
  const target = id;
  dirtyTimer = setTimeout(() => {
    if (target !== id) return;
    try {
      localStorage.setItem(
        "highlands-asset:" + id,
        JSON.stringify(project(false)),
      );
    } catch {
      $("#saveAsset").title = "Autosave unavailable. Save a project file.";
    }
  }, 360);
}
function checkpoint() {
  if (previewing) return;
  doc.undo.push(copy(state()));
  if (doc.undo.length > 32) doc.undo.shift();
  doc.redo = [];
  historyButtons();
}
function historyButtons() {
  $("#backStep").disabled = !doc.undo.length;
  $("#nextStep").disabled = !doc.redo.length;
}
function undo(from, to) {
  if (!doc[from].length) return;
  doc[to].push(copy(state()));
  Object.assign(doc, doc[from].pop());
  design();
  rebuild();
  library();
  persist();
}
$("#backStep").onclick = () => undo("undo", "redo");
$("#nextStep").onclick = () => undo("redo", "undo");
function library() {
  const cat = galleryCategory;
  for (const b of all("nav button")) press(b, b.textContent === cat);
  const list = $("#catalog");
  list.replaceChildren();
  for (const [key, label] of Object.entries(categories[cat])) {
    const record = docs.get(key)?.record;
    if (
      (favor && !record?.favorite) ||
      !(label + " " + (record?.tags ?? bundled[key]?.tags ?? ""))
        .toLowerCase()
        .includes($("#query").value.toLowerCase())
    )
      continue;
    const b = button("", () => switchTo(key));
    b.dataset.id = key;
    b.title = label;
    press(b, key === id);
    const src = thumbs.get(key) || globalThis.labThumbs?.[key];
    const img = document.createElement(src ? "img" : "b");
    if (src) {
      img.loading = "lazy";
      img.decoding = "async";
      img.src = src;
      img.alt = "";
    } else img.textContent = label.slice(0, 1);
    const star = document.createElement("i");
    star.textContent = record?.favorite ? "★" : "☆";
    star.onclick = (e) => {
      e.stopPropagation();
      if (!docs.has(key)) docs.set(key, newDoc(key));
      const r = docs.get(key).record;
      r.favorite = !r.favorite;
      library();
      if (key === id) {
        design();
        persist();
      }
    };
    b.append(img, star, document.createTextNode(label));
    list.append(b);
  }
  $("#total").textContent = list.children.length + " assets";
  $("#type").textContent = subject ? category(id) : cat;
  $("#subject").textContent = subject ? name() : "Select an asset";
}
for (const cat of Object.keys(categories)) {
  $("nav").append(
    button(cat, () => {
      if (waiting || previewing) return;
      galleryCategory = cat;
      favor = false;
      press($("#stars"), false);
      $("#query").value = "";
      library();
      $("#library").hidden = false;
      if (innerWidth <= 900 && !editing) $("#inspector").hidden = true;
    }),
  );
}
$("#stars").onclick = (e) => {
  favor = !favor;
  press(e.target, favor);
  library();
};
$("#query").oninput = library;
function pageTo(next) {
  page = next;
  for (const b of all("[data-page]")) press(b, b.dataset.page === page);
  $("#design").hidden = page !== "design";
  $("#stats").hidden = page !== "stats";
  $("#worldSettings").hidden = page !== "world";
}
for (const b of all("[data-page]")) b.onclick = () => pageTo(b.dataset.page);
function field(parent, key, spec, data, apply, tracked = false) {
  const label = document.createElement("label"),
    text = document.createElement("span");
  text.textContent = title(key);
  label.append(text);
  const number = Array.isArray(spec) && typeof spec[0] === "number",
    menu = Array.isArray(spec) && !number;
  const input = document.createElement(menu ? "select" : "input");
  input.dataset.key = key;
  input.setAttribute("aria-label", text.textContent);
  if (menu) options(input, spec);
  else if (number) {
    input.type = "range";
    [input.min, input.max, input.step] = spec.slice(1);
  } else if (typeof spec === "boolean") input.type = "checkbox";
  else {
    input.type = spec.startsWith("#") ? "color" : "text";
    input.maxLength = 100;
  }
  if (input.type === "checkbox") input.checked = data[key];
  else input.value = data[key];
  parent.append(label);
  const value = document.createElement("em");
  if (number) {
    value.textContent = input.value;
    label.append(value);
    parent.append(input);
  } else label.append(input);
  let start = false;
  input.oninput = () => {
    if (!start && tracked) checkpoint();
    start = true;
    data[key] = number
      ? +input.value
      : input.type === "checkbox"
        ? input.checked
        : input.value;
    value.textContent = input.value;
    if (key === "metalness" || key === "roughness") data.surfaceEdited = true;
    if (
      key === "body" ||
      key === "accent" ||
      key === "pattern" ||
      key === "intensity"
    )
      data.patternSeed ??= doc.seed;
    if (!tracked) apply();
    else if (number && isRig(id) && key !== "intensity") apply();
  };
  input.onchange = () => {
    start = false;
    apply();
    persist();
  };
}
function section(parent, key, open = false) {
  const el = document.createElement("details"),
    summary = document.createElement("summary");
  summary.textContent = key;
  el.open = open;
  el.append(summary);
  parent.append(el);
  return el;
}
function design() {
  const panel = $("#properties"),
    opened = all("#properties details[open]").map(
      (o) => o.firstChild.textContent,
    );
  panel.replaceChildren();
  $("#master").value = doc.seed;
  $("#strengthLab").value = doc.strength;
  for (const [block, schema] of Object.entries(fields(id))) {
    const el = section(
      panel,
      block,
      block === "Wardrobe" ||
        block === "Quidditch" ||
        (opened.length ? opened.includes(block) : block === "Geometry"),
    );
    const row = document.createElement("div");
    row.className = "row subSeed";
    const key = document.createElement("input");
    key.value = doc.seeds[block] || "";
    key.placeholder = "Follow master";
    key.maxLength = 28;
    key.title = block + " seed";
    key.onchange = () => {
      checkpoint();
      doc.seeds[block] = key.value;
      roll(block);
    };
    const lock = button(doc.locks[block] ? "Locked" : "Lock", () => {
      checkpoint();
      doc.locks[block] = !doc.locks[block];
      design();
      persist();
    });
    press(lock, doc.locks[block]);
    row.append(key, lock);
    el.append(row);
    for (const [k, v] of Object.entries(schema)) {
      if (block === "Wardrobe") {
        if (k !== "outfit" && doc.p.outfit === "Base model") continue;
      }
      if (block === "Quidditch") {
        if (k === "throw" && doc.p.position !== "Chaser") continue;
        if (k === "reach" && !["Keeper", "Seeker"].includes(doc.p.position))
          continue;
      }
      field(
        el,
        k,
        v,
        doc.p,
        () => {
          if (block === "Wardrobe" && k !== "house") design();
          if (k === "position" && block === "Quidditch") {
            clipTime = 0;
            design();
          }
          rebuild();
          persist();
        },
        true,
      );
    }
  }
  $("#rigEdit").hidden = !isRig(id);
  $("#approved").hidden = imports.has(id);
  $("#resume").hidden = imports.has(id) && !bundled[id];
  const record = $("#record");
  record.replaceChildren();
  for (const [key, v] of Object.entries(doc.record))
    field(
      record,
      key,
      v,
      doc.record,
      () => {
        library();
        persist();
      },
      true,
    );
  const student = bundled[id]?.student;
  const presets = student ? [1,2,3].map(i => {
    const look = studentLook(student,i);
    return button(look.hairstyle, () => {
      checkpoint();
      Object.assign(doc.p,look);
      design();
      rebuild();
      persist();
    });
  }) : [];
  $("#looks").replaceChildren(
    ...presets,
    ...doc.looks
      .map((entry, i) => {
        const b = button(entry.name, () => {
          checkpoint();
          doc.p = copy(entry.p);
          doc.seed = entry.seed;
          $("#variantName").value = entry.name;
          design();
          rebuild();
          persist();
        });
        b.title = entry.name + " · " + entry.seed;
        const del = button("×", () => {
          checkpoint();
          doc.looks.splice(i, 1);
          design();
          persist();
        });
        del.title = "Remove " + entry.name;
        return [b, del];
      })
      .flat(),
  );
  historyButtons();
}
function random(seed, block) {
  const locks = { ...doc.locks };
  if (block) for (const key in fields(id)) if (key !== block) locks[key] = true;
  return vary(
    id,
    doc.p,
    seed,
    locks,
    doc.seeds,
    { Subtle: 0.32, Natural: 1, Distinctive: 1.5, Magical: 2.6 }[doc.strength],
  );
}
function roll(block) {
  if (!block) checkpoint();
  doc.seed = $("#master").value.trim() || "1";
  doc.p = random(doc.seed, block);
  $("#variantName").value = "";
  design();
  rebuild();
  persist();
}
$("#rollAll").onclick = () => roll();
$("#master").onkeydown = (e) => {
  if (e.key === "Enter") roll();
};
$("#master").onchange = (e) => {
  doc.seed = e.target.value.trim() || "1";
  persist();
};
$("#dice").onclick = () => {
  $("#master").value = crypto.getRandomValues(new Uint32Array(1))[0];
  roll();
};
$("#strengthLab").onchange = (e) => {
  doc.strength = e.target.value;
  persist();
};
$("#keepAsset").onclick = () => {
  const label = $("#variantName").value.trim() || name() + " " + doc.seed;
  const found = doc.looks.findIndex((v) => v.name === label);
  if (found >= 0 && !confirm("Replace " + label + "?")) return;
  checkpoint();
  doc.looks[found < 0 ? doc.looks.length : found] = {
    name: label,
    p: copy(doc.p),
    seed: doc.seed,
  };
  $("#variantName").value = "";
  design();
  persist();
};
$("#original").onclick = $("#clearDesign").onclick = () => {
  checkpoint();
  doc.p = defaults(id);
  doc.seed = "1";
  doc.seeds = {};
  doc.locks = {};
  $("#variantName").value = "";
  design();
  rebuild(true);
  persist();
};
const standard = Object.fromEntries(
  ["clip", "play", "scrub"].map((k) => [
    k,
    $("#" + k)[
      k === "clip" ? "onchange" : k === "play" ? "onclick" : "oninput"
    ],
  ]),
);
let baseMaterial;
function rigStyle() {
  const p = doc.p,
    m = rig.material;
  rig.proportions = {
    Head: p.head,
    Tail: p.tail,
    Neck: p.neck,
    Abdomen: p.abdomen,
    Wing0: p.wings,
    Wing1: p.wings,
  };
  for (let i = 0; i < 8; i++) rig.proportions["Coxa" + i] = p.legSpan;
  rig.compile();
  lab.rate = p.tempo;
  rig.pose($("#clip").selectedIndex, time);
  const look = p.patternSeed
    ? {
        body: p.body,
        accent: p.accent,
        pattern: p.pattern,
        amount: p.intensity,
        seed: p.patternSeed,
        name: "Seed " + p.patternSeed,
      }
    : null;
  if (JSON.stringify(rig.data.look || null) !== JSON.stringify(look)) {
    rig.data.look = look;
    rig.applyLook();
    session.modified = true;
  }
  m.color.copy(baseMaterial.color).multiply(new T.Color(p.tint));
  m.roughness = p.surfaceEdited ? p.roughness : baseMaterial.roughness;
  m.metalness = p.surfaceEdited ? p.metalness : baseMaterial.metalness;
  m.emissive.copy(baseMaterial.emissive);
  if (p.glow) m.emissive.copy(m.color).multiplyScalar(p.glow);
  rig.model.scene.scale.set(p.scale * p.width, p.scale, p.scale * p.depth);
}
function setupTimeline() {
  const clip = $("#clip"),
    play = $("#play"),
    scrub = $("#scrub");
  if (isRig(id)) {
    clip.onchange = standard.clip;
    play.onclick = standard.play;
    scrub.oninput = standard.scrub;
    return;
  }
  const old = clip.value;
  options(
    clip,
    item.clips.length
      ? item.clips.map((c) => c.name)
      : [
          category(id) === "Humans"
            ? doc.p.position || doc.p.activity || "Static pose"
            : category(id) === "Foliage"
              ? "Wind"
              : "Scene",
        ],
  );
  if ([...clip.options].some((o) => o.value === old)) clip.value = old;
  clip.onchange = () => {
    clipTime = 0;
    item.mixer?.stopAllAction();
    if (item.mixer)
      clipAction = item.mixer.clipAction(item.clips[clip.selectedIndex]).play();
  };
  if (item.mixer)
    clipAction = item.mixer.clipAction(item.clips[clip.selectedIndex]).play();
  play.onclick = () => {
    manual = !manual;
  };
  scrub.oninput = () => {
    manual = true;
    clipTime = +scrub.value * duration();
  };
}
const duration = () => item?.clips[$("#clip").selectedIndex]?.duration || 6;
function rebuild(frame = false) {
  if (isRig(id)) {
    subject = rig.model.scene;
    rigStyle();
  } else {
    item?.dispose();
    const people =
      category(id) === "Humans"
        ? Array.from({ length: groupSize }, (_, i) =>
            i ? random(doc.seed + "-" + i) : doc.p,
          )
        : [];
    item = build(id, doc.p, groupSize, env.season, people);
    subject = item.root;
    scene.add(subject);
    setupTimeline();
    item.mixer?.setTime(clipTime);
    item.update(clipTime, env.wind);
  }
  subject.updateMatrixWorld(true);
  const box = isRig(id)
    ? rig.originalBox.clone().applyMatrix4(subject.matrixWorld)
    : new T.Box3().setFromObject(subject, true);
  if (category(id) === "Architecture" && !imports.has(id)) box.min.y = 0;
  if (box.isEmpty()) throw Error("No geometry in this selection");
  size = bounds(box, isRig(id) ? undefined : 0);
  if (frame) {
    if (isRig(id)) $("#reset").click();
    else fit();
  }
  measure();
}
function onRig() {
  baseMaterial = rig.material.clone();
  rig.mesh.castShadow = true;
  rig.mesh.receiveShadow = true;
  const v = rig.data.look;
  if (v)
    Object.assign(doc.p, {
      patternSeed: v.seed,
      body: v.body,
      accent: v.accent,
      pattern: v.pattern,
      intensity: v.amount,
    });
  setupTimeline();
}
async function switchTo(key, project) {
  if (waiting || previewing) return;
  waiting = true;
  const previous = subject ? id : null;
  const status = $("output");
  status.textContent = "Loading " + categories[category(key)][key] + "…";
  status.dataset.loading = "";
  $("#stage").setAttribute("aria-busy", "true");
  if (!subject) globalThis.activateLabArt?.();
  $("#saveAsset").disabled = $("#exportAsset").disabled = true;
  try {
    const asset = bundled[key];
    const required = dependencies(asset);
    for (const [part, model] of required) {
      if (!imports.has(part))
        await readModel(
          [{ name: model.name + ".glb", data: model.data }],
          model.category,
          part,
        );
    }
    if (asset && !imports.has(key)) {
      await readModel(
        [{ name: asset.name + ".glb", data: asset.data }],
        asset.category,
        key,
      );
    } else if (originalFiles.has(key) && !imports.has(key)) {
      await readModel(originalFiles.get(key), category(key), key);
    }
    if (asset && docs.has(key))
      docs.get(key).p = { ...defaults(key), ...docs.get(key).p };
    if (editing) editRig(false);
    if (subject)
      subject.traverse((o) => {
        if (o.material)
          for (const m of [o.material].flat()) m.wireframe = false;
      });
    clearDetail();
    if (isRig(key)) {
      lab.loaded = null;
      $("#animal").value = key;
      await load(project?.rig);
    } else disposeRig();
    baseMaterial?.dispose();
    baseMaterial = null;
    helper.visible = false;
    if (document.body.clientWidth <= 900) $("#library").hidden = true;
    if (!docs.has(key)) docs.set(key, newDoc(key));
    doc = docs.get(key);
    id = key;
    galleryCategory = category(key);
    if (project) {
      doc = {
        ...newDoc(id),
        ...Object.fromEntries(
          [
            "p",
            "seed",
            "locks",
            "seeds",
            "strength",
            "record",
            "looks",
            "bookmark",
          ]
            .filter((k) => project[k] !== undefined)
            .map((k) => [k, project[k]]),
        ),
      };
      docs.set(id, doc);
      Object.assign(env, project.env);
      env.sound = false;
      worldControls();
    }
    groupSize = 1;
    clipTime = 0;
    manual = false;
    item?.dispose();
    item = null;
    clipAction = null;
    for (const part of [
      previous,
      ...dependencies(bundled[previous]).map(([id]) => id),
    ]) {
      if (part && part !== key && !required.some(([id]) => part === id))
        unloadModel(part);
    }
    pinned = null;
    $("#reference img").removeAttribute("src");
    $("#compare").selectedIndex = 0;
    compare();
    if (isRig(id)) {
      lab.external = false;

      rig.model.scene.visible = true;
      onRig();
    } else {
      lab.external = true;
    }
    $("#variantName").value = "";
    $("#properties").replaceChildren();
    library();
    design();
    pageTo("design");
    inspectControls();
    rebuild(true);
    if (project) restoreCamera(project.camera);
    $("#inspector").scrollTop = 0;
    $("#shelf").hidden = false;
    $("#right").disabled = false;
    if (innerWidth > 900) $("#inspector").hidden = false;
    $(".files #saveAsset").disabled = $(".files #exportAsset").disabled = false;
    $("footer").hidden = false;
    status.textContent = "";
    $("#subject").textContent = name();
    $("#stage").dataset.asset = key;
  } catch (e) {
    for (const [part] of dependencies(bundled[key])) {
      if (
        part !== previous &&
        !dependencies(bundled[previous]).some(([id]) => id === part)
      )
        unloadModel(part);
    }
    status.textContent = e.message + " Select the asset again to retry.";
    $("#library").hidden = false;
  } finally {
    waiting = false;
    if (subject) $("#saveAsset").disabled = $("#exportAsset").disabled = false;
    delete status.dataset.loading;
    $("#stage").removeAttribute("aria-busy");
  }
}
function editRig(on) {
  editing = on;
  $("aside").hidden = !on;
  $("#inspector").hidden = on;
  $("#lab").hidden = !on;
  $("#shelf").hidden = on;
  $("#right").disabled = on;
  $("#left").disabled = on;
  $("#library").hidden = on || innerWidth <= 900;
  $("#bones").style.display = on ? "" : "none";
  if (on) {
    clearDetail();
    compareOff();
    lab.rate = 1;
    rig.proportions = null;
    rig.compile();
    rig.model.scene.scale.setScalar(1);
    lab.loaded = () => {
      id = rig.id;
      if (!docs.has(id)) docs.set(id, newDoc(id));
      doc = docs.get(id);
      onRig();
      subject = rig.model.scene;
      library();
    };
  } else {
    const look = rig.data.look;
    if (look)
      Object.assign(doc.p, {
        patternSeed: look.seed,
        body: look.body,
        accent: look.accent,
        intensity: look.amount,
        pattern: look.pattern,
      });
    else delete doc.p.patternSeed;
    design();
    rebuild();
    persist();
  }
  refresh();
}
$("#rigEdit").onclick = () => editRig(true);
$("#lab").onclick = () => editRig(false);
for (const [buttonId, panel, other] of [
  ["left", "library", "inspector"],
  ["right", "inspector", "library"],
])
  $("#" + buttonId).onclick = () => {
    $("#" + panel).hidden = !$("#" + panel).hidden;
    if (innerWidth <= 900) $("#" + other).hidden = true;
  };
$("#fullscreen").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    message("Fullscreen unavailable");
  }
};
function worldControls() {
  options($("#habitat"), stages);
  options($("#climate"), weather);
  $("#habitat").value = env.stage;
  $("#climate").value = env.weather;
  const panel = $("#worldSettings");
  panel.replaceChildren();
  for (const [title, spec] of Object.entries(settings)) {
    const details = section(panel, title, title === "Light");
    for (const [key, s] of Object.entries(spec))
      field(details, key, s, env, () => {
        if (key === "season" && category(id) === "Foliage") rebuild();
        else environment();
      });
  }
  const row = document.createElement("div");
  row.className = "row";
  row.append(
    button("Set bookmark", () => {
      doc.bookmark = savedCamera();
      persist();
      message("Camera bookmarked");
    }),
    button("Recall", () =>
      doc.bookmark
        ? restoreCamera(doc.bookmark)
        : message("Set a bookmark first"),
    ),
  );
  panel.append(row);
  const hint = document.createElement("p");
  hint.textContent =
    "Walk with WASD · Space / C for height · Shift to accelerate";
  panel.append(hint);
}
$("#habitat").onchange = (e) => {
  env.stage = e.target.value;
  environment();
  persist();
};
$("#climate").onchange = (e) => {
  env.weather = e.target.value;
  environment();
  persist();
};
let metrics = "",
  distanceTest = false;
function measure() {
  let tris = 0,
    instances = 0,
    bones = 0,
    bytes = 0;
  const textures = new Set(),
    geos = new Set();
  subject.traverse((o) => {
    if (o.isBone) bones++;
    if (!o.geometry) return;
    const g = o.geometry;
    if (!geos.has(g)) {
      geos.add(g);
      for (const a of Object.values(g.attributes)) bytes += a.array.byteLength;
      bytes += g.index?.array.byteLength || 0;
    }
    if (o.isMesh)
      tris +=
        Math.floor((g.index?.count || g.attributes.position.count) / 3) *
        (o.count ?? 1);
    if (o.isInstancedMesh) instances += o.count;
    for (const m of [o.material].flat())
      for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
  });
  const resolutions = new Set();
  for (const t of textures) {
    const w = t.image?.width || 0,
      h = t.image?.height || 0;
    bytes += w * h * 4 * 1.333;
    resolutions.add(w + " × " + h);
  }
  const dims = new T.Box3()
    .setFromObject(subject, true)
    .getSize(new T.Vector3())
    .toArray()
    .map((x) => x.toFixed(2))
    .join(" × ");
  metrics =
    "Dimensions in metres\n" +
    dims +
    "\nTriangles   " +
    tris.toLocaleString() +
    "\nInstances   " +
    instances +
    "\nBones       " +
    bones +
    "\nTextures    " +
    textures.size +
    "\n" +
    [...resolutions].join(", ") +
    "\nEst. GPU    " +
    (bytes / 1048576).toFixed(1) +
    " MiB";
}
function inspectControls() {
  const panel = $("#statsControls");
  panel.replaceChildren();
  distanceTest = false;
  const spec = { distanceTest: false, wireframe: false, bounds: false };
  for (const key of Object.keys(spec))
    field(panel, key, false, spec, () => {
      distanceTest = spec.distanceTest;
      helper.visible = spec.bounds;
      if (helper.visible) helper.setFromObject(subject);
      subject.traverse((o) => {
        if (o.material)
          for (const m of [o.material].flat()) m.wireframe = spec.wireframe;
      });
    });
  if (isRig(id)) {
    const mode = { detail: "Original" };
    field(panel, "detail", ["Original", "Medium", "Low", "Auto"], mode, () => {
      lodMode = mode.detail;
      if (lodMode !== "Original") loadDetail();
    });
    const hint = document.createElement("p");
    hint.textContent =
      "Medium and Low use the original game meshes. Added limbs and repainted weights appear only on Original.";
    panel.append(hint);
  }
  if (!imports.has(id) && ["Humans", "Foliage"].includes(category(id))) {
    const sizes = category(id) === "Humans" ? [1, 4, 12, 24] : [1, 9, 49, 225];
    const choice = { population: "1" };
    field(panel, "population", sizes.map(String), choice, () => {
      groupSize = +choice.population;
      rebuild(true);
    });
  }
  const notes = document.createElement("p");
  notes.textContent =
    "Draw calls and frame time include the scene. GPU estimate covers asset geometry and uncompressed textures.";
  panel.append(notes);
}
const helper = new T.Box3Helper(new T.Box3(), 0xe4c37c);
helper.setFromObject = (o) => helper.box.setFromObject(o, true);
helper.visible = false;
scene.add(helper);
function snapshot(width = 0) {
  render.render(scene, camera);
  const canvas = document.createElement("canvas"),
    src = render.domElement;
  canvas.width = width || src.width;
  canvas.height = Math.round((canvas.width * src.height) / src.width);
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(
    canvas.width * 0.5,
    canvas.height * 0.4,
    0,
    canvas.width * 0.5,
    canvas.height * 0.4,
    canvas.height * 0.7,
  );
  gradient.addColorStop(0, "#42595a");
  gradient.addColorStop(1, "#101c21");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas;
}
$("#photo").onclick = () =>
  snapshot().toBlob((b) => download(b, "image/png", name() + ".png"));
$("#pin").onclick = () => {
  if (isRig(id)) pause(true);
  else manual = true;
  pinned = {
    image: snapshot().toDataURL(),
    camera: savedCamera(),
    fov: camera.fov,
    at: isRig(id) ? +$("#scrub").value : clipTime,
  };
  $("#reference img").src = pinned.image;
  $("#compare").value = "Wipe";
  compare();
};
function compareOff() {
  $("#compare").selectedIndex = 0;
  compare();
}
function compare() {
  const mode = $("#compare").value;
  if (!pinned && mode !== "Single") {
    $("#compare").value = "Single";
    return message("Pin a view first");
  }
  const ref = $("#reference");
  ref.hidden = mode === "Single";
  $("#split").hidden = mode !== "Wipe";
  const side = mode === "Side by side";
  ref.style.clipPath = side
    ? "none"
    : "inset(0 " + (100 - $("#split").value) + "% 0 0)";
  ref.style.width = side ? "50%" : "100%";
  $("#reference img").style.objectFit = side ? "contain" : "fill";
  $("#world").style.cssText = side
    ? "width:50%;height:100%;left:50%;object-fit:contain"
    : "";
  if (!ref.hidden) {
    restoreCamera(pinned.camera);
    camera.fov = pinned.fov;
    camera.updateProjectionMatrix();
    if (isRig(id)) {
      $("#scrub").value = pinned.at;
      $("#scrub").dispatchEvent(new Event("input"));
    } else {
      clipTime = pinned.at;
      manual = true;
    }
  }
  controls.enabled = ref.hidden;
}
$("#compare").onchange = compare;
$("#split").oninput = compare;
$("#finish").onclick = () => $("#gallery").close();
$("#gridSeeds").onclick = async () => {
  if (previewing) return;
  const n = +$("#batch").value,
    old = doc.p,
    view = savedCamera(),
    tiles = $("#tiles"),
    g = $("#gallery");
  previewing = true;
  tiles.replaceChildren();
  g.showModal();
  const wasPaused = isRig(id) ? paused : manual;
  if (isRig(id)) pause();
  else manual = true;
  try {
    for (let i = 0; i < n && g.open; i++) {
      const seed = doc.seed.slice(0, 22) + "-" + (i + 1),
        p = random(seed);
      $("#progress").textContent = "Rendering " + (i + 1) + " of " + n;
      await new Promise(requestAnimationFrame);
      doc.p = p;
      rebuild();
      restoreCamera(view);
      if (item) item.update(clipTime, env.wind);
      const img = new Image();
      img.src = snapshot(380).toDataURL("image/jpeg", 0.9);
      const b = button("Use " + seed, () => {
        if (previewing) return;
        g.close();
        checkpoint();
        doc.p = p;
        doc.seed = seed;
        design();
        rebuild();
        persist();
      });
      b.prepend(img);
      tiles.append(b);
    }
    $("#progress").textContent = "Select an individual to edit or keep.";
  } finally {
    doc.p = old;
    rebuild();
    restoreCamera(view);
    previewing = false;
    if (isRig(id)) pause(wasPaused);
    else manual = wasPaused;
  }
};
const json = (data, file) =>
  download(JSON.stringify(data), "application/json", file);
$("#saveAsset").onclick = () => {
  json(project(), id + ".asset.json");
  if (isRig(id)) session.dirty = false;
};
$("#approved").onclick = () => {
  if (!doc.record.approved)
    return message("Mark this design approved in Asset record first");
  json(
    {
      version: 1,
      id,
      category: category(id),
      p: doc.p,
      record: doc.record,
      looks: doc.looks,
    },
    id + ".approved.json",
  );
};
$("#exportAsset").onclick = async () => {
  const b = $("#exportAsset");
  b.disabled = true;
  try {
    if (isRig(id)) {
      clearDetail();
      if (editing) editRig(false);
      inspectControls();
    }
    const data = isRig(id) ? await rig.export() : await exportModel(item);
    if (isRig(id)) refresh();
    download(data, "model/gltf-binary", name() + ".glb");
  } catch (e) {
    message(e.message);
  } finally {
    b.disabled = false;
  }
};
$("#resume").onclick = async () => {
  try {
    const stored = JSON.parse(localStorage.getItem("highlands-asset:" + id));
    if (!stored) return message("No draft for this asset");
    await switchTo(id, stored);
  } catch {
    message("Draft storage unavailable. Open a saved project.");
  }
};
$("#openAsset").onclick = () => $("#assetFile").click();
$("#assetFile").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.format === "highlands-asset" && data.version === 1) {
      if (data.files && !bundled[data.id])
        originalFiles.set(
          await readModel(data.files, data.category, data.id),
          data.files,
        );
      if (!category(data.id) || !data.p || !Array.isArray(data.looks))
        throw Error("Unknown asset project");
      await switchTo(data.id, data);
    } else if (isRig(data.id) && Array.isArray(data.bones))
      await switchTo(data.id, { rig: data });
    else throw Error("Choose an Asset Lab or Creature Rig project");
  } catch (e) {
    message(e.message);
  }
};
$("#import").onclick = () => $("#models").click();
$("#models").onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (!files.length) return;
  try {
    message("Reading local model…");
    const payload = await encodeFiles(files);
    const key = await readModel(payload, galleryCategory);
    originalFiles.set(key, payload);
    await switchTo(key);
    message("Imported " + name());
  } catch (e) {
    message(e.message);
  }
};
lab.fit = fit;
lab.frame = (dt) => {
  if (waiting || !subject) return;
  elapsed += dt;
  if (!previewing) sim += Math.min(0.1, dt);
  const wind = tick(sim, dt);
  if (item) {
    if (!manual)
      clipTime =
        (clipTime + Math.min(dt, 0.1) * Number($("#speed").value)) % duration();
    if (item.mixer) item.mixer.setTime(clipTime);
    item.update(clipTime, wind);
    $("#scrub").value = clipTime / duration();
    $("#time").textContent =
      clipTime.toFixed(2) + " / " + duration().toFixed(2) + " s";
    $("#play").textContent = manual ? "Play" : "Pause";
  } else if (!editing) {
    const p = doc.p;
    subject.scale.y = p.scale * (1 + p.breathing * Math.sin(time * 4));
    updateDetail();
    if (p.curiosity) {
      const head = rig.bones.find((b) => b.name === "Head");
      const v = camera.position.clone().sub(controls.target);
      if (head) {
        if (paused) rig.pose($("#clip").selectedIndex, time);
        head.rotateY(
          Math.max(-0.7, Math.min(0.7, Math.atan2(v.x, v.z))) *
            p.curiosity *
            Math.max(0, 1 - v.length() / p.alertRadius),
        );
      }
    }
  }
  if (distanceTest)
    camera.position
      .sub(controls.target)
      .setLength(size * (2 + 7 * (1 - Math.cos(sim * 0.55))))
      .add(controls.target);
  render.render(scene, camera);
  frames++;
  if (elapsed - statsLast > 0.6) {
    const fps = frames / (elapsed - statsLast),
      stats =
        fps.toFixed(0) +
        " fps · " +
        (1000 / fps).toFixed(1) +
        " ms · " +
        render.info.render.calls +
        " calls";
    $("#overlayStats").textContent = stats;
    $("#performance").textContent =
      metrics +
      "\n" +
      stats +
      "\nDistance    " +
      camera.position.distanceTo(controls.target).toFixed(1) +
      " m";
    frames = 0;
    statsLast = elapsed;
  }
  if (!thumbs.has(id) && !globalThis.labThumbs?.[id] && !previewing) {
    thumbs.set(id, snapshot(250).toDataURL("image/jpeg", 0.88));
    library();
  }
};
function initialize() {
  $("#bones").style.display = "none";
  if (innerWidth <= 900) {
    $("#library").hidden = true;
    $("#inspector").hidden = true;
  }
  for (const key of Object.values(categories).flatMap((items) =>
    Object.keys(items),
  )) {
    try {
      const stored = JSON.parse(localStorage.getItem("highlands-asset:" + key));
      if (stored?.version === 1) {
        const d = newDoc(key);
        Object.assign(d, { record: stored.record });
        docs.set(key, d);
      }
    } catch {}
  }
  doc = docs.get(id) || newDoc(id);
  docs.set(id, doc);
  worldControls();
  pageTo("design");
  library();
  $("#subject").textContent = "Select an asset";
  $("output").textContent = "";
  $("#library").hidden = false;
  $("#inspector").hidden = true;
  $("#shelf").hidden = true;
  $("#right").disabled = true;
  $("footer").hidden = true;
  $("#saveAsset").disabled = $("#exportAsset").disabled = true;
}
$("#world").addEventListener("webglcontextlost", () => {
  $("output").textContent =
    "The browser paused 3D rendering. Close other 3D tabs and reload if rendering does not resume.";
});
$("#world").addEventListener("webglcontextrestored", () => {
  $("output").textContent = "";
});
initialize();
performance.mark("lab-ready");
if (new URLSearchParams(location.search).has("audit")) {
  globalThis.labAudit = (thumbnail = false) => {
    const active = subject;
    if (!active || waiting) return null;
    const full = snapshot(144);
    active.visible = false;
    const empty = snapshot(144);
    active.visible = true;
    const pixels = (canvas) =>
      canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height)
        .data;
    const a = pixels(full),
      b = pixels(empty);
    let changed = 0;
    for (let i = 0; i < a.length; i += 4)
      if (
        Math.abs(a[i] - b[i]) +
          Math.abs(a[i + 1] - b[i + 1]) +
          Math.abs(a[i + 2] - b[i + 2]) >
        18
      )
        changed++;
    return {
      id,
      changed,
      ...render.info.memory,
      triangles: render.info.render.triangles,
      ...(thumbnail ? { thumbnail: full.toDataURL("image/jpeg", 0.85) } : {}),
    };
  };
}
