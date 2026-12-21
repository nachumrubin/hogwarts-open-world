import { releaseModel, modelBytes } from "./lab/resources";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { Rig } from "./rig.js";
import { generate, patterns } from "./variants.js";
export const lab = {};
const $ = (s) => document.querySelector(s);
const render = new T.WebGLRenderer({
  canvas: $("canvas"),
  antialias: !matchMedia("(pointer: coarse)").matches,
  alpha: true,
});
const camera = new T.PerspectiveCamera(34, 1, 0.005, 160);
const scene = new T.Scene(),
  handle = new TransformControls(camera, render.domElement),
  controls = new OrbitControls(camera, render.domElement);
controls.enableDamping = true;
controls.enablePan = true;
scene.add(new T.HemisphereLight(0xfff9f2, 0xb1c5d1, 1.67));
for (const [x, y, z, c, i] of [
  [-2, 4, 3, 0xffe5b8, 2.8],
  [1, 1, -1, 0xaad7ff, 3.1],
]) {
  const light = new T.DirectionalLight(c, i);
  light.position.set(x, y, z);
  scene.add(light);
}
const world = $("#world"),
  overlay = $("#overlay"),
  ctx = overlay.getContext("2d");
const proxy = new T.Object3D();
scene.add(proxy, handle.getHelper());
handle.setSize(0.72);
const sessions = new Map(),
  axes = ["x", "y", "z"];
const setPressed = (b, value) => b.setAttribute("aria-pressed", String(value));
const clipIndex = () => Math.max(0, $("#clip").selectedIndex);
const clip = () => rig.clips[clipIndex()];
const scope = () => ($("#scope").value === "all" ? "all" : clip().name);
const selected = () => rig.data.bones[session.index];
const editing = () => !$("aside").hidden;
const restMode = () => editing() && (mode === "pivot" || mode === "paint");
const showBones = () => editing() && visible && mode !== "variants";
const clock = new T.Clock();
let rig,
  session,
  url,
  pending = 0,
  paused = false,
  mode = "pose",
  time = 0,
  direction = 1,
  visible = true,
  sign = 1,
  stroke = null,
  busy = false,
  loading = false,
  notice,
  width,
  height;
const points = [];
function message(text) {
  clearTimeout(notice);
  $("output").textContent = text;
  notice = setTimeout(() => {
    $("output").textContent = "";
  }, 3400);
}
function download(bytes, type, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function reset(view) {
  if (lab.external) return lab.fit(view);
  if (!rig) return;
  const id = rig.id;
  const spider = ["spider", "weaver"].includes(id);
  const front = ["griff", "owl", "centaur", "unicorn"].includes(id);
  const angles = { front: [0, 0, 1], side: [1, 0, 0], top: [0, 1, 0.00001] };
  const dir = angles[view] || [
    front ? 0 : 0.68,
    spider ? 0.78 : front ? 0.06 : 0.22,
    1,
  ];
  rig.originalBox.getCenter(controls.target);
  const space = Math.max(
    0.34,
    (height - (innerWidth <= 720 ? 126 : 196)) / height,
  );
  const distance = (rig.size * 1.99) / Math.min(space, camera.aspect * 0.93);
  controls.minDistance = rig.size * 0.07;
  controls.maxDistance = Math.max(12 * rig.size, distance * 2);
  camera.position
    .set(...dir)
    .setLength(distance)
    .add(controls.target);
  controls.update();
}
function resize() {
  width = $("#stage").clientWidth;
  height = $("#stage").clientHeight;
  if (!width || !height) return;
  const ratio = Math.min(innerWidth <= 900 ? 1.35 : 2, devicePixelRatio);
  render.setPixelRatio(ratio);
  render.setSize(width, height, false);
  overlay.width = width * ratio;
  overlay.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  camera.aspect = width / height;
  camera.setViewOffset(
    width,
    height,
    0,
    innerWidth <= 720 ? 16 : 33,
    width,
    height,
  );
  camera.updateProjectionMatrix();
  reset();
}
new ResizeObserver(resize).observe($("#stage"));
resize();

function timeline() {
  $("#scrub").value = time / clip().duration;
  $("#time").textContent = restMode()
    ? "Rest pose"
    : time.toFixed(2) + " / " + clip().duration.toFixed(2) + " s";
  $("#play").textContent = paused || restMode() ? "Play" : "Pause";
}
function renderPose() {
  if (restMode()) rig.rest();
  else rig.pose(clipIndex(), time);
  const bone = rig.bones[session.index];
  if (!handle.dragging) {
    bone.getWorldPosition(proxy.position);
    if (mode === "pivot") proxy.quaternion.identity();
    else bone.getWorldQuaternion(proxy.quaternion);
  }
  timeline();
}
function handles() {
  const on = showBones() && mode !== "paint" && (paused || restMode());
  handle.enabled = on;
  if (on) {
    handle.setMode(mode === "pose" ? "rotate" : "translate");
    handle.setSpace(mode === "pose" ? "local" : "world");
    handle.attach(proxy);
  } else handle.detach();
}
function updateState() {
  $("#undo").disabled = !session.undo.length;
  $("#redo").disabled = !session.redo.length;
  $("#restore").disabled = !session.modified;
  $("#state").textContent = session.dirty
    ? "Unsaved changes"
    : session.modified
      ? "Saved"
      : "Original";
  const look = rig.data.look;
  const suffix = look ? "-" + look.name.replace(/[^\p{L}\p{N}_-]+/gu, "-") : "";
  $("#save").download = rig.id + suffix + ".glb";
}
function numbers() {
  const b = selected(),
    rot = mode === "pose";
  const values = rot ? b.angles[scope()] || [0, 0, 0] : b.p;
  $("#axisLabel").textContent = rot ? "Rotation · degrees" : "Pivot · metres";
  axes.forEach((key, i) => {
    const el = $("#" + key);
    el.step = rot ? 0.5 : 0.001;
    el.value = +values[i].toFixed(rot ? 2 : 5);
  });
}
$("#pattern").replaceChildren(
  ...patterns.map((name) => new Option(name, name)),
);
function refreshLooks() {
  const { look, variants = [] } = rig.data;
  $("#originalLook").disabled = !look;
  $("#customize").hidden = !look;
  $("#variantHelp").hidden = !!look;
  $("#seed").value = look?.seed ?? "1";
  if (look) {
    $("#lookName").value = look.name;
    $("#bodyColor").value = look.body;
    $("#accentColor").value = look.accent;
    $("#pattern").value = look.pattern;
    $("#amount").value = look.amount;
    $("#amountValue").textContent = look.amount + "%";
    const stored = variants.find((v) => v.name === look.name);
    $("#keep").textContent = stored ? "Update" : "Keep";
    $("#keep").disabled =
      !!stored && JSON.stringify(stored) === JSON.stringify(look);
  }
  $("#lookCount").textContent = variants.length;
  $("#collection").replaceChildren(
    ...variants.map((v, i) => {
      const row = document.createElement("div"),
        pick = document.createElement("button"),
        colors = document.createElement("i"),
        name = document.createElement("span"),
        remove = document.createElement("button");
      pick.className = "pick";
      colors.style.background =
        "linear-gradient(120deg," + v.body + " 55%," + v.accent + " 55%)";
      name.textContent = v.name;
      pick.title = v.name + " · Seed " + v.seed;
      pick.append(colors, name);
      setPressed(pick, JSON.stringify(v) === JSON.stringify(look));
      pick.onclick = () => applyVariant(v);
      remove.className = "remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Remove " + v.name);
      remove.onclick = () => change(() => variants.splice(i, 1));
      row.append(pick, remove);
      return row;
    }),
  );
}
function applyVariant(v) {
  if (JSON.stringify(rig.data.look) === JSON.stringify(v)) {
    refreshLooks();
    return;
  }
  change(() => {
    rig.data.look = v ? { ...v } : null;
  });
}
function seedLook() {
  const seed = $("#seed").value.trim();
  if (!seed) return message("Enter a seed or roll the die.");
  applyVariant(generate(rig.id, seed));
}
$("#generate").onclick = seedLook;
$("#seed").onkeydown = (e) => {
  if (e.key === "Enter") seedLook();
};
$("#roll").onclick = () => {
  $("#seed").value = String(
    crypto.getRandomValues(new Uint32Array(1))[0] % 1000000,
  );
  seedLook();
};
$("#originalLook").onclick = () => applyVariant(null);
$("#amount").oninput = (e) =>
  ($("#amountValue").textContent = e.target.value + "%");
for (const [id, prop] of Object.entries({
  bodyColor: "body",
  accentColor: "accent",
  pattern: "pattern",
  amount: "amount",
  lookName: "name",
})) {
  $("#" + id).onchange = (e) => {
    const value =
      prop === "amount" ? e.target.valueAsNumber : e.target.value.trim();
    if (value === "") {
      refreshLooks();
      return;
    }
    applyVariant({ ...rig.data.look, [prop]: value });
  };
}
$("#keep").onclick = () =>
  change(() => {
    const items = (rig.data.variants ??= []);
    const i = items.findIndex((v) => v.name === rig.data.look.name);
    if (i >= 0) items[i] = { ...rig.data.look };
    else items.unshift({ ...rig.data.look });
  });

function refresh() {
  rig.applyLook();
  $("#jointPicker").hidden = $("#bones").hidden = mode === "variants";
  if (mode === "variants") refreshLooks();
  const b = selected();
  $("#joint").replaceChildren(
    ...rig.data.bones.map((bone, i) => new Option(bone.name, i)),
  );
  $("#joint").value = session.index;
  $("#parent").textContent =
    b.parent < 0 ? "Root joint" : "Parent · " + rig.data.bones[b.parent].name;
  $("#duplicate").disabled =
    session.index === 0 || !rig.initial.bones[session.index];
  for (const panel of ["pose", "pivot", "paint", "variants"])
    $("#" + panel).hidden = panel !== mode;
  $("#axes").hidden = mode === "paint" || mode === "variants";
  $("#append").hidden = mode !== "pivot";
  for (const button of document.querySelectorAll("[data-mode]"))
    setPressed(button, button.dataset.mode === mode);
  $("#help").textContent =
    restMode() && mode === "paint"
      ? "Paint on the mesh · Shift reverses · Alt + drag orbits"
      : showBones()
        ? "Select a joint · Drag to orbit · Scroll to zoom"
        : "Drag to orbit · Scroll to zoom · Right drag to pan";
  $("#brush").style.display = "none";
  rig.tint(editing() && mode === "paint" ? session.index : null);
  numbers();
  renderPose();
  handles();
  updateState();
}
function pause(value = true) {
  paused = value;
  handles();
  timeline();
}
function choose(i) {
  session.index = i;
  $("#branch").checked = rig.data.copies.some((c) => c.start === i);
  if (mode === "pose") paused = true;
  refresh();
}
function setMode(next) {
  mode = next;
  if (mode !== "variants") paused = true;
  visible = true;
  setPressed($("#bones"), true);
  refresh();
}
function rebuild() {
  rig.rebuild(session.data);
  session.index = Math.min(session.index, session.data.bones.length - 1);
  choose(session.index);
}
function snapshot() {
  return {
    text: JSON.stringify(session.data),
    index: session.index,
    modified: session.modified,
  };
}
function commit(before) {
  session.undo.push(before);
  let memory = 0;
  for (let i = session.undo.length - 1; i >= 0; i--) {
    memory += session.undo[i].text.length;
    if (memory > 16000000 || session.undo.length - i > 32) {
      session.undo.splice(0, i + 1);
      break;
    }
  }
  session.redo = [];
  session.dirty = session.modified = true;
  lab.changed?.();
  updateState();
}
function change(fn, full = false) {
  if (busy || loading) return;
  const prev = snapshot();
  try {
    fn();
    if (full) rebuild();
    else {
      rig.compile();
      refresh();
    }
    commit(prev);
  } catch (err) {
    session.data = JSON.parse(prev.text);
    session.index = prev.index;
    rebuild();
    message(err.message);
  }
}
function history(from, to) {
  if (!session?.[from].length || busy || loading || stroke || handle.dragging)
    return;
  session[to].push(snapshot());
  const s = session[from].pop();
  session.data = JSON.parse(s.text);
  session.modified = s.modified;
  session.dirty = s.modified;
  session.index = s.index;
  rebuild();
}
$("#undo").onclick = () => history("undo", "redo");
$("#redo").onclick = () => history("redo", "undo");
addEventListener("keydown", (e) => {
  if (e.target.matches("input,select,textarea")) return;
  if (lab.shortcut?.(e)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    $(e.shiftKey ? "#redo" : "#undo").click();
  } else if (e.code === "Space" && !e.target.matches("button,a")) {
    e.preventDefault();
    $("#play").click();
  }
});
addEventListener("beforeunload", (e) => {
  if ([...sessions.values()].some((s) => s.dirty)) {
    e.preventDefault();
    e.returnValue = true;
  }
});
function dispose() {
  if (!rig) return;
  rig.dispose();
  releaseModel(rig.model.scene);
  URL.revokeObjectURL(url);
  handle.detach();
  rig = session = null;
}
async function load(project) {
  const id = $("#animal").value,
    seq = ++pending;
  loading = true;
  $("main").inert = true;
  $("#save").hidden = true;
  clearTimeout(notice);
  $("output").textContent = "Opening study…";
  try {
    const raw = await modelBytes(
      globalThis.hostedLab
        ? globalThis.assets[id]
        : "data:application/octet-stream;base64," + globalThis.assets[id],
    );
    const model = await new GLTFLoader().parseAsync(raw, "");
    if (seq !== pending) return;
    const next = new Rig(id, model);
    if (project) next.validate(project);
    const existing = sessions.get(id);
    const current = (!project && existing) || {
      data: project || structuredClone(next.initial),
      index: Math.max(
        0,
        next.initial.bones.findIndex((b) => b.name === "Head"),
      ),
      undo: [],
      redo: [],
      dirty: false,
      modified: !!project,
    };
    next.rebuild(current.data);
    dispose();
    rig = next;
    session = current;
    sessions.set(id, current);
    scene.add(model.scene);
    if (!globalThis.hostedLab) {
      url = URL.createObjectURL(new Blob([raw], { type: "model/gltf-binary" }));
      $("#save").href = url;
    }
    $("#clip").replaceChildren(
      ...rig.clips.map((a, i) => new Option(a.name, i)),
    );
    time = 0;
    direction = 1;
    mode =
      mode === "variants" || current.data.look || current.data.variants?.length
        ? "variants"
        : "pose";
    paused = !!project;
    $("#branch").checked = false;
    reset();
    refresh();
    $("aside").scrollTop = 0;
    $("output").textContent = "";
    lab.loaded?.();
    return true;
  } catch (err) {
    if (rig) $("#animal").value = rig.id;
    message(err.message);
    if (globalThis.hostedLab) throw err;
  } finally {
    if (seq === pending) {
      loading = false;
      $("main").inert = false;
      $("#save").hidden = !rig;
    }
  }
}
$("#animal").onchange = () => load().catch((err) => message(err.message));
$("#save").onclick = async (e) => {
  if (!session.modified) return;
  e.preventDefault();
  if (busy || loading) return;
  busy = true;
  $("main").inert = true;
  $("#animal").disabled = true;
  $("#lab").disabled = true;
  message("Preparing animated GLB…");
  try {
    const data = await rig.export();
    download(data, "model/gltf-binary", $("#save").download);
    message("Animated GLB ready");
  } catch (err) {
    message("Export failed · " + err.message);
  } finally {
    busy = false;
    $("main").inert = false;
    $("#animal").disabled = $("#lab").disabled = false;
    renderPose();
  }
};
$("#store").onclick = () => {
  download(
    JSON.stringify(session.data),
    "application/json",
    rig.id + ".rig.json",
  );
  session.dirty = false;
  updateState();
};
$("#open").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    if (file.size > 32000000) throw Error("Project file is too large.");
    const data = JSON.parse(await file.text());
    if (!Object.hasOwn(globalThis.assets, data.id))
      throw Error("Choose a Rig lab project.");
    if (
      sessions.get(data.id)?.dirty &&
      !confirm("Replace unsaved changes to this creature?")
    )
      return;
    $("#animal").value = data.id;
    await load(data);
  } catch (err) {
    message(err.message);
  }
};
$("#restore").onclick = () => {
  change(() => {
    session.data = structuredClone(rig.initial);
    session.index = 0;
  }, true);
  session.modified = session.dirty = false;
  updateState();
};
$("#lab").onclick = () => {
  if (!rig || loading) return;
  $("aside").hidden = editing();
  $("#lab").textContent = editing() ? "Hide rig lab" : "Rig lab";
  $("#lab").setAttribute("aria-expanded", editing());
  refresh();
};
$("#bones").onclick = () => {
  visible = !visible;
  setPressed($("#bones"), visible);
  handles();
};
$("#clip").onchange = () => {
  time = 0;
  direction = 1;
  if (restMode()) mode = "pose";
  refresh();
};
$("#play").onclick = () => {
  if (restMode()) {
    mode = "pose";
    paused = false;
    refresh();
  } else pause(!paused);
};
$("#scrub").oninput = (e) => {
  time = +e.target.value * clip().duration;
  direction = 1;
  paused = true;
  if (restMode()) {
    mode = "pose";
    refresh();
  } else {
    handles();
    renderPose();
  }
};
$("#reset").onclick = () => reset();
for (const b of document.querySelectorAll("[data-view]"))
  b.onclick = () => reset(b.dataset.view);
$("#focus").onclick = () => {
  const dir = camera.position
    .clone()
    .sub(controls.target)
    .setLength(0.77 * rig.size);
  rig.bones[session.index].getWorldPosition(controls.target);
  camera.position.copy(controls.target).add(dir);
  controls.update();
};
for (const b of document.querySelectorAll("[data-mode]"))
  b.onclick = () => setMode(b.dataset.mode);
$("#joint").onchange = (e) => choose(+e.target.value);
$("#scope").onchange = numbers;
$("#add").onclick = () =>
  change(() => {
    session.index = rig.newJoint(session.index, $("#name").value);
    $("#name").value = "";
    message("Joint added · Place it, then paint its weights.");
  }, true);
$("#duplicate").onclick = () =>
  change(() => {
    session.index = rig.copyLimb(session.index);
    message("Limb copied · Move its root to position it.");
  }, true);
$("#zero").onclick = () =>
  change(() => {
    if (mode === "pose") delete selected().angles[scope()];
    else {
      const b = selected(),
        origin = rig.initial.bones[b.source];
      if (!origin) throw Error("Use Undo to reverse the last move.");
      rig.move(
        session.index,
        new T.Vector3().fromArray(origin.p),
        $("#branch").checked,
      );
    }
  });
axes.forEach((key, i) => {
  $("#" + key).onchange = (e) => {
    const n = e.target.valueAsNumber;
    if (!Number.isFinite(n) || Math.abs(n) > 1000) {
      numbers();
      return;
    }
    pause();
    change(() => {
      if (mode === "pose") (selected().angles[scope()] ??= [0, 0, 0])[i] = n;
      else
        rig.move(
          session.index,
          new T.Vector3().fromArray(selected().p).setComponent(i, n),
          $("#branch").checked,
        );
    });
  };
});

let drag;
const quat = (deg) =>
  new T.Quaternion().setFromEuler(
    new T.Euler(...deg.map(T.MathUtils.degToRad)),
  );
handle.addEventListener("dragging-changed", ({ value }) => {
  controls.enabled = !value;
});
handle.addEventListener("mouseDown", () => {
  drag = {
    before: snapshot(),
    start: proxy.quaternion.clone(),
    offset: quat(selected().angles[scope()] || [0, 0, 0]),
  };
});
handle.addEventListener("objectChange", () => {
  if (!drag) return;
  if (mode === "pivot")
    rig.move(session.index, proxy.position, $("#branch").checked);
  else {
    const delta = drag.start.clone().invert().multiply(proxy.quaternion);
    if (scope() === "all") {
      const local = quat(selected().angles[clip().name] || [0, 0, 0]);
      delta.premultiply(local).multiply(local.invert());
    }
    const e = new T.Euler().setFromQuaternion(
      drag.offset.clone().multiply(delta),
    );
    selected().angles[scope()] = [e.x, e.y, e.z].map(T.MathUtils.radToDeg);
    rig.compile();
  }
  renderPose();
  numbers();
});
handle.addEventListener("mouseUp", () => {
  if (!drag) return;
  if (drag.before.text !== JSON.stringify(session.data)) commit(drag.before);
  drag = null;
  rig.compile();
  numbers();
});
function drawJoints() {
  ctx.clearRect(0, 0, width, height);
  points.length = 0;
  if (!showBones()) return;
  const v = new T.Vector3();
  for (const b of rig.bones) {
    b.getWorldPosition(v).project(camera);
    points.push({
      x: ((v.x + 1) * width) / 2,
      y: ((1 - v.y) * height) / 2,
      z: v.z,
    });
  }
  for (let i = 1; i < points.length; i++) {
    const b = rig.data.bones[i],
      p = points[i],
      q = points[b.parent];
    if (Math.abs(p.z) > 1 || Math.abs(q.z) > 1) continue;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = "#07141c91";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = i === session.index ? "#ffce71" : "#f2ebd7ab";
    ctx.lineWidth = 1.45;
    ctx.stroke();
  }
  for (const i of [...points.keys(), session.index]) {
    const p = points[i],
      on = i === session.index;
    if (Math.abs(p.z) > 1) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, on ? 6 : 3.6, 0, Math.PI * 2);
    ctx.fillStyle = on ? "#ffce71" : "#144648";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = on ? "#fff2c9" : "#ccf5eb";
    ctx.stroke();
  }
}
const ray = new T.Raycaster(),
  mouse = new T.Vector2(),
  brush = $("#brush");
function brushValues() {
  $("#radval").textContent = $("#radius").value + "%";
  $("#strval").textContent = $("#strength").value + "%";
}
$("#radius").oninput = $("#strength").oninput = brushValues;
brushValues();
function paintMode(value) {
  sign = value;
  setPressed($("#gain"), sign === 1);
  setPressed($("#lose"), sign === -1);
}
$("#gain").onclick = () => paintMode(1);
$("#lose").onclick = () => paintMode(-1);
function dab(e) {
  const box = world.getBoundingClientRect(),
    x = e.clientX - box.left,
    y = e.clientY - box.top;
  mouse.set((x / width) * 2 - 1, 1 - (y / height) * 2);
  ray.setFromCamera(mouse, camera);
  const radius = (rig.size * $("#radius").value) / 100;
  const hit = ray.intersectObject(rig.surface, false)[0];
  const depth = hit
    ? -hit.point.clone().applyMatrix4(camera.matrixWorldInverse).z
    : camera.position.distanceTo(controls.target);
  const diameter =
    (radius * height) /
    (depth * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
  Object.assign(brush.style, {
    display: "block",
    left: x + "px",
    top: y + "px",
    width: diameter + "px",
    height: diameter + "px",
    borderColor: (e.shiftKey ? -sign : sign) > 0 ? "#ffd592" : "#ff8888",
  });
  if (!hit || !stroke) return;
  if (stroke.at?.distanceTo(hit.point) < radius * 0.09) return;
  stroke.at = hit.point;
  const n = rig.paint(
    hit,
    session.index,
    radius,
    ((e.shiftKey ? -sign : sign) * $("#strength").value) / 100,
  );
  if (n) stroke.changed = true;
}
world.addEventListener(
  "pointerdown",
  (e) => {
    if (!editing() || !rig || e.button !== 0 || e.altKey || busy || loading)
      return;
    if (mode === "paint") {
      e.stopImmediatePropagation();
      if (stroke) return;
      world.setPointerCapture(e.pointerId);
      stroke = { before: snapshot(), pointer: e.pointerId };
      dab(e);
      return;
    }
    if (!showBones()) return;
    const box = world.getBoundingClientRect();
    let best = 11,
      index = -1;
    points.forEach((p, i) => {
      const distance = Math.hypot(
        e.clientX - box.left - p.x,
        e.clientY - box.top - p.y,
      );
      if (Math.abs(p.z) <= 1 && distance < best) {
        best = distance;
        index = i;
      }
    });
    if (index >= 0 && (index !== session.index || !handle.enabled)) {
      e.stopImmediatePropagation();
      choose(index);
    }
  },
  true,
);
world.addEventListener("pointermove", (e) => {
  if (
    !editing() ||
    mode !== "paint" ||
    e.altKey ||
    !rig ||
    busy ||
    loading ||
    e.buttons > 1
  ) {
    brush.style.display = "none";
    return;
  }
  if (!stroke || stroke.pointer === e.pointerId) dab(e);
});
world.addEventListener("pointerleave", () => (brush.style.display = "none"));
function finishStroke(e) {
  if (!stroke || stroke.pointer !== e.pointerId) return;
  if (stroke.changed) commit(stroke.before);
  else
    message("No weights changed · Try a larger brush or reverse the stroke.");
  stroke = null;
}
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  world.addEventListener(event, finishStroke);
render.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (busy) return;
  if (lab.external) {
    controls.update();
    lab.frame(dt);
    return;
  }
  if (!rig) return;
  if (!paused && !restMode()) {
    const { name, duration } = clip();
    time +=
      direction * Math.min(0.09, dt) * $("#speed").value * (lab.rate || 1);
    if (time > duration || time < 0) {
      if (["Takeoff", "Land"].includes(name)) {
        time = time < 0 ? -time : 2 * duration - time;
        direction *= -1;
      } else time %= duration;
    }
    renderPose();
  }
  controls.update();
  if (lab.frame) lab.frame(dt);
  else render.render(scene, camera);
  drawJoints();
});
if (!globalThis.hostedLab) load();

export {
  dispose,
  render,
  camera,
  scene,
  controls,
  rig,
  load,
  applyVariant,
  download,
  message,
  refresh,
  session,
  time,
  paused,
  pause,
  setMode,
};
