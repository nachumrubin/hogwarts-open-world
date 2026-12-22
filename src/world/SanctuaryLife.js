// Small lives of the sanctuary: songbirds, butterflies, dragonflies, fireflies,
// drifting seed and falling leaves. All of it carries on without the player.
import * as T from "three";
import { camera, clock, day, glowTexture } from "../kit";
import { height, range, seeded, pick } from "../land";
import { creature } from "../creatures";
import { group } from "../sculpt";
import { elder, giant, giantTop, hollow, meadow, pool, shore, smooth } from "./SanctuaryLand";
const { PI, sin, cos, hypot, atan2, max, min, random } = Math;
const between = (a, b) => a + (b - a) * random();

const triangles = (list, colors) => {
  const g = new T.BufferGeometry(), c = new T.Color(), rgb = [];
  g.setAttribute("position", new T.Float32BufferAttribute(list.flat(2), 3));
  colors.forEach((v) => { c.set(v); for (let i = 0; i < 3; i++) rgb.push(c.r, c.g, c.b); });
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  return g;
};
// Wings hinge on the body line. `beat` is each instance's own wing angle.
function flutter(material) {
  material.onBeforeCompile = (s) => {
    s.vertexShader = "attribute float beat;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      float a=beat*smoothstep(.0,.004,abs(position.x));
      transformed.xy=vec2(position.x*cos(a),position.y+abs(position.x)*sin(a));`);
  };
  material.customProgramCacheKey = () => "glen wings";
  return material;
}
function flyers(parent, geometry, count, material) {
  const mesh = new T.InstancedMesh(geometry, material, count);
  const beat = new T.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage);
  mesh.geometry.setAttribute("beat", beat);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return { mesh, beat };
}
export function wildlife(parent, herd) {
  const root = group(parent);
  root.name = "Sanctuary wildlife";
  const pose = new T.Object3D(), color = new T.Color();
  const winged = () => flutter(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));

  // Butterflies wander from flower to flower and settle.
  const quarter = (s) => [
    [[0, 0, 0.004], [s * 0.028, 0, 0.026], [s * 0.034, 0, 0.006]], [[0, 0, 0.004], [s * 0.034, 0, 0.006], [0, 0, -0.006]],
    [[0, 0, -0.002], [s * 0.026, 0, -0.004], [s * 0.019, 0, -0.026]], [[0, 0, -0.002], [s * 0.019, 0, -0.026], [0, 0, -0.012]],
  ];
  const butterfly = flyers(root, triangles([...quarter(1), ...quarter(-1)], Array(8).fill(0xffffff)), 26, winged());
  butterfly.mesh.geometry.scale(1.25, 1.25, 1.25);
  const flies = seeded(414, () => Array.from({ length: 26 }, (_, i) => {
    butterfly.mesh.setColorAt(i, color.set(pick([0xf4efe2, 0xf4efe2, 0x7fa3e0, 0xe9a640, 0xf0d870])));
    return { x: range(570, 608), z: range(-172, -130), y: 1, yaw: range(0, 6.28), to: null, sit: range(0, 5), k: i * 1.7 };
  }));
  // Dragonflies hold station over the water, then dart.
  const dart = flyers(root, triangles([
    ...[1, -1].flatMap((s) => [[[0, 0, 0.012], [s * 0.052, 0, 0.022], [s * 0.05, 0, 0.012]], [[0, 0, 0], [s * 0.048, 0, -0.008], [s * 0.046, 0, -0.018]]]),
    [[-0.0035, 0, 0.026], [0.0035, 0, 0.026], [0, 0, -0.056]], [[0, 0.004, 0.026], [0, -0.004, 0.026], [0, 0, -0.056]],
  ], [0xc8dce4, 0xc8dce4, 0xc8dce4, 0xc8dce4, 0x2c8fb8, 0x2c8fb8]), 5, winged());
  const darts = Array.from({ length: 5 }, (_, i) => ({ x: pool.x + i - 2, z: pool.z + i - 2, y: 0.5, yaw: 0, tx: pool.x, tz: pool.z, ty: 0.5, until: 0 }));

  // A small flock feeds in the short grass and flushes to cover when hurried.
  const birdShape = () => {
    const parts = [], tones = [], ring = (z, r, y) => Array.from({ length: 6 }, (_, k) => [cos(k * 1.047) * r, y + sin(k * 1.047) * r, z]);
    const body = [[0.078, 0.004, 0.036], [0.06, 0.02, 0.034], [0.036, 0.026, 0.028], [0, 0.036, 0.01], [-0.045, 0.026, 0.008], [-0.075, 0.009, 0.014]].map(([z, r, y]) => ring(z, r, y));
    for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) {
      const q = (k + 1) % 6, upper = k < 3;
      parts.push([body[i][k], body[i + 1][k], body[i + 1][q]], [body[i][k], body[i + 1][q], body[i][q]]);
      const tone = upper ? 0x6d5f4b : i < 3 ? 0xc8713c : 0xd9d0bd;
      tones.push(tone, tone);
    }
    parts.push([[-0.006, 0.036, 0.075], [0.006, 0.036, 0.075], [0, 0.034, 0.094]], [[-0.014, 0.016, -0.07], [0.014, 0.016, -0.07], [0, 0.02, -0.135]]);
    tones.push(0x3a332c, 0x574a3a);
    for (const s of [1, -1]) {
      parts.push([[s * 0.012, 0.028, 0.03], [s * 0.1, 0.028, 0.012], [s * 0.014, 0.028, -0.034]], [[s * 0.1, 0.028, 0.012], [s * 0.085, 0.028, -0.032], [s * 0.014, 0.028, -0.034]]);
      tones.push(0x5e513f, 0x4b4135);
    }
    return triangles(parts, tones);
  };
  const birdMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  birdMaterial.onBeforeCompile = (s) => {
    s.vertexShader = "attribute float beat;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      // Folded wings lie along the back.
      float w=smoothstep(.03,.1,abs(position.x));
      float folded=step(9.,beat);
      transformed.x=mix(position.x,position.x*.3,w*folded);
      transformed.z=mix(position.z,position.z-.045,w*folded);
      transformed.y+=mix(sin(beat)*w*.085,.006*w,folded);`);
  };
  birdMaterial.customProgramCacheKey = () => "glen birds";
  const bird = flyers(root, birdShape(), 11, birdMaterial);
  const perches = [];
  const [x0, y0, z0] = giant.from, [x1, y1, z1] = giant.to;
  for (let i = 0; i < 9; i++) {
    const t = 0.12 + i * 0.095, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    perches.push([x, giantTop(x, z) + 0.12, z]);
  }
  for (let i = 0; i < 6; i++) perches.push([elder.x + 7 * cos(i * 1.05), height(elder.x, elder.z) + 10 + i * 0.6, elder.z + 7 * sin(i * 1.05)]);
  let feeding = [589, -156], move = 20;
  const settle = (b, i) => {
    const a = i * 2.4, r = 0.7 + i * 0.32;
    return [feeding[0] + cos(a) * r, 0, feeding[1] + sin(a) * r];
  };
  const birds = Array.from({ length: 11 }, (_, i) => ({ at: new T.Vector3(...settle(null, i)), yaw: i, state: "feed", from: null, to: null, t: 0, wait: i, hop: 0 }));
  for (const b of birds) b.at.y = height(b.at.x, b.at.z);
  function takeOff(b, to, state, delay = 0) {
    b.from = b.at.clone();
    b.to = new T.Vector3(...to);
    b.t = -delay;
    b.long = 1 / max(1, b.from.distanceTo(b.to) / 7.5);
    b.state = "fly";
    b.next = state;
  }

  // Night and day motes share one cloud: seed and pollen, then fireflies.
  const n = 150, seeds = seeded(9001, () => Array.from({ length: n }, () => {
    let x, z;
    do { x = range(556, 622); z = range(-190, -120); } while (meadow(x, z) > 1.05);
    return [x, height(x, z) + range(0.25, 1) ** 2 * 4.2, z, range(0, 100)];
  }));
  const cloud = new T.BufferGeometry();
  cloud.setAttribute("position", new T.Float32BufferAttribute(seeds.flatMap(([x, y, z]) => [x, y, z]), 3));
  cloud.setAttribute("phase", new T.Float32BufferAttribute(seeds.map((s) => s[3]), 1));
  const moteUniforms = { clock, day, map: { value: glowTexture() }, wet: { value: 0 } };
  const motes = new T.Points(cloud, new T.ShaderMaterial({
    uniforms: moteUniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float phase;uniform float clock,day;varying float glow;
      void main(){vec3 p=position;float t=clock*.21+phase;
      p+=vec3(sin(t*1.3)+.4*sin(t*3.1),.45*sin(t*.9+phase),cos(t*1.1)+.4*cos(t*2.7));
      vec4 v=modelViewMatrix*vec4(p,1.);
      // Each firefly keeps its own slow signal.
      float signal=smoothstep(.55,1.,sin(clock*(.7+fract(phase)*.7)+phase*7.));
      float use=mix(step(fract(phase*3.7),.42)*signal,.16,day);
      glow=use;
      gl_PointSize=min(26.,mix(120.,34.,day)/-v.z)*step(.004,use)*(innerScale());
      gl_Position=projectionMatrix*v;}`.replace("void main", "uniform float scale;float innerScale(){return scale;}\nvoid main"),
    fragmentShader: `uniform sampler2D map;uniform float day,wet;varying float glow;
      void main(){float a=texture2D(map,gl_PointCoord).a;
      gl_FragColor=vec4(mix(vec3(.86,1.,.42),vec3(1.,.95,.78),day),a*glow*(1.-wet)*mix(1.,.9,day));
      #include <colorspace_fragment>
      }`,
  }));
  moteUniforms.scale = { value: 1 };
  motes.frustumCulled = false;
  root.add(motes);

  // Gold leaves let go of the trees one by one.
  const leafCount = 44, leafGeometry = triangles([
    [[-0.05, 0, 0], [0, 0.008, 0.03], [0.05, 0, 0]], [[-0.05, 0, 0], [0.05, 0, 0], [0, 0.008, -0.03]]], [0xffffff, 0xe8e0d0]);
  const leaves = new T.InstancedMesh(leafGeometry, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), leafCount);
  const drops = seeded(5150, () => Array.from({ length: leafCount }, (_, i) => {
    leaves.setColorAt(i, color.set(pick([0xe0a03a, 0xc9762c, 0xb8b04a, 0xd9bc58])));
    const a = range(0, 6.28), r = range(9, 31), x = hollow.x + cos(a) * r, z = hollow.z + sin(a) * r;
    return { x, z, y: height(x, z), top: range(9, 17), k: range(0, 100), v: range(0.55, 0.95) };
  }));
  leaves.frustumCulled = false;
  root.add(leaves);

  // Ripples where a muzzle or a dragonfly touches the pool.
  const ringMaterial = new T.ShaderMaterial({
    uniforms: { day }, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 u;varying float age;void main(){u=uv*2.-1.;age=instanceColor.r;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float day;varying vec2 u;varying float age;void main(){float r=length(u);
      float w=smoothstep(.09,.0,abs(r-age*.92))+.5*smoothstep(.07,.0,abs(r-age*.62));
      gl_FragColor=vec4(vec3(.82,.9,.9)*(.12+.88*day),w*(1.-age)*.42);
      #include <colorspace_fragment>
      }`,
  });
  const ripples = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), ringMaterial, 10);
  ripples.instanceColor = new T.InstancedBufferAttribute(new Float32Array(30).fill(1), 3);
  ripples.frustumCulled = false;
  ripples.renderOrder = 3;
  root.add(ripples);
  const rings = Array.from({ length: 10 }, () => ({ x: 0, z: 0, age: 1, size: 1 }));
  let nextRing = 0, slot = 0;
  const ripple = (x, z, size) => { rings[slot++ % 10] = { x, z, age: 0, size }; };

  // A tawny owl roosts on the fallen giant. It wakes and watches after sunset.
  const roost = group(root, x0 + (x1 - x0) * 0.76, 0, z0 + (z1 - z0) * 0.76);
  roost.position.y = giantTop(roost.position.x, roost.position.z) - 0.02;
  roost.rotation.y = 3.7;
  const owl = creature(roost, "owl", 1.05, 0.7);
  owl.range = 58;
  owl.radius = 5;

  const shy = (p, speed) => (p.fly ? 12 : speed > 4 ? 13 : speed > 0.6 ? 6.5 : 2.6);
  return (dt, p, speed) => {
    const t = clock.value, light = day.value, dry = p.weather === "Rain" ? 0 : 1;
    moteUniforms.wet.value += ((1 - dry) - moteUniforms.wet.value) * min(1, dt);
    moteUniforms.scale.value = innerHeight / 700;

    butterfly.mesh.visible = light > 0.25 && dry > 0;
    if (butterfly.mesh.visible) {
      flies.forEach((f, i) => {
        if (f.sit > 0) {
          f.sit -= dt;
          if (hypot(f.x - p.x, f.z - p.z) < 1.8 && speed > 0.4) f.sit = 0;
          if (f.sit <= 0) f.to = [f.x + between(-6, 6), f.z + between(-6, 6)];
        } else {
          if (!f.to || meadow(...f.to) > 0.98 || shore(...f.to) < 1.1) f.to = [between(566, 612), between(-176, -128)];
          const want = atan2(f.to[0] - f.x, f.to[1] - f.z) + 1.1 * sin(t * 2.3 + f.k);
          f.yaw += Math.atan2(sin(want - f.yaw), cos(want - f.yaw)) * min(1, dt * 4);
          f.x += sin(f.yaw) * dt * 1.15;
          f.z += cos(f.yaw) * dt * 1.15;
          if (hypot(f.to[0] - f.x, f.to[1] - f.z) < 0.5) { f.sit = between(2, 9); f.to = null; }
        }
        const base = height(f.x, f.z) + (f.sit > 0 ? 0.27 : 0.75 + 0.4 * sin(t * 1.3 + f.k) + 0.12 * sin(t * 7 + f.k));
        f.y += (base - f.y) * min(1, dt * 3.5);
        pose.position.set(f.x, f.y, f.z);
        pose.rotation.set(f.sit > 0 ? 0 : -0.25, f.yaw, 0, "YXZ");
        pose.scale.setScalar(1);
        pose.updateMatrix();
        butterfly.mesh.setMatrixAt(i, pose.matrix);
        butterfly.beat.setX(i, f.sit > 0 ? 0.95 + 0.42 * sin(t * 1.4 + f.k) : 0.35 + 1.05 * sin(t * 21 + f.k));
      });
      butterfly.mesh.instanceMatrix.needsUpdate = butterfly.beat.needsUpdate = true;
    }
    dart.mesh.visible = light > 0.5 && dry > 0;
    if (dart.mesh.visible) {
      darts.forEach((f, i) => {
        if (t > f.until) {
          const a = between(0, 2 * PI), r = between(1, 6.5);
          f.tx = pool.x + 1.15 * r * cos(a);
          f.tz = pool.z + r * sin(a);
          f.ty = between(0.22, 0.9);
          f.until = t + between(1.2, 4.2);
          if (f.ty < 0.3) ripple(f.x, f.z, 0.6);
        }
        const k = min(1, dt * 3.2), dx = f.tx - f.x, dz = f.tz - f.z;
        if (hypot(dx, dz) > 0.2) f.yaw = atan2(dx, dz);
        f.x += dx * k; f.z += dz * k; f.y += (f.ty - f.y) * k;
        pose.position.set(f.x + 0.02 * sin(t * 9 + i), pool.y + f.y + 0.015 * sin(t * 7 + i), f.z);
        pose.rotation.set(0, f.yaw, 0);
        pose.scale.setScalar(1.1);
        pose.updateMatrix();
        dart.mesh.setMatrixAt(i, pose.matrix);
        dart.beat.setX(i, 0.4 * sin(t * 90 + i));
      });
      dart.mesh.instanceMatrix.needsUpdate = dart.beat.needsUpdate = true;
    }

    // Birds.
    const roosting = light < 0.2 || !dry;
    const threat = birds.some((b) => b.state === "feed" && hypot(b.at.x - p.x, b.at.z - p.z, max(0, p.y - b.at.y - 2) * 0.6) < shy(p, speed))
      || birds.some((b) => b.state === "feed" && herd.animals.some((a) => a.speed > 2 && hypot(a.x - b.at.x, a.z - b.at.z) < 2.6));
    move -= dt;
    if ((threat || roosting) && birds.some((b) => b.state === "feed")) {
      birds.forEach((b, i) => { if (b.state === "feed") takeOff(b, perches[(i * 4 + slot) % perches.length], "perch", i * 0.05 + between(0, 0.12)); });
      move = between(16, 28);
    } else if (move < 0 && !roosting) {
      const spot = [[589, -156], [594, -147], [581, -149], [585, -171], [600, -157]][Math.floor(between(0, 5))];
      if (hypot(spot[0] - p.x, spot[1] - p.z) > 9) {
        feeding = spot;
        birds.forEach((b, i) => {
          const to = settle(b, i);
          to[1] = height(to[0], to[2]);
          if (b.state !== "fly") takeOff(b, to, "feed", i * 0.35 + between(0, 0.5));
        });
      }
      move = between(35, 70);
    }
    birds.forEach((b, i) => {
      let beat = 9;
      if (b.state === "fly") {
        b.t += dt * (b.t < 0 ? 1 : b.long);
        const u = min(1, max(0, b.t)), e = u * u * (3 - 2 * u);
        const x = b.at.x, z = b.at.z;
        b.at.lerpVectors(b.from, b.to, e);
        b.at.y += sin(u * PI) * (1.4 + b.from.distanceTo(b.to) * 0.1) + 0.14 * sin(u * 24 + i);
        if (hypot(b.at.x - x, b.at.z - z) > 0.002) b.yaw = atan2(b.at.x - x, b.at.z - z);
        if (b.t > 0) beat = sin(u * 24 + i) > -0.3 || u < 0.2 || u > 0.85 ? (t * 46 + i) % 6.28 : 0.2;
        if (b.t >= 1) { b.state = b.next; b.at.copy(b.to); }
      } else if (b.state === "feed") {
        b.wait -= dt;
        if (b.wait < 0) {
          b.wait = between(0.5, 2.6);
          b.yaw += between(-1.1, 1.1);
          b.hop = random() < 0.65 ? 1 : 0;
        }
        if (b.hop > 0) {
          b.hop = max(0, b.hop - dt * 5.5);
          const s = dt * 0.9, x = b.at.x + sin(b.yaw) * s, z = b.at.z + cos(b.yaw) * s;
          if (shore(x, z) > 1.05) { b.at.x = x; b.at.z = z; }
        }
        b.at.y = height(b.at.x, b.at.z) + 0.05 * sin(b.hop * PI);
      } else if (random() < dt * 0.4) b.yaw += between(-0.8, 0.8);
      const peck = b.state === "feed" && b.hop === 0 && sin(t * 3.1 + i * 2) > 0.45 ? 0.75 : 0;
      pose.position.copy(b.at);
      pose.rotation.set(b.state === "fly" ? -0.1 : peck - 0.22, b.yaw, 0, "YXZ");
      pose.scale.setScalar(1.12);
      pose.updateMatrix();
      bird.mesh.setMatrixAt(i, pose.matrix);
      bird.beat.setX(i, beat);
    });
    bird.mesh.instanceMatrix.needsUpdate = bird.beat.needsUpdate = true;

    drops.forEach((f, i) => {
      const cycle = (t * f.v + f.k) % (f.top + 14), y = max(0.03, f.top - cycle), air = y > 0.03 ? 1 : 0;
      pose.position.set(f.x + 1.3 * sin(cycle * 0.7 + f.k), f.y + y, f.z + 1.1 * cos(cycle * 0.55 + f.k));
      if (!air) pose.position.y = height(pose.position.x, pose.position.z) + 0.04;
      pose.rotation.set(air * 0.9 * sin(cycle * 1.9), f.k + air * cycle * 0.8, air * 0.8 * cos(cycle * 1.6));
      pose.scale.setScalar(smooth(f.top + 14, f.top + 11, cycle) * smooth(0, 0.6, cycle));
      pose.updateMatrix();
      leaves.setMatrixAt(i, pose.matrix);
    });
    leaves.instanceMatrix.needsUpdate = true;

    if (t > nextRing) {
      nextRing = t + between(0.7, 1.3);
      for (const a of herd.drinkers()) ripple(a.x + sin(a.yaw) * 1.45 * a.scale, a.z + cos(a.yaw) * 1.45 * a.scale, 1.7);
    }
    rings.forEach((r, i) => {
      r.age = min(1, r.age + dt * 0.55);
      pose.position.set(r.x, pool.y + 0.02, r.z);
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(r.age < 1 ? r.size : 0);
      pose.updateMatrix();
      ripples.setMatrixAt(i, pose.matrix);
      ripples.instanceColor.setX(i, r.age);
    });
    ripples.instanceMatrix.needsUpdate = ripples.instanceColor.needsUpdate = true;

    const od = hypot(p.x - roost.position.x, p.z - roost.position.z);
    owl.track = od < 16 && light < 0.5 ? T.MathUtils.clamp(Math.atan2(sin(atan2(p.x - roost.position.x, p.z - roost.position.z) - roost.rotation.y), cos(atan2(p.x - roost.position.x, p.z - roost.position.z) - roost.rotation.y)), -1.2, 1.2) : 0;
    owl.pose(light > 0.5 ? "Idle" : t % 23 < 4 ? "Preen" : "Watch", light > 0.5 ? 0.5 : 1);
  };
}
