import { creature } from "./creatures";
import { group, model, oval, line, halo } from "./sculpt";
import { clock, scene } from "./kit";
import { cos, sin, clamp, hypot, PI } from "./land";
const ivory = 0xfff2d7,
  umber = 0x624833,
  brass = 0xc18741;
export function postOwl() {
  const perch = group(scene, -297.7, 75, -131.5);
  const owl = creature(perch, "owl", 1.21);
  owl.range = 62;
  owl.radius = 9;
  owl.root.position.set(0, 1.5, 0);
  let read = -10;
  addEventListener("owlpost", () => {
    read = clock.value;
  });
  model(perch, [
    [1, 0x273130, 0, 0.725, 0, 0.126, 1.46, 0.126],
    [0.41, brass, 0, 0.206, 0, 0.36, 0.467, 0.36],
    [1, brass, 0, 1.017, 0, 0.17, 0.059, 0.17],
    [1, brass, 0, 1.176, 0, 0.178, 0.059, 0.178],
    [1.64, umber, 0, 1.346, 0, 0.265, 0.21, 0.265],
    ["box", umber, 0, 1.451, 0, 0.651, 0.069, 0.33],
    ["box", ivory, 0, 1.31, 0.191, 0.352, 0.216, 0.012],
    line(0x97734f, [-0.174, 1.412, 0.202], [0, 1.293, 0.202], 0.003),
    line(0x97734f, [0.174, 1.412, 0.202], [0, 1.293, 0.202], 0.003),
    oval(0x8d1c18, 0, 1.291, 0.214, 0.062, 0.068, 0.031),
  ]);
  const seal = halo(perch, 0, 1.29, 0.25, 0xffbb59, 0.45);
  return (p) => {
    let dx = p.x + 297.7,
      dz = p.z + 131.5,
      d = hypot(dx, p.y - 76.7, dz),
      t = clock.value;
    perch.visible = d < 72;
    if (perch.visible) {
      perch.rotation.y = -0.38;
      owl.track = d < 7 ? clamp(Math.atan2(dx, dz) + 0.38, -1.2, 1.2) : 0;
      const elapsed = t - read;
      if (elapsed < 1.4) owl.pose("Deliver", 1, elapsed);
      else owl.pose(d < 5 ? "Idle" : t % 19 < 3.2 ? "Preen" : "Watch");
      seal.material.opacity = 0.52 + 0.29 * cos(t * 3);
    }
    return d < 5.95;
  };
}
