import { plainly } from "./light";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fieldTeams } from "./roster";
import { scene, clock, camera } from "./kit";
import { cos, sin, PI, clamp, hypot, abs, smooth, mix } from "./land";
import { houses, loadRider } from "./skyLife";
import { loadPeople } from "./students";
import { loadPlayers } from "./player/Rider";
import { fillStands, unpack } from "./supporters";
import { group, halo, V } from "./sculpt";
import { wingBeat } from "./quidditch";
import { $ } from "./hud";

const ends = [-1, 1];
const goal = (lane, sign) =>
  V(lane * 5.96, 13.66 + (lane === 0 ? 3.92 : -1.19 * lane), 43.54 * sign);
const reach = (t, at, width = 0.6) => smooth(width, 0, abs(t - at));
function guard(t, sign) {
  return V(sin(t * 2) * 3, 12.25 + sin(t), sign * 40.4);
}

// Plan complete possessions so seeking, changing cameras and travelling away
// never reroll a result. The clock can skip any number of frames.
function fixture(cycle, kickoff) {
  let seed = 111 + cycle * 199;
  const roll = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const race = [0, 0],
    scores = [0, 0],
    plays = [];
  const deck = [
    "fast break",
    "knockoff",
    "switchback",
    "fumble",
    "wide shot",
    "interception",
    "crossing",
    "give and go",
  ];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const plan = cycle
    ? [...deck, ...deck.slice(0, Math.floor(roll() * 4))]
    : [
        "crossing",
        "switchback",
        "fumble",
        "knockoff",
        "fast break",
        "wide shot",
        "interception",
        "give and go",
      ];
  let start = 0,
    team = cycle % 2;
  for (const [n, kind] of plan.entries()) {
    const opening = cycle === 0 && n < 2;
    const duration =
      cycle === 0
        ? [14, 14, 15, 16, 11, 12, 16, 14][n]
        : (kind === "fast break"
            ? 10
            : kind === "knockoff" || kind === "interception"
              ? 16
              : 14) +
          roll() * 2 -
          1;
    const finish = duration - 2.6;
    const impact = kind === "knockoff" || kind === "fumble";
    const counter = kind === "knockoff" || kind === "interception";
    const shooter = counter ? 1 - team : team;
    const sign = ends[shooter];
    const lane = Math.floor(roll() * 3) - 1;
    const first = 0,
      second = roll() < 0.5 ? 1 : 2,
      third = 3 - second;
    const sequence =
      kind === "fast break"
        ? [first, third]
        : kind === "give and go"
          ? [first, second, first, third]
          : counter
            ? [first, second, third, first]
            : [first, second, third];
    const times =
      sequence.length === 2
        ? [finish * 0.38, finish - 1.14]
        : sequence.length === 4
          ? [1.66, finish * 0.4, finish * 0.67, finish - 1.14]
          : [
              opening ? 2.35 : finish * (0.16 + roll() * 0.1),
              opening ? 6.28 : finish * (0.49 + roll() * 0.11),
              finish - 1.14,
            ];
    const passes = sequence.map((k, j) => {
      const shot = j === sequence.length - 1;
      const lost = impact && j === 1;
      const flight = lost ? 1.08 : shot ? 1.14 : 0.78 + roll() * 0.52;
      return {
        team: counter && j >= 2 ? shooter : team,
        k,
        time: times[j],
        flight,
        shot,
        lost,
        arc: lost
          ? 0
          : shot
            ? 1.35
            : kind === "switchback"
              ? 4.8
              : 1 + roll() * 2.1,
      };
    });
    const release = kickoff + start + finish - 1.14;
    const reaction = 0.1 + roll() * 0.36;
    const from = guard(release + reaction, sign);
    const target = goal(lane, sign);
    const miss = kind === "wide shot";
    if (miss) target.x += lane === 1 ? 3.1 : -3.1;
    const span = from.distanceTo(target),
      range = (1.14 - reaction) * (5.3 + roll() * 2);
    const save = !miss && span <= range + 0.52;
    const stop = save
      ? target.clone()
      : from.lerp(target, Math.min(0.91, range / span));
    if (save) stop.z -= sign * 2.5;
    const before = scores.slice();
    if (!miss && !save) scores[shooter] += 10;
    for (const i of [0, 1])
      race[i] += roll() + (shooter === i && !save && !miss ? 0.12 : 0);
    const winner = Number(race[1] > race[0]);
    plays.push({
      cycle,
      n,
      kind,
      team,
      shooter,
      sign,
      lane,
      passes,
      impact,
      counter,
      save,
      miss,
      stop,
      target,
      start,
      duration,
      finish,
      reaction,
      winner,
      lead: clamp((race[0] - race[1]) * 0.75, -1, 1),
      width: 8 + roll() * 5,
      lift: roll() * 4 - 2,
      bend: (roll() - 0.5) * 12,
      beater: roll() < 0.5 ? 4 : 5,
      before,
      after: scores.slice(),
    });
    team = 1 - shooter;
    start += duration;
  }
  return {
    cycle,
    kickoff,
    plays,
    catchAt: start - 2.6,
    end: kickoff + start + 5,
  };
}
let schedule = fixture(0, 0);
export function playAt(t) {
  if (t < schedule.kickoff) schedule = fixture(0, 0);
  while (t >= schedule.end)
    schedule = fixture(schedule.cycle + 1, schedule.end);
  const local = t - schedule.kickoff,
    catchAt = schedule.catchAt;
  const play =
    schedule.plays.find((p) => local < p.start + p.duration) ??
    schedule.plays.at(-1);
  const elapsed = local - play.start;
  const scores = (
    elapsed + 1e-9 < play.finish ? play.before : play.after
  ).slice();
  const caught = local >= catchAt;
  if (caught) scores[play.winner] += 150;
  return { ...play, elapsed, scores, caught, local, catchAt };
}

function loadAssets() {
  const loader = new GLTFLoader(new T.LoadingManager());
  return Promise.all([
    ...["stadium", "quaffle", "bludger", "snitch"].map(async (name) => {
      const path = name + ".glb";
      const url = globalThis.highlandSport?.[path] || import.meta.env.BASE_URL + "quidditch/" + path;
      return (await loader.loadAsync(url)).scene;
    }),
    loadRider(),
    loadPlayers(),
    loadPeople().then(async (create) => { await unpack(create); return create; }),
  ]);
}

function setup(pitch, [stadium, quaffle, iron, snitch, template, players, people]) {
  stadium.rotation.y = -PI / 2;
  stadium.traverse((o) => { if (o.isMesh) setTimeout(() => plainly(o, 55000, 0.01), 9000); });
  pitch.add(stadium, quaffle, snitch);
  const squads = fieldTeams(pitch, template, players);
  const bludgers = ends.map(() => {
    const b = iron.clone();
    pitch.add(b);
    return b;
  });
  halo(snitch, 0, 0, 0, 0xffcc67, 0.22);
  const beat = wingBeat(snitch);
  const tail = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(42), 3);
  tail.setAttribute("position", points);
  const track = new T.Line(
    tail,
    new T.LineBasicMaterial({
      color: 0xffce82,
      transparent: true,
      opacity: 0.54,
    }),
  );
  track.frustumCulled = false;
  pitch.add(track);
  pitch.updateMatrixWorld();
  return {
    supporters: fillStands(pitch, people, houses),
    squads,
    quaffle,
    snitch,
    bludgers,
    beat,
    points,
    track,
    stadium,
  };
}

function formation(k, i, play, e) {
  const { team, shooter, finish, passes, duration, kind } = play;
  const q = clamp(e / (finish - 1)),
    pulse = sin(PI * q);
  const turn = play.counter ? smooth(passes[1].time, passes[2].time, e) : 0;
  const attack = i === team ? 1 - turn : turn;
  const lane = (k - 1) * (2 * attack - 1);
  const z = -30 + 61 * q - 3.6 * abs(lane) + (1 - attack) * 6;
  const sweep = kind === "switchback" ? cos(2 * PI * q) : 1;
  const pos = V(
    lane * mix(10, play.width, pulse) * sweep +
      4.5 * sin(2 * PI * q + (lane + 1) * 2) +
      (1 - attack) * 4.38 +
      play.bend * pulse,
    11 +
      3.5 * cos(q * 2 * PI + (lane + 1) * 1.4) +
      (1 - attack) * 1.66 +
      play.lift * pulse,
    ends[team] * mix(z, -z, turn),
  );
  const reset = smooth(finish, duration, e);
  if (reset > 0) {
    const next = k - 1,
      l = i !== shooter ? next : -next;
    pos.lerp(
      V(
        l * 10 + 4.5 * sin((l + 1) * 2) + (i === shooter ? 4.38 : 0),
        11 + 3.5 * cos((l + 1) * 1.4) + (i === shooter ? 1.66 : 0),
        -ends[shooter] * (-30 - 3.6 * abs(l) + (i === shooter ? 6 : 0)),
      ),
      reset,
    );
    pos.x += sin(reset * PI) * 7 * ends[i];
  }
  return pos;
}
function chaser(r, i, k, play, e) {
  const { passes, team, finish, duration } = play;
  const reset = smooth(finish, duration, e);
  const lost = passes[1],
    age = e - lost.time;
  const turn = play.counter ? smooth(lost.time, passes[2].time, e) : 0;
  const sign = e < lost.time + lost.flight ? ends[team] : play.sign;
  const pos = r.root.position.copy(formation(k, i, play, e));
  const victim = play.impact && i === team && k === lost.k;
  const catchTime = lost.time + lost.flight;
  if (
    (play.impact || play.counter) &&
    passes[2].team === i &&
    passes[2].k === k
  ) {
    // A teammate dives for a fumble. A defender can get there first on a turnover.
    const catchPoint = formation(lost.k, team, play, lost.time).add(
      V(2 * ends[i], play.impact ? -5.45 : 1.2, 4 * ends[team]),
    );
    pos.lerp(
      catchPoint,
      smooth(-1.9, 0, e - catchTime) * smooth(2, 0, e - catchTime),
    );
  }
  r.root.rotation.set(
    -0.08 * sin(e * 1.1 + k),
    (team === 0 ? PI : 0) + 0.29 * cos(e * 0.616 + k * 2) + PI * (turn + reset),
    sin(e * 1.3 + k) * 0.32 + 0.45 * sin(reset * PI) + 0.48 * sin(turn * PI),
    "YXZ",
  );
  // A rider may receive the return pass in a give-and-go.
  const j = passes.findIndex(
    (p) => p.team === i && p.k === k && e < p.time + 0.73,
  );
  const pass = passes[j];
  const aim = pass
    ? (pass.shot
        ? clamp((play.target.x - pos.x) / 12, -1, 1)
        : Math.sign(passes[j + 1].k - k)) * sign
    : 0;
  if (pass && !pass.lost)
    r.root.rotation.y += aim * 0.48 * reach(e, pass.time, 0.83);
  const prev = passes[j - 1];
  const motion = pass
    ? {
        release: pass.lost ? (age <= 0 ? -5 : 1) : e - pass.time,
        receive: prev ? e - prev.time - prev.flight : e,
        shot: pass.shot,
        aim,
      }
    : {
        release: -5,
        receive: k === 0 && i !== play.shooter ? e - duration : -1,
      };
  const stun = victim ? smooth(0, 0.16, age) * smooth(1.2, 0.21, age) : 0;
  const fall =
    victim && play.kind === "knockoff"
      ? smooth(0, 1.43, age) * smooth(3.72, 1.56, age)
      : 0;
  r.body.position.set(
    ends[i] * fall * 1.35,
    -Math.min(6.6, pos.y - 1.35) * fall,
    -0.32 * fall,
  );
  r.body.rotation.set(
    0.84 * fall - 0.32 * stun,
    0.36 * fall,
    ends[i] * (1.27 * fall + 0.49 * stun),
  );
  r.broom.position.set(-ends[i] * 1.45 * fall, -0.58 * fall, 1.9 * fall);
  r.broom.rotation.set(
    -0.33 * fall,
    0.34 + ends[i] * fall * 1.55,
    -0.72 * fall,
  );
  r.pose(e + k, { ...motion, fall }, aim + 0.25 * stun);
}

function socket(pitch, node, offset = V()) {
  return pitch.worldToLocal(node.localToWorld(offset));
}

// Sample skinned contact points once for every free flight. A held ball
// still follows its carrier's live wrist between release and reception.
function pathFor(play, squads, pitch) {
  const { passes, sign, shooter, save, finish, duration } = play;
  const hand = (pass, e) => {
    const r = squads[pass.team][pass.k];
    chaser(r, pass.team, pass.k, play, e);
    return socket(pitch, r.contact);
  };
  const target = play.target.clone();
  if (save) target.z -= sign * 2.5;
  const legs = passes.map((p, j) => ({
    a: hand(p, p.time),
    b: p.shot ? target : hand(passes[j + 1], p.time + p.flight),
  }));
  const restart = hand({ team: 1 - shooter, k: 0 }, duration);
  return (e) => {
    for (const [j, p] of passes.entries()) {
      const u = (e - p.time) / p.flight;
      if (u <= 0) return hand(p, e);
      if (u < 1) {
        const v = legs[j].a.clone().lerp(legs[j].b, u);
        if (p.lost) v.y += 4.905 * p.flight * p.flight * u * (1 - u);
        else v.y += sin(PI * u) * p.arc;
        return v;
      }
    }
    const v = target.clone();
    if (save) v.z -= sign * 0.21 * smooth(finish, finish + 0.31, e);
    else v.z += Math.min(1, (e - finish) * 3) * 3.5 * sign;
    return v.lerp(restart, smooth(finish + 0.42, duration, e));
  };
}

function defence(r, i, play, t, pitch) {
  const { shooter, lane, elapsed: e, finish } = play;
  const sign = -ends[i],
    defending = i !== shooter;
  const dive = defending ? smooth(finish - 1.14 + play.reaction, finish, e) : 0;
  const f = dive * smooth(finish + 1.95, finish + 0.42, e);
  r.root.position.copy(guard(t, sign));
  r.root.rotation.set(
    0,
    i === 0 ? PI : 0,
    0.21 * sin(t) + 0.39 * f * lane,
    "YXZ",
  );
  const give = play.save ? smooth(finish, finish + 0.31, e) : 0;
  r.pose(t, { reach: f, withdraw: give * f }, lane * f);
  if (f)
    r.root.position.addScaledVector(
      play.stop
        .clone()
        .add(V(0, 0, -sign * 0.21 * give))
        .sub(socket(pitch, r.contact)),
      f,
    );
}

function beaters(team, ball, i, t, pitch, redirected) {
  const a = t * 0.73 + i * PI,
    b = t * 0.87 + i * PI;
  const path = V(17 * cos(b), 12 + 4 * sin(t * 0.76 + i), 24 * sin(a));
  ball.position.copy(path);
  ball.rotation.set(a * 3, b * 4, a);
  for (let k = 4; k <= 5; k++) {
    const r = team[k],
      side = k === 4 ? 1 : -1;
    const strike = redirected ? -5 : ((t + 3 * i + (k - 4) * 4) % 8) - 4;
    const hit = t - strike;
    const approach = reach(strike, 0, 1.48);
    const heading = Math.atan2(-sin(b), cos(a));
    r.root.rotation.set(0, heading, 0.28 * sin(t + k), "YXZ");
    r.root.position.copy(path).add(V(side * 3.35, -0.32, side * 3.27));
    if (approach) {
      // Predict the point swept by the barrel at impact. The ball flies
      // independently on either side, with a change of velocity at contact.
      r.pose(hit + k, { strike: 0 }, -side);
      const delta = path.clone().sub(socket(pitch, r.contact));
      r.root.position.addScaledVector(delta, approach);
      const direction = V(-0.38, 0.16, 1)
        .normalize()
        .applyQuaternion(r.root.quaternion);
      ball.position.addScaledVector(
        direction,
        Math.abs(strike) * approach * (strike < 0 ? 7 : 14),
      );
    }
    r.pose(t + k, { strike }, -side);
  }
}

// Direct the defending Beater at the carrier. The outgoing trajectory starts
// at the bat barrel and intersects the torso on the frame possession changes.
function strikeAt(play, squads, pitch) {
  if (!play.impact) return null;
  const lost = play.passes[1],
    side = play.beater === 4 ? 1 : -1;
  const victim = squads[play.team][lost.k];
  chaser(victim, play.team, lost.k, play, lost.time);
  const hit = victim.root.position
    .clone()
    .add(V(0.206 * side, 0.23, 0.16 * ends[play.team]));
  const start = hit.clone().add(V(13 * side, 2.5, 12 * ends[play.team]));
  const dir = hit.clone().sub(start);
  const yaw = Math.atan2(dir.x, dir.z);
  const r = squads[1 - play.team][play.beater];
  r.root.rotation.set(0, yaw, 0, "YXZ");
  r.root.position.copy(start);
  r.pose(0, { strike: 0 }, -side);
  const barrel = socket(pitch, r.contact);
  return { hit, start, barrel, yaw, side };
}
function targetedStrike(state, play, shot, pitch) {
  const dt = play.elapsed - play.passes[1].time;
  const strike = dt + 1.52;
  const weight = smooth(-1.85, 0, strike) * smooth(2.05, 0, dt);
  if (!weight) return;
  const { hit, start, barrel, yaw, side } = shot;
  const team = 1 - play.team;
  const r = state.squads[team][play.beater];
  const f = smooth(-1.85, 0, strike) * smooth(1.7, 0, strike);
  if (f > 0) {
    const line = hit.clone().sub(start).normalize();
    r.root.position.lerp(start.clone().addScaledVector(line, strike * 5), f);
    r.root.quaternion.slerp(
      new T.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw),
      f,
    );
    r.pose(strike, { strike }, -side);
  }
  const v = barrel.clone();
  if (strike < 0)
    v.add(V(6 * side, -3, -9 * ends[play.team]).multiplyScalar(-strike));
  else if (dt < 0) {
    const u = strike / 1.52;
    v.lerp(hit, u);
    v.y += 0.65 * sin(u * PI);
  } else {
    v.copy(hit).addScaledVector(V(-side * 6.8, 7.3, ends[play.team] * 3), dt);
    v.y -= 2.7 * dt * dt;
  }
  state.bludgers[team].position.lerp(v, weight);
}

function chase(state, play, t, pitch) {
  const { snitch, squads, beat } = state;
  const { winner, local, caught, catchAt } = play;
  const feint =
    play.kind === "fast break" || play.kind === "switchback"
      ? reach(play.elapsed, play.finish * 0.57, 2.7)
      : 0;
  // Vary the line of pursuit and use the tangent for both Seekers' heading.
  const xPhase = 0.816 * t + 0.43 * sin(0.51 * t);
  const zPhase = 0.544 * t + 0.29 * cos(0.87 * t);
  snitch.position.set(
    22 * sin(xPhase),
    18 + 6 * sin(t * 1.3) - feint * 7,
    33 * cos(zPhase),
  );
  const heading = Math.atan2(
    22 * cos(xPhase) * (0.816 + 0.43 * 0.51 * cos(0.51 * t)),
    -33 * sin(zPhase) * (0.544 - 0.29 * 0.87 * sin(0.87 * t)),
  );
  snitch.rotation.set(0.22 * sin(t * 3), heading, 0.48 * cos(t * 2), "YXZ");
  beat(t, caught ? 1.5 : 8);
  for (const [i, squad] of squads.entries()) {
    const r = squad[6],
      close = Math.max(
        winner === i ? smooth(catchAt - 4.4, catchAt, local) : 0,
        i === play.team ? 0.88 * feint : 0,
      );
    const offset = V(
      ends[i] * (2.12 + 0.66 * sin(0.62 * t)),
      -1.25,
      -3.08 - ends[i] * play.lead,
    ).applyAxisAngle(V(0, 1, 0), heading);
    r.root.position.copy(snitch.position).add(offset);
    r.root.rotation.set(0.12 * cos(t), heading, 0.39 * sin(t), "YXZ");
    r.pose(
      t,
      {
        reach: smooth(0.73, 1, close),
        withdraw: smooth(catchAt, catchAt + 0.49, local),
      },
      ends[i],
    );
    const hand = socket(pitch, r.contact);
    r.root.position.addScaledVector(snitch.position.clone().sub(hand), close);
  }
}

function scoreboard(play, phase) {
  const { scores, caught, winner, save, shooter, passes, elapsed: e } = play;
  $("#redScore").textContent = scores[0];
  $("#greenScore").textContent = scores[1];
  const pass = passes[Math.floor(phase / 2)];
  let label;
  if (caught) label = houses[winner].name + " wins · Snitch caught +150";
  else if (!pass)
    label = play.miss
      ? "Shot wide"
      : save
        ? "Keeper save"
        : houses[shooter].name + " scores!";
  else if (
    play.impact &&
    e >= passes[1].time &&
    e < passes[1].time + passes[1].flight
  )
    label =
      play.kind === "knockoff"
        ? "Bludger hit · Rider unseated"
        : "Bludger hit · Loose Quaffle";
  else if (phase === 4 && (play.impact || play.counter))
    label =
      houses[shooter].name +
      (play.counter ? " · Interception & counterattack" : " · Diving recovery");
  else if (phase % 2) label = pass.shot ? "Shot on goal" : "Quaffle pass";
  else
    label =
      houses[pass.team].name +
      " · " +
      (phase === 0
        ? play.kind === "fast break"
          ? "Fast break"
          : "In possession"
        : "On the attack");
  $("#play").textContent = label;
}

function spectator(state, pitch) {
  const panel = $("#riderViews"),
    select = $("#riderView");
  const players = state.squads.flat();
  for (const [i, team] of state.squads.entries()) {
    const group = document.createElement("optgroup");
    group.label = houses[i].name;
    for (const r of team) {
      group.append(
        new Option(
          houses[i].name + " · " + r.role + " " + r.number + " · " + r.name,
          String(players.indexOf(r)),
        ),
      );
    }
    select.append(group);
  }
  function step(n) {
    const count = select.options.length;
    select.selectedIndex = (select.selectedIndex + count + n) % count;
  }
  $("#prevRider").onclick = () => step(-1);
  $("#nextRider").onclick = () => step(1);
  select.onchange = () => select.blur();
  addEventListener("keydown", (event) => {
    if (panel.hidden || event.repeat || $("dialog").open) return;
    if (event.code === "BracketLeft") step(-1);
    if (event.code === "BracketRight") step(1);
  });
  let hidden, normalFov;
  const look = new T.Vector3(),
    forward = new T.Vector3(),
    up = new T.Vector3();
  return (watch, play, behind) => {
    if (hidden) hidden.visible = true;
    hidden = null;
    panel.hidden = !watch;
    const index = Number(select.value);
    const riding = watch && index >= 0;
    if (!riding && normalFov !== undefined) {
      camera.fov = normalFov;
      camera.updateProjectionMatrix();
      normalFov = undefined;
    }
    if (!watch) return;
    if (!riding) return follow(state, play, pitch);
    const r = players[index],
      team = Math.floor(index / 7);
    normalFov ??= camera.fov;
    const fov = behind ? 62 : camera.aspect < 1 ? 94 : 82;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    r.eye.getWorldPosition(camera.position);
    r.body.getWorldQuaternion(camera.quaternion);
    if (behind) {
      r.root.getWorldQuaternion(camera.quaternion);
      forward.set(0, 0.8, -3.1).applyQuaternion(camera.quaternion);
      look
        .set(0, -0.52, 2.5)
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
      camera.position.add(forward);
      camera.lookAt(look);
      return;
    }
    hidden = r.face;
    hidden.visible = false;
    forward.set(0, -0.39, 1).applyQuaternion(camera.quaternion).normalize();
    up.set(0, 1, 0)
      .applyQuaternion(camera.quaternion)
      .lerp(V(0, 1, 0), 0.72);
    const target =
      r.role === "Seeker"
        ? state.snitch
        : r.role === "Beater"
          ? state.bludgers[team]
          : state.quaffle;
    target.getWorldPosition(look).sub(camera.position);
    if (look.length() > 0.95) {
      look.normalize();
      const focus =
        r.role === "Keeper" ? 0.96 : r.role === "Seeker" ? 0.82 : 0.63;
      forward
        .lerp(look, focus * smooth(-0.48, 0.48, forward.dot(look)))
        .normalize();
    }
    // Preserve some bank without rolling the horizon with a falling rider.
    camera.up.copy(up).normalize();
    camera.lookAt(look.copy(camera.position).add(forward));
    camera.up.set(0, 1, 0);
  };
}

function follow(state, play, pitch) {
  // Track the final pursuit through the catch, then cut back at kickoff.
  const { sign, elapsed: e, local, catchAt, finish, duration } = play;
  if (play.impact) {
    const offset = e - play.passes[1].time;
    if (offset > -0.95 && offset < 2.8) {
      const rider = state.squads[play.team][play.passes[1].k];
      const subject = socket(pitch, rider.body).lerp(
        state.quaffle.position,
        0.4,
      );
      camera.position.copy(
        pitch.localToWorld(
          subject
            .clone()
            .add(
              V(
                (play.beater === 4 ? 1 : -1) * (6 + Math.max(offset, 0) * 2),
                1.3,
                2.5,
              ),
            ),
        ),
      );
      camera.lookAt(pitch.localToWorld(subject));
      return;
    }
  }
  const f = smooth(catchAt - 5.4, catchAt - 3.4, local);
  const v = state.quaffle.position.clone().lerp(state.snitch.position, f);
  const side = sign * (1 - 2 * smooth(finish + 0.16, duration, e));
  const shooting =
    smooth(finish - 2, finish - 0.45, e) *
    smooth(finish + 1.4, finish + 0.3, e);
  // Stay on the carrying arm's side on both attacks. Swing around the ball
  // during the turnover so the cloak never sits between it and the camera.
  const turn = PI * smooth(finish + 0.4, duration, e);
  const eye = V(
    sign * mix(4.9 + 0.35 * sin((e * PI) / 7), 0.72, shooting),
    1.28,
    -sign * mix(1.85, 5.24, shooting),
  )
    .applyAxisAngle(V(0, 1, 0), -turn)
    .add(v);
  if (f) {
    const shot = V(3.3, 1.25, 2.1).applyAxisAngle(
      V(0, 1, 0),
      state.snitch.rotation.y,
    );
    eye.lerp(v.clone().add(shot), f);
  }
  camera.position.copy(pitch.localToWorld(eye));
  v.z += 1.25 * side * (1 - f);
  camera.lookAt(pitch.localToWorld(v));
}

export function match(audio) {
  const pitch = group(scene, -580, 10.44, 50);
  pitch.rotation.y = PI / 2;
  let state,
    loading,
    failedUntil = 0,
    previous = -1,
    lastPhase = -1,
    path,
    shot,
    view;
  function prepare() {
    if (!loading && !state && performance.now() > failedUntil) {
      loading = loadAssets()
        .then((models) => {
          state = setup(pitch, models);
          view = spectator(state, pitch);
        })
        .catch((error) => {
          console.error("Match assets unavailable", error);
          failedUntil = performance.now() + 8000;
        })
        .finally(() => {
          loading = null;
        });
    }
    return loading;
  }
  function update(p) {
    const dist = hypot(p.x + 580, p.z - 50);
    const near = dist < 85 && p.y < 103;
    $("#score").hidden = !near;
    if (dist < 540) prepare();
    if (!state) {
      if (near)
        $("#play").textContent = loading
          ? "Preparing match…"
          : "Pitch unavailable · Retrying…";
      return false;
    }
    pitch.visible = dist < 660;
    if (dist > 225) {
      view(false);
      for (const child of pitch.children)
        child.visible = child === state.stadium;
      return false;
    }
    for (const child of pitch.children) child.visible = true;
    const t = clock.value + 1.9,
      play = playAt(t);
    const {
      elapsed: e,
      n,
      cycle,
      caught,
      sign,
      save,
      passes,
      finish,
      duration,
    } = play;
    const cheer =
      smooth(finish - 0.06, finish + 0.14, e) *
      smooth(duration, finish + 0.6, e);
    state.supporters.cheer.value = Math.max(
      cheer,
      play.impact ? 0.74 * reach(e, passes[1].time + 0.21, 0.67) : 0,
    );
    const id = cycle * 16 + n;
    const { squads, quaffle, points, track } = state;
    if (previous !== id) {
      path = pathFor(play, squads, pitch);
      shot = strikeAt(play, squads, pitch);
    }
    const phase = passes.reduce(
      (sum, p) =>
        sum + Number(e >= p.time) + Number(e + 1e-9 >= p.time + p.flight),
      0,
    );
    if (near) {
      scoreboard(play, phase);
      if (previous === id && phase !== lastPhase) {
        if (phase === passes.length * 2)
          audio.event(
            caught ? "catch" : save ? "save" : play.miss ? "pass" : "goal",
          );
        if (phase % 2)
          audio.event(
            passes[(phase - 1) / 2].lost ? "impact" : "pass",
            sign * 0.5,
          );
      }
    }
    lastPhase = phase;
    previous = id;
    quaffle.position.copy(path(e));
    const rotation = passes.reduce(
      (turn, p) => turn + smooth(p.time, p.time + p.flight, e) * PI * 2,
      0,
    );
    quaffle.rotation.set(rotation, rotation * 0.5, 0);
    track.visible = phase % 2 === 1;
    if (track.visible) {
      for (let j = 0; j < points.count; j++) {
        path(Math.max(passes[(phase - 1) / 2].time, e - j * 0.018)).toArray(
          points.array,
          3 * j,
        );
      }
      points.needsUpdate = true;
    }
    state.redirected =
      play.impact && e > passes[1].time - 3.37 && e < passes[1].time + 2.05
        ? 1 - play.team
        : -1;
    for (const [i, squad] of squads.entries()) {
      for (let k = 0; k < 3; k++) chaser(squad[k], i, k, play, e);
      defence(squad[3], i, play, t, pitch);
      beaters(squad, state.bludgers[i], i, t, pitch, state.redirected === i);
    }
    if (shot) targetedStrike(state, play, shot, pitch);
    chase(state, play, t, pitch);
    const dt = clamp(t - (state.time ?? t), 0, 0.1);
    state.time = t;
    for (const r of squads.flat()) r.follow(dt, t);
    view(p.watch && near, play, p.watchBehind);
    state.supporters.update();
    return near;
  }
  return {
    update,
    pitch,
    prepare,
    get state() {
      return state;
    },
  };
}
