// Painted boards with the names of the shops, over the doors that open.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lampPower, paint, scene } from "../kit";
import { SHOPS, inn } from "./VillageLand";

const { sin, cos } = Math, ROW = 128;
export function shopNames() {
  const list = Object.values(SHOPS), sheet = paint(1024, ROW * list.length, (g) => list.forEach(({ title, ink, board }, i) => {
    g.save(); g.translate(0, i * ROW); g.beginPath(); g.rect(0, 0, 1024, ROW); g.clip();
    g.fillStyle = board; g.fillRect(0, 0, 1024, ROW);
    // Grain, wear and a painted line round the edge.
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${k % 2 ? "0,0,0" : "255,240,210"},${0.02 + 0.03 * ((k * 0.37) % 1)})`; g.fillRect((k * 397) % 1024, (k * 53) % ROW, 200 + ((k * 91) % 400), 1 + (k % 3)); }
    g.strokeStyle = ink; g.lineWidth = 5; g.strokeRect(12, 12, 1000, ROW - 24); g.lineWidth = 1.5; g.strokeRect(21, 21, 982, ROW - 42);
    let size = 82; do g.font = `600 ${size -= 2}px "IM Fell English SC", "Cormorant SC", Georgia, "Times New Roman", serif`; while (g.measureText(title).width > 920);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "rgba(0,0,0,.45)"; g.fillText(title, 515, ROW / 2 + 6); g.fillStyle = ink; g.fillText(title, 512, ROW / 2 + 3);
    g.restore();
  }));
  sheet.anisotropy = 8;
  const boards = list.map(({ lot: l }, i) => {
    // Over the door, clear of the roof of the bay window.
    const s = l.size, [wide, up, out, side] = l === inn ? [4.6, 3.86, 4.5, 0] : l.type === "narrow_shop" ? [3.15, 3.16, 1.86, 1.62] : [2.7, 3.02, 1.95, 0], u = side * (l.flip ? -1 : 1) * s;
    const tall = (wide * ROW) / 1024 * 1.12, board = new T.BoxGeometry(wide, tall, 0.09), uv = board.attributes.uv;
    // Only the front has the writing on it: the rest takes the colour of the wood.
    for (let k = 0; k < uv.count; k++) { const front = k >= 16 && k < 20; uv.setXY(k, front ? uv.getX(k) : 0.005, 1 - (i + (front ? 1 - uv.getY(k) : 0.05)) / list.length); }
    board.rotateX(0.13); board.rotateY(l.yaw);
    board.translate(l.x + u * cos(l.yaw) + sin(l.yaw) * out * s, l.y + up * s * l.rise, l.z - u * sin(l.yaw) + cos(l.yaw) * out * s);
    return board;
  });
  const wood = new T.MeshStandardMaterial({ map: sheet, roughness: 0.75, emissiveMap: sheet, emissive: 0xffc890, emissiveIntensity: 0 });
  const mesh = new T.Mesh(mergeGeometries(boards), wood);
  mesh.name = "Shop names"; mesh.castShadow = true;
  // Lit from the windows after dark.
  mesh.onBeforeRender = () => { wood.emissiveIntensity = 0.04 + 0.4 * lampPower.value; };
  scene.add(mesh);
  return mesh;
}
