// Detik-detik kejadian satu loop animasi tiap mesin, dari fungsi pose yang sama dengan gambarnya.
//   node tools/timeline-anim.mjs  -> asset/3d/<mesin>-timeline.json (dibaca tools/suara-anim.py)
import { writeFileSync } from "node:fs";
import { MOULD, timeline } from "../src/anim3d.mjs";
import { FCLOSING } from "../src/anim-fclosing.mjs";
import { POURINGCUP } from "../src/anim-pouringcup.mjs";
import { DRILL } from "../src/anim-drill.mjs";
import { SCUTTER } from "../src/anim-scutter.mjs";
import { VCHECK } from "../src/anim-vcheck.mjs";
import { CSJIG } from "../src/anim-csjig.mjs";
import { POURING } from "../src/anim-pouring.mjs";
import { TCAR } from "../src/anim-tcar.mjs";
import { BARASHI } from "../src/anim-barashi.mjs";

for (const M of [MOULD, FCLOSING, POURINGCUP, DRILL, SCUTTER, VCHECK, CSJIG, POURING, TCAR, BARASHI]) {
  const tl = { ...timeline(M), cues: M.cues(timeline(M)).filter((c) => !c.tour) }; // bunyi gerak mesin; bunyi tur dibuat suara-anim.py dari kolom lain
  writeFileSync(new URL(`../asset/3d/${M.file}-timeline.json`, import.meta.url), JSON.stringify(tl, null, 1));
  console.log(M.file, Object.entries(tl).map(([k, v]) => `${k}:${Array.isArray(v) ? v.length : v}`).join(" "));
}
