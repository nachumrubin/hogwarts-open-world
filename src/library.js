// Two enchanted mirrors connect the Restricted Section to Cooper’s Yard in the village.
import * as T from "three";
import { scene, plain, lit, box, paint, plane, ball, cyl, flush } from "./kit";
import { range, PI, hypot, ground, sin, cos } from "./land";
import { looking } from "./castle/Library";
// Where each stands, which way it faces, and which way someone comes out of it.
const portals = [
  [looking[0], looking[1], looking[2], -PI / 2],
  [-888, -101.6, ground(-888, -100), 0],
];
export function mirror(p) {
  for (let i = 0; i < 2; i++) {
    const [x, z, y, a] = portals[i];
    // Only from in front of the glass.
    const u = (p.x - x) * sin(a) + (p.z - z) * cos(a);
    if (hypot(p.x - x, p.z - z) < 1.85 && u > -0.4 && Math.abs(p.y - y - 1.8) < 1.6) {
      const [X, Z, Y, b] = portals[1 - i];
      Object.assign(p, { x: X + sin(b) * 3.1, y: Y + 1.72, z: Z + cos(b) * 3.1, yaw: PI - b, pitch: 0, fly: false });
      return true;
    }
  }
  return false;
}
export function mirrors() {
  const canvas = paint(128, 256, (g, w, h) => {
    let grad = g.createRadialGradient(64, 127, 1, 64, 129, 147);
    grad.addColorStop(0, "#101c2d");
    grad.addColorStop(0.5, "#104152");
    grad.addColorStop(1, "#38acad");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#dceffe";
    for (let i = 0; i < 190; i++)
      g.fillRect(range(1, 127), range(0, 255), 1.2, 1.2);
  });
  const glass = new T.MeshBasicMaterial({ map: canvas });
  return portals.map(([x, z, y, a]) => {
    const first = scene.children.length, g = new T.Group();
    box(plain, 0x92723c, 0, 1.83, 0, 2.4, 3.66, 0.23);
    plane(glass, 0xffffff, 0, 1.83, 0.14, 2.11, 3.44);
    for (const s of [-1, 1]) cyl(plain, 0xb9914e, s * 1.15, 2, 0, 0.135, 4);
    ball(lit, 0xa9fcff, 0, 3.82, 0, 0.38);
    flush();
    g.add(...scene.children.slice(first));
    g.position.set(x, y, z);
    g.rotation.y = a;
    scene.add(g);
    return g;
  });
}
