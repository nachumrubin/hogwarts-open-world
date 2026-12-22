// The lie of Aragog's Hollow: a wooded pit whose floor never sees the sun.
// Terrain, light, sound and the trees share these numbers, so nothing here may
// import other game modules.
const { hypot, max, min } = Math;
export const den = { x: 880, y: 20, z: 100, rim: 84 };
// The path drops from the rim to the lair along this line.
export const descent = { from: 792, to: 868, z: 100 };
// Above this height you are out over the canopy.
export const canopy = 57;
const smooth = (a, b, x) => {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// How deep under the trees a point is: 0 in the open, 1 on the hollow's floor.
export function gloom(x, y, z) {
  return smooth(den.rim - 1, 61, hypot(x - den.x, z - den.z)) * smooth(canopy + 6, canopy - 12, y);
}
export function fromDescent(x, z) {
  return hypot(x - max(descent.from, min(descent.to, x)), z - descent.z);
}
// GLSL: the same shade for anything that stands in the hollow, so it also looks
// dark from outside.
export const shroud = `
  float den(vec3 q){return (1.-smoothstep(61.,${(den.rim + 1).toFixed(1)},length(q.xz-vec2(${den.x}.,${den.z}.))))*(1.-smoothstep(34.,56.,q.y));}
`;
