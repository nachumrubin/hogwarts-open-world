// The spiders that take an interest in you. They never attack. One keeps pace
// behind you and freezes when you turn round. One lets itself down over the path.
import * as T from "three";
import { scene, clock, paint } from "../kit";
import { height } from "../land";
import { creature } from "../creatures";
import { nearTree } from "./WorldPopulator";
import { den, gloom } from "./HollowLand";

const { sin, cos, hypot, atan2, max, min, abs, random } = Math;
const angle = (a) => atan2(sin(a), cos(a));
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export function hunters() {
  // Their eyes shine back at you, or you would never pick them out of the dark.
  const shine = new T.SpriteMaterial({ map: paint(128, 128, (g) => {
    for (const s of [-1, 1]) for (const [x, y, r] of [[9, 58, 9], [27, 62, 6], [18, 78, 5], [38, 74, 4]]) {
      const X = 64 + s * x, f = g.createRadialGradient(X, y, 0, X, y, r * 1.9);
      f.addColorStop(0, "rgba(255,214,130,1)"); f.addColorStop(0.45, "rgba(235,150,60,.9)"); f.addColorStop(1, "rgba(200,100,30,0)");
      g.fillStyle = f; g.fillRect(X - 20, y - 20, 40, 40);
    }
  }), transparent: true, depthWrite: false });
  const make = (scale, offset) => {
    const actor = creature(scene, "spider", scale, offset);
    actor.range = 60;
    actor.radius = 9;
    const eyes = new T.Sprite(shine);
    eyes.scale.setScalar(0.085);
    eyes.position.set(0, 0.262, 0.15);
    actor.root.add(eyes);
    actor.root.visible = false;
    // Wait in the hollow, so the model has loaded before it is needed.
    actor.root.position.set(den.x, den.y, den.z);
    return actor;
  };
  const stalkers = [make(3.3, 0.4), make(2.6, 1.9)].map((actor, i) => ({ actor, side: i ? -1 : 1, x: 0, z: 0, yaw: 0, out: false, wait: 6 + i * 16, seen: 0, boldness: 0 }));
  const hanger = { actor: make(2.3, 1.1), state: "away", t: 0, next: 5, x: 0, z: 0, y: 0 };
  const silk = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, 1, 0)]),
    new T.LineBasicMaterial({ color: 0x9aa39f, transparent: true, opacity: 0.55 }));
  silk.visible = false;
  scene.add(silk);
  const open = (x, z, r) => !nearTree(x, z, (t, q) => q < (t.r + r) ** 2);
  function stalk(s, dt, p, depth) {
    const root = s.actor.root;
    if (!s.out) {
      root.visible = false;
      s.wait -= dt * (depth > 0.75 ? 1 : 0);
      if (s.wait > 0) return;
      // Step out from somewhere behind, already on its feet.
      for (let i = 0; i < 12; i++) {
        const a = p.yaw + Math.PI + s.side * (0.35 + random() * 0.7), r = 15 + random() * 5;
        const x = p.x + sin(a) * r, z = p.z - cos(a) * r;
        if (gloom(x, height(x, z), z) < 0.6 || !open(x, z, 1.1)) continue;
        Object.assign(s, { out: true, x, z, yaw: atan2(p.x - x, p.z - z), seen: 0, life: 45 + random() * 30 });
        break;
      }
      if (!s.out) s.wait = 2;
      return;
    }
    const dx = p.x - s.x, dz = p.z - s.z, d = hypot(dx, dz) || 1;
    const facing = (-dx * sin(p.yaw) + dz * cos(p.yaw)) / d; // 1 when looked at squarely.
    s.life -= dt;
    let pace = 0, aim = atan2(dx, dz);
    if (d < 7) {
      // Walk at it and it gives ground at once.
      pace = 5.6;
      aim += Math.PI;
    } else if (facing > 0.72 && d < 34) {
      // Caught. Hold dead still, then slip away.
      s.seen += dt;
      if (s.seen > 1.7) { pace = 4.6; aim += Math.PI + s.side * 0.5; }
    } else {
      s.seen = max(0, s.seen - dt * 0.6);
      const keep = 9.5;
      if (d > keep + 1) pace = clamp((d - keep) * 0.8, 0.8, 4.4);
      else if (d < keep - 1.5) { pace = 2.4; aim += Math.PI; }
    }
    if (pace) {
      const turn = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].find((q) => {
        const h = aim + q * s.side;
        if (d < 7 && hypot(s.x + sin(h) * 1.2 - p.x, s.z + cos(h) * 1.2 - p.z) < d) return false;
        return open(s.x + sin(h) * 1.2, s.z + cos(h) * 1.2, 1);
      });
      if (turn === undefined) pace = 0;
      else aim += turn * s.side;
    }
    s.yaw += clamp(angle(aim - s.yaw), -dt * 4, dt * 4);
    // Spiders scuttle any way they like, so it need not finish turning first.
    s.x += sin(aim) * pace * dt;
    s.z += cos(aim) * pace * dt;
    root.visible = true;
    root.position.set(s.x, height(s.x, s.z), s.z);
    root.rotation.y = s.yaw;
    s.actor.pose(pace > 0.1 ? "Crawl" : "Idle", pace > 0.1 ? pace / 1.9 : 0.35);
    if (d > 38 || (s.life < 0 && facing < 0.2) || depth < 0.35 || (s.seen > 1.7 && d > 24)) {
      s.out = false;
      s.wait = 14 + random() * 22;
    }
  }
  function drop(h, dt, p, depth, speed) {
    h.t += dt;
    if (h.state === "away") {
      h.actor.root.visible = silk.visible = false;
      h.next -= dt * (depth > 0.6 ? 1 : 0);
      if (h.next > 0 || depth < 0.7 || speed < 0.5) return;
      const x = p.x + sin(p.yaw) * 6.5 + cos(p.yaw) * 1.5, z = p.z - cos(p.yaw) * 6.5 + sin(p.yaw) * 1.5;
      if (!open(x, z, 1.2)) return;
      Object.assign(h, { state: "drop", t: 0, x, z });
    }
    const ground = height(h.x, h.z), high = 13, low = 2.5;
    const y = h.state === "drop" ? low + (high - low) * (1 - clamp(h.t / 1.5)) ** 2 : h.state === "hang" ? low + 0.1 * sin(h.t * 1.7) : low + (high - low) * clamp((h.t - 0.2) / 3.4) ** 1.4;
    if (h.state === "drop" && h.t > 1.5) Object.assign(h, { state: "hang", t: 0 });
    else if (h.state === "hang" && (h.t > 6 || hypot(h.x - p.x, h.z - p.z) < 2.6)) Object.assign(h, { state: "climb", t: 0 });
    else if (h.state === "climb" && h.t > 3.6) Object.assign(h, { state: "away", next: 34 + random() * 40 });
    const { root } = h.actor;
    root.visible = silk.visible = true;
    root.position.set(h.x + 0.07 * sin(clock.value * 1.3), ground + y, h.z);
    root.rotation.set(1.35, atan2(p.x - h.x, p.z - h.z) + 0.3 * sin(clock.value * 0.6), 0, "YXZ");
    silk.position.copy(root.position);
    silk.scale.y = 18 - y;
    h.actor.pose(h.state === "climb" ? "Climb" : h.state === "drop" ? "Descend" : "Idle", h.state === "hang" ? 0.5 : 1.3);
  }
  return {
    stalkers, hanger,
    update(dt, p, speed) {
      const depth = p.fly ? 0 : gloom(p.x, p.y, p.z);
      for (const s of stalkers) stalk(s, dt, p, depth);
      drop(hanger, dt, p, depth, speed);
      // How close the nearest one is, for the sounds it makes.
      let near = null;
      for (const s of stalkers) if (s.out) { const d = hypot(s.x - p.x, s.z - p.z); if (!near || d < near.d) near = { d, x: s.x, z: s.z }; }
      return near;
    },
  };
}
