import * as T from "three";
import {
  scene,
  block,
  rod,
  box,
  ball,
  cyl,
  plain,
  lit,
  glow,
  glowTexture,
  flush,
  clock,
} from "./kit";
import { PI, cos, sin, tau, hypot, clamp } from "./land";
import { $, toast } from "./hud";
const brass = 0xc39953,
  oak = 0x472921;
export function railway(p) {
  const train = new T.Group();
  scene.add(train);train.position.x=-1200;
  const red = 0x9b221c,
    black = 0x242126;
  for (let i = 0; i < 4; i++) {
    let z = -73 - i * 14;
    box(plain, black, 435, 24.15, z, 3.4, 0.59, 13.94);
    if (i) {
      for (let k of [-1, 1]) {
        for (let j = -6; j <= 6; j += 2) {
          box(plain, oak, 435 + 1.718 * k, 25.53, z + j, 0.18, 0.09, 2);
          box(
            plain,
            0x683129,
            435 + 1.584 * k,
            26.09,
            z + j,
            0.13,
            1.12,
            0.287,
          );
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
        for (let j of [-4, 0, 4]) {
          const X = 435 + 1.08 * k;
          box(plain, oak, X, 25.32, z + j, 0.93, 0.079, 1.18);
          cyl(plain, brass, X, 24.92, z + j, 0.062, 0.88);
          cyl(plain, 0xe3d9bb, X, 25.38, z + j + 0.15, 0.153, 0.034);
          cyl(plain, 0xe3d9bb, X, 25.45, z + j + 0.15, 0.076, 0.13, 1.25);
          box(
            plain,
            0x355148,
            X,
            25.393,
            z + j - 0.22,
            0.24,
            0.081,
            0.33,
            0.25,
          );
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
      for (let j = -5.94; j < 6.3; j += 4) {
        for (let x of [433.91, 436.09]) {
          box(plain, 0x4a1e1c, x, 24.88, z + j, 1.23, 0.48, 0.97);
          box(plain, 0x703126, x, 25.34, z + j, 1.23, 1.27, 0.21);
        }
        ball(lit, 0xffd687, 435, 27.03, z + j, 0.37, 0.16, 0.37);
      }
      box(plain, black, 435, 27.27, z, 3.68, 0.31, 13.7);
      for (let j = -5; j <= 5; j += 2)
        for (let s of [-1, 1]) {
          box(plain, brass, 435 + s * 1.736, 26.42, z + j, 0.089, 0.052, 1.62);
          box(plain, oak, 435 + s * 1.73, 26.12, z + j, 0.085, 1.14, 0.068);
        }
    } else {
      rod(plain, red, 435, 25.7, z - 4, 435, 25.7, z + 4, 1.44, 1, 32);
      rod(plain, black, 435, 25.7, z + 4, 435, 25.7, z + 6, 1.46, 1, 32);
      for (let s of [-1, 1]) {
        box(plain, brass, 435 + s * 1.702, 24.48, z, 0.065, 0.072, 13.65);
        for (let j = -2; j < 4; j += 0.53)
          ball(plain, brass, 435 + 1.366 * s, 25.2, z + j, 0.087);
      }
      for (let j of [-1.6, 1]) {
        cyl(plain, red, 435, 27.19, z + j, 0.459, 0.61);
        ball(plain, brass, 435, 27.52, z + j, 0.89, 0.39, 0.89);
      }
      for (let j = -4; j <= 5; j += 3)
        rod(
          plain,
          brass,
          435,
          25.7,
          z + j,
          435,
          25.7,
          z + j + 0.16,
          1.49,
          1,
          18,
        );
      cyl(plain, black, 435, 27.38, z + 4, 0.48, 2.2, 1.25);
      box(plain, red, 435, 26.14, z - 5, 3.6, 3.7, 3.8);
      box(lit, 0xffc47f, 435, 26.81, z - 4.63, 3.61, 1.28, 1.85);
      for (let s of [-1, 1]) {
        rod(
          plain,
          brass,
          435 + 1.46 * s,
          26,
          z - 3.5,
          435 + 1.46 * s,
          26,
          z + 5.6,
          0.07,
        );
      }
      rod(
        plain,
        0x463c39,
        435,
        25.7,
        z + 6.04,
        435,
        25.7,
        z + 6.16,
        1.12,
        1,
        20,
      );
      box(plain, red, 435, 24.31, z + 6.66, 3.74, 0.39, 0.6);
      cyl(plain, black, 435, 28.47, z + 4, 0.71, 0.29);
      box(plain, black, 435, 27.99, z - 5, 3.88, 0.28, 4.2);
      ball(lit, 0xffcd72, 435, 25.75, z + 6.11, 0.69);
      train.add(glow(435, 25.75, z + 6.48, 3));
    }
    for (let j of [-5, -3, 3, 5]) {
      rod(plain, black, 433, 24.1, z + j, 437, 24.1, z + j, 0.86, 1, 14);
      rod(plain, red, 432.94, 24.1, z + j, 437.06, 24.1, z + j, 0.53, 1, 12);
    }
  }
  flush(true, train);
  const wheels = [];
  const spokeMaterial = new T.MeshLambertMaterial({ color: 0x97422b });
  const spokeShape = new T.BoxGeometry(0.067, 0.057, 1.48);
  for (let s of [-1, 1])
    for (let j of [-5, -3, 3, 5]) {
      const wheel = new T.Group();
      for (let i = 0; i < 7; i++) {
        let mesh = new T.Mesh(spokeShape, spokeMaterial);
        mesh.rotation.x = (i * PI) / 7;
        wheel.add(mesh);
      }
      wheel.position.set(435 + 2.079 * s, 24.1, j - 73);
      train.add(wheel);
      wheels.push(wheel);
    }

  const bounds = block(-765, -94, 4, 56, 23, 5.8);
  const metal = new T.MeshLambertMaterial({ color: 0xb7a783 }),
    couplers = [];
  const geo = new T.BoxGeometry(0.11, 0.127, 10.5);
  for (let s of [-1, 1]) {
    const bar = new T.Mesh(geo, metal);
    bar.position.x = 435 + 2.175 * s;
    train.add(bar);
    couplers.push(bar);
  }
  const steam = new T.Group(),
    map = glowTexture();
  scene.add(steam);steam.position.x=-1200;
  for (let j = 0; j < 22; j++)
    steam.add(
      new T.Sprite(
        new T.SpriteMaterial({
          map,
          transparent: true,
          depthWrite: false,
          color: 0xe0dacf,
        }),
      ),
    );
  // The southbound leg decelerates before the tunnel, then backs into the station.
  let t = 0,
    view = 0,
    away = false,
    canBoard = false;
  const board = $("#ride");
  const change = $("#changeView");
  change.onclick = () => {
    if (p.ride) cycle();
    else if (p.watch) p.watchBehind = !p.watchBehind;
    else p.thirdPerson = !p.thirdPerson;
  };
  function cycle() {
    view = (view + 1) % 3;
    p.yaw = [-0.225, -1.35, 2.75][view];
    p.pitch = [-0.265, -0.052, -0.16][view];
  }
  function toggle() {
    if (!canBoard && !p.ride) return;
    if (p.ride) {
      Object.assign(p, {
        ride: false,
        x: -776,
        y: 24.95,
        z: -56,
        yaw: 0.51,
        pitch: 0,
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
    if (t > 68) {
      t = 0;
      away = false;
      if (p.ride) toggle();
    }
    const d = 558 * (1 - cos((tau * t) / 68)) * 0.5;
    train.position.z = d;
    for (let w of wheels) w.rotation.x = d / 0.86;
    bounds.z = d - 94;
    canBoard = hypot(p.x + 775, p.z + 83) < 34 && !p.fly && p.y < 31;
    change.hidden = p.watch && $("#riderView").value === "-1";
    $("#broom").hidden = p.ride;
    board.hidden = !canBoard && !p.ride;
    board.textContent = p.ride
      ? "E  ·  Leave train"
      : "E  ·  Board the Express";
    for (let [i, bar] of couplers.entries()) {
      bar.position.y = 24.08 + 0.39 * cos(d / 0.86 + (i * PI) / 2);
      bar.position.z = -73 + 0.39 * sin(d / 0.86 + (i * PI) / 2);
    }
    if (p.ride) {
      p.x = -1200+[438.95, 435.22, 424][view];
      p.z = [-56, -87.48, -98][view] + d;
      p.y = [30.3, 26.02, 30.86][view] + 0.021 * sin(d * 2.3);
    }
    steam.visible = hypot(p.x + 765, p.z + 69 - d) < 295;
    if (steam.visible)
      steam.children.forEach((o, i) => {
        const age = (clock.value * 0.46 + i / 22) % 1;
        o.position.set(
          435 + age * (2.1 + sin(i * 5) * 1.04),
          28.6 + age * 9,
          -69 + d - age * (3 + 14 * sin((tau * t) / 68)) + age * cos(i) * 1.4,
        );
        o.scale.setScalar(2.6 + age * 8);
        o.material.opacity = 0.82 * (1 - age) ** 2;
      });
  };
}
