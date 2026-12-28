// What a spell does to the thing it hits. Trees catch fire, burn, and are black for a while;
// boulders ride on the end of the wand; animals are stunned, floated or changed; and almost
// anything can be turned into something else until the charm wears off.
import * as T from "three";
import { scene, clock, day } from "../kit";
import { fetchModel } from "../castle/Served";
import { floorAt } from "./PlayerController";
import { roomAt } from "../castle/Frame";
import { nearTree } from "../world/WorldPopulator";
import { waterLevelAt } from "../world/layout";
import { height } from "../land";
import { alarm } from "../alarms";
import { singe, singeHue, singeTop, singeOn } from "./glim";
import { sky as weather } from "../season";
import { strike } from "../bewitched";

const { sin, cos, PI, min, max, random, hypot, exp, floor } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pick = (a) => a[floor(random() * a.length)];
const MARKS = singe.value.length, FLAMES = 190, PUFFS = 70;

function billboards(n, fragment, blending) {
  const quad = new T.PlaneGeometry(2, 2), g = new T.InstancedBufferGeometry(); g.index = quad.index; g.attributes = { ...quad.attributes };
  const at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage), own = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
  g.setAttribute("at", at); g.setAttribute("own", own);
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { clock, day },
    // They stand upright and turn to face you.
    vertexShader: "attribute vec4 at,own;varying vec2 vUv;varying vec4 vOwn;void main(){vUv=uv;vOwn=own;vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 q=at.xyz+(r*position.x*.62+vec3(0.,1.,0.)*position.y)*at.w;vec4 v=viewMatrix*vec4(q,1.);v.xyz*=1.-min(.6,own.z/max(1.,length(v.xyz)))*step(1.01,own.z);gl_Position=projectionMatrix*v;}",
    fragmentShader: "varying vec2 vUv;varying vec4 vOwn;uniform float clock,day;" + fragment }));
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  let i = 0;
  return { mesh, begin() { i = 0; }, put(x, y, z, s, a, b, c = 0, d = 0) { if (i >= n) return; at.setXYZW(i, x, y, z, s); own.setXYZW(i, a, b, c, d); i++; }, end() { g.instanceCount = i; mesh.visible = i > 0; at.needsUpdate = own.needsUpdate = i > 0; } };
}

// What each sort of thing may become. Chairs sit well on hillsides.
const INTO = {
  beast: ["armchair", "teapot", "trunk", "gramophone", "cauldron", "sofa", "piano", "toychest"],
  stone: ["sheep", "goat", "armchair", "cauldron", "teapot", "boar", "trunk"],
  air: ["stool", "teatable", "mandrake", "lollipops", "teapot", "candlestand", "sweets"],
};
const NAMES = { armchair: "an armchair", teapot: "a very large teapot", trunk: "a trunk", gramophone: "a gramophone", cauldron: "a cauldron", sofa: "a sofa", piano: "a piano", toychest: "a toy chest", sheep: "a sheep", frog: "a frog", goat: "a goat", boar: "a stone boar", stool: "a stool", teatable: "a tea table", mandrake: "a mandrake", lollipops: "a jar of lollipops", candlestand: "a candle stand", sweets: "a heap of sweets" };
const LIVE = { sheep: "baa", goat: "bleat", frog: "croak" };
const DYES = [[1.35, 0.98, 0.22], [0.62, 1.05, 1.5], [1.4, 0.5, 0.95], [1.05, 1.12, 1.25], [0.85, 0.55, 1.5]];

export function spellwork(p, audio, say, { stock, wild, village, aloft }) {
  const flames = billboards(FLAMES, `
void main(){vec2 q=vUv*2.-1.;float t=clock*3.1+vOwn.x*40.;q.x+=(.22*sin(q.y*3.1-t*2.1)+.12*sin(q.y*7.3-t*3.7+vOwn.x*9.))*(q.y+1.)*.7;
 float w=.62*(1.-smoothstep(-.6,1.,q.y))*smoothstep(-1.,-.55,q.y)+.02,d=1.-abs(q.x)/max(.02,w);d*=.8+.35*sin(q.y*9.-t*4.+q.x*6.);
 float a=clamp(d,0.,1.)*vOwn.y;vec3 c=mix(vec3(.9,.13,.015),vec3(1.,.46,.06),smoothstep(.12,.55,a));c=mix(c,vec3(1.,.87,.42),smoothstep(.5,1.,a));
 gl_FragColor=vec4(c*smoothstep(0.,.3,a),smoothstep(0.,.45,a)*.82);
 #include <colorspace_fragment>
}`, T.CustomBlending);
  Object.assign(flames.mesh.material, { blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const smoke = billboards(PUFFS, `
void main(){vec2 q=vUv*2.-1.;float r=length(q+.14*vec2(sin(q.y*4.+vOwn.x*30.),cos(q.x*5.+vOwn.x*17.)));float a=smoothstep(1.,.1,r)*vOwn.y;if(a<.004)discard;
 vec3 c=mix(vec3(.035,.032,.03),vec3(.3,.29,.28),vOwn.z)*(.12+.88*day)+vec3(.6,.2,.04)*vOwn.w;gl_FragColor=vec4(c,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`, T.NormalBlending);
  flames.mesh.name = "Flames"; smoke.mesh.name = "Smoke"; smoke.mesh.renderOrder = 5; flames.mesh.renderOrder = 6;

  // ---- marks left on the world: charred or enchanted places
  const marks = Array.from({ length: MARKS }, () => null);
  function mark(m) {
    let i = marks.findIndex((q) => !q);
    if (i < 0) { let old = 0; marks.forEach((q, k) => { if (!q.fire && (marks[old].fire || q.born < marks[old].born)) old = k; }); if (marks[old].fire) return null; i = old; }
    marks[i] = Object.assign(m, { i, born: clock.value, k: 0 }); return m;
  }
  const crown = (t) => min(4.8, max(1.3, t.h * 0.22)), treeAt = (x, y, z, r) => { let best = null, least = 1e9; nearTree(x, z, (t, d) => { const leafy = y > t.y + t.h * 0.24 ? crown(t) * 0.75 * (1 - 0.6 * (y - t.y) / t.h) : 0; if (d < (t.r + max(r, leafy)) ** 2 && d < least && y < t.y + t.h + 2 && y > t.y - 3) { least = d; best = t; } return false; }); return best; };
  const burning = () => marks.filter((m) => m?.fire);
  function ignite(t) {
    if (marks.some((m) => m && m.tree === t && m.fire) || burning().length >= 4) return null;
    const old = marks.findIndex((m) => m?.tree === t); if (old >= 0) marks[old] = null;
    const h = max(1.2, t.type === "deadfall" ? 1.2 : t.h), m = mark({ tree: t, x: t.x, y: t.y, z: t.z, r: t.type === "deadfall" ? 2.2 : crown(t), h, fire: true, t: 0, long: weather.fall > 0.3 ? 11 : 30, hue: [0.085, 0.078, 0.075], next: 0, spread: 11 + random() * 5, seeds: Array.from({ length: 46 }, (_, i) => [((i * 0.618) % 1) ** 0.85, i * 2.4, random()]) });
    if (!m) return null;
    aloft.flush(t.x, t.z, 9, t.x + 1, t.z, t.y + h * 0.7); alarm(t.x, t.z, 70, 2);
    say(weather.fall > 0.3 ? "It is alight, but the rain will not let it last" : "The tree is on fire! Aguamenti will put it out");
    return m;
  }
  function douse(m) { if (m.t < m.long) { m.t = m.long; audio.voice(p, { x: m.x, y: m.y + 2, z: m.z }, "steam"); m.steam = 3; } }
  function blaze(dt, shineAt) {
    const t = clock.value; let near = null, nd = 1e9;
    flames.begin(); smoke.begin();
    marks.forEach((m, i) => {
      if (!m) { singeHue.value[i].w = 0; return; }
      if (m.fire) {
        m.t += dt;
        const climb = smooth(0, 7, m.t), out = 1 - smooth(m.long, m.long + 5, m.t), tall = m.h * 0.96, d = hypot(p.x - m.x, p.z - m.z);
        m.k = smooth(0, 9, m.t); m.top = tall * climb + 0.6;
        if (d < 260) {
          for (const [v, a, s] of m.seeds) {
            // Low branches first. Each tongue leaps, dies and starts over.
            const y0 = v * tall; if (v > climb) continue;
            const life = (t * (0.7 + 0.5 * s) + s * 7) % 1, wide = m.r * (m.tree.type === "deadfall" ? 0.9 : v < 0.2 ? 0.25 : 0.35 + 0.75 * sin(((v - 0.08) / 0.92) * PI)), q = a + t * 0.12;
            flames.put(m.x + cos(q) * wide, m.y + y0 + 0.4 + life * 1.3, m.z + sin(q) * wide, (0.7 + 1 * s) * (0.6 + m.r * 0.26) * (0.5 + 0.5 * out), s, out * sin(life * PI) * smooth(0, 0.12, climb - v + 0.05), 1.1 + m.r * 0.8);
          }
          for (let j = 0; j < 14; j++) { const life = (t * 0.13 + j / 14) % 1, w = life * 6 + j; smoke.put(m.x + sin(w) * m.r * 0.5 + life * life * 7, m.y + tall * climb * 0.8 + life * 15, m.z + cos(w * 1.3) * m.r * 0.4, (1.3 + life * 4.6) * (0.6 + m.r * 0.15), j / 14, 0.5 * sin(min(1, life * 1.6) * PI * 0.5) * (1 - life) * max(out, m.steam > 0 ? 1 : 0.25) * climb, m.steam > 0 ? 1 : 0.12, 0.35 * out * max(0, 0.22 - life)); }
          if (d < nd && out > 0.1) { nd = d; near = [m, out * climb]; }
        }
        if (m.steam > 0) m.steam -= dt;
        if ((m.next -= dt) < 0 && out > 0.2) { m.next = 1.3; audio.voice(p, { x: m.x, y: m.y + 3, z: m.z }, "flames"); alarm(m.x, m.z, 55, 1.5); }
        // Now and then it takes the tree beside it too.
        if (m.t > m.spread && m.spread && out > 0.9) { m.spread = 0; if (weather.fall < 0.2 && random() < 0.4 && !m.child) { let o = null; nearTree(m.x, m.z, (q, e) => { if (q !== m.tree && e < 36 && q.type !== "deadfall") o = q; return !!o; }); const c = o && ignite(o); if (c) c.child = true; } }
        if (m.t > m.long + 6) { m.fire = false; m.born = t; }
      } else {
        const age = t - m.born, stays = m.stays ?? 70;
        // In a wood like this one, trees do grow back.
        m.k = (m.grow ? smooth(0, m.grow, age) : 1) * (1 - smooth(stays, stays + 9, age));
        if (age > stays + 9) { marks[i] = null; singeHue.value[i].w = 0; return; }
      }
      singe.value[i].set(m.x, m.y, m.z, m.r * 1.25); singeHue.value[i].set(...m.hue, m.k); singeTop.value[i] = m.top ?? m.h;
    });
    singeOn.value = marks.some(Boolean) ? 1 : 0;
    flames.end(); smoke.end();
    if (near) shineAt({ x: near[0].x + (p.x - near[0].x) * 0.25, y: near[0].y + 2.2, z: near[0].z + (p.z - near[0].z) * 0.25 }, 0xff7a28, (5 + sin(t * 17) * sin(t * 11)) * near[1]);
  }

  // ---- one thing into another
  const changed = [], drums = [];
  const poof = (dust, at, r = 1) => { for (let i = 0; i < 70; i++) { const a = random() * 2 * PI, b = random() * PI - PI / 2, v = 1.2 + random() * 2.6; dust.add({ x: at.x + cos(a) * cos(b) * r * 0.5, y: at.y + r * 0.5 + sin(b) * r * 0.5, z: at.z + sin(a) * cos(b) * r * 0.5 }, new T.Vector3(cos(a) * cos(b) * v, sin(b) * v + 0.6, sin(a) * cos(b) * v), { hue: pick([0xc58bff, 0xffd98a, 0x8fe0ff, 0xffffff]), life: 0.5 + random() * 0.9, s: 0.12 + random() * 0.16, drag: 2.4 }); } audio.voice(p, { x: at.x, y: at.y + 0.6, z: at.z }, "poof"); };
  function become(kind, at, yaw, size, back) {
    const o = { kind, at, yaw, size, t: 0, long: 24, back, mesh: null, hop: random() * 6 }; changed.push(o);
    fetchModel(kind).then(({ scene: m }) => {
      let l0; m.traverse((q) => { if (q.isMesh && (q.name === "L0" || !l0)) l0 = q; });
      const g = l0.geometry, map = g.attributes.color ? null : l0.material.map; if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox, big = max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
      const look = new T.MeshLambertMaterial({ map, vertexColors: !map, side: T.DoubleSide }); look.color.setScalar(LIVE[kind] ? 1 : 1.7);
      const mesh = new T.Mesh(g, look); mesh.name = "Enchanted " + kind; mesh.castShadow = mesh.receiveShadow = true;
      o.fit = size / big; o.foot = b.min.y; mesh.scale.setScalar(0.001); mesh.visible = false; o.mesh = mesh; scene.add(mesh);
      if (o.gone) { scene.remove(mesh); look.dispose(); }
    }).catch(() => {});
    if (changed.length > 7) changed[0].t = max(changed[0].t, changed[0].long);
    return o;
  }
  function transform(at, dust, hitSomething) {
    const beast = stock.at(at.x, at.y, at.z, 1.7);
    if (beast) {
      const kind = pick(INTO.beast), d = { x: beast.x, y: height(beast.x, beast.z), z: beast.z };
      stock.spell(beast, "changed", 24); poof(dust, d, 1.2); become(kind, d, beast.yaw, 1.25, () => {}).long = 23.4; alarm(d.x, d.z, 26);
      const was = { stag: "The deer", sheep: "The sheep", goat: "The goat", "highland-cow": "The cow" }[beast.kind];
      return say(`${was} is ${NAMES[kind]} now`);
    }
    const cask = village?.near(at.x, at.y, at.z, 1.1);
    if (cask) { const kind = pick(INTO.stone); cask.hide(true); const d = { x: cask.x, y: cask.y, z: cask.z }; poof(dust, d, 1); become(kind, d, random() * 6, 1.1, () => cask.hide(false)); return say(`The barrel is ${NAMES[kind]} now`); }
    const stone = stoneAt(at, 1.2, 2.6);
    if (stone && !stone.away) {
      const kind = pick(INTO.stone), size = min(2.4, max(0.95, stone.r * 1.5)); wild.lift(stone, true); stone.away = true; const d = { x: stone.x, y: height(stone.x, stone.z), z: stone.z };
      poof(dust, d, size); become(kind, d, random() * 6, size, () => { wild.lift(stone, false); stone.away = false; }); return say(`The boulder is ${NAMES[kind]} now`);
    }
    const tree = !roomAt(at.x, at.y, at.z) && treeAt(at.x, at.y, at.z, 0.9);
    if (tree) {
      const old = marks.findIndex((m) => m?.tree === tree); if (old >= 0) { if (marks[old].fire) return; marks[old] = null; }
      const m = mark({ tree, x: tree.x, y: tree.y, z: tree.z, r: crown(tree), h: tree.h + 1, hue: pick(DYES), grow: 2.2, stays: 45 });
      for (let i = 0; i < 120; i++) { const v = random(), a = random() * 6.28, r = crown(tree) * (1 - v * 0.8); dust.add({ x: tree.x + cos(a) * r, y: tree.y + v * min(14, tree.h), z: tree.z + sin(a) * r }, new T.Vector3(0, -0.3, 0), { hue: 0xffe8a8, life: 0.8 + random() * 1.8, s: 0.16, drag: 0.5 }); }
      audio.voice(p, { x: tree.x, y: tree.y + 2, z: tree.z }, "poof"); return m && say("The tree shines like metal, from root to tip");
    }
    if (!hitSomething) { aloft.flush(at.x, at.z, 9, p.x, p.z, at.y); poof(dust, at, 0.8); return say("Thin air, into birds"); }
    if (at.y < waterLevelAt(at.x, at.z) + 0.3) { aloft.dust.burst(at.x, at.y, at.z, 26, 0.5, 3, { s: 0.5, long: 1, hues: [0xe4f1f6], heavy: 1 }); return say("The water would rather stay water"); }
    const kind = pick(INTO.air), d = { x: at.x, y: floorAt(at.x, at.z, at.y + 0.5), z: at.z };
    poof(dust, d, 0.8); become(kind, d, Math.atan2(p.x - at.x, p.z - at.z), kind === "teatable" ? 1.1 : 0.85, () => {}); say(`From nothing at all, ${NAMES[kind]}`);
  }

  // ---- a boulder on the end of a wand
  const stoneAt = (at, r, most) => { let best = null, least = 1e9; for (const o of wild.stones) { const dx = o.x - at.x, dz = o.z - at.z; if (dx > 5 || dx < -5 || dz > 5 || dz < -5) continue; const d = hypot(dx, dz) - o.r; if (d < r && d < least && o.r < most && at.y < o.top + 1.2 && !o.held) { least = d; best = o; } } return best; };
  let held = null; const turn = new T.Matrix4(), base = new T.Matrix4(), v = new T.Vector3(), look = new T.Vector3();
  function shift(o, dx, dy, dz, spin) {
    base.fromArray(o.from); base.setPosition(0, 0, 0); turn.makeRotationY(spin).multiply(base); turn.setPosition(o.from[12] + dx, o.from[13] + dy, o.from[14] + dz); turn.toArray(o.m); wild.rocks.touch();
  }
  function carry(dt, dust, eye, dir) {
    const h = held; if (!h) return; const o = h.o; h.t += dt;
    if (h.state === "carry") {
      const want = v.copy(eye).addScaledVector(dir, h.far); want.y = max(want.y, floorAt(want.x, want.z, want.y + 2) + 0.9);
      h.at.lerp(want, 1 - exp(-dt * 3.2)); h.at.y += 0.12 * sin(clock.value * 2.1) * dt * 3;
      if (random() < dt * 22) { const a = random() * 6.28; dust.add({ x: h.at.x + cos(a) * o.r, y: h.at.y - 0.2, z: h.at.z + sin(a) * o.r }, new T.Vector3(0, -0.4, 0), { hue: 0xffe08a, life: 0.8, s: 0.12 }); }
      if (h.t > 11) { h.state = "fall"; h.v.set(0, 0, 0); }
      h.spin += dt * 0.7;
    } else {
      h.v.y -= 9.8 * dt; h.at.addScaledVector(h.v, dt); h.spin += dt * hypot(h.v.x, h.v.z) * 0.16;
      const low = max(height(h.at.x, h.at.z), waterLevelAt(h.at.x, h.at.z)) + h.up;
      const trunk = h.v.lengthSq() > 40 && treeAt(h.at.x, h.at.y, h.at.z, o.r * 0.7);
      if (trunk && !h.struck) { h.struck = true; shake(trunk); h.v.x *= -0.25; h.v.z *= -0.25; }
      if (h.at.y <= low) {
        const hard = -h.v.y + hypot(h.v.x, h.v.z) * 0.4, wet = waterLevelAt(h.at.x, h.at.z) > height(h.at.x, h.at.z) + 0.2; h.at.y = low;
        aloft.dust.burst(h.at.x, low - h.up + 0.2, h.at.z, wet ? 60 : 26, o.r, wet ? 5 : 3, wet ? { s: 0.7, long: 1.3, hues: [0xe4f1f6, 0xc4dbe6], heavy: 1 } : {});
        audio.voice(p, h.at, wet ? "plop" : "thud"); if (hard > 5) alarm(h.at.x, h.at.z, 40);
        if (wet) { h.at.y = height(h.at.x, h.at.z) + h.up; }
        shift(o, h.at.x - h.home.x, h.at.y - h.home.y, h.at.z - h.home.z, h.spin); Object.assign(o, { x: h.at.x, z: h.at.z, y: height(h.at.x, h.at.z), top: h.at.y + h.up, held: false, keep: undefined });
        // It is as hard to walk through in its new place as in the old.
        if (o.wall) { o.wall.x = o.x; o.wall.z = o.z; o.wall.y = o.y - 1; o.wall.top = o.top; village?.resort(); }
        held = null; return;
      }
    }
    shift(o, h.at.x - h.home.x, h.at.y - h.home.y, h.at.z - h.home.z, h.spin); o.x = h.at.x; o.y = h.at.y - h.up; o.z = h.at.z;
  }
  function shake(t) {
    const y = t.y + min(t.h * 0.55, 9); aloft.dust.burst(t.x, y, t.z, 46, crown(t) * 0.8, 1.2, { s: 1.15, long: 4 });
    if (random() < 0.6) aloft.flush(t.x, t.z, 7, p.x, p.z, t.y + t.h * 0.7); audio.voice(p, { x: t.x, y: t.y + 2, z: t.z }, "creak"); alarm(t.x, t.z, 26);
  }
  return {
    marks, changed, ignite, get held() { return held; },
    // Whether the beast's body is in the way of a spell at this point.
    touches: (q) => !!stock.at(q.x, q.y, q.z, 0.85) || (!roomAt(q.x, q.y, q.z) && !!treeAt(q.x, q.y, q.z, 0.1)),
    // True if Leviosa flings what it was already holding.
    fling(dir) { if (held?.state !== "carry") return false; held.state = "fall"; held.v.copy(dir).multiplyScalar(17).setY(dir.y * 17 + 3.5); say("Away it goes"); return true; },
    hit(name, at, dust, eye, solid, who) {
      // Somebody. They may have walked on a step since the spell was cast.
      if (who && who.spot(v).setY(at.y).distanceTo(at) < 3) {
        const told = strike(who, name, p, dust, (d, yaw, long) => {
          const kind = pick(["goat", "sheep", "frog", "teapot", "armchair"]); poof(dust, d, 1.2); become(kind, d, yaw, kind === "frog" ? 0.45 : 1, () => {}).long = long; say(`${who.title ?? "Your target"} is ${NAMES[kind]} now`);
        });
        if (told) say(told);
        if (told !== null) return true;
      }
      const beast = stock.at(at.x, at.y, at.z, 1.6), inside = roomAt(at.x, at.y, at.z);
      if (name === "Incendio") {
        const t = !inside && !beast && treeAt(at.x, at.y, at.z, 2.3);
        if (t) ignite(t); else if (!inside && at.y - height(at.x, at.z) < 0.6 && at.y > waterLevelAt(at.x, at.z)) mark({ x: at.x, y: height(at.x, at.z) - 0.2, z: at.z, r: 1.15, h: 0.5, hue: [0.12, 0.11, 0.1], grow: 3, stays: 45 });
      } else if (name === "Stupefy") {
        if (beast) { stock.spell(beast, "stunned", 6.5); alarm(beast.x, beast.z, 30); say("Out cold. It will wake in a moment"); return; }
        const t = !inside && treeAt(at.x, at.y, at.z, 0.7); if (t) shake(t);
        else if (!inside && solid) aloft.dust.burst(at.x, at.y + 0.1, at.z, 14, 0.3, 2.4);
      } else if (name === "Aguamenti") { for (const m of burning()) if (hypot(m.x - at.x, m.z - at.z) < m.r + 4) douse(m); if (beast) alarm(beast.x, beast.z, 30); }
      else if (name === "Wingardium Leviosa") {
        if (beast) { stock.spell(beast, "lifted", 8); say("Up it goes, looking most surprised"); return true; }
        const o = !inside && stoneAt(at, 1.4, 2.2);
        if (o && !o.away) { const up = (o.top - o.m[13]) / 2, home = new T.Vector3(o.m[12], o.m[13] + up, o.m[14]); o.held = true; o.from = Float32Array.from(o.m); held = { o, t: 0, state: "carry", at: home.clone(), home, up, far: max(5, min(14, home.distanceTo(eye))), v: new T.Vector3(), spin: 0 }; if (o.wall) { o.wall.y = 1e6; } say("Steer it with your eyes. Cast again to throw it"); return true; }
      } else if (name === "Transfiguration") transform(at, dust, solid);
    },
    update(dt, dust, shineAt, eye, dir) {
      blaze(dt, shineAt); carry(dt, dust, eye, dir);
      const t = clock.value;
      for (let i = changed.length; i--;) {
        const o = changed[i]; o.t += dt; const m = o.mesh;
        if (m) {
          // It never quite forgets what it was.
          const k = smooth(0, 0.35, o.t - 0.12) * (1 - smooth(o.long - 0.2, o.long, o.t)), pop = 1 + 0.22 * sin(min(1, o.t / 0.7) * PI), uneasy = max(0, sin(t * 0.9 + o.hop)) ** 12, live = LIVE[o.kind], s = max(0.001, k * pop * o.fit);
          m.visible = k > 0; m.scale.set(s, s * (1 + 0.09 * uneasy * sin(t * 26)), s); m.rotation.set(0, o.yaw + (live ? 0.7 * sin(t * 0.4 + o.hop) : 0), 0.06 * uneasy * sin(t * 31));
          m.position.set(o.at.x, o.at.y - o.foot * s + (live ? 0.22 * max(0, sin(t * 6 + o.hop)) * max(0, sin(t * 0.7 + o.hop)) : 0.05 * uneasy * Math.abs(sin(t * 19))), o.at.z);
          if (live && random() < dt * 0.22) audio.voice(p, o.at, live);
        }
        if (o.t > o.long) { poof(dust, o.at, o.size * 0.8); o.back(); o.gone = true; if (m) { scene.remove(m); m.material.dispose(); } changed.splice(i, 1); }
      }
    },
  };
}
