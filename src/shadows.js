// Sun shadows in three rings around the camera. Each ring is square and centred on you,
// so turning your head never means drawing it again. The near ring follows movement
// closely. The far ones hold still ground and trees, and are drawn only now and then.
import * as T from "three";
import { light as phone } from "./light";

const REACH = [21, 96, 400];
const PERIOD = [0.028, 0.13, 1.6], SLIP = [0.03, 0.035, 0.05];
// On a broom the ground goes by so fast that the wide rings would be drawn many times a second,
// and each time is felt. They reach well past what is seen, so in the air they may lag behind.
const GLIDE = [0.028, 0.7, 5], DRIFT = [0.03, 0.1, phone ? 0.4 : 0.27];
// A phone draws one ring in a picture at the most: the near one every other time, the rest between.
if (phone) { PERIOD[0] = 0.06; PERIOD[1] = 0.2; PERIOD[2] = 2.4; SLIP[0] = 0.12; }
const { tan, sqrt, floor, PI } = Math;
const up = new T.Vector3(0, 1, 0), turn = new T.Matrix4(), back = new T.Matrix4(), at = new T.Vector3(), none = new T.Vector3();

export const rings = (n, near, far, out) => out.push(...REACH.map((r) => r / far));
export const farthest = REACH[2];

export function shadowRings(csm, camera) {
  const state = csm.lights.map((light) => {
    light.shadow.autoUpdate = false;
    return { light, at: new T.Vector3(1e9, 0, 0), time: -9, radius: 0, facing: new T.Vector3() };
  });
  const was = new T.Vector3(); let then = 0, pace = 0;
  return {
    fit() {
      // Far enough to the side to cover the corners of the view.
      const t = tan((camera.fov * PI) / 360), k = sqrt(1 + t * t * (1 + camera.aspect ** 2));
      csm.updateFrustums();
      state.forEach((s, i) => {
        const r = REACH[i] * k + 2;
        if (r < s.radius && r > s.radius * 0.8) return;
        s.radius = r * 1.04;
        Object.assign(s.light.shadow.camera, { left: -s.radius, right: s.radius, top: s.radius, bottom: -s.radius });
        s.light.shadow.camera.updateProjectionMatrix();
        s.time = -9;
      });
    },
    update(now) {
      let busy = false;
      if (now > then) { const v = was.distanceTo(camera.position) / (now - then); if (v < 90) pace += (v - pace) * Math.min(1, (now - then) * 3); }
      was.copy(camera.position); then = now;
      const fast = pace > 11, slip = fast ? DRIFT : SLIP, period = fast ? GLIDE : PERIOD;
      state.forEach((s, i) => {
        // High on a broom nothing is near enough to stand in the smallest ring.
        if (phone && fast && i === 0) return;
        const moved = s.at.distanceTo(camera.position) > s.radius * slip[i], age = now - s.time;
        const jumped = s.at.distanceTo(camera.position) > s.radius * (i === 2 ? 0.45 : 0.3) || s.facing.dot(csm.lightDirection) < 0.98;
        // Two large rings in one frame would be felt, unless you have just travelled.
        if (!(jumped || age < 0 || moved || age > period[i]) || (busy && i && !jumped)) return;
        if (i || phone) busy = true;
        s.time = now;
        s.at.copy(camera.position);
        s.facing.copy(csm.lightDirection);
        const { light, radius } = s, texel = (2 * radius) / light.shadow.mapSize.width;
        turn.lookAt(none, csm.lightDirection, up);
        at.copy(camera.position).applyMatrix4(back.copy(turn).invert());
        // Whole texels only, so edges do not crawl.
        at.set(floor(at.x / texel) * texel, floor(at.y / texel) * texel, at.z + radius + csm.lightMargin).applyMatrix4(turn);
        light.position.copy(at);
        light.target.position.copy(at).add(csm.lightDirection);
        light.updateMatrixWorld();
        light.target.updateMatrixWorld();
        light.shadow.needsUpdate = true;
      });
    },
  };
}
