// Where the black dragon lies up: a burnt gap in the middle of the forest,
// off every trail. Trees, ferns and wildlife all keep clear of it.
export const lair = { x: 524, z: 160, r: 17.5 };
export const scorched = (x, z, more = 0) => (x - lair.x) ** 2 + (z - lair.z) ** 2 < (lair.r + more) ** 2;
