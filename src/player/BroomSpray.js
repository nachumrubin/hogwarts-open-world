import * as T from "three";
import { day, glowTexture, scene } from "../kit";
import { clamp, cos, sin, tau } from "../land";

export function broomSpray() {
  const capacity = 192;
  const positions = new T.Float32BufferAttribute(
    new Float32Array(capacity * 3),
    3,
  );
  const colors = new T.Float32BufferAttribute(
    new Float32Array(capacity * 4),
    4,
  );
  positions.setUsage(T.DynamicDrawUsage);
  colors.setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("color", colors);
  const spray = new T.Points(
    geometry,
    new T.PointsMaterial({
      color: 0xe0f9ff,
      map: glowTexture(),
      size: 0.21,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
  );
  spray.name = "Broom spray";
  spray.visible = false;
  spray.frustumCulled = false;
  spray.renderOrder = 2;
  scene.add(spray);

  const foamGeometry = new T.RingGeometry(0.63, 1, 32).rotateX(-Math.PI / 2);
  const ripples = Array.from({ length: 15 }, () => {
    const ring = new T.Mesh(
      foamGeometry,
      new T.MeshBasicMaterial({
        color: 0xc9f4f6,
        transparent: true,
        depthWrite: false,
      }),
    );
    ring.renderOrder = 2;
    ring.visible = false;
    scene.add(ring);
    return { ring, age: Infinity };
  });
  const drops = Array.from({ length: capacity }, () => ({
    position: new T.Vector3(),
    velocity: new T.Vector3(),
    age: Infinity,
  }));
  let nextDrop = 0,
    nextRipple = 0,
    sinceBurst = 0,
    touching = false;
  return (dt, contact, heading, speed, descent) => {
    sinceBurst += dt;
    if (
      contact &&
      (Math.abs(speed) > 1.3 || (!touching && descent > 0.7)) &&
      (!touching || sinceBurst >= 0.05)
    ) {
      sinceBurst = 0;
      const force = clamp(Math.abs(speed) * 0.071 + descent * 0.14, 0.75, 2.8);
      const { ring } = ripples[nextRipple];
      ring.position.set(contact.x, contact.y + 0.131, contact.z);
      ring.rotation.y = -heading;
      ripples[nextRipple].age = 0;
      nextRipple = (nextRipple + 1) % ripples.length;

      for (let i = 0; i < 16; i++) {
        const drop = drops[nextDrop];
        const angle = Math.random() * tau;
        const spread = force * (0.65 + 1.5 * Math.random());
        const backwards = speed * (0.15 + Math.random() * 0.14);
        drop.position.set(contact.x, contact.y + 0.095, contact.z);
        drop.velocity.set(
          cos(angle) * spread - sin(heading) * backwards,
          (2.15 + Math.random() * 2.45) * Math.sqrt(force),
          sin(angle) * spread + cos(heading) * backwards,
        );
        drop.age = 0;
        drop.level = contact.y;
        drop.life = 0.4 + Math.random() * 0.36;
        nextDrop = (nextDrop + 1) % capacity;
      }
    }
    touching = Boolean(contact);
    const light = 0.22 + day.value * 0.78;
    let live = 0;
    for (const drop of drops) {
      if (drop.age >= drop.life || drop.age === Infinity) continue;
      drop.age += dt;
      drop.position.addScaledVector(drop.velocity, dt);
      drop.velocity.y -= 9.81 * dt;
      if (drop.age >= drop.life || drop.position.y < drop.level) {
        drop.age = Infinity;
        continue;
      }
      positions.setXYZ(live, drop.position.x, drop.position.y, drop.position.z);
      colors.setXYZW(
        live++,
        light,
        light,
        light,
        0.93 * (1 - (0.8 * drop.age) / drop.life),
      );
    }
    geometry.setDrawRange(0, live);
    spray.visible = live > 0;
    if (spray.visible) positions.needsUpdate = colors.needsUpdate = true;

    for (const ripple of ripples) {
      if (ripple.age === Infinity) continue;
      ripple.age += dt;
      const { ring, age } = ripple;
      ring.visible = age < 0.75;
      if (ring.visible) {
        ring.scale.set(0.18 + age * 1.15, 1, 0.28 + age * 1.85);
        ring.material.opacity = light * 0.42 * (1 - age / 0.75) ** 2;
      } else ripple.age = Infinity;
    }
  };
}
