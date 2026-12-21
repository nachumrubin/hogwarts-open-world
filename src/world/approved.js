// Only opted-in project presets shipped with a world build may affect gameplay.
const presets = new Map();
export function register(collection) {
  for (const entry of Object.values(collection)) {
    if (entry.version !== 1 || !entry.record?.approved || !entry.p) continue;
    presets.set(entry.id, [entry.p, ...entry.looks.map((v) => v.p)]);
  }
}
export function approved(id, index = 0) {
  const list = presets.get(id);
  return list?.[Math.abs(Math.round(index)) % list.length];
}
export const houseColors = ["#9b2830", "#d5a337", "#26477a", "#24614f"];
export const houses = ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"];
