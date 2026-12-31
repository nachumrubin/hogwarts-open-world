// Pupils at the house tables and teachers on the platform.
import * as T from "three";
import { clock } from "../kit";
import { loadPeople, voiceOf } from "../students";
import { speak } from "../voices";
import { WORK, work, apply } from "./Lessons";
import { level } from "./Frame";
import { TABLES } from "./GreatHall";
import { post } from "./Staff";
import { light } from "../light";

const { PI, sin } = Math, F = level(0);
const seats = {
  "Great Hall": () => {
    // Little groups that face each other over the table, nearer the platform than the door.
    const list = [], at = { Gryffindor: [-240.6, -242, -243.3, -254, -255.6], Hufflepuff: [-241, -248, -249.4, -262.4], Ravenclaw: [-238.6, -244.4, -256, -257.2], Slytherin: [-239.2, -240.6, -250, -251.5] };
    let id = 40;
    TABLES.forEach(([house, z]) => at[house].forEach((x, i) => { for (const s of i % 2 ? [1] : [-1, 1]) list.push({ id: id += 3, house, x: x + s * 0.12, y: F, z: z + s * 1.0, yaw: s < 0 ? 0 : PI }); }));
    return list;
  },
};
// The high table: the headmistress in the middle, the staff on either side.
const HIGH = ["larkspur", "mossop", "brandt", "ashgrove", "marrowby", "wrenfield", "thackery", "penhallow", "okonjo"];
export function highTable(room) { HIGH.forEach((id, i) => post(room, id, { x: -225.72, y: F + 0.55, z: -165 + (i - 4) * 1.5, yaw: -PI / 2, sit: 0.475, reach: 4 })); }
export function seat(room, admit) {
  const kind = WORK[room.name], list = [...(seats[room.name]?.() ?? room.sit ?? [])];
  if (!list.length) return;
  room.pupils = list.slice();
  let asked = false, retry = 0, word = 3, seen = -99;
  const poses = [], here = new T.Vector3();
  room.updates.push((dt, p) => {
    const t = clock.value;
    for (const f of poses) f(dt, p);
    // Snatches of talk from whoever is closest.
    if (t - seen > 20) word = t + 2 + Math.random() * 3;
    seen = t;
    if (!kind && t > word && room.pupils.length) {
      const near = room.pupils.map((s) => [Math.hypot(s.x - p.x, s.y + 1.5 - p.y, s.z - p.z), s]).filter((q) => q[0] < 11).sort((a, b) => a[0] - b[0]);
      word = t + 2.2 + Math.random() * 4;
      if (near.length) { const [, s] = near[Math.floor(Math.random() * Math.min(5, near.length))]; const said = speak(voiceOf(s.id), "chat", here.set(s.x, s.y + 1.2, s.z), 0.85); if (said) { s.says = t + said.long; word += said.long; } }
    }
    if (asked || t < retry) return;
    asked = true;
    loadPeople().then((create) => {
      // One in each frame, so that nobody arrives with a jolt.
      const next = () => {
        const s = list.shift();
        if (!s) return;
        const person = create(s.id, { house: s.house, height: 1.6 + 0.03 * (s.id % 4) }, s.prof), { actor, pose } = person;
        const down = s.stand ? 0 : 0.475 - 0.455 * actor.scale.y;
        actor.position.set(s.x, s.y + down, s.z);
        actor.rotation.y = s.yaw;
        room.group.add(actor);
        admit(actor);
        const task = s.work ?? kind;
        // In their own time some read, and some have an essay due.
        const eats = room.name === "Great Hall" || room.drinks; if (!task) person.habit = s.stand ? ["read", "books", null][s.id % 3] : eats ? (s.id % 5 === 0 ? "read" : null) : ["read", null, "read"][s.id % 3];
        let act = null, path = s.late ? { was: -99 } : null;
        poses.push((d, p) => {
          const t = clock.value;
          if (path && late(path, s, person, d, t, down)) return;
          if (task) { act = work(task, s.id, t, !s.stand); pose(d, false, false, t, 1, act.clip); return apply(person, act, d); }
          // They talk by turns across the table, eat, and drink.
          const talks = t < (s.says ?? 0) || sin(t * 0.31 + s.id * 1.7) > 0.35, bite = (t * 0.23 + s.id * 0.37) % 1;
          if (s.stand) return pose(d, false, false, t + s.id, 1, t < (s.says ?? 0) ? "Talk" : "Idle");
          pose(d, false, false, t, 1, talks ? "Sit talk" : "Sit");
          if (person.hex || person.habit) return;
          if ((room.name === "Great Hall" || (room.drinks && !s.stand)) && !talks && bite < 0.42) { const k = sin((bite / 0.42) * PI); person.reach(-1, -0.12 + 0.08 * k, 0.86 + 0.3 * k ** 2, 0.42 - 0.2 * k ** 2, Math.min(1, k * 3), 0.2); }
        });
        requestAnimationFrame(next);
      };
      next();
    }).catch((error) => { asked = false; retry = clock.value + 8; console.warn("Diners unavailable", error); });
  });
  // Somebody is always late: in at the door, down the aisle at a run, and into the last seat.
  function late(way, s, person, dt, t, down) {
    const { actor } = person;
    if (t - way.was > 20) { way.start = t + 7 + Math.random() * 6; way.done = false; actor.visible = false; way.leg = 0; actor.position.set(s.late[0][0], s.y, s.late[0][1]); }
    way.was = t;
    if (way.done) return false;
    if (t < way.start) return true;
    if (!actor.visible) { actor.visible = true; speak("boy", "ask", here.set(s.late[0][0], s.y + 1.4, s.late[0][1]), 1, 0); }
    const goal = s.late[way.leg + 1];
    if (!goal) { way.done = true; actor.position.set(s.x, s.y + down, s.z); actor.rotation.y = s.yaw; return false; }
    const dx = goal[0] - actor.position.x, dz = goal[1] - actor.position.z, d = Math.hypot(dx, dz), pace = way.leg < s.late.length - 2 ? 3.6 : 1.5, step = Math.min(d, pace * dt);
    if (d < 0.08) way.leg++;
    else { actor.position.x += (dx / d) * step; actor.position.z += (dz / d) * step; const a = Math.atan2(dx, dz) - actor.rotation.y; actor.rotation.y += Math.atan2(sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 10)); }
    person.pose(dt, true, false, t, pace, pace > 2 ? "Run" : "Walk");
    return true;
  }
}
// A soft dark patch under the visitor, where there is no sun to throw a shadow.
// The same for everyone else who is on his feet near by, drawn all at once. How dark each is goes in the unused height.
export function patches(stances, n = 20) {
  const own = patch(), o = new T.InstancedMesh(own.geometry, own.material, n), m = new T.Matrix4(), at = new T.Vector3(); let looked = -9;
  o.material.vertexShader = "varying vec2 q;varying float k;void main(){q=uv*2.-1.;k=instanceMatrix[1][1];gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}";
  o.material.fragmentShader = o.material.fragmentShader.replace("uniform float k", "varying float k");
  o.name = "Footings"; o.renderOrder = 1; o.frustumCulled = false; o.count = 0;
  o.follow = (t) => {
    let c = 0;
    // Whoever is behind a wall has not been looked at lately, and need not be drawn over again for a shadow.
    if (light && t - looked > 0.3) { looked = t; for (const s of stances) if (t - s.t > 0.4 && s.levels[0]?.castShadow) for (const l of s.levels) l.castShadow = false; }
    if (t < looked) looked = t;
    for (const s of stances) {
      if (c === n) break;
      if (s.ghost || s.d > 18 || t - s.t > 0.4 || !s.actor.visible || !s.actor.parent) continue;
      at.setFromMatrixPosition(s.actor.matrixWorld);
      o.setMatrixAt(c++, m.makeScale(0.95, Math.min(1, (18 - s.d) / 5), 0.95).setPosition(at.x, at.y + 0.025, at.z));
    }
    o.count = c; o.instanceMatrix.needsUpdate = true;
  };
  return o;
}
export function patch() {
  const o = new T.Mesh(new T.PlaneGeometry(1.25, 1.25).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 q;uniform float k;void main(){float d=length(q);gl_FragColor=vec4(0.,0.,0.,k*.62*pow(max(0.,1.-d),1.4));}" }));
  o.name = "Footing";
  o.renderOrder = 1;
  return o;
}
