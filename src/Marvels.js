// Small wonders that nobody here thinks worth a second look. A ukulele plays for the tables
// outside the inn, a tray brings round the drinks, a broom sweeps the square by itself, books
// flap across the school's court, and a flight of paper birds follows whoever comes by.
import * as T from "three";
import { scene, clock, paint, glowTexture, day } from "./kit";
import { height } from "./land";
import { fetchModel } from "./castle/Served";
import { inn, square } from "./world/VillageLand";

const { sin, cos, PI, hypot, atan2, min, max, random, exp, floor } = Math;
const place = (u, v) => [inn.x + cos(inn.yaw) * u + sin(inn.yaw) * v, inn.z - sin(inn.yaw) * u + cos(inn.yaw) * v];

// ---- the tune: chords as fret-board would have them, and a melody over the top
const CHORDS = { C: [392, 523.3, 659.3, 1046.5], Am: [440, 523.3, 659.3, 880], F: [440, 523.3, 698.5, 880], G: [392, 587.3, 784, 987.8], Em: [392, 493.9, 659.3, 987.8], Dm: [440, 587.3, 698.5, 880] };
const ROUND = ["C", "Am", "F", "G", "C", "Em", "F", "G", "Am", "Em", "F", "C", "Dm", "G", "C", "G"];
const AIR = [[0, 659], [3, 784], [4, 880], [6, 784], [8, 659], [11, 523], [12, 587], [14, 659], [16, 880], [18, 784], [19, 698], [20, 659], [24, 587], [27, 493.9], [28, 587], [30, 784], [32, 1046.5], [35, 987.8], [36, 784], [38, 659], [40, 880], [43, 784], [44, 659], [48, 698], [50, 659], [51, 587], [52, 523], [56, 587], [59, 659], [60, 493.9]];
const STRUM = [0, 2, 3, 5, 6], BEAT = 0.235;

export function marvels(audio) {
  const root = new T.Group(); root.name = "Marvels"; scene.add(root);
  const parts = {}, one = (kind, gain = 1.7, level = "L0") => { const g = new T.Group(); g.visible = false; root.add(g); parts[kind] = { g, asked: false }; g.userData.load = () => { const q = parts[kind]; if (q.asked) return; q.asked = true; fetchModel(kind).then(({ scene: m }) => { m.traverse((o) => { if (!o.isMesh || (o.name !== level && o.name !== kind + "_0")) return; const map = o.geometry.attributes.color ? null : o.material.map, look = new T.MeshLambertMaterial({ map, vertexColors: !map, side: T.DoubleSide }); look.color.setScalar(gain); const mesh = new T.Mesh(o.geometry, look); mesh.castShadow = true; g.add(mesh); }); }).catch(() => { q.asked = false; }); }; return g; };

  // ---- the ukulele
  const [ux, uz] = place(-2.5, 11.3), uy = height(ux, uz), uke = one("ukulele", 1.25);
  const note = (c) => new T.SpriteMaterial({ map: paint(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = "#fff"; g.font = "52px serif"; g.textAlign = "center"; g.fillText(c, 32, 50); }), color: 0xffd27a, transparent: true, depthWrite: false });
  const notes = Array.from({ length: 9 }, (_, i) => { const s = new T.Sprite(note("♪♫♩"[i % 3])); s.visible = false; s.userData.left = 0; root.add(s); return s; });
  const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(), color: 0xffc873, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.4 })); halo.position.set(ux, uy + 1.55, uz); halo.scale.setScalar(1.5); root.add(halo);
  let tick = 0, due = 0, twang = 0, which = 0;
  function music(dt, p, d) {
    uke.userData.load(); const t = clock.value;
    if (t - due > 1) due = t;
    while (due <= t) {
      const bar = floor(tick / 8) % 16, chord = CHORDS[ROUND[bar]], step = tick % 8, tune = AIR.find(([q]) => q === floor((tick % 128) / 2) && tick % 2 === 0);
      // A verse with the tune, then one of strumming only.
      if (STRUM.includes(step)) { audio.strum(p, uke.position, step % 3 ? [...chord].reverse() : chord, step ? 0.55 : 0.85, step % 3 ? 0.012 : 0.022); twang = 1; }
      if (tune && floor(tick / 128) % 3 < 2) { audio.strum(p, uke.position, [tune[1] * (tune[1] < 600 ? 2 : 1)], 1.15, 0); twang = 1; const s = notes[which++ % 9]; s.userData.left = 2.6; s.userData.a = random() * 6.28; s.position.set(ux, uy + 1.75, uz); }
      tick++; due += BEAT * (tick % 2 ? 1.12 : 0.88);
    }
    twang *= exp(-dt * 9);
    uke.visible = d < 90; uke.position.set(ux + 0.08 * sin(t * 0.7), uy + 1.32 + 0.09 * sin(t * 1.3), uz + 0.08 * cos(t * 0.9)); uke.scale.setScalar(1.8);
    uke.rotation.set(0.12 * sin(t * 1.33), inn.yaw + 0.35 * sin(t * 0.45), -1.05 + 0.1 * sin(t * (PI / BEAT / 4)) + 0.02 * twang * sin(t * 70), "YXZ");
    halo.material.opacity = (0.1 + 0.32 * (1 - day.value)) * (0.75 + 0.5 * twang); halo.visible = uke.visible;
    for (const s of notes) { const u = s.userData; if ((u.left -= dt) <= 0) { s.visible = false; continue; } const k = 1 - u.left / 2.6; s.visible = uke.visible; s.position.x += (sin(u.a) * 0.22 + 0.16 * sin(t * 3 + u.a)) * dt; s.position.z += (cos(u.a) * 0.22 + 0.16 * cos(t * 2.6 + u.a)) * dt; s.position.y += 0.42 * dt; s.scale.setScalar(0.2 * min(1, k * 6)); s.material.opacity = min(1, u.left * 1.2); }
  }

  // ---- the tray, from the door to each table and home
  const tray = new T.Group(), plate = one("platter", 1.1), mugs = one("butterbeer", 1.15); tray.visible = false; root.add(tray); tray.add(plate, mugs);
  const calls = [[0, 5.6], [-4.6, 9.3], [-0.6, 9.9], [1.4, 13.2], [3.4, 9]].map(([u, v]) => { const [x, z] = place(u, v); return [x, height(x, z) + 1.42, z]; });
  let leg = 1, rest = 2; tray.position.set(...calls[0]);
  function serve(dt) {
    plate.userData.load(); mugs.userData.load(); plate.visible = mugs.visible = tray.visible = true; const t = clock.value;
    if (!mugs.userData.set && mugs.children.length) { mugs.userData.set = true; const a = mugs.children[0]; a.position.set(0.09, 0.06, 0); for (const [x, z] of [[-0.07, 0.09], [-0.06, -0.09]]) { const b = a.clone(); b.position.set(x, 0.06, z); mugs.add(b); } }
    plate.scale.setScalar(1.35); mugs.scale.setScalar(1.05);
    const to = calls[leg], dx = to[0] - tray.position.x, dz = to[2] - tray.position.z, d = hypot(dx, dz);
    if (rest > 0) { rest -= dt; } else if (d < 0.12) { leg = (leg + 1) % calls.length; rest = 3.4; } else { const s = min(1, (dt * min(1.25, 0.25 + d)) / d); tray.position.x += dx * s; tray.position.z += dz * s; tray.position.y += (to[1] + min(0.5, d * 0.3) - tray.position.y) * min(1, dt * 1.6); }
    // It dips politely while somebody helps themselves.
    tray.rotation.set(0.04 * sin(t * 2.1), t * 0.25, rest > 0 && rest < 2.4 ? 0.09 * sin(rest * 5) : 0.05 * sin(t * 1.7)); mugs.position.y = 0.01 * sin(t * 3); }

  // ---- the broom that sweeps the square
  const broom = one("broom", 1.5), stick = new T.Group(); root.add(stick); stick.add(broom); let sw = 0, sweptAt = 0;
  function sweep(dt, scraps) {
    broom.userData.load(); broom.visible = stick.visible = true; const t = clock.value, w = t * 0.16, r = square.r * (0.5 + 0.16 * sin(t * 0.21)), x = square.x + sin(w) * r, z = square.z + cos(w) * r, y = height(x, z); sw = sin(t * 4.4);
    stick.position.set(x, y + 0.02, z); stick.rotation.set(0, w + PI / 2 + 0.3 * sw, 0);
    // Upright, head down, leaning with each stroke.
    broom.rotation.set(PI / 2 + 0.28 * sw, 0, 0.12); broom.position.set(0, 0.96, 0.22 * sw);
    if (sw > 0.6 && t > sweptAt) { sweptAt = t + 0.7; for (let i = 0; i < 5; i++) scraps.add(x + random() * 0.4, y + 0.08, z + random() * 0.4, cos(w) * 1.6 + random() - 0.5, 0.6 + random() * 0.6, -sin(w) * 1.6 + random() - 0.5, { s: 0.75, long: 1.6 }); return "swish"; }
    return null;
  }

  // ---- folded paper birds, and books, in the court
  const FOLD = new T.BufferGeometry(); FOLD.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.12, 0.17, 0.02, -0.08, 0, 0, 0.16, -0.17, 0.02, -0.08, 0, 0, -0.12, 0, 0, 0.16, 0, -0.06, -0.1, 0, 0, -0.12], 3)); FOLD.computeVertexNormals();
  const look = new T.MeshLambertMaterial({ side: T.DoubleSide, color: 0xf4eedd, emissive: 0x3a3428 }); look.userData.dry = true;
  look.onBeforeCompile = (s) => { s.uniforms.clock_ = clock; s.vertexShader = "uniform float clock_;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.y+=abs(position.x)*.75*sin(clock_*11.+instanceMatrix[3].x*2.);"); };
  const birds = new T.InstancedMesh(FOLD, look, 16); birds.frustumCulled = false; birds.name = "Paper birds"; root.add(birds);
  const court = { x: -262, z: -131 }, flock = Array.from({ length: 16 }, (_, i) => ({ at: new T.Vector3(court.x + sin(i) * 6, 82 + (i % 4), court.z + cos(i) * 6), v: new T.Vector3(1, 0, 0), k: i })), o = new T.Object3D(), want = new T.Vector3();
  let fond = 0;
  function fold(dt, p) {
    const t = clock.value, base = height(court.x, court.z), d = hypot(p.x - court.x, p.z - court.z), curious = d < 26 && p.y < base + 12; fond += ((curious && sin(t * 0.17) > -0.35 ? 1 : 0) - fond) * min(1, dt * 0.7);
    flock.forEach((b, i) => {
      const a = t * 0.55 + i * 0.39, r = 7 + 2.6 * sin(t * 0.3 + i), x = court.x + sin(a) * r, z = court.z + cos(a) * r, e = t * 1.5 + i * 0.7;
      want.set(x + (p.x + sin(e) * (1.7 + 0.1 * i) - x) * fond, base + 5 + 1.6 * sin(t * 0.4 + i * 0.8), z + (p.z + cos(e) * (1.7 + 0.1 * i) - z) * fond); want.y += (p.y + 0.5 + 0.6 * sin(e * 0.7 + i) - want.y) * fond;
      want.sub(b.at); const l = want.length(); b.v.addScaledVector(want, dt * 2.2); b.v.multiplyScalar(exp(-dt * 1.5)); const s = b.v.length(), top = 3 + l * 0.6; if (s > top) b.v.multiplyScalar(top / s);
      b.at.addScaledVector(b.v, dt); o.position.copy(b.at); o.rotation.set(-atan2(b.v.y, hypot(b.v.x, b.v.z)), atan2(b.v.x, b.v.z), 0.3 * sin(t * 1.7 + i), "YXZ"); o.scale.setScalar(1.25); o.updateMatrix(); birds.setMatrixAt(i, o.matrix);
    });
    birds.instanceMatrix.needsUpdate = true;
  }
  return {
    root, uke: { x: ux, y: uy + 1.4, z: uz }, square, tray,
    update(dt, p, scraps) {
      dt = min(dt, 0.1); const d = hypot(p.x - ux, p.z - uz, 0.6 * (p.y - uy)), c = hypot(p.x - court.x, p.z - court.z), indoorsWeather = p.weather === "Rain", q = hypot(p.x - square.x, p.z - square.z);
      const open = p.hour > 7 && p.hour < 23.5;
      if (d < 95 && open) { music(dt, p, d); if (!indoorsWeather) serve(dt); } else { uke.visible = halo.visible = false; for (const s of notes) s.visible = false; }
      if (d >= 95 || !open || indoorsWeather) tray.visible = false;
      stick.visible = false; if (q < 90 && p.y < 120 && !indoorsWeather) { const s = sweep(dt, scraps); if (s && q < 24) audio.voice(p, stick.position, "sweep"); }
      birds.visible = c < 160 && p.hour > 6.5 && p.hour < 20.5 && !indoorsWeather; if (birds.visible) fold(dt, p);
    },
  };
}
