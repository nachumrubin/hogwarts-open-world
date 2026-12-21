import * as T from "three";
import { Coat, validLook } from "./variants.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

const vec = (a) => new T.Vector3().fromArray(a);
const rotation = (degrees) =>
  new T.Quaternion().setFromEuler(
    new T.Euler(...degrees.map(T.MathUtils.degToRad), "XYZ"),
  );
const triple = (a) =>
  Array.isArray(a) &&
  a.length === 3 &&
  a.every((x) => Number.isFinite(x) && Math.abs(x) <= 1000);
const limit = 128;

export function descendants(bones, index) {
  const result = new Set([index]);
  bones.forEach((b, i) => {
    if (result.has(b.parent)) result.add(i);
  });
  return result;
}

// The study models have one mesh, identity bind axes and parent-first joints.
// Keep this source immutable. Projects store absolute rest pivots, sparse
// weight corrections and rotations, so edits can be replayed without baking.
export class Rig {
  constructor(id, model) {
    this.id = id;
    this.model = model;
    this.mesh = model.scene.getObjectByProperty("isSkinnedMesh", true);
    this.mesh.frustumCulled = false;
    this.original = this.mesh.geometry;
    this.material = this.mesh.material;
    this.heat = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.93,
    });
    model.scene.updateMatrixWorld(true);
    const bones = this.mesh.skeleton.bones;
    this.initial = {
      version: 1,
      id,
      vertices: this.original.attributes.position.count,
      bones: bones.map((b, i) => ({
        name: b.name,
        parent: bones.indexOf(b.parent),
        p: b.getWorldPosition(new T.Vector3()).toArray(),
        source: i,
        angles: {},
      })),
      copies: [],
      weights: {},
    };
    this.originalBox = new T.Box3().setFromObject(model.scene, true);
    this.size = Math.max(
      ...this.originalBox.getSize(new T.Vector3()).toArray(),
    );
  }
  validate(d) {
    const fail = () => {
      throw Error("Invalid project or different creature version.");
    };
    if (
      d?.id !== this.id ||
      d.version !== 1 ||
      d.vertices !== this.initial.vertices ||
      !Array.isArray(d.bones) ||
      d.bones.length < this.initial.bones.length ||
      d.bones.length > limit ||
      !Array.isArray(d.copies) ||
      (d.look != null && !validLook(d.look)) ||
      (d.variants !== undefined &&
        (!Array.isArray(d.variants) ||
          !d.variants.every(validLook) ||
          new Set(d.variants.map((v) => v.name)).size !== d.variants.length)) ||
      !d.weights ||
      typeof d.weights !== "object"
    )
      fail();
    const names = new Set();
    d.bones.forEach((b, i) => {
      const src = this.initial.bones[i];
      if (
        !triple(b.p) ||
        typeof b.name !== "string" ||
        !/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(b.name) ||
        names.has(b.name) ||
        !Number.isInteger(b.parent) ||
        b.parent > i - 1 ||
        b.parent < (i === 0 ? -1 : 0) ||
        !Number.isInteger(b.source) ||
        b.source < -1 ||
        b.source >= this.initial.bones.length ||
        (src &&
          (b.source !== i || src.name !== b.name || src.parent !== b.parent)) ||
        !b.angles ||
        typeof b.angles !== "object" ||
        Array.isArray(b.angles) ||
        !Object.values(b.angles).every(triple)
      )
        fail();
      names.add(b.name);
    });
    let count = d.vertices,
      end = this.initial.bones.length;
    for (const c of d.copies) {
      if (
        !Number.isInteger(c.start) ||
        c.start < end ||
        !triple(c.shift) ||
        !Array.isArray(c.ids) ||
        !c.ids.length ||
        c.ids.some(
          (i, j) =>
            !this.initial.bones[i] || d.bones[c.start + j]?.source !== i,
        ) ||
        !Array.isArray(c.faces) ||
        !c.faces.length ||
        c.faces.length % 3 ||
        c.faces.length > this.original.index.count ||
        c.faces.some((i) => !Number.isInteger(i) || i < 0 || i >= d.vertices)
      )
        fail();
      end = c.start + c.ids.length;
      count += new Set(c.faces).size;
      if (count > 800000) fail();
    }
    for (const [i, row] of Object.entries(d.weights)) {
      if (
        !/^\d+$/.test(i) ||
        +i >= count ||
        !Array.isArray(row) ||
        row.length !== 8 ||
        !row.slice(0, 4).every((j) => Number.isInteger(j) && d.bones[j]) ||
        !row.slice(4).every((w) => Number.isFinite(w) && w >= 0 && w <= 1) ||
        Math.abs(row.slice(4).reduce((a, b) => a + b, 0) - 1) > 0.00001
      )
        fail();
    }
  }
  newJoint(parent, name) {
    const { bones } = this.data;
    if (bones.length >= limit) throw Error("Joint limit reached.");
    name = name.trim() || "Joint" + bones.length;
    if (
      !/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(name) ||
      bones.some((b) => b.name === name) ||
      name === this.mesh.name
    )
      throw Error(
        "Use a unique name starting with a letter. Letters, numbers and _ only.",
      );
    const p = vec(bones[parent].p);
    p.y -= 0.09 * this.size;
    return (
      bones.push({ name, parent, p: p.toArray(), source: -1, angles: {} }) - 1
    );
  }
  copyLimb(index) {
    const { bones, copies } = this.data;
    const ids = [...descendants(this.initial.bones, index)];
    if (
      !index ||
      !this.initial.bones[index] ||
      ids.length + bones.length > limit
    )
      throw Error("Choose an original limb joint below the root.");
    const src = this.original,
      idx = src.index.array;
    const strength = new Float32Array(this.initial.vertices);
    for (let i = 0; i < strength.length; i++) {
      for (let j = 0; j < 4; j++)
        if (ids.includes(src.attributes.skinIndex.getComponent(i, j)))
          strength[i] += src.attributes.skinWeight.getComponent(i, j);
    }
    // Include the transition ring so the new limb can overlap the body.
    const faces = [];
    for (let i = 0; i < idx.length; i += 3) {
      if (
        (strength[idx[i]] + strength[idx[i + 1]] + strength[idx[i + 2]]) / 3 >
        0.32
      )
        faces.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    if (!faces.length) throw Error("No weighted surface on this branch.");
    if (
      new Set(faces).size + this.mesh.geometry.attributes.position.count >
      800000
    )
      throw Error("Mesh size limit reached.");
    const start = bones.length,
      shift = [
        (bones[index].p[0] < this.initial.bones[0].p[0] ? -1 : 1) *
          this.size *
          0.085,
        0,
        this.size * 0.025,
      ];
    copies.push({ ids, faces, start, shift });
    for (const i of ids) {
      const b = structuredClone(bones[i]);
      b.name = "Copy" + start + "_" + b.name;
      while (bones.some((o) => o.name === b.name)) b.name += "_";
      if (i !== index) b.parent = start + ids.indexOf(b.parent);
      b.p = vec(b.p).add(vec(shift)).toArray();
      bones.push(b);
    }
    return start;
  }
  geometry() {
    const g = this.original.clone();
    this.ranges = new Map();
    for (const c of this.data.copies) {
      const unique = [...new Set(c.faces)],
        first = g.attributes.position.count;
      const lut = new Map(unique.map((i, j) => [i, first + j]));
      this.ranges.set(c.start, [first, first + unique.length]);
      for (const [key, attribute] of Object.entries(g.attributes)) {
        const n = attribute.itemSize;
        const arr = new attribute.array.constructor(
          (first + unique.length) * n,
        );
        arr.set(attribute.array);
        unique.forEach((i, j) => {
          for (let k = 0; k < n; k++) {
            let v = this.original.attributes[key].getComponent(i, k);
            if (key === "position") v += c.shift[k];
            if (key === "skinIndex") {
              const local = c.ids.indexOf(v);
              v = local < 0 ? this.data.bones[c.start].parent : c.start + local;
            }
            arr[(first + j) * n + k] = v;
          }
        });
        g.setAttribute(
          key,
          new T.BufferAttribute(arr, n, attribute.normalized),
        );
      }
      g.setIndex([...g.index.array, ...c.faces.map((i) => lut.get(i))]);
    }
    const { skinIndex, skinWeight } = g.attributes;
    for (const [i, row] of Object.entries(this.data.weights)) {
      skinIndex.setXYZW(+i, ...row.slice(0, 4));
      skinWeight.setXYZW(+i, ...row.slice(4));
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
  rebuild(data) {
    this.data = data;
    const { mesh, model } = this;
    mesh.skeleton.bones[0].removeFromParent();
    mesh.skeleton.dispose();
    if (mesh.geometry !== this.original) mesh.geometry.dispose();
    mesh.geometry = this.geometry();
    mesh.boundingSphere = null;
    mesh.boundingBox = null;
    this.graph = null;
    this.bones = data.bones.map((b) =>
      Object.assign(new T.Bone(), { name: b.name }),
    );
    data.bones.forEach((b, i) =>
      (this.bones[b.parent] || model.scene).add(this.bones[i]),
    );
    this.rest();
    mesh.bind(new T.Skeleton(this.bones), new T.Matrix4());
    this.surface = new T.Mesh(mesh.geometry, this.material);
    this.compile();
  }
  rest() {
    this.bones.forEach((bone, i) => {
      const b = this.data.bones[i];
      bone.position.fromArray(b.p);
      if (b.parent >= 0) bone.position.sub(vec(this.data.bones[b.parent].p));
      bone.quaternion.identity();
      bone.scale.setScalar(1);
    });
    this.model.scene.updateMatrixWorld(true);
  }
  move(index, position, branch) {
    const { bones, copies } = this.data;
    const delta = position.clone().sub(vec(bones[index].p));
    const group = branch ? descendants(bones, index) : new Set([index]);
    for (const i of group) bones[i].p = vec(bones[i].p).add(delta).toArray();
    if (branch)
      for (const c of copies)
        if (group.has(c.start)) {
          c.shift = vec(c.shift).add(delta).toArray();
          const [a, b] = this.ranges.get(c.start),
            g = this.mesh.geometry;
          const p = g.attributes.position;
          for (let i = a; i < b; i++)
            p.setXYZ(
              i,
              p.getX(i) + delta.x,
              p.getY(i) + delta.y,
              p.getZ(i) + delta.z,
            );
          p.needsUpdate = true;
          g.computeBoundingSphere();
          g.computeBoundingBox();
          this.graph = null;
        }
    this.rest();
    this.mesh.skeleton.calculateInverses();
  }
  // Build the same corrected tracks for both the browser and downloaded GLB.
  compile() {
    this.clips = this.model.animations.map((clip) => {
      const tracks = [];
      this.data.bones.forEach((b) => {
        const source = this.initial.bones[b.source];
        const q = rotation(b.angles.all || [0, 0, 0]).multiply(
          rotation(b.angles[clip.name] || [0, 0, 0]),
        );
        let rotated = false;
        if (source)
          for (const track of clip.tracks) {
            if (!track.name.startsWith(source.name + ".")) continue;
            const copy = track.clone();
            copy.name = b.name + track.name.slice(source.name.length);
            const values = copy.values;
            if (copy.name.endsWith(".quaternion")) {
              rotated = true;
              for (let i = 0; i < values.length; i += 4)
                new T.Quaternion()
                  .fromArray(values, i)
                  .multiply(q)
                  .normalize()
                  .toArray(values, i);
            } else if (copy.name.endsWith(".position")) {
              // Only the root has translation keys in the study collection.
              for (let i = 0; i < values.length; i++)
                values[i] += b.p[i % 3] - source.p[i % 3];
            }
            tracks.push(copy);
          }
        const scale = this.proportions?.[b.name];
        if (scale && scale !== 1) {
          const track = tracks.find(t => t.name === b.name + ".scale");
          if(track) track.values = track.values.map(value => value * scale);
          else tracks.push(new T.VectorKeyframeTrack(b.name+".scale",[0,clip.duration],Array(6).fill(scale)));
        }
        if (!rotated && q.angleTo(new T.Quaternion()) > 1e-7)
          tracks.push(
            new T.QuaternionKeyframeTrack(
              b.name + ".quaternion",
              [0, clip.duration],
              [...q.toArray(), ...q.toArray()],
            ),
          );
      });
      return new T.AnimationClip(clip.name, clip.duration, tracks);
    });
    this.samples = this.clips.map((c) =>
      c.tracks.map((t) => {
        const [name, property] = t.name.split(".");
        return [
          this.bones.find((b) => b.name === name)[property],
          t.createInterpolant(),
        ];
      }),
    );
  }
  pose(clip, time) {
    this.rest();
    for (const [target, interpolant] of this.samples[clip])
      target.fromArray(interpolant.evaluate(time));
    this.model.scene.updateMatrixWorld(true);
  }
  weight(i, joint) {
    const { skinIndex, skinWeight } = this.mesh.geometry.attributes;
    let total = 0;
    for (let j = 0; j < 4; j++)
      if (skinIndex.getComponent(i, j) === joint)
        total += skinWeight.getComponent(i, j);
    return total;
  }
  tint(joint, vertices) {
    const g = this.mesh.geometry;
    if (joint === null) {
      this.mesh.material = this.material;
      return;
    }
    this.mesh.material = this.heat;
    if (!g.attributes.color)
      g.setAttribute(
        "color",
        new T.BufferAttribute(
          new Float32Array(g.attributes.position.count * 3),
          3,
        ),
      );
    const c = g.attributes.color,
      lo = new T.Color(0x304858),
      mid = new T.Color(0x24bead),
      hi = new T.Color(0xffad32),
      tmp = new T.Color();
    const update = (i) => {
      const w = this.weight(i, joint);
      tmp
        .copy(lo)
        .lerp(mid, Math.min(1, w * 2))
        .lerp(hi, Math.max(0, 2 * w - 1));
      c.setXYZ(i, tmp.r, tmp.g, tmp.b);
    };
    if (vertices) vertices.forEach(update);
    else for (let i = 0; i < c.count; i++) update(i);
    c.needsUpdate = true;
  }
  connect() {
    // Cross UV seams, but never jump through the air to a nearby leg.
    const g = this.mesh.geometry,
      p = g.attributes.position,
      idx = g.index.array;
    const weld = new Map(),
      adj = Array.from({ length: p.count }, () => []);
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].join(",");
      if (weld.has(key)) {
        const j = weld.get(key);
        adj[i].push(j);
        adj[j].push(i);
      } else weld.set(key, i);
    }
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i],
        b = idx[i + 1],
        c = idx[i + 2];
      adj[a].push(b, c);
      adj[b].push(a, c);
      adj[c].push(a, b);
    }
    this.graph = adj;
  }
  paint(hit, index, radius, amount) {
    if (!this.graph) this.connect();
    const { position, skinWeight, skinIndex } = this.mesh.geometry.attributes;
    const { a, b, c } = hit.face,
      stack = [a, b, c],
      seen = new Set(),
      v = new T.Vector3();
    let count = 0;
    while (stack.length) {
      const i = stack.pop();
      if (seen.has(i)) continue;
      seen.add(i);
      const d =
        v.fromBufferAttribute(position, i).distanceTo(hit.point) / radius;
      if (d >= 1) continue;
      for (const j of this.graph[i]) if (!seen.has(j)) stack.push(j);
      const w = this.weight(i, index);
      const target = T.MathUtils.clamp(w + amount * (1 - d * d) ** 2, 0, 1);
      if (w === target) continue;
      const others = new Map();
      for (let j = 0; j < 4; j++) {
        const k = skinIndex.getComponent(i, j),
          a = skinWeight.getComponent(i, j);
        if (k !== index && a > 0) others.set(k, (others.get(k) || 0) + a);
      }
      if (!others.size)
        others.set(index === 0 ? 1 : this.data.bones[index].parent, 1);
      const rest = [...others].sort((a, b) => b[1] - a[1]).slice(0, 3);
      const sum = rest.reduce((s, r) => s + r[1], 0);
      const ids = [index, 0, 0, 0],
        weights = [target, 0, 0, 0];
      rest.forEach(([k, val], j) => {
        ids[j + 1] = k;
        weights[j + 1] = (val * (1 - target)) / sum;
      });
      skinIndex.setXYZW(i, ...ids);
      skinWeight.setXYZW(i, ...weights);
      this.data.weights[i] = ids.concat(weights);
      count++;
    }
    if (count) this.tint(index, seen);
    skinIndex.needsUpdate = skinWeight.needsUpdate = true;
    return count;
  }
  async export() {
    this.rest();
    const g = this.mesh.geometry;
    const color = g.attributes.color,
      material = this.mesh.material;
    g.deleteAttribute("color");
    this.mesh.material = this.material;
    try {
      return await new GLTFExporter().parseAsync(this.model.scene, {
        binary: true,
        animations: this.clips,
      });
    } finally {
      if (color) g.setAttribute("color", color);
      this.mesh.material = material;
    }
  }
  applyLook() {
    const v = this.data.look;
    if (!v) {
      if (this.coat) this.material.map = this.coat.source;
      this.lookKey = null;
      return;
    }
    const key = JSON.stringify([v.seed, v.body, v.accent, v.pattern, v.amount]);
    if (this.lookKey === key) return;
    this.coat ??= new Coat(this);
    this.coat.apply(v);
    this.lookKey = key;
  }
  dispose() {
    this.coat?.dispose();
    this.original.dispose();
    this.heat.dispose();
    this.mesh.material = this.material;
  }
}
