// School paths and ray deformation adapted from Abyssal Garden (MIT).
import * as T from "three";
import { scene, clock } from "../kit";
import { rand, range, sin, cos, tau, height, clamp } from "../land";
import { meshManta } from "./Garden";

function trout() {
  const g = new T.BufferGeometry(),
    xyz = [],
    colors = [],
    idx = [];
  const pt = (x, y, z, color) => {
    xyz.push(x, y, z);
    colors.push(...new T.Color(color).toArray());
    return xyz.length / 3 - 1;
  };
  const sections = [
    [0.5, 0.012, 0.01],
    [0.42, 0.064, 0.046],
    [0.31, 0.104, 0.068],
    [0.18, 0.122, 0.078],
    [0.04, 0.123, 0.074],
    [-0.15, 0.103, 0.058],
    [-0.28, 0.067, 0.031],
    [-0.38, 0.032, 0.019],
  ];
  for (const [i, [x, h, w]] of sections.entries())
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16,
        y = sin(a),
        v = pt(
          x,
          h * y,
          w * cos(a),
          y > 0.55
            ? 0x344e47
            : y > 0.28
              ? 0x778778
              : y > -0.1
                ? 0xe5bb80
                : y > -0.5
                  ? 0xc7ddda
                  : 0xf9f5da,
        );
      if (i) {
        const b = j === 15 ? v - 15 : v + 1;
        idx.push(v - 16, v, b, b, b - 16, v - 16);
      }
    }
  function fin(a, b, c, d) {
    const n = pt(...a, 0x986541);
    pt(...b, 0xcf9263);
    pt(...c, 0x865843);
    pt(...d, 0xc0835a);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  fin([-0.35, 0.033, 0], [-0.56, 0.144, 0], [-0.499, 0, 0], [-0.38, 0, 0]);
  fin([-0.35, -0.033, 0], [-0.56, -0.144, 0], [-0.499, 0, 0], [-0.38, 0, 0]);
  fin(
    [0.063, 0.105, 0],
    [-0.033, 0.211, 0],
    [-0.129, 0.2, 0],
    [-0.12, 0.093, 0],
  );
  for (const s of [-1, 1]) {
    fin(
      [0.26, -0.025, s * 0.069],
      [0.12, -0.103, s * 0.16],
      [0.08, -0.085, s * 0.14],
      [0.19, -0.033, s * 0.07],
    );
    fin(
      [-0.08, -0.093, 0],
      [-0.183, -0.16, s * 0.05],
      [-0.23, -0.138, s * 0.05],
      [-0.17, -0.074, 0],
    );
    for (const [r, z, col] of [
      [0.031, 0.059, 0xffce73],
      [0.021, 0.062, 0x091418],
      [0.006, 0.064, 0xfffeee],
    ]) {
      const c = pt(0.362, 0.027, s * z, col);
      for (let j = 0; j <= 10; j++) {
        const a = (tau * j) / 10;
        const v = pt(
          0.362 + r * sin(a),
          0.027 + r * cos(a),
          s * (z - 0.21 * r * sin(a)),
          col,
        );
        if (j) idx.push(c, v - 1, v);
      }
    }
  }
  g.setIndex(idx);
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.23,
    side: T.DoubleSide,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.vertexShader =
      "uniform float clock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      vec3 transformed=position;
      transformed.z+=sin(clock*9.+float(gl_InstanceID)*1.71+position.x*5.)*.19*(.25-position.x);`,
      );
    s.fragmentShader =
      "varying vec3 fishPoint;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      vec2 q=fishPoint.xy*vec2(29.,34.);
      q.x+=.5*mod(floor(q.y),2.);
      if(fishPoint.x<.29&&fishPoint.y>-.03) diffuseColor.rgb*=.65+.35*smoothstep(.04,.29,length(fract(q)-.5));`,
      );
    s.vertexShader =
      "varying vec3 fishPoint;\n" +
      s.vertexShader.replace(
        "vec3 transformed=position;",
        "fishPoint=position;vec3 transformed=position;",
      );
  };
  return new T.InstancedMesh(g, m, 2400);
}
export function shoals() {
  const fish = trout(),
    schools = [];
  fish.name = "Lake trout and char";
  fish.frustumCulled = false;
  scene.add(fish);
  const obj = new T.Object3D(),
    target = new T.Vector3(),
    tint = new T.Color();
  function school(x, y, z, r, count, size) {
    const phase = rand() * tau,
      rate = range(0.09, 0.21) * (rand() < 0.5 ? -1 : 1);
    const color = [0xd9efff, 0x98b6aa, 0xffd28a, 0xb6ccea][schools.length % 4];
    const members = Array.from({ length: count }, () => [
      range(-6, 6) / r,
      range(-2.4, 2.4),
      range(-1.4, 1.4),
      size * range(0.7, 1.24),
    ]);
    schools.push({ x, y, z, r, phase, rate, color, members });
  }
  for (const site of [
    [-248, -42, 364],
    [-242, -36, 352],
    [-212, -38, 348],
    [-251, -8, 355],
    [-256, -6, 574],
    [-252, -5, 602],
    [-243, -22, 370],
  ])
    school(...site, 9, 36, 0.64);
  for (let i = 0; i < 196; i++) {
    const a = tau * rand(),
      r = Math.sqrt(rand()) * 0.87,
      x = -250 + 385 * r * cos(a),
      z = 350 + 292 * r * sin(a);
    const y = height(x, z);
    if (y < -11)
      school(
        x,
        range(y + 7, -4),
        z,
        range(6, 16),
        Math.floor(range(13, 46)),
        range(0.28, 1.06),
      );
  }
  const wing = meshManta();
  const rayMat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.34,
    color: 0x356581,
    emissive: 0x092039,
  });
  rayMat.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.vertexShader =
      "attribute float span;uniform float clock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
     vec3 transformed=position;
     float a=abs(span);
     transformed.y+=.36*pow(a,1.6)*sin(clock*1.25-a*1.2)-.1*sin(clock*1.25);
     transformed.x+=smoothstep(.5,1.9,-position.z)*sin(clock*.8+position.z*2.)*.12;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      diffuseColor.rgb+=vec3(.3,.57,.52)*smoothstep(.72,1.,abs(vSpan));`,
      )
      .replace("void main()", "varying float vSpan;void main()");
    s.vertexShader =
      "varying float vSpan;\n" +
      s.vertexShader.replace(
        "vec3 transformed=position;",
        "vSpan=span;vec3 transformed=position;",
      );
  };
  const rays = [
    [-253, -35, 357],
    [-218, -23, 335],
    [-279, -10, 497],
    [-395, -17, 300],
  ].map(([x, y, z], i) => {
    const ray = new T.Mesh(wing, rayMat);
    ray.scale.setScalar(3.4 + i * 0.34);
    scene.add(ray);
    return { ray, x, y, z };
  });
  return (p) => {
    const t = clock.value;
    fish.visible = p.y < 0;
    for (const { ray, x, y, z } of rays) {
      ray.visible = fish.visible;
      if (!ray.visible) continue;
      const a = t * 0.115 + x;
      ray.position.set(x + 14 * cos(a), y + 2.5 * sin(2 * a), z + 10 * sin(a));
      ray.rotation.set(
        -0.32 * cos(2 * a),
        Math.atan2(-14 * sin(a), 10 * cos(a)),
        -0.26,
        "YXZ",
      );
    }
    if (!fish.visible) return;
    let n = 0;
    for (const { x, y, z, r, phase, rate, color, members } of schools) {
      if (Math.hypot(p.x - x, p.y - y, p.z - z) > 109) continue;
      tint.setHex(color);
      for (const [offset, spread, h, size] of members) {
        if (n >= fish.instanceMatrix.count) break;
        const a = t * rate + phase + offset,
          theta = a * 3 + phase,
          rad = r + spread + 0.43 * sin(t * 0.6 + offset * 42);
        obj.position.set(
          x + rad * cos(a),
          y + 1.38 * sin(theta) + h,
          z + rad * 0.64 * sin(a),
        );
        target.subVectors(obj.position, p);
        obj.position.addScaledVector(
          target,
          clamp(2.6 - target.length()) * 0.7,
        );
        const floor = height(obj.position.x, obj.position.z);
        if (floor > -1.1) continue;
        obj.position.y = Math.max(obj.position.y, floor + .65);
        obj.rotation.set(
          0,
          Math.atan2(-rate * 0.64 * cos(a), -rate * sin(a)),
          Math.sign(rate) * 0.38 * cos(theta),
          "YXZ",
        );
        obj.scale.setScalar(size);
        obj.updateMatrix();
        fish.setMatrixAt(n, obj.matrix);
        fish.setColorAt(n++, tint);
      }
    }
    fish.count = n;
    fish.instanceMatrix.needsUpdate = true;
    if (n) fish.instanceColor.needsUpdate = true;
  };
}
