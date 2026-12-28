// Inside the Express: a corridor along one side, six compartments along the other, and the
// sweets trolley at the far end. Made and lit the way the castle's rooms are, but it moves.
import * as T from "three";
import { clock, paint } from "./kit";
import { seeded } from "./land";
import { Room, list, PALE } from "./castle/Room";
import { SCALE, interior, furnished } from "./castle/Stone";
import { serve } from "./castle/Served";
import { loadPeople, voiceOf } from "./students";
import { loadPerson } from "./people";
import { speak } from "./voices";
import { unbound } from "./air";

const { PI, sin, cos, abs, min, max, hypot, exp, sqrt } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
const HALF = 1.56, DIV = -0.5, CELLS = [-5, -3, -1, 1, 3, 5], HOME = -1;
const WOODY = 0xa5917e, DARK = 0x74604f, GOLD = 0xb98a34;
// The roof is part of an ellipse.
const roof = (x) => 2.02 + 0.55 * sqrt(max(0, 1 - (x / 1.64) ** 2));

// Buttoned plush, and a carpet woven with small stars.
const plush = () => paint(512, 512, (g) => {
  g.fillStyle = "#7d1a22"; g.fillRect(0, 0, 512, 512);
  for (let j = -1; j < 5; j++) for (let i = -1; i < 5; i++) {
    const x = i * 128 + (j & 1) * 64, y = j * 128 + 64;
    const puff = g.createRadialGradient(x + 64, y - 6, 4, x + 64, y, 74); puff.addColorStop(0, "#b4333aa8"); puff.addColorStop(1, "#b4333a00"); g.fillStyle = puff; g.fillRect(x - 10, y - 74, 148, 148);
    g.lineWidth = 7; g.strokeStyle = "#3a060c70";
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 26, y + 64, x + s * 64, y + 128); g.stroke(); }
    const pit = g.createRadialGradient(x, y, 0, x, y, 30); pit.addColorStop(0, "#1c0206"); pit.addColorStop(0.4, "#3a060ccc"); pit.addColorStop(1, "#3a060c00"); g.fillStyle = pit; g.fillRect(x - 30, y - 30, 60, 60);
    g.fillStyle = "#96282f"; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
  }
  for (let i = 0; i < 60000; i++) { g.fillStyle = i % 2 ? "#ffffff0b" : "#0000001c"; g.fillRect(Math.random() * 512, Math.random() * 512, 1, 3); }
});
const woven = () => paint(256, 256, (g) => {
  g.fillStyle = "#4d1119"; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 64 + 32, y = j * 64 + 32; g.fillStyle = (i + j) % 2 ? "#a77a3a" : "#28374a"; g.beginPath(); for (let k = 0; k < 16; k++) { const r = k % 2 ? 5 : 15, a = (k * PI) / 8; g.lineTo(x + sin(a) * r, y + cos(a) * r); } g.fill(); g.strokeStyle = "#7a2a2c"; g.lineWidth = 2; g.strokeRect(i * 64 + 2, j * 64 + 2, 60, 60); }
  for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? "#ffffff10" : "#00000026"; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 2); }
});
// Six small views of the line, framed over the seats: a page of two by three.
const views = () => paint(768, 512, (g) => {
  for (let n = 0; n < 6; n++) {
    const X = (n % 3) * 256, Y = Math.floor(n / 3) * 256; g.save(); g.beginPath(); g.rect(X, Y, 256, 256); g.clip(); g.translate(X, Y);
    const sky = g.createLinearGradient(0, 0, 0, 170); const [a, b] = [["#33507a", "#e8c79a"], ["#6b8fae", "#dfe3d8"], ["#1b2444", "#6b5a86"], ["#b8633a", "#f0c878"], ["#7d97a8", "#cfd8d6"], ["#3f5f78", "#e3b98c"]][n]; sky.addColorStop(0, a); sky.addColorStop(1, b); g.fillStyle = sky; g.fillRect(0, 0, 256, 256);
    for (let l = 0; l < 4; l++) { g.fillStyle = ["#7f8b98", "#5c7068", "#435a42", "#2c3d2a"][l]; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 256; x += 8) g.lineTo(x, 112 + l * 30 + sin(x * (0.017 + l * 0.009) + n * 2.1 + l) * (30 - l * 6) + sin(x * 0.11 + n) * 4); g.lineTo(256, 256); g.fill(); }
    if (n % 2) { g.fillStyle = "#40352e"; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(28 + k * 50, 196, 20, PI, 0); g.lineTo(28 + k * 50 + 25, 240); g.lineTo(28 + k * 50 + 25, 166); g.lineTo(28 + k * 50 - 25, 166); g.lineTo(28 + k * 50 - 25, 240); g.fill(); } g.fillStyle = "#8c1f1a"; g.fillRect(60, 152, 120, 13); g.fillStyle = "#e8e4da90"; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(50 - k * 9, 146 - k * 7, 6 + k * 3, 0, 7); g.fill(); } }
    else { g.fillStyle = "#252b38"; for (const [x, w, h] of [[104, 14, 52], [122, 30, 34], [156, 12, 66], [172, 22, 26]]) { g.fillRect(x, 158 - h, w, h + 14); g.beginPath(); g.moveTo(x - 3, 158 - h); g.lineTo(x + w / 2, 134 - h); g.lineTo(x + w + 3, 158 - h); g.fill(); } }
    g.restore();
  }
});

function build(room) {
  const { m } = room;
  // Runs a drawn outline along x. The outline is a list of [z, y].
  const run = (mat, colour, line, x0, x1, { smooth = true, ends = true, u = 1.9 } = {}) => {
    const b = m.bin(mat), k = line.length, N = [];
    for (let i = 0; i < k - 1; i++) { const dz = line[i + 1][0] - line[i][0], dy = line[i + 1][1] - line[i][1], l = hypot(dz, dy) || 1; N.push([-dy / l, dz / l]); }
    let along = 0;
    for (let i = 0; i < k - 1; i++) {
      const [z0, y0] = line[i], [z1, y1] = line[i + 1], l = hypot(z1 - z0, y1 - y0);
      const at = (j) => { const p = N[max(0, j - 1)], q = N[min(k - 2, j)], s = smooth && p[0] * q[0] + p[1] * q[1] > 0.3 ? [p[0] + q[0], p[1] + q[1]] : N[i]; return V(0, s[1], s[0]).normalize(); };
      const c = new T.Color(colour), push = (x, y, z, n, U, W) => { const q = V(x, y, z).applyMatrix4(m.m), e = n.clone().applyMatrix3(m.n).normalize(); b.p.push(q.x, q.y, q.z); b.n.push(e.x, e.y, e.z); b.u.push(U, W); b.c.push(c.r, c.g, c.b); };
      const o = b.p.length / 3, a = at(i), e = at(i + 1);
      push(x0, y0, z0, a, x0 * u, along * u); push(x1, y0, z0, a, x1 * u, along * u); push(x1, y1, z1, e, x1 * u, (along + l) * u); push(x0, y1, z1, e, x0 * u, (along + l) * u);
      b.i.push(o, o + 1, o + 2, o, o + 2, o + 3); along += l;
    }
    if (ends) for (const s of [0, 1]) { const x = s ? x1 : x0, pts = line.map(([z, y]) => V(x, y, z)); m.poly(mat, colour, s ? pts.reverse() : pts, V(s ? 1 : -1, 0, 0), pts.map((p) => [p.z * u, p.y * u])); }
  };
  const lampAt = (x, y, z, r, power) => { m.ball("glow", 0xffd79a, x, y, z, r, r * 1.05, r, 12); room.lamp(x, y - 0.12, z, power, PALE); };

  // Floor, runner, roof with its ribs, and the two long walls with their windows.
  m.slab("oak", 0xb0a090, -HALF, HALF, -0.02, 0.01, -6.55, 6.55, "dlrbf");
  const lay = (x0, x1, z0, z1, y) => m.quad("carpet", 0xffffff, V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(([x, z]) => [x * 1.6, z * 1.6]));
  lay(-1.4, -0.68, -6.5, 6.5, 0.022); for (const x of [-1.42, -0.66]) m.slab("cloth", 0x9a7030, x - 0.018, x + 0.018, 0.01, 0.024, -6.5, 6.5, "dbf");
  for (let i = 0; i < 20; i++) {
    const a = -HALF + (i * HALF) / 10, b = a + HALF / 10, n = (x) => V(-x * 0.55 / 1.64, -1.3 * sqrt(max(0.05, 1 - (x / 1.64) ** 2)), 0).normalize();
    for (let z = -6.55; z < 6.5; z += 1.31) m.poly("plain", 0xd6c39a, [V(a, roof(a), z), V(b, roof(b), z), V(b, roof(b), z + 1.31), V(a, roof(a), z + 1.31)], n((a + b) / 2).lerp(V(0, -1, 0), 0.6).normalize());
  }
  for (let z = -6; z <= 6; z += 1) for (let i = 0; i < 12; i++) { const a = -HALF + (i * HALF) / 6, b = a + HALF / 6; m.beam("timber", DARK, [a, roof(a) - 0.012, z], [b, roof(b) - 0.012, z], z % 2 ? 0.035 : 0.07, 0.035); }
  for (const x of [-0.95, 0.52]) m.slab("timber", DARK, x - 0.02, x + 0.02, roof(x) - 0.03, roof(x), -6.5, 6.5, "ubf");
  {
    const holes = CELLS.map((z) => ({ at: z, y: 0.98, w: 1.56, h: 1.12, arch: false, deep: 0.12, reveal: DARK }));
    m.chamber("panel", WOODY, -HALF, HALF, -6.55, 6.55, 0, 2.2, { w: holes, e: holes });
  }
  for (const s of [-1, 1]) {
    for (const z of CELLS) {
      room.sun(s * 1.25, 1.55, z, 3.4);
      m.at(s * HALF, 0.98, z, s < 0 ? PI / 2 : -PI / 2, () => {
        m.frame("timber", DARK, 1.56, 1.12, 0.055, 0.03, false, true);
        // The top light slides; a brass pull and a leather strap work it.
        m.box("timber", DARK, 0, 0.82, -0.05, 1.56, 0.035, 0.03).box("gilt", GOLD, 0, 0.87, -0.02, 0.12, 0.018, 0.02).box("cloth", 0x4a2616, 0, -0.16, 0.025, 0.055, 0.3, 0.012).ball("gilt", GOLD, 0, -0.2, 0.034, 0.02);
        m.at(0, 0, -0.07, 0, () => m.pane("pane", 0xffffff, 1.56, 1.12, 0, false));
        // A blind, rolled up under the header.
        m.beam("cloth", 0x55302a, [-0.76, 1.08, 0.03], [0.76, 1.08, 0.03], 0.055); m.box("cloth", 0x9a7030, 0, 1.035, 0.035, 1.5, 0.03, 0.006); m.beam("cloth", 0x9a7030, [0, 1.03, 0.035], [0, 0.93, 0.035], 0.006).ball("cloth", 0x9a7030, 0, 0.92, 0.035, 0.022, 0.035);
      });
    }
    m.slab("timber", DARK, s * HALF - 0.022, s * HALF + 0.022, 2.12, 2.2, -6.5, 6.5, "bf").slab("timber", DARK, s * HALF - 0.02, s * HALF + 0.02, 0, 0.13, -6.5, 6.5, "bf");
  }
  // Ends, each with a door to the next carriage.
  for (const e of [-1, 1]) m.at(-0.98, 0, e * 6.53, e < 0 ? 0 : PI, () => {
    m.box("timber", WOODY, 0, 1, 0.02, 0.86, 2, 0.05); for (const y of [0.35, 0.8]) m.box("panel", DARK, 0, y, 0.055, 0.62, 0.34, 0.02);
    m.box("glow", 0x1a2a3a, 0, 1.45, 0.052, 0.5, 0.62, 0.01); m.at(0, 1.14, 0.05, 0, () => m.frame("timber", DARK, 0.5, 0.62, 0.05, 0.03, false)); m.ball("gilt", GOLD, 0.34, 0.98, 0.09, 0.055).box("gilt", GOLD, 0, 0.12, 0.05, 0.8, 0.16, 0.01);
    m.frame("timber", DARK, 0.88, 2.02, 0.07, 0.07, false, false);
  });
  // A handrail along the corridor, on little brackets.
  m.beam("gilt", GOLD, [-1.48, 0.9, -6.3], [-1.48, 0.9, 6.3], 0.026); for (let z = -6; z <= 6; z += 1) m.beam("gilt", GOLD, [-1.56, 0.86, z], [-1.48, 0.9, z], 0.016);
  for (const z of [-4, 0, 4]) { m.lathe("gilt", GOLD, -0.98, roof(-0.98) - 0.1, z, [[0.03, 0], [0.1, 0.03], [0.11, 0.07]], 14); lampAt(-0.98, roof(-0.98) - 0.13, z, 0.13, 1.9); }

  // The wall between the corridor and the compartments: panels below, glass above.
  for (const c of CELLS) m.at(DIV, 0, c, 0, () => {
    const post = (z, w = 0.06) => m.slab("timber", WOODY, -0.035, 0.035, 0, 2.38, z - w / 2, z + w / 2, "u");
    for (const s of [-1, 1]) {
      post(s * 0.36); post(s * 0.97);
      m.slab("panel", WOODY, -0.02, 0.02, 0, 0.92, s < 0 ? -0.95 : 0.38, s < 0 ? -0.38 : 0.95, "u"); m.slab("timber", DARK, -0.04, 0.04, 0.9, 0.95, s < 0 ? -0.95 : 0.38, s < 0 ? -0.38 : 0.95);
      m.slab("timber", DARK, -0.03, 0.03, 0, 0.13, s < 0 ? -0.95 : 0.38, s < 0 ? -0.38 : 0.95);
      for (const f of [-1, 1]) m.at(0, 0.98, s * 0.665, (f * PI) / 2, () => { m.pane("pane", 0xffffff, 0.54, 0.98, 0, false); m.box("cloth", 0x5c1820, 0, 0.93, 0.012, 0.56, 0.12, 0.01); });
    }
    m.slab("timber", WOODY, -0.035, 0.035, 1.98, 2.06, -1, 1); m.slab("panel", WOODY, -0.02, 0.02, 2.06, 2.5, -1, 1);
    // The number, on an oval of brass, on the corridor side.
    m.at(-0.042, 2.14, 0, -PI / 2, () => { m.box("gilt", GOLD, 0, 0, 0, 0.17, 0.09, 0.008); for (let i = 0; i <= CELLS.indexOf(c); i++) m.box("cloth", 0x1c1210, (i - CELLS.indexOf(c) / 2) * 0.02, 0, 0.006, 0.007, 0.05, 0.004); });
  });

  // Partitions, and on each side of them a seat.
  const outline = [[DIV, 0], [HALF, 0], ...[HALF, 1.3, 1, 0.7, 0.4, 0.1, -0.2, DIV].map((x) => [x, roof(x)])];
  for (let z = -6; z <= 6; z += 2) for (const s of [-1, 1]) {
    if (abs(z + s) > 6) { if (abs(z) === 6) m.poly("panel", WOODY, (s > 0 ? outline : outline.slice().reverse()).map(([x, y]) => V(x, y, z + s * 0.025)), V(0, 0, s)); continue; }
    m.poly("panel", WOODY, (s > 0 ? outline : outline.slice().reverse()).map(([x, y]) => V(x, y, z + s * 0.025)), V(0, 0, s));
    m.at(DIV + 1.03, 0, z + s * 0.025, s > 0 ? 0 : PI, () => {
      const w = 1.0;
      m.slab("timber", DARK, -w, w, 0.0, 0.3, 0.02, 0.5); m.slab("timber", WOODY, -w, w, 0.24, 0.3, 0.5, 0.515, "b"); for (const x of [-0.5, 0.5]) m.box("cloth", 0x150d0a, x, 0.13, 0.503, 0.5, 0.1, 0.008);
      // Seat: a deep cushion with a rolled edge. Back: buttoned, leaning a little.
      run("velvet", 0xffffff, [[0.54, 0.3], [0.575, 0.34], [0.585, 0.39], [0.565, 0.44], [0.52, 0.468], [0.4, 0.478], [0.25, 0.472], [0.12, 0.455]], -w, w);
      run("velvet", 0xffffff, [[0.2, 0.44], [0.2, 0.52], [0.185, 0.62], [0.165, 0.76], [0.15, 0.9], [0.145, 1.02], [0.12, 1.07], [0.06, 1.09], [0, 1.09]], -w, w);
      m.beam("cloth", 0xa07c3c, [-w, 0.305, 0.548], [w, 0.305, 0.548], 0.016);
      // Three places, with wings between them, a roll for the head and a bit of lace over it.
      for (const x of [-1, -0.335, 0.335, 1]) { const g = abs(x) === 1 ? x * 0.955 : x; m.at(g, 0, 0, 0, () => { run("velvet", 0xf0e0e0, [[0.02, 1.08], [0.22, 1.1], [0.255, 1.14], [0.265, 1.24], [0.245, 1.35], [0.19, 1.41], [0.1, 1.43], [0.02, 1.43]], -0.035, 0.035); }); }
      run("velvet", 0xffffff, [[0.02, 1.12], [0.12, 1.12], [0.17, 1.17], [0.18, 1.28], [0.15, 1.38], [0.08, 1.42], [0.02, 1.42]], -w, w);
      for (const x of [-0.667, 0, 0.667]) { run("cloth", 0x9a917c, [[0.186, 1.16], [0.196, 1.28], [0.164, 1.392], [0.085, 1.432], [0.03, 1.432]], x - 0.17, x + 0.17, { ends: false }); for (let k = 0; k < 9; k++) m.ball("cloth", 0x9a917c, x - 0.16 + k * 0.04, 1.158, 0.186, 0.034, 0.03, 0.012, 6); }
      for (const x of [-0.96, 0.96]) { m.box("timber", DARK, x, 0.56, 0.3, 0.06, 0.24, 0.42); run("velvet", 0xffffff, [[0.54, 0.66], [0.55, 0.7], [0.5, 0.73], [0.3, 0.735], [0.14, 0.73]], x - 0.055, x + 0.055); }
      m.slab("timber", DARK, -w, w, 1.45, 1.5, 0, 0.05).slab("timber", DARK, -w, w, 0.44, 0.47, 0, 0.03);
      // Pictures of the line, a looking glass, and the rack above.
      const n = (z + 6) / 2 + (s > 0 ? 3 : 0);
      for (const [x, k] of [[-0.55, n % 6], [0.5, (n + 2) % 6]]) m.at(x, 1.53, 0, 0, () => { const u = (k % 3) / 3, v = k < 3 ? 0.5 : 0; m.frame("timber", DARK, 0.42, 0.2, 0.028, 0.022, false).quad("views", 0xffffff, V(-0.21, 0, 0.008), V(0.21, 0, 0.008), V(0.21, 0.2, 0.008), V(-0.21, 0.2, 0.008), [[u + 0.004, v + 0.1], [u + 0.329, v + 0.1], [u + 0.329, v + 0.4], [u + 0.004, v + 0.4]]); });
      for (const x of [-0.94, 0, 0.94]) { m.beam("gilt", GOLD, [x, 1.76, 0], [x, 1.8, 0.36], 0.018).beam("gilt", GOLD, [x, 1.64, 0], [x, 1.79, 0.2], 0.013); m.ball("gilt", GOLD, x, 1.8, 0.37, 0.035); m.beam("gilt", GOLD, [x, 1.8, 0.37], [x, 1.87, 0.37], 0.012); }
      for (const [y, q] of [[1.8, 0.37], [1.87, 0.37], [1.775, 0.12]]) m.beam("gilt", GOLD, [-0.96, y, q], [0.96, y, q], 0.014);
      for (let i = 0; i < 24; i++) m.beam("cloth", 0x6a5636, [-0.92 + i * 0.08, 1.768, 0.02], [-0.92 + i * 0.08, 1.8, 0.36], 0.007);
      for (let i = 0; i < 4; i++) m.beam("cloth", 0x6a5636, [-0.95, 1.77 + i * 0.009, 0.06 + i * 0.08], [0.95, 1.77 + i * 0.009, 0.06 + i * 0.08], 0.006);
      // Reading lamps in frosted tulips.
      m.at(0.02, 1.6, 0, 0, () => { m.lathe("gilt", GOLD, 0, -0.05, 0.012, [[0, 0], [0.035, 0.01], [0.035, 0.09], [0, 0.1]], 12).beam("gilt", GOLD, [0, 0, 0.02], [0, 0.02, 0.09], 0.014); m.lathe("glow", 0xffce8a, 0, 0.02, 0.095, [[0.012, 0], [0.034, 0.025], [0.04, 0.06], [0.052, 0.095]], 12).lathe("glow", 0xffe9c0, 0, 0.02, 0.095, [[0, 0.03], [0.022, 0.05], [0, 0.08]], 8); });
      room.lamp(DIV + 1.03, 1.62, z + s * 0.16, 0.85, PALE);
    });
  }
  // What people have brought.
  const bag = (x, y, z, yaw, c, w = 0.42) => m.at(x, y, z, yaw, () => { run("cloth", c, [[0.11, 0], [0.13, 0.03], [0.12, 0.2], [0.05, 0.3], [-0.05, 0.3], [-0.12, 0.2], [-0.13, 0.03], [-0.11, 0]], -w / 2, w / 2); m.box("timber", DARK, 0, 0.3, 0, w * 0.9, 0.03, 0.05); for (const s of [-1, 1]) m.box("gilt", GOLD, s * w * 0.28, 0.2, 0.115, 0.04, 0.05, 0.02); });
  const COATS = [0x7a4a2e, 0x34445a, 0x4d5a38, 0x5a2430, 0x8a6a48];
  let k = 0;
  for (const c of CELLS) for (const s of [-1, 1]) {
    const z = c + s * 0.79, y = 1.8; k++;
    if (k % 6 !== 0) m.at(1.08, y, z, s < 0 ? 0 : PI, () => m.stand("trunk", [[0xb08a68, 0x5a6a7a, 0x705040, 0x7a3a3a][k % 4], 0.35]), V(0.62, 0.52, 0.5));
    if (k % 3 === 1) m.at(0.42, y, z + s * 0.02, k, () => m.stand("cage"), 0.24); else bag(0.42, y, z, s < 0 ? 0 : PI, COATS[k % 5]);
    if (k % 2) bag(-0.08, y, z, s < 0 ? 0.1 : PI, COATS[(k + 2) % 5], 0.34);
  }
  // Curtains, gathered at the waist, and a folding table under each window.
  for (const c of CELLS) {
    for (const s of [-1, 1]) {
      const N = 22, rows = [[2.1, 0.17], [1.75, 0.16], [1.4, 0.1], [1.33, 0.09], [1.1, 0.13], [0.86, 0.15]], at = (i, [y, w]) => V(HALF - 0.055 - 0.02 * sin(i * 1.9) * (w / 0.16), y, c + s * (0.9 - (i / N) * w * 1.55));
      for (let j = 1; j < rows.length; j++) for (let i = 0; i < N; i++) { const q = [at(i, rows[j]), at(i + 1, rows[j]), at(i + 1, rows[j - 1]), at(i, rows[j - 1])], n = V(-1, 0, -cos((i + 0.5) * 1.9) * 1.1 * s).normalize(); m.poly("cloth", j === 5 ? 0x4c3a1c : 0x5e4823, s > 0 ? q.reverse() : q, n); }
      m.box("gilt", GOLD, HALF - 0.06, 1.365, c + s * 0.83, 0.06, 0.035, 0.17);
    }
    m.beam("gilt", GOLD, [HALF - 0.055, 2.11, c - 0.95], [HALF - 0.055, 2.11, c + 0.95], 0.022);
    m.at(HALF - 0.24, 0.72, c, 0, () => { m.box("timber", WOODY, 0, 0, 0, 0.46, 0.028, 0.36).box("gilt", GOLD, -0.232, 0, 0, 0.006, 0.03, 0.36); m.beam("gilt", GOLD, [-0.12, -0.01, 0], [0.2, -0.3, 0], 0.018); });
    lay(DIV + 0.03, HALF - 0.03, c - 0.42, c + 0.42, 0.018);
    // The middle lamp, turned low.
    m.lathe("gilt", GOLD, 0.52, roof(0.52) - 0.11, c, [[0.04, 0], [0.12, 0.03], [0.13, 0.08]], 16); lampAt(0.52, roof(0.52) - 0.13, c, 0.15, 1.7);
  }
  // On the tables: sweets, a paper, cards, somebody's book.
  const frog = (x, y, z, yaw) => m.at(x, y, z, yaw, () => { m.ball("oak", 0x7a4426, 0, 0.02, 0, 0.05, 0.034, 0.06).ball("oak", 0x7a4426, 0, 0.034, 0.026, 0.045, 0.026, 0.034); for (const s of [-1, 1]) m.ball("oak", 0x7a4426, s * 0.014, 0.048, 0.03, 0.014).ball("oak", 0x6a3a20, s * 0.028, 0.014, -0.014, 0.022, 0.024, 0.044).ball("gilt", 0xe0b050, s * 0.016, 0.05, 0.037, 0.005); });
  const carton = (x, y, z, yaw, c, open) => m.at(x, y, z, yaw, () => { m.lathe("cloth", c, 0, 0, 0, [[0, 0], [0.05, 0], [0.056, 0.042], open ? [0.05, 0.042] : [0, 0.05], ...(open ? [[0, 0.012]] : [])], 5, { flat: true }); m.lathe("gilt", GOLD, 0, 0.038, 0, [[0.0575, 0], [0.0575, 0.007]], 5, { flat: true }); if (!open) m.ball("gilt", GOLD, 0, 0.05, 0, 0.02, 0.012); });
  const book = (x, y, z, yaw, c) => m.at(x, y, z, yaw, () => m.box("cloth", c, 0, 0.018, 0, 0.13, 0.036, 0.18).box("cloth", 0xd8caa4, 0.004, 0.018, 0, 0.128, 0.026, 0.172).box("gilt", GOLD, 0, 0.0375, 0, 0.08, 0.001, 0.02));
  const top = 0.734;
  carton(1.2, top, -1.08, 0.4, 0x241f4a, true); frog(1.32, top, -0.96, -1.9); carton(1.42, top, -1.1, 1, 0x241f4a); for (let i = 0; i < 4; i++) m.at(1.16 + i * 0.03, top + 0.001 + i * 0.0008, -0.9 + i * 0.012, i * 0.4, () => m.box("cloth", i % 2 ? 0xd8c890 : 0x8a2030, 0, 0, 0, 0.05, 0.001, 0.075));
  book(1.36, top, 1.05, 0.3, 0x24405a); book(1.35, top + 0.036, 1.04, 0.7, 0x5a2030); carton(1.2, top, 0.92, 0, 0x7a1f28); book(1.3, top, 2.95, -0.2, 0x3d5a34); m.at(1.3, top, -4.95, 0.3, () => m.box("cloth", 0xb8b0a0, 0, 0.004, 0, 0.3, 0.008, 0.2).box("cloth", 0x4a4640, -0.05, 0.0085, -0.05, 0.16, 0.001, 0.03).box("cloth", 0x6a645a, 0.07, 0.0085, 0.03, 0.1, 0.001, 0.09));

  // The trolley, across the end of the corridor.
  m.at(-0.98, 0, -4.75, 0, () => {
    for (const x of [-0.24, 0.24]) for (const z of [-0.4, 0.4]) { m.beam("gilt", GOLD, [x, 0.12, z], [x, 1.02, z], 0.024).ball("gilt", GOLD, x, 1.04, z, 0.045); m.at(x, 0.07, z, 0, () => m.lathe("cloth", 0x15100e, 0, -0.012, 0, [[0, 0], [0.06, 0], [0.06, 0.024], [0, 0.024]], 14).ball("gilt", GOLD, 0, 0, 0, 0.03), 1, 0, PI / 2); }
    m.beam("gilt", GOLD, [-0.24, 1.04, 0.52], [0.24, 1.04, 0.52], 0.026); for (const x of [-0.24, 0.24]) m.beam("gilt", GOLD, [x, 0.98, 0.4], [x, 1.04, 0.52], 0.02);
    for (const y of [0.22, 0.56, 0.88]) { m.box("timber", WOODY, 0, y, 0, 0.52, 0.03, 0.86); for (const s of [-1, 1]) m.beam("gilt", GOLD, [-0.24, y + 0.07, s * 0.4], [0.24, y + 0.07, s * 0.4], 0.012).beam("gilt", GOLD, [s * 0.24, y + 0.07, -0.4], [s * 0.24, y + 0.07, 0.4], 0.012); }
    for (const y of [0.235, 0.575]) for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) if ((i * 3 + j * 5) % 11) for (let h = 0; h < 1 + ((i + j) % 3); h++) carton(-0.18 + i * 0.12, y + h * 0.05, -0.36 + j * 0.12, i + j * 2, [0x241f4a, 0x7a1f28, 0x1d4a44, 0x8a6a24][(i + (y > 0.5 ? 1 : 0) + (j >> 1)) % 4]);
    // Pasties under a cloth-lined tray, frogs, and jars of beans.
    m.box("cloth", 0xcfc6b4, 0, 0.9, 0.24, 0.42, 0.012, 0.28); for (let i = 0; i < 9; i++) m.at(-0.13 + (i % 3) * 0.13, 0.908, 0.16 + Math.floor(i / 3) * 0.085, i * 0.7, () => { m.lathe("cloth", 0xb87a34, 0, 0, 0, [[0.05, 0], [0.047, 0.016], [0.03, 0.03], [0, 0.034]], 12); for (let e = 0; e < 8; e++) m.ball("cloth", 0x9a5f24, sin(e * 0.785) * 0.05, 0.006, cos(e * 0.785) * 0.05, 0.018, 0.014, 0.018, 5); });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) m.at(-0.15 + i * 0.15, 0.895, -0.32 + j * 0.16, 0, () => {
      for (let n = 0; n < 34; n++) { const a = n * 2.4, r = 0.043 * sqrt(((n * 7) % 10) / 10); m.ball("cloth", [0xb03040, 0x2a8a80, 0xc09030, 0xb0602a, 0x6a4a9a, 0xd0c8b0][(n + i * 2 + j) % 6], r * sin(a), 0.012 + n * 0.0036, r * cos(a), 0.022, 0.015, 0.016, 5); }
      m.lathe("pane", 0xffffff, 0, 0, 0, [[0.054, 0], [0.056, 0.15], [0.045, 0.17]], 16).lathe("gilt", GOLD, 0, 0.168, 0, [[0.05, 0], [0.05, 0.018], [0, 0.028]], 14).ball("gilt", GOLD, 0, 0.2, 0, 0.022);
    });
    frog(-0.17, 0.895, 0.02, 0.4); frog(0.02, 0.895, 0.01, -0.3); frog(0.17, 0.895, 0.03, 0.1);
  });
}
// One sliding door, drawn at the middle of its opening.
function leaf(m) {
  for (const s of [-1, 1]) m.slab("timber", WOODY, -0.018, 0.018, 0.02, 1.98, s * 0.33 - 0.05, s * 0.33 + 0.05);
  m.slab("timber", WOODY, -0.018, 0.018, 0.02, 0.2, -0.3, 0.3).slab("timber", WOODY, -0.018, 0.018, 0.86, 0.96, -0.3, 0.3).slab("timber", WOODY, -0.018, 0.018, 1.86, 1.98, -0.3, 0.3).slab("panel", WOODY, -0.01, 0.01, 0.2, 0.86, -0.3, 0.3);
  for (const f of [-1, 1]) m.at(0, 0.96, 0, (f * PI) / 2, () => m.pane("pane", 0xffffff, 0.56, 0.9, 0.002, false).box("gilt", GOLD, f * 0.32, 0.06, 0.024, 0.03, 0.16, 0.014));
}

const SEATS = [[-5, -1, 0.95, 3], [-5, 1, 0.3, 5], [-1, -1, 1.0, 7], [-1, -1, 0.28, 12], [1, -1, 1.0, 8], [1, 1, 0.62, 17], [3, -1, 0.95, 21], [3, 1, 0.95, 26]];

export function carriage(train) {
  const car = new T.Group(), base = V(435, 24.515, -87), off = V(0, 0, 0);
  car.name = "Express carriage"; car.position.copy(base); train.add(car);
  const lo = [-1.62, -0.05, -6.6], hi = [1.62, 2.62, 6.6];
  const room = new Room("Express", { place: "Hogwarts Express", lo, hi, gloom: [0.1, 0.075, 0.055] });
  // It belongs to the train, not to the castle's plan.
  list.splice(list.indexOf(room), 1);
  room.fine = 0.3; Object.assign(room.m.scales = { ...SCALE }, { velvet: 0.5, carpet: 0.6 });
  const warm = { value: new T.Color() }, doors = [];
  function raise() {
    seeded(4814, () => build(room));
    const mats = (room.mats = interior(room)), own = { gain: 1.05, sheen: 0.04 };
    mats.velvet = furnished(room, plush(), own); mats.carpet = furnished(room, woven(), { gain: 1.25, sheen: 0 }); mats.views = furnished(room, views(), { gain: 0.7, sheen: 0.05 });
    mats.glow = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); mats.pane = mats.crystal;
    for (const k of ["velvet", "carpet"]) for (const t of [mats[k].uniforms.map.value]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 6; t.needsUpdate = true; }
    const { m } = room;
    const body = m.build(mats); body.traverse((o) => { o.matrixAutoUpdate = true; }); car.add((room.group = body));
    for (const [kind, spots] of Object.entries(m.stands ?? {})) serve(room, kind, spots);
    leaf(m); const one = m.build(mats);
    for (const c of CELLS) { const d = one.clone(); d.traverse((o) => { o.matrixAutoUpdate = true; }); d.position.set(DIV - 0.05, 0, c); d.home = c; d.slide = c === HOME ? 1 : 0; car.add(d); doors.push(d); }
  }
  // Passengers stand in the carriage's own light, wherever the sun may be.
  const lit = new Map();
  function light(actor) {
    actor.traverse((o) => {
      if (!o.isMesh || !o.material?.isMeshPhongMaterial && !o.material?.isMeshLambertMaterial && !o.material?.isMeshStandardMaterial) return;
      const was = o.material, [first, name] = unbound.get(was) ?? [was.onBeforeCompile, was.customProgramCacheKey()];
      if (!lit.has(was)) {
        const own = was.clone();
        own.onBeforeCompile = function (s, r) { first.call(this, s, r); s.uniforms.cabin_ = warm; s.fragmentShader = "uniform vec3 cabin_;\n" + s.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.indirectDiffuse+=cabin_*(.62+.38*(vec4(normal,0.)*viewMatrix).y)*diffuseColor.rgb;"); };
        own.customProgramCacheKey = () => name + " cabin";
        lit.set(was, own);
      }
      o.material = lit.get(was);
    });
  }
  const poses = [], here = V(0, 0, 0);
  let state = 0, retry = 0, chat = 2, lady = null, called = -99;
  const people = () => loadPeople().then((create) => {
    for (const [c, s, x, id] of SEATS) {
      const person = create(id, { height: 1.56 + 0.03 * (id % 4) }), { actor, pose } = person;
      actor.position.set(x, 0.477 - 0.455 * actor.scale.y, c + s * 0.62); actor.rotation.y = s < 0 ? 0 : PI; light(actor); car.add(actor);
      const me = { id, c, s, x, until: 0 }; poses.push(me);
      // They talk, look out at the hills, or doze.
      me.update = (dt, t) => { const talks = t < me.until || (c !== 3 && (t * 0.7 + id * 5) % 17 < 6); pose(dt, false, false, t, 1, talks ? "Sit talk" : "Sit"); };
    }
    return loadPerson("granny");
  }).then((make) => {
    const person = make(405, { house: "Gryffindor", hair: 0, coat: 0x4a2430, skin: 0, eyes: "blue", scale: 0.96 });
    person.actor.name = "Trolley lady"; person.actor.position.set(-0.98, 0, -5.72); light(person.actor); car.add(person.actor); lady = person;
  });
  // Where one can stand: the corridor, and the floor of each compartment.
  const me = { x: 1.02, z: HOME + 0.62, up: 0, moved: false };
  const inside = (x, z) => (x > -1.32 && x < -0.72 && z > -4.02 && z < 6.2) || CELLS.some((c) => x > -0.8 && x < 1.06 && abs(z - c) < (x < -0.25 ? 0.2 : 0.3));
  return {
    name: "Express", sit() { Object.assign(me, { x: 1.02, z: HOME + 0.62, up: 0, moved: false }); },
    // Steps taken with the keys or the thumb. Returns where the eyes are, in the world.
    walk(dt, [ahead, aside], yaw) {
      const l = hypot(ahead, aside);
      if (l > 0.12) {
        if (!me.moved) { me.moved = true; me.z = HOME + 0.24; }
        const v = (1.55 * min(1, l) * dt) / l, dx = (sin(yaw) * ahead + cos(yaw) * aside) * v, dz = (-cos(yaw) * ahead + sin(yaw) * aside) * v;
        if (inside(me.x + dx, me.z)) me.x += dx; else { const c = CELLS.find((c) => abs(c - me.z) < 0.45); if (c !== undefined && abs(dx) > 1e-4) { const pull = Math.sign(c - me.z) * min(abs(c - me.z), dt * 0.9); if (inside(me.x, me.z + pull)) me.z += pull; } }
        if (inside(me.x, me.z + dz)) me.z += dz;
      }
      me.up += ((me.moved ? 1 : 0) - me.up) * (1 - exp(-dt * 5));
      return here.set(me.x, 1.27 + 0.29 * me.up + (l > 0.12 ? 0.012 * sin(clock.value * 9) : 0), me.z);
    },
    base, at: me,
    update(dt, d, near, aboard, say, daylight) {
      car.visible = near;
      if (!near) return;
      if (!room.group) raise();
      off.set(train.position.x, 0, d).add(base);
      room.lo.set(...lo).add(off); room.hi.set(...hi).add(off);
      const t = clock.value, day = daylight();
      if (!state && t >= retry) { state = 1; people().catch((e) => { state = 0; retry = t + 10; console.warn("Train passengers unavailable", e); }); }
      warm.value.setRGB(0.62 + 0.5 * day.r, 0.47 + 0.5 * day.g, 0.31 + 0.5 * day.b);
      const p = aboard ? { x: me.x, y: 1.5, z: me.z } : { x: 0, y: 1.5, z: 9 };
      for (const f of room.updates) f(dt, p, t);
      for (const o of doors) { const open = o.home === HOME || (aboard && abs(me.z - o.home) < 0.75) ? 1 : 0; o.slide += (open - o.slide) * (1 - exp(-dt * 6)); o.position.z = o.home + 0.62 * o.slide; }
      for (const q of poses) q.update(dt, t);
      if (!aboard) { lady?.pose(dt, false, false, t, 1, "Idle"); return; }
      if (t > chat && poses.length) {
        const by = poses.filter((q) => q.c !== 3 && hypot(q.x - me.x, q.c + q.s * 0.62 - me.z) < 4.5); chat = t + 3 + Math.random() * 6;
        if (by.length) { const q = by[Math.floor(Math.random() * by.length)], said = speak(voiceOf(q.id), "chat", here.set(q.x, 1.2, q.c + q.s * 0.62).add(off).clone(), q.c === HOME ? 0.95 : 0.55); if (said) { q.until = t + said.long; chat += said.long; } }
      }
      const close = hypot(me.x + 0.98, me.z + 4.9);
      if (close < 2.6 && t - called > 22) { const said = speak("trolley", t - called > 200 ? "hello" : "talk", here.set(-0.98, 1.45, -5.6).add(off).clone(), 1); called = t; if (said) say("“" + said.text + "”"); }
      lady?.pose(dt, false, false, t, 1, t - called < 4 ? "Talk" : "Idle");
    },
  };
}
