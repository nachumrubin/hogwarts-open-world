import { height, clamp, cos, sin, hypot, smooth, max } from "./land";
import { brookDistance } from "./world/VillageLand";
import { openness } from "./world/SanctuaryLand";
import { gloom } from "./world/HollowLand";
import { tavern } from "./tavern";
import { canopy, wood as woodland } from "./world/WoodLand";
const panFor = (p, x, z) =>
  clamp(
    ((x - p.x) * cos(p.yaw) + (z - p.z) * sin(p.yaw)) /
      Math.max(1, hypot(x - p.x, z - p.z)),
    -1,
    1,
  );
export function ambience() {
  let ctx,
    out,
    buffer,
    wind,
    leaves,
    crowd,
    rumble,
    brook,
    enabled = false,
    step = 0,
    next = 0,
    nextChirp = 0,
    nextRustle = 0, nextGroan = 0, nextClick = 0,
    foot = 0,
    listener,
    area = "";
  let meter;
  function route(node, pan) {
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = clamp(pan, -1, 1);
    node.connect(stereo).connect(out);
  }
  function noise(freq, Q, kind = "bandpass") {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    src.buffer = buffer;
    filter.type = kind;
    filter.frequency.value = freq;
    filter.Q.value = Q;
    src.connect(filter);
    return { src, filter };
  }
  function bed(freq, Q, type) {
    const { src, filter } = noise(freq, Q, type);
    const vol = ctx.createGain();
    vol.gain.value = 0;
    src.loop = true;
    filter.connect(vol).connect(out);
    src.start(0, Math.random() * 4);
    return (v, freq) => {
      vol.gain.setTargetAtTime(v, ctx.currentTime, 0.31);
      filter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.42);
    };
  }
  function envelope(s, d, v, pan, attack) {
    // Exponential ramps cannot start from, or reach, silence.
    v = Math.max(v, 1e-4);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.00001, s);
    amp.gain.exponentialRampToValueAtTime(v, s + Math.min(attack, d * 0.42));
    amp.gain.exponentialRampToValueAtTime(0.00001, s + d);
    route(amp, pan);
    return amp;
  }
  function puff(freq, d, gain, pan = 0, delay = 0, Q = 1, attack = 0.02) {
    const { src, filter } = noise(freq, Q);
    let start = ctx.currentTime + delay;
    filter.connect(envelope(start, d, gain, pan, attack));
    src.start(start, Math.random() * 3, d);
  }
  function note(freq, d, gain, glide = 1, delay = 0, pan = 0, attack = 0.03) {
    let src = ctx.createOscillator(),
      s = ctx.currentTime + delay;
    src.frequency.setValueAtTime(freq, s);
    src.frequency.exponentialRampToValueAtTime(freq * glide, s + d);
    src.connect(envelope(s, d, gain, pan, attack));
    src.start(s);
    src.stop(s + d);
  }
  function toggle() {
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = 0;
      meter = ctx.createAnalyser();
      meter.fftSize = 1024;
      out
        .connect(meter)
        .connect(ctx.createDynamicsCompressor())
        .connect(ctx.destination);
      buffer = ctx.createBuffer(1, ctx.sampleRate * 7, ctx.sampleRate);
      const pcm = buffer.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) pcm[i] = Math.random() * 2 - 1;
      wind = bed(390, 0.3, "lowpass");
      leaves = bed(3250, 0.73, "bandpass");
      crowd = bed(570, 1.4, "bandpass");
      rumble = bed(132, 2, "bandpass");
      brook = bed(1450, 0.6, "bandpass");
    }
    ctx.resume();
    enabled = !enabled;
    out.gain.setTargetAtTime(enabled ? 0.47 : 0, ctx.currentTime, 0.088);
    return enabled;
  }
  function event(id, pan = 0) {
    if (!enabled) return;
    if (id === "owl") {
      for (let [time, freq, d] of [
        [0, 427, 0.37],
        [0.5, 383, 0.84],
        [0.81, 362, 0.65],
      ]) {
        note(freq, d, 0.084, 0.89, time, pan, 0.083);
        note(2.02 * freq, d, 0.012, 0.85, time, pan, 0.095);
        puff(freq * 1.4, d, 0.067, pan, time, 1.5, 0.1);
      }
    } else if (id === "wing") {
      for (let j = 0; j < 4; j++)
        puff(406 + j * 44, 0.29, 0.22, pan, j * 0.29, 1, 0.061);
    } else if (id === "listen" || id === "bow" || id === "offer") {
      for (let [i, f] of [440, 659.26, 880, 987.77, 1318.51, 880].entries()) {
        const delay = i * 0.42;
        note(f, 2.9, 0.09, 1, delay, sin(i) * 0.7, 0.11);
        note(f * 2.01, 1.45, 0.024, 1, delay, -sin(i) * 0.66);
      }
    } else if (id === "pluck") {
      for (let i = 0; i < 9; i++) {
        note(142 + i * 19, 1.3, 0.118, 0.51, i * 0.062, cos(i) * 0.6, 0.004);
        puff(2310, 0.11, 0.18, sin(i), 0.71 + Math.random() * 0.92);
      }
    } else if (id === "lumos" || id === "nox") {
      const up = id === "lumos";
      (up ? [784, 1175, 1568] : [1175, 784, 523]).forEach((f, j) => { note(f, 0.9, 0.035, 1, j * 0.07, 0.2, 0.02); note(f * 2.01, 0.5, 0.01, 1, j * 0.07, 0.2, 0.02); });
      puff(up ? 2600 : 900, 0.4, 0.09, 0.2, 0, 0.8, 0.12);
    } else if (id.startsWith("cast ")) {
      const kind = id.slice(5);
      puff(1300, 0.24, 0.3, 0.2, 0.02, 0.9, 0.14);
      if (kind === "Stupefy") { note(980, 0.34, 0.09, 0.25, 0.22, 0.1, 0.005); puff(2400, 0.3, 0.3, 0.1, 0.22, 0.7, 0.01); }
      else if (kind === "Incendio") { puff(420, 1.1, 0.6, 0.1, 0.2, 0.6, 0.12); for (let j = 0; j < 22; j++) puff(1500 + Math.random() * 1800, 0.035, 0.22, 0.1, 0.9 + Math.random() * 3.6, 3, 0.003); }
      else if (kind === "Aguamenti") { puff(1700, 2, 0.35, 0.1, 0.2, 0.5, 0.2); for (let j = 0; j < 16; j++) note(500 + Math.random() * 700, 0.1, 0.03, 1.5, 0.4 + Math.random() * 2, 0.1, 0.01); }
      else if (kind === "Expecto Patronum") for (const [j, f] of [392, 587, 784, 988, 1175].entries()) { note(f, 4.2, 0.055, 1, 0.2 + j * 0.13, 0, 0.5); note(f * 2.005, 3, 0.014, 1, 0.3 + j * 0.13, 0, 0.6); }
      else for (const [j, f] of [523, 659, 784, 1047, 1319, 1568].entries()) note(f, 1.3, 0.036, 1.01, 0.2 + j * 0.1, sin(j), 0.03);
    } else if (id === "willow") {
      // Groaning timber, followed by a short crack as the branches release.
      note(113, .59, .114, .62, 0, pan, .12);
      for (let i = 0; i < 8; i++)
        puff(285 + 51 * i, .095, .19, pan, i * .058, 3.4, .01);
    } else if (id === "whip") {
      puff(870, .31, .46, pan, 0, .7, .09);
      puff(2540, .09, .28, pan, .19);
    } else if (id === "impact") {
      puff(178, .22, .64, pan);
      note(81, .24, .28, .32, 0, pan, .004);
    } else if (id === "goal" || id === "save" || id === "catch") {
      const big = id !== "save";
      for (let j = 0; j < 17; j++) {
        let s = Math.random() * 0.43;
        puff(
          380 + Math.random() * 560,
          big ? 2.9 : 1.5,
          0.238,
          Math.random() * 2 - 1,
          s,
          2.5,
          0.39,
        );
        note(
          250 + Math.random() * 296,
          1.2,
          0.017,
          1.24,
          s,
          Math.random() * 2 - 1,
          0.21,
        );
      }
      if (big)
        for (let f of [1330, 1382]) note(f, 0.53, 0.051, 1.08, 0.084, pan);
      if (id === "catch")
        for (let j = 0; j < 3; j++) note(740, 1, 0.074, 1, j * 0.45);
    } else if (id === "pass") puff(514, 0.26, 0.4, pan);
  }
  function update(dt, p, speed, stalker) {
    if (!enabled) return;
    listener = p;
    const t = ctx.currentTime,
      wet = p.weather === "Rain",
      night = p.hour < 6 || p.hour >= 18;
    const wood = woodland(p.x, p.z) * smooth(height(p.x, p.z) + 70, height(p.x, p.z) + 25, p.y),
      deep = !p.fly && canopy(p.x, p.z) > 0.42,
      pit = smooth(128, 54, hypot(p.x+580,p.z-50)),
      castle = hypot(p.x+300,p.z+180) < 127;
    const sub = p.y < 0,
      dread = gloom(p.x, p.y, p.z),
      web = dread > 0.6 || hypot(p.x-880,p.z-100) < 26,
      water = p.y < 3.3;
    // The spring is heard before it is seen. The wood goes quiet around it.
    const glen = openness(p.x, p.z);
    const fall = sub ? 0 : smooth(46, 3, hypot(p.x - 566.5, p.z + 173, p.y - 48));
    // So is Hogsmeade's stream, a softer chatter behind the houses.
    const race = sub ? 0 : smooth(34, 2, brookDistance(p.x, p.z)) * smooth(26, 4, p.y - height(p.x, p.z));
    brook(max(fall * fall * (0.2 + 0.02 * sin(t * 3.1)), race * race * (0.11 + 0.014 * sin(t * 2.3))), 1350 + 180 * sin(t * 1.7) + 500 * fall);
    const zone = sub
      ? "submerged"
      : web
        ? "web"
        : glen > 0.5
          ? "sanctuary"
        : wood > 0.45
          ? "woods"
          : pit > 0.4
            ? "match"
            : castle
              ? "school"
              : water
                ? "shore"
                : "moor";
    if (zone !== area) {
      area = zone;
      next = t + 0.15;
      nextRustle = t + 0.65;
      nextChirp = t + 0.42;
    }
    wind(
      sub ? 0.49 : p.fly ? 0.23 + speed * 0.011 : 0.22,
      sub ? 88 : p.fly ? 477 + speed * 12 : 370 + 78 * sin(t * 0.38),
    );
    leaves(
      sub
        ? 0
        : (wet ? 0.094 : 0.007) +
            wood * (0.052 + 0.021 * sin(t * 0.8)) +
            Number(water) * 0.073 * (0.6 + 0.4 * cos(t)),
      wet ? 3590 : wood ? 1880 + 460 * sin(0.67 * t) : 1080,
    );
    crowd(
      sub ? 0 : pit * (0.32 + 0.089 * cos(t * 0.85)) + (castle ? 0.047 : 0),
      632 + 111 * sin(0.87 * t),
    );
    rumble(
      sub ? 0.33 : web ? 0.57 : wood * 0.27 * (1 - 0.9 * glen),
      web ? 58 + 9 * cos(t * 0.4) : 128 + 28 * sin(t * 0.33),
    );
    if (p.ride && t > step) {
      note(87, 0.19, 0.13, 0.48);
      puff(710, 0.12, 0.19, 0.16, 0.08);
      step = t + 0.37;
    }
    if (!p.fly && !p.ride && p.y > 0 && speed > 1.2 && t > step) {
      foot = 1 - foot;
      let pan = foot ? 0.21 : -0.21;
      puff(water ? 1250 : castle ? 493 : 288, 0.215, 0.39, pan);
      puff(
        water ? 2560 : wood ? 2340 : 1430,
        0.148,
        wood ? 0.16 : 0.065,
        pan,
        0.054,
      );
      if (castle) note(121, 0.12, 0.064, 0.41, 0, pan);
      step = t + 1.72 / speed;
    }
    if (t > nextRustle && wood > 0.2 && glen < 0.5) {
      let pan = web ? panFor(p,880,100) : Math.random() * 2 - 1;
      for (let j = 0; j < 9; j++)
        puff(
          web ? 3000 : 1640,
          0.2,
          web ? 0.15 : 0.077,
          pan,
          j * 0.075 + Math.random() * 0.07,
        );
      if (!web)
        for (let j = 0; j < 4; j++)
          puff(201, 0.173, 0.7, panFor(p, -369, -74), j * 0.29, 1.3);
      nextRustle = t + 2.8 + Math.random() * 4;
    }
    if ((web || deep) && t > nextGroan) {
      // Old wood shifting, far off and overhead.
      const pan = Math.random() * 1.8 - 0.9, f = 74 + Math.random() * 60;
      for (let j = 0; j < 7; j++) puff(f * (3 + j * 0.35), 0.09, 0.2 + 0.05 * j, pan, j * (0.11 - j * 0.006), 9, 0.01);
      note(f, 1.5, 0.05, 0.72, 0.05, pan, 0.4);
      nextGroan = t + (web ? 7 : 11) + Math.random() * 14;
    }
    if (web && t > nextClick) {
      // Pincers. Nearer and quicker when something is keeping pace with you.
      const close = stalker ? smooth(26, 8, stalker.d) : 0;
      const pan = stalker ? panFor(p, stalker.x, stalker.z) : Math.random() * 1.8 - 0.9;
      const count = 3 + Math.floor(Math.random() * 5);
      for (let j = 0; j < count; j++) puff(2300 + Math.random() * 900, 0.032, 0.16 + 0.34 * close, pan, j * (0.055 + Math.random() * 0.03), 7, 0.002);
      nextClick = t + (stalker ? 1.9 : 5.5) + Math.random() * 5;
    }
    if (t > nextChirp && glen > 0.5 && !night && !wet) {
      // Unhurried phrases from one side of the meadow, answered from the other.
      const pan = Math.random() * 1.6 - 0.8, root = [2093, 2349, 2637, 3136][Math.floor(Math.random() * 4)];
      const phrase = [[1, 1.12, 0.84], [1.26, 1, 1.12, 1.5], [1, 1, 1.33], [1.5, 1.26, 1]][Math.floor(Math.random() * 4)];
      phrase.forEach((k, j) => {
        note(root * k, 0.21, 0.02, 1.07, j * 0.19, pan, 0.03);
        if (Math.random() < 0.55) note(root * k * 0.84, 0.24, 0.009, 0.95, 1.5 + j * 0.21, -pan, 0.04);
      });
      nextChirp = t + 2.2 + Math.random() * 4.2;
    }
    if (t > nextChirp && !sub && !pit && !web) {
      let f = night ? 3780 : 1800 + Math.random() * 1460,
        pan = Math.random() * 2 - 1;
      for (let j = 0; j < 4; j++)
        note(
          f + j * 61,
          0.137,
          wet ? 0.007 : 0.024,
          night ? 0.985 : 1.36 - 0.12 * j,
          j * 0.151,
          pan,
        );
      nextChirp = t + (deep ? 16 : wood > 0.4 ? 2.6 : 3.45) + Math.random() * (deep ? 20 : 2.7);
    }
    if (t > next) {
      next = t + 4 + Math.random() * 5;
      if (sub) {
        for (let j = 0; j < 5; j++)
          note(250 + j * 62, 0.23, 0.041, 1.71, j * 0.146, sin(j));
        return;
      }
      if (!web && !deep && (wood > 0.5 || castle) && !pit) event("owl", sin(t));
      if (castle && !wood) {
        const f = [196, 293.66, 369.99, 392, 440][
          Math.floor(Math.random() * 5)
        ];
        for (let k of [1, 2.01, 3.99, 5.4])
          note(f * k, 6 / k, 0.062 / k, 1, 0, panFor(p, -68, -10));
      }
    }
  }
  function creature(p, pos, kind) {
    if (!enabled) return;
    const d = Math.hypot(pos.x - p.x, pos.y - p.y, pos.z - p.z);
    const pan = panFor(p, pos.x, pos.z),
      v = 1 - smooth(1, kind === "leaf" ? 7 : 21, d);
    if (v < 0.005 || pos.y < 0 !== p.y < 0) return;
    const vary = 0.91 + Math.random() * 0.18;
    if (kind === "hoof") {
      puff(146 * vary, 0.136, 0.55 * v, pan, 0, 2, 0.005);
      puff(930, 0.119, 0.29 * v, pan, 0.018, 1, 0.004);
    } else if (kind === "silk") {
      puff(3600, 0.086, 0.134 * v, pan, 0, 1, 0.008);
      note(223 * vary, 0.29, 0.017 * v, 0.59, 0.008, pan);
    } else if (kind === "plume") {
      puff(328, 0.52, 0.56 * v, pan, 0, 0.7, 0.13);
      puff(1800, 0.27, 0.116 * v, pan, 0.08, 1, 0.066);
    } else if (kind === "call") {
      note(326, 0.96, 0.087 * v, 1.49, 0, pan, 0.21);
      note(491, 0.77, 0.042 * v, 0.87, 0.73, pan, 0.2);
    } else if (kind === "fin") puff(228, 0.7, 0.24 * v, pan, 0, 1, 0.18);
    else if (kind === "leaf")
      for (let j = 0; j < 3; j++)
        puff(3700 * vary, 0.18, 0.17 * v, pan, j * 0.083, 0.6);
    else puff(552 * vary, 0.93, 0.141 * v, pan, 0, 1, 0.18);
  }
  // A harsh throat: a buzzing tone, roughened, through a narrow mouth.
  function rasp(freq, d, gain, pan, delay) {
    const s = ctx.currentTime + delay, src = ctx.createOscillator(), rough = ctx.createOscillator(), depth = ctx.createGain(), body = ctx.createGain(), mouth = ctx.createBiquadFilter();
    src.type = "sawtooth";
    src.frequency.setValueAtTime(freq * 0.9, s);
    src.frequency.linearRampToValueAtTime(freq * 1.08, s + d * 0.25);
    src.frequency.linearRampToValueAtTime(freq * 0.74, s + d);
    rough.type = "square";
    rough.frequency.value = 62 + Math.random() * 26;
    depth.gain.value = 0.45;
    body.gain.value = 0.55;
    mouth.type = "bandpass";
    mouth.frequency.value = 1350 + Math.random() * 250;
    mouth.Q.value = 1.6;
    rough.connect(depth).connect(body.gain);
    src.connect(body).connect(mouth).connect(envelope(s, d, gain, pan, 0.03));
    for (const o of [src, rough]) { o.start(s); o.stop(s + d); }
    puff(1900, d, gain * 0.4, pan, delay, 1.4, 0.03);
  }
  // The inn is heard down the street, muffled, and clears as you come to the door.
  let pub;
  function inn(p, at) {
    if (!enabled) return;
    const d = hypot(at.x - p.x, at.y - p.y, at.z - p.z), near = p.y < 0 ? 0 : smooth(78, 3, d);
    if (!pub && near > 0 && ctx.state === "running") pub = tavern(ctx, out);
    pub?.update(near, panFor(p, at.x, at.z) * smooth(1, 9, d) * 0.8, at.voices, at.music);
  }
  // Animals of the forest, heard from much farther than the footfalls above.
  function voice(p, pos, kind) {
    if (!enabled) return;
    const d = hypot(pos.x - p.x, pos.y - p.y, pos.z - p.z), pan = panFor(p, pos.x, pos.z) * smooth(0, 6, d);
    const v = smooth(kind === "squeak" ? 30 : 68, 4, d);
    if (v < 0.01 && !(pos.far && d < 250)) return;
    if (kind === "caw") {
      const f = 430 + Math.random() * 120, n = 1 + Math.floor(Math.random() * 3);
      for (let j = 0; j < n; j++) rasp(f, 0.26 + Math.random() * 0.1, 0.8 * v, pan, j * 0.42);
    } else if (kind === "hoot") {
      const f = 330 + Math.random() * 70;
      for (const [time, k, d] of [[0, 1, 0.42], [0.72, 0.94, 0.2], [1, 0.96, 0.2], [1.32, 0.92, 0.95]]) {
        note(f * k, d, 0.13 * v, 0.93, time, pan, 0.09);
        note(2 * f * k, d, 0.014 * v, 0.9, time, pan, 0.1);
        puff(f * 1.5, d, 0.05 * v, pan, time, 2, 0.1);
      }
    } else if (kind === "flock" || kind === "bats") {
      const small = kind === "bats";
      for (let j = 0; j < 16; j++)
        puff((small ? 900 : 420) + Math.random() * 400, small ? 0.06 : 0.12, (small ? 0.3 : 0.5) * v, clamp(pan + Math.random() - 0.5, -1, 1), j * (small ? 0.085 : 0.07) + Math.random() * 0.06, 0.8, 0.02);
      if (small) for (let j = 0; j < 14; j++) note(5200 + Math.random() * 2600, 0.045, 0.02 * v, 0.72, Math.random() * 1.6, Math.random() * 2 - 1, 0.006);
    } else if (kind === "kindle") {
      // A lamp catching: a soft breath of flame and a small bright ring.
      puff(520, 0.34, 0.3 * v, pan, 0, 0.7, 0.05);
      puff(1900, 0.16, 0.09 * v, pan, 0.02, 0.9, 0.02);
      note(1568, 0.8, 0.02 * v, 1, 0.05, pan, 0.006);
      note(2349, 0.6, 0.011 * v, 1, 0.11, pan, 0.006);
    } else if (kind === "zap") {
      puff(260, 0.3, 0.8 * v, pan, 0, 0.8, 0.004); puff(2900, 0.2, 0.4 * v, pan, 0, 0.7, 0.004); note(180, 0.25, 0.16 * v, 0.4, 0, pan, 0.004);
    } else if (kind === "cackle") {
      // A tinny giggle that climbs and trips over itself.
      for (let j = 0; j < 8; j++) { const f = 520 + 70 * (j % 4) + 26 * j; note(f, 0.09, 0.07 * v, 0.8, j * 0.115, pan, 0.006); puff(f * 2.4, 0.07, 0.13 * v, pan, j * 0.115, 5, 0.006); }
    } else if (kind === "clang") {
      for (const [f, k] of [[410, 1], [1133, 0.6], [1790, 0.35]]) note(f + Math.random() * 40, 0.45, 0.05 * k * v, 0.98, 0, pan, 0.002);
      puff(1500, 0.05, 0.25 * v, pan, 0, 1.4, 0.002);
    } else if (kind === "tinkle") {
      [1174.7, 1568, 1318.5, 2093, 1760].forEach((f, j) => { note(f, 1.1, 0.016 * v, 1, j * 0.11 + Math.random() * 0.05, pan, 0.008); note(f * 2.76, 0.4, 0.004 * v, 1, j * 0.11, pan, 0.005); });
    } else if (kind === "coo") {
      const f = 400 + Math.random() * 50;
      for (const [time, k, l] of [[0, 0.94, 0.22], [0.3, 1.12, 0.5], [0.88, 0.98, 0.3], [1.26, 0.94, 0.32]]) {
        note(f * k, l, 0.045 * v, 0.95, time, pan, 0.06);
        puff(f * 1.2 * k, l, 0.05 * v, pan, time, 6, 0.06);
      }
    } else if (kind === "flutter") {
      for (let j = 0; j < 26; j++) puff(900 + Math.random() * 900, 0.05, 0.34 * v * (1 - j / 32), clamp(pan + (Math.random() - 0.5) * 0.7, -1, 1), j * 0.045 + Math.random() * 0.03, 0.9, 0.012);
    } else if (kind === "mew") {
      const f = 560 + Math.random() * 190, l = 0.32 + Math.random() * 0.22;
      note(f, 0.12, 0.03 * v, 1.35, 0, pan, 0.05);
      note(f * 1.35, l, 0.045 * v, 0.72, 0.1, pan, 0.05);
      note(f * 2.7, l * 0.8, 0.016 * v, 0.72, 0.1, pan, 0.05);
      note(f * 4.05, l * 0.6, 0.008 * v, 0.72, 0.1, pan, 0.05);
    } else if (kind === "squeak") {
      for (let j = 0; j < 3; j++) note(5600 + Math.random() * 1800, 0.05, 0.012 * v, 0.75, j * 0.09, pan, 0.006);
    } else if (kind === "honk") {
      // Geese carry a long way, and answer each other.
      const w = pos.far ? 0.42 * smooth(260, 60, d) : (pos.soft ? 0.4 : 1) * v, n = pos.soft ? 1 : 2 + Math.floor(Math.random() * 3);
      for (let j = 0; j < n; j++) { const f = 300 + Math.random() * 90; rasp(f, 0.13, 0.5 * w, pan, j * 0.31); rasp(f * 1.42, 0.17, 0.62 * w, pan, j * 0.31 + 0.11); }
      if (!pos.far && !pos.soft) for (let j = 0; j < 12; j++) puff(360 + Math.random() * 200, 0.16, 0.42 * v, pan, 0.2 + j * 0.12, 0.8, 0.03);
    } else if (kind === "growl") {
      for (let j = 0; j < 7; j++) puff(74 + Math.random() * 26, 0.6, 0.9 * v, pan, j * 0.3, 3, 0.2);
      for (let j = 0; j < 26; j++) puff(150 + Math.random() * 60, 0.07, 0.6 * v * sin((j / 26) * 3.14), pan, j * 0.082, 4, 0.01);
      note(41, 2.3, 0.2 * v, 0.86, 0, pan, 0.4);
    } else if (kind === "tread") {
      puff(62 + Math.random() * 14, 0.42, 0.95 * v, pan, 0, 2, 0.01);
      puff(420, 0.22, 0.14 * v, pan, 0.03, 0.8, 0.02);
    } else if (kind === "wings") {
      for (let j = 0; j < 4; j++) puff(210 + j * 60, 0.5, 0.5 * v, pan, j * 0.26, 0.7, 0.18);
    } else if (kind === "inhale") {
      puff(900, 1.2, 0.5 * v, pan, 0, 0.6, 0.95);
      puff(260, 1.2, 0.5 * v, pan, 0, 1, 0.9);
    } else if (kind === "roar") {
      for (let j = 0; j < 5; j++) rasp(96 + j * 13, 1.5, 0.62 * v, pan, j * 0.05);
      note(52, 2.4, 0.3 * v, 0.7, 0, pan, 0.1);
      for (let j = 0; j < 11; j++) { puff(190 + Math.random() * 90, 0.55, 0.95 * v, pan, j * 0.23, 0.6, 0.14); puff(1300 + Math.random() * 900, 0.35, 0.34 * v, pan, j * 0.23, 0.5, 0.1); }
    } else if (kind === "deep") {
      note(58, 3, 0.2 * v, 0.72, 0, pan, 0.9);
      note(87, 2.6, 0.08 * v, 0.7, 0.5, pan, 0.8);
    } else if (kind === "swish") {
      puff(240, 0.8, 0.8 * v, pan, 0, 0.8, 0.12);
    } else if (kind === "chime")
      [293.66, 440, 587.33, 880].forEach((f, j) => { note(f, 3.4, 0.05 * v, 1, j * 0.16, pan, 0.2); note(f * 2.01, 2, 0.012 * v, 1, j * 0.16, -pan, 0.2); });
  }
  function level() {
    if (!meter) return 0;
    const v = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(v);
    return Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length);
  }
  return {
    toggle,
    update,
    event,
    creature,
    voice,
    inn,
    level,
    get area() {
      return area;
    },
    get enabled() {
      return enabled;
    },
  };
}
