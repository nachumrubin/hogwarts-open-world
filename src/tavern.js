// An evening at the inn, heard through its walls: a fiddle, a whistle, a drum,
// talk, laughter and mugs. The tunes were written for this game.
const { max } = Math;
const STEP = { C: -2, D: 0, E: 2, F: 4, G: 5, A: 7, B: 9, c: 10, d: 12, e: 14, f: 16, g: 17, a: 19 };
const TUNES = [
  ["DFA dAF GBG FAF EGE CEG FDF A-G DFA dAF GBd cAG FAG FEC D-D D--", "DGCDDGAD", "d-f edc BGB d-B c-e dcA GEG A-- d-f edc BcB AGF GBG ECE D-D D--", "DGCADGAD"],
  ["ABc e-d cAc B-G ABc d-e dBG A-- ABc e-d cde g-e dcB GAB A-A A--", "AGAGACGA", "a-g e-d cde g-- e-d BAG AGE G-- a-g e-d ceg a-g edB GAB A-A A--", "ACGCACGA"],
];
// Everything is placed at a given moment, so it can be written ahead of time.
export function tavern(ctx, out) {
  const wall = ctx.createBiquadFilter(), room = ctx.createGain(), pan = ctx.createStereoPanner(), any = Math.random;
  wall.type = "lowpass";
  wall.Q.value = 0.4;
  room.gain.value = 0;
  wall.connect(room).connect(pan).connect(out);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), pcm = hiss.getChannelData(0);
  for (let i = 0; i < pcm.length; i++) pcm[i] = any() * 2 - 1;
  function shape(t, d, v, attack, target = wall) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(target);
    return g;
  }
  function tone(t, d, f, v, type = "sine", attack = 0.012, glide = 1, target) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (glide !== 1) o.frequency.exponentialRampToValueAtTime(f * glide, t + d);
    o.connect(shape(t, d, v, attack, target));
    o.start(t);
    o.stop(t + d + 0.02);
    return o;
  }
  function brush(t, d, f, v, Q = 1) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
    s.buffer = hiss;
    b.type = "bandpass";
    b.frequency.value = f;
    b.Q.value = Q;
    s.connect(b).connect(shape(t, d, v, 0.006));
    s.start(t, any() * 1.5, d + 0.02);
  }
  // Wood and strings: a bowed note with a little shake once it has settled.
  const belly = ctx.createBiquadFilter();
  belly.type = "peaking";
  belly.frequency.value = 1100;
  belly.gain.value = 5;
  belly.connect(wall);
  function bow(t, d, f, v) {
    const o = tone(t, d, f, v, "sawtooth", 0.035, 1, belly);
    tone(t, d, f * 1.004, v * 0.5, "sawtooth", 0.045, 1, belly);
    if (d > 0.3) { const l = ctx.createOscillator(), deep = ctx.createGain(); l.frequency.value = 5.6; deep.gain.value = f * 0.007; l.connect(deep).connect(o.frequency); l.start(t + 0.12); l.stop(t + d); }
  }
  // One syllable: a buzzing throat through two openings of the mouth.
  function say(t, d, f, v, [one, two], glide = 0.92) {
    for (const [at, k] of [[one, 1], [two, 0.5]]) {
      const b = ctx.createBiquadFilter();
      b.type = "bandpass";
      b.frequency.value = at;
      b.Q.value = 5;
      b.connect(wall);
      tone(t, d, f, v * k, "sawtooth", d * 0.3, glide, b);
    }
  }
  const VOWELS = [[700, 1150], [480, 1750], [340, 2100], [520, 920], [390, 900], [620, 1500]];
  const PEOPLE = [108, 124, 143, 188, 214, 236];
  function phrase(t, v) {
    const f = PEOPLE[Math.floor(any() * PEOPLE.length)], n = 3 + Math.floor(any() * 8), pace = 0.13 + any() * 0.06;
    for (let i = 0; i < n; i++) { if (any() < 0.12) continue; say(t + i * pace, pace * (0.8 + any() * 0.5), f * (1.12 - (0.2 * i) / n + any() * 0.14), v * (0.6 + any() * 0.6), VOWELS[Math.floor(any() * 6)]); }
    return n * pace;
  }
  function laugh(t, v) {
    const f = PEOPLE[Math.floor(any() * PEOPLE.length)] * 1.5, n = 4 + Math.floor(any() * 5);
    for (let i = 0; i < n; i++) { const at = t + i * (0.17 + i * 0.006); say(at, 0.13, f * (1.15 - i * 0.05), v * (1 - i * 0.08), VOWELS[0], 0.82); brush(at, 0.07, 1500, v * 0.35, 0.8); }
  }
  function cheer(t) {
    for (let i = 0; i < 7; i++) say(t + any() * 0.25, 0.6 + any() * 0.5, PEOPLE[i % 6] * 1.55, 0.22, [650, 1600], 0.8);
    for (let i = 0; i < 60; i++) { const q = any(); brush(t + 0.2 + q * 3, 0.035, 1100 + any() * 900, 0.4 * (1 - q * 0.8), 1.2); }
    for (let i = 0; i < 3; i++) laugh(t + 0.7 + any() * 1.6, 0.34);
  }
  const mugs = (t) => { for (let i = 0; i < 2 + any() * 3; i++) { const f = 1500 + any() * 1100; tone(t + i * 0.09, 0.22, f, 0.05, "sine", 0.003); tone(t + i * 0.09, 0.12, f * 2.6, 0.02, "sine", 0.003); } };

  let tune = 0, part = 0, slot = 0, beat = 0, talk = 0, joke = 0, clink = 0, playing = false, held = 0;
  const parsed = TUNES.map(([a, ra, b, rb]) => [a, a, b, b].map((s, i) => ({ notes: s.replaceAll(" ", ""), roots: i < 2 ? ra : rb })));
  const EIGHTH = 0.163, pitch = (c, up = 0) => 293.66 * 2 ** ((STEP[c] + up * 12) / 12);
  function play(t) {
    const { notes, roots } = parsed[tune][part], c = notes[slot], root = roots[Math.floor(slot / 6)], at = slot % 6, swing = t + (at % 3 === 1 ? 0.012 : 0);
    if (c !== "-") {
      let long = 1;
      while (notes[slot + long] === "-") long++;
      bow(swing, EIGHTH * long * 1.06, pitch(c), at % 3 ? 0.085 : 0.115);
      // The whistle joins for the repeats.
      if (part % 2) tone(swing, EIGHTH * long, pitch(c, 1), 0.06, "triangle", 0.02);
    }
    if (at % 3 === 0) { tone(t, 0.26, 92, at ? 0.34 : 0.5, "sine", 0.005, 0.6); tone(t, 0.3, pitch(root, -2), 0.2, "triangle", 0.008); brush(t, 0.05, 420, 0.35); }
    if (at % 3 === 2) { brush(t, 0.035, 900, 0.16); for (const k of [1, 1.498, 2]) tone(t, 0.2, pitch(root, -1) * k, 0.045, "triangle", 0.005); }
    // The whole room stamps along to the second half.
    if (part > 1 && at === 3) for (let i = 0; i < 4; i++) brush(t + any() * 0.03, 0.045, 700 + any() * 900, 0.3);
    if (++slot === notes.length) {
      slot = 0;
      if (++part === 4) { part = 0; if (held++ % 2) { tune = (tune + 1) % TUNES.length; cheer(t + 0.5); return t + 9 + any() * 6; } }
    }
    return t + EIGHTH;
  }
  return {
    // near runs from 0, out of earshot, to 1 on the doorstep.
    update(near, side, voices, music, ahead = 0.4) {
      const now = ctx.currentTime, until = now + ahead;
      room.gain.setTargetAtTime(near ** 1.5 * 2.7, now, 0.25);
      wall.frequency.setTargetAtTime(420 + 2300 * near ** 2.2, now, 0.3);
      pan.pan.setTargetAtTime(side, now, 0.2);
      if (near < 0.01) return;
      if (music && !playing) { slot = part = 0; beat = max(beat, now + 1); }
      playing = Boolean(music);
      // After a pause, start afresh instead of catching up.
      if (beat < now - 0.3) beat = now + 0.1;
      while (playing && beat < until) beat = play(max(beat, now));
      if (talk < now - 1) talk = joke = clink = now;
      while (talk < until) { if (voices > 0.03) phrase(max(talk, now), 0.24 * (0.5 + 0.5 * voices)); talk += (0.16 + any() * 0.5) / (0.2 + 0.8 * voices); }
      if (joke < until) { if (voices > 0.4) for (let i = 0, n = 1 + any() * 3; i < n; i++) laugh(max(joke, now) + any() * 0.5, 0.38); joke += 5 + any() * 9; }
      if (clink < until) { if (voices > 0.1) mugs(max(clink, now)); clink += 2.5 + any() * 6; }
    },
  };
}
