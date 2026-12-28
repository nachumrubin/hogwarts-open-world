// Students who have learned a jinx and have a friend standing nearby. One turns away, the other
// takes aim; there is a flash, something ridiculous happens, and then the chase is on.
import * as T from "three";
import { scene, clock } from "./kit";
import { height } from "./land";
import { floorAt } from "./player/PlayerController";
import { fetchModel } from "./castle/Served";
import { loadPeople, voiceOf } from "./students";
import { speak } from "./voices";

const { sin, cos, PI, hypot, atan2, min, max, random, exp, floor } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HOUSES = ["Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"];
// Where they get up to it, and with which jinx they begin. y: on a floor of the castle, not the ground.
const SPOTS = [
  { x: -288, z: -131, r: 2.6, first: 0 }, { x: -236, z: -128, r: 2.6, first: 3 }, { x: -300, z: -157, y: 76.2, r: 1.9, first: 1, indoors: true },
  { x: -846, z: -67, r: 2.4, first: 2, late: true }, { x: -875, z: -99, r: 2.2, first: 4, late: true },
];
const JINXES = ["hang", "head", "goat", "cloud", "tiny", "dance", "frog"], HUES = { hang: 0x8fe0ff, head: 0xffa8d8, goat: 0xc58bff, frog: 0x9dff8a, cloud: 0x9fb8d8, tiny: 0xffe08a, dance: 0xff9a5a };
const AIM = 3.2, HIT = 4.2, OVER = 11.2, CHASE = 12, END = 16.5;

export function pranks(dust, scraps) {
  const calls = [], at = new T.Vector3(), v = new T.Vector3();
  const spots = SPOTS.map((s, k) => {
    const group = new T.Group(); group.name = "Pranksters"; group.visible = false; scene.add(group);
    const cloud = new T.Group(), grey = new T.MeshLambertMaterial({ color: 0x4a515e }); for (let i = 0; i < 7; i++) { const b = new T.Mesh(new T.IcosahedronGeometry(0.13 + 0.05 * (i % 3), 2), grey); b.position.set(0.22 * (i - 3) * 0.75, 0.05 * sin(i * 3), 0.12 * cos(i * 2.4)); cloud.add(b); } cloud.visible = false; group.add(cloud);
    return { ...s, k, group, cloud, who: [], asked: false, retry: 0, t: -1 - k * 1.7, turn: s.first, by: 0, beast: {} };
  });
  function gather(s) {
    s.asked = true;
    loadPeople().then((create) => {
      const next = () => {
        const i = s.who.length; if (i >= 2) return;
        const id = 733 + s.k * 31 + i * 6, one = create(id, { house: HOUSES[(s.k + i * 1) % 4], height: 1.6 + 0.04 * i }), rig = new T.Group(), a = s.k + i * PI;
        rig.add(one.actor); s.group.add(rig); one.actor.traverse((o) => o.layers.enable(1));
        s.who.push({ id, one, rig, x: s.x + sin(a) * s.r * 0.75, z: s.z + cos(a) * s.r * 0.75, yaw: a + PI, pace: 0 }); requestAnimationFrame(next);
      };
      next();
    }).catch(() => { s.asked = false; s.retry = clock.value + 8; });
    for (const kind of ["goat", "frog"]) fetchModel(kind).then(({ scene: m }) => {
      let l; m.traverse((o) => { if (o.isMesh && (o.name === "L0" || !l)) l = o; }); const map = l.geometry.attributes.color ? null : l.material.map, mesh = new T.Mesh(l.geometry, new T.MeshLambertMaterial({ map, vertexColors: !map })); if (kind === "frog") mesh.material.color.setScalar(1.6);
      mesh.castShadow = true; mesh.visible = false; mesh.userData.size = kind === "frog" ? 4.5 : 1; s.beast[kind] = mesh; s.group.add(mesh);
    }).catch(() => {});
  }
  const ground = (s, x, z) => (s.y !== undefined ? floorAt(x, z, s.y + 0.6) : height(x, z));
  const face = (q, a, dt, rate = 6) => { const d = a - q.yaw; q.yaw += atan2(sin(d), cos(d)) * (1 - exp(-dt * rate)); };
  const shower = (x, y, z, hue, n = 40, r = 0.6) => { for (let i = 0; i < n; i++) dust.add({ x: x + (random() - 0.5) * r, y: y + (random() - 0.5) * r * 2, z: z + (random() - 0.5) * r }, v.set((random() - 0.5) * 3, random() * 2, (random() - 0.5) * 3), { hue, life: 0.5 + random() * 0.7, s: 0.13, drag: 2.2 }); };
  function play(s, dt, t, p, near) {
    const by = s.who[s.by], it = s.who[1 - s.by], jinx = JINXES[s.turn % JINXES.length], was = s.t; s.t += dt;
    const c = s.t, crossed = (x) => was < x && c >= x, hue = HUES[jinx];
    const k = smooth(HIT, HIT + 0.7, c) * (1 - smooth(OVER - 0.5, OVER, c)), chase = c > CHASE && c < END - 0.8;
    for (const q of s.who) { q.y = ground(s, q.x, q.z); q.lift = 0; q.pitch = 0; q.roll = 0; q.size = 1; q.show = true; q.clip = "Idle"; q.moving = false; }
    if (chase) {
      // Round and round, the wronged one behind.
      for (const [q, lag] of [[by, 0], [it, -1.1]]) {
        q.w = (q.w ?? atan2(q.x - s.x, q.z - s.z)); q.pace += (3 - q.pace) * min(1, dt * 4); q.w += (dt * q.pace) / s.r;
        const x = s.x + sin(q.w) * s.r, z = s.z + cos(q.w) * s.r; face(q, atan2(x - q.x, z - q.z), dt, 10); const e = 1 - exp(-dt * 5); q.x += (x - q.x) * e; q.z += (z - q.z) * e; q.clip = "Run"; q.moving = true;
        if (lag && s.y === undefined) q.w += dt * 0.12;
      }
    } else {
      for (const q of s.who) { q.pace = 0; q.w = undefined; }
      face(by, atan2(it.x - by.x, it.z - by.z), dt);
      // The victim is looking at something else until it is too late.
      if (c < HIT) face(it, atan2(it.x - by.x, it.z - by.z) + 0.5 * sin(t * 0.7), dt, 3); else if (c > OVER) face(it, atan2(by.x - it.x, by.z - it.z), dt);
      by.clip = c > HIT + 0.8 && c < OVER ? "Talk" : "Idle"; it.clip = c < AIM ? "Talk" : "Idle";
    }
    if (k > 0) {
      if (jinx === "hang") { it.lift = (0.55 + 0.12 * sin(t * 2.1)) * k + 1.72 * smooth(0.2, 1, k); it.roll = PI * smooth(0.1, 0.9, k); it.yaw += dt * 0.8; it.clip = "Run"; it.moving = true; it.pace = 1.4; }
      else if (jinx === "dance") { it.yaw += dt * 5.5 * k; it.lift = 0.16 * Math.abs(sin(t * 7)) * k; it.roll = 0.14 * sin(t * 7) * k; it.clip = "Run"; it.moving = true; it.pace = 2.4; }
      else if (jinx === "tiny") it.size = 1 - 0.68 * k;
      else if (jinx === "goat" || jinx === "frog") it.show = k < 0.5;
    }
    for (const q of s.who) {
      q.rig.position.set(q.x, q.y + q.lift, q.z); q.rig.rotation.set(0, q.yaw, q.roll, "YXZ"); q.rig.scale.setScalar(q.size); q.rig.visible = q.show;
      q.one.pose(dt, q.moving, false, t, max(0.6, q.pace), q.clip);
      const aim = q === by ? smooth(AIM, AIM + 0.6, c) * (1 - smooth(HIT + (jinx === "hang" ? 6 : 1), HIT + (jinx === "hang" ? 6.6 : 1.8), c)) : 0;
      if (aim > 0) q.one.reach(-1, -0.12, jinx === "hang" ? 1.62 : 1.38, 0.55, aim);
      q.one.wield?.(q === by && aim > 0.2);
      const big = q === it && jinx === "head" ? 1 + (1.15 + 0.12 * sin(t * 5)) * k : 1; if (q.one.bones.Head) q.one.bones.Head.scale.setScalar(big);
    }
    for (const kind of ["goat", "frog"]) { const m = s.beast[kind]; if (!m) continue; m.visible = jinx === kind && k >= 0.5; if (m.visible) { const hop = max(0, sin(t * 5)); m.position.set(it.x, it.y + 0.14 * hop, it.z); m.rotation.y = it.yaw + 0.8 * sin(t * 1.1); m.scale.setScalar(m.userData.size * (0.9 + 0.1 * sin(t * 5))); if (near < 26 && random() < dt * 0.45) calls.push({ kind: kind === "goat" ? "bleat" : "croak", x: it.x, y: it.y + 0.5, z: it.z }); } }
    s.cloud.visible = jinx === "cloud" && k > 0.05;
    if (s.cloud.visible) { s.cloud.position.set(it.x + 0.1 * sin(t), it.y + 2.25 + 0.05 * sin(t * 1.7), it.z); s.cloud.scale.setScalar(k); if (random() < dt * 60) scraps.add(it.x + (random() - 0.5) * 0.8, it.y + 2.1, it.z + (random() - 0.5) * 0.4, 0, -1.5, 0, { s: 0.3, long: 0.6, hues: [0x9fc4e0, 0xcfe4f2], heavy: 1 }); }
    // The jinx itself.
    if (c > HIT - 0.35 && c < HIT) { const u = (c - HIT + 0.35) / 0.35; at.set(by.x + (it.x - by.x) * u, by.y + 1.4, by.z + (it.z - by.z) * u); for (let i = 0; i < 3; i++) dust.add(at, v.set(random() - 0.5, random() - 0.5, random() - 0.5), { hue, life: 0.4, s: 0.2, drag: 2 }); }
    if (crossed(HIT - 0.35)) calls.push({ kind: "zap", x: by.x, y: by.y + 1.4, z: by.z });
    if (crossed(HIT) || crossed(OVER - 0.3)) { shower(it.x, it.y + 1, it.z, hue); if (/goat|frog|tiny/.test(jinx) || c > HIT + 1) calls.push({ kind: "poof", x: it.x, y: it.y + 1, z: it.z }); }
    if (crossed(HIT + 0.9) || crossed(HIT + 3.6)) calls.push({ kind: "giggle", x: by.x, y: by.y + 1.5, z: by.z });
    if (near < 22 && crossed(OVER + 0.4)) speak(voiceOf(it.id), "chat", at.set(it.x, it.y + 1.5, it.z), 1);
    if (c > END) { s.t = -2 - random() * 3; s.turn++; s.by = 1 - s.by; }
  }
  return {
    spots, calls, JINXES,
    update(dt, p) {
      const t = clock.value; dt = min(dt, 0.1);
      for (const s of spots) {
        const d = hypot(p.x - s.x, p.z - s.z, max(0, Math.abs(p.y - (s.y ?? height(s.x, s.z))) - 6)), out = p.hour > 7 && p.hour < (s.late || s.indoors ? 21.5 : 19.5) && (s.indoors || p.weather !== "Rain");
        const seen = d < (s.indoors ? 34 : 95) && (!s.indoors || Math.abs(p.y - s.y) < 6);
        if (out && d < 110 && !s.asked && t > s.retry) gather(s);
        s.group.visible = out && seen && s.who.length === 2;
        if (s.group.visible) play(s, dt, t, p, d);
      }
    },
  };
}
