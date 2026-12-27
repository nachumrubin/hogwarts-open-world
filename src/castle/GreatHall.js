// The Great Hall: four long house tables, the staff table across the far end, thousands of
// candles in the air, and a ceiling bewitched to look like the sky outside.
import * as T from "three";
import { Room, PALE } from "./Room";
import { HALL as F, flat, wall, slab } from "./Frame";
import { STONE, HOUSE, GOLD, DARK, torch, banner, bench, chair, solidAt } from "./Props";
import { clock, day } from "../kit";
import { skyPower, rain } from "../air";
import { loadHat } from "../people";

export const GH = { x0: -284.5, x1: -222, z0: -178, z1: -152, wall: 16, ridge: 26 };
export const TABLES = [["Slytherin", -174], ["Ravenclaw", -168.7], ["Hufflepuff", -161.3], ["Gryffindor", -156]];
const heaven = new T.ShaderMaterial({
  name: "Enchanted ceiling", side: T.DoubleSide, uniforms: { clock, day, dusk: skyPower, wet: rain },
  vertexShader: "varying vec3 at;void main(){at=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);}",
  fragmentShader: `varying vec3 at;uniform float clock,day,dusk,wet;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
void main(){vec3 d=normalize(at-cameraPosition);
 // Far off, like the sky, though it hangs just above the beams.
 vec2 p=d.xz/(abs(d.y)+.28)*2.3+vec2(clock*.012,clock*.005);
 float c=fbm(p*1.3+fbm(p+clock*.01)),e=smoothstep(.62-.3*wet,.95-.25*wet,c+.12*fbm(p*4.));
 vec3 noon=mix(vec3(.17,.34,.66),vec3(.47,.62,.8),smoothstep(.9,.1,d.y)),gold=mix(vec3(.2,.17,.36),vec3(.95,.46,.2),smoothstep(.75,.1,d.y));
 vec3 sky=mix(noon,gold,dusk),cloud=mix(vec3(.82,.86,.9),vec3(1.,.63,.42),dusk)*(.62+.5*c);
 vec3 o=mix(sky,cloud,e)*mix(1.,.55,wet);
 vec3 q=floor(d*170.);float s=step(.9965,fract(sin(dot(q,vec3(24.3,53.8,91.57)))*338.3)),tw=.55+.45*sin(clock*2.+q.x);
 vec3 night=mix(vec3(.006,.011,.04),vec3(.03,.045,.1),fbm(p*.8+4.))+s*tw*vec3(.8,.86,1.)*(1.-e)+vec3(.09,.06,.14)*pow(fbm(p*1.7+9.),3.)*2.;
 night=mix(night,vec3(.028,.036,.06),e*.8);
 o=mix(night,o,day);
 if(wet>.4){float r=n(vec2(d.x*90.+d.z*70.,d.y*9.+clock*7.));o+=.05*smoothstep(.75,1.,r)*wet;}
 // It pales away into the beams at the edges of the room.
 gl_FragColor=vec4(o,1.);
 #include <colorspace_fragment>
}`,
});
// Food that never goes cold, and gold to eat it from.
function feast(m, length, seedling) {
  let n = seedling;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let u = -length / 2 + 0.5; u < length / 2 - 0.3; u += 0.78) {
    for (const s of [-1, 1]) {
      m.lathe("gilt", GOLD, u, 0.785, s * 0.42, [[0.02, 0.012], [0.1, 0.01], [0.15, 0.03], [0.145, 0.036], [0.09, 0.018], [0, 0.018]], 10);
      m.lathe("gilt", GOLD, u + 0.24, 0.785, s * 0.36, [[0.045, 0], [0.015, 0.03], [0.015, 0.07], [0.045, 0.1], [0.05, 0.17], [0.04, 0.165], [0, 0.12]], 7);
    }
    const k = r(), z = (r() - 0.5) * 0.2, x = u + r() * 0.2;
    if (k < 0.2) { m.lathe("gilt", GOLD, x, 0.785, z, [[0.06, 0], [0.05, 0.1], [0.26, 0.14], [0.27, 0.16], [0, 0.15]], 12).ball("plain", 0x7a3d12, x, 1.04, z, 0.32, 0.2, 0.24).ball("plain", 0x8a4a18, x + 0.15, 1.02, z + 0.08, 0.13, 0.09, 0.09).ball("plain", 0x8a4a18, x + 0.15, 1.02, z - 0.08, 0.13, 0.09, 0.09); }
    else if (k < 0.4) { m.lathe("plain", 0x9a6a32, x, 0.785, z, [[0.15, 0], [0.19, 0.09], [0.2, 0.1], [0, 0.14]], 12); }
    else if (k < 0.6) { m.lathe("gilt", GOLD, x, 0.785, z, [[0.07, 0], [0.03, 0.08], [0.2, 0.17], [0.19, 0.18], [0, 0.13]], 12); for (let i = 0; i < 9; i++) { const a = i * 2.4; m.ball("plain", [0x8c1410, 0x6c8a1c, 0xb06a14, 0x3e1236][i % 4], x + Math.sin(a) * 0.1 * (i > 5 ? 0.4 : 1), 0.99 + (i > 5 ? 0.06 : 0), z + Math.cos(a) * 0.1 * (i > 5 ? 0.4 : 1), 0.095); } }
    else if (k < 0.75) m.lathe("gilt", GOLD, x, 0.785, z, [[0.07, 0], [0.11, 0.08], [0.1, 0.16], [0.05, 0.24], [0.06, 0.32], [0.035, 0.31], [0, 0.2]], 10);
    else if (k < 0.88) { for (let i = 0; i < 3; i++) m.at(x + (i - 1) * 0.12, 0.83, z, 0.5, () => m.ball("plain", 0xa0682c, 0, 0, 0, 0.1, 0.09, 0.3)); }
    else { m.lathe("plain", 0x3c1c0e, x, 0.785, z, [[0.17, 0], [0.17, 0.1], [0.15, 0.11], [0, 0.11]], 12).lathe("plain", 0xd8c7a4, x, 0.895, z, [[0.165, 0], [0.1, 0.03], [0, 0.03]], 12); }
  }
}
export function greatHall() {
  const { x0, x1, z0, z1, wall: H, ridge: R } = GH, mid = (z0 + z1) / 2, top = F + H;
  const room = new Room("Great Hall", { place: "The Great Hall", lo: [x0, F, z0], hi: [x1, F + R, z1], sees: ["Entrance Hall"], open: () => false, gloom: [0.13, 0.095, 0.065] });
  const { m } = room, BAY = 7.6, bays = 8, start = x0 + (x1 - x0 - BAY * bays) / 2, tall = { y: F + 4.4, w: 3.3, h: 11, deep: 0.9 };
  const xs = Array.from({ length: bays }, (_, i) => start + (i + 0.5) * BAY);
  m.slab("floor", STONE, x0, x1, F - 0.3, F, z0, z1, "dlrbf");
  m.chamber("wall", STONE, x0, x1, z0, z1, F, top, { n: xs.map((at) => ({ at, ...tall })), s: xs.map((at) => ({ at, ...tall })), w: [{ at: mid, y: F, w: 4.6, h: 6.8, deep: 0 }] });
  // The end walls run up into the gable. East: three great lights behind the staff table.
  const peak = [[0, top], [z1 - z0, top], [(z1 - z0) / 2, F + R]];
  m.wall("wall", STONE, [x0, z0], [x0, z1], top, top, [], peak);
  m.wall("wall", STONE, [x1, z1], [x1, z0], top, top, [], peak);
  const east = [[-7.2, 3.6, 10.5], [0, 4.6, 13.2], [7.2, 3.6, 10.5]];
  for (const [d, w, h] of east) m.at(x1 - 0.02, F + 4.4, mid + d, -Math.PI / 2, () => { m.pane("glass", 0xffffff, w, h, 0.03).frame("trim", STONE, w, h, 0.42, 0.34); }) && room.sun(x1 - 3, F + 9, mid + d, 26);
  m.at(x0, F, mid, Math.PI / 2, () => m.frame("trim", STONE, 4.6, 6.8, 0.42, 0.22, true, false));
  m.at(x0 + 0.05, F + 8.4, mid, Math.PI / 2, () => { m.frame("trim", STONE, 3.4, 6.4, 0.3, 0.2); m.pane("glass", 0xffffff, 3.4, 6.4, 0.02); });
  for (const x of xs) for (const s of [-1, 1]) {
    const z = s < 0 ? z0 : z1;
    m.at(x, tall.y, z + s * 0.75, s < 0 ? 0 : Math.PI, () => m.pane("glass", 0xffffff, tall.w, tall.h));
    m.at(x, tall.y, z, s < 0 ? 0 : Math.PI, () => m.frame("trim", STONE, tall.w, tall.h, 0.3, 0.14));
    m.at(x, F, z, s < 0 ? 0 : Math.PI, () => { // panelling below
      m.box("panel", STONE, 0, 1.55, 0.05, BAY - 1.1, 3.1, 0.1, "b").box("oak", DARK, 0, 3.15, 0.09, BAY - 1.1, 0.16, 0.18, "b").box("oak", DARK, 0, 0.12, 0.08, BAY - 1.1, 0.24, 0.16, "b");
    });
    room.sun(x, F + 9.5, z - s * 3, 20);
  }
  // Piers, and hammerbeams across the open sky.
  for (let i = 0; i <= bays; i++) {
    const x = Math.min(x1 - 0.5, Math.max(x0 + 0.5, start + i * BAY));
    for (const s of [-1, 1]) {
      const z = s < 0 ? z0 : z1, k = -s;
      m.box("trim", STONE, x, F + 6, z + k * 0.3, 1.05, 12, 0.6, "b").box("trim", STONE, x, F + 0.35, z + k * 0.38, 1.3, 0.7, 0.8).box("trim", STONE, x, F + 12.1, z + k * 0.45, 1.3, 0.5, 0.95);
      m.beam("oak", DARK, [x, F + 12.3, z + k * 0.4], [x, top + 0.1, z + k * 4.4], 0.42, 0.5);
      m.beam("oak", DARK, [x, top, z], [x, top, z + k * 5], 0.44, 0.5).beam("oak", DARK, [x, top, z + k * 4.6], [x, top + 5.2, z + k * 4.9], 0.36, 0.36);
      m.beam("oak", DARK, [x, top - 0.1, z], [x, F + R - 0.1, mid], 0.4, 0.55).beam("oak", DARK, [x, top + 0.3, z + k * 4.6], [x, top + 5.6, mid + s * 2.4], 0.3, 0.42);
      m.ball("gilt", GOLD, x, top - 0.35, z + k * 5, 0.42, 0.6);
      if (i && i < bays) { torch(room, x, F + 4.4, z + k * 0.62, s < 0 ? 0 : Math.PI, 8); wall(x, z + k * 0.35, 1.3, 0.8, F, top); }
    }
    m.beam("oak", DARK, [x, top + 5.2, mid - 8.2], [x, top + 5.2, mid + 8.2], 0.36, 0.42);
  }
  // The sky itself, just above the rafters.
  const g = new T.BufferGeometry(), y0 = top + 0.35, y1 = F + R + 0.3;
  g.setAttribute("position", new T.Float32BufferAttribute([x0, y0, z0, x1, y0, z0, x1, y1, mid, x0, y1, mid, x0, y0, z1, x1, y0, z1], 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 2, 5, 4, 3, 2]);
  room.extras.push(new T.Mesh(g, heaven));

  // The house tables run the length of the hall.
  const long = 42, X = -259.5;
  TABLES.forEach(([house, z], i) => {
    m.at(X, F, z, 0, () => {
      m.box("oak", 0xd9c9b8, 0, 0.74, 0, long, 0.09, 1.25).box("oak", DARK, 0, 0.62, 0, long - 0.6, 0.14, 0.9);
      for (let u = -long / 2 + 0.8; u < long / 2; u += 4.04) m.box("oak", DARK, u, 0.31, 0, 0.22, 0.62, 0.9).box("oak", DARK, u, 0.06, 0, 0.3, 0.12, 1.1);
      m.box("cloth", HOUSE[house][0], 0, 0.79, 0, long - 0.4, 0.012, 0.42, "d");
      feast(m, long, 331 + i * 77);
      for (const s of [-1, 1]) m.at(0, 0, s * 1.02, 0, () => bench(m, long));
    });
    solidAt(X, F, z, long, 0.75, 1.1);
    for (const s of [-1, 1]) wall(X, z + s * 1.02, long, 0.34, F, F + 0.44);
    for (let j = 0; j < 3; j++) m.at(X - 13.6 + j * 13.6, F + 15, z, Math.PI / 2, () => { banner(m, 1.9, 5.2, house); m.beam("plain", 0x1d1b1c, [-0.8, 0, 0], [-0.8, 1, 0], 0.03).beam("plain", 0x1d1b1c, [0.8, 0, 0], [0.8, 1, 0], 0.03); });
  });
  m.slab("cloth", 0x5e0f14, x0, -233, F, F + 0.015, mid - 1.5, mid + 1.5, "dlrbf");
  for (const s of [-1, 1]) m.slab("cloth", GOLD, x0, -233, F, F + 0.02, mid + s * 1.34 - 0.05, mid + s * 1.34 + 0.05, "dlrbf");

  // The staff table, on its platform.
  const D = 0.5, dais = -233;
  for (let i = 0; i < 3; i++) m.slab("floor", STONE, dais + i * 0.36, x1, F, F + ((i + 1) * D) / 3, z0, z1, "dbfr");
  flat(dais, x1, z0, z1, F + D);
  m.at(-227.2, F + D, mid, Math.PI / 2, () => {
    m.box("oak", 0xd9c9b8, 0, 0.76, 0, 17, 0.1, 1.2).box("panel", STONE, 0, 0.4, -0.42, 16.6, 0.72, 0.1).box("cloth", 0x40101a, 0, 0.815, 0, 16.8, 0.012, 0.7, "d");
    feast(m, 16, 905);
  });
  solidAt(-227.2, F + D, mid, 1.2, 0.75, 17);
  for (let i = -5; i <= 5; i++) m.at(-225.6, F + D, mid + i * 1.5, -Math.PI / 2, () => { if (i) chair(m, 1.6); else { chair(m, 2.3, GOLD, 0x5a1a55); m.box("gilt", GOLD, 0, 2.1, -0.24, 0.6, 0.5, 0.06).ball("gilt", GOLD, 0, 2.5, -0.24, 0.3); } });
  // The owl lectern.
  m.at(-231.4, F + D, mid, -Math.PI / 2, () => {
    m.lathe("gilt", GOLD, 0, 0, 0, [[0.36, 0], [0.34, 0.08], [0.1, 0.16], [0.07, 0.5], [0.11, 0.62], [0.06, 0.75], [0.12, 0.9]], 14);
    m.ball("gilt", GOLD, 0, 1.12, 0.06, 0.3, 0.42, 0.26).ball("gilt", GOLD, 0, 1.36, 0.1, 0.24, 0.22, 0.22);
    for (const s of [-1, 1]) { m.at(s * 0.12, 1.15, 0, s * 0.35, () => m.ball("gilt", GOLD, s * 0.24, 0.08, 0, 0.56, 0.36, 0.06), 1, 0, s * 0.35).ball("plain", 0x120a04, s * 0.055, 1.385, 0.2, 0.05).beam("gilt", GOLD, [s * 0.07, 1.44, 0.1], [s * 0.1, 1.54, 0.1], 0.04); }
    m.at(0, 1.32, -0.2, 0, () => m.box("oak", DARK, 0, 0, 0, 0.62, 0.035, 0.46).box("plain", 0xd9caa4, 0, 0.03, 0, 0.5, 0.03, 0.36), 1, -0.5);
  });
  solidAt(-231.4, F + D, mid, 0.5, 1.3, 0.5);
  // The Sorting Hat waits on its four-legged stool.
  const stool = [-232.2, mid + 3.4];
  m.at(stool[0], F + D, stool[1], 0.3, () => { m.lathe("oak", DARK, 0, 0.62, 0, [[0.2, 0], [0.22, 0.03], [0.2, 0.06], [0, 0.06]], 12); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; m.beam("oak", DARK, [Math.sin(a) * 0.13, 0.62, Math.cos(a) * 0.13], [Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22], 0.04); } });
  solidAt(stool[0], F + D, stool[1], 0.4, 0.6, 0.4);
  room.lamp(stool[0] - 0.8, F + 2.6, stool[1], 3, PALE);
  room.wear = () => loadHat().then((put) => {
    const Head = new T.Group();
    put({ bones: { Head } }, 0x8d7f70, [0.03, 0, 1.25, 0.05]);
    const material = room.mats.plain.clone(), hat = Head.children[0];
    const map = hat.material.map;
    Object.assign(material.uniforms, room.mats.plain.uniforms, { map: { value: map }, gain: { value: 1.6 } });
    material.defines = { MAPPED: 1 }; material.side = T.DoubleSide;
    // Its fabric has no painted corner colours of its own.
    const count = hat.geometry.attributes.position.count;
    if (!hat.geometry.attributes.color) hat.geometry.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    hat.material = material;
    Head.position.set(stool[0], F + D + 0.68, stool[1]);
    Head.rotation.y = -Math.PI / 2;
    room.group.add(Head);
    room.updates.push((dt, p, t) => { // It breathes, and leans towards whoever stands near.
      const near = Math.hypot(p.x - stool[0], p.z - stool[1]) < 4;
      hat.scale.set(1.25 + 0.02 * Math.sin(t * 1.3), 1.25 + 0.03 * Math.sin(t * 1.3 + 1.5), 1.25);
      hat.rotation.z = 0.05 * Math.sin(t * 0.7) + (near ? 0.07 * Math.sin(t * 5.2) : 0);
    });
  });
  // Candles, floating.
  let n = 4177;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 460; i++) room.candle(-281 + r() * 56, F + 6.2 + r() * 6.6, mid - 10.6 + r() * 21.2, 1, 0.07 + r() * 0.025);
  for (let i = 0; i < 9; i++) for (const z of [-5.5, 5.5]) room.lamp(-280 + i * 6.7, F + 8.6, mid + z, 11, PALE);

  flat(x0, x1, z0, z1, F);
  const T1 = F + R;
  wall((x0 + x1) / 2, z0 - 0.75, x1 - x0 + 3, 1.5, F - 1, T1); wall((x0 + x1) / 2, z1 + 0.75, x1 - x0 + 3, 1.5, F - 1, T1); wall(x1 + 0.75, mid, 1.5, 28, F - 1, T1);
  wall(x0 - 0.75, mid - 7.7, 1.4, 10.8, F - 1, T1); wall(x0 - 0.75, mid + 7.7, 1.4, 10.8, F - 1, T1); wall(x0 - 0.75, mid, 1.4, 5, F + 6.8, T1);
  slab(x0, x1, z0, z1, top + 3, T1);
  return room;
}
