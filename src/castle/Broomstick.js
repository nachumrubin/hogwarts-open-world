// A plain school broom, a little the worse for wear, lying along z.
import * as T from "three";
const wood = new T.MeshLambertMaterial({ color: 0x7a5230 }), straw = new T.MeshLambertMaterial({ color: 0xa8843e }), cord = new T.MeshLambertMaterial({ color: 0x3a2a1c });
const stick = new T.CylinderGeometry(0.019, 0.024, 1.35, 8).rotateX(Math.PI / 2).translate(0, 0, -0.35), brush = new T.LatheGeometry([[0.03, 0], [0.1, 0.12], [0.13, 0.32], [0.09, 0.55], [0.001, 0.62]].map((q) => new T.Vector2(...q)), 11).rotateX(Math.PI / 2).translate(0, 0, 0.3), tie = new T.TorusGeometry(0.075, 0.016, 6, 14).translate(0, 0, 0.38);
export function broom() {
  const g = new T.Group();
  for (const [a, m] of [[stick, wood], [brush, straw], [tie, cord]]) { const o = new T.Mesh(a, m); o.castShadow = true; g.add(o); }
  return g;
}
