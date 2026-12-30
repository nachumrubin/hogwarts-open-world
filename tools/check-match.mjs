import assert from "node:assert/strict";
export default async function checkMatch(p, errors) {
  const result = await p.evaluate(async () => {
    const { travel, move, fly, p, moments, draw, clock } = debug;
    travel(1);
    p.yaw = Math.atan2(-280, -177);
    p.pitch = 0;
    fly();
    for (const code of ["KeyW", "ShiftLeft", "Space"])
      dispatchEvent(new KeyboardEvent("keydown", { code }));
    for (let j = 0; j < 240; j++) {
      if (j === 26)
        dispatchEvent(new KeyboardEvent("keyup", { code: "Space" }));
      move(0.05);
      moments.game.update(p);
      // However fast the broom is, he stops when he gets there.
      if (Math.hypot(p.x + 580, p.z - 50) < 60) break;
    }
    for (const code of ["KeyW", "ShiftLeft"])
      dispatchEvent(new KeyboardEvent("keyup", { code }));
    await moments.game.prepare();
    const { game } = moments;
    const { squads, snitch, quaffle } = game.state;
    const distance = Math.hypot(p.x + 580, p.z - 50);
    if (!p.fly || distance > 85)
      throw Error("Flight failed " + JSON.stringify(p));
    p.hour = 10;
    p.climate = "Clear";
    p.pitch = -1.12;
    draw();
    return {
      distance,
      players: squads.flat().length,
      wing: snitch.getObjectByName("PortWing").isBone,
      ball: quaffle.children[0].name,
    };
  });
  console.log(result);
  assert.equal(result.players, 14);
  assert.ok(result.wing);
  const capture = async (name) =>
    p.screenshot({
      path: "/tmp/" + name + ".jpg",
      quality: 93,
      timeout: 90000,
    });
  await capture("approach");
  await p.evaluate(() => {
    debug.p.y = 45;
    debug.draw();
  });
  await p.keyboard.press("e");
  assert.ok(await p.evaluate(() => debug.p.watch));
  for (const [time, name] of [
    [1, "carry"],
    [11.3, "hoop"],
    [109.6, "winner"],
  ]) {
    await p.evaluate((time) => {
      debug.clock.value = time - 1.9;
      debug.draw();
    }, time);
    await capture(name);
  }
  const report = await p.evaluate(async () => {
    const { playAt } = await import("/src/match.js");
    const { p, clock, moments } = debug,
      game = moments.game;
    const { quaffle, squads, snitch, bludgers } = game.state;
    const rider = squads[0][0].root;
    for (const [name, model, diameter] of [
      ["Quaffle", quaffle, 0.3],
      ["Bludger", bludgers[0], 0.255],
      ["Snitch", snitch, 0.035],
    ]) {
      for (const root of [model, rider]) {
        const pos = root.getObjectByName(name).geometry.attributes.position;
        let lo = Infinity,
          hi = -Infinity;
        for (let j = 0; j < pos.count; j++) {
          // Measure the gold body across its equator, excluding the wings.
          if (name === "Snitch" && Math.abs(pos.getY(j)) > 0.005) continue;
          lo = Math.min(lo, pos.getX(j));
          hi = Math.max(hi, pos.getX(j));
        }
        if (Math.abs(hi - lo - diameter) > 0.00001)
          throw Error("Incorrect diameter for " + name);
      }
    }
    const head = rider.getObjectByName("Head");
    const gaze = () =>
      rider
        .getWorldQuaternion(rider.quaternion.clone())
        .invert()
        .multiply(head.getWorldQuaternion(head.quaternion.clone()));
    let heldGaze;
    const world = (o) => o.getWorldPosition(quaffle.position.clone());
    const distance = (a, b) => world(a).distanceTo(world(b));
    function catchCheck(r, object, radius) {
      if (distance(r.contact, object) > 0.002)
        throw Error("Ball missed hand socket");
      for (const glove of [r.glove, r.grip]) {
        if (distance(glove, object) > radius)
          throw Error(
            "Hand outside catch: " + glove.name + " " + distance(glove, object),
          );
      }
      if (distance(r.glove, r.grip) < 0.1) throw Error("Overlapping hands");
    }
    let peak = 0,
      prev,
      goals = 0,
      saves = 0;
    const samples = [];
    for (let step = 0; step <= 2340; step++) {
      const t = step / 20;
      clock.value = t - 1.9;
      if (!game.update(p)) throw Error("Spectator lost");
      if (t >= 0.7 && t <= 2.35) {
        heldGaze ??= gaze();
        if (gaze().angleTo(heldGaze) > 0.001)
          throw Error("Gaze drifted during the Chaser wind-up");
      }
      const pos = quaffle.position;
      if (!Number.isFinite(pos.length() + debug.camera.position.length()))
        throw Error("Bad path");
      if (prev && step % 2340 !== 0)
        peak = Math.max(peak, prev.distanceTo(pos));
      prev = pos.clone();
      const label = document.querySelector("#play").textContent;
      if (step % 280 === 229 && t < 112) {
        if (label.includes("save")) saves++;
        if (label.includes("scores")) goals++;
      }
      if (step % 280 === 229 || step === 2340)
        samples.push([
          t,
          label,
          +document.querySelector("#redScore").textContent,
          +document.querySelector("#greenScore").textContent,
        ]);
      if (t >= 109.4 && t < 117) catchCheck(squads[0][6], snitch, 0.16);
      if (t >= 25.4 && t <= 25.8) catchCheck(squads[0][3], quaffle, 0.225);
      if (
        t >= 0.7 &&
        t <= 2.35 &&
        distance(squads[0][0].contact, quaffle) > 0.002
      )
        throw Error("Dropped carry");
      for (const [i, iron] of bludgers.entries()) {
        for (const k of [4, 5]) {
          if (
            game.state.redirected !== i &&
            (t + 3 * i + (k - 4) * 4) % 8 === 4 &&
            distance(squads[i][k].contact, iron) > 0.002
          )
            throw Error("Missed Bludger");
        }
      }
    }
    const at = (t) => {
      clock.value = t - 1.9;
      game.update(p);
    };
    const impacts = [];
    for (const t of [29, 44]) {
      const a = playAt(t);
      const lost = a.passes[1],
        recipient = a.passes[2];
      const hit = a.start + lost.time;
      const victim = squads[a.team][lost.k],
        beater = squads[1 - a.team][a.beater];
      const iron = bludgers[1 - a.team];
      at(hit - 1.52);
      if (distance(iron, beater.contact) > 0.002)
        throw Error("Missed targeted strike");
      at(hit);
      if (distance(iron, victim.root) > 0.4) throw Error("Missed rider");
      at(hit + 0.6);
      if (distance(quaffle, victim.contact) < 1)
        throw Error("Quaffle stayed attached");
      at(hit + lost.flight);
      if (
        distance(quaffle, squads[recipient.team][recipient.k].contact) > 0.002
      )
        throw Error("Recovery missed");
      at(hit + 1.52);
      const separation = distance(victim.body, victim.broom);
      if (separation > 3 !== (a.kind === "knockoff"))
        throw Error("Unexpected separation");
      at(hit + 4);
      if (distance(victim.body, victim.broom) > 0.001)
        throw Error("Failed remount");
      impacts.push(a.kind);
    }
    const picker = document.querySelector("#riderView");
    for (const [i, r] of squads.flat().entries()) {
      picker.value = i;
      at(i + 0.5);
      if (r.face.visible || distance(debug.camera, r.eye) > 0.002)
        throw Error("Incorrect POV " + i);
      p.watchBehind = true;
      at(i + 0.5);
      if (!r.face.visible || distance(debug.camera, r.eye) < 2)
        throw Error("Incorrect chase view " + i);
      p.watchBehind = false;
    }
    picker.value = -1;
    at(0);
    const later = Array.from({ length: 117 }, (_, i) => playAt(i + 117).kind);
    if (later.every((kind, i) => kind === playAt(i).kind))
      throw Error("Repeated fixture");
    return {
      peak,
      goals,
      saves,
      samples,
      impacts,
      views: picker.options.length,
    };
  });
  console.log(report);
  assert.deepEqual(report.impacts, ["fumble", "knockoff"]);
  assert.equal(report.views, 15);
  assert.ok(report.goals && report.saves);
  assert.ok(report.peak < 2, "Discontinuity in the Quaffle path");
  assert.equal(report.samples.at(-1)[2], 0);
  assert.ok(report.samples.at(-2)[2] >= 150);
  await p.keyboard.press("e");
  assert.ok(!(await p.evaluate(() => debug.p.watch)));
  assert.deepEqual(errors, []);
}
