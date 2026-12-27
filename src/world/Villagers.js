// Hogsmeade's own people: strollers in ones and twos, knots of talkers by the
// shops, someone always on the bridge, and guests at the inn's tables.
import * as T from "three";
import { scene } from "../kit";
import { seeded, range, hypot, max, sin, cos, PI, ground, smooth } from "../land";
import { loadPeople, loadSchool } from "../students";
import { approved } from "./approved";
import { walk, square, yard } from "./VillageLand";

const WALKS = [
  ["High Street", 0.06, 0.46, 1.9, 2], ["High Street", 0.5, 0.97, -1.7, 2], ["High Street", 0.35, 0.8, 1.6, 1], ["High Street", 0.15, 0.62, -2, 1],
  ["Bridge Street", 0.02, 0.95, 0.7, 2], ["Tower Wynd", 0.1, 0.95, 0.6, 1], ["Quill Close", 0, 1, 0.4, 1], ["Cooper’s Yard", 0, 1, 0, 1], ["Cottage Lane", 0.02, 0.98, 0.5, 1], ["Millrace Walk", 0.1, 0.95, 0, 1],
];
const KNOTS = [[square.x - 4, square.z + 5, 3], [-866.5, -111, 2], [yard.x + 1, yard.z + 1.5, 2], [-823.4, -56.2, 2], [-857.5, -29, 2]];

// A heavy winter cloak, open in front, with a hood and a house scarf.
const wool = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), CLOTH = [0x15161c, 0x1c1a22, 0x201a17, 0x171d1b, 0x23181b, 0x191b26], SCARF = [[0x7a1c1f, 0xb98a35], [0x1d4a33, 0x9aa3a6], [0x22355f, 0x8d6a3c], [0xb48a2c, 0x26211c]];
const shapes = {};
function cloak(id, style, seated = false) {
  const shape = (shapes[(id % 12) + (seated ? "s" : "")] ??= sew(CLOTH[id % 6], SCARF[id % 4], seated)), mesh = new T.Mesh(shape, wool), size = (style?.height ?? 1.7) / 1.73;
  mesh.scale.setScalar(size);
  mesh.castShadow = true;
  return mesh;
}
// Hangs the cloak from the shoulders of whoever wears it, so it leans with them.
export function wear(actor, id, seated) {
  const chest = actor.getObjectByName("Chest"), neck = actor.getObjectByName("Neck"), home = actor.parent, mesh = cloak(id, null, seated);
  home.updateWorldMatrix(true, true);
  const at = home.worldToLocal(neck.getWorldPosition(new T.Vector3())), feet = actor.position.y;
  mesh.scale.setScalar((at.y - feet) / 1.42);
  mesh.position.set(at.x, feet, at.z);
  home.add(mesh);
  mesh.updateWorldMatrix(true, false);
  chest.attach(mesh);
}
function sew(cloth, [plainWool, stripe], seated) {
  const xyz = [], rgb = [], index = [], c = new T.Color();
  const sheet = (rows, n, open, folds, colour) => {
    const first = xyz.length / 3;
    rows.forEach(([y, w, d, z], j) => {
      for (let i = 0; i <= n; i++) {
        const a = open + ((2 * PI - 2 * open) * i) / n, f = 1 + folds * (j / rows.length) ** 1.5 * cos(a * 11 + 0.6 * sin(a * 3));
        xyz.push(w * sin(a) * f, y, z + d * cos(a) * f);
        c.set(colour(i, j)).multiplyScalar(0.8 + 0.25 * cos(a * 11) * (folds ? 1 : 0));
        rgb.push(c.r, c.g, c.b);
        if (i && j) { const k = first + j * (n + 1) + i; index.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1); }
      }
    });
  };
  const hem = seated ? 0.86 : 0.34;
  sheet([[1.45, 0.075, 0.075, -0.02], [1.41, 0.15, 0.115, -0.02], [1.34, 0.235, 0.15, -0.02], [1.2, 0.285, 0.185, -0.02], [0.95, 0.315, 0.225, -0.03], ...(seated ? [] : [[0.65, 0.335, 0.28, -0.04]]), [hem, seated ? 0.33 : 0.35, seated ? 0.24 : 0.33, -0.05]], 40, 0.42, 0.075, () => cloth);
  // The hood lies back on the shoulders.
  sheet([[1.5, 0.1, 0.085, -0.045], [1.47, 0.15, 0.13, -0.075], [1.38, 0.165, 0.15, -0.09], [1.31, 0.1, 0.12, -0.1]], 18, 1.15, 0, () => cloth);
  const wrap = (i) => (Math.floor(i / 2) % 2 ? stripe : plainWool);
  sheet([[1.475, 0.075, 0.08, 0.005], [1.46, 0.108, 0.112, 0.008], [1.42, 0.118, 0.12, 0.01], [1.39, 0.095, 0.1, 0.008]], 24, 0, 0, wrap);
  // One end of the scarf hangs down in front.
  for (let k = 0; k < 9; k++) {
    const y = 1.41 - k * 0.052, first = xyz.length / 3, z = 0.128 + 0.018 * sin(k * 0.8);
    for (const [X, Y] of [[0.03, y], [0.105, y], [0.105, y - 0.052], [0.03, y - 0.052]]) { xyz.push(X, Y, z); c.set(k % 2 ? stripe : plainWool); rgb.push(c.r, c.g, c.b); }
    index.push(first, first + 2, first + 1, first, first + 3, first + 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function villagers(seats) {
  const people = [];
  let number = 60;
  const join = (spot, act, seated = false) => {
    const id = number++, style = approved("student", id);
    const group = new T.Group();
    group.visible = false;
    scene.add(group);
    people.push({ seated, id, style, group, act, spot, state: "away", retry: 0 });
  };
  seeded(4471, () => {
    for (const [name, a, b, off, count] of WALKS) {
      const line = walk(name, a, b, off), pace = range(1.02, 1.32), start = range(0, 0.9);
      let total = 0;
      const marks = line.map((p, i) => (i ? (total += hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1])) : 0));
      for (let n = 0; n < count; n++) {
        const spot = { x: line[0][0], z: line[0][1], yaw: 0 };
        // A there-and-back walk with a pause at each end, worked out from the clock alone.
        const rest = 9, lap = 2 * (total / pace + rest), beside = n ? 0.85 : 0;
        join(spot, (t) => {
          let k = (t + start * lap) % lap, back = false;
          if (k > lap / 2) { k -= lap / 2; back = true; }
          const gone = Math.min(total, k * pace), s = back ? total - gone : gone;
          let i = 1;
          while (i < marks.length - 1 && marks[i] < s) i++;
          const [ax, az] = line[i - 1], [bx, bz] = line[i], l = marks[i] - marks[i - 1] || 1, f = (s - marks[i - 1]) / l, e = back ? -1 : 1;
          const yaw = Math.atan2((bx - ax) * e, (bz - az) * e);
          spot.x = ax + (bx - ax) * f + cos(yaw) * beside * e;
          spot.z = az + (bz - az) * f - sin(yaw) * beside * e;
          spot.want = yaw;
          return { moving: gone < total, pace };
        });
      }
    }
    for (const [x, z, count] of KNOTS)
      for (let n = 0; n < count; n++) {
        const a = (n / count) * 2 * PI + range(0, 0.6), r = 0.62 + 0.12 * count, phase = range(0, 40);
        join({ x: x + sin(a) * r, z: z + cos(a) * r, yaw: a + PI, want: a + PI }, (t) => ({ moving: false, clip: (t + phase) % 41 < 3.4 ? "Greet" : "Idle" }));
      }
    // Two thirds of the seats are taken.
    seats.forEach((s, i) => { if (i % 3 !== 2) join({ ...s, want: s.yaw }, () => ({ moving: false, seated: true, clip: "Idle" }), true); });
  });
  const sit = (person, seated) => {
    if (!seated) return;
    person.legs ??= ["L", "R"].map((e) => ["Thigh", "Knee", "Drape", "Elbow"].map((b) => person.student.actor.getObjectByName(b + e)));
    for (const [thigh, knee, drape, elbow] of person.legs) {
      thigh.rotation.x = -1.48;
      knee.rotation.x = 1.55;
      if (drape) drape.rotation.x = -1.35;
      elbow.rotation.set(-1.04, -Math.sign(elbow.position.x) * 0.41, 0);
    }
  };
  // No more than this many join in one frame, so an approach never stutters.
  return (dt, p, t) => {
    let admitted = 0;
    const near = hypot(p.x + 860, p.z + 90) < 330, late = p.hour < 6 || p.hour > 23;
    for (const person of people) {
      if (!near) { person.group.visible = false; continue; }
      const { spot, group, style, id } = person, now = person.act(t);
      const d = hypot(spot.x - p.x, spot.z - p.z, max(0, p.y - 40));
      if (person.state === "away" && d < 120 && t >= person.retry) {
        person.state = "called";
        (person.seated ? loadSchool : loadPeople)().then((create) => { person.create = create; }).catch(() => { person.state = "away"; person.retry = t + 8; });
      }
      if (person.create && !person.student && !admitted) {
        admitted++;
        person.student = person.create(id, style, false);
        group.add(person.student.actor);
        person.student.pose(0, false, false, 0, 1, "Idle");
        if (!person.student.modern) wear(person.student.actor, id, now.seated);
        if (now.seated) {
          const pelvis = person.student.actor.getObjectByName("Pelvis");
          person.drop = 0.57 - pelvis.position.y * person.student.actor.scale.y;
        }
      }
      group.visible = !!person.student && d < (now.seated ? 60 : 85) && !(late && id % 4);
      if (!group.visible) continue;
      let turn = ((spot.want - spot.yaw + PI) % (2 * PI)) - PI;
      if (turn < -PI) turn += 2 * PI;
      spot.yaw += turn * Math.min(1, dt * 5);
      group.position.set(spot.x, ground(spot.x, spot.z) + (person.student.modern ? 0.004 : 0.02) + (person.drop ?? 0), spot.z);
      group.rotation.y = spot.yaw;
      person.student.pose(dt, now.moving, false, t + id, now.pace ?? 1, person.student.modern && now.clip === "Idle" && (t + id * 5) % 17 < 8 ? "Talk" : now.clip);
      sit(person, now.seated);
    }
  };
}
