// Detik-detik kejadian satu loop animasi Mould M/C, dari fungsi pose yang sama dengan gambarnya.
//   node tools/timeline-anim.mjs  -> asset/3d/mould-mc-timeline.json (dibaca tools/suara-anim.py)
import { writeFileSync } from "node:fs";
import { ANIM_MOULD, timelineMould } from "../src/anim3d.mjs";

const tl = timelineMould(ANIM_MOULD);
writeFileSync(new URL("../asset/3d/mould-mc-timeline.json", import.meta.url), JSON.stringify(tl, null, 1));
console.log("timeline", Object.entries(tl).map(([k, v]) => `${k}:${Array.isArray(v) ? v.length : v}`).join(" "));
