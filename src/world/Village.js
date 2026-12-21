import * as T from "three";
import {
  add,
  box,
  plane,
  ball,
  cyl,
  plain,
  lit,
  slate,
  stone,
  brick,
  cobbles,
  paint,
  block,
  glow,
} from "../kit";
import { height, seeded, range, pick, PI, sin, cos } from "../land";
import { lamp } from "../castle";
import { firCrown } from "../nature";
import { treeCards } from "./specimens";

const oak = 0x402a23,
  iron = 0x272328,
  gold = 0xe1ad55;
const sides = [-1, 1];
const shops = [
  ["The Copper Kettle", 0x23615c],
  ["Star & Quill", 0x303e6b, "books"],
  ["Honey Lane", 0x90354c, "boxes"],
  ["The Three Owls", 0x673d32],
  ["Briar Books", 0x335748, "books"],
  ["Moonwort", 0x56396a],
  ["Hearth & Harp", 0x842f2b, "boxes"],
  ["The Silk Cloak", 0x286078, "boxes"],
];

// Leaded lights and the contents of shop windows share a few small textures
// across the village. Model the surrounds and stone sills separately for depth.
function glazing(warm, display) {
  const map = paint(256, 384, (g, w, h) => {
    const glass = g.createLinearGradient(0, 0, 0, h);
    const palette = warm
      ? ["#61331f", "#ffcc75", "#e48b37", "#843a20"]
      : ["#27313b", "#82969a", "#425159", "#202325"];
    palette.forEach((color, i) => glass.addColorStop(i / 3, color));
    g.fillStyle = glass;
    g.fillRect(0, 0, w, h);
    if (display) {
      for (const shelf of [231, 355]) {
        for (let x = 4; x < 243; x += 27) {
          const H = range(34, 85);
          g.fillStyle = pick(["#443242", "#2c5141", "#8c4121", "#6a2522"]);
          if (display === "books") {
            g.fillRect(x, shelf - H - 13, 25, H + 13);
            g.fillStyle = "#d9ad65";
            for (const pos of [shelf - H - 8, shelf - H, shelf - 9])
              g.fillRect(x, pos, 25, 3);
            continue;
          }
          if (display === "boxes") {
            for (let i = 0; i < H / 30; i++) {
              const top = shelf - (i + 1) * 28;
              g.fillStyle = pick(["#b34034", "#426977", "#74528d", "#ad534c"]);
              g.fillRect(x, top, 26, 27);
              g.fillStyle = "#edc478";
              g.fillRect(x + 11, top, 4, 27);
              g.fillRect(x, top + 6, 26, 3);
            }
            continue;
          }
          g.beginPath();
          g.roundRect(x, shelf - H * 0.74, 23, H * 0.74, 8);
          g.fill();
          g.fillRect(x + 6, shelf - H, 11, H * 0.5);
          g.fillStyle = "#e7b566";
          g.fillRect(x + 2, shelf - H * 0.44, 19, H * 0.2);
          g.fillRect(x + 4, shelf - H, 15, 5);
          g.fillStyle = "#fff2be66";
          g.fillRect(x + 4, shelf - H * 0.67, 3, 10);
        }
        g.fillStyle = "#432219";
        g.fillRect(0, shelf, w, 12);
      }
    }
    g.strokeStyle = "#2c1c19d9";
    g.lineWidth = 3;
    for (const s of sides) {
      for (let y = -h; y < 2 * h; y += 68) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y + s * h);
        g.stroke();
      }
    }
    const edge = g.createRadialGradient(128, 195, 52, 128, 195, 222);
    edge.addColorStop(0, "#25151100");
    edge.addColorStop(1, "#180e10d9");
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2b1e19";
    g.fillRect(122, 0, 12, h);
    g.fillRect(0, 111, w, 10);
    g.lineWidth = 23;
    g.strokeRect(0, 0, w, h);
  });
  return new T.MeshBasicMaterial({ map });
}

function signboard([label, color]) {
  const map = paint(768, 144, (g, w, h) => {
    g.fillStyle = "#" + color.toString(16).padStart(6, "0");
    g.fillRect(0, 0, w, h);
    g.fillStyle = g.strokeStyle = "#ffdc8e";
    g.lineWidth = 4;
    g.strokeRect(7, 7, w - 14, h - 14);
    g.lineWidth = 1.5;
    g.strokeRect(15, 15, w - 30, h - 30);
    g.font = "bold 65px Georgia,serif";
    g.textAlign = "center";
    g.fillText(label.toUpperCase(), 384, 94, 625);
    for (const x of [44, 724]) {
      g.beginPath();
      g.moveTo(x, 48);
      g.lineTo(x + 12, 72);
      g.lineTo(x, 96);
      g.lineTo(x - 12, 72);
      g.fill();
    }
  });
  return new T.MeshBasicMaterial({ map });
}

const outline = new T.Shape();
outline.moveTo(-0.5, 0);
outline.lineTo(0.5, 0);
outline.lineTo(0, 1);
outline.closePath();
const pediment = new T.ExtrudeGeometry(outline, {
  depth: 1,
  bevelEnabled: false,
}).translate(0, 0, -0.5);

// Work in facade coordinates (+Z towards the street). All lots face a
// cardinal direction, so their collision bounds stay axis aligned.
function house(x, z, yaw, variant, glass, shop, small = false) {
  const y = height(x - 1200, z),
    ca = cos(yaw),
    sa = sin(yaw);
  const point = (u, v) => [x + ca * u + sa * v, z - sa * u + ca * v];
  function part(m, c, u, j, v, w, h, d, roll = 0, turn = 0, pitch = 0) {
    const [X, Z] = point(u, v);
    box(m, c, X, y + j, Z, w, h, d, yaw + turn, pitch, roll);
  }
  function column(m, c, u, j, v, r, h, taper = 1, n = 8) {
    const [X, Z] = point(u, v);
    cyl(m, c, X, y + j, Z, r, h, taper, n, yaw + PI / n);
  }
  function bead(c, u, j, v, size) {
    const [X, Z] = point(u, v);
    ball(plain, c, X, y + j, Z, size);
  }
  function bounds(u, v, w, d, h) {
    const [X, Z] = point(u, v);
    block(X, Z, yaw ? d : w, yaw ? w : d, y - 1, h + 1);
  }
  const width = small ? range(8, 10) : range(10.6, 13.8);
  const depth = range(8.2, 10.4),
    front = depth / 2;
  const eave = small
    ? range(5.9, 6.6)
    : range(6.6, 7.6) + (variant === 2 ? 2.35 : 0);
  const tint = pick([0x788295, 0x6c7d88, 0x667682, 0x766877, 0x77716e]);
  const plaster = pick([0xd4c1a3, 0xc9b59d, 0xdbc9ac, 0xccad8f, 0xb5b0a5]);
  const paintwork = shop?.[1] ?? pick([0x433d37, 0x36515c, 0x633832, 0x435443]);
  const masonry = variant === 1 || variant === 3;
  const handed = pick(sides);
  function window(
    u,
    j,
    v,
    w,
    h,
    turn = 0,
    material = pick([glass.cool, glass.warm]),
    frame = oak,
  ) {
    const [X, Z] = point(u + 0.102 * sin(turn), v + 0.102 * cos(turn));
    part(plain, frame, u, j, v, w + 0.18, h + 0.19, 0.19, 0, turn);
    plane(material, 0xffffff, X, y + j, Z, w, h, yaw + turn);
    part(
      plain,
      0xb59f81,
      u,
      j - h / 2 - 0.09,
      v,
      w + 0.38,
      0.14,
      0.45,
      0,
      turn,
    );
  }
  // Steep slate pitches with paired timber verge boards, a ridge cap,
  // recessed plaster infill and an optional gable window.
  function roof(u, j, v, w, d, h, turn = 0, attic = true) {
    const [X, Z] = point(u, v);
    add(pediment, plain, plaster, X, y + j, Z, w, h, d, yaw + turn);
    const slope = Math.atan2(h, w / 2),
      run = Math.hypot(w / 2, h);
    const along = (offset, fwd) => [
      u + offset * cos(turn) + fwd * sin(turn),
      v - offset * sin(turn) + fwd * cos(turn),
    ];
    for (const s of sides) {
      const [a, b] = along((s * w) / 4, 0);
      part(
        slate,
        tint,
        a,
        j + h / 2,
        b,
        run + 0.88,
        0.22,
        d + 0.8,
        -s * slope,
        turn,
      );
      for (const face of sides) {
        const [l, r] = along((s * w) / 4, face * (d / 2 + 0.39));
        part(
          plain,
          oak,
          l,
          j + h / 2,
          r,
          run + 0.94,
          0.32,
          0.15,
          -s * slope,
          turn,
        );
      }
    }
    part(plain, iron, u, j + h, v, 0.24, 0.25, d + 1, 0, turn);
    if (!attic) return;
    const [tipX, tipZ] = along(0, d / 2 + 0.37);
    column(plain, iron, tipX, j + h + 0.32, tipZ, 0.053, 1.1, 0.28);
    bead(gold, tipX, j + h + 0.43, tipZ, 0.21);
    for (const side of sides) {
      const [a, b] = along(0, side * (d / 2 + 0.03));
      part(plain, oak, a, j, b, w, 0.2, 0.18, 0, turn);
      part(plain, oak, a, j + h * 0.74, b, 0.18, h * 0.52, 0.17, 0, turn);
      part(plain, oak, a, j + h * 0.5, b, w * 0.51, 0.18, 0.19, 0, turn);
      for (const s of sides) {
        const [x, z] = along(s * w * 0.1, side * (d / 2 + 0.034));
        part(
          plain,
          oak,
          x,
          j + h * 0.64,
          z,
          0.14,
          Math.hypot(w * 0.2, h * 0.28),
          0.16,
          s * Math.atan2(w * 0.2, h * 0.28),
          turn,
        );
      }
      window(
        a,
        j + h * 0.29,
        b,
        Math.min(1.24, w * 0.25),
        Math.min(1.68, h * 0.36),
        turn + (side === 1 ? 0 : PI),
      );
      for (const s of sides) {
        const [l, r] = along(s * w * 0.235, side * (d / 2 + 0.035));
        part(plain, oak, l, j + h * 0.25, r, 0.15, h * 0.5, 0.16, 0, turn);
      }
    }
  }

  // Jettied upper storeys over a stone plinth.
  part(stone, 0xe5dbce, 0, 1.25, 0, width, 4.5, depth);
  part(brick, 0xaaa39c, 0, -0.18, 0, width + 0.28, 1.26, depth + 0.28);
  part(
    masonry ? brick : plain,
    masonry ? 0xf2e9db : plaster,
    0,
    (eave + 3.45) / 2,
    0,
    width + 0.38,
    eave - 3.45,
    depth + 0.48,
  );
  for (const h of [3.45, 3.72, eave - 0.1])
    part(plain, oak, 0, h, 0, width + 0.65, 0.18, depth + 0.68);
  for (const s of sides) {
    for (const f of sides)
      part(
        plain,
        oak,
        s * (width / 2 + 0.11),
        eave / 2,
        f * (front + 0.12),
        0.29,
        eave,
        0.3,
      );
    const count = variant === 2 ? 2 : 1;
    for (let level = 0; level < count; level++) {
      const j = 3.74 + ((eave - 3.74) * (level + 0.5)) / count;
      for (const i of [-1, 0, 1]) {
        window(
          i * width * 0.326,
          j,
          s * (front + 0.28),
          1.36,
          1.76,
          s > 0 ? 0 : PI,
        );
        if (masonry && i === 0) {
          for (const f of sides) {
            part(
              plain,
              paintwork,
              f * 1.1,
              j,
              s * (front + 0.3),
              0.59,
              1.94,
              0.16,
            );
            for (const row of [-0.66, 0.66])
              part(
                plain,
                iron,
                f * 1.1,
                j + row,
                s * (front + 0.4),
                0.59,
                0.085,
                0.08,
              );
          }
        }
        if (!masonry) {
          const u = (i + 0.5) * width * 0.326;
          part(
            plain,
            oak,
            u,
            j,
            s * (front + 0.27),
            0.17,
            (eave - 3.74) / count,
            0.19,
          );
          if (i < 1) {
            const run = width * 0.326 - 0.9,
              rise = (eave - 3.74) / count;
            part(
              plain,
              oak,
              u,
              j,
              s * (front + 0.27),
              0.14,
              Math.hypot(rise, run),
              0.16,
              Math.sign(i + 0.5) * Math.atan2(run, rise),
            );
          }
        }
      }
      for (const k of [-1, 1])
        window(
          s * (width / 2 + 0.23),
          j,
          k * depth * 0.235,
          1.15,
          1.65,
          (s * PI) / 2,
        );
    }
    window(s * width * 0.31, 1.94, -front - 0.04, 1.45, 1.87, PI);
    for (const f of sides) {
      window(
        s * (width / 2 + 0.03),
        1.95,
        f * depth * 0.24,
        1.2,
        1.77,
        (s * PI) / 2,
      );
    }
  }
  const cross = variant !== 0;
  const rise = (cross ? depth : width) * range(0.55, 0.72);
  roof(
    0,
    eave,
    0,
    cross ? depth + 0.48 : width + 0.38,
    cross ? width + 0.38 : depth + 0.48,
    rise,
    cross ? PI / 2 : 0,
  );
  bounds(0, 0, width + 0.38, depth + 0.48, eave + rise);
  if (cross) {
    // Embed the dormers into the long ridge. One corner lot in four
    // gets an octagonal oriel with its own conical roof.
    for (const s of sides) {
      const u = s * width * 0.304;
      if (variant === 3 && s === handed) {
        const top = eave + 1.8,
          r = 1.54;
        column(plain, plaster, u, (top + 3.47) / 2, front, r, top - 3.47);
        for (let i = -3; i <= 3; i += 2) {
          const a = (i * PI) / 8;
          column(
            plain,
            oak,
            u + r * sin(a),
            (top + 3.47) / 2,
            front + r * cos(a),
            0.096,
            top - 3.47,
          );
        }
        column(plain, oak, u, 3.25, front, 0.75, 0.55, 2.07);
        for (const j of [3.58, eave - 0.2, top])
          column(plain, oak, u, j, front, r + 0.15, 0.23);
        for (const turn of [-PI / 4, 0, PI / 4])
          window(
            u + sin(turn) * r,
            5.23,
            front + cos(turn) * r,
            0.83,
            1.94,
            turn,
            glass.warm,
          );
        column(slate, tint, u, top + 2.06, front, r + 0.4, 4.16, 0.035);
        column(plain, gold, u, top + 4.32, front, 0.056, 1.03);
        bead(gold, u, top + 4.39, front, 0.3);
        bounds(u, front, 2 * r, 2 * r, top + 4.2);
      } else {
        const large = variant === 1 && s === handed;
        const w = large ? width * 0.45 : 2.42;
        const j = eave + (large ? 0.25 : 1.56);
        const end = front + (large ? 0.76 : -0.15);
        const base = large ? 3.51 : eave;
        part(plain, plaster, u, (base + j) / 2, end / 2, w, j - base, end);
        roof(u, j, end / 2, w, end, large ? rise * 0.84 : 2.22, 0, large);
        window(
          u,
          large ? (eave + 3.72) / 2 : eave + 0.76,
          end + 0.04,
          large ? 1.67 : 1.02,
          large ? 1.96 : 1.15,
        );
        for (const f of sides)
          part(
            plain,
            oak,
            u + f * (w / 2 - 0.09),
            (base + j) / 2,
            end,
            0.16,
            j - base,
            0.22,
          );
      }
    }
  }

  // Corbelled chimney stack with individual flues.
  const stack = handed * (cross ? width * 0.35 : width * 0.13),
    back = cross ? -1.35 : -depth * 0.28;
  const cap = eave + rise + range(0.25, 1.44);
  part(brick, 0xdac1b0, stack, (eave + cap) / 2, back, 1.25, cap - eave, 0.9);
  for (const j of [cap - 0.48, cap])
    part(plain, 0x735248, stack, j, back, 1.49, 0.16, 1.1);
  for (const s of sides) {
    const u = stack + s * 0.31;
    column(plain, 0xa05839, u, cap + 0.43, back, 0.205, 0.8, 0.78);
    column(plain, 0x6a3e33, u, cap + 0.8, back, 0.21, 0.13);
    column(plain, iron, u, cap + 0.874, back, 0.15, 0.02);
  }
  bounds(stack, back, 1.35, 1, cap + 0.88);

  // Inset panelled door, fanlight and brass knob.
  const door = shop ? 0 : handed * width * 0.225;
  part(stone, 0xddd3c5, door, 0.09, front + 0.32, 2.04, 0.22, 1);
  part(plain, oak, door, 1.53, front + 0.08, 1.86, 2.87, 0.27);
  part(plain, paintwork, door, 1.48, front + 0.24, 1.49, 2.57, 0.14);
  window(door, 2.28, front + 0.26, 1.15, 0.65, 0, glass.warm);
  for (const s of sides) {
    part(plain, oak, door + s * 0.332, 1.04, front + 0.315, 0.57, 1.29, 0.06);
    part(
      plain,
      paintwork,
      door + s * 0.332,
      1.04,
      front + 0.36,
      0.48,
      1.18,
      0.06,
    );
  }
  bead(gold, door + 0.55, 1.28, front + 0.49, 0.15);
  const lantern = door - 1.17 * handed;
  part(plain, iron, lantern, 2.86, front + 0.35, 0.09, 0.09, 0.78);
  column(plain, iron, lantern, 2.73, front + 0.65, 0.23, 0.24, 0.27, 6);
  column(lit, 0xffd793, lantern, 2.39, front + 0.65, 0.15, 0.44, 1.32, 6);
  column(plain, iron, lantern, 2.14, front + 0.65, 0.17, 0.1, 1, 6);
  const [lx, lz] = point(lantern, front + 0.72);
  glow(lx, y + 2.41, lz, 1.8);

  if (shop) {
    // Splayed shop bays, gilded fascias and a two-sided blade sign.
    for (const side of sides) {
      const u = side * width * 0.316;
      const w = width * 0.215;
      part(plain, paintwork, u, 1.68, front + 0.4, w + 0.56, 2.84, 0.78);
      for (const j of [0.44, 2.98, 3.16])
        part(plain, paintwork, u, j, front + 0.59, w + 1.17, 0.18, 1.25);
      for (const j of [0.62, 2.79, 3.05])
        part(plain, gold, u, j, front + 0.99, w + 0.28, 0.06, 0.16);
      window(
        u,
        1.73,
        front + 0.97,
        w,
        1.96,
        0,
        glass[shop[2] ?? "bottles"],
        paintwork,
      );
      for (const s of sides) {
        window(
          u + s * (w / 2 + 0.31),
          1.73,
          front + 0.54,
          0.97,
          1.95,
          s * 1.08,
          glass.warm,
          paintwork,
        );
        part(
          plain,
          paintwork,
          u + s * w * 0.5,
          1.73,
          front + 1.08,
          0.14,
          2.24,
          0.16,
        );
      }
      if (shop[2] === "boxes") {
        const stripe = (w + 1.1) / 11;
        for (let i = -5; i <= 5; i++) {
          const c = i % 2 ? paintwork : 0xf2d8a1;
          part(
            plain,
            c,
            u + i * stripe,
            3.18,
            front + 1.51,
            stripe,
            0.065,
            1.21,
            0,
            0,
            0.45,
          );
          part(
            plain,
            c,
            u + i * stripe,
            2.81,
            front + 2.05,
            stripe,
            0.23,
            0.065,
          );
        }
      }
      bounds(u, front + 0.59, w + 1.15, 1.18, 3.27);
    }
    const board = signboard(shop);
    const [X, Z] = point(0, front + 1.03);
    part(plain, oak, 0, 3.61, front + 0.63, 5.45, 1.03, 0.78);
    plane(board, 0xffffff, X, y + 3.61, Z, 5.25, 0.96, yaw);
    const u = handed * (width / 2 - 0.56);
    part(plain, iron, u, 4.1, front + 1.51, 0.12, 0.13, 3.1);
    part(plain, iron, u, 4.53, front + 0.92, 0.1, 0.1, 1.68, 0, 0, 0.58);
    for (const j of [0.93, 2.68])
      column(plain, gold, u, 3.83, front + j, 0.035, 0.48);
    part(plain, paintwork, u, 3.3, front + 1.8, 0.16, 0.68, 2.48);
    for (const side of sides) {
      const [a, b] = point(u + side * 0.085, front + 1.8);
      plane(board, 0xffffff, a, y + 3.3, b, 2.4, 0.58, yaw + (side * PI) / 2);
    }
  } else {
    part(slate, tint, door, 3.12, front + 0.56, 2.74, 0.17, 1.54, 0, 0, 0.36);
    for (const s of sides) {
      const u = -door + s * 1.21;
      window(u, 1.99, front + 0.06, 1.52, 1.77, 0, glass.warm);
      part(plain, paintwork, u, 0.91, front + 0.31, 1.99, 0.39, 0.56);
      for (let i = -3; i <= 3; i++) {
        bead(0x405327, u + i * 0.25, 1.14, front + 0.44, 0.36);
        bead(
          pick([0xe77352, 0xf6c252, 0xb385cb]),
          u + i * 0.25,
          range(1.18, 1.34),
          front + 0.56,
          0.19,
        );
      }
    }
  }
}

export function highStreet() {
  seeded(851, () => {
    const glass = {
      warm: glazing(true),
      cool: glazing(false),
      bottles: glazing(true, "bottles"),
      books: seeded(45, () => glazing(true, "books")),
      boxes: seeded(46, () => glazing(true, "boxes")),
    };
    // Leave the gaps at the station approach and the upper crossing open.
    const lots = [0, 1, 2, 4, 5, 7, 8, 9];
    const styles = [0, 3, 1, 2, 0, 1, 3, 2];
    for (const side of sides) {
      for (const [i, lot] of lots.entries()) {
        const z = -18 - lot * 16;
        const x = 349 + side * range(11.8, 13.2);
        const shop = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? shops[i] : null;
        house(
          x,
          z,
          (-side * PI) / 2,
          styles[(i + (side > 0 ? 3 : 0)) % 8],
          glass,
          shop,
        );
        lamp(349 + side * 4.86, 23, z + 6.92, 0.94);
        if (lot % 2)
          house(
            x + side * 17,
            z + range(-4, 4),
            0,
            (i + 1) % 4,
            glass,
            null,
            true,
          );
      }
      // Keep each paving section shorter than it is wide for the tiled UVs.
      for (let z = -183; z < -9; z += 4)
        box(stone, 0xcac5ba, 349 + side * 6.75, 22.84, z, 4.3, 0.39, 4);
      for (const z of [-7, -62, -71, -109, -120, -174]) {
        const x = 349 + side * (z === -120 ? 7.6 : 8.7);
        const h = range(6, 10.5);
        treeCards(firCrown, 0x557158, x, 23, z, h, h * 0.58, z * 0.83);
        cyl(plain, oak, x, 23 + h * 0.31, z, 0.16, h * 0.62, 0.36, 6);
        box(stone, 0xd5c8ab, x, 23.26, z, 1.66, 0.54, 1.66);
        box(plain, 0x493627, x, 23.54, z, 1.43, 0.035, 1.43);
        block(x, z, 1.66, 1.66, 23, h);
      }
      for (let z = -184; z < -10; z += 2)
        box(stone, 0xe1dacc, 349 + side * 4.57, 22.91, z, 0.32, 0.29, 1.97);
    }
    for (let z = -181; z < -9; z += 8)
      box(cobbles, 0xbfbec4, 349, 22.81, z, 9, 0.42, 8);
    for (let i = 0; i < 7; i++)
      house(298 + i * 17, -190, 0, i % 4, glass, null, i !== 3);
  });
}
