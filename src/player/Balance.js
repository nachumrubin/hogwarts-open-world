// Staying on a broom. Gentle flying never upsets it. Wrenching it about at full speed does: it
// begins to shake, and if you do not ease off it rolls over and drops before you catch it.
const { abs, max, min, exp, sin, PI } = Math;
const LONG = 1.5;
export function balance() {
  const s = { strain: 0, wobble: 0, left: 0, rest: 0, side: 1, roll: 0, warned: false, grip: 1 };
  s.fall = (side = 1) => { if (s.left > 0 || s.rest > 0) return false; Object.assign(s, { left: LONG, side: side < 0 ? -1 : 1, strain: 0.5 }); return true; };
  s.clear = () => Object.assign(s, { strain: 0, wobble: 0, left: 0, rest: 0, roll: 0, grip: 1 });
  // turn: how fast it swings round, in radians a second. heave: how hard it climbs or drops.
  s.update = (dt, t, { speed, turn, heave }) => {
    if (dt <= 0) return null;
    let news = null;
    s.rest = max(0, s.rest - dt);
    if (s.left > 0) {
      s.left = max(0, s.left - dt);
      const k = 1 - s.left / LONG, e = k * k * (3 - 2 * k);
      s.roll = s.side * (2 * PI * e + 0.35 * sin(k * PI * 5) * (1 - k)); s.grip = 0.12 + 0.88 * max(0, k - 0.72) / 0.28; s.wobble = 1 - k;
      if (!s.left) { Object.assign(s, { roll: 0, grip: 1, strain: 0, rest: 4, warned: false }); news = "caught"; }
      return news;
    }
    const pull = min(2.6, abs(turn) * abs(speed) / 30), load = max(0, pull ** 1.6 - 0.22) + max(0, abs(heave) - 20) / 28;
    s.strain = max(0, min(1.05, s.strain + dt * (load * 1.22 - 0.56)));
    if (s.rest) s.strain = min(s.strain, 0.4);
    const w = max(0, (s.strain - 0.42) / 0.58); s.wobble += (w - s.wobble) * (1 - exp(-dt * 8));
    s.roll = s.wobble * (0.3 * sin(t * 17) + 0.16 * sin(t * 29 + 1)); s.grip = 1;
    if (s.strain > 0.5 && !s.warned) { s.warned = true; news = "wobble"; }
    if (s.strain < 0.15) s.warned = false;
    if (s.strain >= 1) { s.fall(turn || 1); news = "fall"; }
    return news;
  };
  return s;
}
