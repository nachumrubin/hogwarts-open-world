import { locomotive, coachTrim } from "./locomotive";
import { exhaust } from "./exhaust";
import { diningCar } from "./diningCar";
import * as T from "three";
import { scene, block, rod, box, ball, cyl, plain, lit, flush } from "./kit";
import { cos, sin, tau, hypot, ground } from "./land";
import { $, toast } from "./hud";
const brass = 0xc39953,
  oak = 0x472921;
export function railway(p) {
  const train = new T.Group();
  scene.add(train);
  train.position.x = -1200;
  const red = 0x9b221c,
    black = 0x242126;
  const trim = coachTrim();
  for (let i = 1; i < 4; i++) {
    let z = -73 - i * 14;
    box(plain, black, 435, 24.15, z, 3.4, 0.59, 13.94);
    trim(z);
    for (let k of [-1, 1]) {
      for (let j = -6; j <= 6; j += 2) {
        box(plain, oak, 435 + 1.718 * k, 25.53, z + j, 0.18, 0.09, 2);
        box(plain, 0x683129, 435 + 1.584 * k, 26.09, z + j, 0.13, 1.12, 0.287);
        box(plain, brass, 435 + 1.49 * k, 26, z + j, 0.09, 0.064, 0.31);
      }
    }
    for (let k of [-1, 1]) {
      for (let h of [24.98, 26.99])
        box(
          plain,
          red,
          435 + 1.705 * k,
          h,
          z,
          0.14,
          h < 26 ? 1.24 : 0.64,
          13.45,
        );
      box(plain, oak, 435 + 1.55 * k, 25.43, z, 0.32, 0.113, 13.38);
      box(plain, oak, 435 + 1.7 * k, 25.04, z, 0.18, 0.76, 13.4);
      if (i === 1) continue;
      for (let j of [-4, 0, 4]) {
        const X = 435 + 1.08 * k;
        box(plain, oak, X, 25.32, z + j, 0.93, 0.079, 1.18);
        cyl(plain, brass, X, 24.92, z + j, 0.062, 0.88);
        cyl(plain, 0xe3d9bb, X, 25.38, z + j + 0.15, 0.153, 0.034);
        cyl(plain, 0xe3d9bb, X, 25.45, z + j + 0.15, 0.076, 0.13, 1.25);
        box(plain, 0x355148, X, 25.393, z + j - 0.22, 0.24, 0.081, 0.33, 0.25);
      }
    }
    box(plain, oak, 435, 24.45, z, 3.4, 0.13, 13.62);
    box(plain, 0x5f2621, 435, 24.53, z, 0.79, 0.022, 13.52);
    for (let h of [25.48, 26.68])
      for (let k of [-1, 1])
        box(plain, brass, 435 + 1.766 * k, h, z, 0.06, 0.068, 13.44);
    for (let j = -6; j <= 6; j += 2)
      for (let k of [-1, 1])
        box(plain, red, 435 + 1.716 * k, 26.1, z + j, 0.127, 1.22, 0.38);
    for (let j of [-6.59, 6.59])
      box(plain, oak, 435, 26, z + j, 3.4, 2.4, 0.13);
    if (i !== 1)
      for (let j = -5.94; j < 6.3; j += 4) {
        for (let x of [433.91, 436.09]) {
          box(plain, 0x4a1e1c, x, 24.88, z + j, 1.23, 0.48, 0.97);
          box(plain, 0x703126, x, 25.34, z + j, 1.23, 1.27, 0.21);
        }
        ball(lit, 0xffd687, 435, 27.03, z + j, 0.37, 0.16, 0.37);
      }

    for (let j = -5; j <= 5; j += 2)
      for (let s of [-1, 1]) {
        box(plain, brass, 435 + s * 1.736, 26.42, z + j, 0.089, 0.052, 1.62);
        box(plain, oak, 435 + s * 1.73, 26.12, z + j, 0.085, 1.14, 0.068);
      }
    for (const j of [-5, -3, 3, 5]) {
      rod(plain, black, 433.8, 24.12, z + j, 436.2, 24.12, z + j, 0.13);
      for (const side of [-1, 1]) {
        const x = 435 + side * 0.97;
        rod(
          plain,
          black,
          x - 0.13,
          24.12,
          z + j,
          x + 0.13,
          24.12,
          z + j,
          0.752,
          1,
          24,
        );
      }
    }
  }
  flush(true, train);
  const cabin = diningCar(train);
  const { body, turn } = locomotive(train);
  const bounds = block(-765, -94, 4, 56, 23, 5.8);
  // Stop the front buffer at the southern map boundary and reverse to the platform.
  const distance = 1249 + 66;
  const duration = 156;
  const travel = (time) => distance * (1 - cos((tau * time) / duration)) * 0.5;
  const smoke = exhaust(body, travel);
  let t = 0,
    view = 0,
    away = false,
    canBoard = false;
  const board = $("#ride");
  const change = $("#changeView");
  change.onclick = () => {
    if (p.ride) cycle();
    else if (p.watch) p.watchBehind = !p.watchBehind;
  };
  function cycle() {
    view = (view + 1) % 3;
    p.yaw = [-0.34, -0.09, 1.19][view];
    p.pitch = [-0.115, -0.13, -0.066][view];
  }
  function toggle() {
    if (!canBoard && !p.ride) return;
    if (p.ride) {
      Object.assign(p, {
        ride: false,
        x: -769.6,
        y: ground(-769.6, -56) + 1.72,
        z: -56,
        yaw: 0.29,
        pitch: 0.195,
      });
      t = 0;
    } else {
      p.ride = true;
      view = 2;
      cycle();
      t = 0;
      toast("R to change view  ·  E to return to the platform");
    }
  }
  board.onclick = toggle;
  addEventListener("keydown", (e) => {
    if (e.repeat || $("dialog").open) return;
    if (e.code === "KeyE") toggle();
    if (e.code === "KeyR") change.click();
  });
  return (dt) => {
    if (p.ride || away) t += dt;
    else t = 0;
    if (
      !away &&
      !p.ride &&
      Math.floor(p.hour * 60) % 90 === 0 &&
      hypot(p.x + 775, p.z + 76) > 90
    ) {
      away = true;
      t = 0;
    }
    if (away && !p.ride && hypot(p.x + 775, p.z + 76) < 32) {
      t = 0;
      away = false;
    }
    if (t >= duration) {
      t = 0;
      away = false;
      if (p.ride) toggle();
    }
    const d = travel(t);
    train.position.z = d;
    turn(d);
    bounds.z = d - 94;
    canBoard = hypot(p.x + 775, p.z + 83) < 34 && !p.fly && p.y < 31;
    // Only the train and the match have more than one view.
    change.hidden = !p.ride && !(p.watch && $("#riderView").value !== "-1");
    $("#broom").hidden = p.ride;
    board.hidden = !canBoard && !p.ride;
    board.textContent = p.ride
      ? "E  ·  Leave train"
      : "E  ·  Board the Express";
    p.dining = p.ride && view === 1;
    if (p.ride) {
      p.x =
        -1200 +
        [439.68 - 2.2 * T.MathUtils.smoothstep(d, 1270, 1290), 435.69, 401][
          view
        ];
      p.z = [Math.min(-56, 1249 - d), -81.85, -74][view] + d;
      p.y = [28.62, 25.81, 32.86][view] + 0.021 * sin(d * 2.3);
    }
    cabin(dt, hypot(p.x + 765, p.z + 87 - d) < 58);
    smoke(t, d, p);
  };
}
