// Hogwarts, inside and out. This file joins the rooms together: which of them are drawn,
// how visitors are lit in them, and the names of the places.
import { light as phone } from "../light";
import * as T from "three";
import { scene, camera, clock } from "../kit";
import { locators, seeded } from "../land";
import { rooms, roomAt, deckUnder, boxRoom, roundRoom, outer, level } from "./Frame";
import { daylight, fetchStone } from "./Stone";
import { fetchFurniture, prepare } from "./Served";
import { lumen } from "../lumen";
import { entranceHall, EH } from "./EntranceHall";
import { greatHall } from "./GreatHall";
import { grandStaircase, swing, carry, flights, GS } from "./Staircases";
import { corridor, commonRoom, spiralRoom, dormitory, lady } from "./Gryffindor";
import { libraryHall } from "./Library";
import { hang, portrait, finish, loadPictures, viewer } from "./Portraits";
import { outside } from "./Outside";
import { seat, patch, patches, highTable } from "./Seated";
import { stances } from "../people";
import { classrooms, doors } from "./Classrooms";
import { undercroft, geodeRoom, orchardCellar, potions, ENTRY, DEEP } from "./Undercroft";
import { orreryLoft, LOFT } from "./Loft";
import { doorway, warp, stepThrough } from "./Doorway";
import { enliven, hurry } from "./Climb";
import { peeves } from "./Peeves";
import { forbidden, mirrorRoom, wayIn, TRAP, mirrorDoor, calls as growls } from "./Erised";
import { trials, doors as tried, drop, ladder, blackDoor, won } from "./Trials";
import { flyingLesson } from "./FlyingLesson";
import { post } from "./Staff";
import { burrow, shackRoom, ways } from "./Burrow";
import { shops, shopDoors } from "./Shops";
import { alleyShops, alleyDoors } from "./AlleyShops";
import { vaultRooms, vaultDoors, cartRide } from "./Vaults";
import { burrowRooms, burrowDoors } from "./BurrowRooms";
import { growGreenhouses, houses } from "./Greenhouses";
import { GROUND } from "./Frame";
import { errands } from "../Errands";
import { loadPeople } from "../students";
import { mandrakes } from "./Mandrakes";

export { carry, stepThrough, hurry, cartRide };
const INDOORS = 1;
export function hogwarts() {
  // Walls of the outside give way to the rooms that lie within them.
  outer.on = true;
  const shell = seeded(90125, outside);
  outer.on = false;
  scene.add(shell.group);
  const greenery = growGreenhouses(), repotting = mandrakes();
  const pupil = (number, house) => () => loadPeople().then((create) => create(number, { house }));
  // Between lessons somebody has to do the watering.
  const lessons = (p) => p.hour > 7.5 && p.hour < 19, garden = new T.Group(); garden.name = "Greenhouse duty"; scene.add(garden);
  const watering = errands(garden, [
    [houses[0], -2.6, 1, "Hufflepuff", [["Pour", 11.4], ["Handle", 4], ["Fold", 5]]], [houses[0], 2.7, -1, "Ravenclaw", [["Take", 0.83], ["Handle", 6], ["Plant", 5.54], ["Idle", 3]]],
    [houses[1], 1.4, 1, "Gryffindor", [["Pour", 15.2], ["Idle", 4]]], [houses[1], -4, -1, "Slytherin", [["Handle", 4], ["Take", 0.83], ["Plant", 2.77], ["Yes", 2.5]]],
  ].map(([h, u, s, house, does], i) => ({ x: h.x + u, y: GROUND + 0.06, z: h.z + s * 1.5, yaw: s > 0 ? 0 : Math.PI, far: phone ? 24 : 40, does, make: pupil(1210 + i * 7, house), open: lessons })));
  const bank = vaultRooms(), alleys = alleyShops(), weasleys = burrowRooms();
  const all = [entranceHall(), greatHall(), grandStaircase(hang), corridor(hang, portrait), commonRoom(hang), spiralRoom("Boys"), spiralRoom("Girls"), dormitory(), libraryHall(hang), ...classrooms(hang), ...undercroft(hang), geodeRoom(hang), burrow(), shackRoom(), ...shops(), ...alleys, ...bank, weasleys, orchardCellar(hang), potions(hang), orreryLoft(hang), forbidden(), ...trials(), mirrorRoom()], byName = new Map(all.map((r) => [r.name, r]));
  const well = byName.get("Grand Staircase"), hall = byName.get("Entrance Hall"), under = byName.get("Undercroft");
  for (const [r, n, side] of doors) { well.sees.push(r.name); doorway(well, r, GS.x + (side === "w" ? -GS.half : GS.half), level(n), GS.z, side === "w" ? Math.PI / 2 : -Math.PI / 2); }
  doorway(hall, byName.get("Undercroft Stair"), ENTRY.x, level(0), ENTRY.z, Math.PI / 2);
  doorway(under, byName.get("Geode Room"), -350, DEEP, -176.2, 0, 2.4, 4, 0xa890c0);
  doorway(under, byName.get("Orchard Cellar"), -350, DEEP, -170.8, Math.PI, 2.4, 4, 0xe0a878);
  doorway(under, byName.get("Potions"), -366, DEEP, -173.5, Math.PI / 2);
  // A hanging that is quicker than six flights of stairs, and a north door that opens in the west.
  warp([GS.x - GS.half + 0.75, level(1), GS.z, Math.PI / 2], [GS.x, level(6), GS.z + GS.half - 0.75, Math.PI], "Behind the hanging, a very short passage  ·  Sixth floor", "Behind the hanging, a very short passage  ·  First floor");
  warp([GS.x, level(5), GS.z - GS.half + 0.75, 0], [LOFT.x + Math.sin(LOFT.door) * (LOFT.r - 0.85), LOFT.y, LOFT.z + Math.cos(LOFT.door) * (LOFT.r - 0.85), LOFT.door + Math.PI], "The north door opens on the west tower", "Back on the fifth floor, more or less");
  // The door in the corner of the third floor that everybody was told to keep away from.
  warp([GS.x + 10.75, level(3), GS.z + GS.half - 0.75, Math.PI], wayIn, "Alohomora  ·  The door on the third floor clicks open", "Out again, and quickly  ·  Third floor");
  // Down through the trapdoor, by way of everything the teachers thought of, to the mirror. The way out again is short.
  for (const [from, to, z, may, w = 2.4, h = 4] of tried) doorway(byName.get(from), byName.get(to), drop[0], blackDoor[1], z, 0, w, h, 0x9a8878, may, true);
  warp(TRAP, drop, "Down, down, down  ·  Through the trapdoor", "", (end) => end === 0);
  warp(ladder, wayIn, "Hand over hand up the rope ladder  ·  The third-floor corridor", "", (end) => end === 0);
  warp(blackDoor, mirrorDoor, "Through the black fire, and it does not burn", "", (end) => end === 0 && won.onward);
  warp(mirrorDoor, wayIn, "A stair nobody mentioned  ·  Back on the third floor", "", (end) => end === 0);
  enliven(well, flights);
  post(byName.get("Library"), "inkpen", { x: -282.7, y: level(4), z: -200.6, yaw: Math.PI / 2 });
  post(hall, "grubb", { x: -309.6, y: level(0), z: -166.6, yaw: 1.2 });
  for (const r of all) {
    r.holds = r.round ? roundRoom(r.round.x, r.round.y, r.round.z + 0.7, r.lo.y - 0.6, r.hi.y) : boxRoom(r.lo.x - 0.75, r.hi.x + 0.75, r.lo.y - 0.6, r.hi.y, r.lo.z - 1, r.hi.z + (r.name === "Entrance Hall" ? 0 : 1));
    rooms.push(r);
  }
  const admit = (o) => o.traverse((c) => c.layers.enable(INDOORS));
  for (const r of all) { r.admit = admit; seat(r, admit); }
  // There is always somebody at the rails, to see where the stairs will go.
  let watchers; const rails = [[2, 1, 4.6, "Gryffindor", "Lean"], [3, -1, -4.5, "Ravenclaw", "Lean"], [4, 1, -6.4, "Hufflepuff", "Call"], [4, 1, -7.6, "Gryffindor", "Fold"], [5, -1, 5.2, "Slytherin", "Lean"], [6, 1, 2.2, "Ravenclaw", "Call"]].slice(0, phone ? 4 : 6)
    .map(([n, s, v, house, does], i) => ({ x: GS.x + s * (GS.well + 0.42), y: level(n), z: GS.z + v, yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2, far: phone ? 26 : 40, does: does === "Call" ? [["Lean", 11], ["Call", 2.5], ["Lean", 6]] : does === "Fold" ? [["Fold", 8], ["Yes", 2.5], ["Talk", 6]] : [["Lean", 30], ["Idle", 4]], make: pupil(1260 + i * 11, house) }));
  well.updates.push((dt, p) => { watchers ??= errands(well.group, rails, admit); watchers(dt, p); });
  highTable(byName.get("Great Hall"));
  ways(byName.get("Shack"));
  shopDoors(); alleyDoors(); vaultDoors(bank); burrowDoors(weasleys, all);
  // What lies beyond a great doorway is only drawn while the doorway itself is in view.
  const way = new T.Box3(), looking = new T.Frustum(), sight = new T.Matrix4();
  // The middle of its sill, half its width, its height, and which way through it is outward.
  const inView = (x, y, z, half, h, ox, oz) => {
    const c = camera.position;
    if ((c.x - x) * ox + (c.z - z) * oz > -0.5) return true;
    const far = 1.5 + 0.22 * Math.hypot(c.x - x, c.y - y - 3, c.z - z), u = ox ? 1 : half + far, v = oz ? 1 : half + far; // with room to spare for a quick turn
    way.min.set(x - u, y - far, z - v); way.max.set(x + u, y + h + far, z + v);
    camera.updateMatrixWorld();
    return looking.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(way);
  };
  const archInView = () => inView(GS.x, level(1), GS.z + GS.half, 3.2, 7.4, 0, 1);
  const frontInView = () => inView(-300, level(0), EH.z1, 2.5, 7.2, 0, 1), feastInView = () => inView(EH.x1, level(0), -165, 2.3, 6.8, 1, 0);
  const nuisance = peeves(), lesson = flyingLesson();
  const footing = patch();
  footing.layers.set(INDOORS);
  scene.add(footing);
  const footings = patches(stances);
  footings.layers.set(INDOORS);
  scene.add(footings);
  locators.push((x, y, z) => roomAt(x, y, z)?.place);
  for (const r of all) r.m?.pack();
  const waiting = all.filter((r) => !r.shop), shut = all.filter((r) => r.shop);
  // A room is built when it is first wanted, or in a quiet frame while the castle is near.
  function open(r) {
    if (r.group) return;
    const n = waiting.indexOf(r);
    if (n >= 0) waiting.splice(n, 1);
    r.raise();
    r.ready?.(); finish(r); r.wear?.();
    for (const f of r.after ?? []) f();
    r.group.traverse((o) => o.layers.enable(INDOORS));
    r.group.visible = false;
    r.group.userData.indoors = true;
    scene.add(r.group);
  }
  // What shows through the open front doors. A phone is spared everybody at table until the visitor is at the step.
  const indoorsFrom = (d) => [d < (phone ? 65 : 1e9) && "Entrance Hall", d < (phone ? 15 : 1e9) && "Great Hall"].filter(Boolean).map((n) => byName.get(n));
  const warmth = new T.Color(), lamps = [];
  let quiet = 0;
  let room, deep = false, light = 0, fetched = false, stoned = false;
  return {
    shell, all, open, nuisance, growls,
    get room() { return room; },
    get deep() { return deep; },
    update(dt, p, say) {
      const away = Math.hypot(p.x + 300, p.z + 185);
      // The rooms behind the shop doors lie beside the castle, but whoever is in one has no use for its furniture.
      if (roomAt(p.x, p.y, p.z)?.shop) { if (!stoned) { stoned = true; fetchStone(); } }
      else if (away < 420) { loadPictures(); if (!fetched) { fetched = true; fetchStone(); fetchFurniture(); } }
      swing(clock.value); greenery(); repotting(dt, p, say); watering(dt, p);
      viewer.value.set(p.x, p.y, p.z);
      room = roomAt(p.x, p.y, p.z) ?? null;
      if (room) open(room);
      // The rooms behind the shop doors of Hogsmeade are made ready as somebody comes near.
      else if (p.z > 5040 || Math.hypot(p.x + 880, p.z + 70) < 110) {
        // Far from the castle only what these shops need is fetched. The pub's things come while he is still up the street.
        if (p.z > 5040) { if (!stoned) { stoned = true; fetchStone(); } } else if (!fetched) { fetched = true; fetchStone(); fetchFurniture(); }
        for (const r of shut) if (!r.asked && r.porch && Math.hypot(p.x - r.porch[0], p.z - r.porch[1]) < (r.shop === "pub" ? 90 : 14)) { r.asked = true; prepare(r.m?.stands); }
        const next = shut.find((r) => !r.group && r.porch && Math.hypot(p.x - r.porch[0], p.z - r.porch[1]) < (p.z > 5040 ? 5.5 : 9));
        if (next) open(next);
      } else if (away < 160 && waiting.length && p.z > -152 && !p.fly && (quiet += dt) > 0.35) { quiet = 0; open(waiting[0]); }
      if (room && !room.shop && waiting.length && (quiet += dt) > 1.2) { quiet = 0; open(waiting[0]); }
      const shutOff = room === well && !archInView(), noFeast = room === hall && !feastInView(), seen = new Set(room ? [room, ...room.sees.map((n) => byName.get(n)).filter((r) => { if ((shutOff && r === hall) || (noFeast && r.name === "Great Hall")) return false; const way = r.way?.other === room ? r.way : room.way?.other === r ? room.way : null; return !way || way.open > 0; })] : away < 230 && p.z > -160 && p.y < (p.fly ? 92 : 110) && (!p.fly || away < 75) ? indoorsFrom(Math.hypot(p.x + 300, p.z + 146)) : []);
      for (const r of seen) if (!r.group && (r === room || room || waiting[0] === r)) open(r);
      for (const r of all) {
        if (!r.group) continue;
        r.group.visible = seen.has(r);
        if (seen.has(r)) for (const f of r.updates) f(dt, p, clock.value);
        if (r.say) { say(r.say); r.say = null; }
      }
      nuisance.update(dt, p, say); lesson(dt, p, say);
      if (lady.say) { say(lady.say); lady.say = null; }
      const within = !!room && (shutOff || (room === hall && !frontInView()) || (room === well && camera.matrixWorld.elements[10] > 0.8) || !room.open(p));
      if (within !== deep) { deep = within; camera.layers.set(deep ? INDOORS : 0); if (!deep) camera.layers.enable(INDOORS); }
      footing.visible = !!room;
      footings.visible = !!room; if (room) footings.follow(clock.value);
      if (room) { const y = deckUnder(p.x, p.z, p.y); footing.position.set(p.x, y + 0.025, p.z); footing.material.uniforms.k.value = Math.max(0, 1 - (p.y - 1.72 - y)); }
      light += ((room ? 1 : 0) - light) * (1 - Math.exp(-dt * 5));
      if (room && !lamps.length) scene.traverse((o) => { if (o.isLight) { lamps.push(o); o.layers.enable(INDOORS); } });
    },
    // Called after the sky has set the lights: indoors, people are lit by the room they are in.
    lighting() {
      daylight();
      lumen.indoors = Math.min(1, light);
      if (light < 0.01 || !room) return;
      const { c } = room.lit(camera.position.x * 0.3 + viewer.value.x * 0.7, viewer.value.y, camera.position.z * 0.3 + viewer.value.z * 0.7), day = daylight.colour();
      warmth.setRGB(c[0] + c[3] * day.r, c[1] + c[3] * day.g, c[2] + c[3] * day.b);
      for (const l of lamps) {
        if (l.isHemisphereLight) { l.color.lerp(warmth, light); l.groundColor.lerp(warmth.clone().multiplyScalar(0.34), light); l.intensity += (2.05 - l.intensity) * light; }
        else if (l.isDirectionalLight) { l.color.lerp(warmth, light); l.intensity += (0.85 - l.intensity) * light; }
      }
      if (deep) scene.fog.density = 0;
    },
  };
}
