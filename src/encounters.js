import { postOwl } from "./post";
import { forest } from "./forest";
import { schoolFlights } from "./skyLife";
import { match } from "./match";
import { clock, camera } from "./kit";
import { $ } from "./hud";
import { sin, PI } from "./land";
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
    offer: "Hold out your hand",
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
    if (action === "match" || action === "return") {
      p.watch = !p.watch;
      p.watchBehind = false;
      if(p.watch && document.pointerLockElement) document.exitPointerLock();
      return;
    }
    if (action === "bow") bow = clock.value;
    previous = action;
    wild.trigger(action);
    audio.event(action);
    until = clock.value + { bow: 15, listen: 24, pluck: 4, offer: 9 }[action];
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
    for (const { calls } of [wild.fauna, wild.woods.flora, wild.goose, wild.lake, wild.beast])
      for (const c of calls.splice(0)) audio.voice(p, c, c.kind);
    if (post(p)) choice = "post";
    action = near ? (p.watch ? "return" : "match") : choice;
    if (!near) p.watch = false;
    const since = clock.value - bow;
    if (
      since > 2 &&
      since < 15 &&
      choice === "bow" &&
      Math.abs(p.pitch) < 0.22 &&
      Math.abs(p.yaw) < 0.7
    ) {
      const f = (since - 2) / 13;
      const at = wild.eagle.root.position;
      const dx = at.x +198 - p.x,
        dz = p.z +52 - at.z;
      const track = Math.min(1, f * 12, (1 - f) * 12);
      camera.rotateY(-Math.atan2(dx, dz) * track);
      camera.rotateX(
        Math.atan2(at.y + 29.67 - p.y, Math.hypot(dx, dz)) * track,
      );
    }
    if (clock.value - bow < 1.68 && choice === "bow")
      camera.rotateX(-0.56 * sin((PI * (clock.value - bow)) / 1.68));
    prompt.hidden = !action || (action === previous && until > clock.value);
    if (action) $("#act").textContent = actions[action];
    if (near) $("#broom").hidden = p.watch;
  }
  return { game, wild, update };
}
