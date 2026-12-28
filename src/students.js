import { loadHat, loadPerson, studentLook as newLook } from "./people";

// Which of the four classmates somebody is, scattered so that neighbours differ.
const slotOf = (number) => (number * 17) % 39;
// Each has a model of their own.
export const voiceOf = (number) => ["girl2", "boy", "girl", "boy2"][slotOf(number) % 4];
const RECAST = { 0: ["girl2", 1.65], 1: ["boy", 1.75], 2: ["girl", 1.65], 3: ["boy2", 1.75] };
// The two teachers keep the hair and skin they were made with.
const TEACHERS = [["teacher2", 1.8, "blue"], ["teacher1", 1.68, "green"]];
export async function loadPeople() {
  const [teachers, ...made] = await Promise.all([Promise.all(TEACHERS.map(([id]) => loadPerson(id))), ...Object.values(RECAST).map(([id]) => loadPerson(id))]);
  const recast = Object.fromEntries(Object.entries(RECAST).map(([slot, [, height]], i) => [slot, (number, style) => made[i](number, newLook(number, style, height))]));
  const teach = (number) => {
    const who = Math.abs(number) % 2;
    const made = teachers[who](number, { eyes: TEACHERS[who][2], house: "Gryffindor", hair: 0, skin: 0, scale: 1 });
    made.actor.name = "Teacher " + number;
    return made;
  };
  return (number, style, professor = false) => (professor ? teach(number) : recast[slotOf(number) % 4](number, style));
}

// Hogsmeade's own people. Each model stands in for many, told apart by the colour
// of their clothes, their skin and their height.
const FOLK = [
  { file: "shopkeeper", coats: [null, 0x3d3733, 0x59624f, 0x8a7c66], skins: [0, 1, 4, 2], eyes: ["hazel", "blue", "brown", "brown"], pace: 0.85, hats: [1], fit: [0.155, 0.004, 1.02, 0.1] },
  { file: "granny", coats: [null, 0x24382c, 0x26344c, 0x4a3a2b], skins: [0, 1, 0, 4], eyes: ["grey", "blue", "green", "brown"], pace: 0.62, hats: [0, 2, 3], fit: [0.152, -0.02, 1.1, 0.16] },
  { file: "villager", coats: [null, 0x47584c, 0x43505f, 0x6a4440], skins: [1, 0, 4, 2], eyes: ["brown", "hazel", "brown", "brown"], pace: 1, hats: [1, 3], fit: [0.16, 0.012, 1.09, 0.1] },
];
// The witch's hat comes in brown, slate, moss and plum.
const FELT = [0xffffff, 0x7d899c, 0x8aa384, 0xa58299];
// Every fourth stroller is a student on a visit, so those side by side always differ.
export const folkOf = (number) => FOLK[number % 4];
export async function loadVillagers() {
  const [students, hat, ...made] = await Promise.all([loadPeople(), loadHat(), ...FOLK.map(({ file }) => loadPerson(file))]);
  return (number, style) => {
    const who = folkOf(number), k = Math.floor(number / 4) % 4;
    if (!who) return students(number, style);
    const person = made[number % 4](number, { house: "Gryffindor", hair: 0, coat: who.coats[k], skin: who.skins[k], eyes: who.eyes[k], scale: 0.96 + ((number * 7) % 9) * 0.01 });
    person.actor.name = "Villager " + number;
    if (who.hats.includes(k)) hat(person, FELT[(k + number) % 4], who.fit);
    return person;
  };
}
