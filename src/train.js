import { light } from "./light";
import { locomotive, coachTrim } from "./locomotive";
import { exhaust } from "./exhaust";
import { carriage } from "./carriage";
import { daylight } from "./castle/Stone";
import * as T from "three";
import { add, scene, block, rod, box, ball, cyl, plain, lit, flush } from "./kit";
import { cos, sin, tau, hypot, ground, smooth } from "./land";
import { EDGE, END, HOGSMEADE, TRACK, TUNNELS, narrow, south } from "./world/LineLand";
import { $, toast } from "./hud";
const { min, max } = Math;
const brass = 0xc39953,
  oak = 0x472921;
// A wheel, without the part of it that would come up through the floor.
const tread = new T.CylinderGeometry(1, 1, 1, 22, 1, false, Math.PI / 2 + 1.03, tau - 2.06).rotateZ(Math.PI / 2);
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
        box(plain, oak, 435 + 1.718 * k, 25.44, z + j, 0.18, 0.09, 2);
        if (i === 1) continue;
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
          h < 26 ? h - 0.09 : h,
          z,
          0.14,
          h < 26 ? 1.06 : 0.64,
          13.45,
        );
      box(plain, oak, 435 + 1.7 * k, 25.04, z, i === 1 ? 0.12 : 0.18, 0.76, 13.4);
      if (i === 1) continue;
      box(plain, oak, 435 + 1.55 * k, 25.43, z, 0.32, 0.113, 13.38);
      for (let j of [-4, 0, 4]) {
        const X = 435 + 1.08 * k;
        box(plain, oak, X, 25.32, z + j, 0.93, 0.079, 1.18);
        cyl(plain, brass, X, 24.92, z + j, 0.062, 0.88);
        cyl(plain, 0xe3d9bb, X, 25.38, z + j + 0.15, 0.153, 0.034);
        cyl(plain, 0xe3d9bb, X, 25.45, z + j + 0.15, 0.076, 0.13, 1.25);
        box(plain, 0x355148, X, 25.393, z + j - 0.22, 0.24, 0.081, 0.33, 0.25);
      }
    }
    box(plain, oak, 435, 24.44, z, 3.4, 0.13, 13.62);
    if (i !== 1) box(plain, 0x5f2621, 435, 24.52, z, 0.79, 0.022, 13.52);
    for (let h of [25.4, 26.68])
      for (let k of [-1, 1])
        box(plain, brass, 435 + 1.766 * k, h, z, 0.06, 0.068, 13.44);
    for (let j = -6; j <= 6; j += 2)
      for (let k of [-1, 1])
        box(plain, red, 435 + 1.716 * k, 26.02, z + j, 0.127, 1.38, 0.38);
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
        box(plain, oak, 435 + s * 1.73, 26.03, z + j, 0.085, 1.32, 0.05);
      }
    for (const j of [-5, -3, 3, 5]) {
      rod(plain, black, 433.8, 24.12, z + j, 436.2, 24.12, z + j, 0.13);
      for (const side of [-1, 1]) {
        const x = 435 + side * 0.97;
        add(tread, plain, black, x, 24.12, z + j, 0.26, 0.752, 0.752);
      }
    }
  }
  flush(true, train);
  const cabin = carriage(train);
  const { body, turn } = locomotive(train);
  const bounds = block(-765, -94, 4, 56, 23, 5.8);
  // All the way to King's Cross: a gentle start, a steady pace, and a gentle stop.
  const far = END + 64.5, pace = 34, ease = 30, journey = far / pace + ease;
  const eased = (t) => pace * (t / 2 - (ease / tau) * sin((t * tau) / (2 * ease)));
  const gone = (t) => t <= 0 ? 0 : t < ease ? eased(t) : t < journey - ease ? pace * (t - ease / 2) : t < journey ? far - eased(journey - t) : far;
  // With nobody aboard it only runs out of sight and back.
  const duration = 156, outing = (t) => 657.5 * (1 - cos((tau * t) / duration));
  // Which station it is at, or has come from: 0 is Hogsmeade, 1 is King's Cross.
  let at = 0;
  const travel = (time) => { const s = p.ride ? gone(time) : outing(time); return at ? far - s : s; };
  const STOPS = [HOGSMEADE, { x: TRACK - 6, z: END - 18 }], NAMES = ["Hogsmeade", "King’s Cross"];
  const OFF = [{ x: -769.6, z: -56, yaw: 0.29, pitch: 0.195 }, { x: TRACK - 4.2, z: END - 19, yaw: Math.PI, pitch: 0.06 }];
  let rolled = null;
  const near = (r) => hypot(p.x - STOPS[at].x, p.z - STOPS[at].z) < r;
  // The country to the south is only fetched once somebody looks like going there.
  let line = null, asked = false;
  const fetchLine = () => { if (asked) return; asked = true; import("./world/Line").then((m) => { line = m.line(); }).catch((e) => { asked = false; console.warn("No line south", e); }); };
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
    p.yaw = [-0.34, 0.12, 1.19][view];
    p.pitch = [-0.115, -0.1, -0.066][view];
    if (view === 1) cabin.sit();
  }
  function toggle() {
    if (!canBoard && !p.ride) return;
    if (p.ride) {
      // Whoever has had enough of the window sleeps until the next station.
      const slept = t > 6 && t < journey;
      if (t > 6) at = 1 - at;
      const stop = OFF[at];
      Object.assign(p, stop, { ride: false, y: ground(stop.x, stop.z) + 1.72 });
      if (slept) toast(`You nod off, and wake at ${NAMES[at]}`);
      t = 0;
    } else {
      p.ride = true;
      view = 2;
      cycle();
      t = 0;
      toast(matchMedia("(pointer: coarse)").matches ? `To ${NAMES[1 - at]}  ·  Change view goes inside, where you can walk about` : `To ${NAMES[1 - at]}  ·  R to go inside, where you can walk about`);
    }
  }
  board.onclick = toggle;
  addEventListener("keydown", (e) => {
    if (e.repeat || $("dialog").open) return;
    if (e.code === "KeyE") toggle();
    if (e.code === "KeyR") change.click();
  });
  const calls = [], call = (kind, d) => calls.push({ kind, x: TRACK, y: 27, z: d - 68, far: kind === "whistle" });
  let hiss = 0, before = 0, last = 0;
  const step = (dt) => {
    if (p.ride || away) t += dt;
    else t = 0;
    if (!p.ride && at !== +south(p.z)) { at = +south(p.z); away = false; t = 0; }
    if (!away && !p.ride && Math.floor(p.hour * 60) % 90 === 0 && !near(90)) { away = true; t = 0; }
    if (away && !p.ride && near(32)) { t = 0; away = false; }
    if (away && t >= duration) { t = 0; away = false; }
    if (p.ride && t >= journey) toggle();
    const d = travel(t);
    train.position.z = d;
    if (d !== rolled && (p.ride || near(260))) { rolled = d; turn(d); }
    bounds.z = d - 94;
    canBoard = !p.fly && !p.beak && p.y < 31 && near(34) && p.x < TRACK + 12;
    // Only the train and the match have more than one view.
    change.hidden = !p.ride && !(p.watch && $("#riderView").value !== "-1");
    $("#broom").hidden = p.ride;
    board.hidden = !canBoard && !p.ride;
    board.textContent = p.ride
      ? t > 6 ? `E  ·  Skip to ${NAMES[1 - at]}` : "E  ·  Leave train"
      : `E  ·  Express to ${NAMES[1 - at]}`;
    p.dining = p.ride && view === 1;
    if (p.ride) {
      // Alongside, but never through the wall of a tunnel or into somebody's house.
      const z = [-56, -81.85, -74][view] + d, k = max(narrow(z), smooth(3900, 3990, z) * 0.62);
      const u = [4.68 - 2.2 * narrow(z), 0.69, -34 * (1 - k) + 2.5 * k][view];
      p.x = TRACK + u; p.z = z;
      p.y = [28.62, 25.81, 32.86 - 4.4 * k][view] + 0.015 * sin(d * 1.3);
      if (view === 2) p.y = max(p.y, ground(p.x, p.z) + 2.4 * (1 - narrow(z)));
      if (p.dining) {
        const eye = cabin.walk(dt, p.stroll ?? [0, 0], p.yaw), sway = min(1, t / 9, (journey - t) / 9);
        p.x = -1200 + cabin.base.x + eye.x + 0.006 * sin(d * 0.31) * sway;
        p.y = cabin.base.y + eye.y + 0.005 * sin(d * 1.7) * sway;
        p.z = d + cabin.base.z + eye.z;
      }
    }
    cabin.update(dt, d, hypot(p.x + 765, p.z + 87 - d) < 58, p.dining, toast, () => { daylight(); return daylight.colour(); });
    smoke(t, d, p);
    // A whistle on leaving and before each tunnel, and a sigh of steam while it waits.
    if (dt && dt < 1) {
      if (t > 1.2 && before <= 1.2) call("whistle", d);
      for (const [a, b] of TUNNELS) for (const e of [a - 90, b + 90]) if ((d - 68 - e) * (last - 68 - e) < 0 && (e < a) === !at) call("whistle", d);
      if (t < 5 && (hiss -= dt) < 0) { hiss = 4 + Math.random() * 6; call("steam", d); }
    }
    before = t; last = d;
    if (p.ride || (p.z > EDGE && p.z < 5900) || (light ? !p.fly && near(60) : near(120))) fetchLine();
    if (line) { if (!line.ready && (p.ride || (south(p.z) && p.z < 5900))) line.build(!p.ride); line.update(dt, p); }
  };
  step.state = { get at() { return at; }, get t() { return t; }, get line() { return line; }, journey };
  step.calls = () => [calls, line?.king.calls ?? []];
  return step;
}
