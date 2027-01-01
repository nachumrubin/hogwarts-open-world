// Hogsmeade's own people: strollers in ones and twos, knots of talkers by the
// shops, someone always on the bridge, and guests at the inn's tables.
import * as T from "three";
import { scene } from "../kit";
import { seeded, range, hypot, max, sin, cos, PI, ground, smooth } from "../land";
import { loadVillagers, folkOf, voiceOf } from "../students";
import { speak } from "../voices";
import { listening } from "../moves";
import { approved } from "./approved";
import { walk, square, yard } from "./VillageLand";

const WALKS = [
  ["High Street", 0.06, 0.46, 1.9, 2], ["High Street", 0.5, 0.97, -1.7, 2], ["High Street", 0.35, 0.8, 1.6, 1], ["High Street", 0.15, 0.62, -2, 1],
  ["Bridge Street", 0.02, 0.95, 0.7, 2], ["Tower Wynd", 0.1, 0.95, 0.6, 1], ["Quill Close", 0, 1, 0.4, 1], ["Cooper’s Yard", 0, 1, 0, 1], ["Cottage Lane", 0.02, 0.98, 0.5, 1], ["Millrace Walk", 0.1, 0.95, 0, 1],
];
const KNOTS = [[square.x - 4, square.z + 5, 3], [-866.5, -111, 2], [yard.x + 1, yard.z + 1.5, 2], [-823.4, -56.2, 2], [-857.5, -29, 2]];

export function villagers(seats, doors) {
  const people = [];
  let number = 60;
  // Everyone lingers in their own way: a wave now and then, and a word with whoever is near.
  const linger = (phase) => (t) => ({ moving: false, clip: (t + phase) % 41 < 3.4 ? "Greet" : "Idle" });
  const join = (spot, act) => {
    const id = number++, style = approved("student", id);
    const group = new T.Group();
    group.visible = false;
    scene.add(group);
    people.push({ id, style, group, act, spot, state: "away", retry: 0 });
  };
  seeded(4471, () => {
    for (const [name, a, b, off, count] of WALKS) {
      const line = walk(name, a, b, off), lively = range(1.02, 1.32), start = range(0, 0.9);
      // Those who walk together keep to the slower one's step.
      const pace = lively * Math.min(...Array.from({ length: count }, (_, n) => folkOf(number + n)?.pace ?? 1));
      let total = 0;
      const marks = line.map((p, i) => (i ? (total += hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1])) : 0));
      for (let n = 0; n < count; n++) {
        const spot = { x: line[0][0], z: line[0][1], yaw: 0 };
        // A there-and-back walk with a pause at each end, worked out from the clock alone.
        const rest = 9, lap = 2 * (total / pace + rest), beside = n ? 0.85 : 0;
        join(spot, (t) => {
          let k = (t + start * lap) % lap, back = false;
          if (k > lap / 2) { k -= lap / 2; back = true; }
          const gone = Math.min(total, k * pace), s = back ? total - gone : gone;
          let i = 1;
          while (i < marks.length - 1 && marks[i] < s) i++;
          const [ax, az] = line[i - 1], [bx, bz] = line[i], l = marks[i] - marks[i - 1] || 1, f = (s - marks[i - 1]) / l, e = back ? -1 : 1;
          const yaw = Math.atan2((bx - ax) * e, (bz - az) * e);
          spot.x = ax + (bx - ax) * f + cos(yaw) * beside * e;
          spot.z = az + (bz - az) * f - sin(yaw) * beside * e;
          spot.want = yaw;
          return { moving: gone < total, pace };
        });
      }
    }
    for (const [x, z, count] of KNOTS)
      for (let n = 0; n < count; n++) {
        const a = (n / count) * 2 * PI + range(0, 0.6), r = 0.62 + 0.12 * count, phase = range(0, 40);
        join({ x: x + sin(a) * r, z: z + cos(a) * r, yaw: a + PI, want: a + PI }, linger(phase));
      }
    // Two thirds of the seats are taken.
    seats.forEach((s, i) => { if (i % 3 !== 2) join({ ...s, want: s.yaw }, () => ({ moving: false, seated: true })); });
    // Shopkeepers look out for custom beside their doors.
    for (const door of doors) { while (number % 4) number++; join({ ...door, want: door.yaw }, linger(range(0, 40))); }
  });
  // No more than this many join in one frame, so an approach never stutters.
  const VOICE = ["shopkeeper", "granny", "villager"];
  let word = 3;
  return (dt, p, t) => {
    let admitted = 0;
    const close = [];
    const near = hypot(p.x + 860, p.z + 90) < 330, late = p.hour < 6 || p.hour > 23;
    for (const person of people) {
      if (!near) { person.group.visible = false; continue; }
      const { spot, group, style, id } = person, now = person.act(t);
      const d = hypot(spot.x - p.x, spot.z - p.z, max(0, p.y - 40));
      if (person.state === "away" && d < 120 && t >= person.retry) {
        person.state = "called";
        loadVillagers().then((create) => { person.create = create; }).catch(() => { person.state = "away"; person.retry = t + 8; });
      }
      if (person.create && !person.student && !admitted) {
        admitted++;
        person.student = person.create(id, style, false);
        // Every fifth of those who walk about is carrying something home.
        person.load = !now.seated && now.pace && id % 5 === 0;
        person.student.habit = person.load ? null : now.seated ? (id % 3 ? null : "read") : id % 4 === 3 || id % 7 === 2 ? "books" : null;
        group.add(person.student.actor);
        person.student.pose(0, false, false, 0, 1, "Idle");
        // They are taught to sit 0.455 m high. The inn's benches are a hair lower.
        if (now.seated) person.drop = 0.449 - 0.455 * person.student.actor.scale.y;
      }
      group.visible = !!person.student && d < (now.seated ? 60 : 85) && !(late && id % 5);
      if (!group.visible) continue;
      let turn = ((spot.want - spot.yaw + PI) % (2 * PI)) - PI;
      if (turn < -PI) turn += 2 * PI;
      spot.yaw += turn * Math.min(1, dt * 5);
      group.position.set(spot.x, ground(spot.x, spot.z) + 0.004 + (person.drop ?? 0), spot.z);
      group.rotation.y = spot.yaw;
      const chat = (t + id * 5) % 17 < 8 || t < (person.says ?? 0);
      if (d < 12 && !now.moving) close.push(person);
      // After dark some of them bring a lantern.
      const lamp = now.pace && !person.load && id % 3 === 1 && (p.hour < 6.7 || p.hour > 18.3);
      const clip = now.seated ? (chat ? "Sit talk" : "Sit") : person.load ? (now.moving ? "Carry" : "Hold") : lamp ? (now.moving ? "Lantern walk" : "Lantern") : now.clip === "Idle" ? (chat ? "Talk" : listening(t, id)) : now.clip;
      person.student.pose(dt, now.moving, false, t + id, now.pace ?? 1, clip);
    }
    // A few words from whoever is nearest, one at a time.
    if (close.length && t > word) {
      const q = close[Math.floor(Math.random() * close.length)], who = VOICE[q.id % 4] ?? voiceOf(q.id), { spot } = q;
      const said = speak(who, "chat", { x: spot.x, y: ground(spot.x, spot.z) + 1.5, z: spot.z });
      word = t + (said?.long ?? 2) + 1.6 + Math.random() * 3.5; q.says = t + (said?.long ?? 0);
    }
  };
}
