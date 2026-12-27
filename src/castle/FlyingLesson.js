// Flying is taught on the lawn west of the gate, in daylight and dry weather: a line of
// brooms in the grass, one pupil already up, and three hoops for anyone with a broom of their own.
import * as T from "three";
import { scene, clock } from "../kit";
import { height } from "../land";
import { loadPeople } from "../students";
import { member, STAFF } from "./Staff";
import { broom } from "./Broomstick";

const { sin, cos, PI, hypot, atan2 } = Math;
export const LAWN = { x: -372, z: -126 };
export function flyingLesson() {
  const group = new T.Group(), { x, z } = LAWN, g = (a, b) => height(a, b);
  group.name = "Flying lesson"; group.visible = false; scene.add(group);
  const spots = [-1.5, -0.5, 0.5, 1.5].map((i) => [x + i * 2.5, z + 1.4]), brooms = spots.map(([a, b], i) => { const o = broom(); o.position.set(a + 0.75, g(a + 0.75, b) + 0.1, b + 0.1); o.rotation.y = 0.12 * (i - 1.5); group.add(o); return o; });
  const hoops = [[-388, -140, 7], [-362, -146, 10.5], [-346, -131, 8]].map(([a, b, h], i) => {
    const o = new T.Mesh(new T.TorusGeometry(1.9, 0.09, 8, 44), new T.MeshLambertMaterial({ color: [0xd8a02a, 0x3f9a92, 0xc8562f][i], emissive: [0x4a3408, 0x0c302c, 0x401408][i] }));
    o.position.set(a, g(a, b) + h, b); o.rotation.y = [0.9, 1.8, -0.7][i]; o.castShadow = true; group.add(o); return { o, side: 0, won: -99 };
  });
  const people = []; let asked = false, retry = 0, spoke = -99, line = 0, passed = 0;
  function gather() {
    asked = true;
    Promise.all([loadPeople(), member("galloway")]).then(([create, coach]) => {
      coach.actor.position.set(x, g(x, z - 2.6), z - 2.6); group.add(coach.actor); people.push({ who: coach, yaw: 0, coach: true });
      spots.forEach(([a, b], i) => { const who = create(311 + i * 5, { house: ["Hufflepuff", "Gryffindor", "Ravenclaw", "Slytherin"][i], height: 1.6 + 0.03 * i }); who.actor.position.set(a, g(a, b), b); who.actor.rotation.y = PI; group.add(who.actor); people.push({ who, i }); });
    }).catch((e) => { asked = false; retry = clock.value + 8; console.warn("No flying lesson", e); });
  }
  return (dt, p, say) => {
    const d = hypot(p.x - x, p.z - z), t = clock.value;
    group.visible = d < 190 && p.hour > 8.5 && p.hour < 17.5 && p.weather !== "Rain";
    if (!group.visible) return;
    if (!asked && d < 110 && t > retry) gather();
    // One broom after another answers and rises to the hand.
    brooms.forEach((o, i) => { const k = Math.max(0, sin(t * 0.35 + i * 1.6)) ** 2; o.position.y = g(o.position.x, o.position.z) + 0.1 + 0.85 * k + 0.03 * k * sin(t * 4 + i); o.rotation.z = 0.14 * k * sin(t * 2.2 + i); });
    if (d < 70) for (const { who, coach, i } of people) {
      if (coach) { const near = d < 5; who.actor.rotation.y = near ? atan2(p.x - who.actor.position.x, p.z - who.actor.position.z) : 0; who.pose(dt, false, false, t, 1, near || t % 13 < 7 ? "Talk" : "Idle"); if (near && t - spoke > 22 && !p.fly) { spoke = t; say(STAFF.galloway.name + "  ·  " + STAFF.galloway.says[line++ % 2]); } }
      else who.pose(dt, false, (t + i * 9) % 36 < 3, t, 1);
    }
    for (const h of hoops) {
      const { o } = h, a = o.rotation.y, u = (p.x - o.position.x) * sin(a) + (p.z - o.position.z) * cos(a), v = (p.x - o.position.x) * cos(a) - (p.z - o.position.z) * sin(a), side = Math.sign(u);
      if (p.fly && h.side && side !== h.side && Math.abs(u) < 6 && hypot(v, p.y - o.position.y) < 2.1 && t - h.won > 4) { h.won = t; passed++; say(passed % 3 ? `Through the hoop!  ·  ${3 - (passed % 3)} to go` : "All three hoops  ·  “Now you may show off!”"); }
      h.side = side; o.scale.setScalar(1 + 0.18 * Math.max(0, 1 - (t - h.won)));
    }
  };
}
