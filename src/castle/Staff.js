// The people who run the school. Each is cast from one of the modelled grown-ups and
// dressed in colours of their own.
import * as T from "three";
import { clock } from "../kit";
import { unbound } from "../air";
import { loadPerson, loadHat } from "../people";
import { speak, linesOf } from "../voices";
import { talkOver, work, apply } from "./Lessons";

const { hypot, atan2, exp, PI, min } = Math;
// file, height, cloth colour (and how much of it), hat colour, what they teach and what they say.
export const STAFF = {
  marrowby: { name: "Headmistress Isolde Marrowby", file: "headmistress", scale: 1, eyes: "grey", says: ["“Welcome. The castle has been expecting you.”", "“If a door will not open, try being polite to it.”"] },
  wrenfield: { shows: "charm", name: "Professor Tobias Wrenfield", file: "charmwright", scale: 1, eyes: "hazel", says: ["“Lightly! A charm is a nudge, not a shove.”", "“Whose cushion is that on the ceiling?”"] },
  ashgrove: { shows: "charm", name: "Professor Corvin Ashgrove", file: "potioneer", scale: 1.02, eyes: "grey", says: ["“Think of what it wants to be. Then insist.”", "“That teapot still has a tail. Again.”"] },
  thackery: { name: "Professor Oona Thackery", file: "herbwife", scale: 1, eyes: "grey", says: ["“Stir until it sings, dears, and no longer.”", "“Never taste anything that winks at you.”"] },
  brandt: { shows: "duel", name: "Professor Casimir Brandt", file: "duellist", scale: 1, eyes: "blue", says: ["“Shield first. Clever things second.”", "“The dummy hits back. That is the lesson.”"] },
  penhallow: { name: "Professor Edmund Penhallow", file: "monk", scale: 1, eyes: "grey", says: ["“Eleven hundred years, and nobody has ever taken notes.”", "“That was the third goblin treaty. Or the fourth.”"] },
  mossop: { name: "Professor Hettie Mossop", file: "gardener", scale: 1, eyes: "brown", says: ["“Mind the creeper. It is only being friendly.”", "“Talk to them. They gossip terribly.”"] },
  okonjo: { name: "Professor Adaeze Quillon", file: "runemistress", scale: 1, eyes: "brown", says: ["“Seven is never just seven.”", "“Carry the rune, not the one.”"] },
  larkspur: { name: "Professor Rufus Larkspur", file: "stargazer", scale: 1.02, eyes: "blue", says: ["“Look up. It is the only homework I set.”", "“The comet is late again. So are you.”"] },
  vesper: { name: "Professor Sabine Vesper", file: "seer", scale: 1, eyes: "blue", says: ["“I knew you would come. I wrote it down.”", "“The tea leaves say: more tea.”"] },
  galloway: { name: "Coach Fern Galloway", file: "player2", scale: 1.03, eyes: "green", says: ["“Heels down, chin up, and ask the broom nicely!”", "“Three hoops, then you may show off.”"] },
  grubb: { name: "Mr Silas Grubb, the caretaker", file: "shopkeeper", scale: 0.95, coat: 0x4c443a, eyes: "grey", says: ["“Wipe your feet. Then wipe them again.”", "“If you see Peeves, tell him I want my spoons back.”"] },
  rosmerta: { name: "Madam Rosmerta", file: "rosmerta", scale: 1, eyes: "hazel", says: ["“Welcome to the Three Broomsticks, love.”"] },
  flume: { name: "Ambrosius Flume", file: "shopkeeper", scale: 0.98, coat: 0x2c6a5a, eyes: "blue", says: ["“Welcome to Honeydukes! Do try the fudge.”"] },
  zonko: { name: "The joke seller", file: "charmwright", scale: 0.98, eyes: "green", says: ["“Welcome to Zonko’s! Nothing here is safe.”"] },
  quillfeather: { name: "Miss Araminta Quillfeather", file: "runemistress", scale: 1, eyes: "brown", says: ["“Good day. Quills on the left, ink on the right.”"] },
  bange: { name: "Mr Banges", file: "stargazer", scale: 1, eyes: "grey", says: ["“If it’s broken, I didn’t sell it to you.”"] },
  tuck: { name: "Mrs Philippa Tuck", file: "seer", scale: 1, eyes: "blue", says: ["“Arms out, let me look at you.”"] },
  wickens: { name: "Miss Juniper Wickens", file: "gardener", scale: 1, eyes: "brown", says: ["“Is it near, far, or abroad?”"] },
  puddifoot: { name: "Madam Puddifoot", file: "granny", scale: 1, coat: 0xb0527a, eyes: "blue", says: ["“Come in, my dears! A table for two?”"] },
  aberforth: { name: "Aberforth", file: "aberforth", scale: 1, eyes: "blue", says: ["“What?”"] },
  inkpen: { name: "Miss Dorothea Inkpen, the librarian", file: "villager", scale: 0.98, coat: 0x3a4a3c, eyes: "blue", says: ["“Whisper. Some of the books are asleep.”", "“Due back on Thursday. Which Thursday is on the card.”"] },
  // Diagon Alley.
  tom: { name: "Tom, the landlord", file: "landlord", scale: 1, eyes: "hazel", says: ["“Welcome to the Leaky Cauldron.”"] },
  ollivander: { name: "Mr Ollivander", file: "wandmaker", scale: 0.98, eyes: "grey", says: ["“I wondered when I should be seeing you.”"] },
  blotts: { name: "The bookseller", file: "clerk", scale: 0.98, eyes: "brown", says: ["“Welcome to Flourish and Blotts!”"] },
  malkin: { name: "Madam Malkin", file: "seamstress", scale: 0.97, eyes: "green", says: ["“Hogwarts, dear?”"] },
  eeylop: { name: "The owl keeper", file: "herbwife", scale: 1, coat: 0x4a4a44, eyes: "hazel", says: ["“Softly, please.”"] },
  scales: { name: "The witch at the Menagerie", file: "witchmother", scale: 1, coat: 0x2a2a2c, eyes: "brown", says: ["“If it’s humming, it’s happy.”"] },
  keen: { name: "The broom seller", file: "player1", scale: 1, eyes: "blue", says: ["“Yes. That’s the one.”"] },
  slug: { name: "Mr Jiggers", file: "potioneer", scale: 0.97, coat: 0x3f4a2c, eyes: "hazel", says: ["“What are you brewing?”"] },
  potage: { name: "Madam Potage’s nephew", file: "shopkeeper", scale: 1.02, coat: 0x6a4028, eyes: "brown", says: ["“Self-stirring, or do you like the exercise?”"] },
  fortescue: { name: "Florean Fortescue", file: "parlourman", scale: 1, eyes: "brown", says: ["“Good day! Sit in the sun.”"] },
  japes: { name: "Mr Japes", file: "charmwright", scale: 0.97, coat: 0xa8701c, eyes: "blue", says: ["“Stand back a bit. A bit more.”"] },
  fred: { name: "Fred", file: "twin", scale: 1, eyes: "brown", says: ["“Touch everything!”"] },
  george: { name: "George", file: "twin", scale: 1, jumper: 0x24406e, eyes: "brown", says: ["“Looking for trouble? Aisle three.”"] },
  borgin: { name: "Mr Borgin", file: "dealer", scale: 0.97, eyes: "brown", says: ["“Can I help you? No? Then do not touch.”"] },
  // The Burrow.
  molly: { name: "Mrs Weasley", file: "molly", scale: 1, rests: true, eyes: "brown", says: ["“You look half starved, dear.”"] },
  arthur: { name: "Mr Weasley", file: "arthur", scale: 1, eyes: "blue", says: ["“Tell me, how does a plug work?”"] },
  ron: { name: "Ron", file: "ron", scale: 1, eyes: "blue", says: ["“It’s a bit small.”"] },
  ginny: { name: "Ginny", file: "ginny", scale: 1, eyes: "brown", says: ["“Shh. Good bit.”"] },
  percy: { name: "Percy", file: "percy", scale: 1, eyes: "blue", says: ["“Some of us are working.”"] },
  bill: { name: "Bill", file: "bill", scale: 1, rests: true, eyes: "blue", says: ["“Mum’s in full swing.”"] },
  griphook: { name: "Griphook", file: "goblin", scale: 0.67, coat: 0x6a1c1c, much: 0.5, eyes: "hazel", says: ["“You have your key, I suppose?”"] },
  ...Object.fromEntries([[0x24262c, 0.98], [0x243a2c, 0.96], [0x4a1a1e, 1], [0x26304a, 0.97]].map(([coat, scale], i) => ["clerk" + (i + 1), { name: "The goblin at the desk", file: "goblin", scale, coat, much: 0.6, eyes: ["hazel", "brown", "grey", "brown"][i], says: ["“Next.”"] }])),
  teller: { name: "The goblin at the counter", file: "goblin", scale: 0.65, eyes: "brown", says: ["“Next.”"] },
};

const dressed = new Map();
function dress(actor, id, { coat, much = 0.86, navy, ginger, jumper }) {
  const cloth = new T.Color(coat ?? jumper);
  actor.traverse((o) => {
    if (!/^Body\d/.test(o.name)) return;
    if (!dressed.has(id)) {
      // What it did before the sky took it over: the sky will take over this one too, and doing it twice breaks it.
      const was = o.material, m = was.clone(), [first, key] = unbound.get(was) ?? [was.onBeforeCompile, was.customProgramCacheKey()];
      m.onBeforeCompile = (s) => {
        first(s);
        s.uniforms.own_ = { value: cloth };
        // Everything that is neither skin nor hair. Bright trim keeps its own colour.
        s.fragmentShader = "uniform vec3 own_;\n" + s.fragmentShader.replace("diffuseColor.rgb=c_;", jumper ? `// A red jumper, in another wool.
 c_=mix(c_,own_*(.25+l_*8.),smoothstep(.15,.09,diffuseColor.g/max(.002,diffuseColor.r))*step(.4,vRest.y)*step(vRest.y,lips_.y-.05));
 diffuseColor.rgb=c_;` : `float k_=(1.-step(.5,vDye.b))*(1.-step(.5,vDye.g))*(1.-smoothstep(.02,.4,min(vDye.r,vDye.a)))*smoothstep(.55,.3,l_)*step(.12,vRest.y);${navy ? "k_=max(k_,step(diffuseColor.r*1.12,diffuseColor.b)*smoothstep(.16,.1,l_)*step(vRest.y,lips_.y-.06)*step(.12,vRest.y));" : ""}
 c_=mix(c_,own_*(.4+l_*5.),k_*${much.toFixed(2)});${ginger ? "\n // White hair, dyed.\n c_=mix(c_,vec3(.62,.17,.04)*(.18+l_*1.25),step(.5,vDye.g)*(1.-smoothstep(.1,.18,warm_))*smoothstep(.1,.3,l_));" : ""}
 diffuseColor.rgb=c_;`);
      };
      m.customProgramCacheKey = () => key + " staff " + much + (jumper ? " jumper" : "") + (navy ? " navy" : "") + (ginger ? " ginger" : "");
      dressed.set(id, m);
    }
    o.material = dressed.get(id);
  });
}
let number = 300;
export async function member(id) {
  const s = STAFF[id], [make, hat] = await Promise.all([loadPerson(s.file), s.hat ? loadHat() : null]);
  const person = make(number += 7, { house: "Gryffindor", hair: s.hair ?? 0, skin: s.skin ?? 0, eyes: s.eyes, scale: s.scale });
  person.actor.name = s.name;
  person.voice = id; person.title = s.name;
  if (s.coat || s.jumper) dress(person.actor, id, s);
  if (hat) hat(person, ...s.hat);
  return person;
}

// Puts someone in a room. `sit` is the height of the seat above y. `teach`: they have a class,
// and walk up and down before it as they talk.
export function post(room, id, { x, y, z, yaw, sit = 0, reach = 3.6, teach = 0 }) {
  const who = STAFF[id], home = z;
  let person, state = 0, retry = 0, spoke = -99, line = 0, face = yaw, admit = room.admit, until = -9, goal = z, rest = 6;
  const chair = { x, y, z }, talk = teach ? talkOver(room, id, who.name, chair, () => who.says[line++ % who.says.length].slice(1, -1)) : null;
  room.updates.push((dt, p) => {
    const t = clock.value;
    talk?.update(p);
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
    if (!teach && near && t - spoke > 25) {
      spoke = t;
      const said = speak(id, linesOf(id, "talk") && line % 2 ? "talk" : "hello", { x, y: y + 1.5, z });
      line++; until = t + (said?.long ?? 5);
      room.say = `${who.name}  ·  ${said ? "“" + said.text + "”" : who.says[line % who.says.length]}`;
    }
    const talking = talk ? talk.speaking : near ? t < until : (t + x) % 17 < 9;
    // Hands in pockets, or on hips, hold no books.
    person.habit = !sit && !near && !who.rests && (teach ? !who.shows && !talking : (t + x) % 29 < 16) ? "read" : teach && !who.shows ? "books" : null;
    if (sit) return person.pose(dt, false, false, t, 1, talking ? "Sit talk" : "Sit");
    // Up and down the platform between one thought and the next.
    let moving = false;
    if (teach) {
      if ((rest -= dt) < 0) { goal = home + (Math.random() * 2 - 1) * teach; rest = 9 + Math.random() * 9; }
      const left = goal - z; moving = Math.abs(left) > 0.05 && !(near && d < 1.6);
      if (moving) { z += Math.sign(left) * min(Math.abs(left), dt * 0.72); person.actor.position.z = z; chair.z = z; }
    }
    let turn = (moving ? (goal > z ? 0 : PI) : near ? atan2(p.x - x, p.z - z) : yaw) - face;
    turn -= 2 * PI * Math.round(turn / (2 * PI));
    face += turn * (1 - exp(-min(0.1, dt) * (moving ? 5 : 3)));
    person.actor.rotation.y = face;
    person.pose(dt, moving, !near && !teach, t, moving ? 0.72 : 1, moving ? "Formal" : near || teach ? (talking ? "Talk" : "Idle") : talking ? "Talk" : !who.rests && !person.habit && (t + z) % 37 < 20 ? "Fold" : undefined);
    // Some show as well as tell.
    if (teach && !moving && who.shows) apply(person, work(who.shows, 3, t, false), dt);
  });
}
