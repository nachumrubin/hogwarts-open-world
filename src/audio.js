import { sheltered } from "./world/LineLand";
import { height, clamp, cos, sin, hypot, smooth, max } from "./land";
import { brookDistance } from "./world/VillageLand";
import { streamX } from "./world/layout";
import { openness } from "./world/SanctuaryLand";
import { gloom } from "./world/HollowLand";
import { tavern } from "./tavern";
import { canopy, wood as woodland } from "./world/WoodLand";
import { queue } from "./voices";
import { roomAt } from "./castle/Frame";
import { yearly, fullMoon } from "./season";
import { arch } from "./world/AlleyLand";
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
    rush,
    enabled = false,
    step = 0,
    next = 0,
    nextChirp = 0,
    nextRustle = 0, nextGroan = 0, nextClick = 0,
    foot = 0,
    listener,
    area = "";
  let meter, wrap;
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
      out = ctx.createGain(); wrap = ctx.createBiquadFilter(); wrap.type = "lowpass"; wrap.frequency.value = 20000;
      out.gain.value = 0;
      meter = ctx.createAnalyser();
      meter.fftSize = 1024;
      out
        .connect(wrap)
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
      rush = bed(1500, 0.45, "bandpass");
    }
    ctx.resume();
    enabled = !enabled;
    out.gain.setTargetAtTime(enabled ? 0.47 : 0, ctx.currentTime, 0.088);
    return enabled;
  }
  // ---- recorded voices
  const files = new Map();
  function recording(name) {
    let f = files.get(name);
    if (!f) {
      f = { used: 0, data: null };
      files.set(name, f);
      const url = globalThis.highlandSport?.[name + ".voice"] || import.meta.env.BASE_URL + "voices/" + name + ".mp3";
      fetch(url).then((r) => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).then((d) => { f.data = d; }).catch((e) => { console.warn("No voice for", name, e); f.failed = true; });
    }
    f.used = ctx.currentTime;
    return f;
  }
  const pending = [];
  function voices(p) {
    const t = ctx.currentTime;
    // With ear muffs on, everything comes from a long way off.
    wrap.frequency.setTargetAtTime(p.muffled ? 1500 : 20000, t, 0.25);
    for (const q of queue.splice(0)) if (hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 26) pending.push({ ...q, until: t + 3 });
    for (let i = pending.length - 1; i >= 0; i--) {
      const q = pending[i], f = recording(q.who);
      if (f.failed || t > q.until) { pending.splice(i, 1); continue; }
      if (!f.data) continue;
      pending.splice(i, 1);
      const d = hypot(q.x - p.x, q.y - p.y, q.z - p.z), src = ctx.createBufferSource(), g = ctx.createGain(), far = ctx.createBiquadFilter();
      src.buffer = f.data; far.type = "lowpass"; far.frequency.value = 9000 - 6500 * smooth(4, 24, d);
      g.gain.value = q.loud * 1.5 * (1 - smooth(6, 26, d)) / (1 + d * 0.12);
      src.connect(far).connect(g); route(g, panFor(p, q.x, q.z) * smooth(0.5, 5, d) * 0.8);
      src.start(t, q.start, q.long + 0.05);
    }
    // Only the last few speakers are kept ready.
    if (files.size > 9) { let old = null; for (const [n, f] of files) if (!f.loop && f.data && (!old || f.used < old[1].used)) old = [n, f]; if (old) files.delete(old[0]); }
  }
  // Many voices at once: a hall, a street, a class. They fade across their own seam.
  function murmur(name, long) {
    const vol = ctx.createGain(), tone = ctx.createBiquadFilter(); let at = 0, level = 0;
    vol.gain.value = 0; tone.type = "lowpass"; tone.frequency.value = 6000; vol.connect(tone).connect(out);
    return (v, soft = 6000) => {
      const t = ctx.currentTime;
      if (v < 0.004 && level < 0.004) return;
      level = v; vol.gain.setTargetAtTime(v, t, 0.7); tone.frequency.setTargetAtTime(soft, t, 0.5);
      const f = recording(name); f.loop = true;
      if (!f.data || t < at - 0.5) return;
      const s = ctx.createBufferSource(), g = ctx.createGain(), b = at < t - 1 ? t : at; s.buffer = f.data; s.connect(g).connect(vol);
      g.gain.setValueAtTime(0.0001, b); g.gain.linearRampToValueAtTime(1, b + 1); g.gain.setValueAtTime(1, b + long); g.gain.linearRampToValueAtTime(0.0001, b + long + 1);
      s.start(b); s.stop(b + long + 1); at = b + long;
    };
  }
  let hall, street, lesson, bird = 0, tune = 14, howl = 6;
  // What is always there: air, birds or the night, people if there are any, and now and then a little music.
  function surroundings(p, speed, sub) {
    const t = ctx.currentTime, h = p.hour, room = sub ? null : roomAt(p.x, p.y, p.z), light = h > 6 && h < 19.5, awake = h > 6.5 && h < 22.5 ? 1 : 0.18, winter = yearly.value.x, spring = yearly.value.w;
    hall ??= murmur("hall", 24); street ??= murmur("street", 24); lesson ??= murmur("class", 20);
    const name = room?.name ?? "", dv = hypot(p.x + 853, p.z + 70), dc = hypot(p.x + 262, p.z + 140, Math.max(0, p.y - 80)), under = Math.max(0, p.y - height(p.x, p.z));
    const taught = room?.pupils && name !== "Great Hall";
    hall((name === "Great Hall" ? 0.62 : name === "Entrance Hall" ? 0.2 : name === "Grand Staircase" ? 0.1 : 0) * awake, name === "Great Hall" ? 7000 : 900);
    lesson(sub ? 0 : (room ? (taught ? 0.2 : name ? 0.05 : 0) : 0.22 * smooth(120, 14, dc)) * awake, taught ? 5000 : 1600);
    // Heard from across the valley first as a hum, then as voices.
    const hub = sub ? 0 : p.ride ? 0 : p.z > 5150 ? (p.z > 5419 ? 0.05 + 0.4 * arch.open : 0.62) : sheltered(p.x, p.z) ? 0.42 : 0.3 * smooth(90, 25, hypot(p.x + 705, p.z - 5030));
    if (hub) street(hub * awake, p.z > 5419 ? 500 + 4200 * arch.open : sheltered(p.x, p.z) ? 2600 : 5200); else street(sub || room ? 0 : 0.5 * smooth(330, 25, dv) * smooth(140, 20, under) * awake, 700 + 6500 * smooth(150, 30, dv));
    const gust = 0.75 + 0.25 * sin(t * 0.43) + 0.2 * sin(t * 1.13 + 2);
    rush(sub || room ? (room ? 0.012 : 0) : p.fly ? (0.035 + speed * 0.0075) * gust : (0.03 + 0.03 * winter + 0.0006 * Math.min(60, Math.max(0, p.y - 20))) * gust, p.fly ? 900 + speed * 26 + 250 * gust : winter > 0.4 ? 2100 + 500 * gust : 1150 + 350 * gust);
    // The Highland burn is loud down in its gorge.
    burn ??= bed(1250, 0.5, "bandpass");
    burn(sub || room || p.z > 200 || p.z < -680 ? 0 : 0.17 * smooth(34, 3, Math.abs(p.x - streamX(p.z))) * smooth(26, 2, under), 1050 + 380 * smooth(9, 0, under));
    if (sub || room || p.z > 4500) return;
    if (t > bird) {
      const far = smooth(90, 5, under) * 0.7 + 0.3, pan = Math.random() * 1.8 - 0.9, quiet = p.weather === "Rain" ? 0.3 : 1;
      if (light && p.weather !== "Snow") {
        const kind = Math.random(), v = 0.02 * far * quiet * (1 - 0.6 * winter);
        if (kind < 0.35) { const f = 2300 + Math.random() * 1400, n = 3 + Math.floor(Math.random() * 6); for (let j = 0; j < n; j++) note(f * (j % 2 ? 1.12 : 1), 0.09, v, 0.82 + Math.random() * 0.4, j * 0.13, pan, 0.012); }
        else if (kind < 0.6) { const f = 1900 + Math.random() * 500; for (const [d, k, l] of [[0, 1, 0.16], [0.2, 1.26, 0.12], [0.36, 0.94, 0.26]]) note(f * k, l, v * 1.1, 0.96, d, pan, 0.03); }
        else if (kind < 0.75 && height(p.x, p.z) < 6) for (let j = 0; j < 3; j++) { rasp(900 - j * 40, 0.24, 0.09 * far, pan, j * 0.34); }
        else if (spring + yearly.value.y < 1.4 && kind < 0.85) { note(660, 0.24, v * 1.3, 0.99, 0, pan, 0.05); note(524, 0.36, v * 1.3, 0.98, 0.42, pan, 0.05); }
        else for (let j = 0; j < 14; j++) note(4200 + (j % 3) * 300, 0.05, v * 0.55, 1.1, j * 0.075, pan, 0.006);
      } else if (!light && winter < 0.4 && Math.random() < 0.7) for (let j = 0; j < 9; j++) note(4300, 0.035, 0.008 * far * quiet, 1, j * 0.085, pan, 0.006);
      bird = t + (light ? 1.4 : 2.4) + Math.random() * 3.6;
    }
    // A clock strikes the hour from the castle, softer the farther off.
    const o = Math.floor(h);
    if (o !== struckHour) { if (struckHour !== null && Math.abs(o - struckHour) <= 1) { const v = 0.12 * smooth(1300, 60, dc) + 0.012, n = o % 12 || 12; for (let j = 0; j < Math.min(n, 5); j++) for (const [k, g] of [[1, 1], [2, 0.5], [2.4, 0.35], [3, 0.2]]) note(164.8 * k, 3.4 / Math.sqrt(k), v * g, 0.998, j * 1.7, panFor(p, -262, -180) * 0.6, 0.006); } struckHour = o; }
    if (t > tune) { music(h, winter); tune = t + 34 + Math.random() * 30; }
    if (fullMoon() && (h > 20.5 || h < 5) && t > howl) { howl = t + 24 + Math.random() * 40; voice(p, { x: -930, y: 60, z: -330, far: true }, "howl"); }
  }
  let struckHour = null, burn = null;
  // A few quiet bars on a harp over a held chord. Written here as steps of a scale, never the same twice.
  function music(h, winter) {
    const night = h < 6 || h > 19.5, root = night ? 146.8 : winter > 0.4 ? 164.8 : 174.6, scale = night || winter > 0.4 ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 6, 7, 9, 11], pitch = (n) => root * 2 ** ((scale[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7)) / 12);
    const chords = [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8], [0, 2, 4]].slice(Math.random() < 0.5 ? 0 : 1); let step = 7 + Math.floor(Math.random() * 4);
    chords.forEach((c, b) => {
      const s = b * 3.6;
      for (const n of c) { note(pitch(n), 5, 0.02, 1, s, (n - 4) * 0.08, 1.6); note(pitch(n) * 1.003, 5, 0.013, 1, s, (4 - n) * 0.08, 1.8); }
      for (let j = 0; j < 6; j++) { if (Math.random() < 0.22) continue; step += [-2, -1, -1, 1, 1, 2, 3][Math.floor(Math.random() * 7)]; if (step > 14) step -= 4; if (step < 4) step += 3; const near = j % 2 ? step : c.map((n) => n + 7).reduce((a, n) => (Math.abs(n - step) < Math.abs(a - step) ? n : a)), at = s + j * 0.6 + Math.random() * 0.03; note(pitch(near), 1.9, 0.034, 1, at, 0.25, 0.006); note(pitch(near) * 2, 1, 0.011, 1, at, 0.25, 0.004); }
    });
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
      if (kind === "Stupefy" || kind === "Expelliarmus") { note(980, 0.34, 0.09, 0.25, 0.22, 0.1, 0.005); puff(2400, 0.3, 0.3, 0.1, 0.22, 0.7, 0.01); }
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
    voices(p);
    surroundings(p, speed, sub);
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
      sub ? 0.49 : p.fly ? 0.23 + speed * 0.02 : 0.22,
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
      sub ? 0 : pit * (0.32 + 0.089 * cos(t * 0.85)),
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
    if (!p.fly && !p.beak && !p.ride && p.y > 0 && speed > 1.2 && t > step) {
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
  // A bow on a string.
  function bowed(freq, d, gain, pan, delay) {
    if (gain < 0.002) return; const t = ctx.currentTime + delay, g = ctx.createGain(), tone = ctx.createBiquadFilter(), side = ctx.createStereoPanner(); tone.type = "lowpass"; tone.frequency.value = Math.min(7000, freq * 6); tone.Q.value = 1.5; side.pan.value = clamp(pan, -1, 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.03); g.gain.setTargetAtTime(gain * 0.75, t + 0.05, 0.08); g.gain.setTargetAtTime(0.0001, t + d * 0.86, 0.025); tone.connect(g).connect(side).connect(out);
    for (const k of [0.998, 1.003]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(freq * k * 0.985, t); o.frequency.linearRampToValueAtTime(freq * k, t + 0.035); o.connect(tone); o.start(t); o.stop(t + d + 0.15); }
  }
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
  // Plucked strings, one after another: a bright start that dies away.
  function strum(p, at, strings, loud = 1, gap = 0.02) {
    if (!enabled || ctx.state !== "running") return;
    const d = hypot(at.x - p.x, at.y - p.y, at.z - p.z), v = 0.075 * loud * smooth(62, 2.5, d), pan = panFor(p, at.x, at.z) * smooth(0.5, 7, d) * 0.8;
    if (v < 0.0008 || p.y < 0) return;
    strings.forEach((f, j) => { const s = j * gap; note(f, 0.85, v, 0.9995, s, pan, 0.003); note(f * 2.003, 0.42, v * 0.42, 0.9995, s, pan, 0.002); note(f * 3.01, 0.16, v * 0.2, 1, s, pan, 0.002); puff(f * 4, 0.03, v * 0.8, pan, s, 1.2, 0.002); });
  }
  function voice(p, pos, kind) {
    if (!enabled) return;
    const d = hypot(pos.x - p.x, pos.y - p.y, pos.z - p.z), pan = panFor(p, pos.x, pos.z) * smooth(0, 6, d);
    const v = smooth(kind === "squeak" ? 30 : 68, 4, d);
    if (v < 0.01 && !(pos.far && (d < 250 || kind === "howl"))) return;
    if (kind === "giggle") { const f = 520 + Math.random() * 260, n = 5 + Math.floor(Math.random() * 4); for (let j = 0; j < n; j++) { note(f * (1.12 - j * 0.035), 0.085, 0.07 * v, 0.8, j * 0.125, pan, 0.012); puff(f * 2.4, 0.07, 0.12 * v, pan, j * 0.125, 2, 0.01); } }
    else if (kind === "croak") { for (let j = 0; j < 7; j++) rasp(150 - j * 4, 0.035, 0.45 * v, pan, j * 0.045); }
    else if (kind === "whizz") { for (let j = 0; j < 9; j++) note(700 + j * 190, 0.13, 0.035 * v, 1.25, j * 0.1, pan, 0.02); puff(3200, 1, 0.1 * v, pan, 0, 1.2, 0.3); }
    else if (kind === "burst") { puff(150, 0.5, 0.75 * v, pan, 0, 0.6, 0.004); puff(900, 0.35, 0.4 * v, pan, 0, 0.5, 0.004); for (let j = 0; j < 16; j++) puff(3000 + Math.random() * 3000, 0.03, 0.2 * v, clamp(pan + Math.random() - 0.5, -1, 1), 0.25 + Math.random() * 0.9, 3, 0.002); }
    // The wall has opened, and there it all is.
    else if (kind === "wonder") {
      [0, 1.5, 3, 4.6].forEach((s, b) => { for (const [j, n] of [[0, 4, 7, 14], [5, 9, 12, 16], [2, 7, 11, 17], [0, 7, 12, 16]][b].entries()) { note(174.6 * 2 ** (n / 12), b === 3 ? 5 : 2.4, 0.045, 1, s, (j - 1.5) * 0.3, 0.7); note(174.9 * 2 ** ((n - 12) / 12), b === 3 ? 5 : 2.4, 0.03, 1, s, (1.5 - j) * 0.3, 0.7); } });
      [12, 16, 19, 24, 26, 28, 31, 36, 33, 31, 28, 31, 35, 38, 43, 40, 43, 48].forEach((n, j) => { const f = 349.2 * 2 ** ((n - 12) / 12), at = 0.35 + j * 0.26; note(f, 1.3, 0.05, 1, at, 0.6 * sin(j), 0.004); note(f * 3, 0.5, 0.012, 1, at, 0.6 * sin(j), 0.003); });
    }
    // A jig, one bar at a time.
    else if (kind === "jig") {
      const A = [[0, 2, 4, 7, 4, 2], [4, 5, 4, 2, 0, 2], [-1, 1, 3, 6, 3, 1], [4, 2, 1, 0, -1, 1]], B = [[7, 9, 11, 9, 7, 4], [5, 7, 9, 7, 5, 2], [6, 8, 10, 8, 6, 4], [7, 4, 2, 0, 0, null]], bars = [...A, ...A.slice(0, 3), [4, 3, 1, 0, 0, null], ...B, ...B], line = bars[pos.bar % 16], scale = [0, 2, 4, 5, 7, 9, 10];
      line.forEach((n, j) => { if (n === null) return; const f = 293.7 * 2 ** ((scale[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7)) / 12); bowed(f, 0.2, (j % 3 ? 0.05 : 0.075) * v, pan, j * 0.21); if (j % 3 === 0) bowed(146.8 * (line === bars[2] ? 0.891 : 1), 0.3, 0.03 * v, pan, j * 0.21); });
    }
    else if (kind === "sweep") puff(2600, 0.3, 0.11 * v, pan, 0, 0.6, 0.09);
    else if (kind === "chill") { for (const [j, f] of [311, 466, 622, 659].entries()) note(f, 2.6, 0.04 * v, 0.94, j * 0.16, clamp(pan + (j - 1.5) * 0.2, -1, 1), 0.9); puff(700, 2.2, 0.16 * v, pan, 0.1, 0.8, 0.9); }
    else if (kind === "plop") { puff(420, 0.13, 0.5 * v, pan, 0, 1.4, 0.004); puff(1900, 0.24, 0.16 * v, pan, 0.03, 0.7, 0.01); }
    else if (kind === "swallows") { for (let j = 0; j < 16; j++) note(3300 + Math.random() * 1500, 0.07, 0.03 * v, 0.8 + Math.random() * 0.5, j * 0.13 + Math.random() * 0.08, clamp(pan + Math.random() - 0.5, -1, 1), 0.008); }
    else if (kind === "stampede") {
      // Many hooves, near at first and then away over the hill.
      for (let j = 0; j < 46; j++) { const at = j * 0.062 + Math.random() * 0.05, k = v * (1 - j / 52); puff(90 + Math.random() * 70, 0.12, 0.62 * k, clamp(pan + (Math.random() - 0.5) * 0.6, -1, 1), at, 1.6, 0.005); if (j % 3 === 0) puff(700, 0.07, 0.13 * k, pan, at, 1, 0.004); }
    } else if (kind === "baa" || kind === "bleat") {
      const f = (kind === "baa" ? 270 : 350) + Math.random() * 80, n = kind === "baa" ? 11 : 8;
      for (let j = 0; j < n; j++) rasp(f * (1 + 0.06 * sin(j * 2.6)) * (1 - 0.012 * j), 0.075, 0.3 * v * sin(((j + 1) / (n + 1)) * 3.14), pan, j * 0.062);
    } else if (kind === "moo") {
      const f = 118 + Math.random() * 28; for (let j = 0; j < 14; j++) rasp(f * (1 + 0.16 * sin((j / 13) * 2.4)), 0.16, 0.42 * v * sin(((j + 1) / 15) * 3.14), pan, j * 0.095);
    } else if (kind === "bark") {
      for (const at of Math.random() < 0.5 ? [0] : [0, 0.42]) { rasp(240 + Math.random() * 60, 0.16, 0.5 * v, pan, at); puff(520, 0.14, 0.5 * v, pan, at, 1.2, 0.01); }
    } else if (kind === "flames") {
      puff(300, 1.5, 0.4 * v, pan, 0, 0.5, 0.3); for (let j = 0; j < 14; j++) puff(1300 + Math.random() * 2200, 0.035, 0.3 * v, clamp(pan + (Math.random() - 0.5) * 0.4, -1, 1), Math.random() * 1.6, 3, 0.003);
    } else if (kind === "poof") {
      puff(640, 0.3, 0.5 * v, pan, 0, 0.6, 0.02); [880, 1175, 1480, 1976].forEach((f, j) => note(f, 0.5, 0.03 * v, 1.06, 0.03 + j * 0.05, pan, 0.006));
    } else if (kind === "caw") {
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
    } else if (kind === "drip") {
      note(1500 + Math.random() * 900, 0.16, 0.16 * v, 1.5, 0, pan, 0.004); note(700, 0.3, 0.05 * v, 1.2, 0.03, pan, 0.01);
    } else if (kind === "creak") {
      const f = 210 + Math.random() * 160; for (let j = 0; j < 16; j++) rasp(f * (1 + 0.02 * j), 0.07, 0.16 * v * sin((j / 15) * 3.1), pan, j * (0.055 + 0.02 * Math.random()));
    } else if (kind === "chop") {
      for (let j = 0; j < 5; j++) { puff(520, 0.05, 0.4 * v, pan, j * 0.19, 1.6, 0.003); puff(2600, 0.03, 0.16 * v, pan, j * 0.19, 2, 0.002); }
    } else if (kind === "pour") {
      for (let j = 0; j < 14; j++) note(380 + j * 28 + Math.random() * 160, 0.09, 0.03 * v, 1.3, j * 0.09 + Math.random() * 0.03, pan, 0.01); puff(1500, 1.2, 0.07 * v, pan, 0, 0.7, 0.2);
    } else if (kind === "snip") {
      for (const at of [0, 0.24, 0.48]) { puff(4600, 0.05, 0.2 * v, pan, at, 3, 0.003); note(2900, 0.12, 0.012 * v, 1, at + 0.02, pan, 0.002); }
    } else if (kind === "scribble") {
      for (let j = 0; j < 11; j++) puff(3600 + Math.random() * 1800, 0.05 + Math.random() * 0.05, 0.12 * v, pan, j * 0.1 + Math.random() * 0.04, 2.2, 0.012);
    } else if (kind === "scratch") {
      for (let j = 0; j < 4; j++) { puff(1900 - j * 160, 0.34, 0.4 * v, pan, j * 0.4, 2.4, 0.03); rasp(320, 0.26, 0.12 * v, pan, j * 0.4); }
    } else if (kind === "thud") {
      for (const at of [0, 0.62]) { note(62, 0.4, 0.5 * v, 0.6, at, pan, 0.006); puff(170, 0.2, 0.6 * v, pan, at, 1.5, 0.006); }
    } else if (kind === "howl") {
      // One long rising call, held, and let fall.
      const w = pos.far ? 0.05 + 0.16 * smooth(900, 40, d) : 0.24 * v, f = 250 + Math.random() * 60;
      for (const [k, g] of [[1, 1], [2, 0.42], [3, 0.2], [4.02, 0.07]]) { note(f * k, 0.9, w * g, 1.75, 0, pan, 0.3); note(f * 1.75 * k, 2.5, w * g, 0.96, 0.62, pan, 0.3); note(f * 1.68 * k, 1.5, w * g * 0.8, 0.55, 2.7, pan, 0.3); }
      puff(f * 3.4, 3.4, w * 0.5, pan, 0.2, 5, 0.6);
    } else if (kind === "snarl") {
      for (let j = 0; j < 5; j++) rasp(78 + j * 9, 1.1, 0.5 * v, pan, j * 0.09); for (let j = 0; j < 16; j++) puff(130 + Math.random() * 70, 0.08, 0.7 * v, pan, j * 0.07, 3, 0.01);
    } else if (kind === "whistle") {
      // Three pipes, a little out of tune, in a rush of steam: one short call and one long.
      const w = Math.max(v, 0.5 * smooth(500, 60, d));
      for (const [at, l] of [[0, 0.34], [0.55, 1.5]]) { for (const [f, g] of [[587, 1], [742, 0.8], [884, 0.65], [1770, 0.2]]) { note(f * 0.985, l, 0.075 * g * w, 1.015, at, pan, 0.06); note(f, l, 0.05 * g * w, 1.012, at, pan, 0.08); } puff(2400, l, 0.3 * w, pan, at, 0.6, 0.05); }
    } else if (kind === "steam") {
      puff(3100, 1.6, 0.34 * v, pan, 0, 0.5, 0.25); puff(900, 0.9, 0.3 * v, pan, 0, 0.6, 0.02);
    } else if (kind === "chime") {
      for (const [f, at] of [[659, 0], [523, 0.42], [392, 0.84]]) { note(f, 0.9, 0.05, 1, at, pan, 0.01); note(f * 2, 0.6, 0.014, 1, at, pan, 0.01); }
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
    } else if (kind === "cluck") {
      for (let j = 0; j < 4; j++) rasp(520 + Math.random() * 160 + (j === 3 ? 240 : 0), j === 3 ? 0.2 : 0.06, 0.32 * v, pan, j * 0.17);
    } else if (kind === "gnome") {
      for (let j = 0; j < 3; j++) rasp(640 - j * 90 + Math.random() * 60, 0.1, 0.3 * v, pan, j * 0.13);
    } else if (kind === "honk") {
      // Geese carry a long way, and answer each other.
      const w = pos.far ? 0.42 * smooth(260, 60, d) : (pos.soft ? 0.4 : 1) * v, n = pos.soft ? 1 : 2 + Math.floor(Math.random() * 3);
      for (let j = 0; j < n; j++) { const f = 300 + Math.random() * 90; rasp(f, 0.13, 0.5 * w, pan, j * 0.31); rasp(f * 1.42, 0.17, 0.62 * w, pan, j * 0.31 + 0.11); }
      if (!pos.far && !pos.soft) for (let j = 0; j < 12; j++) puff(360 + Math.random() * 200, 0.16, 0.42 * v, pan, 0.2 + j * 0.12, 0.8, 0.03);
    } else if (kind === "rail") {
      rasp(190 + Math.random() * 60, 0.05, 0.1 * v, pan, 0); puff(420, 0.09, 0.34 * v, pan, 0, 1.4, 0.004); note(1250 + Math.random() * 240, 0.12, 0.012 * v, 0.6, 0.01, pan, 0.003);
    } else if (kind === "stones") {
      // Three hundred bricks, each finding its place.
      for (let j = 0; j < 46; j++) { const at = 0.25 + 2.7 * (j / 46) ** 0.85 + Math.random() * 0.06, g = Math.sin(Math.min(1, (j + 4) / 46) * 3.1); puff(620 + Math.random() * 900, 0.05, 0.34 * v * (0.3 + g), pan, at, 2.4, 0.003); if (j % 3 === 0) { rasp(130 + Math.random() * 90, 0.16, 0.16 * v * (0.3 + g), pan, at); note(150 + Math.random() * 60, 0.1, 0.1 * v, 0.5, at, pan, 0.004); } }
      puff(150, 2.6, 0.5 * v, pan, 0.4, 0.9, 0.5);
    } else if (kind === "splash") {
      puff(1400, 1.1, 0.9 * v, pan, 0, 0.7, 0.05); puff(420, 1.4, 0.7 * v, pan, 0.05, 0.8, 0.06);
    } else if (kind === "growl") {
      for (let j = 0; j < 7; j++) puff(74 + Math.random() * 26, 0.6, 0.9 * v, pan, j * 0.3, 3, 0.2);
      for (let j = 0; j < 26; j++) puff(150 + Math.random() * 60, 0.07, 0.6 * v * sin((j / 26) * 3.14), pan, j * 0.082, 4, 0.01);
      note(41, 2.3, 0.2 * v, 0.86, 0, pan, 0.4);
    } else if (kind === "slither") {
      for (let j = 0; j < 9; j++) puff(500 + Math.random() * 900, 0.16, 0.16 * v, pan, j * 0.1 + Math.random() * 0.05, 1.4, 0.06); rasp(70, 0.7, 0.1 * v, pan, 0.1);
    } else if (kind === "flutter") {
      const f = 1500 + Math.random() * 900; for (let j = 0; j < 12; j++) puff(f, 0.035, 0.14 * v * sin(((j + 1) / 13) * 3.14), pan, j * 0.043, 1.2, 0.008); note(3200 + Math.random() * 1500, 0.2, 0.008 * v, 1, 0.1 + Math.random() * 0.3, pan, 0.003);
    } else if (kind === "grind") {
      for (let j = 0; j < 5; j++) puff(150 + Math.random() * 110, 0.16, 0.55 * v, pan, j * 0.075, 1.8, 0.03); puff(900, 0.4, 0.1 * v, pan, 0, 0.8, 0.05);
    } else if (kind === "crash") {
      puff(140, 0.6, 1.2 * v, pan, 0, 0.8, 0.004); puff(1300, 0.35, 0.6 * v, pan, 0, 0.6, 0.004); note(58, 0.5, 0.5 * v, 0.5, 0, pan, 0.005); for (let j = 0; j < 18; j++) puff(400 + Math.random() * 1600, 0.06, 0.4 * v * (1 - j / 20), clamp(pan + Math.random() * 0.6 - 0.3, -1, 1), 0.1 + j * 0.05 + Math.random() * 0.05, 1.6, 0.004);
    } else if (kind === "won") {
      for (const [j, f] of [523, 659, 784, 1047].entries()) { note(f, 1.1, 0.07 * v, 1, j * 0.09, pan, 0.006); note(f * 2, 0.7, 0.02 * v, 1, j * 0.09, pan, 0.006); }
    } else if (kind === "hound") {
      // Something the size of a cart, with three throats.
      for (const [at, f] of [[0, 104], [0.28, 82], [0.62, 122]]) { rasp(f + Math.random() * 14, 0.24, 0.62 * v, pan, at); rasp(f * 1.52, 0.18, 0.24 * v, pan, at + 0.01); puff(300, 0.22, 0.8 * v, pan, at, 1.1, 0.01); }
    } else if (kind === "snore") {
      for (let j = 0; j < 14; j++) puff(120 + 40 * sin(j * 0.22), 0.1, 0.34 * v * sin(((j + 1) / 15) * 3.14), pan, j * 0.085, 3, 0.02);
      puff(480, 1.5, 0.16 * v, pan, 1.75, 0.6, 0.5);
    } else if (kind === "harp") {
      // An old slow air, a little different every time.
      const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; let step = 4 + Math.floor(Math.random() * 3);
      for (let b = 0; b < 4; b++) {
        const root = [0, 9, 5, 7][b]; for (const [j, n] of [0, 7, 12].entries()) note(130.8 * 2 ** ((root + n) / 12), 2.8, 0.05 * v, 0.999, b * 1.6 + j * 0.07, pan, 0.006);
        for (let j = 0; j < 4; j++) { if (j === 3 && Math.random() < 0.4) continue; step = Math.max(1, Math.min(10, step + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); const f = 261.6 * 2 ** (scale[step] / 12); note(f, 1.9, 0.06 * v, 0.9995, b * 1.6 + 0.2 + j * 0.36, pan, 0.004); note(f * 2.003, 0.8, 0.016 * v, 1, b * 1.6 + 0.2 + j * 0.36, pan, 0.003); }
      }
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
  return { strum,
    toggle,
    update,
    event,
    creature,
    voice,
    inn,
    level,
    get voices() { return [...files].map(([n, f]) => [n, !!f.data, !!f.failed]); },
    get area() {
      return area;
    },
    get enabled() {
      return enabled;
    },
  };
}
