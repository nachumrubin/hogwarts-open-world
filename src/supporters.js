import * as T from "three";
import { camera, clock, paint, glowTexture } from "./kit";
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

// Hold the staff at the rig's grip socket. Cloth and pole rotate about
// the same elbow as the hand, even on the reduced detail mesh.
function flag(actor) {
  const hand = actor
    .getObjectByName("WandSocket")
    .getWorldPosition(new T.Vector3());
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
    elbow = actor.getObjectByName("Elbow" + side);
  const wrist = actor.getObjectByName("Wrist" + side);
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
    const wand = actor.getObjectByName("WandSocket").children[0];
    const axis = new T.Vector3(-1, 0.079, 0)
      .normalize()
      .applyQuaternion(wand.quaternion)
      .applyQuaternion(wrist.quaternion);
    const up = new T.Vector3(-0.12, 1, 0)
      .normalize()
      .applyQuaternion(elbow.getWorldQuaternion(new T.Quaternion()).invert());
    wrist.quaternion.premultiply(
      new T.Quaternion().setFromUnitVectors(axis, up),
    );
  } else wrist.quaternion.identity();
}

// Construct the cloth in the student's bind units. Each pair of rows is a
// fabric strip, with duplicated edges at colour changes for crisp knit bands.
function fanWear(actor, house, variant, wool) {
  const neck = actor.getObjectByName("Neck").getWorldPosition(new T.Vector3());
  const unit = (actor.getObjectByName("Skull").position.y * actor.scale.y) / 36;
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

  // Open robe with overlapping shoulder folds, piped edges and a flared hem.
  fabric(
    14,
    32,
    (u, t) => {
      // Concentrate the rows over the shoulders and narrow the piping.
      t *= t;
      u = u === 0 || u === 1 ? u : 0.009 + ((u * 32 - 1) * 0.982) / 30;
      const a = mix(0.46, 0.71, t) + u * (tau - 2 * mix(0.46, 0.71, t));
      const flare = 1 - Math.exp(-t * 23);
      const sleeve = Math.exp(-((t - 0.33) ** 2) / 0.05) * sin(a) ** 6;
      const fold =
        1 + 0.044 * sin(13 * a + 0.8 * t) + 0.024 * cos(21 * a - 2 * t);
      return [
        (73 + flare * 89 + 30 * t - 59 * sleeve) * sin(a) * fold,
        6 - 631 * t + 7 * sin(7 * a) * t,
        (76 + flare * 60 + 28 * t) * cos(a) * fold - 28 * t,
      ];
    },
    (i, j) => (i === 0 || i >= 31 ? trim : wool),
  );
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

// Bake the actual uniform and rig pose once per look. Spectators share the
// resulting meshes instead of advancing hundreds of identical skeletons.
function poseStudent(create, n, house, variant) {
  const { actor, pose } = create(n, { house: house.name });
  const carrying = variant === 0;
  pose(0, false, false, 8, 1, carrying ? "Hold wand" : "Idle");
  if ([0, 1, 3, 5].includes(variant))
    raise(actor, "R", variant === 3 ? 0.7 : 0.28, carrying);
  if ([3, 4, 7].includes(variant))
    raise(actor, "L", variant === 4 ? 0.1 : 0.56, false);
  actor.updateMatrixWorld(true);
  const parts = [];
  const wool = new T.Color(house.color).multiplyScalar(
    n % 3 === 1 ? 0.21 : 0.43,
  );
  const v = new T.Vector3();
  actor.traverse((o) => {
    if (!o.isMesh || o.parent.name === "WandSocket") return;
    const source = o.geometry,
      g = new T.BufferGeometry();
    const p = source.attributes.position.clone();
    for (let i = 0; i < p.count; i++) {
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    const motion = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
    if (o.isSkinnedMesh) {
      const { skinIndex, skinWeight } = source.attributes;
      const influence = o.skeleton.bones.map((b) => {
        for (; b; b = b.parent) {
          if (b.name === "ElbowR" && [0, 1, 3, 5].includes(variant)) return -1;
          if (b.name === "ElbowL" && [3, 4, 7].includes(variant)) return 1;
        }
        return 0;
      });
      for (let j = 0; j < p.count; j++) {
        let weight = 0;
        for (let k = 0; k < 4; k++)
          weight +=
            influence[skinIndex.getComponent(j, k)] *
            skinWeight.getComponent(j, k);
        motion.setXYZ(j, weight, carrying ? 1 : 0, 0);
      }
    }
    g.setAttribute("salute", motion);
    g.setAttribute("position", p);
    g.setAttribute("uv", source.attributes.uv);
    g.setIndex(source.index);
    g.computeVertexNormals();
    // Use the existing sleeve weights so the robe follows raised arms.
    if (o.name === actor.userData.student.outfit) {
      const { skinWeight, skinIndex } = source.attributes;
      const sleeves = o.skeleton.bones.map((b) =>
        /^(Arm|Elbow|Wrist)/.test(b.name),
      );
      const color = new T.BufferAttribute(new Float32Array(3 * p.count), 3);
      const dye = new T.Color();
      for (let j = 0; j < p.count; j++) {
        let weight = 0;
        for (let k = 0; k < 4; k++)
          if (sleeves[skinIndex.getComponent(j, k)])
            weight += skinWeight.getComponent(j, k);
        dye.setScalar(1).lerp(wool, Math.min(1, weight * 2));
        color.setXYZ(j, dye.r, dye.g, dye.b);
      }
      g.setAttribute("color", color);
    }
    parts.push([g, o.material.map]);
  });
  parts.push([fanWear(actor, house, n, wool), null]);
  const robe = parts.at(-1)[0];
  robe.setAttribute(
    "salute",
    new T.BufferAttribute(
      new Float32Array(robe.attributes.position.count * 3),
      3,
    ),
  );
  return { parts, staff: carrying ? flag(actor) : null };
}

// At distance cluster vertices in 6 cm cells, sampling the same GLB textures.
// Keep separate cells for adjacent garments so shoes, faces and hair stay distinct.
function simplify(parts, pixels) {
  const pos = [],
    colors = [],
    motion = [],
    indices = [];
  const c = new T.Color();
  for (const [g, map] of parts) {
    if (map && !pixels.has(map)) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(map.image, 0, 0, 256, 256);
      pixels.set(map, ctx.getImageData(0, 0, 256, 256).data);
    }
    const { position: p, uv, color } = g.attributes;
    const cells = new Map(),
      ids = [];
    const data = pixels.get(map);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const key =
        Math.round(x * 16) +
        128 * Math.round(y * 16) +
        16384 * Math.round(z * 16);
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
      if (map) {
        const offset =
          4 *
          ((Math.floor(256 * uv.getX(i)) & 255) +
            256 * (Math.floor(256 * uv.getY(i)) & 255));
        c.setRGB(
          data[offset] / 255,
          data[offset + 1] / 255,
          data[offset + 2] / 255,
          T.SRGBColorSpace,
        );
        if (color)
          c.setRGB(
            c.r * color.getX(i),
            c.g * color.getY(i),
            c.b * color.getZ(i),
          );
      } else c.fromBufferAttribute(color, i);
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

export function fillStands(pitch, create, houses) {
  const root = new T.Group();
  root.name = "Student supporters";
  pitch.add(root);
  const cheer = { value: 0 },
    pixels = new Map(),
    fabrics = new Map();
  function material(map, colors) {
    if (fabrics.has(map)) return fabrics.get(map);
    const m = new T.MeshLambertMaterial({
      map,
      vertexColors: colors,
      side: T.DoubleSide,
    });
    m.onBeforeCompile = (shader) => {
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
    fabrics.set(map, m);
    return m;
  }
  const looks = [0, 1, 2, 5, 8, 9, 12, 10, 3, 4, 7, 8, 11, 13, 14, 15];
  const batches = seats().map((places, i) => {
    const house = houses[+(i >= 8)];
    const { parts, staff } = poseStudent(create, looks[i], house, i % 8);
    function batch(g, map) {
      const mesh = new T.InstancedMesh(
        g,
        material(map, !!g.attributes.color),
        places.length,
      );
      mesh.name = house.name + " supporters";
      mesh.frustumCulled = false;
      root.add(mesh);
      return mesh;
    }
    const close = parts.map(([g, map]) => batch(g, map));
    const far = batch(simplify(parts, pixels), null);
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
