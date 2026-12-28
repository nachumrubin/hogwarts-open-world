import { postOwl } from "./post";
import { forest } from "./forest";
import { schoolFlights } from "./skyLife";
import { match } from "./match";
import { clock, camera } from "./kit";
import { $ } from "./hud";
import { sin, PI, smooth } from "./land";
export function encounters(p, audio) {
  const post = postOwl(),
    wild = forest(),
    game = match(audio),
    flights = schoolFlights(audio);
  const prompt = $("#encounter");
  const actions = {
    post: "Read the owl’s letter",
    listen: "Answer the forest",
    pluck: "Pluck a strand",
    bow: "Bow to the hippogriff",
    mount: "Climb onto Buckbeak",
    offer: "Hold out your hand",
    tend: "Repot a mandrake",
    match: "Watch the match",
    return: "Leave spectator view",
  };
  let action = "",
    previous = "",
    until = 0,
    bow = -Infinity;
  function perform() {
    if (!action || $("dialog").open || prompt.hidden) return;
    if (action === "post") {
      audio.event("wing");
      window.dispatchEvent(new Event("owlpost"));
      return;
    }
    if (action === "tend") { p.tend?.(); p.tend = null; return; }
    if (action === "match" || action === "return") {
      p.watch = !p.watch;
      p.watchBehind = false;
      if(p.watch && document.pointerLockElement) document.exitPointerLock();
      return;
    }
    if (action === "mount") { const { me } = wild.buck; p.beak = true; p.climb = { t: 0, x: p.x, z: p.z, yaw: p.yaw, to: PI - me.yaw }; return; }
    if (action === "bow") bow = clock.value;
    previous = action;
    wild.trigger(action);
    audio.event(action);
    until = clock.value + { bow: 9, listen: 24, pluck: 4, offer: 9 }[action];
  }
  addEventListener("keydown", (e) => {
    if (!e.repeat && e.code === "KeyE") perform();
    if (e.code === "Escape") p.watch = false;
  });
  prompt.onclick = perform;
  function update(dt, speed) {
    flights(p);
    let near = game.update(p);
    let choice = wild.update(dt, p, speed);
    for (const { calls } of [wild.fauna, wild.woods.flora, wild.goose, wild.stock, wild.lake, wild.beast, wild.buck])
      for (const c of calls.splice(0)) c.foot ? audio.creature(p, c, c.kind) : audio.voice(p, c, c.kind);
    if (post(p)) choice = "post";
    if (p.tend) choice = "tend";
    action = near ? (p.watch ? "return" : "match") : choice;
    if (!near) p.watch = false;
    // The view follows him as he goes, until the player looks elsewhere.
    const since = clock.value - bow, buck = wild.buck;
    if (buck.me.mode === "fly" && since < 40 && !p.fly && !p.beak && Math.abs(p.pitch) < 0.25) {
      const at = buck.position, track = Math.min(1, buck.me.since * 0.8, (40 - since) * 0.6);
      const dx = at.x - p.x, dz = at.z - p.z, turn = Math.atan2(dx, -dz) - p.yaw;
      camera.rotateY(-Math.atan2(sin(turn), Math.cos(turn)) * track);
      camera.rotateX(Math.atan2(at.y + 1.2 - p.y, Math.hypot(dx, dz)) * track * 0.8);
    }
    // He bends to the hippogriff, keeps his eyes on him, and waits to be answered.
    if (speed > 0.6 || p.fly || p.beak) bow = Math.min(bow, clock.value - 40 * (since < 3.4));
    p.bowing = since >= 0 && since < 3.4 && speed <= 0.6 ? smooth(0, 0.75, since) * smooth(3.4, 2.5, since) : 0;
    p.bowTo = since >= 0 && since < 3.4 ? buck.me : null;
    prompt.hidden = !action || (action === previous && until > clock.value);
    if (action) $("#act").textContent = actions[action];
    if (near) $("#broom").hidden = p.watch;
  }
  return { game, wild, update };
}
