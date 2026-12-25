// The high snow peaks beyond the edge of the map, north and west of Hogsmeade.
// They come out of the haze only as you near the village.
import * as T from "three";
import { scene } from "../kit";
import { sin, cos, abs, max, PI, clamp, smooth, noise } from "../land";
import { centre } from "./VillageLand";

export function highlands() {
  const around = 330, deep = 34, xyz = [], index = [];
  const ridge = (x, z, f) => clamp(1 - 1.5 * abs(noise(x * f, z * f)));
  for (let j = 0; j <= deep; j++) for (let i = 0; i <= around; i++) {
    const a = (i / around) * 2 * PI, r = 1480 + (j / deep) * 1150, x = sin(a) * r, z = -cos(a) * r;
    // Highest to the north-west. Low towards the lake and the castle.
    const grand = 0.24 + 0.76 * smooth(-0.35, 0.75, cos(a + 0.62));
    const rough = 0.46 * ridge(x + 900, z, 0.0021) ** 1.5 + 0.3 * ridge(x, z + 400, 0.0053) ** 1.5 + 0.13 * ridge(x, z, 0.013) + 0.06 * ridge(x, z, 0.031);
    xyz.push(centre.x + x, 40 + 600 * grand * (0.25 + rough) * smooth(0, 0.42, j / deep) * (1 - 0.3 * smooth(0.75, 1, j / deep)), centre.z + z);
    if (i && j) { const q = j * (around + 1) + i; index.push(q - around - 2, q, q - around - 1, q - around - 2, q - 1, q); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new T.MeshLambertMaterial({ transparent: true, opacity: 0, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec3 vPeak,vFace;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vPeak=position;vFace=normal;");
    s.fragmentShader = `varying vec3 vPeak,vFace;
 float crag(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 #define H(q) fract(sin(dot(q,vec2(41.3,289.1)))*4758.5)
 return mix(mix(H(i),H(i+vec2(1.,0.)),f.x),mix(H(i+vec2(0.,1.)),H(i+vec2(1.)),f.x),f.y);}
` + s.fragmentShader.replace("#include <map_fragment>", `
 float rib=.5*crag(vPeak.xz*.035+vPeak.y*.02)+.3*crag(vPeak.xz*.09)+.2*crag(vPeak.xz*.21);
 float hold=smoothstep(.5,.74,abs(normalize(vFace).y)+(rib-.5)*.75)*smoothstep(110.,230.,vPeak.y+rib*120.);
 diffuseColor.rgb*=mix(mix(vec3(.075,.085,.07),vec3(.17,.18,.2),smoothstep(120.,260.,vPeak.y))*(.6+.8*rib),vec3(.78,.83,.92),hold);`)
      .replace("#include <fog_fragment>", `
 float veil=mix(.9,.36,smoothstep(70.,420.,vPeak.y));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,clamp(veil+fogDensity*28.-.036,0.,1.));`);
  };
  m.customProgramCacheKey = () => "highlands";
  const mesh = new T.Mesh(g, m);
  mesh.name = "Highlands";
  mesh.renderOrder = 5;
  scene.add(mesh);
  return (near) => {
    m.opacity = near;
    mesh.visible = near > 0.01;
  };
}
