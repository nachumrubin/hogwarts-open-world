import { lakeMerpeople } from "./world/Merpeople";
import { lakeFlora } from "./world/LakeFlora";
import { giantSquid } from "./world/Squid";
import { lakebed } from "./world/Lakebed";
import { shoals } from "./world/Shoals";
import { seeded } from "./land";
import { creature } from "./creatures";
import * as T from "three";
import {
  clock,
  scene,
  glowTexture,
  paint,
  rod,
  ball,
  flush,
  plain,
  lit,
  add,
} from "./kit";
import { height, cos, sin, tau, PI, range, pick, rand } from "./land";
// Surface refraction, suspended sediment and moving shafts of sunlight.
export function depths() {
  const biome = new T.Group();
  scene.add(biome);
  biome.position.set(-336, 0, 224);
  // Preserve the seed used for the original light sheets.
  for (let i = 0; i < 85 * 4; i++) rand();
  const beads = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      color: 0xa5e6d7,
      size: 0.066,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
      blending: T.AdditiveBlending,
      map: glowTexture(),
    }),
  );
  const points = Float32Array.from({ length: 9000 }, () => range(-26, 26));
  beads.geometry.setAttribute("position", new T.BufferAttribute(points, 3));
  biome.add(beads);
  // Flexing ribbon leaves. Anchors are on the actual bed, with varied lengths and currents.
  const weed = new T.PlaneGeometry(1, 1, 1, 14);
  // Feathered ribbon edges and a lighter midrib in the blade texture.
  const blade = paint(128, 512, (g, w, h) => {
    for (let j = 0; j < h; j++) {
      const a = 0.34 + 0.14 * sin(j * 0.192) + 0.11 * cos(j * 0.069);
      const edge = 0.12 + 0.05 * cos(j * 0.189);
      const shade = g.createLinearGradient(0, 0, w, 0);
      shade.addColorStop(0, "#758470");
      shade.addColorStop(0.46, "#e6efad");
      shade.addColorStop(0.5, "#fffce0");
      shade.addColorStop(0.54, "#bcda92");
      shade.addColorStop(1, "#829874");
      g.fillStyle = shade;
      g.fillRect(w * edge, j, w * (1 - edge - a * 0.3), 1);
    }
  });
  const algae = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    map: blade,
    alphaTest: 0.45,
  });
  algae.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.vertexShader =
      "uniform float clock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 // Abyssal Garden kelp sway, in the ribbon's local space.
 float h=uv.y*length(instanceMatrix[1].xyz);
 float ph=dot(instanceMatrix[3].xz,vec2(.031,.017));
 float amp=.024*pow(max(h,0.),1.25);
 transformed.x*=.28+sin(uv.y*3.14)*.78;
 transformed.x+=uv.y*.54*sin(h*1.8+ph+clock*.52);
 transformed.z+=.11*sin(h*2.35+clock*.6+uv.x*3.);
 transformed.x+=amp*(sin(clock*.5+ph+h*.09)+.35*sin(clock*1.3+ph*3.+h*.3))/length(instanceMatrix[0].xyz);
 transformed.z+=amp*(cos(clock*.37+ph*1.3+h*.07)+.35*cos(clock*1.1+ph*2.+h*.23));`,
      );
  };
  for (let i = 0; i < 1060; i++) {
    const x = range(28, 150),
      z = range(73, 182),
      y = height(x - 336, z + 224) - 0.3;
    const h = range(1.1, 4.9) * (Math.hypot(x - 86, z - 135) < 22 ? 0.42 : 1);
    for (let j = 0; j < 7; j++) {
      let H = h * range(0.44, 1.32);
      add(
        weed,
        algae,
        pick([0x138f82, 0xc04a75, 0xa7c645, 0x43bca1]),
        x + rand(),
        y + H * 0.5,
        z + rand(),
        range(0.08, 0.41),
        H,
        1,
        range(0, PI),
        range(-0.39, 0.39),
      );
    }
    if (i % 14 === 0)
      for (let j = 0; j < 5; j++) {
        let X = x + rand(),
          Z = z + rand(),
          Y = y + range(0.73, 2.36);
        rod(plain, 0x336965, X, y, Z, X + 0.12, Y, Z, 0.028);
        ball(lit, 0x85e5c3, X + 0.12, Y, Z, 0.18, 0.3, 0.18);
      }
  }
  flush(false, biome);
  const [track, bed, schools] = seeded(5821, () => {
    for (let i = 0; i < 1350; i++) {
      const a = tau * rand(),
        r = rand() ** 0.5 * 0.95;
      const X = 86 + 386 * r * cos(a),
        Z = 126 + 294 * r * sin(a);
      if (Math.hypot(X - 86, Z - 126) < 38) continue;
      for (let j = 0; j < 8; j++) {
        const x = X + range(-3, 3),
          z = Z + range(-3, 3),
          y = height(x - 336, z + 224) - 0.35;
        if (y > -3) continue;
        const h = Math.min(-y - 1.5, range(2, 14));
        add(
          weed,
          algae,
          pick([0x1da695, 0x80ac41, 0xea9542, 0xaf487e, 0x477ba7]),
          x,
          y + h * 0.5,
          z,
          range(0.24, 0.86),
          h,
          1,
          range(0, tau),
          0.14,
        );
      }
    }
    flush(false, biome);
    return [giantSquid(), lakebed(), shoals()];
  });
  const flora = seeded(8294, lakeFlora);
  const patrols = lakeMerpeople();
  const squid = new T.Vector3();
  for (let i = 0; i < 8; i++) rand();
  const swimmers = [
    creature(biome, "mer"),
    creature(biome, "mer", 0.92, 1.2),
    creature(biome, "mer", 1.08, 2.1),
    creature(biome, "mer", 0.94, 3.6),
    creature(biome, "mer", 1.02, 4.1),
    creature(biome, "mer", 0.9, 5.7),
  ];
  const light = new T.PointLight(0x8de7f4, 37, 12);
  biome.add(light);
  const routes = [
    [85, -42, 145],
    [78, -44, 132],
    [95, -39, 128],
    [86, -10, 132],
    [77, -33, 97],
    [96, -37, 107],
  ];
  swimmers.forEach((fish, i) => {
    fish.root.position.set(...routes[i]);
    fish.range = 65;
    fish.radius = 12;
  });
  let lastVisit = -1;
  function swim(p, t) {
    const dt = lastVisit < 0 ? 0 : Math.min(0.1, t - lastVisit);
    lastVisit = t;
    swimmers.forEach((fish, i) => {
      const at = fish.root.position,
        angle = t * (i ? 0.15 : 0.105) + i * PI;
      const reach = Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z);
      const squidDist = at.distanceTo(squid);
      const danger = reach < 3.2 || squidDist < 6;
      const target = new T.Vector3(...routes[i]);
      target.x += sin(angle) * (i ? 3.6 : 5);
      target.z += cos(angle) * (i ? 4 : 1.85);
      target.y += 0.65 * sin(angle * 2.4);
      const watch = !danger && reach < 10 && cos(angle) > 0.15;
      if (watch) target.lerp(at, 0.86);
      if (danger) {
        const away = at
          .clone()
          .sub(reach < 3.2 ? new T.Vector3(p.x, p.y, p.z) : squid);
        target.copy(at).addScaledVector(away.normalize(), 4);
        target.y -= 1.15;
      }
      const delta = target.sub(at);
      const speed = Math.min(
        delta.length(),
        danger ? 3.1 : watch ? 0.32 : 0.96,
      );
      at.addScaledVector(delta.normalize(), dt * speed);
      at.y = Math.min(
        -2.8,
        Math.max(at.y, height(at.x - 336, at.z + 224) + 1.6),
      );
      const yaw = watch
        ? Math.atan2(p.x - at.x, p.z - at.z)
        : Math.atan2(delta.x, delta.z);
      const turn = yaw - fish.root.rotation.y;
      fish.root.rotation.y +=
        Math.atan2(sin(turn), cos(turn)) * (1 - Math.exp(-dt * 3.7));
      fish.pose(
        danger
          ? "Dive"
          : watch
            ? "Investigate"
            : cos(turn) < 0.36
              ? "Turn"
              : speed > 0.4
                ? "Swim"
                : "Idle",
        danger ? 1.5 : 0.89,
      );
    });
    light.position.copy(swimmers[0].root.position);
    light.position.z += 2.8;
    light.position.y += 1.3;
  }
  return (player) => {
    const p = { ...player, x: player.x + 336, z: player.z - 224 };
    const world = track(player);
    squid.copy(world).sub(biome.position);
    schools(player);
    bed(player);
    flora(player);
    patrols(player);
    biome.visible = p.y < 0;
    if (biome.visible) {
      const t = clock.value;
      beads.position.set(p.x, p.y + 1.2 * sin(t * 0.36), p.z);
      swim(p, t);
    }
    return world;
  };
}
