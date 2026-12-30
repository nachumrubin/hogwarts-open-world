// One room of the castle: its masonry, lights, windows and anything in it that moves.
import * as T from "three";
import { Mason } from "./Mason";
import { SCALE, interior, flames } from "./Stone";
import { serve } from "./Served";

export const WARM = [1, 0.6, 0.28], FIRE = [1, 0.46, 0.16], PALE = [1, 0.8, 0.55];
// Firelight as the eye sees it once it has grown used to it: less orange.
const CLEAR = [1, 0.68, 0.385];
export const list = [];
export class Room {
  // `sees`: rooms that may be in view from here. `open`: the grounds can be seen too.
  constructor(name, { place, lo, hi, round, sees = [], open = null, gloom = [0.085, 0.062, 0.045] }) {
    Object.assign(this, { name, place, sees, open, gloom, lo: new T.Vector3(...lo), hi: new T.Vector3(...hi) });
    if (round) this.round = new T.Vector4(...round, 1);
    this.lamps = []; this.panes = []; this.fires = []; this.extras = []; this.updates = [];
    this.m = new Mason(SCALE);
    list.push(this);
  }
  lamp(x, y, z, power = 6, colour = this.finished ? CLEAR : WARM) { this.lamps.push([x, y, z, power, colour]); return this; }
  flame(x, y, z, size = 0.16, power = 0, colour) { this.fires.push({ x, y, z, size }); if (power) this.lamp(x, y, z, power, colour); return this; }
  candle(x, y, z, lift = 0, size = 0.075) { this.fires.push({ x, y, z, size, lift, candle: true }); return this; }
  // Daylight from a window, felt from a point a little inside it.
  sun(x, y, z, power = 8) { this.panes.push([x, y, z, power]); return this; }
  lit(x, y, z) {
    const c = [...this.gloom, 0.05], d = [0, 0, 0];
    let all = 0.12;
    const feel = (X, Y, Z, power, soft) => {
      const a = X - x, b = Y - y, e = Z - z, q = a * a + b * b + e * e; if (this.finished ? q > power * 15 : this.many && q > power * 45) return 0; const v = (power / (soft + q * 1.15)) * (this.between ? this.between(X, Y, Z, x, y, z) : 1), l = Math.sqrt(q) + 0.2;
      d[0] += (a / l) * v; d[1] += (b / l) * v; d[2] += (e / l) * v;
      all += v;
      return v;
    };
    for (const [X, Y, Z, power, colour] of this.lamps) { const v = feel(X, Y, Z, power, this.finished ? 0.75 : 1.6); for (let i = 0; i < 3; i++) c[i] += colour[i] * v; }
    for (const [X, Y, Z, power] of this.panes) c[3] += feel(X, Y, Z, power, 5);
    return { c, d: d.map((v) => v / all) };
  }
  raise() {
    const mats = (this.mats = interior(this)), group = (this.group = new T.Group());
    group.name = this.name;
    group.add(this.m.build(mats), ...flames(this.fires), ...this.extras);
    for (const [kind, spots] of Object.entries(this.m.stands ?? {})) serve(this, kind, spots);
    this.m = null;
    return group;
  }
}
