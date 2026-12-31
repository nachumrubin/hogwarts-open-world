import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
let errors = [];
p.on("console", (m) => {
  console.log(m.text().slice(0, 1100));
  if (m.type() === "error") errors.push(m.text());
});
p.on("pageerror", (e) => {
  console.log(e.stack);
  errors.push(e);
});
async function check() {
  console.time("Load");
  await p.goto((process.env.GAME_URL || "http://localhost:3000/") + "?shot", {
    timeout: 120000,
  });
  await p.waitForFunction(
    () => window.debug?.renderer.info.render.frame > 0,
    null,
    { timeout: 90000 },
  );
  if(process.argv[2]==="match"){
    const {default:checkMatch}=await import("./tools/check-match.mjs");
    await checkMatch(p,errors);
    return;
  }
  console.log(await p.evaluate(() => debug.renderer.info.render));
  await p.waitForTimeout(820);
  console.timeEnd("Load");
  await p.screenshot({ path: "/tmp/view.jpg", quality: 95, timeout: 90000 });
  await p.keyboard.press("w");
  assert.equal(await p.evaluate(() => debug.audio.enabled), true);
  for (const v of process.argv.slice(2)) {
    console.time(v);
    await p.evaluate(async (v) => {
      const d = window.debug;
      if (["watch", "bow", "pluck", "listen"].includes(v)) {
        document.querySelector("#encounter").click();
        d.clock.value += { watch: 1, bow: 3.87, listen: 3, pluck: 0.4 }[v];
      } else if (v === "glide" || v === "land") {
        d.clock.value += v === "glide" ? 4.13 : 7.3;
      } else if (v === "goal") {
        d.clock.value = 9.75;
      } else if (v === "ride") {
        document.querySelector("#ride").click();
        d.rail(10);
      } else if (v === "compartment") {
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR" }));
      } else if (v === "library") {
        Object.assign(d.p, { x: -281, z: -195.5, y: 101.92, yaw: 1.5708, pitch: 0.075 });
      } else if (v === "twig") {
        Object.assign(d.p, {
          x: 139.17,
          y: 29.72,
          z: 79.21,
          yaw: 0.17,
          pitch: -0.31,
        });
      } else if (v === "vale") {
        Object.assign(d.p, {
          x: 600,
          y: 25.72,
          z: 458,
          yaw: -0.79,
          pitch: -0.07,
          hour: 17.85,
        });
      } else if (v === "herd") {
        Object.assign(d.p, {
          x: 588,
          y: 48.6,
          z: -128,
          yaw: -0.1,
          pitch: -0.05,
          hour: 10,
        });
      } else if (v === "mer") {
        Object.assign(d.p, {
          x: -250,
          y: -8.55,
          z: 374,
          yaw: 0,
          pitch: 0,
          hour: 12,
        });
      } else if (v === "owl") {
        Object.assign(d.p, {
          x: -298.6,
          z: -129.9,
          y: 76.8,
          yaw: 0.51,
          pitch: -0.129,
        });
      } else if (v === "flight") {
        d.p.fly = true;
        Object.assign(d.p, {
          x: -277,
          z: -75,
          y: 147,
          pitch: -0.58,
          yaw: -0.18,
        });
      } else if (v === "17") {
        d.travel(17);
        Object.assign(d.p, {hour:12, climate:"Clear"});
        d.clock.value += 10;
      } else if (v === "night") {
        d.p.hour = 23;
        d.travel(1);
      } else if (v !== "shops" && v !== "kingscross" && v !== "alley" && v !== "vaults" && v !== "burrow" && v !== "fluffy" && v !== "alleyshops") d.travel(+v);
      d.draw();
      if (v === "5") {
        await d.moments.game.prepare();
        d.draw();
      }
      if (d.residents.some((a) => a.pending && !a.rig)) {
        await d.settled();
        d.draw();
      }
      const expected = {
        1: ["owl"],
        owl: ["owl"],
        14: ["centaur"],
        17: ["mer"],
        herd: ["unicorn"],
        twig: ["twig"],
        vale: ["night"],
        13: ["griff"],
        12: ["weaver", "spider"],
        11: ["mer"],
        mer: ["mer"],
      };
      for (const id of expected[v] || []) {
        const a = d.residents.find((a) => a.id === id && a.rig?.visible);
        if (!a || a.meshes.length !== 3 || !(a.current || a.own))
          throw Error("Missing animated creature " + id);
      }
    }, v);
    if (v === "18") {
      await p.waitForFunction(() => debug.scene.getObjectByName("WillowBark"));
      const report = await p.evaluate(() => {
        const { tree, scene, p, travel, move } = debug;
        const base = scene.getObjectByName("Whomping Willow").position;
        const bark = scene.getObjectByName("WillowBark");
        const step = (count) => {
          for (let i = 0; i < count; i++) move(0.05);
        };
        function approach(altitude, dodge = false) {
          travel(18);
          const { swings, hits } = tree.state;
          Object.assign(p, {
            x: base.x, z: base.z + 9, y: base.y + (altitude || 1.72),
            yaw: 0, pitch: 0, fly: altitude > 0,
          });
          step(12);
          if (dodge) dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD" }));
          step(17);
          if (dodge) dispatchEvent(new KeyboardEvent("keyup", { code: "KeyD" }));
          return {
            attacks: tree.state.swings - swings,
            hits: tree.state.hits - hits,
            knockback: p.z - base.z - 9,
            flying: p.fly,
          };
        }
        const result = {
          bones: bark.skeleton.bones.length,
          foot: approach(0),
          broom: approach(9),
          high: approach(30),
          dodge: approach(0, true),
        };
        travel(18);
        step(40);
        debug.draw();
        return result;
      });
      console.log(report);
      assert.equal(report.bones, 38);
      for (const test of [report.foot, report.broom]) {
        assert.equal(test.attacks, 1);
        assert.equal(test.hits, 1);
        assert.ok(test.knockback > 4);
      }
      assert.ok(report.broom.flying);
      assert.equal(report.high.attacks, 0);
      assert.equal(report.dodge.attacks, 1);
      assert.equal(report.dodge.hits, 0);
    }
    if (v === "compartment") {
      await p.waitForFunction(
        () =>
          debug.scene
            .getObjectByName("Express carriage")
            .children.filter((c) => /^(Person |Trolley)/.test(c.name)).length === 9,
      );
      assert.ok(
        await p.evaluate(() => {
          debug.draw();
          return debug.p.dining;
        }),
      );
    }
    if (v === "watch")
      assert.equal(await p.evaluate(() => debug.p.watch), true);
    if (v === "goal")
      assert.equal(await p.locator("#redScore").textContent(), "10");
    if (v === "bow" || v === "listen" || v === "pluck")
      assert.ok(await p.locator("#encounter").isHidden());
    if (v === "bow") {
      // Up on Buckbeak, into the air, down again and off. Then he goes home alone.
      const trip = await p.evaluate(async () => {
        const { p, draw, renderer, moments, fly, clock } = debug, buck = moments.wild.buck, render = renderer.render, seen = {};
        renderer.render = () => {};
        let now = performance.now() + 1e4;
        const go = (n) => { for (let i = 0; i < n; i++) draw((now += 50)); };
        const key = (code, on) => dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code }));
        go(2); await debug.settled(); go(2);
        // He may have flown off again since the bow.
        for (let i = 0; i < 400 && /fly|run/.test(buck.me.mode); i++) go(5);
        Object.assign(p, { x: buck.me.x + 4, z: buck.me.z, fly: false }); go(1);
        if (!buck.willing) buck.bow();
        for (let i = 0; i < 40 && !buck.willing; i++) go(5);
        Object.assign(p, { x: buck.me.x + 3, z: buck.me.z });
        go(3); key("KeyE", 1); key("KeyE", 0); go(24);
        seen.up = p.beak && !p.fly && Math.hypot(p.x - buck.me.x, p.z - buck.me.z) < 0.1;
        key("Space", 1); go(40); key("Space", 0); key("KeyW", 1); go(60); key("KeyW", 0);
        seen.high = p.fly && p.beak && Math.hypot(buck.me.x - p.x, buck.me.y + 1.72 - p.y, buck.me.z - p.z) < 0.1;
        fly();
        for (let i = 0; i < 80 && p.fly; i++) go(10);
        seen.down = p.beak && !p.fly;
        go(5); fly(); go(5); seen.off = !p.beak;
        for (let i = 0; i < 160 && buck.abroad; i++) go(10);
        seen.home = !buck.abroad;
        renderer.render = render;
        return seen;
      });
      assert.deepEqual(trip, { up: true, high: true, down: true, off: true, home: true });
    }
    if (v === "shops" || v === "alleyshops") {
      // In at every named door in Hogsmeade, and straight out again.
      const visits = await p.evaluate(async (here) => {
        const { p, draw, renderer, school } = debug, render = renderer.render, key = (on) => dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code: "KeyW" })), done = {};
        renderer.render = () => {};
        let now = performance.now() + 1e4;
        const go = (n, until) => { for (let i = 0; i < n && !until?.(); i++) draw((now += 50)); };
        for (const r of school.all.filter((r) => r.porch && r.shop !== "burrow" && !!(r.diagon || r.shop === "bank") === here)) {
          const [x, z, yaw, y] = r.porch;
          Object.assign(p, { x: x + Math.sin(yaw) * 2.4, z: z + Math.cos(yaw) * 2.4, y: y + 1.72, yaw: -yaw, pitch: 0, fly: false, ride: false }); go(3);
          key(1); go(70, () => school.room); key(0);
          const inside = school.room === r;
          go(10); p.yaw += Math.PI; go(2);
          key(1); go(70, () => !school.room); key(0);
          done[r.shop] = inside && !school.room && Math.hypot(p.x - x, p.z - z) < 3;
        }
        renderer.render = render;
        return done;
      }, v === "alleyshops");
      assert.equal(Object.keys(visits).length, v === "shops" ? 9 : 14);
      for (const [shop, ok] of Object.entries(visits)) assert.ok(ok, "Could not get in and out of " + shop);
    }
    if (v === "ride") assert.equal(await p.evaluate(() => debug.p.ride), true);
    await p.screenshot({
      path: "/tmp/" + v + ".jpg",
      quality: 92,
      timeout: 90000,
    });
    if (v === "17") {
      const resting = await p.evaluate(() => {
        const count = () =>
          debug.residents.filter((a) => a.rest && a.rig?.visible).length;
        const samples = [count()];
        for (const [hour, weather] of [
          [12, "Rain"],
          [12, "Clear"],
          [22, "Clear"],
        ]) {
          debug.clock.value += 10;
          debug.dive({ ...debug.p, hour, weather });
          samples.push(count());
        }
        debug.p.climate = "Dynamic";
        return samples;
      });
      assert.deepEqual(resting, [3, 0, 3, 0]);
    }
    if (v === "compartment") {
      const trip = await p.evaluate(() => {
        // The ride scenario has already advanced ten seconds from the platform.
        const exhaust = debug.scene.getObjectByName("Chimney exhaust");
        function trail(dt) {
          debug.rail(dt);
          const density = exhaust.geometry.getAttribute("density");
          const pose = exhaust.matrix.clone();
          const offsets = [];
          for (let i = 0; i < exhaust.count; i++) {
            if (density.getX(i) < 0.2) continue;
            exhaust.getMatrixAt(i, pose);
            offsets.push(pose.elements[14]);
          }
          return offsets;
        }
        const { rail, p } = debug, z = () => exhaust.getWorldPosition(new debug.camera.position.constructor()).z;
        const outbound = trail(35);
        // Nothing hangs in the first tunnel once the engine is well inside it.
        const tunnel = trail(11).map((q) => q + z()).filter((q) => q > 1238 && q < 1414), middle = z();
        for (let i = 0; i < 13; i++) rail(10);
        const there = { aboard: p.ride, x: p.x, z: p.z, at: rail.state.at };
        const ride = () => document.querySelector("#ride").click();
        rail(0.1); ride(); rail(60);
        const returning = trail(2);
        ride();
        return { outbound, tunnel, middle, there, returning, home: [p.ride, rail.state.at, p.x, p.z] };
      });
      assert.ok(trip.outbound.some((z) => z < -40));
      assert.ok(trip.middle > 1280 && trip.middle < 1400, "Not in the tunnel: " + trip.middle);
      assert.equal(trip.tunnel.length, 0);
      assert.deepEqual({ aboard: trip.there.aboard, at: trip.there.at }, { aboard: false, at: 1 });
      assert.ok(trip.there.z > 4950 && trip.there.z < 5000);
      assert.ok(trip.returning.some((z) => z > 40));
      assert.deepEqual(trip.home, [false, 0, -769.6, -56]);
    }
    if (v === "alley" || v === "vaults" || v === "burrow" || v === "fluffy") {
      // From the London street through the pub, the wall and the bank to the deepest vault, and up again.
      const seen = await p.evaluate(async (part) => {
        const { p, draw, renderer, travel, diagon, school } = debug, render = renderer.render, key = (on) => dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code: "KeyW" })), out = {};
        renderer.render = () => {};
        let now = performance.now() + 1e4;
        const rest = async (n, until) => { for (let i = 0; i < n && !until?.(); i++) { draw((now += 50)); await new Promise((r) => setTimeout(r, i % 3 ? 0 : 4)); } };
        const walk = async (x, z) => { key(1); for (let i = 0; i < 400 && Math.hypot(x - p.x, z - p.z) > 0.35; i++) { p.yaw = Math.atan2(x - p.x, -(z - p.z)); const a = p.x, b = p.z; draw((now += 33)); if (Math.hypot(p.x - a, p.z - b) > 1.8) break; if (i % 4 === 0) await new Promise((r) => setTimeout(r, 4)); } key(0); };
        if (part === "alley") {
        travel(21); await rest(400, () => school.all.find((r) => r.shop === "pub").group);
        await walk(-699, 5067.9); await rest(10); out.pub = p.z < 0 && p.y > 31;
        const pub = school.all.find((r) => r.shop === "pub"); await walk(pub.X - 2, pub.Z - 1); await walk(...pub.back); await rest(400, () => diagon.ready); out.yard = p.z > 5400;
        await walk(-705, 5418); out.shut = p.z > 5420; diagon.strike(p); await rest(90); await walk(-705, 5412); out.through = p.z < 5414;
        Object.assign(p, { x: -705, z: 5290.5, y: 31 }); await rest(200, () => school.all.find((r) => r.shop === "bank").group); await walk(-705, 5284); await rest(5); out.bank = p.z < 0;
        } else if (part === "fluffy") {
        // In at the forbidden door. Nobody gets by while he is awake; the harp sends him to sleep, and the trapdoor is behind him.
        const keep = school.all.find((r) => r.name === "Third Floor"), him = keep.fluffy, { magic } = debug, room = (n) => school.all.find((r) => r.name === n), C = 230; travel(0); Object.assign(p, { x: -289.25, y: 95.92, z: -187.5 }); await rest(10); await walk(-289.25, -183); await rest(400, () => him.dog.data); out.corridor = p.y > 67 && p.y < 69 && him.dog.data != null;
        await walk(-320, -214); await walk(-323.4, -214); await walk(-323.4, -224); await rest(60); out.kept = p.z > -218 && !him.asleep;
        await walk(-320, -213); await walk(-318.4, -210.2); await rest(80); out.asleep = him.asleep; await walk(-323.4, -214); await walk(-323.4, -225.6); await walk(-320, -225.6); await rest(60);
        // The Devil's Snare holds fast until it sees a light.
        out.fell = school.room.name === "Devil's Snare" && Math.abs(p.y - C - 1.72) < 0.3; await walk(-297, -108); await walk(-300, -114); await rest(20); out.held = p.z > -113; if (!magic.state.lit) magic.light(); await rest(120); await walk(-300, -113); await walk(-300, -122); out.loose = school.room.name === "Sloping Passage"; magic.light(false);
        // The door will not open without its key, and the key has to be caught from a broom.
        await walk(-300, -132); await walk(-300, -151); await walk(-300, -156); out.locked = p.z > -154.5; await walk(-300, -140); await walk(-298.3, -134); await rest(4); out.up = p.fly;
        const hunt = room("Winged Keys").trial; for (let i = 0; i < 2400 && p.fly && hunt.prize.distanceTo(p) > 1.1; i++) { const a = hunt.prize.x - p.x, b = hunt.prize.z - p.z, l = Math.max(0.01, Math.hypot(a, b)), s = Math.min(l, 0.2); if (l > 0.3) { p.x += a / l * s; p.z += b / l * s; } p.y += Math.max(-0.2, Math.min(0.2, hunt.prize.y - p.y)); draw((now += 33)); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 4)); }
        p.landing = null; for (let i = 0; i < 200 && p.fly; i++) { p.z += Math.max(-0.2, Math.min(0.2, -151 - p.z)); p.x += (-300 - p.x) * 0.1; draw((now += 33)); } await rest(90); await walk(-300, -152); await walk(-300, -157.5); out.keyed = school.room.name === "Giant Chess";
        // A game of chess, played on foot.
        const board = room("Giant Chess").trial; await rest(400, () => board.ready); await walk(-300, -160.8); await walk(-300, -176); await rest(4); out.barred = p.z > -177;
        await walk(-300, -160.9); await walk(-294, -160.9); await rest(600, () => board.step === 3); await walk(-295.2, -165.4); await walk(-296.4, -167.9); await rest(600, () => board.step === 5); await walk(-298.8, -172.7); await rest(900, () => board.step === 13); await walk(-303.6, -175.1); await rest(200, () => board.end > 4); out.mate = board.step === 14 && board.crown.visible && board.men.filter((q) => q.out).length === 4;
        await walk(-306, -177); await walk(-306, -184.5); await walk(-300, -187.5); await walk(-300, -194); await rest(20); out.troll = school.room.name === "Troll's Chamber"; await walk(-296.4, -195); await walk(-296.4, -203.5); await walk(-300, -204.6); await rest(20); await walk(-300, -209.6); await walk(-300, -210.6); await rest(10); out.bottles = school.room.name === "Seven Bottles";
        const sip = room("Seven Bottles").trial, stand = async (i) => { await walk(...sip.at(i)); await rest(6); p.x = sip.at(i)[0]; p.z = sip.at(i)[1]; await rest(90); }; await rest(300, () => sip.ready); await stand(0); out.poison = p.z > -211; await walk(-304, -214); await walk(-304, -217); await walk(-300, -219.4); out.fire = p.z > -219.4 && p.y > 200; await walk(-304, -217); await walk(-304, -213); await stand(2); await walk(-304, -213); await walk(-304, -217.5); await walk(-300, -219.4); await rest(3);
        const seen = school.room; await walk(-320, -238.5); await rest(60); await rest(300, () => seen.glass?.family); out.mirror = seen.name === "Mirror Room" && seen.glass.twins.length > 0 && seen.glass.family.length === 2;
        await walk(-320, -246); out.solid = p.z > -240.6; await walk(-320, -232); await walk(-320, -229.4); await rest(4); out.corridorAgain = school.room.name === "Third Floor"; await walk(-320, -209); await walk(-320, -203); await rest(4); out.home = p.y > 90;
        } else if (part === "burrow") {
        // Up the path, in at the door, up round the tree to the top, and out by the chimney.
        const home = school.all.find((r) => r.shop === "burrow"), cx = -299.65, cz = -230.9; travel(22); await rest(300, () => debug.weasleys.ready); out.garden = p.z > 6600;
        await walk(-704.5, 6626); await walk(-704.2, 6612); await walk(-703.4, 6606.5); await walk(-703.4, 6604); await rest(200, () => home.group); await rest(8); out.kitchen = p.z < 0 && p.y > 481 && p.y < 482;
        await walk(-298.2, -227.4); for (let k = 0; k <= 72; k++) { const a = 0.25 + k * Math.PI / 12; await walk(cx + Math.sin(a) * 1.65, cz + Math.cos(a) * 1.65); if (k === 24) out.nook = p.y > 484.8 && p.y < 485.6; } out.attic = p.y > 491.5; await walk(-298.4, -227); await walk(-298.5, -226.5); out.top = p.y > 491.5;
        Object.assign(p, { x: -296, z: -230.5, y: 481.72 }); await rest(3); await walk(-295.9, -234.2); await rest(8); out.pub = p.y < 40 && p.z < 0;
        await walk(-413.5, -214.4); await rest(3); await walk(-409.5, -214.4); await rest(5); out.back = p.y > 400;
        Object.assign(p, { x: -701, z: 6630, y: 29 }); await rest(4); debug.fly(); await rest(4); out.broom = !!p.fly; p.fly = false;
        } else {
        Object.assign(p, { x: -400, z: -150, y: 31.72, fly: false }); await walk(-400, -160); await walk(-400, -163); await rest(200, () => school.all.find((r) => r.shop === "vaults").group); await rest(20);
        // Down: a long way, to a sudden stop. The door is shut until the goblin has been to it.
        const cave = school.all.find((r) => r.shop === "vaults"); await walk(-314, -109.3); await rest(2); out.cart = !!p.cart; await rest(160); cave.ride.k = 0.6; await rest(1200, () => !p.cart); out.vault = Math.abs(p.y - 315.7) < 0.6 && p.x < -400;
        await walk(-409, -201.5); await walk(-412, -200); out.shut = p.x > -414; await rest(700, () => cave.ride.melted); await rest(10); await walk(-417, -200); out.gold = p.x < -415.8;
        await walk(-409, -200.5); await rest(60); await walk(-404.2, -201); await rest(2); out.back = !!p.cart; await rest(100); cave.ride.k = 0.94; await rest(900, () => !p.cart); out.top = p.y > 430;
        await walk(-314, -106); await walk(-314, -103); await rest(5); out.hall = p.y > 30 && p.y < 60;
        await walk(-400, -140); await walk(-400, -121); await rest(5); out.street = p.z > 5280;
        }
        renderer.render = render;
        return out;
      }, v);
      console.log(seen);
      assert(Object.values(seen).every(Boolean), "The way through is blocked");
    }
    if (v === "kingscross") {
      // From the street, through the hall and the wall to the Express, and back again.
      const seen = await p.evaluate(async () => {
        const { p, draw, renderer, travel, rail } = debug, render = renderer.render, key = (on) => dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code: "KeyW" })), out = {};
        renderer.render = () => {};
        let now = performance.now() + 1e4;
        const go = (n, until) => { for (let i = 0; i < n && !until?.(); i++) draw((now += 50)); }, u = () => p.x + 765, w = () => p.z - 5000;
        const walk = async (points) => { for (const [a, b] of points) { key(1); for (let i = 0; i < 700 && Math.hypot(a - u(), b - w()) > 0.7; i++) { p.yaw = Math.atan2(a - u(), -(b - w())); draw((now += 50)); if (u() < 24 !== a < 24) break; } key(0); } };
        travel(20); go(2);
        for (let i = 0; i < 200 && !rail.state.line; i++) await new Promise((r) => setTimeout(r, 100));
        go(3); out.ready = rail.state.line.ready;
        await walk([[60, 58], [60, 45], [58.7, 30], [57.5, 8], [58.6, -6], [60, -10], [60, -13]]); go(3);
        out.through = u() < 0 && w() > 10;
        go(12); out.board = document.querySelector("#ride").hidden === false;
        await walk([[-6, 10]]); p.yaw = Math.PI / 2; key(1); go(120); key(0); out.edge = u() < 8 && p.y > 26;
        p.x = -765 - 6; p.z = 5012; go(6); await walk([[-6, 16]]); go(3);
        out.back = u() > 50;
        // Nobody can walk off the end of the platforms, or fly.
        p.x = -765 + 56; p.z = 4900; p.yaw = 0; key(1); go(150); key(0); out.end = w() > -107;
        debug.fly(); out.grounded = !p.fly;
        renderer.render = render;
        return out;
      });
      console.log(seen);
      assert.deepEqual(seen, { ready: true, through: true, board: true, edge: true, back: true, end: true, grounded: true });
    }
    if (v === "1") {
      await p.keyboard.press("e");
      await p.locator("#letter").waitFor({ state: "visible", timeout: 3000 });
      await p.screenshot({ path: "/tmp/letter.jpg", quality: 90 });
      await p.click("#close");
    }
    const metrics = await p.evaluate(() => ({
      tris: debug.renderer.info.render.triangles,
      calls: debug.renderer.info.render.calls,
      textures: debug.renderer.info.memory.textures,
      actors: debug.residents
        .filter((a) => a.rig?.visible)
        .map((a) => a.id + "." + a.state + "/" + a.detail),
    }));
    console.log(v, JSON.stringify(metrics));
    console.timeEnd(v);
  }
  if (process.env.CREATURE_STUDY) {
    const study = await p.evaluate(async () => {
      const { p, residents, travel, draw, clock, moments, settled } = debug;
      const { animateCreatures, dive } = debug;
      const sample = [],
        issued = [];
      const audio = { creature: (_p, _x, key) => issued.push(key) };
      const observe = (s = 0) => {
        clock.value += 0.05;
        moments.update(0.05, s);
        dive(p);
        animateCreatures(p, 0.05, clock.value, "Balanced", audio);
      };
      for (const hour of [12, 18, 23]) {
        p.hour = hour;
        for (const index of [1, 3, 4, 12, 13, 11]) {
          travel(index);
          observe();
          await settled();
          for (let i = 0; i < 90; i++) observe();
          const actors = residents.filter((a) => a.rig?.visible);
          const required = {
            1: "owl",
            3: "twig",
            4: "",
            12: "spider",
            13: "griff",
            11: "mer",
          }[index];
          if (required && !actors.some((a) => a.id === required))
            throw Error("Missing " + required + " at " + hour + "h");
          sample.push([hour, index, actors.length]);
        }
      }
      // The sanctuary herd trusts a still visitor and runs from a rushing one.
      // The path into the hollow stays open between the ancient trees.
      const { trees } = moments.wild.lair;
      let room = 99;
      for (let x = 790; x < 868; x++)
        for (const t of trees) room = Math.min(room, Math.hypot(t.x - x, t.z - 100) - t.r);
      if (trees.length < 120 || room < 1.5) throw Error("Hollow path blocked: " + room);
      travel(4);
      p.hour = 10;
      Object.assign(p, { x: 588, z: -140 });
      debug.move(0.001);
      for (let i = 0; i < 1800; i++) observe();
      const { mood } = moments.wild.unicorns;
      const calm = mood.trust;
      if (!residents.some((a) => a.id === "unicorn" && a.rig?.visible)) throw Error("Missing unicorn");
      for (let i = 0; i < 120; i++) observe(7);
      const flight = mood.unease;
      return { sample, calm, flight, voices: [...new Set(issued)] };
    });
    console.log(study);
    assert.ok(study.calm > 0.55 && study.flight > 0.55);
    for (const cue of ["hoof", "silk", "leaf", "breath", "fin"])
      assert.ok(study.voices.includes(cue), "Missing sound cue " + cue);
  }
  const report = await p.evaluate(async () => {
    const { clock, moments, p, travel, audio } = debug,
      game = moments.game;
    travel(5);
    await game.prepare();
    const read = (t) => {
      clock.value = t - 1.9;
      game.update(p);
      return {
        red: +document.querySelector("#redScore").textContent,
        green: +document.querySelector("#greenScore").textContent,
        z: game.state.quaffle.position.z,
        play: document.querySelector("#play").textContent,
      };
    };
    const sequence = [11.399, 11.402, 25.408, 109.61].map(read);
    let levels = {};
    for (let i of [4, 12, 1, 5, 11]) {
      travel(i);
      audio.update(0.05, p, 3);
      await new Promise((r) => setTimeout(r, 220));
      levels[audio.area] = audio.level();
    }
    return { levels, sequence, players: game.state.squads.flat().length };
  });
  console.log(report);
  assert.equal(report.players, 14);
  assert.ok(
    report.sequence[0].red === 0 &&
      report.sequence[1].red === 10 &&
      Math.abs(report.sequence[0].z + 43.54) < 0.1,
  );
  assert.match(report.sequence[2].play, /save/);
  assert.match(report.sequence[3].play, /Snitch/);
  assert.ok(report.sequence[3].red >= 150);
  for (const region of ["woods", "web", "school", "match", "submerged"])
    assert.ok(report.levels[region] > 0.00001);
  await p.keyboard.press("m");
  await p.screenshot({ path: "/tmp/map.jpg" });
  await p.locator("#destinations button").nth(8).click();

  await p.keyboard.down("w");
  await p.evaluate(() => {
    // Two seconds, as he sets off at a walk.
    for (let i = 0; i < 40; i++) debug.move(0.05);
  });
  await p.keyboard.up("w");
  assert.ok((await p.evaluate(() => debug.p.x)) < -131);
  await p.keyboard.press("f");
  await p.keyboard.down("Space");
  await p.evaluate(() => {
    for (let i = 0; i < 10; i++) debug.move(0.05);
  });
  await p.keyboard.up("Space");
  assert.ok(await p.evaluate(() => debug.p.fly && debug.p.y > 79));
  await p.keyboard.press("p");
  await p.selectOption("#climate", "Rain");
  await p.click("#back");
  await p.click("#sound");
  assert.ok(!(await p.evaluate(() => debug.audio.enabled)));
  assert.equal(await p.evaluate(() => debug.p.climate), "Rain");
  const route = await p.evaluate(() => {
    const walk = (code, n) => {
      dispatchEvent(new KeyboardEvent("keydown", { code }));
      for (let i = 0; i < n; i++) debug.move(0.05);
      dispatchEvent(new KeyboardEvent("keyup", { code }));
    };
    debug.travel(1);
    // In at the front doors, up the marble staircase and out on the first floor.
    walk("KeyW", 440);
    const [hall, storey] = [debug.p.z, debug.p.y - 1.72];
    debug.travel(11);
    // Allow ten seconds to ascend from the 41 m Sunken Circle at 4.6 m/s.
    walk("Space", 200);
    const surface = debug.p.y;
    walk("KeyC", 33);
    const deep = debug.p.y;
    debug.travel(1);
    // The mirror stands at the end of the Restricted Section, four floors up.
    Object.assign(debug.p, { x: -243, z: -188, y: 101.92, yaw: 1.5708 });
    walk("KeyW", 40);
    const portal = debug.p.x;
    // Follow the High Street round its bends, from the arrival point to the top.
    debug.travel(6);
    for (const [x, z] of [[-854, -38], [-852, -58], [-856, -82], [-864, -106], [-874, -128], [-879, -150], [-876, -172]])
      for (let i = 0; i < 400 && Math.hypot(x - debug.p.x, z - debug.p.z) > 1.5; i++) {
        debug.p.yaw = Math.atan2(x - debug.p.x, debug.p.z - z);
        walk("KeyW", 1);
      }
    const street = debug.p.z;
    const flightDistance = (accelerate) => {
      debug.travel(6);
      debug.p.y = 80;
      debug.fly();
      const start = debug.p.z;
      if (accelerate) dispatchEvent(new KeyboardEvent("keydown", { code: "ShiftLeft" }));
      walk("KeyW", 20);
      if (accelerate) dispatchEvent(new KeyboardEvent("keyup", { code: "ShiftLeft" }));
      debug.fly();
      return start - debug.p.z;
    };
    // Landing is flown, gently, to dry ground. Steering takes the broom back.
    const descend = (x, z, y) => {
      Object.assign(debug.p, { x, z, y, fly: true, landing: null });
      debug.fly();
      let last = debug.p.y, fall = 0, time = 0;
      while (debug.p.fly && time < 60) {
        debug.move(0.05);
        time += 0.05;
        fall = Math.max(fall, (last - debug.p.y) / 0.05);
        if (debug.p.fly) debug.touch = (last - debug.p.y) / 0.05;
        last = debug.p.y;
      }
      return { time, fall, touch: debug.touch, flying: debug.p.fly, y: debug.p.y };
    };
    debug.travel(6);
    const landings = [descend(-851, -56, 90), descend(-250, 350, 40), descend(600, 458, 80)];
    Object.assign(debug.p, { y: 90, fly: true });
    debug.fly();
    debug.move(0.05);
    walk("KeyW", 4);
    const taken = debug.p.fly && !debug.p.landing;
    debug.p.fly = false;
    const cruise = flightDistance(false);
    const fast = flightDistance(true);
    return {
      hall, storey, surface, deep, portal, street, cruise, fast, landings, taken,
    };
  });
  console.log(route);
  assert.ok(route.street < -169, "High street should be walkable end to end");
  assert.ok(route.cruise > 7 && route.fast > route.cruise * 1.35);
  assert.ok(route.taken, "Steering should take over from the autopilot");
  for (const l of route.landings)
    assert.ok(!l.flying && l.fall < 16 && l.touch < 1.2 && l.y > 1.9, "Landing " + JSON.stringify(l));
  const seen = await p.evaluate(() => {
    debug.travel(1);
    for (let i = 0; i < 30; i++) { debug.move(0.05); debug.mount(debug.p, 0, 0, 0.05); }
    const { camera, p, scene } = debug, dx = camera.position.x - p.x, dz = camera.position.z - p.z;
    return { back: -(dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)), shown: scene.getObjectByName("Player")?.visible };
  });
  assert.ok(seen.shown && seen.back > 2, "The camera should stay behind the player " + JSON.stringify(seen));
  const pov = await p.evaluate(() => {
    const pick = document.querySelector("#view"), choose = (v) => { pick.value = v; pick.onchange({ target: pick }); }, { camera, p, scene } = debug;
    choose("eyes"); for (let i = 0; i < 5; i++) { debug.move(0.05); debug.mount(p, 0, 0, 0.05); }
    const out = { off: Math.hypot(camera.position.x - p.x, camera.position.z - p.z), shown: scene.getObjectByName("Player")?.visible }; choose("behind"); return out;
  });
  assert.ok(pov.off < 0.1 && !pov.shown, "First person view " + JSON.stringify(pov));
  assert.ok(
    route.hall < -156 &&
      route.storey > 81 &&
      route.surface > 0.1 &&
      route.deep < -4 &&
      route.portal < -800,
  );
  assert.equal(errors.length, 0);
  console.log("Map, walking, broom flight, climate and sound passed.");
}
try {
  await check();
} finally {
  await b.close();
}
