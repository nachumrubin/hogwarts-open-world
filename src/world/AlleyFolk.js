// Who is out shopping in Diagon Alley. They go up and down the street, stop to look in at the
// windows, and step round one another. A few stand and talk. Fewer go down Knockturn Alley.
import { light as phone } from "../light";
import { clock } from "../kit";
import { range, rand, seeded } from "../land";
import { loadVillagers, voiceOf } from "../students";
import { loadPerson } from "../people";
import { listening } from "../moves";
import { linesOf, speak } from "../voices";
import { throng } from "./Throng";
import { KNOCK, SQUARE, TOP, X, Z, alleyGround, crook, edge, mouth } from "./AlleyLand";

const { sin, cos, hypot, atan2, PI, min, max, abs } = Math;
const CAST = phone ? ["villager", "shopkeeper", "granny", "hedgewitch", "boy", "girl", "burly"] : ["villager", "shopkeeper", "granny", "hedgewitch", "boy", "girl", "burly", "witchmother", "dealer", "aberforth"];
// Sends for them before anybody can see the street. They come one after another, so as not to hold up the walk there.
let sent; export const summon = () => (sent ??= CAST.reduce((was, id) => was.then(() => loadPerson(id)), Promise.resolve()).catch(() => { sent = null; }));
export function shoppers(root) {
  const people = [], turn = (a) => atan2(sin(a), cos(a));
  seeded(9417, () => {
    const n = phone ? 6 : 12;
    // `lane`: how far across, from one side's windows to the other's.
    for (let i = 0; i < n; i++) people.push({ id: i * 3 + 1, s: 5 + ((i + rand() * 0.6) / n) * (SQUARE[1] - 10), way: i % 2 ? 1 : -1, lane: (i % 2 ? 0.66 : 0.34) + range(-0.1, 0.1), pace: range(0.85, 1.25), next: range(3, 16), rest: 0 });
    for (const [s, k] of (phone ? [[23, 0.2], [66.5, 0.25], [118, 0.42]] : [[23, 0.2], [40, 0.82], [66.5, 0.25], [118, 0.42], [125, 0.66]])) for (const e of [-1, 1]) people.push({ id: people.length * 3 + 2, still: true, s: s + e * 0.55, lane: k + e * 0.02, yaw: e > 0 ? PI : 0, pace: 1 });
    // Those who shout.
    for (const [cry, e, s] of [["crier1", -1, 25.6], ["crier2", 1, 38.2], ["crier4", 1, 25.6], ["crier3", -1, 99], ["crier2", 1, 64.8], ["crier1", 1, 90.8]].slice(0, phone ? 4 : 6)) people.push({ id: people.length * 3 + 1, still: true, cry, side: e, s, yaw: e < 0 ? PI / 2 : -PI / 2, pace: 1, next: people.length * 2 % 9 });
    for (const [q, e] of [[12, -0.7], [26, 0.8]]) people.push({ id: people.length * 3 + 1, still: true, dark: q, off: e, yaw: e > 0 ? 0.4 : PI + 0.4, pace: 1 });
    // Two goblins at the bronze doors, who look every customer up and down.
    for (const e of [-1, 1]) people.push({ id: 700 + e, still: true, goblin: e, yaw: -e * 0.25, pace: 1 });
  });
  let make, asked = false, word = 0, last = -1;
  const place = (q) => { if (q.cry) { q.x = X(edge(q.side, q.s) - q.side * 0.98); q.z = Z(q.s); return; } if (q.goblin) { q.x = X(q.goblin * 1.62); q.z = Z(TOP + 2.02); return; } if (q.dark) { q.x = X(mouth + q.dark); q.z = Z(crook(q.dark) + q.off); return; } const a = edge(-1, q.s) + 1.3, b = edge(1, q.s) - 1.3; q.x = X(a + (b - a) * q.lane); q.z = Z(q.s); };
  for (const q of people) { place(q); q.face = q.yaw ?? (q.way > 0 ? PI : 0); }
  // Everybody else. They come and go at the ends of what can be seen, so that there is always a press of
  // people round the visitor, and make way for anybody who walks at them.
  const REACH = phone ? 36 : 50, many = phone ? 78 : 150, mass = [];
  let press, round = 0;
  seeded(5531, () => {
    for (let i = 0; i < many; i++) {
      const pick = Math.floor(rand() * CAST.length), who = /burly|dealer/.test(CAST[pick]) && rand() < 0.62 ? Math.floor(rand() * 6) : pick, young = CAST[who] === "boy" || CAST[who] === "girl", still = i % 5 < 2, q = { n: Math.floor(rand() * 9973), dye: i * 5 + Math.floor(rand() * 4), who, s: 3 + (((i * 0.618034) % 1) * 124), k: rand(), way: i % 2 ? 1 : -1, pace: range(0.6, 1.15) * (CAST[who] === "granny" ? 0.75 : 1), size: young && i % 3 ? range(0.66, 0.84) : range(0.94, 1.05), time: rand() * 9, still, push: 0, gait: 1, clip: still ? "Idle" : "Walk", face: 0 };
      // Some walk two by two, and some stand in knots at the windows and the stalls.
      if (i % 4 === 3 && !still) Object.assign(q, { with: mass[i - 2]?.still ? null : mass[i - 2], way: mass[i - 2]?.way ?? q.way });
      if (still) { q.k = i % 10 < 5 ? 0.02 + 0.1 * rand() : 0.88 + 0.1 * rand(); q.look = rand() < 0.55 ? (q.k < 0.5 ? -PI / 2 : PI / 2) : range(-PI, PI); }
      mass.push(q);
    }
  });
  const spot = (q) => { const a = edge(-1, q.s) + (q.still ? 0.95 : 1.4), b = edge(1, q.s) - (q.still ? 0.95 : 1.4); q.x = X(a + (b - a) * q.k + q.push); q.z = Z(q.s); q.y = alleyGround(q.x, q.z); };
  function crowd(dt, p, night, close) {
    warm();
    if (!press.begin(p)) return;
    const me = Z(0) - p.z, centre = max(REACH - 6, min(SQUARE[1] - 2 - REACH + 14, me + 9 * cos(p.yaw))), low = max(3, centre - REACH), high = min(SQUARE[1] - 5, centre + REACH); round++;
    mass.forEach((q, i) => {
      if (night && i % 4) return;
      if (q.with && !q.with.still) { q.s = q.with.s + 0.12; q.k = min(1, max(0, q.with.k + (q.with.k > 0.6 ? -0.2 : 0.2))); }
      // Off one end of what can be seen and on at the other.
      const span = high - low; if (q.s < low - 0.5) q.s += Math.ceil((low - q.s) / span) * span; else if (q.s > high + 0.5) q.s -= Math.ceil((q.s - high) / span) * span;
      if (q.x === undefined || q.still) spot(q);
      const dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz); let hold = 1;
      if (!q.still) {
        if ((round + i) % 4 === 0) { q.veer = 0; q.slow = 1; for (const o of mass) { if (o === q || o === q.with || o.with === q || abs(o.s - q.s) > 1.7 || o.x === undefined) continue; const ahead = (o.s - q.s) * q.way, u = o.x - q.x; if (ahead > -0.2 && ahead < 1.6 && abs(u) < 0.62) { q.veer += (u > 0 ? -1 : 1) * (0.9 - abs(u)); if (ahead < 0.75 && ahead > 0) q.slow = 0.35; } } for (const o of people) if (o.body && abs(o.s - q.s) < 1.6 && abs(o.x - q.x) < 0.7) q.veer += o.x > q.x ? -0.6 : 0.6; }
        hold = q.slow ?? 1; q.k = min(1, max(0, q.k + (q.veer ?? 0) * dt * 0.22));
      }
      // Room for the visitor.
      if (d < 1.15) q.push += (dx >= 0 ? 1 : -1) * dt * 1.7 * (1.15 - d) * 2; else q.push *= Math.exp(-dt * 0.7); q.push = max(-1, min(1, q.push)); if (d < 0.75 && !q.still) hold = 0.15;
      if (!q.still && !q.with) q.s += q.way * q.pace * hold * dt; if (!q.still) spot(q);
      const want = q.still ? (d < 2.4 ? atan2(p.x - q.x, p.z - q.z) : q.look) : (q.way > 0 ? PI : 0) + (q.way > 0 ? 1 : -1) * -0.25 * (q.veer ?? 0); q.face += turn(want - q.face) * (1 - Math.exp(-dt * (q.still ? 2.5 : 4)));
      q.clip = q.still ? ((q.time + q.n) % 23 < 9 ? "Talk" : (q.time + q.n) % 31 > 28.5 ? "Greet" : q.n % 3 ? "Idle" : "Fold") : q.n % 6 === 1 ? "Carry" : "Walk"; q.time += dt * (q.still ? 1 : (q.with?.pace ?? q.pace) * hold / (1.02 * q.size));
      press.put(q); if (d < 8) close.push(q);
    });
    press.end();
  }
  const warm = () => { press ??= throng(root, CAST, many); };
  return {
    people, mass, warm, get press() { return press; },
    update(dt, p) {
      const t = clock.value, night = p.hour < 6 || p.hour > 22.5; if (!asked) { asked = true; Promise.all([loadVillagers(), loadPerson("hedgewitch"), loadPerson("goblin"), loadPerson("burly")]).then(([m, w, g, b]) => { make = (id, o, i) => (id > 690 ? g(id, { house: "Gryffindor", hair: 0, skin: 0, eyes: "hazel", scale: 0.68 }) : i % 9 === 4 ? b(id, { house: "Hufflepuff", hair: [0, 1, 4][Math.floor(i / 9) % 3], skin: [1, 5, 2][Math.floor(i / 9) % 3], eyes: "blue", scale: 0.98 }) : i % 5 === 2 ? w(id, { house: "Gryffindor", hair: 0, coat: [null, 0x3a3048, 0x4a2f2a][Math.floor(i / 5) % 3], skin: [0, 1, 4][Math.floor(i / 5) % 3], eyes: "green", scale: 0.97 + (i % 3) * 0.02 }) : m(id, o)); }).catch(() => { asked = false; }); }
      const close = []; crowd(dt, p, night, close); if (!make) return; let admitted = false;
      for (const q of people) {
        const d = hypot(q.x - p.x, q.z - p.z);
        if (!q.body && !admitted && d < 70) { admitted = true; q.body = make(q.id, { house: "Gryffindor" }, people.indexOf(q)); root.add(q.body.actor); }
        if (!q.body) continue;
        const show = (q.body.actor.visible = d < (phone ? 48 : 80) && !(night && q.id % 3) && !(d < 5 && press?.hides(q.x, alleyGround(q.x, q.z), q.z))); let moving = false;
        if (!q.still) {
          q.next -= dt;
          if (q.rest > 0) { q.rest -= dt; if (q.rest <= 0) { q.next = range2(8, 26); q.goal = null; } }
          else if (q.next < 0) { q.goal = q.lane > 0.5 ? 0.97 : 0.03; if (abs(q.lane - q.goal) < 0.03) { q.rest = range2(3, 9); q.home ??= q.goal > 0.5 ? 0.66 : 0.34; } }
          if (!(q.rest > 0)) {
            // Keep to the left of whoever is coming, and wait rather than tread on anybody.
            const f = q.way, want = q.goal ?? (q.home ?? q.lane); let side = Math.sign(want - q.lane) * min(abs(want - q.lane) * 1.5, 0.12), hold = 1;
            const near = (x, z) => { const u = x - q.x, v = z - q.z, ahead = -v * f, across = u; if (ahead > -0.1 && ahead < 1.9 && abs(across) < 0.75) { side += (across > 0 ? -1 : 1) * 0.12; if (ahead < 0.95) hold = 0.12; } };
            for (const o of people) if (o !== q && o.body?.actor.visible) near(o.x, o.z); near(p.x, p.z);
            const v = q.pace * hold; q.lane = max(0.02, min(0.98, q.lane + side * dt)); q.s += f * v * dt * (q.goal != null ? 0.55 : 1);
            if (q.s > SQUARE[1] - 4 || q.s < 3) { q.s = max(3, min(SQUARE[1] - 4, q.s)); q.way *= -1; q.home = 1 - (q.home ?? 0.34); }
            const x = q.x, z = q.z; place(q); moving = hold > 0.5; if (moving && dt > 0) q.want = atan2(q.x - x, q.z - z);
          } else q.want = q.lane > 0.5 ? PI / 2 : -PI / 2;
          q.face += turn((q.want ?? q.face) - q.face) * (1 - Math.exp(-dt * 5));
        } else { const look = d < 3 ? atan2(p.x - q.x, p.z - q.z) : q.yaw; q.face += turn(look - q.face) * (1 - Math.exp(-dt * 3)); }
        if (q.cry && d < 34 && !night && (q.next -= dt) < 0) { const said = speak(q.cry, "cry", { x: q.x, y: alleyGround(q.x, q.z) + 1.6, z: q.z }, 1.7); q.next = (said?.long ?? 2) + range2(3, 8); q.says = t + (said?.long ?? 0); }
        if (!show) continue;
        q.body.actor.position.set(q.x, alleyGround(q.x, q.z), q.z); q.body.actor.rotation.y = q.face; if (d < 9) close.push(q);
        const chat = q.cry ? t < (q.says ?? 0) : q.still && !q.goblin && ((t + q.id * 5) % 15 < 8 || t < (q.says ?? 0)); q.body.pose(dt, moving, false, t + q.id, q.pace, !q.still && q.id % 5 === 1 ? (moving ? "Carry" : "Hold") : moving ? undefined : !q.goblin && (t + q.id * 3) % 41 < 3 ? "Greet" : chat ? "Talk" : q.goblin ? ((t + q.id) % 26 < 17 ? "Fold" : "Idle") : listening(t, q.id));
      }
      if (last < 0 || t < last) word = t + 4; last = t;
      if (close.length && t > word) { const q = close[Math.floor(Math.random() * close.length)], who = q.who !== undefined ? { hedgewitch: "villager", burly: "shopkeeper", witchmother: "granny", dealer: "shopkeeper", aberforth: "shopkeeper" }[CAST[q.who]] ?? CAST[q.who] : q.goblin ? "teller" : people.indexOf(q) % 9 === 4 ? "shopkeeper" : people.indexOf(q) % 5 === 2 ? "villager" : q.id % 4 ? ["shopkeeper", "granny", "villager"][(q.id % 4) - 1] : voiceOf(q.id), said = speak(who, KIND(who), { x: q.x, y: alleyGround(q.x, q.z) + 1.5, z: q.z }, 0.9); word = t + (said?.long ?? 2) + 0.6 + Math.random() * 2.6; q.says = t + (said?.long ?? 0); }
    },
  };
}
const range2 = (a, b) => a + Math.random() * (b - a), KIND = (who) => (linesOf(who, "alley") && Math.random() < 0.6 ? "alley" : "chat");
