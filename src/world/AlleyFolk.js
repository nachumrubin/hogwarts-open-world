// Who is out shopping in Diagon Alley. They go up and down the street, stop to look in at the
// windows, and step round one another. A few stand and talk. Fewer go down Knockturn Alley.
import { light as phone } from "../light";
import { clock } from "../kit";
import { range, rand, seeded } from "../land";
import { loadVillagers, voiceOf } from "../students";
import { loadPerson } from "../people";
import { speak } from "../voices";
import { KNOCK, SQUARE, TOP, X, Z, alleyGround, crook, edge, mouth } from "./AlleyLand";

const { sin, cos, hypot, atan2, PI, min, max, abs } = Math;
export function shoppers(root) {
  const people = [], turn = (a) => atan2(sin(a), cos(a));
  seeded(9417, () => {
    const n = phone ? 13 : 24;
    // `lane`: how far across, from one side's windows to the other's.
    for (let i = 0; i < n; i++) people.push({ id: i * 3 + 1, s: 5 + ((i + rand() * 0.6) / n) * (SQUARE[1] - 10), way: i % 2 ? 1 : -1, lane: (i % 2 ? 0.66 : 0.34) + range(-0.1, 0.1), pace: range(0.85, 1.25), next: range(3, 16), rest: 0 });
    for (const [s, k] of [[24, 0.24], [44, 0.8], [73, 0.26], [118, 0.42], [125, 0.66]]) for (const e of [-1, 1]) people.push({ id: people.length * 3 + 2, still: true, s: s + e * 0.55, lane: k + e * 0.02, yaw: e > 0 ? PI : 0, pace: 1 });
    for (const [q, e] of [[12, -0.7], [26, 0.8]]) people.push({ id: people.length * 3 + 1, still: true, dark: q, off: e, yaw: e > 0 ? 0.4 : PI + 0.4, pace: 1 });
    // Two goblins at the bronze doors, who look every customer up and down.
    for (const e of [-1, 1]) people.push({ id: 700 + e, still: true, goblin: e, yaw: -e * 0.25, pace: 1 });
  });
  let make, asked = false, word = 0, last = -1;
  const place = (q) => { if (q.goblin) { q.x = X(q.goblin * 1.62); q.z = Z(TOP + 2.02); return; } if (q.dark) { q.x = X(mouth + q.dark); q.z = Z(crook(q.dark) + q.off); return; } const a = edge(-1, q.s) + 1.15, b = edge(1, q.s) - 1.15; q.x = X(a + (b - a) * q.lane); q.z = Z(q.s); };
  for (const q of people) { place(q); q.face = q.yaw ?? (q.way > 0 ? PI : 0); }
  return {
    people,
    update(dt, p) {
      const t = clock.value, night = p.hour < 6 || p.hour > 22.5; if (!asked) { asked = true; Promise.all([loadVillagers(), loadPerson("hedgewitch"), loadPerson("goblin"), loadPerson("burly")]).then(([m, w, g, b]) => { make = (id, o, i) => (id > 690 ? g(id, { house: "Gryffindor", hair: 0, skin: 0, eyes: "hazel", scale: 0.68 }) : i % 9 === 4 ? b(id, { house: "Hufflepuff", hair: [0, 1, 4][Math.floor(i / 9) % 3], skin: [1, 5, 2][Math.floor(i / 9) % 3], eyes: "blue", scale: 0.98 }) : i % 5 === 2 ? w(id, { house: "Gryffindor", hair: 0, coat: [null, 0x3a3048, 0x4a2f2a][Math.floor(i / 5) % 3], skin: [0, 1, 4][Math.floor(i / 5) % 3], eyes: "green", scale: 0.97 + (i % 3) * 0.02 }) : m(id, o)); }).catch(() => { asked = false; }); }
      if (!make) return; let admitted = false; const close = [];
      for (const q of people) {
        const d = hypot(q.x - p.x, q.z - p.z);
        if (!q.body && !admitted && d < 70) { admitted = true; q.body = make(q.id, { house: "Gryffindor" }, people.indexOf(q)); root.add(q.body.actor); }
        if (!q.body) continue;
        const show = (q.body.actor.visible = d < (phone ? 48 : 80) && !(night && q.id % 3)); let moving = false;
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
        if (!show) continue;
        q.body.actor.position.set(q.x, alleyGround(q.x, q.z), q.z); q.body.actor.rotation.y = q.face; if (d < 9) close.push(q);
        const chat = q.still && !q.goblin && ((t + q.id * 5) % 15 < 8 || t < (q.says ?? 0)); q.body.pose(dt, moving, false, t + q.id, q.pace, moving ? undefined : !q.goblin && (t + q.id * 3) % 41 < 3 ? "Greet" : chat ? "Talk" : "Idle");
      }
      if (last < 0 || t < last) word = t + 4; last = t;
      if (close.length && t > word) { const q = close[Math.floor(Math.random() * close.length)], who = q.goblin ? "teller" : people.indexOf(q) % 9 === 4 ? "shopkeeper" : people.indexOf(q) % 5 === 2 ? "villager" : q.id % 4 ? ["shopkeeper", "granny", "villager"][(q.id % 4) - 1] : voiceOf(q.id), said = speak(who, KIND(who), { x: q.x, y: alleyGround(q.x, q.z) + 1.5, z: q.z }, 0.9); word = t + (said?.long ?? 2) + 3 + Math.random() * 6; q.says = t + (said?.long ?? 0); }
    },
  };
}
const range2 = (a, b) => a + Math.random() * (b - a), KIND = () => "chat";
