import { island } from "./layout";
import { perches } from "./SirensRest";
import * as T from "three";
import { creature } from "../creatures";
import { clock, glowTexture, scene } from "../kit";
import { cos, sin, tau, height, smooth, range, seeded } from "../land";

const airTime = 1.95;
const thrustTime = 1.65;
const launchSpeed = (9.81 * airTime) / 2;
const cruisingDepth = (launchSpeed * thrustTime) / 2;
const entryTime = thrustTime + airTime;
const diveEnd = entryTime + thrustTime;

function breachHeight(time) {
  if (time < thrustTime)
    return -cruisingDepth + cruisingDepth * (time / thrustTime) ** 2;
  if (time < entryTime) {
    const air = time - thrustTime;
    return 4.905 * air * (airTime - air);
  }
  const descent = Math.min(1, (time - entryTime) / thrustTime);
  return -cruisingDepth * (2 * descent - descent ** 2);
}

function wake(sprayTexture) {
  const foam = new T.MeshBasicMaterial({
    color: 0xcaf9f4,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const ring = new T.Mesh(
    new T.RingGeometry(0.87, 1, 32).rotateX(-Math.PI / 2),
    foam,
  );
  const outer = new T.Mesh(ring.geometry, foam);
  const sprayPositions = new T.Float32BufferAttribute(
    new Float32Array(24 * 3),
    3,
  );
  const sprayGeometry = new T.BufferGeometry();
  sprayGeometry.setAttribute("position", sprayPositions);
  const sprayMaterial = new T.PointsMaterial({
    color: 0xc9f6ff,
    size: 0.14,
    map: sprayTexture,
    transparent: true,
    depthWrite: false,
  });
  const spray = new T.Points(sprayGeometry, sprayMaterial);
  spray.frustumCulled = false;
  scene.add(ring, outer, spray);
  return (x, z, age, impact, jumps) => {
    ring.visible = outer.visible = age >= 0 && age < 2.35;
    spray.visible = jumps && age >= 0 && age < 0.95;
    if (spray.visible) {
      sprayMaterial.opacity = 0.92 * (1 - age / 0.95);
      const force = impact ? 1.24 : 1;
      for (let i = 0; i < sprayPositions.count; i++) {
        const angle = i * 2.39996;
        const distance = 0.22 + age * force * (0.92 + 0.43 * (i % 5));
        const y = 0.1 + force * (2.5 + 0.9 * (i % 4)) * age - 4.905 * age * age;
        sprayPositions.setXYZ(
          i,
          x + distance * cos(angle),
          y,
          z + distance * sin(angle),
        );
      }
      sprayPositions.needsUpdate = true;
    }
    if (!ring.visible) return;
    const radius = 0.48 + age * (impact ? 1.7 : 1);
    ring.position.set(x, 0.035, z);
    outer.position.set(x, 0.034, z);
    ring.scale.setScalar(radius);
    outer.scale.setScalar(radius * 1.36);
    foam.opacity = (impact ? 0.86 : 0.56) * (1 - age / 2.35) ** 2;
  };
}

export function lakeMerpeople() {
  const group = new T.Group();
  group.name = "Great Lake merpeople patrols";
  scene.add(group);
  const sprayTexture = glowTexture();
  const swimmers = seeded(77431, () => {
    const palette = [0xc0ebe5, 0x99c9cf, 0xd3b48b, 0x9badd8, 0xc7adb6];
    return [
      [-255, 577, 4],
      [-89, 446, 4],
      [island.x, island.z, 4],
      [-323, 217, 4],
      [-154, 245, 3],
    ].flatMap(([x, z, count]) =>
      Array.from({ length: count }, (_, index) => {
        const actor = creature(group, "mer", range(0.84, 1.18), range(0, 1.65));
        actor.range = 182;
        actor.radius = 9;
        actor.tint = palette[(index + Math.abs(x)) % palette.length];
        const nearIsland = x === island.x;
        const radius = (nearIsland ? 24 : 11) + 4.2 * index;
        return {
          actor,
          seat: nearIsland ? perches[index] : undefined,
          x,
          z,
          radius,
          angle: (index * tau) / count + range(-0.2, 0.2),
          rate: range(0.13, 0.18),
          interval: 31 + index * 3 + range(0, 2),
          delay: 4 + index * 7 + (z === 577 ? 0 : range(0, 8)),
          jumps: index % 2 === 0,
          wake: wake(sprayTexture),
        };
      }),
    );
  });
  let lastTime;
  return (player) => {
    const t = clock.value;
    const dt = lastTime === undefined ? 0 : Math.max(0, t - lastTime);
    lastTime = t;
    const sunny =
      player.weather === "Clear" && player.hour >= 7 && player.hour < 18.5;
    for (const swimmer of swimmers) {
      const { actor, x, z, radius, rate, interval, delay, jumps } = swimmer;
      // Keep the same point on the patrol while approaching and leaving the rocks.
      if (swimmer.seat) {
        const progress = swimmer.progress ?? (sunny ? 1 : 0);
        swimmer.progress = T.MathUtils.clamp(
          progress + ((sunny ? 1 : -1) * dt) / 9,
          0,
          1,
        );
        if (progress || swimmer.progress) {
          swimmer.angle -= rate * dt;
          // Pause the breach cycle while on land so they never leap on a rock.
          swimmer.delay += dt;
        }
      }
      const sinceStart = t - delay;
      const phase = sinceStart >= 0 ? sinceStart % interval : interval;
      const heading = swimmer.angle + rate * t;
      const px = x + radius * sin(heading),
        pz = z + radius * cos(heading);
      const rising = !jumps && phase < 8;
      const jumping = jumps && phase < diveEnd;
      const cruising = -cruisingDepth + 0.55 * sin(heading * 2);
      const depth = jumping
        ? breachHeight(phase)
        : rising
          ? T.MathUtils.lerp(
              -cruisingDepth,
              -0.38 + 0.13 * sin(t * 3),
              smooth(0, 2.8, phase) * (1 - smooth(5.6, 8, phase)),
            )
          : T.MathUtils.lerp(
              -cruisingDepth,
              cruising,
              smooth(jumps ? diveEnd : 8, jumps ? diveEnd + 1 : 9, phase),
            );
      const floor = height(px, pz);
      actor.root.position.set(px, Math.max(depth, floor + 1.45), pz);
      actor.root.rotation.y = Math.atan2(cos(heading), -sin(heading));
      const slope = jumping
        ? (breachHeight(phase + 0.01) - depth) / (0.01 * radius * rate)
        : 0;
      actor.root.rotation.x = -Math.atan(slope);
      actor.root.visible =
        floor < -2.5 && (player.y < 0 || actor.root.position.y > -2.4);
      const bobbing = rising && phase > 2.25 && phase < 6.1;
      actor.pose(
        bobbing ? "Idle" : "Swim",
        jumping ? 1.4 : bobbing ? 0.82 : 1.03,
      );

      if (swimmer.seat) {
        const { seat } = swimmer;
        actor.rest = smooth(0.72, 1, swimmer.progress);
        if (swimmer.progress > 0) {
          const blend = smooth(0, 1, swimmer.progress);
          const bearing = Math.atan2(seat.x - x, seat.z - z);
          const turn = Math.atan2(
            sin(heading - bearing),
            cos(heading - bearing),
          );
          const angle = bearing + turn * (1 - blend);
          const distance = T.MathUtils.lerp(
            radius,
            Math.hypot(seat.x - x, seat.z - z),
            blend,
          );
          const X = x + distance * sin(angle),
            Z = z + distance * cos(angle);
          const Y = Math.max(
            height(X, Z) + 0.37,
            T.MathUtils.lerp(Math.max(depth, floor + 1.45), seat.y, blend),
          );
          actor.root.position.set(X, Y, Z);
          actor.root.visible = player.y < 0 || Y > -2.4;
          const startYaw = Math.PI / 2 + heading;
          const change = seat.yaw - startYaw;
          actor.root.rotation.set(
            -Math.atan(slope) * (1 - blend),
            startYaw + blend * Math.atan2(sin(change), cos(change)),
            0,
          );
          actor.pose(actor.rest > 0.01 ? "Idle" : "Swim");
          swimmer.wake(X, Z, -1, false, false);
          continue;
        }
      }

      const impact = jumps && phase >= entryTime;
      const event = jumps ? (impact ? entryTime : thrustTime) : 2.1;
      const age = phase - event;
      const eventHeading = heading - age * rate;
      const wakeX = x + radius * sin(eventHeading),
        wakeZ = z + radius * cos(eventHeading);
      const nearby = Math.hypot(wakeX - player.x, wakeZ - player.z) < 190;
      swimmer.wake(
        wakeX,
        wakeZ,
        nearby && height(wakeX, wakeZ) < -2.5 ? age : -1,
        impact,
        jumps,
      );
    }
  };
}
