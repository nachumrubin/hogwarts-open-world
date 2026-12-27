import * as T from "three";

export const positions = ["Chaser", "Keeper", "Beater", "Seeker"];
export const uniforms = ["Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"];
const dyes = [
  [1, 0.14, 0.21],
  [0.05, 1.08, 0.73],
  [0.19, 0.53, 1.35],
  [1.67, 1.24, 0.17],
];
const { sin, cos } = Math;

// Dye the burgundy part of the atlas, preserving highlights, boots and skin.
// Share one texture per squad. In the lab the copy belongs to the preview.
export function uniform(map, house) {
  const dye = dyes[uniforms.indexOf(house)];
  if (!dye || house === uniforms[0]) return map;
  const canvas = document.createElement("canvas");
  canvas.width = map.image.width;
  canvas.height = map.image.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(map.image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2];
    if (r < 16 || g > 0.59 * r || b < g * 0.75) continue;
    const weight = Math.min(1, (0.59 - g / r) * 4, (b - 0.75 * g) * 0.15);
    for (let k = 0; k < 3; k++) d[i + k] += weight * (r * dye[k] - d[i + k]);
  }
  ctx.putImageData(pixels, 0, 0);
  const copy = new T.CanvasTexture(canvas);
  copy.colorSpace = map.colorSpace;
  copy.flipY = map.flipY;
  return copy;
}

const V = (...v) => new T.Vector3(...v),
  Q = () => new T.Quaternion();
const ramp = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
const forward = V(0, 0, 1);
function basis(x, y, z) {
  return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
}
function palm(side, normal, direction) {
  const x = V(...normal)
    .normalize()
    .multiplyScalar(-side);
  const y = V(...direction)
    .cross(x)
    .normalize();
  return basis(x, y, x.clone().cross(y));
}
function grip(axis, knuckles) {
  const y = V(...axis).normalize(),
    x = y
      .clone()
      .cross(V(...knuckles))
      .normalize();
  return basis(x, y, x.clone().cross(y));
}
function hand(center, rotation, offset, flex = 0.3) {
  return { center, rotation, offset, flex };
}
function blend(a, b, f) {
  return hand(
    a.center.clone().lerp(b.center, f),
    a.rotation.clone().slerp(b.rotation, f),
    a.offset.clone().lerp(b.offset, f),
    T.MathUtils.lerp(a.flex, b.flex, f),
  );
}
const shaft = [-0.58, 0.265, 1];
const racingGrip = hand(
  V(-0.381, -0.012, 0.515),
  grip(shaft, [0.46, -0.84, 0.49]),
  V(0.044, 0, 0.082),
  1,
);
const idle = hand(
  V(0.153, -0.105, 0.164),
  palm(1, [-0.91, -0.32, 0.22], [-0.23, -0.76, 0.85]),
  V(-0.01, 0, 0.081),
  0.4,
);
// In metres. Equipment stays at regulation size even on taller riders.
const radius = { quaffle: 0.15, bludger: 0.1275, snitch: 0.0175 };
const support = V(-radius.quaffle - 0.021, 0, 0.075);
const tucked = hand(
  V(0.154, 0.137, 0.068),
  palm(1, [-0.34, 0.76, -0.6], [-0.61, 0.14, 0.81]),
  support,
  0.34,
);
const ready = hand(
  V(0.188, 0.283, 0.223),
  palm(1, [-0.67, 0.67, -0.17], [0.03, 0.1, 1]),
  support,
);
const receive = hand(
  V(0.094, 0.345, 0.552),
  palm(1, [-0.86, 0.24, 0.32], [0, 0.6, 0.96]),
  support,
  0.19,
);
const cocked = hand(
  V(0.246, 0.567, 0.013),
  palm(1, [-0.56, 0.66, 0.53], [-0.04, 0.73, -0.68]),
  support,
);
const follow = hand(
  V(-0.098, 0.285, 0.562),
  palm(1, [-0.7, -0.68, 0.15], [0, 0.1, 1]),
  V(0, 0, 0),
  0.13,
);

// Times are relative to release and the incoming ball reaching the palm.
function chaserHand(throwTime, catchTime, aim, shot) {
  if (catchTime < -0.53 || throwTime > 0.7) return idle;
  if (catchTime < 0) return blend(idle, receive, ramp(catchTime, -0.53, 0));
  if (catchTime < 0.64) return blend(receive, tucked, ramp(catchTime, 0, 0.64));
  if (throwTime < -0.97) return tucked;
  if (throwTime < -0.57)
    return blend(tucked, ready, ramp(throwTime, -0.97, -0.57));
  const wind = shot ? cocked : blend(ready, cocked, 0.62);
  if (throwTime < -0.22)
    return blend(ready, wind, ramp(throwTime, -0.57, -0.22));
  const release = hand(
    V(0.074 + 0.17 * aim, shot ? 0.49 : 0.355, 0.58),
    palm(1, [-0.53, 0.17, 0.84], [0.15, 1, 0.1]),
    support,
    0.15,
  );
  if (throwTime < 0)
    return blend(wind, release, ((throwTime + 0.22) / 0.22) ** 1.55);
  if (throwTime < 0.2)
    return blend(release, follow, 1 - (1 - throwTime / 0.2) ** 2);
  return blend(follow, idle, ramp(throwTime, 0.2, 0.7));
}

const batRest = hand(
  V(0.25, 0.14, 0.303),
  grip([0.62, 0.77, -0.1], [-0.1, 0.1, 1]),
  V(-0.044, 0, 0.083),
  1,
);
const backswing = hand(
  V(0.385, 0.4, 0.035),
  grip([0.06, 0.61, -0.79], [0.92, 0.01, 0.2]),
  batRest.offset,
  1,
);
const impact = hand(
  V(0.325, 0.321, 0.417),
  grip([0.93, 0.24, 0.31], [0.04, 0.31, 1]),
  batRest.offset,
  1,
);
const finish = hand(
  V(-0.008, 0.344, 0.565),
  grip([-0.94, 0.28, 0.18], [0.14, 0.27, 1]),
  batRest.offset,
  1,
);
function swing(t) {
  if (t < -0.24) return blend(batRest, backswing, ramp(t, -0.91, -0.24));
  if (t < 0) return blend(backswing, impact, ((t + 0.24) / 0.24) ** 1.65);
  if (t < 0.26) return blend(impact, finish, 1 - (1 - t / 0.26) ** 2);
  return blend(finish, batRest, ramp(t, 0.26, 0.94));
}

// Two rigid segments. The pole picks the outside of the elbow bend. Solve in
// rider space so banking, uniform scale and the lab camera never alter reach.
function makeArm(scene, bone, side) {
  const left = side === 1,
    prefix = left ? "L" : "R";
  const upper = bone(left ? "LeftArm" : "RightArm"),
    elbow = bone(left ? "LeftElbow" : "RightElbow"),
    wrist = bone(left ? "Glove" : "Grip");
  const rest = elbow.position.clone().normalize(),
    a = elbow.position.length(),
    b = wrist.position.length();
  const fingers = Array.from({ length: 4 }, (_, i) => [
    bone(prefix + "Finger" + i),
    bone(prefix + "Tip" + i),
  ]);
  const thumb = bone(prefix + "Thumb");
  function solve(target, parentQ) {
    const shoulder = scene.worldToLocal(upper.getWorldPosition(V()));
    const axis = target.center
      .clone()
      .sub(target.offset.clone().applyQuaternion(target.rotation))
      .sub(shoulder);
    const distance = T.MathUtils.clamp(axis.length(), 0.075, a + b - 0.001);
    axis.normalize();
    const pole = V(side * 0.79, -0.98, -0.53);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const along = (a * a - b * b + distance * distance) / (2 * distance);
    const arm = axis
      .clone()
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    const lower = axis.multiplyScalar(distance).sub(arm).normalize();
    const upperQ = Q().setFromUnitVectors(rest, arm.normalize());
    const lowerQ = Q().setFromUnitVectors(forward, lower);
    upper.quaternion.copy(parentQ).invert().multiply(upperQ);
    elbow.quaternion.copy(upperQ).invert().multiply(lowerQ);
    wrist.quaternion.copy(lowerQ).invert().multiply(target.rotation);
    fingers.forEach(([digit, tip], i) => {
      digit.rotation.set(
        (i - 1.5) * (0.115 - 0.096 * target.flex),
        -side * (target.flex * 1.05 + 0.07),
        0,
      );
      tip.rotation.y = -side * target.flex * 1.64;
    });
    thumb.rotation.set(0.22, -side * (0.42 + 0.55 * target.flex), 0);
    return wrist.position
      .clone()
      .applyQuaternion(lowerQ)
      .add(shoulder)
      .addScaledVector(arm, a)
      .add(target.offset.clone().applyQuaternion(target.rotation));
  }
  return { solve, wrist };
}
const batAxis = V(-0.46, 0.888, 0).normalize();
const batAlign = Q().setFromUnitVectors(batAxis, V(0, 1, 0));
const batHandle = V(-0.024, -0.027, 0);
export function mountRider(scene, role, broom) {
  const steering = broom
    ? hand(
        broom.position,
        grip(
          forward.clone().applyQuaternion(broom.quaternion).toArray(),
          [0.46, -0.84, 0.49],
        ),
        racingGrip.offset,
        racingGrip.flex,
      )
    : racingGrip;
  const bone = (name) => scene.getObjectByName(name);
  const [spine, chest, neck, head, mantle, ball, bat, iron, orb] = [
    "Spine",
    "Chest",
    "Neck",
    "Head",
    "Mantle",
    "Quaffle",
    "Bat",
    "Bludger",
    "Snitch",
  ].map(bone);
  const left = makeArm(scene, bone, 1),
    right = makeArm(scene, bone, -1);
  const keeper = role === "Keeper",
    seeker = role === "Seeker",
    beater = role === "Beater";
  bat.visible = beater;
  ball.visible = iron.visible = orb.visible = false;
  const riderScale = scene.scale.x;
  const gaze = new T.Quaternion(),
    gazeAngles = new T.Euler();
  const contact = new T.Object3D();
  scene.add(contact);
  function pose(t, action = {}, look = 0) {
    const {
      reach = 0,
      withdraw = 0,
      shot = false,
      aim = 0,
      release = -5,
      receive = 5,
      strike = -5,
      fall=0,
    } = action;
    const drive =
      ramp(release, -0.98, -0.22) * (1 - ramp(release, -0.22, 0.12));
    const turn = ramp(strike, -0.92, -0.23) * (1 - ramp(strike, -0.23, 0.11));
    const through = ramp(strike, -0.15, 0.16) * (1 - ramp(strike, 0.19, 0.96));
    const wind = drive + turn;
    spine.rotation.set(
      0.006 * sin((t * Math.PI * 2) / 3) - 0.1 * wind + 0.065 * reach,
      0.16 * wind - 0.15 * through,
      0,
    );
    chest.rotation.set(
      -0.09 * wind,
      0.21 * wind - 0.26 * through,
      -0.095 * reach * look,
    );
    // Aim in rider space. Counter the torso's wind-up and breathing across
    // the neck and skull, keeping the same gaze when the timeline is scrubbed.
    const parent = spine.quaternion.clone().multiply(chest.quaternion);
    gaze.setFromEuler(gazeAngles.set(-0.08 * reach, 0.535 * look, 0, "YXZ"));
    gaze.premultiply(parent.clone().invert());
    neck.quaternion.identity().slerp(gaze, 0.35);
    head.quaternion.copy(neck.quaternion).invert().multiply(gaze);
    mantle.rotation.set(
      0.055 * sin(6.283 * t),
      0.052 * sin(t * 3.142),
      0.07 * sin(t * 2.094),
    );
    if (keeper || seeker) {
      const center = V(
        -0.227 + 0.07 * look,
        (keeper ? 0.37 : 0.425) - 0.123 * withdraw,
        0.568 - 0.181 * withdraw,
      );
      function catchTarget(side) {
        const normal = [-side, 0.13, -0.12];
        return hand(
          center,
          palm(side, normal, [0, 0.55, 1]),
          V(
            -side *
              ((keeper ? radius.quaffle : radius.snitch) / riderScale +
                (keeper ? 0.021 : Math.max(0.039, 0.05 / riderScale))),
            // The much smaller Snitch nestles between the index fingers.
            keeper ? 0 : 0.056,
            keeper ? 0.074 : 0.129,
          ),
          keeper ? 0.31 : 0.40,
        );
      }
      const l = left.solve(blend(idle, catchTarget(1), reach), parent);
      const r = right.solve(blend(steering, catchTarget(-1), reach), parent);
      contact.position.lerpVectors(l, r, 0.5);
      ball.position.copy(contact.position);
    } else {
      let target = beater
        ? swing(strike)
        : chaserHand(release, receive, aim, shot);
      if(fall) {
        const free=hand(V(-.48,.3,.29),steering.rotation,V(0,0,.07),.12);
        right.solve(blend(steering,free,fall),parent);
        target=blend(target,follow,fall);
      } else right.solve(steering, parent);
      if (!beater && riderScale !== 1) {
        // The offset blends with the bare hand during release and reception.
        const offset = target.offset.clone();
        const carrying = T.MathUtils.clamp(
          (-offset.x - 0.01) / (-support.x - 0.01),
          0,
          1,
        );
        offset.x += carrying * radius.quaffle * (1 - 1 / riderScale);
        target = { ...target, offset };
      }
      const point = left.solve(target, parent);
      if (beater) {
        bat.quaternion.copy(target.rotation).multiply(batAlign);
        bat.position
          .copy(point)
          .sub(batHandle.clone().applyQuaternion(bat.quaternion));
        // Strike with the broad end. Offset by the bat radius plus the iron radius.
        const axis = V(0, 1, 0).applyQuaternion(target.rotation);
        const normal = forward
          .clone()
          .addScaledVector(axis, -axis.z)
          .normalize();
        contact.position
          .copy(point)
          .addScaledVector(axis, 0.5)
          .addScaledVector(normal, 0.085 + radius.bludger / riderScale);
      } else {
        ball.position.copy(point);
        contact.position.copy(point);
      }
    }
  }
  pose(0);
  return {
    pose,
    glove: left.wrist,
    grip: right.wrist,
    ball,
    bat,
    iron,
    orb,
    contact,
  };
}

export function wingBeat(scene) {
  const left = scene.getObjectByName("PortWing"),
    right = scene.getObjectByName("StarboardWing");
  return (t, rate = 8) => {
    const phase = t * rate * 2 * Math.PI;
    for (const [wing, sign] of [
      [left, -1],
      [right, 1],
    ]) {
      wing.rotation.z = sign * (-0.36 + 0.68 * sin(phase));
      wing.rotation.x = 0.3 * cos(phase);
      wing.rotation.y = sign * 0.12 * sin(phase + 0.6);
    }
  };
}

// Lab timeline uses the same actions and hand contacts as the match.
export function riderPreview(scene, p) {
  const rig = mountRider(scene, p.position);
  const { ball, bat, orb, iron, contact } = rig;
  const snitch = new T.Group();
  scene.add(snitch);
  snitch.add(orb, scene.getObjectByName("Orb"));
  const beat = wingBeat(snitch);
  const seeker = p.position === "Seeker",
    keeper = p.position === "Keeper";
  const prop = seeker ? snitch : ball;
  // Sample once, so released props travel in rider space without inheriting
  // wrist rotation during follow-through, including when scrubbing backwards.
  function anchor(t, motion) {
    rig.pose(t, motion, p.look);
    return contact.position.clone();
  }
  const strikePoint = bat.visible && anchor(2.84, { strike: 0 });
  const launch = anchor(2.55, {
    release: 0,
    shot: p.throw === "Shot",
    aim: p.look,
  });
  const incoming =
    keeper || seeker ? anchor(2.8, { reach: 1 }) : anchor(4.47, { receive: 0 });
  return (t) => {
    const look = p.look;
    if (keeper || seeker) {
      const catchTime = t - 2.8;
      const lift =
        ramp(catchTime, -0.87, 0) * (1 - ramp(catchTime, 1.36, 2.42));
      const reach = Math.max(p.reach, lift);
      const withdraw =
        ramp(catchTime, 0, 0.35) * (1 - ramp(catchTime, 1.4, 2.4));
      rig.pose(t, { reach, withdraw }, look);
      prop.visible = p.reach === 1 || (catchTime > -0.48 && catchTime < 1.5);
      orb.visible = seeker;
      prop.position.copy(contact.position);
      if (prop.visible && catchTime < 0 && p.reach < 1)
        prop.position
          .copy(incoming)
          .addScaledVector(V(0.92, -0.64, -4.8), catchTime);
      if (seeker) beat(t, catchTime > 0 ? 1 : 6);
    } else if (bat.visible) {
      const strike = t - 2.84;
      rig.pose(t, { strike }, look);
      iron.visible = Math.abs(strike) < 0.55;
      if (iron.visible) {
        iron.position
          .copy(strikePoint)
          .addScaledVector(
            strike < 0 ? V(0.6, -0.32, -4.3) : V(-1.1, 0.75, 6),
            strike,
          );
        iron.rotation.x = t * 6;
      } else iron.position.set(0, 0, 0);
    } else {
      const release = t - 2.55,
        receive = t - 4.47;
      rig.pose(
        t,
        {
          release: release < 0.8 ? release : -5,
          receive: release < 0.8 ? 5 : receive,
          shot: p.throw === "Shot",
          aim: look,
        },
        look,
      );
      ball.visible = release < 0.32 || receive > -0.4;
      if (release >= 0 && release < 0.32) {
        ball.position
          .copy(launch)
          .addScaledVector(V(p.look * 2 - 1, 1.7, 6), release);
      } else if (receive > -0.4 && receive < 0) {
        ball.position.copy(incoming).addScaledVector(V(-0.2, -1, -5), receive);
      }
    }
  };
}

// The match rider's old broom shares two skinned meshes with the rider.
// Filter only the local copy, keeping the shared match geometry untouched.
export function splitBroom(actor) {
  const broom=new T.Group();
  for (const name of ["Rider", "Gauntlets"]) {
    const mesh = actor.getObjectByName(name);
    const g = mesh.geometry.clone();
    const { position, skinIndex } = g.attributes;
    const index = g.index.array,
      keep = [], mount=[];
    const center = new T.Vector3(),
      v = new T.Vector3();
    for (let i = 0; i < index.length; i += 3) {
      let onBroom;
      if (name === "Gauntlets") {
        onBroom = skinIndex.getX(index[i]) === 0;
      } else {
        center.set(0, 0, 0);
        for (let j = 0; j < 3; j++)
          center.add(v.fromBufferAttribute(position, index[i + j]));
        center.divideScalar(3);
        const { x, y, z } = center;
        const along = 0.865 * (z - 0.515) - 0.502 * (x + 0.381);
        onBroom = (
          z > 0.64 ||
          (along < -0.96 &&
            y < -0.125 &&
            y > -0.425 &&
            Math.abs(0.865 * (x + 0.381) + 0.502 * (z - 0.515)) < 0.184)
        );
      }
      (onBroom ? mount : keep).push(index[i], index[i + 1], index[i + 2]);
    }
    const wood=new T.BufferGeometry();
    for(const attr of ["position","normal","uv","color"])if(g.attributes[attr])wood.setAttribute(attr,g.attributes[attr]);
    wood.setIndex(mount);
    broom.add(new T.Mesh(wood,mesh.material));
    g.setIndex(keep);
    mesh.geometry = g;
  }
  return broom;
}
