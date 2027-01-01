import * as T from "three";
import { camera, clock, paint, glowTexture } from "./kit";
import { dyeing, tints } from "./people";
import { loadMoves } from "./moves";
import { pictured } from "./light";
import { rand, seeded, sin, cos, tau, mix } from "./land";

import locations from "./standSeats.json";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Surveyed foot positions in pitch space. Each bank follows two staggered
// rows on each of the stadium GLB's lower steps and covered gallery.
function seats() {
  const places = Array.from({ length: 16 }, () => []);
  const dummy = new T.Object3D();
  seeded(556, () => {
    let last = 0;
    locations.forEach(([x, y, z], i) => {
      dummy.position.set(x, y + 0.01, z);
      dummy.rotation.y = Math.atan2(-x, -z) + 0.29 * (rand() - 0.5);
      dummy.scale.setScalar(1.045 + 0.105 * rand());
      dummy.updateMatrix();
      // Place flags along the front of each 49-person bank, clear of the row behind.
      const seat = i % 49;
      const bearing = seat < 33 && seat % 7 === (y > 8 ? 4 : 1);
      const variant = bearing ? 0 : 1 + ((last + Math.floor(rand() * 6)) % 7);
      last = variant;
      places[(x > 0 ? 8 : 0) + variant].push(dummy.matrix.clone());
    });
  });
  return places;
}

function banner(house) {
  const trim = "#" + house.trim.toString(16).padStart(6, "0");
  const main = "#" + house.color.toString(16).padStart(6, "0");
  return paint(384, 256, (g) => {
    g.fillStyle = main;
    g.fillRect(0, 0, 384, 256);
    g.fillStyle = trim;
    for (const y of [0, 232]) {
      for (let j = 0; j < 32; j++) g.fillRect(12 * j, y + 12 * (j % 2), 12, 12);
    }
    g.fillRect(0, 0, 8, 256);
    g.fillRect(373, 0, 5, 256);
    g.beginPath();
    g.moveTo(118, 53);
    g.lineTo(266, 53);
    g.bezierCurveTo(266, 143, 263, 169, 192, 207);
    g.bezierCurveTo(121, 169, 118, 143, 118, 53);
    g.fill();
    g.fillStyle = main;
    g.font = "bold 120px serif";
    g.textAlign = "center";
    g.fillText(house.name[0], 192, 159);
  });
}

// Hold the staff in the right fist. Cloth and pole rotate about
// the same elbow as the hand, even on the reduced detail mesh.
function flag(actor) {
  const fingers = actor.getObjectByName("FingersR");
  const hand = fingers.localToWorld(
    actor.getObjectByName("TipsR").position.clone().multiplyScalar(0.9),
  );
  const pole = new T.CylinderGeometry(0.013, 0.016, 1.13, 7).translate(
    0,
    0.42,
    0,
  );
  pole.attributes.uv.array.fill(0.003);
  const cloth = new T.PlaneGeometry(0.78, 0.52, 14, 5).translate(
    0.39,
    0.704,
    0,
  );
  const g = mergeGeometries([pole, cloth]);
  const p = g.attributes.position;
  const motion = new T.BufferAttribute(new Float32Array(3 * p.count), 3);
  for (let i = 0; i < p.count; i++)
    motion.setXYZ(
      i,
      -1,
      1,
      i < pole.attributes.position.count ? 0 : p.getX(i) / 0.78,
    );
  g.setAttribute("salute", motion);
  g.rotateZ(0.12).translate(hand.x, hand.y, hand.z);
  return g;
}

function raise(actor, side, angle, gripping) {
  const arm = actor.getObjectByName("Arm" + side),
    elbow = actor.getObjectByName("Forearm" + side);
  const wrist = actor.getObjectByName("Hand" + side);
  const s = side === "R" ? -1 : 1;
  function aim(joint, child, x, y, z) {
    const q = joint.parent.getWorldQuaternion(new T.Quaternion()).invert();
    const target = new T.Vector3(x, y, z).normalize().applyQuaternion(q);
    joint.quaternion.setFromUnitVectors(
      child.position.clone().normalize(),
      target,
    );
  }
  aim(arm, elbow, s * 0.48, angle, 0.68);
  aim(elbow, wrist, -s * 0.12, 1, 0.22);
  if (gripping) {
    // The way a wand lies in the closed fist.
    const axis = new T.Vector3(0.15, -0.35, 0.92)
      .normalize()
      .applyQuaternion(actor.getObjectByName("FingersR").quaternion)
      .applyQuaternion(wrist.quaternion);
    const up = new T.Vector3(-0.12, 1, 0)
      .normalize()
      .applyQuaternion(elbow.getWorldQuaternion(new T.Quaternion()).invert());
    wrist.quaternion.premultiply(
      new T.Quaternion().setFromUnitVectors(axis, up),
    );
  } else wrist.quaternion.identity();
}

// A knitted scarf, in units of the wearer's neck and head. Each pair of rows is a
// fabric strip, with duplicated edges at colour changes for crisp knit bands.
function scarf(actor, house, variant) {
  const neck = actor.getObjectByName("Neck").getWorldPosition(new T.Vector3());
  const unit = (0.036 * actor.scale.y) / 36;
  const main = new T.Color(house.color),
    trim = new T.Color(house.trim);
  const pos = [],
    colors = [],
    index = [];
  function fabric(rows, cols, point, colour) {
    for (let row = 0; row < rows; row++) {
      const start = pos.length / 3;
      for (let i = 0; i <= cols; i++) {
        for (let j = row; j <= row + 1; j++) {
          const [x, y, z] = point(i / cols, j / rows);
          pos.push(neck.x + x * unit, neck.y + y * unit, neck.z + z * unit);
          colors.push(...colour(i, row).toArray());
        }
        const a = start + 2 * i;
        if (i < cols) index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
  }

  // Rolled collar and two loose, uneven scarf ends.
  fabric(
    12,
    28,
    (u, t) => {
      const a = u * tau,
        r = 63 + 15 * sin(t * Math.PI);
      return [
        r * sin(a),
        38 - 77 * t + 8 * sin(a + 0.3) - 12 * cos(a),
        (r + 7) * cos(a) + 10,
      ];
    },
    (_, j) => (j === 3 || j === 9 ? trim : main),
  );
  for (const s of [-1, 1]) {
    const length = s === 1 ? 310 + variant * 7 : 245 + variant * 6;
    fabric(
      24,
      8,
      (u, t) => {
        const w = 2 * u - 1;
        return [
          s * (28 + 29 * t + 7 * sin(t * 5)) + w * 29,
          -16 - t * length + 3 * w,
          96 +
            54 * (1 - Math.exp(-t * 8)) +
            17 * t +
            4 * cos(7 * w) +
            7 * sin(7 * t) +
            s * 3,
        ];
      },
      (_, j) => (j % 6 === 2 || j % 6 === 3 ? trim : main),
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Bake the uniform and pose once per look. Spectators share the
// resulting meshes instead of advancing hundreds of identical skeletons.
function poseStudent(create, n, house, variant, pixels) {
  const { actor, pose, look, build } = create(n, { house: house.name });
  const carrying = variant === 0;
  const right = [0, 1, 3, 5].includes(variant),
    left = [3, 4, 7].includes(variant);
  pose(0, false, false, 8, 1, carrying ? "Wave wand" : variant === 2 ? "Shout" : variant === 6 ? "Fold" : "Idle");
  // Halfway through a shout, with a hand to the mouth.
  if (variant === 2) for (let i = 0; i < 4; i++) pose(0.25, false, false, 8, 1, "Shout");
  if (right) raise(actor, "R", variant === 3 ? 0.7 : 0.28, carrying);
  if (left) raise(actor, "L", variant === 4 ? 0.1 : 0.56, false);
  actor.updateMatrixWorld(true);
  const wool = new T.Color(house.color).multiplyScalar(
    n % 3 === 1 ? 0.21 : 0.43,
  );
  const wear = scarf(actor, house, n);
  wear.setAttribute(
    "salute",
    new T.BufferAttribute(
      new Float32Array(wear.attributes.position.count * 3),
      3,
    ),
  );
  // One level of detail, with only the points it uses.
  function bake(level) {
    const body = actor.getObjectByName("Body" + level),
      source = body.geometry,
      from = [],
      at = new Map();
    const index = Array.from(source.index.array, (i) => {
      if (!at.has(i)) at.set(i, from.push(i) - 1);
      return at.get(i);
    });
    const influence = body.skeleton.bones.map((b) => {
      for (; b; b = b.parent) {
        if (b.name === "ForearmR" && right) return -1;
        if (b.name === "ForearmL" && left) return 1;
      }
      return 0;
    });
    const g = new T.BufferGeometry(),
      v = new T.Vector3(),
      { skinIndex, skinWeight, position, uv, _dye } = source.attributes;
    const salute = [],
      posed = [],
      rest = [],
      map = [],
      dye = [];
    for (const i of from) {
      body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld);
      posed.push(v.x, v.y, v.z);
      rest.push(position.getX(i), position.getY(i), position.getZ(i));
      map.push(uv.getX(i), uv.getY(i));
      dye.push(_dye.getX(i), _dye.getY(i), _dye.getZ(i), _dye.getW(i));
      let weight = 0;
      for (let k = 0; k < 4; k++)
        weight +=
          influence[skinIndex.getComponent(i, k)] *
          skinWeight.getComponent(i, k);
      salute.push(weight, carrying ? 1 : 0, 0);
    }
    g.setIndex(index);
    g.setAttribute("position", new T.Float32BufferAttribute(posed, 3));
    g.setAttribute("salute", new T.Float32BufferAttribute(salute, 3));
    g.setAttribute("rest", new T.Float32BufferAttribute(rest, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(map, 2));
    g.setAttribute("_dye", new T.Float32BufferAttribute(dye, 4));
    // The skin is cut along its texture seams, so smooth across them.
    const sums = new Map(),
      key = (i) => rest.slice(3 * i, 3 * i + 3).map((x) => Math.round(x * 2e4)).join();
    g.computeVertexNormals();
    const normal = g.attributes.normal;
    from.forEach((_, i) => {
      const k = key(i);
      if (!sums.has(k)) sums.set(k, new T.Vector3());
      sums.get(k).add(v.fromBufferAttribute(normal, i));
    });
    from.forEach((_, i) => {
      const sum = v.copy(sums.get(key(i)));
      if (sum.length() > 0.5) normal.setXYZ(i, ...sum.normalize().toArray());
    });
    return g;
  }
  const texture = actor.getObjectByName("Body0").material.map;
  const distant = bake(2);
  shade(distant, texture, pixels, look, build, wool);
  return {
    body: bake(1),
    texture,
    dyes: dyeing(look, build, "rest", wool),
    wear,
    distant: [distant, wear],
    staff: carrying ? flag(actor) : null,
  };
}

// What the dyes in people.js come to at each point, for the far crowd.
const SIZE = 512;
function shade(g, texture, pixels, look, build, wool) {
  const size = SIZE;
  if (!pixels.has(texture)) {
    pixels.set(texture, pixelsOf(texture.image));
  }
  const data = pixels.get(texture),
    { uv, _dye, rest } = g.attributes,
    colors = [],
    kinds = [],
    c = new T.Color();
  const { hair, skin, main } = tints(look);
  for (let i = 0; i < uv.count; i++) {
    const at =
      4 *
      ((Math.floor(size * uv.getX(i)) & (size - 1)) +
        size * (Math.floor(size * uv.getY(i)) & (size - 1)));
    c.setRGB(
      data[at] / 255,
      data[at + 1] / 255,
      data[at + 2] / 255,
      T.SRGBColorSpace,
    );
    const light = (c.r + c.g + c.b) / 3,
      y = rest.getY(i);
    const flesh = c.r - c.b > 0.12 && c.r > 0.14;
    let kind = light > 0.3 ? 5 : light > 0.05 ? 6 : 7;
    if (_dye.getX(i) > 0.5 && light < 0.06 && y > build.tie[0]) c.copy(main);
    else if (_dye.getW(i) > 0.5) c.copy(main).multiplyScalar(0.4);
    else if (_dye.getY(i) > 0.5 && !flesh) {
      c.multiply(hair);
      kind = 1;
    } else if (_dye.getZ(i) > 0.5 && flesh) {
      c.multiply(skin);
      kind = 2;
    } else if (light < 0.028 && y > 0.18) {
      c.copy(wool).multiplyScalar(0.45 + light * 22);
      kind = 3;
    }
    kinds.push(kind);
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.userData.kinds = kinds;
}

// At distance cluster vertices in 6 cm cells. Robe, skin and hair
// keep cells of their own, so that their edges stay distinct.
function simplify(parts) {
  const pos = [],
    colors = [],
    motion = [],
    indices = [];
  const c = new T.Color();
  for (const g of parts) {
    const { position: p, color } = g.attributes;
    const cells = new Map(),
      ids = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const key =
        Math.round(x * 16) +
        128 * Math.round(y * 16) +
        16384 * Math.round(z * 16) +
        2097152 * (g.userData.kinds?.[i] ?? 0);
      let cell = cells.get(key);
      if (!cell) {
        cell = {
          motion: [g.attributes.salute.getX(i), g.attributes.salute.getY(i), 0],
          id: pos.length / 3 + cells.size,
          n: 0,
          x: 0,
          y: 0,
          z: 0,
          r: 0,
          g: 0,
          b: 0,
        };
        cells.set(key, cell);
      }
      c.fromBufferAttribute(color, i);
      cell.n++;
      cell.x += x;
      cell.y += y;
      cell.z += z;
      cell.r += c.r;
      cell.g += c.g;
      cell.b += c.b;
      ids.push(cell.id);
    }
    for (const { n, x, y, z, r, g, b, motion: weights } of cells.values()) {
      motion.push(...weights);
      pos.push(x / n, y / n, z / n);
      colors.push(r / n, g / n, b / n);
    }
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const a = ids[idx[i]],
        b = ids[idx[i + 1]],
        c = ids[idx[i + 2]];
      if (a !== b && b !== c && a !== c) indices.push(a, b, c);
    }
  }
  const result = new T.BufferGeometry();
  result.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  result.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  result.setAttribute("salute", new T.Float32BufferAttribute(motion, 3));
  result.setIndex(indices);
  result.computeVertexNormals();
  return result;
}

// The far shapes are coloured from the people's own pictures, which a phone may have let go of
// by now. They are fetched back beforehand.
const kept = new Map(), CAST = [0, 1, 2, 5, 8, 9, 12, 10, 3, 4, 7, 8, 11, 13, 14, 15];
export async function unpack(create) {
  await loadMoves();
  const maps = new Set();
  for (const n of CAST) create(n, {}).actor.traverse((o) => { if (o.isSkinnedMesh) maps.add(o.material.map); });
  for (const map of maps) if (!kept.has(map)) kept.set(map, pixelsOf(await pictured(map)));
}
function pixelsOf(image) {
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
  canvas.width = canvas.height = SIZE; ctx.drawImage(image, 0, 0, SIZE, SIZE);
  return ctx.getImageData(0, 0, SIZE, SIZE).data;
}
export function fillStands(pitch, create, houses) {
  const root = new T.Group();
  root.name = "Student supporters";
  pitch.add(root);
  const cheer = { value: 0 },
    pixels = kept,
    fabrics = new Map();
  function material(map, dyes) {
    const key = dyes ?? map;
    if (fabrics.has(key)) return fabrics.get(key);
    const m = new T.MeshLambertMaterial({
      map,
      vertexColors: !map,
      side: T.DoubleSide,
    });
    m.customProgramCacheKey = () => (dyes ? "dyed supporter" : "supporter");
    m.onBeforeCompile = (shader) => {
      dyes?.(shader);
      Object.assign(shader.uniforms, { matchTime: clock, cheer });
      shader.vertexShader =
        "attribute vec3 salute; uniform float matchTime, cheer;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        float phase=instanceMatrix[3].x*1.3+instanceMatrix[3].z;
        float swing=matchTime*(3.1+.63*sin(phase))+phase+sign(salute.x)*.52;
        float wave=sin(swing)*(.68+.27*sin(.54*matchTime+phase)+.32*cheer);
        float fold=salute.z;
        transformed.z+=fold*.102*sin(13.*fold-7.*matchTime+phase);
        transformed.y-=fold*(.082+.043*sin(9.*fold-5.*matchTime+phase));
        float angle=wave*abs(salute.x)*mix(.48,.26,salute.y);
        vec2 pivot=vec2(sign(salute.x)*.27,1.37);
        transformed.xy=pivot+mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(transformed.xy-pivot);
        float jump=max(0.,sin(matchTime*6.+phase));
        transformed.y+=jump*cheer*.15+sin(phase+matchTime*2.)*.009*position.y;
        transformed.x+=sin(matchTime*2.+phase)*(.021+cheer*.04)*transformed.y;
`,
        );
    };
    fabrics.set(key, m);
    return m;
  }
  const looks = CAST;
  const batches = seats().map((places, i) => {
    const house = houses[+(i >= 8)];
    const { body, texture, dyes, wear, distant, staff } = poseStudent(
      create,
      looks[i],
      house,
      i % 8,
      pixels,
    );
    function batch(g, map, dyes) {
      const mesh = new T.InstancedMesh(
        g,
        material(map, dyes),
        places.length,
      );
      mesh.name = house.name + " supporters";
      mesh.frustumCulled = false;
      root.add(mesh);
      return mesh;
    }
    const close = [batch(body, texture, dyes), batch(wear, null)];
    const far = batch(simplify(distant), null);
    const flags = staff ? batch(staff, banner(house)) : null;
    if (flags) flags.name = house.name + " flags";
    return { places, close, far, flags };
  });
  const eye = new T.Vector3(),
    view = new T.Frustum(),
    clip = new T.Matrix4(),
    sphere = new T.Sphere(new T.Vector3(), 1.3);
  root.userData.seats = batches.reduce((sum, b) => sum + b.places.length, 0);
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry(1.6, 1.06).rotateX(-Math.PI / 2).translate(0, 0.03, 0),
    new T.MeshBasicMaterial({
      map: glowTexture(),
      color: 0x160e09,
      opacity: 0.87,
      transparent: true,
      depthWrite: false,
    }),
    locations.length,
  );
  let seat = 0;
  for (const { places } of batches)
    for (const matrix of places) shadows.setMatrixAt(seat++, matrix);
  root.add(shadows);
  function update() {
    pitch.worldToLocal(eye.copy(camera.position));
    camera.updateMatrixWorld();
    clip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(pitch.matrixWorld);
    view.setFromProjectionMatrix(clip);
    for (const { places, close, far, flags } of batches) {
      if (flags) flags.count = 0;
      let n = 0;
      far.count = 0;
      for (const matrix of places) {
        const e = matrix.elements;
        sphere.center.set(e[12], e[13] + 1, e[14]);
        if (!view.intersectsSphere(sphere)) continue;
        if (flags) flags.setMatrixAt(flags.count++, matrix);
        if (
          (e[12] - eye.x) ** 2 +
            (e[13] + 1 - eye.y) ** 2 +
            (e[14] - eye.z) ** 2 <
          12 ** 2
        ) {
          for (const mesh of close) mesh.setMatrixAt(n, matrix);
          n++;
        } else far.setMatrixAt(far.count++, matrix);
      }
      for (const mesh of close) {
        mesh.count = n;
        mesh.visible = n > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (flags) flags.instanceMatrix.needsUpdate = true;
      far.visible = far.count > 0;
      far.instanceMatrix.needsUpdate = far.visible;
    }
  }
  update();
  return { cheer, update };
}
