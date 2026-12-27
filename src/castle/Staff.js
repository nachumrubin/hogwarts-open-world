// The people who run the school. Each is cast from one of the modelled grown-ups and
// dressed in colours of their own.
import * as T from "three";
import { clock } from "../kit";
import { loadPerson, loadHat } from "../people";

const { hypot, atan2, exp, PI, min } = Math;
// file, height, cloth colour (and how much of it), hat colour, what they teach and what they say.
export const STAFF = {
  marrowby: { name: "Headmistress Isolde Marrowby", file: "ghost2", scale: 1, coat: 0x4a2348, eyes: "grey", says: ["“Welcome. The castle has been expecting you.”", "“If a door will not open, try being polite to it.”"] },
  wrenfield: { name: "Professor Tobias Wrenfield", file: "teacher2", scale: 0.93, coat: 0x9a5a1e, eyes: "hazel", says: ["“Lightly! A charm is a nudge, not a shove.”", "“Whose cushion is that on the ceiling?”"] },
  ashgrove: { name: "Professor Linnea Ashgrove", file: "teacher1", scale: 1.03, coat: 0x2c5a5c, eyes: "green", says: ["“Think of what it wants to be, then ask.”", "“That teapot still has a tail.”"] },
  thackery: { name: "Professor Oona Thackery", file: "granny", scale: 1, coat: 0x8a3b24, eyes: "brown", hat: [0xffffff, [0.152, -0.02, 1.1, 0.16]], says: ["“Stir until it sings, dears, and no longer.”", "“Never taste anything that winks at you.”"] },
  brandt: { name: "Professor Casimir Brandt", file: "shopkeeper", scale: 1.05, coat: 0x34465e, eyes: "blue", says: ["“Shield first. Clever things second.”", "“The dummy hits back. That is the lesson.”"] },
  penhallow: { name: "Professor Edmund Penhallow", file: "ghost1", scale: 0.97, coat: 0x6b5a34, eyes: "brown", says: ["“Eleven hundred years, and nobody has ever taken notes.”", "“That was the third goblin treaty. Or the fourth.”"] },
  mossop: { name: "Professor Hettie Mossop", file: "granny", scale: 0.95, coat: 0x4b6a2c, eyes: "green", hat: [0x8aa384, [0.152, -0.02, 1.1, 0.16]], says: ["“Mind the creeper. It is only being friendly.”", "“Talk to them. They gossip terribly.”"] },
  okonjo: { name: "Professor Adaeze Quillon", file: "villager", scale: 1.02, coat: 0x7a2f52, skin: 4, eyes: "brown", says: ["“Seven is never just seven.”", "“Carry the rune, not the one.”"] },
  larkspur: { name: "Professor Rufus Larkspur", file: "teacher2", scale: 1.04, coat: 0x26305e, skin: 2, eyes: "brown", hat: [0x7d899c, [0.156, 0.004, 1.02, 0.1]], says: ["“Look up. It is the only homework I set.”", "“The comet is late again. So are you.”"] },
  vesper: { name: "Professor Sabine Vesper", file: "teacher1", scale: 0.97, coat: 0x6d4a7a, skin: 5, eyes: "hazel", says: ["“I knew you would come. I wrote it down.”", "“The tea leaves say: more tea.”"] },
  galloway: { name: "Coach Fern Galloway", file: "player2", scale: 1.03, eyes: "green", says: ["“Heels down, chin up, and ask the broom nicely!”", "“Three hoops, then you may show off.”"] },
  grubb: { name: "Mr Silas Grubb, the caretaker", file: "shopkeeper", scale: 0.95, coat: 0x4c443a, eyes: "grey", says: ["“Wipe your feet. Then wipe them again.”", "“If you see Clatter, tell him I want my bucket back.”"] },
  inkpen: { name: "Miss Dorothea Inkpen, the librarian", file: "villager", scale: 0.98, coat: 0x3a4a3c, eyes: "blue", says: ["“Whisper. Some of the books are asleep.”", "“Due back on Thursday. Which Thursday is on the card.”"] },
};

const dressed = new Map();
function dress(actor, id, { coat, much = 0.86 }) {
  const cloth = new T.Color(coat);
  actor.traverse((o) => {
    if (!/^Body\d/.test(o.name)) return;
    if (!dressed.has(id)) {
      const was = o.material, m = was.clone();
      m.onBeforeCompile = (s) => {
        was.onBeforeCompile(s);
        s.uniforms.own_ = { value: cloth };
        // Everything that is neither skin nor hair. Bright trim keeps its own colour.
        s.fragmentShader = "uniform vec3 own_;\n" + s.fragmentShader.replace("diffuseColor.rgb=c_;", `float k_=(1.-step(.5,vDye.b))*(1.-step(.5,vDye.g))*(1.-smoothstep(.02,.4,min(vDye.r,vDye.a)))*smoothstep(.55,.3,l_)*step(.12,vRest.y);
 c_=mix(c_,own_*(.4+l_*5.),k_*${much.toFixed(2)});
 diffuseColor.rgb=c_;`);
      };
      m.customProgramCacheKey = () => was.customProgramCacheKey() + " staff " + much;
      dressed.set(id, m);
    }
    o.material = dressed.get(id);
  });
}
let number = 300;
export async function member(id) {
  const s = STAFF[id], [make, hat] = await Promise.all([loadPerson(s.file), s.hat ? loadHat() : null]);
  const person = make(number += 7, { house: "Gryffindor", hair: 0, skin: s.skin ?? 0, eyes: s.eyes, scale: s.scale });
  person.actor.name = s.name;
  if (s.coat) dress(person.actor, id, s);
  if (hat) hat(person, ...s.hat);
  return person;
}

// Puts someone in a room. `sit` is the height of the seat above y.
export function post(room, id, { x, y, z, yaw, sit = 0, reach = 3.6 }) {
  const who = STAFF[id];
  let person, state = 0, retry = 0, spoke = -99, line = 0, face = yaw, admit = room.admit;
  room.updates.push((dt, p) => {
    const t = clock.value;
    if (!person) {
      if (state || t < retry) return;
      state = 1;
      member(id).then((made) => {
        made.actor.position.set(x, sit ? y + sit - 0.455 * made.actor.scale.y : y, z);
        made.actor.rotation.y = yaw;
        room.group.add(made.actor);
        (room.admit ?? admit)?.(made.actor);
        person = made;
      }).catch((e) => { state = 0; retry = t + 8; console.warn("Nobody came", id, e); });
      return;
    }
    const d = hypot(p.x - x, p.z - z), near = d < reach && Math.abs(p.y - 1.72 - y) < 1.6;
    if (near && t - spoke > 25) { spoke = t; room.say = `${who.name}  ·  ${who.says[line++ % who.says.length]}`; }
    const talking = near ? t - spoke < 6 : (t + x) % 17 < 9;
    if (sit) return person.pose(dt, false, false, t, 1, talking ? "Sit talk" : "Sit");
    let turn = (near ? atan2(p.x - x, p.z - z) : yaw) - face;
    turn -= 2 * PI * Math.round(turn / (2 * PI));
    face += turn * (1 - exp(-min(0.1, dt) * 3));
    person.actor.rotation.y = face;
    person.pose(dt, false, !near, t, 1, near ? (talking ? "Talk" : "Idle") : talking ? "Talk" : undefined);
  });
}
