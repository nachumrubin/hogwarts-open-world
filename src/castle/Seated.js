// Pupils at the house tables and teachers on the platform.
import * as T from "three";
import { clock } from "../kit";
import { loadPeople } from "../students";
import { level } from "./Frame";
import { TABLES } from "./GreatHall";
import { post } from "./Staff";

const { PI, sin } = Math, F = level(0);
const seats = {
  "Great Hall": () => {
    // Little groups that face each other over the table, nearer the platform than the door.
    const list = [], at = { Gryffindor: [-242, -243.3, -254], Hufflepuff: [-248, -262.4], Ravenclaw: [-244.4, -256, -257.2], Slytherin: [-250, -240.6] };
    let id = 40;
    TABLES.forEach(([house, z]) => at[house].forEach((x, i) => { for (const s of i % 2 ? [1] : [-1, 1]) list.push({ id: id += 3, house, x: x + s * 0.12, y: F, z: z + s * 1.0, yaw: s < 0 ? 0 : PI }); }));
    return list;
  },
};
// The high table: the headmistress in the middle, the staff on either side.
const HIGH = ["larkspur", "mossop", "brandt", "ashgrove", "marrowby", "wrenfield", "thackery", "penhallow", "okonjo"];
export function highTable(room) { HIGH.forEach((id, i) => post(room, id, { x: -225.72, y: F + 0.55, z: -165 + (i - 4) * 1.5, yaw: -PI / 2, sit: 0.475, reach: 4 })); }
export function seat(room, admit) {
  const list = seats[room.name]?.() ?? room.sit;
  if (!list?.length) return;
  let asked = false, retry = 0;
  const poses = [];
  room.updates.push((dt) => {
    for (const f of poses) f(dt);
    if (asked || clock.value < retry) return;
    asked = true;
    loadPeople().then((create) => {
      // One in each frame, so that nobody arrives with a jolt.
      const next = () => {
        const s = list.shift();
        if (!s) return;
        const { actor, pose } = create(s.id, { house: s.house, height: 1.6 + 0.03 * (s.id % 4) }, s.prof);
        actor.position.set(s.x, s.y + 0.475 - 0.455 * actor.scale.y, s.z);
        actor.rotation.y = s.yaw;
        room.group.add(actor);
        admit(actor);
        // They talk by turns across the table.
        poses.push((d) => pose(d, false, false, clock.value, 1, sin(clock.value * 0.31 + s.id * 1.7) > 0.25 ? "Sit talk" : "Sit"));
        requestAnimationFrame(next);
      };
      next();
    }).catch((error) => { asked = false; retry = clock.value + 8; console.warn("Diners unavailable", error); });
  });
}
// A soft dark patch under the visitor, where there is no sun to throw a shadow.
export function patch() {
  const o = new T.Mesh(new T.PlaneGeometry(1.25, 1.25).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 q;uniform float k;void main(){float d=length(q);gl_FragColor=vec4(0.,0.,0.,k*.62*pow(max(0.,1.-d),1.4));}" }));
  o.name = "Footing";
  o.renderOrder = 1;
  return o;
}
