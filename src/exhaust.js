import { buried } from "./world/LineLand";
import * as T from "three";
import { clock, day, paint } from "./kit";
import { cos, sin, noise, smooth, clamp } from "./land";
import { stack } from "./locomotive";

// A mottled, soft-edged density field shared by all billows. Only the
// silhouette and fine detail are baked. The plume itself evolves in 3D.
export function cloud() {
  return paint(192, 192, (g, w, h) => {
    const pixels = g.createImageData(w, h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = i / 96 - 1,
          y = j / 96 - 1;
        let n = 0;
        for (let f = 3; f < 120; f *= 2)
          n += noise(x * f + 31, y * f + 51) * Math.pow(3 / f, 0.74);
        const r = Math.hypot(x, y);
        const density =
          (1 - smooth(0.21, 0.91, r + 0.21 * n)) * (1 - smooth(0.82, 1, r));
        const tint = clamp(0.82 + 0.17 * n - 0.11 * y) * 255;
        const k = 4 * (i + j * w);
        pixels.data[k] = pixels.data[k + 1] = pixels.data[k + 2] = tint;
        pixels.data[k + 3] = 255 * density;
      }
    g.putImageData(pixels, 0, 0);
  });
}

export function exhaust(body, travel) {
  const jets = 24,
    count = jets + 104;
  const geometry = new T.PlaneGeometry();
  const opacity = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute("density", opacity);
  const material = new T.MeshBasicMaterial({
    map: cloud(),
    transparent: true,
    depthWrite: false,
  });
  // Camera-facing quads in one draw, including distance fog and night lighting.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute float density; varying float alpha;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      mvPosition.xy += mat2(instanceMatrix) * transformed.xy;
      alpha = density * smoothstep(0.6, 3.2, -mvPosition.z);
      gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader =
      "varying float alpha;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.a *= alpha;",
      );
  };
  const plume = new T.InstancedMesh(geometry, material, count);
  plume.name = "Chimney exhaust";
  plume.position.set(0, stack.height, stack.z);
  plume.frustumCulled = false;
  plume.instanceMatrix.setUsage(T.DynamicDrawUsage);
  body.add(plume);
  const particles = Array.from({ length: count }, (_, i) => ({
    i,
    center: new T.Vector3(),
  }));
  const spin = new T.Matrix4(),
    matrix = new T.Matrix4(),
    color = new T.Color();
  const eye = new T.Vector3(),
    eyeWorld = new T.Vector3();
  const ash = new T.Color(0x46434a),
    steam = new T.Color(0xfff8ea);
  return (t, d, player) => {
    eye.copy(player).sub(plume.getWorldPosition(eyeWorld));
    plume.visible = eye.lengthSq() < 525 ** 2;
    if (!plume.visible) return;
    const time = clock.value;
    const motion = smooth(0, 1.2, Math.abs(d - travel(Math.max(0, t - 0.08))));
    // A short dense jet fills the rim. Farther up, puffs slow and spread
    // as they lose their forward momentum and drift in the crosswind.
    for (const puff of particles) {
      const i = puff.i,
        jet = i < jets;
      const lifetime = jet ? 0.76 : 5.6;
      const offset = jet ? i / jets : (i - jets) / (count - jets);
      const age = (time + offset * lifetime) % lifetime;
      const seed = i * 2.39996;
      const pulse = sin((time - age) * 8.6);
      const lag = age - 0.36 * (1 - Math.exp(-age / 0.36));
      const behind = travel(Math.max(0, t - lag)) - d;
      const rise = 3.66 * age + 1.06 * (1 - Math.exp(-age * 4));
      const size =
        (jet ? 0.93 : 1.34) +
        Math.pow(age, 0.82) * (jet ? 2.35 : 4.29 + 1.54 * motion);
      const spread = (jet ? 0.11 : 0.36) * age;
      puff.center.set(
        lag * 1.13 + spread * (sin(seed) * 1.54 + sin(time * 1.2 + seed)),
        0.08 + rise + age * (0.51 * pulse + 0.66 * cos(seed)),
        behind - lag * 1.15 + spread * 1.94 * cos(seed + time * 0.6),
      );
      puff.size = size * (1 + 0.18 * sin(seed) + 0.12 * pulse);
      puff.spin = seed + age * 0.55 * cos(seed);
      puff.distance = eye.distanceToSquared(puff.center);
      // Fade smoke as the emitting chimney passes under the tunnel roof.
      const outside = 1 - buried(eyeWorld.z + behind);
      puff.alpha =
        outside *
        (jet
          ? 0.52 * (1 - smooth(0.16, 0.76, age))
          : 0.88 * (1 - smooth(1.6, 5.5, age))) *
        (0.9 + 0.1 * pulse);
      puff.brightness = clamp(
        0.03 + 0.74 * smooth(0, 3.6, age) + 0.13 * cos(seed) + 0.1 * pulse,
      );
    }
    particles.sort((a, b) => b.distance - a.distance);
    particles.forEach((p, i) => {
      matrix.makeScale(p.size, p.size, p.size);
      matrix.multiply(spin.makeRotationZ(p.spin));
      matrix.setPosition(p.center);
      plume.setMatrixAt(i, matrix);
      color
        .copy(ash)
        .lerp(steam, p.brightness)
        .multiplyScalar(0.26 + 0.74 * day.value);
      plume.setColorAt(i, color);
      opacity.setX(i, p.alpha);
    });
    plume.instanceMatrix.needsUpdate =
      plume.instanceColor.needsUpdate =
      opacity.needsUpdate =
        true;
  };
}
