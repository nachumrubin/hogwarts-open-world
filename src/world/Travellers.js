// The people of King's Cross: Muggles with trains to catch on one side of the wall, and on
// the other families seeing somebody off to school.
import * as T from "three";
import { seeded, range, rand } from "../land";
import { loadPerson } from "../people";
import { loadVillagers, voiceOf } from "../students";
import { speak } from "../voices";
import { END, FLOOR, TRACK } from "./LineLand";

const { sin, cos, hypot, atan2, PI, min, abs } = Math;
// Ways through the crowd, clear of benches, columns and trolleys: [u, v] by [u, v].
const LANES = [
  [[49, 38], [49, 28], [47.5, 6], [46.8, -30]], [[60, 40], [60.9, 31], [57.4, 17], [56.2, 2], [55.6, -44]], [[71, 38], [71, 29], [72.6, 6], [73, -40]],
  [[64.6, 2], [64.4, -60]], [[42, 28], [63, 28.4], [77, 28]], [[34, 44], [62, 44.6], [88, 44]], [[46.4, 2], [48, -70]], [[73.8, 2], [72, -66]], [[62.4, 32], [63.6, 18], [64.4, 4], [64.4, -20]], [[86, 46], [58, 46.4], [36, 46]],
];
const FAMILIES = [[-5, -4, 3], [-9, -14.5, 3], [-5, -23, 2], [-8.8, -28, 3], [-5, -40, 3], [-9.4, -46, 2], [-5.2, -57, 2], [-2.6, 9, 3]];
const PLATFORM = [[[-6, 11], [-4.4, 2], [-3.4, -24], [-3.6, -50]], [[-3, 5], [-3.4, -36], [-6, -60]]];
const COATS = [0x3d4a5c, 0x5a4a3c, 0x2f3338, 0x6b3f38, 0x4a5a48, 0x7a6a55, 0x54506a, 0x39505a];

export function travellers(root) {
  const people = [], calls = [];
  const walker = (points, pace, start, gap = 6) => {
    let total = 0; const marks = points.map((p, i) => (i ? (total += hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1])) : 0)), lap = 2 * (total / pace + gap);
    return (t, me) => {
      let k = (t + start * lap) % lap, back = false; if (k > lap / 2) { k -= lap / 2; back = true; }
      const gone = min(total, k * pace), s = back ? total - gone : gone; let i = 1; while (i < marks.length - 1 && marks[i] < s) i++;
      const [a, b] = points[i - 1], [c, d] = points[i], f = (s - marks[i - 1]) / (marks[i] - marks[i - 1]), e = back ? -1 : 1; me.want = atan2((c - a) * e, (d - b) * e);
      // Everybody keeps to the left, so those who meet do not walk through each other.
      me.u = a + (c - a) * f + cos(me.want) * 0.42; me.v = b + (d - b) * f - sin(me.want) * 0.42; return gone < total;
    };
  };
  let n = 0;
  const join = (o) => people.push({ id: n++, state: 0, yaw: 0, want: 0, pace: 1.2, ...o });
  seeded(7731, () => {
    for (const lane of LANES) for (let k = 0; k < 2; k++) { const kind = n === 9 ? "guard" : ["shopkeeper", "villager", "granny", "villager"][n % 4], pace = kind === "granny" ? 0.8 : range(1.1, 1.45); join({ muggle: kind, pace, go: walker(lane, pace, rand()) }); }
    // Waiting, asking the way, and reading the board.
    for (const [u, v, yaw] of [[45.6, 12, -PI / 2], [46.6, 12.4, -PI / 2], [45.6, 19, -PI / 2], [76.4, 13.4, PI / 2], [59, 10.6, PI], [61.2, 11.4, PI], [57.6, 12.6, PI - 0.2], [56, -26, -PI / 2], [64, -38, PI / 2], [46, 48, PI], [56.4, 7, 2.6]]) join({ muggle: ["villager", "shopkeeper", "granny"][n % 3], u, v, yaw, want: yaw });
    // The guards: one by the barrier, one at the gates, and one who sees the Express off.
    for (const [u, v, yaw] of [[57.2, 5.4, 0.5], [70.6, 31, 0.3], [-3.4, -8.5, -PI / 2]]) join({ muggle: "guard", u, v, yaw, want: yaw });
    for (const [u, v, count] of FAMILIES) for (let k = 0; k < count; k++) { const a = (k / count) * 2 * PI + range(0, 0.8), r = 0.6 + count * 0.1; join({ mother: k === 0 && count > 2, wizard: k ? 4 * n : 4 * n + 1 + (n % 3), u: u + sin(a) * r, v: v + cos(a) * r, yaw: a + PI, want: a + PI }); }
    for (const lane of PLATFORM) for (let k = 0; k < 3; k++) { const pace = range(1, 1.5); join({ wizard: 4 * n, pace, go: walker(lane, pace, rand()) }); }
  });
  let word = 4, rung = 0, announce = performance.now() / 1000 + 5;
  return {
    calls,
    update(dt, p) {
      const t = performance.now() / 1000, late = p.hour < 5 || p.hour > 23, close = []; let admitted = 0;
      for (const q of people) {
        const moving = !!q.go?.(t, q), x = TRACK + q.u, z = END + q.v, d = hypot(x - p.x, z - p.z), here = (p.x < TRACK + 24) === (q.u < 24);
        if (!q.state && d < 95 && here) {
          q.state = 1;
          (q.muggle ? loadPerson(q.muggle).then((make) => () => make(q.id, { house: "Gryffindor", hair: 0, coat: COATS[(q.id * 5) % 8], skin: [0, 1, 4, 2, 0, 3][q.id % 6], eyes: ["brown", "blue", "hazel", "grey"][q.id % 4], scale: 0.95 + ((q.id * 7) % 9) * 0.012 })) : q.mother ? loadPerson("witchmother").then((make) => () => make(q.id, { house: "Gryffindor", hair: 0, skin: 0, eyes: "brown", scale: 0.97 + (q.id % 5) * 0.012 })) : loadVillagers().then((make) => () => make(q.wizard, undefined)))
            .then((make) => { q.make = make; }).catch(() => { q.state = 0; });
        }
        if (q.make && !q.body && !admitted++) { q.body = q.make(); root.add(q.body.actor); q.body.pose(0, false, false, 0, 1, "Idle"); }
        if (!q.body) continue;
        const show = (q.body.actor.visible = here && d < 85 && !(late && q.id % 4)); if (!show) continue;
        q.yaw += atan2(sin(q.want - q.yaw), cos(q.want - q.yaw)) * min(1, dt * 5);
        q.body.actor.position.set(x, FLOOR + 0.004, z); q.body.actor.rotation.y = q.yaw;
        const chat = !q.go && ((t + q.id * 5) % 17 < 7 || t < (q.says ?? 0));
        if (d < 11 && !moving) close.push(q);
        q.body.pose(dt, moving, false, t + q.id, q.pace, moving ? undefined : (t + q.id * 3) % 43 < 3.2 ? "Greet" : chat ? "Talk" : "Idle");
      }
      if (close.length && t > word) {
        const q = close[Math.floor(Math.random() * close.length)], who = q.muggle === "guard" ? "shopkeeper" : q.muggle ?? (q.mother ? "villager" : q.wizard % 4 ? ["shopkeeper", "granny", "villager"][q.wizard % 4 - 1] : voiceOf(q.wizard)), said = speak(who, q.muggle && q.u > 24 ? "muggle" : "farewell", { x: TRACK + q.u, y: FLOOR + 1.5, z: END + q.v });
        word = t + (said?.long ?? 2) + 2 + Math.random() * 4; q.says = t + (said?.long ?? 0);
      }
      // The voice from the loudspeakers.
      if (!rung && t > announce && p.z > END - 110 && !p.ride) { rung = t + 1.7; calls.push({ kind: "chime", x: p.x + 5, y: FLOOR + 6, z: p.z - 6 }); }
      if (rung && t > rung) { rung = 0; const magic = p.x < TRACK + 24, said = speak("tannoy", magic ? "magic" : "muggle", { x: p.x + 5, y: FLOOR + 7, z: p.z - 6 }, 1.3); announce = t + (said?.long ?? 4) + 24 + Math.random() * 18; }
    },
  };
}
