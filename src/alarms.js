// What the animals of the open country and the forest take fright at, besides you: a lit wand,
// a burning tree, a tumble out of the sky. Whoever makes the noise adds it, with how far it is felt.
export const alarms = { light: 0, list: [] };
export function alarm(x, z, r, long = 1.5) { const a = { x, z, r, left: long }; alarms.list.push(a); return a; }
export function hush(dt) { for (let i = alarms.list.length; i--;) if ((alarms.list[i].left -= dt) <= 0) alarms.list.splice(i, 1); }
