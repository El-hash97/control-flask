// Detik-detik kejadian satu loop animasi Mould M/C, dari fungsi pose yang sama dengan gambarnya.
//   node tools/timeline-anim.mjs  -> asset/3d/mould-mc-timeline.json (dibaca tools/suara-anim.py)
import { writeFileSync } from "node:fs";
import { ANIM_MOULD as A, mouldPose, shotAt } from "../src/anim3d.mjs";

const dt = 1 / 120, r = (v) => Math.round(v * 1000) / 1000;
const moving = { index: [], table: [], louvre: [], cart: [], feet: [] }, flags = { pour: [], press: [] };
const camera = [], sectionOn = [], sectionOff = [];
let prev = null, prevShot = null;
for (let L = 0; L < A.LOOP; L += dt) {
  const shot = shotAt(A, L), s = mouldPose(shot.t);
  if (prev) {
    // rentang [mulai, selesai] saat nilai berubah; up = arah gerak
    for (const f in moving) {
      const on = Math.abs(s[f] - prev[f]) > 1e-6, list = moving[f], last = list.at(-1);
      if (on && (!last || last.end !== null)) list.push({ start: r(L - dt), end: null, up: s[f] > prev[f] });
      if (!on && last && last.end === null) last.end = r(L - dt);
    }
    for (const f in flags) {
      const list = flags[f], last = list.at(-1);
      if (s[f] && !prev[f]) list.push([r(L), null]);
      if (!s[f] && prev[f] && last) last[1] = r(L);
    }
    if (shot.part >= 0 && shot.part !== prevShot.part) camera.push(r(L));
    if (shot.cycle !== prevShot.cycle && L > A.IN) camera.push(r(L));
    if (shot.section && !prevShot.section) sectionOn.push(r(L));
    if (!shot.section && prevShot.section) sectionOff.push(r(L));
  }
  prev = s; prevShot = shot;
}
const done = (list) => list.map((m) => ({ ...m, end: m.end ?? r(A.LOOP) }));
// bagian berurutan k = 0..1 mendarat di L = 0.1 + 2.6k + 0.6 (builtAt)
const assemble = Array.from({ length: 21 }, (_, i) => r(0.7 + 2.6 * (i / 20)));

const tl = {
  duration: A.LOOP, fps: 60,
  assemble, paint: A.PAINT, camera, sectionOn, sectionOff, outro: [A.IN + 2 * A.T],
  index: done(moving.index), table: done(moving.table), louvre: done(moving.louvre), cart: done(moving.cart), feet: done(moving.feet),
  pour: flags.pour, press: flags.press,
};
const out = new URL("../asset/3d/mould-mc-timeline.json", import.meta.url);
writeFileSync(out, JSON.stringify(tl, null, 1));
console.log("timeline", Object.entries(tl).map(([k, v]) => `${k}:${Array.isArray(v) ? v.length : v}`).join(" "));
