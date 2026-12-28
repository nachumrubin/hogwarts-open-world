// What people say. The lines were recorded for this game by tools/voices, one file for
// each speaker. Anyone may call speak(); src/audio.js plays whatever is near enough.
import index from "./voices.json";
export const queue = [];
const last = new Map();
// Returns the words and how long they take, whether or not the sound is on.
export function speak(who, kind, { x, y, z }, loud = 1, pick) {
  const list = index[who]?.[kind];
  if (!list?.length) return null;
  const key = who + kind, i = pick ?? ((last.get(key) ?? Math.floor(Math.random() * list.length)) + 1) % list.length;
  last.set(key, i);
  const [start, long, text] = list[i];
  if (queue.length < 6) queue.push({ who, start, long, x, y, z, loud });
  return { text, long };
}
export const linesOf = (who, kind) => index[who]?.[kind]?.length ?? 0;
