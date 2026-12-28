// The castle from without: "perched atop a high mountain on the other side, its windows
// sparkling in the starry sky, was a vast castle with many turrets and towers". The walls
// stand around the rooms within, so a lit window belongs to the room behind it.
import * as T from "three";
import { Mason } from "./Mason";
import { SCALE, relief } from "./Stone";
import { texture, day, lampPower, clock } from "../kit";
import { rand, range } from "../land";
import { HALL as F, GROUND as G, level, wall, slab, drum, stairs, flat } from "./Frame";
import { STONE, IRON, GOLD, door } from "./Props";
import { EH } from "./EntranceHall";
import { GH } from "./GreatHall";
import { GS } from "./Staircases";
import { GT, turrets } from "./Gryffindor";
import { LB } from "./Library";

const { sin, cos, PI, hypot, abs, max, min, floor, round, sqrt } = Math, V = (x, y, z) => new T.Vector3(x, y, z), B = G - 2.5;
// The scans are of sandstone. This takes them to the grey of Scottish stone, with a little warmth left.
const GREY = { ashlar: [0.86, 1.05, 1.44], rubble: [0.9, 1.03, 1.38], marble: [0.88, 1.03, 1.4] };
const S = 0xf2e8d8, TRIM = 0xfff4e2, SLATE = 0x9aa6b8, LEAD = 0x5d6470;

// Glass by day is dark and catches the sky. After dusk some of it glows.
const glassMaterial = () => new T.ShaderMaterial({
  name: "Castle windows", fog: true,
  uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), day, lampPower, clock },
  vertexShader: `#include <fog_pars_vertex>
varying vec2 q;varying vec3 k,n,at;attribute vec3 color;void main(){q=uv;k=color;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);at=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader: `#include <fog_pars_fragment>
varying vec2 q;varying vec3 k,n,at;uniform float day,lampPower,clock;
void main(){vec2 g=vec2(q.x,q.y*k.g*3.);vec2 d=abs(fract(vec2(g.x+g.y,g.x-g.y)*4.)-.5);float w=fwidth(g.x)*5.;
 float lead=smoothstep(.5,.5-.06-w,max(d.x,d.y));float bar=smoothstep(.035,.05,abs(q.x-.5))*smoothstep(.012,.02,abs(q.y-.36))*smoothstep(.012,.02,abs(q.y-.68));
 vec3 v=normalize(cameraPosition-at),r=reflect(-v,n);float f=.06+.6*pow(1.-max(0.,dot(v,n)),3.);
 vec3 sky=mix(vec3(.015,.022,.045),mix(vec3(.2,.21,.2),vec3(.55,.68,.82),smoothstep(-.1,.5,r.y)),day);
 float pane=.75+.5*fract(sin(dot(floor(vec2(g.x+g.y,g.x-g.y)*4.),vec2(12.9,78.2)))*437.5);
 vec3 c=vec3(.022,.026,.03)*(.3+day)+sky*f*pane;
 vec3 lamp=mix(vec3(.98,.45,.13),vec3(1.,.72,.34),1.-abs(q.x-.5)*1.4)*(.65+.55*q.y)*pane*(.96+.04*sin(clock*5.+k.b*60.));
 c+=lamp*k.r*(.16+1.05*lampPower);
 c=mix(vec3(.05,.045,.04)*(.15+day),c,(.45+.55*lead)*bar);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 #include <fog_fragment>
}`,
});

export function outside() {
  const m = new Mason({ ...SCALE, wall: 4.2, rubble: 4.6 }), group = new T.Group();
  group.name = "Hogwarts";
  const parts = [];
  let made;
  const materials = () => {
    if (made) return made;
    const stone = (name, gain, bump) => { const t = texture("castle/" + name); t.anisotropy = 8; return new T.MeshLambertMaterial({ map: t, normalMap: relief(name), normalScale: new T.Vector2(bump, bump), vertexColors: true, color: new T.Color(...(GREY[name] ?? [1, 1, 1]).map((k) => k * gain)) }); };
    const plain = new T.MeshLambertMaterial({ vertexColors: true });
    return (made = { wall: stone("ashlar", 1.95, 1), rubble: stone("rubble", 1.45, 1), trim: stone("ashlar", 2.35, 0.4), slates: stone("slates", 0.95, 0.9), floor: stone("flags", 1.4, 0.8), marble: stone("marble", 1.1, 0.4), oak: stone("oak", 1.5, 0.7), plain, gilt: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.65, roughness: 0.38 }), glass: glassMaterial() });
  };
  // Finish what has been drawn so far as one piece, so each part of the castle is culled alone.
  const part = (name) => { const g = m.build(materials(), (o, k) => { o.castShadow = k !== "glass"; o.receiveShadow = k !== "glass"; o.geometry.computeBoundingSphere(); }); g.name = name; group.add(g); parts.push(g); };
  const lit = (share = 0.42) => (rand() < share ? range(0.55, 1) : range(0, 0.05));

  // ---- Pieces ----
  const win = (x, y, z, yaw, w, h, on = lit(), hood = true) => m.at(x, y, z, yaw, () => {
    m.pane("glass", new T.Color(on, h / w / 3, rand()), w, h, 0.03);
    m.frame("trim", TRIM, w, h, max(0.12, w * 0.13), 0.2);
    if (hood && w > 1.3) m.at(0, 0, 0, 0, () => m.frame("trim", 0xd8ccba, w + w * 0.3, h + w * 0.18, 0.09, 0.32, true, false));
  });
  const quatre = (x, y, z, yaw, r) => m.at(x, y, z, yaw, () => { // a rose window
    const n = 40, ring = (a, b, c, col, mat) => { for (let i = 0; i < n; i++) { const p = (i / n) * PI * 2, q = ((i + 1) / n) * PI * 2; m.quad(mat, col, V(cos(p) * a, sin(p) * a, c), V(cos(p) * b, sin(p) * b, c), V(cos(q) * b, sin(q) * b, c), V(cos(q) * a, sin(q) * a, c)); } };
    m.poly("glass", new T.Color(0.9, 0.33, 0.4), Array.from({ length: 32 }, (_, i) => V(cos((i / 32) * PI * 2) * r, sin((i / 32) * PI * 2) * r, 0.03)), undefined, Array.from({ length: 32 }, (_, i) => [0.72 + cos((i / 32) * PI * 2) * 0.2, 0.2 + sin((i / 32) * PI * 2) * 0.12]));
    ring(r, r * 1.16, 0.26, TRIM, "trim"); ring(r * 1.16, r * 1.3, 0.12, 0xd8ccba, "trim"); ring(r * 0.24, r * 0.33, 0.16, TRIM, "trim");
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; m.beam("trim", TRIM, [cos(a) * r * 0.3, sin(a) * r * 0.3, 0.1], [cos(a) * r, sin(a) * r, 0.1], 0.13, 0.13); const b = a + PI / 12; m.ball("trim", TRIM, cos(b) * r * 0.9, sin(b) * r * 0.9, 0.1, 0.22, 0.22, 0.16, 6); }
  });
  // Battlements along a line.
  const crown = (ax, az, bx, bz, y, { high = 1.5, step = 1.9, deep = 0.7, corbels = true } = {}) => {
    const L = hypot(bx - ax, bz - az), n = max(1, round(L / step)), yaw = Math.atan2(-(bz - az), bx - ax);
    m.at(ax, y, az, yaw, () => {
      m.box("trim", TRIM, L / 2, 0.45, 0, L, 0.9, deep).box("trim", 0xd8ccba, L / 2, -0.12, 0, L, 0.24, deep + 0.35);
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n) * L;
        m.box("trim", S, u, 0.9 + high / 4, 0, (L / n) * 0.56, high / 2, deep, "d").box("trim", TRIM, u, 0.95 + high / 2, 0, (L / n) * 0.62, 0.12, deep + 0.14);
        if (corbels) for (const e of [0.25, 0.75]) m.box("trim", 0xcfc2ae, ((i + e) / n) * L, -0.5, 0, 0.3, 0.55, deep + 0.3, "u");
      }
    });
  };
  const finial = (x, y, z, s = 1) => m.lathe("gilt", GOLD, x, y, z, [[0.16 * s, -0.3 * s], [0.05 * s, 0], [0.05 * s, 0.6 * s], [0.24 * s, 0.85 * s], [0.05 * s, 1.1 * s], [0.035 * s, 1.6 * s], [0, 2.7 * s]], 7);
  // A slated cone, flared at the eaves, with small dormers on the big ones.
  const cone = (x, y, z, r, h, seg = 20, tone = SLATE) => {
    m.lathe("slates", tone, x, y, z, [[r * 1.16, -0.25], [r * 1.02, h * 0.07], [r * 0.8, h * 0.24], [r * 0.045, h]], seg);
    m.lathe("plain", LEAD, x, y, z, [[0, -0.28], [r * 1.18, -0.28], [r * 1.18, -0.12]], seg);
    for (const k of [0.45, 0.72]) m.lathe("plain", LEAD, x, y + h * k, z, [[r * 0.82 * (1 - (k - 0.24) / 0.76) + 0.05, 0], [r * 0.82 * (1 - (k - 0.24) / 0.76) + 0.09, 0.08], [r * 0.82 * (1 - (k - 0.24) / 0.76) - 0.02, 0.2]], seg);
    if (r > 6) for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.6, q = r * 0.78; dormer(x + sin(a) * q, y + h * 0.17, z + cos(a) * q, a, 1.5); }
    finial(x, y + h, z, max(0.7, r * 0.17));
  };
  const dormer = (x, y, z, yaw, w) => m.at(x, y, z, yaw, () => {
    const h = w * 1.25, d = w * 1.6;
    m.box("wall", S, 0, h / 2, -d / 2 + 0.3, w, h, d, "bd");
    m.poly("wall", S, [V(-w / 2, h, 0.3), V(w / 2, h, 0.3), V(0, h + w * 0.7, 0.3)]);
    for (const s of [-1, 1]) { const q = [V(s * w * 0.62, h - 0.12, 0.5), V(s * w * 0.62, h - 0.12, -d), V(0, h + w * 0.78, -d), V(0, h + w * 0.78, 0.5)]; m.quad("slates", SLATE, ...(s > 0 ? q : q.reverse())); }
    m.pane("glass", new T.Color(lit(0.5), 0.6, rand()), w * 0.5, h * 0.8, 0.33); m.frame("trim", TRIM, w * 0.5, h * 0.8, 0.1, 0.42);
  });
  const rows = (y0, y1, gap) => { const n = max(1, floor((y1 - y0) / gap)); return Array.from({ length: n }, (_, i) => y0 + ((i + 0.5) * (y1 - y0)) / n); };
  // A round tower. `at` lists windows by angle and height; others are scattered in rows.
  const round_ = (x, z, r, y0, y1, { roof = r * 2.2, rowsFrom = y0 + 5, gap = 6.4, wins = 5, w = max(0.9, r * 0.15), h = w * 2.4, crowned = true, fixed = [], tone = SLATE, seg = max(12, round(r * 2.4)), batter = 0.05, mass = true, skipTop = 0 } = {}) => {
    const R = r * (1 + batter);
    m.lathe("rubble", S, x, y0, z, [[R * 1.05, 0], [R * 1.03, 3]], seg).lathe("trim", TRIM, x, y0 + 3, z, [[R * 1.03, 0], [R * 1.06, 0.2], [R, 0.55]], seg);
    m.lathe("wall", S, x, y0 + 3.5, z, [[R, 0], [r, (y1 - y0) * 0.35], [r, y1 - y0 - 3.5]], seg);
    for (let y = y0 + 3 + gap * 1.5; y < y1 - 3; y += gap * 2) m.lathe("trim", TRIM, x, y, z, [[r, -0.2], [r + 0.2, 0], [r + 0.2, 0.22], [r, 0.4]], seg);
    for (const f of fixed) win(x + sin(f.a) * (r + 0.02), f.y, z + cos(f.a) * (r + 0.02), f.a, f.w, f.h, f.on ?? 0.9);
    rows(rowsFrom, y1 - 2 - skipTop, gap).forEach((y, j) => { for (let i = 0; i < wins; i++) { const a = ((i + (j % 2) * 0.5) / wins) * PI * 2 + 0.3; if (rand() < 0.86) win(x + sin(a) * (r + 0.02), y - h / 2, z + cos(a) * (r + 0.02), a, w, h); } });
    let up = y1;
    if (crowned) {
      // The top storey leans out on corbels.
      const o = r * 1.12, n = round(r * 5);
      m.lathe("trim", TRIM, x, y1 - 1.5, z, [[r, 0], [r * 1.03, 0.3], [o, 1.3], [o, 1.7]], seg);
      for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; m.at(x + sin(a) * r * 1.06, y1 - 0.75, z + cos(a) * r * 1.06, a, () => m.box("trim", 0xcfc2ae, 0, 0, 0, (r * 2.4) / n, 0.9, r * 0.13)); }
      m.lathe("wall", S, x, y1 + 0.2, z, [[o, 0], [o, roof ? 3.4 : 1.1]], seg);
      if (roof) { const k = round(r * 1.5); for (let i = 0; i < k; i++) { const a = (i / k) * PI * 2; win(x + sin(a) * (o + 0.02), y1 + 0.7, z + cos(a) * (o + 0.02), a, 0.75, 1.9, lit(0.5), false); } up = y1 + 3.6; m.lathe("trim", TRIM, x, up - 0.25, z, [[o, 0], [o * 1.04, 0.2], [o * 1.04, 0.4]], seg); }
      else { m.lathe("floor", STONE, x, y1 + 0.35, z, [[o, 0], [0, 0.02]], seg); const k = round(r * 2); for (let i = 0; i < k; i++) { const a = (i / k) * PI * 2; m.at(x + sin(a) * (o - 0.3), y1 + 1.3, z + cos(a) * (o - 0.3), a, () => m.box("trim", S, 0, 0.6, 0, (o * 3.4) / k, 1.2, 0.6).box("trim", TRIM, 0, 1.24, 0, (o * 3.7) / k, 0.12, 0.74)); } up = y1 + 1.4; }
      if (roof) cone(x, up, z, o, roof, seg, tone);
    } else if (roof) cone(x, y1, z, r * 1.04, roof, seg, tone);
    if (mass) { drum(x, z, r * 1.05, y0 - 1, up); if (roof) { drum(x, z, r * 0.75, up, up + roof * 0.35); drum(x, z, r * 0.35, up + roof * 0.35, up + roof * 0.75); } }
  };
  // A turret hung on a wall.
  const bartizan = (x, z, r, y0, y1, roof, wins = 4, solid = true) => {
    m.lathe("trim", TRIM, x, y0 - r * 1.7, z, [[0.05, 0], [r * 0.4, r * 0.5], [r * 0.55, r * 0.6], [r * 0.8, r * 1.2], [r * 0.95, r * 1.35], [r, r * 1.7]], 12);
    m.lathe("wall", S, x, y0, z, [[r, 0], [r, y1 - y0]], 12).lathe("trim", TRIM, x, y1 - 0.5, z, [[r, 0], [r * 1.12, 0.3], [r * 1.12, 0.6]], 12);
    for (let i = 0; i < wins; i++) { const a = (i / wins) * PI * 2 + PI / 4; for (const y of rows(y0, y1 - 0.6, 4.4)) win(x + sin(a) * (r + 0.01), y - r * 0.45, z + cos(a) * (r + 0.01), a, r * 0.42, r * 1.05, lit(0.6), false); }
    cone(x, y1, z, r * 1.1, roof, 12);
    if (solid) drum(x, z, r, y0, y1);
  };
  const pinnacle = (x, y, z, w, h) => { m.box("trim", TRIM, x, y + h * 0.2, z, w, h * 0.4, w).lathe("trim", TRIM, x, y + h * 0.4, z, [[w * 0.8, 0], [w * 0.62, h * 0.05], [0.03, h * 0.6]], 4); for (let i = 0; i < 4; i++) m.ball("trim", TRIM, x, y + h * (0.55 + i * 0.12), z, w * (0.75 - i * 0.16), 0.12, w * (0.75 - i * 0.16), 4); };
  // A pitched roof over a rectangle, gables at the ends of the long axis.
  const roof = (x0, x1, z0, z1, y, h, axis, { gables = true, over = 0.55, dormers = 0, tone = SLATE } = {}) => {
    const X = axis === "x", c = X ? (z0 + z1) / 2 : (x0 + x1) / 2, a = X ? x0 : z0, b = X ? x1 : z1, half = (X ? z1 - z0 : x1 - x0) / 2, P = (u, k, s) => (X ? V(u, y + k * h, c + s * (1 - k) * (half + over) ) : V(c + s * (1 - k) * (half + over), y + k * h, u));
    const lift = (over / (half + over)) * h;
    m.at(0, -lift, 0, 0, () => {
      for (const s of [-1, 1]) { const q = [P(a - 0.3, 0, s), P(b + 0.3, 0, s), P(b + 0.3, 1, s), P(a - 0.3, 1, s)]; m.quad("slates", tone, ...(X === (s > 0) ? q : q.reverse())); m.quad("plain", LEAD, ...(X === (s > 0) ? [P(b + 0.3, 0, s), P(a - 0.3, 0, s), P(a - 0.3, 0, s).add(V(0, -0.22, 0)), P(b + 0.3, 0, s).add(V(0, -0.22, 0))].reverse() : [P(b + 0.3, 0, s), P(a - 0.3, 0, s), P(a - 0.3, 0, s).add(V(0, -0.22, 0)), P(b + 0.3, 0, s).add(V(0, -0.22, 0))])); }
      const r0 = P(a - 0.3, 1, 0), r1 = P(b + 0.3, 1, 0); m.beam("plain", LEAD, [r0.x, r0.y, r0.z], [r1.x, r1.y, r1.z], 0.34, 0.3);
    });
    if (gables) for (const e of [0, 1]) {
      const u = e ? b : a, line = X ? [V(u, y, c - half), V(u, y, c + half), V(u, y + h, c)] : [V(c - half, y, u), V(c + half, y, u), V(c, y + h, u)];
      m.poly("wall", S, (X ? e === 0 : e === 1) ? line : line.reverse());
      const top = X ? [u, y + h + 0.3, c] : [c, y + h + 0.3, u];
      for (const s of [-1, 1]) m.beam("trim", TRIM, X ? [u, y - 0.1, c + s * (half + 0.2)] : [c + s * (half + 0.2), y - 0.1, u], top, 0.6, 0.5);
      finial(...top, 0.8);
    }
    for (let i = 0; i < dormers; i++) for (const s of [-1, 1]) { const u = a + ((i + 0.5) / dormers) * (b - a), k = 0.22, o = s * (1 - k) * half * 1.02; if (X) dormer(u, y + h * k - 0.3, c + o, s > 0 ? 0 : PI, 1.7); else dormer(c + o, y + h * k - 0.3, u, s > 0 ? PI / 2 : -PI / 2, 1.7); }
    if (X) { wall((a + b) / 2, c, b - a, half * 1.4, y, y + h * 0.4); wall((a + b) / 2, c, b - a, half * 0.7, y + h * 0.4, y + h * 0.75); }
    else { wall(c, (a + b) / 2, half * 1.4, b - a, y, y + h * 0.4); wall(c, (a + b) / 2, half * 0.7, b - a, y + h * 0.4, y + h * 0.75); }
  };
  // One outer wall with plinth, string courses, buttresses and rows of windows.
  // Seen from outside, it runs left to right from a to b.
  const face = ([ax, az], [bx, bz], y0, y1, { bay = 5.4, floors = 6.2, from = y0 + 4.4, w = 1.5, h = 3.2, buttress = 0.9, holes = [], blind = false, share = 0.42, every = 2, courses = true } = {}) => {
    const L = hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax), n = max(1, round(L / bay)), P = (u) => [ax + ((bx - ax) * u) / L, az + ((bz - az) * u) / L];
    m.wall("wall", S, [bx, bz], [ax, az], y0 + 3, y1, holes.map((o) => ({ deep: 1.6, ...o, at: L - o.at })));
    m.at(ax, 0, az, yaw, () => {
      const clear = (u) => holes.some((o) => o.y < y0 + 5 && abs(u - o.at) < o.w / 2 + 1.2);
      const runs = holes.filter((o) => o.y < y0 + 5).length ? [[0, holes[0].at - holes[0].w / 2], [holes[0].at + holes[0].w / 2, L]] : [[0, L]];
      for (const [p, q] of runs) m.box("rubble", S, (p + q) / 2, y0 + 1.5, 0, q - p, 3, 0.7, "b").box("trim", TRIM, (p + q) / 2, y0 + 3.08, 0.05, q - p, 0.3, 0.62, "b");
      if (courses) for (let y = from + floors - 1.4; y < y1 - 2; y += floors) m.box("trim", TRIM, L / 2, y, 0.06, L, 0.26, 0.36, "b");
      if (buttress) for (let i = 0; i <= n; i += every) { const u = (i / n) * L; if (clear(u)) continue; const t = y1 - 2.2; m.box("wall", S, u, (y0 + t * 0.55 + y0 * 0.45) / 2, buttress * 0.6, 1.15, (t - y0) * 0.55, buttress * 1.2, "b").box("wall", S, u, (y0 + t) / 2, buttress * 0.3, 1, t - y0, buttress * 0.6, "b"); for (const [y, d] of [[y0 + (t - y0) * 0.55, buttress * 1.2], [t, buttress * 0.6]]) m.quad("trim", TRIM, V(u - 0.62, y - 0.1, d + 0.1), V(u + 0.62, y - 0.1, d + 0.1), V(u + 0.55, y + 0.9, 0), V(u - 0.55, y + 0.9, 0)); }
    });
    if (!blind) rows(from - 1, y1 - 1.6, floors).forEach((y) => { for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * L; if (holes.some((o) => abs(u - o.at) < (o.w + w) / 2 + 0.4 && y + h / 2 > o.y - 0.4 && y - h / 2 < o.y + o.h + 0.4)) continue; const [x, z] = P(u); win(x + sin(yaw) * 0.02, y - h / 2, z + cos(yaw) * 0.02, yaw, w, h, lit(share)); } });
  };
  // A whole range of building: four faces and a roof. `faces` says which to draw and how.
  const range_ = (x0, x1, z0, z1, y1, h, axis, { faces = {}, dormers = 0, solid = true, y0 = B, gables = true, ...rest } = {}) => {
    const lines = { s: [[x0, z1], [x1, z1]], n: [[x1, z0], [x0, z0]], e: [[x1, z1], [x1, z0]], w: [[x0, z0], [x0, z1]] };
    for (const [k, [a, b]] of Object.entries(lines)) if (faces[k] !== false) {
      face(a, b, y0, y1, { ...rest, ...faces[k] });
      if (h && ((axis === "x") === "ns".includes(k))) crown(...a, ...b, y1, { high: 1, step: 2.1, deep: 0.5 }); else if (!h) crown(...a, ...b, y1);
    }
    if (h) roof(x0 + (axis === "x" ? 0 : 0.5), x1 - (axis === "x" ? 0 : 0.5), z0 + (axis === "x" ? 0.5 : 0), z1 - (axis === "x" ? 0.5 : 0), y1 + 0.2, h, axis, { dormers, gables, over: 0.1 });
    if (solid) wall((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 0.6, z1 - z0 + 0.6, y0, y1 + 0.8);
  };

  // ---- The Entrance Hall and front doors ----
  {
    const x0 = EH.x0 - 1.6, x1 = EH.x1 + 1.6, z1 = EH.z1 + 1.6, top = F + 15.6;
    face([x0, z1], [x1, z1], B, top, { blind: true, buttress: 0, courses: false, holes: [{ at: -300 - x0, y: F, w: 5, h: 7.2, deep: 1.6 }, ...[-307.5, -292.5].map((x) => ({ at: x - x0, y: F + 6.2, w: 2.6, h: 6.6, deep: 0.35 }))] });
    for (const x of [-307.5, -292.5]) win(x, F + 6.2, z1 - 0.32, 0, 2.6, 6.6, 0.9);
    // The portal: arch within arch, with columns, under a gable.
    for (let i = 0; i < 4; i++) m.at(-300, F, z1 + 0.2 + i * 0.32, 0, () => m.frame("trim", i % 2 ? 0xd8ccba : TRIM, 5 + i * 0.7, 7.2 + i * 0.52, 0.36, 0.3, true, false));
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.lathe("trim", TRIM, -300 + s * (3.05 + i * 0.36), F, z1 + 0.62 + i * 0.32, [[0.24, 0], [0.24, 0.3], [0.13, 0.45], [0.13, 3.7], [0.26, 4.1]], 8);
    for (const s of [-1, 1]) m.box("wall", S, -300 + s * 5, F + 4, z1 + 0.75, 1.5, 9.5, 1.7, "b") && pinnacle(-300 + s * 5, F + 8.7, z1 + 0.75, 1.1, 4.4);
    for (const s of [-1, 1]) m.beam("trim", TRIM, [-300 + s * 4.6, F + 8.4, z1 + 0.8], [-300, F + 12.2, z1 + 0.8], 1.1, 0.5);
    finial(-300, F + 12.7, z1 + 0.8, 1); quatre(-300, F + 13.4 - 0.1, z1 + 0.02, 0, 1.25);
    m.at(-300, F, z1 - 0.62, 0, () => door(m, 5, 7.2, { ajar: -1.5, frame: false }));
    // Stone steps up to them.
    const N = 6; for (let i = 0; i < N; i++) { const w = 4.4 + (N - i) * 0.32, h = ((i + 1) / N) * (F - G); m.slab("marble", 0xe9dfd0, -300 - w, -300 + w, G - 1, G + h, z1 - 0.1, z1 + 3.1 - i * 0.46, "db"); }
    stairs(-305.6, -294.4, z1 + 0.3, z1 + 3.1, "z", F, G); flat(-304.4, -295.6, z1 - 0.3, z1 + 0.35, F);
    for (const s of [-1, 1]) { m.box("trim", S, -300 + s * 6.5, G + 0.9, z1 + 1.7, 1.1, 2, 3).box("trim", TRIM, -300 + s * 6.5, G + 1.95, z1 + 1.7, 1.3, 0.16, 3.2); wall(-300 + s * 6.5, z1 + 1.7, 1.1, 3, G - 1, G + 2); boar(m, -300 + s * 6.5, G + 2, z1 + 2, 0); }
    face([x0, EH.z0 - 1], [x0, z1], B, top, { from: F + 5.4 + 4.4, floors: 9, bay: 7, w: 2.2, h: 6, share: 0.8 });
    crown(x0, z1, x1, z1, top); crown(x0, EH.z0, x0, z1, top); crown(x1, z1, x1, GH.z1 + 1.5, top); face([x1, z1], [x1, GH.z1 + 1.4], B, top, { blind: true, buttress: 0 });
    roof(x0 + 1.2, x1 - 1.2, EH.z0, z1 - 1.4, top + 0.3, 13, "z", { dormers: 3, over: 0.1 });
    for (const x of [x0, x1]) { round_(x, z1 - 0.4, 2.5, B, top + 6, { roof: 9, wins: 3, w: 0.7, h: 1.9, gap: 6, batter: 0.03 }); }
    slab(x0, x1, EH.z0, z1, F + 14.8, top + 1);
    part("Front");
  }
  // ---- The Great Hall ----
  {
    const x0 = GH.x0 - 0.2, x1 = GH.x1 + 1.5, z0 = GH.z0 - 1.5, z1 = GH.z1 + 1.5, top = F + GH.wall, BAY = 7.6, start = GH.x0 + (GH.x1 - GH.x0 - BAY * 8) / 2, xs = Array.from({ length: 8 }, (_, i) => start + (i + 0.5) * BAY);
    face([x0, z1], [x1, z1], B, top, { blind: true, buttress: 0, courses: false }); face([x1, z0], [x0, z0], B, top, { blind: true, buttress: 0, courses: false }); face([x1, z1], [x1, z0], B, top, { blind: true, buttress: 0, courses: false });
    for (const x of xs) for (const s of [-1, 1]) win(x, F + 4.4, s > 0 ? z1 : z0, s > 0 ? 0 : PI, 3.3, 11, 1);
    for (const [d, w, h] of [[-7.2, 3.6, 10.5], [0, 4.6, 13.2], [7.2, 3.6, 10.5]]) win(x1, F + 4.4, (z0 + z1) / 2 + d, PI / 2, w, h, 1);
    // Buttresses that fly up to the eaves, each with its pinnacle.
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) {
      const x = min(x1 - 0.7, max(x0 + 0.9, start + i * BAY)), z = s > 0 ? z1 : z0;
      if (i === 0 && s > 0) continue;
      m.box("wall", S, x, (B + F + 7) / 2, z + s * 1.5, 1.5, F + 7 - B, 3).box("wall", S, x, F + 9.5, z + s * 1, 1.3, 6, 2).box("trim", TRIM, x, B + 3.1, z + s * 1.5, 1.75, 0.35, 3.3);
      for (const [y, a, b] of [[F + 6.9, 3.1, 1.9], [F + 12.4, 2.1, 0.2]]) { const q = [V(x - 0.8, y, z + s * a), V(x + 0.8, y, z + s * a), V(x + 0.8, y + 1.6, z + s * b), V(x - 0.8, y + 1.6, z + s * b)]; m.quad("trim", TRIM, ...(s > 0 ? q : q.reverse())); }
      pinnacle(x, top + 0.4, z + s * 0.5, 0.95, 5.4);
      wall(x, z + s * 1.5, 1.6, 3.2, B, F + 8);
    }
    crown(x0, z1, x1, z1, top, { high: 1, step: 1.9, deep: 0.5 }); crown(x1, z0, x0, z0, top, { high: 1, step: 1.9, deep: 0.5 });
    roof(x0, x1, z0 + 0.6, z1 - 0.6, top + 0.35, GH.ridge - GH.wall + 1, "x", { over: 0.1 });
    quatre(x1 + 0.02, F + GH.wall + 4.4, (z0 + z1) / 2, PI / 2, 1.8);
    // The lantern on the ridge.
    const lx = -253, ly = F + GH.ridge + 0.4;
    m.lathe("trim", TRIM, lx, ly - 2.4, (z0 + z1) / 2, [[2.6, 0], [2.4, 2.6], [2, 2.8], [2, 6.6], [2.4, 7]], 8, { flat: true });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * PI / 4; win(lx + sin(a) * 1.87, ly + 0.9, (z0 + z1) / 2 + cos(a) * 1.87, a, 0.95, 2.8, 0.95, false); }
    cone(lx, ly + 4.6, (z0 + z1) / 2, 2.5, 10, 8); drum(lx, (z0 + z1) / 2, 2.2, ly, ly + 10);
    for (const z of [z0, z1]) round_(x1, z, 2.3, B, top + 5, { roof: 8.5, wins: 3, w: 0.65, h: 1.8, gap: 6, batter: 0.03 });
    part("Great Hall");
  }
  // ---- The tower of the staircases ----
  {
    const a = GS.half + 1.6, { x, z } = GS, x0 = x - a, x1 = x + a, z0 = z - a, z1 = z + a, top = level(7) + GS.top + 1.4;
    const high = (y) => ({ from: y, floors: 6, bay: 7, w: 1.7, h: 4, buttress: 1.1, every: 4 });
    face([x1, z0], [x0, z0], B, top, { blind: true, buttress: 1.2, bay: 7, every: 4 }); face([x0, z0], [x0, z1], B, top, { blind: true, buttress: 1.2, bay: 7, every: 4 });
    // Its south side starts above the Entrance Hall, whose stair comes in below.
    face([x0, z1], [x1, z1], F + 15.2, top, { ...high(top - 14), buttress: 0 }); face([x1, z1], [x1, z0], B, top, { ...high(top - 9), buttress: 0 });
    for (let n = 2; n <= 7; n++) for (const s of [-1, 1]) { win(x + s * 10.7, level(n) + 0.9, z0, PI, 1.7, 4, 0.9); if (n > 4) win(x0, level(n) + 0.9, z + s * 10.7, -PI / 2, 1.7, 4, 0.9); }
    for (let n = 2; n <= 7; n += 1) quatre(x, level(n) + 3, z0 - 0.02, PI, 1.5);
    crown(x0, z1, x1, z1, top); crown(x1, z1, x1, z0, top); crown(x1, z0, x0, z0, top); crown(x0, z0, x0, z1, top);
    // A steep pavilion roof with its own crown of small turrets.
    m.lathe("slates", SLATE, x, top + 0.4, z, [[a * 1.34, 0], [a * 1.08, 5], [a * 0.3, 24], [a * 0.24, 25]], 4, { from: PI / 4, to: PI / 4 + PI * 2, flat: true });
    m.lathe("trim", TRIM, x, top + 25, z, [[a * 0.3, 0], [a * 0.3, 0.6], [a * 0.22, 0.9], [a * 0.22, 6], [a * 0.28, 6.5]], 8, { flat: true });
    for (let i = 0; i < 8; i++) { const q = (i + 0.5) * PI / 4; win(x + sin(q) * a * 0.206, top + 26.6, z + cos(q) * a * 0.206, q, 1.2, 3.6, 0.95, false); }
    cone(x, top + 31.4, z, a * 0.29, 15, 8);
    for (const [dx, dz, yaw] of [[0, 1, 0], [1, 0, PI / 2], [0, -1, PI], [-1, 0, -PI / 2]]) dormer(x + dx * a * 0.86, top + 5.2, z + dz * a * 0.86, yaw, 3);
    for (const i of [-1, 1]) for (const j of [-1, 1]) bartizan(x + i * a, z + j * a, 2.7, top - 10, top + 6, 10, 4);
    wall(x, z, a * 1.9, a * 1.9, top - 0.5, top + 6); wall(x, z, a * 1.2, a * 1.2, top + 6, top + 16); drum(x, z, a * 0.35, top + 16, top + 36);
    part("Staircase tower");
  }
  // ---- Gryffindor Tower and its bridge ----
  {
    const D = level(7) + 9, F7 = level(7), r = GT.r + GT.wall, top = D + 4.2;
    const panes = [0, -PI / 2].map((a) => ({ a, y: F7 + 1, w: 1.9, h: 4, on: 1 })), dorm = [0.12, 1.32, 2.52, -2.52, -1.62].map((a) => (Math.round(a / (PI / 12)) + 2) * (PI / 12)).map((a) => ({ a, y: D + 1.1, w: 1.15, h: 2.6, on: 0.9 }));
    round_(GT.x, GT.z, r, B, top, { roof: 27, wins: 6, gap: 6.6, w: 1.3, h: 3.2, fixed: [...panes, ...dorm], skipTop: 17, tone: 0xa8a4b0, mass: false });
    drum(GT.x, GT.z, r * 1.04, B, F7 - 1.2); drum(GT.x, GT.z, r * 0.95, top + 4, top + 12, true); drum(GT.x, GT.z, r * 0.5, top + 12, top + 22, true);
    for (const t of turrets) { bartizan(...t.at, t.r + 0.25, F7 - 1, D + 5.4, 11, 0, false); for (const y of [F7 + 3.4, F7 + 6.6, F7 + 9.6]) for (const e of [-0.9, 0, 0.9]) if (rand() < 0.7) win(t.at[0] + sin(t.a + e) * (t.r + 0.27), y, t.at[1] + cos(t.a + e) * (t.r + 0.27), t.a + e, 0.6, 1.5, lit(0.8), false); }
    // The seventh-floor corridor crosses on two tall arches.
    const x0 = GT.x + r - 0.6, x1 = -314, z0 = GT.z - 2.9, z1 = GT.z + 2.9, y1 = F7 + 6.2;
    for (const s of [-1, 1]) {
      const z = s > 0 ? z1 : z0, span = (x1 - x0) / 2;
      const outline = () => { const line = [[0, y1], [x1 - x0, y1]]; for (let i = 1; i >= 0; i--) for (let j = 0; j <= 12; j++) { const q = 1 - j / 12, e = 1 - abs(q * 2 - 1); line.push([i * span + 0.9 + q * (span - 1.8), F7 - 9 + 7.6 * sqrt(max(0, 1 - (1 - e) ** 2 * 0.95))]); } return line; };
      const line = outline().map(([u, y]) => [s > 0 ? x1 - x0 - u : u, y]);
      m.wall("wall", S, s > 0 ? [x1, z] : [x0, z], s > 0 ? [x0, z] : [x1, z], y1, y1, [], line);
      [-319.2, -324.4, -329.6, -334.8].forEach((x, i) => { if ((i % 2 ? 1 : -1) === s) win(x, F7 + 1, z, s > 0 ? 0 : PI, 1.3, 3, 0.9); });
      m.box("trim", TRIM, (x0 + x1) / 2, F7 - 0.4, z + s * 0.06, x1 - x0, 0.35, 0.3);
      crown(...(s > 0 ? [x0, z, x1, z] : [x1, z, x0, z]), y1, { high: 0.9, step: 1.7, deep: 0.4, corbels: false });
    }
    const span = (x1 - x0) / 2; for (let i = 0; i < 2; i++) for (let j = 0; j < 12; j++) { const g = (q) => { const e = 1 - abs(q * 2 - 1); return [x0 + i * span + 0.9 + q * (span - 1.8), F7 - 9 + 7.6 * sqrt(max(0, 1 - (1 - e) ** 2 * 0.95))]; }, [xa, ya] = g(j / 12), [xb, yb] = g((j + 1) / 12); m.quad("trim", S, V(xa, ya, z0), V(xb, yb, z0), V(xb, yb, z1), V(xa, ya, z1)); }
    m.box("wall", S, x0 + span, (B + F7 - 7.4) / 2, GT.z, 1.9, F7 - 9 - B + 1.6, 5.6).box("trim", TRIM, x0 + span, F7 - 9.4, GT.z, 2.5, 0.5, 6.2); wall(x0 + span, GT.z, 1.9, 5.6, B, F7 - 8);
    roof(x0, x1, z0 + 0.3, z1 - 0.3, y1 + 0.2, 4.6, "x", { gables: false });
    slab(x0, x1, z0, z1, F7 - 1.5, F7 - 0.4);
    part("Gryffindor Tower");
  }
  // ---- The library wing, with the Headmaster's tower behind ----
  {
    const x0 = -286, x1 = LB.x1 + 1.5, z0 = LB.z0 - 1.5, z1 = LB.z1 + 1.4, F4 = level(4), top = F4 + LB.h + 0.8;
    const above = { floors: 6, bay: 6.4, w: 1.6, h: 3.4 };
    for (const [a, b, o] of [[[x1, z0], [x0, z0], { high: 1 }], [[x0, z1], [x1, z1], {}], [[x1, z1], [x1, z0], {}]]) {
      face(a, b, B, F4 - 0.4, { ...above, buttress: 0 }); face(a, b, F4 - 3.4, top, { blind: true, buttress: 0, courses: false });
      for (let i = 0; i <= 6; i++) { const X = a[0] + ((b[0] - a[0]) * i) / 6, Z = a[1] + ((b[1] - a[1]) * i) / 6, yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); if (o.high || i % 6 === 0) m.at(X, 0, Z, yaw, () => { m.box("wall", S, 0, (B + F4) / 2, 0.8, 1.3, F4 - B, 1.6, "b").box("wall", S, 0, F4 + 3, 0.45, 1.1, 7, 0.9, "b"); }) && pinnacle(X + sin(yaw) * 0.6, F4 + 6.4, Z + cos(yaw) * 0.6, 0.9, 4.2); }
      crown(...a, ...b, top, { high: 1, step: 2, deep: 0.5 });
    }
    for (const x of [-278, -269.5, -261, -252.5, -242]) win(x, F4 + 1.8, z0, PI, 2.4, 6.4, 1);
    for (const z of [-206, -197.7, -189.5]) win(x1, F4 + 1.8, z, PI / 2, 2.2, 5.8, 0.9);
    for (let i = 0; i < 5; i++) win(-279 + i * 9.6, F4 + 2.6, z1, 0, 1.8, 4.6, 0.8);
    roof(x0, x1, z0 + 0.6, z1 - 0.6, top + 0.3, 13, "x", { dormers: 5, over: 0.1 });
    wall((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, B, F4 - 1.6);
    // Behind the stone gargoyle, the Headmaster's study.
    round_(-262, z0 - 4.6, 6, B, 131, { roof: 17, wins: 5, w: 1, h: 2.6 });
    bartizan(-262 + 5.6, z0 - 7.2, 2.1, 118, 128, 8); bartizan(-262 - 5.2, z0 - 7.6, 1.8, 112, 121, 7);
    round_(x1, z0, 2.6, B, top + 5, { roof: 9, wins: 3, w: 0.7, h: 1.9 }); round_(x1, z1, 2.6, B, top + 5, { roof: 9, wins: 3, w: 0.7, h: 1.9 });
    part("Library wing");
  }
  // ---- East: the hospital wing and the Astronomy Tower ----
  {
    range_(-219, -205, -214, -154, 99, 10, "z", { dormers: 5, w: 1.4, h: 3 });
    round_(-212, -221, 8.6, B, 160, { roof: 0, wins: 6, gap: 7.2, w: 1.3, h: 3.2 });
    // The tallest tower ends in an open platform with a domed turret on it.
    m.lathe("wall", S, -212, 161.4, -221, [[4.2, 0], [4.2, 6]], 16).lathe("trim", TRIM, -212, 167.2, -221, [[4.2, 0], [4.7, 0.4], [4.7, 0.8]], 16);
    for (let i = 0; i < 6; i++) { const a = (i * PI) / 3; win(-212 + sin(a) * 4.22, 162.6, -221 + cos(a) * 4.22, a, 1.2, 3.2, lit(0.6)); }
    cone(-212, 168, -221, 4.7, 14, 16); drum(-212, -221, 4.4, 160, 172);
    bartizan(-212 - 8.6, -221 + 1.5, 2.6, 128, 141, 9); bartizan(-212 + 7, -221 + 5.6, 2.2, 112, 123, 8);
    round_(-212, -152.4, 4.6, B, 104, { roof: 12, wins: 4, w: 0.95, h: 2.4 });
    part("East wing");
  }
  // ---- West: long ranges round the Transfiguration Courtyard, and the Clock Tower ----
  {
    range_(-386, EH.x0 - 1.6, -186, -168.5, 95.5, 11, "x", { faces: { e: false }, dormers: 8, w: 1.5, h: 3.1 });
    range_(-401, -386, -243, -168.5, 92, 10.5, "z", { dormers: 7, w: 1.4, h: 3 });
    range_(-386, -314, -244, -231, 89, 9.5, "x", { dormers: 6, w: 1.4, h: 3, faces: { w: false } });
    part("West wing");
    round_(-393, -238, 9.8, B, 145, { roof: 28, wins: 6, gap: 7, w: 1.4, h: 3.4, tone: 0x8f9fc0 }); // Ravenclaw's
    bartizan(-393 - 8.6, -238 + 4, 2.7, 124, 139, 10); bartizan(-393 + 6, -238 + 8, 2.4, 108, 120, 9);
    round_(-338, -238, 7.4, B, 121, { roof: 21, wins: 5, w: 1.1, h: 2.8 }); // the North Tower, where Divination is taught
    round_(-402, -163.5, 6, B, 112, { roof: 15, wins: 5, w: 1, h: 2.6 }); // the West Tower and its owls
    for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; m.at(-402 + sin(a) * 6.05, 105, -163.5 + cos(a) * 6.05, a, () => m.pane("plain", 0x0b0a0c, 1.3, 2.6, 0.03).frame("trim", TRIM, 1.3, 2.6, 0.2, 0.3)); }
    round_(-315, -238, 3.4, B, 98, { roof: 10, wins: 3, w: 0.8, h: 2 });
    part("West towers");
  }
  const hands = [];
  {
    const x = -336, z = -162.4, a = 5.6, top = 121;
    for (const [p, q] of [[[x - a, z + a], [x + a, z + a]], [[x + a, z + a], [x + a, z - a]], [[x + a, z - a], [x - a, z - a]], [[x - a, z - a], [x - a, z + a]]]) { face(p, q, B, top, { bay: 11, floors: 7.5, from: B + 7, w: 1.8, h: 4, buttress: 1.2, every: 1 }); crown(...p, ...q, top); }
    // Four faces, each four metres across.
    for (const yaw of [0, PI / 2, -PI / 2, PI]) m.at(x + sin(yaw) * (a + 0.05), 112.6, z + cos(yaw) * (a + 0.05), yaw, () => {
      const disc = (r, c, d, mat = "plain") => m.poly(mat, c, Array.from({ length: 40 }, (_, i) => V(cos((i / 40) * PI * 2) * r, sin((i / 40) * PI * 2) * r, d)));
      m.box("trim", TRIM, 0, 0, 0.1, 7.4, 7.4, 0.5); disc(3.35, 0x4a3a22, 0.37); disc(3.15, 0xe6d9b8, 0.39); disc(2.2, 0xd8c79c, 0.4);
      for (let i = 0; i < 12; i++) { const q = (i / 12) * PI * 2; m.at(0, 0, 0.42, 0, () => m.at(sin(q) * 2.68, cos(q) * 2.68, 0, 0, () => m.box("plain", 0x1a130c, 0, 0, 0, i % 3 ? 0.13 : 0.24, 0.72, 0.03), 1, 0, -q)); }
      for (const [r, c] of [[3.35, GOLD], [2.25, GOLD]]) for (let i = 0; i < 40; i++) { const p = (i / 40) * PI * 2, q = ((i + 1) / 40) * PI * 2; m.beam("gilt", c, [cos(p) * r, sin(p) * r, 0.42], [cos(q) * r, sin(q) * r, 0.42], 0.13); }
    });
    m.lathe("slates", SLATE, x, top + 0.4, z, [[a * 1.42, 0], [a * 1.12, 2.6], [a * 0.05, 20]], 4, { from: PI / 4, to: PI / 4 + PI * 2, flat: true }); finial(x, top + 20.4, z, 1.4);
    for (const i of [-1, 1]) for (const j of [-1, 1]) pinnacle(x + i * a, top + 0.8, z + j * a, 1.3, 7);
    wall(x, z, a * 2 + 0.6, a * 2 + 0.6, B, top + 1); wall(x, z, a, a, top + 1, top + 10);
    part("Clock Tower");
    for (const yaw of [0, PI / 2, -PI / 2, PI]) for (const [long, w] of [[1.7, 0.3], [2.75, 0.2]]) {
      const h = new T.Mesh(new T.BoxGeometry(w, long, 0.06).translate(0, long / 2 - 0.35, 0), new T.MeshLambertMaterial({ color: 0x120d08 })), g = new T.Group();
      g.position.set(x + sin(yaw) * (a + 0.55), 112.6, z + cos(yaw) * (a + 0.55)); g.rotation.y = yaw; g.add(h); group.add(g); hands.push([h, long > 2]);
    }
  }
  // ---- The court, the curtain wall and the gatehouse ----
  {
    const z = -114.4, y = 80;
    for (const [a, b] of [[-404, -306.5], [-293.5, -241]]) {
      face([a, z], [b, z], 62, y, { blind: true, buttress: 1.1, bay: 8, every: 2, courses: false }); m.wall("wall", S, [a, z - 2.2], [b, z - 2.2], G - 1, y); m.slab("floor", STONE, a, b, y - 0.3, y + 0.02, z - 2.2, z, "d");
      crown(a, z - 0.3, b, z - 0.3, y); wall((a + b) / 2, z - 1.1, b - a, 2.2, 60, y + 1.6);
    }
    for (const x of [-404, -355, -306.5, -293.5]) round_(x, z - 1, x === -404 || x === -355 ? 3.6 : 3, 60, x === -404 ? 88 : 85, { roof: x === -355 ? 0 : 9, wins: 3, w: 0.7, h: 1.8, rowsFrom: 74 });
    // The bridge ends between two drum towers.
    for (const s of [-1, 1]) round_(-238.6, -125 + s * 7.9, 4.2, 58, 91, { roof: 12, wins: 4, w: 0.9, h: 2.4, rowsFrom: 74 });
    m.at(-238.6, G, -125, PI / 2, () => {
      for (const f of [-1, 1]) m.at(0, 0, f * 1.5, f > 0 ? 0 : PI, () => { m.wall("wall", S, [4.4, 0], [-4.4, 0], 0, 11, [{ at: 4.4, y: 0, w: 5.6, h: 7, deep: 1.5 }]); m.frame("trim", TRIM, 5.6, 7, 0.45, 0.25, true, false); });
      m.box("floor", STONE, 0, 11, 0, 8.8, 0.3, 3);
      // A portcullis, drawn up.
      for (let i = -4; i <= 4; i++) m.beam("plain", IRON, [i * 0.62, 5.1, 0], [i * 0.62, 8.4, 0], 0.09); for (const h of [5.5, 6.2]) m.beam("plain", IRON, [-2.8, h, 0], [2.8, h, 0], 0.08);
      crown(-4.4, 1.5, 4.4, 1.5, 11); crown(4.4, -1.5, -4.4, -1.5, 11);
      for (const s of [-1, 1]) m.box("gilt", GOLD, s * 1.8, 9.4, 1.6, 0.9, 1.1, 0.08);
    });
    wall(-238.6, -125, 3, 9, G + 7, G + 12); for (const s of [-1, 1]) wall(-238.6, -125 + s * 4, 3, 2.3, G - 2, G + 12);
    // A fountain in the middle of the lawn, and yew hedges.
    const fx = -334, fz = -146; m.lathe("trim", TRIM, fx, G - 0.1, fz, [[3.4, 0], [3.4, 0.8], [3.6, 0.9], [3.6, 1.05], [3.1, 1.05], [3.1, 0.5], [0, 0.5]], 16).lathe("trim", TRIM, fx, G + 0.4, fz, [[0.5, 0], [0.35, 0.4], [0.35, 1.6], [1.5, 2], [1.6, 2.2], [0.3, 2.1], [0.22, 3], [0.7, 3.2], [0.1, 3.3], [0, 4]], 12);
    m.lathe("glass", new T.Color(0, 0.05, 0), fx, G + 0.82, fz, [[3.12, 0], [0, 0.001]], 16); drum(fx, fz, 3.6, G - 1, G + 1);
    part("Court");
  }
  // ---- Greenhouses ----
  for (const [x, z] of [[-298, -228], [-298, -239], [-280, -239]]) {
    const w = 14, d = 7, h = 3; m.box("rubble", S, x, G + 0.4, z, w, 1, d);
    const P = (i, s, k) => V(x + i, G + [0.9, h, h + 2.4][k], z + (k === 2 ? 0 : (s * d) / 2));
    for (const s of [-1, 1]) for (const k of [0, 1]) { const q = [P(-w / 2, s, k), P(w / 2, s, k), P(w / 2, s, k + 1), P(-w / 2, s, k + 1)]; m.quad("glass", new T.Color(0.3, 0.2, 0.5), ...(s > 0 ? q : q.reverse()), [[0, 0], [5, 0], [5, 2], [0, 2]]); for (let i = 0; i <= 8; i++) { const u = (i / 8 - 0.5) * w, a = P(u, s, k), b = P(u, s, k + 1); m.beam("plain", 0xb8c0b4, [a.x, a.y, a.z], [b.x, b.y, b.z], 0.1); } }
    for (const e of [-1, 1]) { const q = [V(x + (e * w) / 2, G + 0.9, z + d / 2), V(x + (e * w) / 2, G + 0.9, z - d / 2), V(x + (e * w) / 2, G + h, z - d / 2), V(x + (e * w) / 2, G + h + 2.4, z), V(x + (e * w) / 2, G + h, z + d / 2)]; m.poly("glass", new T.Color(0.3, 0.2, 0.5), e > 0 ? q : q.reverse(), undefined, [[0, 0], [2, 0], [2, 1], [1, 2], [0, 1]]); }
    m.beam("plain", 0xb8c0b4, [x - w / 2, G + h + 2.4, z], [x + w / 2, G + h + 2.4, z], 0.16); wall(x, z, w, d, G - 1, G + 4);
  }
  part("Greenhouses");
  viaduct(m); part("Viaduct");
  return { group, parts, update(hour) { for (const [h, minute] of hands) h.rotation.z = -(minute ? hour % 1 : (hour % 12) / 12) * PI * 2; } };
}
// Winged boars guard the way in.
function boar(m, x, y, z, yaw) {
  const C = 0xc9beab;
  m.at(x, y, z, yaw, () => {
    m.box("trim", C, 0, 0.14, 0, 0.9, 0.28, 1.6);
    m.ball("trim", C, 0, 1.02, -0.05, 0.62, 0.68, 1.25, 10).ball("trim", C, 0, 1.2, 0.55, 0.46, 0.5, 0.55, 8).beam("trim", C, [0, 1.12, 0.7], [0, 1.05, 1.02], 0.2);
    for (const s of [-1, 1]) {
      for (const f of [0.4, -0.5]) m.beam("trim", C, [s * 0.2, 0.85, f], [s * 0.2, 0.25, f + 0.05], 0.15);
      m.beam("trim", C, [s * 0.12, 1.05, 0.88], [s * 0.2, 1.22, 0.95], 0.05).beam("trim", C, [s * 0.16, 1.42, 0.5], [s * 0.22, 1.58, 0.42], 0.09);
      for (let i = 0; i < 5; i++) m.beam("trim", C, [s * 0.26, 1.2, -0.05 - i * 0.05], [s * (0.6 + i * 0.13), 2.15 - i * 0.24, -0.35 - i * 0.14], 0.15, 0.05);
    }
  });
}
// The long bridge over the ravine, on pointed arches.
function viaduct(m) {
  const z = -125, half = 4.35, SPAN = 24, bays = 10, x0 = -235, spring = 56, rise = 14.5;
  const arch = (q) => { const e = 1 - abs(q * 2 - 1); return spring + rise * sqrt(max(0, 1 - (1 - e) ** 2 * 0.96)); };
  for (let i = 0; i < bays; i++) {
    const a = x0 + i * SPAN, pier = 2.6;
    for (const s of [-1, 1]) {
      const line = [[0, 74.4], [SPAN, 74.4], [SPAN, spring]]; for (let j = 0; j <= 14; j++) { const q = 1 - j / 14; line.push([pier + q * (SPAN - pier * 2), arch(q)]); } line.push([0, spring]);
      m.wall("wall", 0xe8dcc8, s > 0 ? [a + SPAN, z + half] : [a, z - half], s > 0 ? [a, z + half] : [a + SPAN, z - half], 0, 0, [], line.map(([u, y]) => [s > 0 ? SPAN - u : u, y]));
      m.box("trim", 0xfff0dc, a + SPAN / 2, 74.5, z + s * half, SPAN, 0.4, 0.6).box("wall", 0xf2e8d8, a + SPAN / 2, 75.25, z + s * half, SPAN, 1.2, 0.5).box("trim", 0xfff0dc, a + SPAN / 2, 75.92, z + s * half, SPAN, 0.2, 0.75);
      for (let j = 0; j < 14; j++) { const g = (q) => [a + pier + q * (SPAN - pier * 2), arch(q), z + s * (half + 0.06)]; m.beam("trim", 0xfff0dc, g(j / 14), g((j + 1) / 14), 0.3, 0.7); }
      m.lathe("trim", 0xfff0dc, a, 20, z + s * half, [[1.9, 0], [1.5, 20], [1.4, 52], [1.75, 53.4], [1.75, 57.2]], 8, { flat: true }).lathe("trim", 0xfff0dc, a, 77, z + s * half, [[1.75, 0], [1.2, 0.5], [0.05, 2.2]], 8, { flat: true });
      m.box("trim", 0xfff4e2, a + SPAN / 2, 73.7, z + s * (half + 0.1), 0.6, 1.6, 0.5);
    }
    m.box("wall", 0xdccfba, a, 30, z, pier * 2, 53, half * 2 - 0.6).box("trim", 0xfff0dc, a, spring, z, pier * 2 + 0.5, 0.6, half * 2 + 0.2);
    for (let j = 0; j < 14; j++) { const g = (q, k) => new T.Vector3(a + pier + q * (SPAN - pier * 2), arch(q), z + k * half); m.quad("wall", 0xc8bca8, g(j / 14, -1), g((j + 1) / 14, -1), g((j + 1) / 14, 1), g(j / 14, 1)); }
    m.slab("floor", 0xd8cdbc, a, a + SPAN, 74.4, 75.02, z - half, z + half, "dlr");
  }
}
