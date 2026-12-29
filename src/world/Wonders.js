// Whatever in Diagon Alley minds its own business without anybody's help: paper birds with the post,
// fireworks over the joke shops, books that will not stay on the cart, a fiddle with no fiddler.
import * as T from "three";
import { clock } from "../kit";
import { light as phone } from "../light";
import { ALLEY, X, Z, arch, edge, middle, rise } from "./AlleyLand";

const { sin, cos, PI, max, min, floor, abs, hypot, random, atan2 } = Math;
const at = new T.Object3D(), tint = new T.Color(), ground = (s) => ALLEY.y + rise(middle(s), s);
const GAY = [0xf04a5a, 0xffc030, 0x40c080, 0x4a90f0, 0xb060e0, 0xff8a30, 0xf4ecd8];
const FIRE = [0xff1838, 0xffa000, 0x10d060, 0x1868ff, 0xc020ff, 0xff5a00];
const vertexed = (list, colours) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(list, 3)); if (colours) g.setAttribute("color", new T.Float32BufferAttribute(colours, 3)); g.computeVertexNormals(); return g; };
export function wonders(root, calls, thing, LOTS) {
  const jobs = [], many = (g, m, n, name) => { const o = new T.InstancedMesh(g, m, n); o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.frustumCulled = false; o.name = name; root.add(o); return o; }, lot = (name) => LOTS.find((o) => o.name?.startsWith(name));
  const call = (kind, x, y, z, more) => calls.push({ kind, x, y, z, ...more });

  // Paper birds, folded from letters, beating their wings. When the wall opens a flight of them comes out to look.
  { const N = phone ? 26 : 46, w = 0.24, g = vertexed([0, 0, 0.2, 0, 0.02, -0.16, w, 0, -0.05, 0, 0.02, -0.16, 0, 0, 0.2, -w, 0, -0.05, 0, 0, 0.2, 0.02, -0.07, -0.05, 0, 0.02, -0.26, 0, 0, 0.2, 0, 0.02, -0.26, -0.02, -0.07, -0.05]);
    const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: 0x2a2620 }); mat.onBeforeCompile = (s) => { s.uniforms.clock = clock; s.vertexShader = "uniform float clock;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.y+=abs(position.x)*(.25+1.05*sin(clock*13.+float(gl_InstanceID)*1.7));"); };
    const o = many(g, mat, N, "Paper birds"), born = Array.from({ length: N }, (_, i) => ({ speed: 2.6 + (i * 0.37) % 2.2, high: 3.1 + (i * 0.73) % 3.6, off: (i * 29.7) % 126, way: i % 3 ? 1 : -1 })); for (let i = 0; i < N; i++) o.setColorAt(i, tint.set([0xfff6e0, 0xf4e4b8, 0xffffff, 0xf0c8c0, 0xc8dcf0, 0xfff0d0][i % 6]));
    let open = -99, was = 0; const from = new T.Vector3(), to = new T.Vector3();
    jobs.push((dt, p, t) => {
      if (arch.open > 0.55 && was <= 0.55) open = t; was = arch.open; const k = t - open;
      for (let i = 0; i < N; i++) {
        const b = born[i], spot = (T_, v) => { const l = 124, q = (((b.off + T_ * b.speed) % l) + l) % l, s = 2 + (b.way > 0 ? q : l - q), roam = 1.5 + max(0, s - 108) * 0.3; return v.set(X(middle(s) + roam * sin(T_ * 0.55 + i * 2.1)), ground(s) + b.high + 0.5 * sin(T_ * 0.9 + i), Z(s)); };
        if (i < 16 && k >= 0 && k < 6.5) { const swarm = (T_, v) => { const q = max(0, T_ - i * 0.11), a = i * 2.4; return v.set(ALLEY.x + (0.25 + min(1.7, q * 0.6)) * sin(a + q * 1.3), ALLEY.y + 1.3 + 0.5 * sin(a) + 0.16 * q * q, ALLEY.z - 9 + 5.2 * q - (q > 2.2 ? (q - 2.2) ** 2 * 1.5 : 0)); }; swarm(k, from); swarm(k + 0.06, to); } else { spot(t, from); spot(t + 0.06, to); }
        at.position.copy(from); at.up.set(0.35 * sin(t * 0.7 + i), 1, 0); at.lookAt(to); at.scale.setScalar(1 + (i % 3) * 0.22); at.updateMatrix(); o.setMatrixAt(i, at.matrix);
      }
      o.instanceMatrix.needsUpdate = true;
    }); }

  // Rockets and sparks, all out of one box.
  { const N = phone ? 420 : 700, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), bits = Array.from({ length: N }, () => ({ t: 9, long: 1 })), g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3)); g.setAttribute("size", new T.BufferAttribute(size, 1));
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tall: { value: 600 } }, vertexShader: "attribute float size;attribute vec3 color;varying vec3 c;uniform float tall;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*tall/max(.5,-m.z);}", fragmentShader: "varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=max(smoothstep(.62,.4,d),.8*(1.-d));gl_FragColor=vec4(mix(c,vec3(1.6,1.5,1.3),smoothstep(.3,.05,d)),a);\n#include <colorspace_fragment>\n}" });
    const o = new T.Points(g, mat); o.frustumCulled = false; o.name = "Sparks"; o.renderOrder = 5; root.add(o); let next = 0; const v = new T.Vector3();
    const spark = (x, y, z, vx, vy, vz, c, long, big, fall = 2.2, drag = 1.6) => { const b = bits[next]; Object.assign(b, { x, y, z, vx, vy, vz, long, big, fall, drag, t: 0 }); tint.set(c); col.set([tint.r, tint.g, tint.b], next * 3); next = (next + 1) % N; };
    const burst = (x, y, z, n, power, long = 1.9, big = 1.7) => { const a = FIRE[floor(random() * 6)], c = FIRE[floor(random() * 6)], ring = random() < 0.35; for (let i = 0; i < n; i++) { const h = ring ? 0 : 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - h * h), w = i * 2.39996, k = power * (ring && i % 2 ? 0.55 : 0.92 + 0.16 * random()); spark(x, y, z, r * cos(w) * k, (ring ? r * sin(w) : h) * k, (ring ? 0.2 : r * sin(w)) * k, i % 3 ? a : c, long * (0.7 + 0.5 * random()), big); } };
    const homes = [[83, -1, 13], [45, -1, 12], [83, -1, 13]], fly = []; let wait = 2, wand = 5;
    jobs.push((dt, p, t) => {
      mat.uniforms.tall.value = innerHeight * min(devicePixelRatio, 2) * 0.5;
      if ((wait -= dt) < 0) { const [s, e, h] = homes[floor(random() * 3)]; wait = 2.6 + random() * 4.5; if (abs(Z(s) - p.z) < 95) { const x = X(edge(e, s) + e * 1.5), y = ground(s) + 9, z = Z(s); fly.push({ x, y, z, vx: -e * (1.4 + random()), vz: (random() - 0.5) * 3, up: 10 + random() * 3, t: 0, long: 1 + random() * 0.35 }); call("whizz", x, y - 6, z); } }
      for (let i = fly.length; i--;) { const f = fly[i]; f.t += dt; f.x += (f.vx + 2 * sin(f.t * 17)) * dt; f.y += f.up * dt * (1 - 0.5 * f.t); f.z += (f.vz + 2 * cos(f.t * 17)) * dt; spark(f.x, f.y, f.z, 0, -0.6, 0, 0xffc860, 0.7, 1.1, 0.6); if (f.t > f.long) { fly.splice(i, 1); burst(f.x, f.y, f.z, phone ? 120 : 170, 7 + random() * 2.4); call("burst", f.x, f.y - 7, f.z); } }
      // Somebody trying wands, with mixed success.
      if ((wand -= dt) < 0) { wand = 5 + random() * 9; const l = lot("Ollivanders"), [x, z] = l.out(0.3, 0.7); if (hypot(x - p.x, z - p.z) < 45) { burst(x, l.y + 1.5, z, 26, 2.3, 1, 0.34); call("poof", x, l.y + 1.5, z); } }
      for (let i = 0; i < N; i++) { const b = bits[i]; b.t += dt; if (b.t > b.long) { size[i] = 0; continue; } const k = Math.exp(-b.drag * dt); b.vx *= k; b.vz *= k; b.vy = b.vy * k - b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; pos.set([b.x, b.y, b.z], i * 3); size[i] = b.big * (1 - (b.t / b.long) ** 2) * (0.75 + 0.25 * sin(t * 40 + i)); }
      for (const n of ["position", "color", "size"]) g.attributes[n].needsUpdate = true;
    }); }

  // Bubbles that do not burst, from the joke shop and the ice-cream parlour.
  { const N = phone ? 22 : 40, o = many(new T.SphereGeometry(1, 14, 10), new T.MeshPhongMaterial({ transparent: true, opacity: 0.34, depthWrite: false, specular: 0xffffff, shininess: 120 }), N, "Bubbles"); o.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "float rim_=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));diffuseColor.a=.07+.85*rim_*rim_*rim_+.8*smoothstep(.5,1.,reflectedLight.directSpecular.g);outgoingLight+=diffuseColor.rgb*.35*rim_;\n#include <opaque_fragment>"); }; o.renderOrder = 4; o.setColorAt(0, tint);
    jobs.push((dt, p, t) => { for (let i = 0; i < N; i++) { const s0 = i % 2 ? 43 : 60, l = 14 + (i % 5) * 2, k = ((t * 0.8 + i * 3.1) % l) / l, s = s0 + 4.5 * sin(i * 5.1 + k * 3), u = edge(-1, s) + 1 + k * 3.4 + 0.5 * sin(t * 0.7 + i); at.up.set(0, 1, 0); at.position.set(X(u), ground(s) + 1 + 6 * k + 0.2 * sin(t * 1.3 + i * 2), Z(s)); at.rotation.set(0, 0, 0); at.scale.setScalar((0.07 + (i % 4) * 0.045) * min(1, k * 12, (1 - k) * 12)); at.scale.y *= 1 + 0.07 * sin(t * 5 + i); at.updateMatrix(); o.setMatrixAt(i, at.matrix); o.setColorAt(i, tint.setHSL((t * 0.07 + i * 0.17) % 1, 0.85, 0.68)); } o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; }); }

  // Books that have left the cart and go round above it like gulls.
  { const N = 9, half = new T.BoxGeometry(0.24, 0.035, 0.34).translate(0.12, 0, 0), page = new T.BoxGeometry(0.21, 0.04, 0.3).translate(0.11, 0.03, 0), cover = many(half, new T.MeshLambertMaterial(), N * 2, "Flying books"), paper = many(page, new T.MeshLambertMaterial({ color: 0xf0e6cc }), N * 2, "Flying books"), m = new T.Matrix4(), w = new T.Matrix4(); for (let i = 0; i < N * 2; i++) cover.setColorAt(i, tint.set([0x8a2430, 0x24508a, 0x2a6a4a, 0x6a3a8a, 0x9a6a20][floor(i / 2) % 5]));
    jobs.push((dt, p, t) => { for (let i = 0; i < N; i++) { const s = 30.4, a = t * (0.55 + 0.05 * (i % 3)) + i * 0.7 * 2, r = 1.1 + (i % 3) * 0.42, x = X(middle(s) - 0.8) + r * 1.15 * cos(a), z = Z(s) + r * 1.7 * sin(a); at.position.set(x, ground(s) + 3 + (i % 4) * 0.42 + 0.22 * sin(t * 1.7 + i * 2), z); at.rotation.set(0.12 * sin(t + i), atan2(-sin(a) * 1.15, cos(a) * 1.7), 0.32, "YXZ"); at.scale.setScalar(1.15); at.updateMatrix(); const flap = 0.35 + 0.65 * sin(t * 7 + i * 1.9); for (const e of [0, 1]) { w.makeRotationZ(flap); m.copy(at.matrix); if (e) m.multiply(new T.Matrix4().makeRotationY(PI)); m.multiply(w); cover.setMatrixAt(i * 2 + e, m); paper.setMatrixAt(i * 2 + e, m); } } cover.instanceMatrix.needsUpdate = paper.instanceMatrix.needsUpdate = true; }); }

  // Coloured steam from the potion makers.
  { const list = [["Slug", 0xb080e0, 0.3], ["Mr Mulpepper", 0x70d890, -0.3], ["J. Pippin", 0xf0b850, 0.3], ["Potage", 0x80d8d0, -0.32]].map(([n, c, k]) => { const l = lot(n), [x, z] = l.out(l.w * k, 0.9); return [x, l.y + 3.4, z, c, l]; }), M = phone ? 12 : 20, N = M * list.length, g = new T.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 4); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 4));
    const c = document.createElement("canvas"); c.width = c.height = 64; const q = c.getContext("2d"), f = q.createRadialGradient(32, 32, 2, 32, 32, 32); f.addColorStop(0, "rgba(255,255,255,.55)"); f.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = f; q.fillRect(0, 0, 64, 64);
    const o = new T.Points(g, new T.PointsMaterial({ map: new T.CanvasTexture(c), size: 1.5, transparent: true, depthWrite: false, vertexColors: true })); o.frustumCulled = false; o.name = "Steam"; o.renderOrder = 4; root.add(o);
    jobs.push((dt, p, t) => { list.forEach(([x, y, z, colour, l], j) => { tint.set(colour); for (let i = 0; i < M; i++) { const n = j * M + i, k = (t * 0.17 + i / M + j * 0.3) % 1; pos.set([x + sin(l.yaw) * (0.3 + k * 1.6) + 0.35 * sin(i * 2 + t * 0.6) * k, y + k * 4.4, z + cos(l.yaw) * (0.3 + k * 1.6) + 0.35 * cos(i * 3 + t * 0.5) * k], n * 3); col.set([tint.r, tint.g, tint.b, 0.5 * sin(PI * k ** 0.6)], n * 4); } }); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; }); }

  // A team of players no longer than a hand, at practice outside the Quidditch shop, after a gold spark.
  { const parts = [], tone = (g, c) => { const n = g.toNonIndexed(), k = n.attributes.position.count; tint.set(c); n.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: k * 3 }, (_, i) => [tint.r, tint.g, tint.b][i % 3]), 3)); parts.push(n); };
    tone(new T.BoxGeometry(0.02, 0.02, 0.44), 0xa87848); tone(new T.ConeGeometry(0.05, 0.16, 6).rotateX(PI / 2).translate(0, 0, -0.27), 0xc8a050); tone(new T.CapsuleGeometry(0.045, 0.12, 2, 6).rotateX(0.7).translate(0, 0.1, 0.03), 0xffffff); tone(new T.SphereGeometry(0.042, 7, 6).translate(0, 0.21, 0.11), 0xe8b890); tone(new T.ConeGeometry(0.1, 0.24, 5).rotateX(-1.2).translate(0, 0.09, -0.12), 0xffffff);
    const pos = [], col = []; for (const g of parts) { pos.push(...g.attributes.position.array); col.push(...g.attributes.color.array); } const N = 7, o = many(vertexed(pos, col), new T.MeshLambertMaterial({ vertexColors: true }), N, "Toy players"); for (let i = 0; i < N; i++) o.setColorAt(i, tint.set(i === 6 ? 0xffd040 : i % 2 ? 0xff5050 : 0x60a0ff)); const a = new T.Vector3(), b = new T.Vector3();
    jobs.push((dt, p, t) => { const l = lot("Quality"), [x, z] = l.out(-0.5, 2.1), y = l.y + 2.7, path = (T_, i, v) => { const w = T_ * 1.5 - i * 0.36; return v.set(x + 1.15 * sin(w) * cos(w * 0.31), y + 0.42 * sin(w * 1.7 + 1) + 0.12 * sin(i * 3), z + 1.7 * cos(w * 0.77 + 0.4)); }; for (let i = 0; i < N; i++) { const k = i === 6 ? -1.4 : i; path(t, k, a); path(t + 0.04, k, b); at.up.set(0.5 * sin(t * 1.5 - k * 0.36), 1, 0); at.position.copy(a); at.lookAt(b); at.scale.setScalar(i === 6 ? 0.45 : 1); at.updateMatrix(); o.setMatrixAt(i, at.matrix); } o.instanceMatrix.needsUpdate = true; }); }

  // The fiddle.
  { const s = 53.5, x = X(edge(1, s) - 1.15), z = Z(s), y = ground(s) + 1.55; let bar = -1;
    const fiddle = thing((m) => { m.ball("oak", 0xb8602c, 0, 0, 0, 0.27, 0.27, 0.08, 14).ball("oak", 0xb8602c, 0, 0.19, 0, 0.21, 0.23, 0.08, 14).beam("plain", 0x1c1512, [0, 0.12, 0.05], [0, 0.58, 0.05], 0.03, 0.02).ball("oak", 0x9a4a20, 0, 0.61, 0.04, 0.06, 0.08, 0.06, 8); for (const e of [-1, 0, 1]) m.beam("gilt", 0xe8dcc0, [e * 0.012, -0.1, 0.066], [e * 0.008, 0.56, 0.066], 0.003); }), bow = thing((m) => m.beam("oak", 0x7a4a2a, [-0.36, 0, 0.02], [0.36, 0, 0.02], 0.014).beam("cloth", 0xf4eee0, [-0.34, 0, 0], [0.34, 0, 0], 0.006));
    fiddle.name = bow.name = "Fiddle";
    jobs.push((dt, p, t) => { const near = hypot(x - p.x, z - p.z) < 60; fiddle.visible = bow.visible = near; if (!near) { bar = -1; return; } const beat = t / 1.26, n = floor(beat), k = beat * 6; if (n !== bar) { bar = n; call("jig", x, y, z, { bar: n % 16 }); } fiddle.position.set(x, y + 0.08 * sin(t * 2.49), z); fiddle.rotation.set(-0.35, -PI / 2 + 0.3 * sin(t * 1.24), 0.5 + 0.12 * sin(t * 2.49), "YXZ"); bow.position.copy(fiddle.position); bow.quaternion.copy(fiddle.quaternion); bow.translateZ(0.075); bow.translateY(0.06); bow.translateX(0.2 * (abs((k % 2) - 1) * 2 - 1)); bow.rotateZ(0.12 * sin(k * 1.1)); }); }

  // Brooms that have been told to get on with it.
  for (const [s, e] of [[34, 1], [88.4, -1], [6.8, 1]]) { const broom = thing((m) => m.beam("oak", 0xb8845a, [0, 0.3, 0], [0, 1.5, 0], 0.035).lathe("cloth", 0xb89a58, 0, 0, 0, [[0.03, 0], [0.13, 0.02], [0.1, 0.26], [0.03, 0.42]], 10)); broom.name = "Sweeping broom"; let last = 0; jobs.push((dt, p, t) => { const S = s + 1.6 * sin(t * 0.21), x = X(edge(e, S) - e * 1.35), z = Z(S), near = hypot(x - p.x, z - p.z) < 45; broom.visible = near; if (!near) return; const w = sin(t * 3.1); broom.position.set(x + 0.18 * w, ground(S) + 0.03 + 0.05 * max(0, cos(t * 3.1)), z); broom.rotation.set(0.12, 0, 0.34 * w); if (t - last > 2.03) { last = t; call("sweep", x, ground(S), z); } if (t < last) last = t; }); }
  return (dt, p, t) => { for (const f of jobs) f(dt, p, t); };
}
