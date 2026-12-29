import { HOME, LANE, POND, atBurrow, lane, path } from "./world/BurrowLand";
import { ALLEY, inAlley, KNOCK, TOP, YARD, crook, edge, mouth } from "./world/AlleyLand";
import { END, TRACK, south } from "./world/LineLand";
import { season } from "./season";
import "./style.css";
import {streamX} from './world/layout'
import { wood, glades, bog } from './world/WoodLand'
import { den } from './world/HollowLand'
import {
  height,
  roads,
  places,
  location as region,
  clamp,
  tau,
  cos,
  sin,
  PI,
  noise,
  abs,
  hypot,
} from "./land";
export const $ = (q) => document.querySelector(q);
const svg = (d) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">' +
  d +
  "</svg>";
const speaker = '<path d="M3 9h4l5-4v14l-5-4H3Z"/>';
const icons = {
  on: svg(speaker + '<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>'),
  off: svg(speaker + '<path d="m16 10 5 5m0-5-5 5"/>'),
  Clear: svg(
    '<circle cx="12" cy="12" r="4.7"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.3 2.3m11.4 11.4L20 20M4 20l2.3-2.3M17.7 6.3 20 4"/>',
  ),
  Night: svg('<path d="M20 15a9 9 0 0 1-11-12A9.5 9.5 0 1 0 20 15Z"/>'),
  Mist: svg('<path d="M3 7h13M6 12h15M2 17h17"/>'),
  Cloudy: svg('<path d="M6 18a4.5 4.5 0 0 1 0-9 6.5 6.5 0 0 1 12 1.4A3.9 3.9 0 0 1 18 18Z"/>'),
  Snow: svg('<path d="M12 2v20M3.4 7l17.2 10M20.6 7 3.4 17M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/>'),
  Rain: svg(
    '<path d="M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.6 3.6 0 0 1 1 7ZM8 17l-2 4m7-4-2 4m7-4-2 4"/>',
  ),
};
$("#settings").innerHTML = svg(
  '<circle cx="12" cy="12" r="3.3"/><path d="M10 2h4l.65 2.45 2 .9 2.4-1.14 2.4 3.48L19.7 10v3.5l1.9 2.36-2.4 3.6-2.65-.98-1.88.95L14 22h-4l-.66-2.57-2-.95-2.5.98-2.5-3.6 1.94-2.36V10l-1.8-2.31 2.48-3.48L7.4 5.35l2-.9Z"/>',
);
$("#broom span").innerHTML = svg(
  '<g stroke-width="1.15"><path d="M2 21q2-1 3-5t6-4l9-10q2-.5 1 1l-9 10q1 5-5 6Z"/><path d="m9.5 12 2.7 2.5m-1.9-3.6 2.8 2.6M5 19l4-4m-1 3 2-2"/></g>',
);
$("#help span").innerHTML = svg(
  '<rect x="1" y="5" width="22" height="14" rx="2"/><path d="M5 9h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2M5 12h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2M8 15.5h8"/>',
);
const dialog = $("dialog"),
  mini = $("#mini").getContext("2d"),
  comp = $("#compass").getContext("2d");
const full = document.createElement("canvas");
full.width = full.height = 2500;
function cartography() {
  let g = full.getContext("2d"),
    im = g.createImageData(2500, 2500);
  for (let y = 0; y < 2500; y += 2)
    for (let x = 0; x < 2500; x += 2) {
      let h = height(x - 1250, y - 1250),
        dif = h - height(x - 1252, y - 1253),
        water = h < 0;
      let v = clamp(
        0.94 +
          dif * 0.05 +
          noise(x * 0.15, y * 0.15) * 0.145 +
          Math.random() * 0.11,
        0.5,
        1.5,
      );
      let c = water ? [35, 65, 78] : h < 2 ? [178, 161, 108] : [90, 101, 80];
      // One forest, tinted where its character changes.
      const trees=wood(x-1250,y-1250)
      if(trees){
        const pale=glades(x-1250,y-1250),fen=bog(x-1250,y-1250),pit=clamp((92-Math.hypot(x-1250-den.x,y-1250-den.z))/22)
        const tone=[44,68,50].map((v,i)=>v+([98,104,56][i]-v)*pale).map((v,i)=>v+([62,72,72][i]-v)*fen).map((v,i)=>v+([40,38,44][i]-v)*pit)
        c=c.map((v,i)=>v+(tone[i]-v)*trees)
        v*=.93+.16*noise(x*.09,y*.09)
      }
      if ((water ? -h % 5 : h % 5) < 0.45) v *= water ? 1.24 : 0.74;
      for (let k of [0, 1, 2500, 2501]) {
        let i = (y * 2500 + x + k) * 4;
        im.data[i] = c[0] * v;
        im.data[i + 1] = c[1] * v;
        im.data[i + 2] = c[2] * v;
        im.data[i + 3] = 255;
      }
    }
  g.putImageData(im, 0, 0);
  for (let w of [6, 2.4]) {
    g.lineWidth = w;
    g.strokeStyle = w === 6 ? "#554734" : "#dbbf86";
    for (let line of roads) {
      g.beginPath();
      for (let v of line) g.lineTo(1250 + v.x, 1250 + v.z);
      g.stroke();
    }
  }
  g.strokeStyle="#669fb2"
  g.lineWidth=7
  g.beginPath()
  for(let z=-650;z<=145;z+=3)g.lineTo(1250+streamX(z),1250+z)
  g.stroke()
  g.strokeStyle="#332e27"
  g.setLineDash([9,6])
  g.beginPath();g.moveTo(485,675);g.lineTo(485,2500);g.stroke()
  g.setLineDash([])
  g.fillStyle = "#b9ab87";
  g.strokeStyle = "#202e2c";
  for (let [x, z, w, d] of [
    [-401, -243, 15, 75],
    [-386, -244, 72, 13],
    [-386, -186, 70, 17],
    [-314, -209, 28, 28],
    [-315, -181, 31, 34],
    [-285, -179, 64, 28],
    [-286, -214, 51, 33],
    [-219, -214, 14, 60],
    [-361, -207, 23, 23],
    [134, 56, 10, 10],
    [-328, -43, 13, 15],
  ]) {
    g.fillRect(1250 + x, 1250 + z, w, d);
    g.strokeRect(1250 + x, 1250 + z, w, d);
  }
}
function marker(g, x, z, yaw, size) {
  g.save();
  g.translate(x, z);
  g.rotate(yaw);
  g.scale(size, size);
  g.beginPath();
  g.moveTo(0, -17);
  g.lineTo(10, 12);
  g.lineTo(0, 7);
  g.lineTo(-10, 12);
  g.closePath();
  g.shadowBlur = 10;
  g.shadowColor = "#000";
  g.lineWidth = 2;
  g.strokeStyle = "#ffda91";
  g.fillStyle = "#fff7cd";
  g.fill();
  g.stroke();
  g.restore();
}
function mapDraw(g, x, z, r, p) {
  let w = g.canvas.width;
  g.fillStyle = "#31433e";
  g.fillRect(0, 0, w, w);
  if (south(z)) {
    // Off the chart, the line and the station are drawn as they come.
    const k = w / (2 * r), to = (u, v) => [(TRACK + u - x + r) * k, (END + v - z + r) * k];
    const slab = (c, a, b, t, d) => { g.fillStyle = c; g.fillRect(...to(a, t), (b - a) * k, (d - t) * k); };
    slab("#6b6559", 24, 100, 34, 50); slab("#b9ab87", 38, 82, -112, 34); slab("#b9ab87", -14, 8, -112, 16); slab("#8a7f68", 59.2, 60.8, -106, -12);
    // The Alley is on no Muggle map, but it is on this one.
    if (atBurrow(z)) {
      const at = (u, v) => [(HOME.x + u - x + r) * k, (HOME.z + v - z + r) * k], run = (c, wide, list) => { g.strokeStyle = c; g.lineWidth = wide * k; g.lineJoin = "round"; g.beginPath(); list.forEach((q, i) => g[i ? "lineTo" : "moveTo"](...at(...q))); g.stroke(); };
      g.fillStyle = "#56683c"; g.fillRect(0, 0, w, w); run("#b9a27a", 4, Array.from({ length: 41 }, (_, i) => [i * 12 - 240, lane(i * 12 - 240)])); run("#b9a27a", 1.8, Array.from({ length: 12 }, (_, i) => [path(5 + i * 3), 5 + i * 3])); run("#cfc4ae", 0.9, [[-30, 37], [27, 36], [30, 6]]);
      g.fillStyle = "#5f8a94"; g.beginPath(); g.ellipse(...at(POND.u, POND.v), POND.r * k, POND.r * 0.8 * k, 0, 0, 7); g.fill(); g.fillStyle = "#3f5230"; for (const [u, v] of [[24, -14], [33, -20], [22, -26], [36, -8], [31, -33], [43, -24]]) { g.beginPath(); g.arc(...at(u, v), 3.2 * k, 0, 7); g.fill(); }
      g.fillStyle = "#c9764e"; g.fillRect(...at(-7.6, -3.6), 14.6 * k, 7.4 * k); g.fillStyle = "#8a7f68"; g.fillRect(...at(-24, -9.6), 10 * k, 5.2 * k); return marker(g, ((p.x - x + r) * w) / (r * 2), ((p.z - z + r) * w) / (r * 2), p.yaw, 1.74);
    }
    if (inAlley(z)) { const at = (u, s) => [(ALLEY.x + u - x + r) * k, (ALLEY.z - s - z + r) * k], line = (list) => list.forEach(([u, s], i) => g[i ? "lineTo" : "moveTo"](...at(u, s))), run = Array.from({ length: 45 }, (_, i) => i * 3); g.fillStyle = "#b9ab87"; g.beginPath(); line([...run.map((s) => [edge(-1, s), s]), ...run.reverse().map((s) => [edge(1, s), s])]); g.fill(); g.lineJoin = "round"; g.strokeStyle = "#7f7665"; g.lineWidth = KNOCK.half * 2 * k; g.beginPath(); line(Array.from({ length: 12 }, (_, i) => [mouth + i * 4, crook(i * 4)])); g.stroke(); g.fillStyle = "#8a7f68"; g.fillRect(...at(-YARD.half, 0), YARD.half * 2 * k, YARD.deep * k); g.fillStyle = "#f0eadc"; g.fillRect(...at(-9, TOP + 14), 18 * k, 13 * k); }
    g.strokeStyle = "#332e27"; g.lineWidth = 7; g.setLineDash([9, 6]); for (const [u, a, b] of [[0, -4000, 0], [52, -360, 0], [68, -360, 0]]) { g.beginPath(); g.moveTo(...to(u, a)); g.lineTo(...to(u, b)); g.stroke(); } g.setLineDash([]);
  }
  g.drawImage(full, 1250+x-r,1250+z-r, r * 2, r * 2, 0, 0, w, w);
  if (g === mini)
    for (let [name, X, Z] of places.slice(1)) {
      let a = ((X - x) * w) / (2 * r) + w / 2,
        b = ((Z - z) * w) / (2 * r) + w / 2;
      g.save();
      g.translate(a, b);
      g.rotate(PI / 4);
      g.fillStyle = "#ffda91";
      g.strokeStyle = "#302718";
      g.lineWidth = 3;
      g.fillRect(-8, -8, 16, 16);
      g.strokeRect(-8, -8, 16, 16);
      g.restore();
    }
  marker(
    g,
    ((p.x - x + r) * w) / (r * 2),
    Math.min(0.985 * w, ((p.z - z + r) * w) / (r * 2)),
    p.yaw,
    1.74,
  );
}
// Keep dense clusters selectable even on a narrow chart.
function drawAtlas(p){
 const canvas=$("#big"),g=canvas.getContext("2d"),width=canvas.clientWidth
 mapDraw(g,0,0,1250,p)
 const pins=Array.from(document.querySelectorAll(".pin"),(el,i)=>{
  const [,x,z]=places[i],u=width*(.5+x/2500),v=width*Math.min(.985,.5+z/2500)
  return {el,x:u,z:v,u,v}
 })
 for(let n=0;n<24;n++)for(const a of pins)for(const b of pins){
  if(a===b)continue
  const dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz)
  if(d>=26||!d)continue
  const k=(26-d)*.5/d
  a.x+=dx*k;a.z+=dz*k;b.x-=dx*k;b.z-=dz*k
 }
 g.save()
 g.scale(canvas.width/width,canvas.width/width)
 g.strokeStyle="#ffdb94"
 g.lineWidth=1
 for(const {el,x,z,u,v} of pins){
  el.style.left=x+"px";el.style.top=z+"px"
  g.beginPath();g.moveTo(x,z);g.lineTo(u,v);g.stroke()
 }
 g.restore()
}
function compass(yaw) {
  const g = comp;
  g.clearRect(0, 0, 920, 118);
  g.save();
  const grad = g.createLinearGradient(0, 0, 920, 0);
  for (let [i, c] of [
    [0, "#ffe0a000"],
    [0.24, "#ffe3ae"],
    [0.5, "#fff2c9"],
    [0.76, "#ffe3ae"],
    [1, "#ffe0a000"],
  ])
    grad.addColorStop(i, c);
  g.fillStyle = grad;
  g.fillRect(0, 66, 920, 1.6);
  g.textAlign = "center";
  const d = ((((yaw * 180) / PI) % 360) + 360) % 360;
  for (let i = -12; i < 86; i++) {
    const x = 460 + (i * 5 - d) * 8.3;
    if (i % 9 === 0) {
      g.font = i % 18 === 0 ? "500 32px Cinzel" : "500 24px Cinzel";
      g.fillText(
        ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][(i / 9 + 8) % 8],
        x,
        39,
      );
    }
    g.fillRect(x - 1, 66, 2, i % 9 === 0 ? -17 : i % 3 === 0 ? -11 : -5);
  }
  g.fillStyle = "#ffe0a5";
  g.beginPath();
  g.moveTo(460, 71);
  g.lineTo(470, 86);
  g.lineTo(460, 101);
  g.lineTo(450, 86);
  g.fill();
  g.restore();
}
export const format = (h) =>
  (Math.floor(h) % 12 || 12) +
  ":" +
  String(Math.floor(h * 60 + 0.0001) % 60).padStart(2, "0") +
  (h < 12 ? " AM" : " PM");
let timer;
export function toast(t) {
  clearTimeout(timer);
  $("output").textContent = t;
  $("output").style.opacity = 1;
  timer = setTimeout(() => ($("output").style.opacity = 0), 3200);
}
export function hud(p, travel, fly, sound, quality) {
  cartography();
  new ResizeObserver(()=>{if(dialog.open&&!$("#atlas").hidden)drawAtlas(p)}).observe($("#chart"))
  const close = () => dialog.close();
  function open(id) {
    if (dialog.open) {
      close();
      return;
    }
    document.exitPointerLock?.();
    $("h2").textContent = {
      controls: "Controls",
      options: "World settings",
      atlas: "The Highlands",
      letter: "Before breakfast",
    }[id];
    for (let s of document.querySelectorAll("section")) s.hidden = s.id !== id;
    $("#hour").value = p.hour;
    $("#hourLabel").textContent = format(p.hour);
    dialog.showModal();
    if(id==="atlas")drawAtlas(p);
    $("#close").focus();
  }
  $("#close").onclick = $("#back").onclick = close;
  dialog.onclick = (e) => {
    if (e.target === dialog) close();
  };
  addEventListener("owlpost", () => open("letter"));
  $("#map").onclick = () => open("atlas");
  $("#settings").onclick = () => open("options");
  $("#help").onclick = () => open("controls");
  $("#sound").innerHTML = icons.off;
  $("#sound").onclick = () => {
    const on = sound();
    $("#sound").innerHTML = icons[on ? "on" : "off"];
    $("#sound").ariaLabel = on ? "Mute sound" : "Turn sound on";
  };
  function enableAmbience(e) {
    if (e.target.closest?.("#sound") || e.code === "KeyV") return;
    if (
      e.type === "keydown" &&
      !["KeyW", "KeyA", "KeyS", "KeyD", "KeyM", "KeyF", "KeyE"].includes(e.code)
    )
      return;
    $("#sound").click();
  }
  const toggleSound = $("#sound").onclick;
  $("#sound").onclick = () => {
    removeEventListener("pointerdown", enableAmbience, true);
    removeEventListener("keydown", enableAmbience, true);
    toggleSound();
  };
  addEventListener("pointerdown", enableAmbience, true);
  addEventListener("keydown", enableAmbience, true);
  // On a touch screen it sits with the other things the right thumb does.
  const thumbs = matchMedia("(pointer: coarse)").matches;
  if (thumbs) {
    $("#touch").append($("#broom"));
    $("#broom").onpointerdown = (e) => { e.preventDefault(); fly(); };
    $("#broom").onclick = (e) => { if (e.detail === 0) fly(); };
  } else $("#broom").onclick = fly;
  for (let [i, [name, x, z]] of places.entries()) {
    for (let pin of [true, false]) {
      let el = document.createElement("button");
      el.textContent = i + 1 + (pin ? "" : "  " + name);
      el.title = name;
      if (pin) {
        el.className = "pin";
        el.setAttribute("aria-label",name);
      }
      el.onclick = () => {
        travel(i);
        // Release the destination so Space can surface the swimmer without travelling again.
        el.blur();
        close();
      };
      $(pin ? "#chart" : "#destinations").append(el);
    }
  }
  if (matchMedia("(pointer: coarse)").matches) {
    $("#controls p").textContent =
      "Put your left thumb down anywhere on the left to move. Push gently to walk, further to jog, and past the ring to run. Drag on the right to look around. In flight, ↑ and ↓ change height. First person view is in the settings.";
  }
  for (let [act, key] of [
    ["Walk or steer", "W A S D"],
    ["Look around", "Mouse / Arrows"],
    ["Run or fly faster", "Shift"],
    ["Mount or land", "F"],
    ["Rise or swim up", "Space, or ↑ in water"],
    ["Descend or dive", "C, or ↓ in water"],
    ["Light your wand", "L"],
    ["Cast a spell", "Q"],
    ["Next spell", "Z or 1–5"],
    ["Local action / Follow match", "E"],
    ["Board or leave train", "E"],
    ["Change camera view", "R"],
    ["Previous / next match camera", "[ / ]"],
    ["Map & travel", "M"],
    ["Settings / Sound", "P / V"],
    ["Hide interface", "U"],
    ["Controls", "H"],
  ])
    $("#keys").innerHTML += "<div>" + act + "<kbd>" + key + "</kbd></div>";
  $("#hour").oninput = (e) => {
    $("#hourLabel").textContent = format((p.hour = +e.target.value));
  };
  $("#speed").value = p.speed;
  $("#speed").onchange = (e) => (p.speed = +e.target.value);
  $("#climate").onchange = (e) => (p.climate = e.target.value);
  $("#season").onchange = (e) => (season.fixed = e.target.value);
  $("#moon").onchange = (e) => (p.moon = e.target.value);
  $("#quality").onchange = (e) => quality(e.target.value);
  $("#view").value = p.pov ? "eyes" : "behind";
  $("#view").onchange = (e) => { p.pov = e.target.value === "eyes"; try { localStorage.setItem("hogwarts view", e.target.value); } catch {} };
  $("#sensitivity").oninput = (e) => (p.sensitivity = +e.target.value);
  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    const id = {
      KeyP: "settings",
      KeyV: "sound",
      KeyH: "help",
      KeyM: "map",
      KeyF: "broom",
    }[e.code];
    if (id && (!dialog.open || !["sound", "broom"].includes(id)))
      $("#" + id).click();
    if (e.code === "KeyU") $("#hud").hidden = !$("#hud").hidden;
  });
  let prev = "";
  // Writing the same words again would still have the page laid out afresh, every frame.
  const said = new Map(), tell = (id, key, value) => { if (said.get(id + key) === value) return; said.set(id + key, value); if (key === "show") $(id).style.display = value; else $(id)[key] = value; };
  let turn = 0, faced = 9, stood = [9e9, 0, 0];
  return () => {
    tell("#place", "textContent", p.ride ? "Hogwarts Express" : region(p.x, p.y, p.z));
    tell("#time", "textContent", format(p.hour));
    tell("#weather", "textContent", p.y < 0 ? Math.round(-p.y)+" m deep" : season.name + " · " + p.weather);
    let icon =
      p.weather === "Clear" && (p.hour > 18 || p.hour < 6)
        ? "Night"
        : p.weather;
    if (icon !== prev) $("#weatherIcon").innerHTML = icons[(prev = icon)];
    tell("#rise", "show", p.fly || p.swimming || p.beak ? "" : "none");
    tell("#sink", "show", p.fly || p.swimming ? "" : "none");
    tell("#broom b", "textContent", p.landing ? (thumbs ? "Stay up" : "Keep flying") : p.fly ? "Land" : p.beak ? "Climb off" : thumbs ? "Fly" : "Mount Broom");
    // The chart and the compass take turns, and rest while nothing about them has changed.
    if (++turn % 2) { if (hypot(p.x - stood[0], p.z - stood[1]) > 0.6 || abs(p.yaw - stood[2]) > 0.02 || turn % 32 === 1) { stood = [p.x, p.z, p.yaw]; mapDraw(mini, p.x, p.z, 165, p); } }
    else if (abs(p.yaw - faced) > 0.002) { faced = p.yaw; compass(p.yaw); }
  };
}
