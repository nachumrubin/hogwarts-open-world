// Between lessons: a game of tag before the gates, balls (or snowballs, or armfuls of
// leaves, by season) thrown on the lawn, and a duel for practice with friends looking on.
import * as T from "three";
import { scene, clock } from "./kit";
import { height } from "./land";
import { loadPeople, voiceOf } from "./students";
import { work, apply, turn } from "./castle/Lessons";
import { yearly } from "./season";
import { speak } from "./voices";

const { sin, cos, PI, hypot, atan2, min, max, random, exp } = Math, TAU = PI * 2;
const HOUSES = ["Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"];
const GAMES = [
  { kind: "tag", x: -262, z: -135.6, r: 5.4, n: 5 }, { kind: "throw", x: -214, z: -138, r: 4, n: 4 }, { kind: "duel", x: -372, z: -210, r: 5, n: 6 },
  { kind: "throw", x: -853, z: -74, r: 3.4, n: 3, late: true },
];
export function playtime() {
  const games = GAMES.map((g, k) => {
    const group = new T.Group(); group.name = "At play"; group.visible = false; scene.add(group);
    const ball = new T.Mesh(new T.IcosahedronGeometry(0.075, 1), new T.MeshLambertMaterial({ color: 0xf4f7fb })); ball.castShadow = true; group.add(ball); ball.visible = g.kind === "throw";
    const spark = new T.InstancedMesh(new T.SphereGeometry(0.07, 8, 6), new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false }), 6); spark.frustumCulled = false; spark.visible = g.kind === "duel"; group.add(spark);
    return { ...g, k, group, ball, spark, who: [], asked: false, retry: 0, it: 0, safe: 0, word: 2, from: 0, to: 1, fly: -1, hold: 1 };
  });
  function gather(g) {
    g.asked = true;
    loadPeople().then((create) => {
      const next = () => {
        const i = g.who.length; if (i >= g.n) return;
        const id = 402 + g.k * 23 + i * 5, one = create(id, { house: HOUSES[(i + g.k) % 4], height: 1.58 + 0.035 * (i % 4) }), a = (i / g.n) * TAU + 0.4;
        const q = { id, one, x: g.x + sin(a) * g.r * 0.7, z: g.z + cos(a) * g.r * 0.7, yaw: a + PI, pace: 0, fast: 3.1 + 0.25 * (i % 3), puff: 0, hit: -9 };
        if (g.kind === "duel") { if (i < 2) { q.x = g.x + (i ? 3.4 : -3.4); q.z = g.z; q.yaw = i ? -PI / 2 : PI / 2; } else { const b = 0.9 + (i - 2) * 0.45; q.x = g.x + cos(b) * -4.4; q.z = g.z + 3.4 + 0.3 * sin(i * 3); q.yaw = PI + (q.x - g.x) * -0.12; } }
        if (g.kind === "throw") { q.x = g.x + sin(a) * g.r; q.z = g.z + cos(a) * g.r; }
        g.group.add(one.actor); one.actor.traverse((o) => o.layers.enable(1)); g.who.push(q); requestAnimationFrame(next);
      };
      next();
    }).catch(() => { g.asked = false; g.retry = clock.value + 8; });
  }
  const o = new T.Object3D(), c = new T.Color(), at = new T.Vector3();
  function put(q, dt, t, clip, moving) {
    q.one.actor.position.set(q.x, height(q.x, q.z) + 0.004, q.z); q.one.actor.rotation.y = q.yaw;
    q.one.pose(dt, moving, false, t, max(0.5, q.pace), clip);
  }
  const face = (q, a, dt, rate = 7) => { const d = a - q.yaw; q.yaw += atan2(sin(d), cos(d)) * (1 - exp(-dt * rate)); };
  function tag(g, dt, t, p) {
    const it = g.who[g.it];
    let prey = null, best = 99;
    for (const q of g.who) if (q !== it && q !== g.last) { const d = hypot(q.x - it.x, q.z - it.z); if (d < best) { best = d; prey = q; } }
    for (const q of g.who) {
      let vx = 0, vz = 0, want = 0;
      if (q === it) { if (t > g.safe && prey) { vx = prey.x - q.x; vz = prey.z - q.z; want = q.fast + 0.35; } }
      else {
        const dx = q.x - it.x, dz = q.z - it.z, d = hypot(dx, dz) || 1, near = max(0, 1 - d / 5.5);
        // Away from whoever is it, round the ring rather than out of it.
        const cx = q.x - g.x, cz = q.z - g.z, out = hypot(cx, cz) || 1, side = Math.sign(cx * dz - cz * dx) || 1, edge = max(0, out / g.r - 0.55) * 2.4;
        vx = (dx / d) * near - (cx / out) * edge + (cz / out) * side * near * 1.2; vz = (dz / d) * near - (cz / out) * edge - (cx / out) * side * near * 1.2;
        want = near > 0.12 || edge > 0.9 ? q.fast * min(1, 0.45 + near * 1.4) : 0;
        for (const e of g.who) if (e !== q && e !== it) { const a = q.x - e.x, b = q.z - e.z, s = hypot(a, b); if (s < 1.1) { vx += a * 0.8; vz += b * 0.8; } }
      }
      // They run round a visitor, not through.
      const a = q.x - p.x, b = q.z - p.z, s = hypot(a, b); if (s < 1.6) { vx += (a / s) * 1.6; vz += (b / s) * 1.6; want = max(want, 1.6); }
      q.pace += (want - q.pace) * (1 - exp(-dt * 5));
      if (q.pace > 0.25 && hypot(vx, vz) > 0.01) { face(q, atan2(vx, vz), dt); q.x += sin(q.yaw) * q.pace * dt; q.z += cos(q.yaw) * q.pace * dt; put(q, dt, t, q.pace > 1.7 ? "Run" : "Walk", true); }
      else { face(q, atan2(it === q && prey ? prey.x - q.x : it.x - q.x, it === q && prey ? prey.z - q.z : it.z - q.z), dt); put(q, dt, t, "Idle", false); }
    }
    if (prey && t > g.safe && best < 0.75) { g.last = it; g.it = g.who.indexOf(prey); g.safe = t + 1.5; speak("boy2", "chat", at.set(it.x, height(it.x, it.z) + 1.5, it.z), 1, 4); g.word = t + 5; }
  }
  function toss(g, dt, t) {
    const season = yearly.value, snow = season.x > 0.25;
    g.ball.material.color.set(snow ? 0xf4f8ff : g.k % 2 ? 0xb8321f : 0xd8a02a); g.ball.scale.setScalar(snow ? 1 : 1.35);
    const from = g.who[g.from], to = g.who[g.to % g.who.length];
    if (g.fly < 0) {
      if ((g.hold -= dt) < 0) { g.fly = 0; }
    } else if ((g.fly += dt / 0.95) >= 1) {
      to.hit = snow ? t : -9; g.from = g.who.indexOf(to); do g.to = Math.floor(random() * g.who.length); while (g.to === g.from); g.fly = -1; g.hold = 1.2 + random() * 1.4;
      if (random() < 0.4) speak(voiceOf(to.id), "chat", at.set(to.x, height(to.x, to.z) + 1.5, to.z), 0.9);
    }
    const now = g.who[g.from], aim = g.who[g.to];
    for (const q of g.who) {
      face(q, q === now ? atan2(aim.x - q.x, aim.z - q.z) : atan2(now.x - q.x, now.z - q.z), dt); q.pace = 0;
      put(q, dt, t, t - q.hit < 1.4 ? "Talk" : "Idle", false);
      if (q === now) { const k = g.fly < 0 ? max(0, 1 - g.hold / 0.5) : 0, back = g.fly < 0 ? k : 0, thrown = g.fly >= 0 ? max(0, 1 - g.fly * 2.4) : 0; q.one.reach(-1, -0.28, 1.05 + 0.55 * back + 0.3 * thrown, 0.3 - 0.42 * back + 0.35 * thrown, 1 - (g.fly > 0.45 ? min(1, (g.fly - 0.45) * 4) : 0)); }
      else if (q === aim && g.fly > 0.2) { const k = min(1, (g.fly - 0.2) * 3); q.one.reach(-1, -0.14, 1.25, 0.42, k); q.one.reach(1, 0.14, 1.25, 0.42, k); }
    }
    if (g.fly < 0) { now.one.bones.FingersR.updateWorldMatrix(true, false); g.ball.position.setFromMatrixPosition(now.one.bones.FingersR.matrixWorld); }
    else { const k = g.fly, a = now, b = aim; g.ball.position.set(a.x + (b.x - a.x) * k, height(a.x, a.z) * (1 - k) + height(b.x, b.z) * k + 1.45 + 1.5 * 4 * k * (1 - k) * 0.5, a.z + (b.z - a.z) * k); g.ball.rotation.x = t * 9; }
  }
  function duel(g, dt, t) {
    g.who.forEach((q, i) => {
      if (i > 1) { put(q, dt, t, (t + i * 3) % 13 < 5 ? "Talk" : (t + i * 7) % 29 < 3 ? "Greet" : "Idle", false); return; }
      const w = work("duel", 11 + i * 5, t, false); put(q, dt, t, "Idle", false); apply(q.one, w, dt);
    });
    [0, 1].forEach((i) => {
      const { u } = turn(11 + i * 5, t), k = (u - 1.42) / 0.5, a = g.who[i], b = g.who[1 - i], y = height(a.x, a.z) + 1.35;
      for (let j = 0; j < 3; j++) { const q = k - j * 0.06, on = q > 0 && q < 0.8; o.position.set(a.x + (b.x - a.x) * (0.12 + q), y + 0.1 * sin(q * 9), a.z); o.scale.setScalar(on ? 1.3 - j * 0.35 : k >= 0.8 && k < 1.3 && !j ? 4 * (1.3 - k) : 0.0001); if (k >= 0.8) o.position.x = a.x + (b.x - a.x) * 0.9; o.updateMatrix(); g.spark.setMatrixAt(i * 3 + j, o.matrix); g.spark.setColorAt(i * 3 + j, c.set(i ? 0x66a8ff : 0xff6a3a)); }
    });
    g.spark.instanceMatrix.needsUpdate = true; if (g.spark.instanceColor) g.spark.instanceColor.needsUpdate = true;
  }
  return {
    games,
    update(dt, p) {
      const t = clock.value;
      for (const g of games) {
        const d = hypot(p.x - g.x, p.z - g.z, max(0, p.y - height(g.x, g.z) - 8));
        const out = p.hour > 7.5 && p.hour < (g.late ? 21 : 19.5) && !["Rain"].includes(p.weather);
        g.group.visible = out && d < 130 && g.who.length === g.n;
        if (out && d < 150 && !g.asked && t > g.retry) gather(g);
        if (!g.group.visible) continue;
        dt = min(dt, 0.1);
        if (g.kind === "tag") tag(g, dt, t, p); else if (g.kind === "throw") toss(g, dt, t); else duel(g, dt, t);
        if (d < 24 && t > g.word) { g.word = t + 4 + random() * 6; const q = g.who[Math.floor(random() * g.n)]; speak(voiceOf(q.id), "chat", at.set(q.x, height(q.x, q.z) + 1.5, q.z)); }
      }
    },
  };
}
