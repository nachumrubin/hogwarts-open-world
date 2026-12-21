// Each fixture is built from the same cards and trunks as the world forest.
import { plain, plane, rod } from "../kit";
import { PI, cos, sin } from "../land";
export function treeCards(material, tint, x, y, z, h, w, angle, count = 3) {
  for (let i = 0; i < count; i++)
    plane(material, tint, x, y + 0.5 * h, z, w, h, angle + (i * PI) / count);
}
export function specimen(p, material, x, y, z, size, angle) {
  const h = p.height * size,
    r = p.radius * size;
  if (p.trunk) {
    rod(plain, p.bark, x, y, z, x, y + h * 0.65, z, r, p.taper, 7);
    for (let n = 0; n < p.roots; n++) {
      const a = angle + 2.4 * n;
      rod(
        plain,
        p.bark,
        x,
        y + r * 1.2,
        z,
        x + r * 3 * cos(a),
        y,
        z + r * 3 * sin(a),
        r * 0.55,
        0.1,
        6,
      );
    }
  }
  treeCards(material, p.leaf, x, y, z, h, h * p.spread, angle, p.density);
}
