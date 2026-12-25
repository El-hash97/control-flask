// Hitungan satu takt Pabrik 3D tanpa WebGL, untuk `fast-anything scan -- node tools/beban.mjs`: keluarannya tetap, jadi perubahan hasil langsung ketahuan.
import { readFileSync } from "node:fs";
import { initialState, startShift, step } from "../src/engine.mjs";
import { denahMeter, flowOf, machinePose, moveAt, sandAt } from "../src/pabrik3d.mjs";

const layout = JSON.parse(readFileSync(new URL("../data/layout.json", import.meta.url))), D = denahMeter(layout);
const s0 = startShift(initialState(layout), "A"), F = flowOf(D, s0, step(s0).state), N = +(process.argv[2] ?? 1200);
let sum = 0;
for (let i = 0; i <= N; i++) {
  const u = i / N;
  for (const m of F.moves) { const p = moveAt(m, u), s = sandAt(D, m, u); sum += p.cope.x + p.cope.y + p.drag.z + p.cope.f + s.dy + (s.cope ? 1 : 0) + (s.drag ? 2 : 0); }
  for (const h of Object.values(machinePose(D, F, u))) sum += (h.x ?? 0) + (h.y ?? 0) + (h.z ?? 0) + (h.rx ?? 0) + (h.rz ?? 0);
}
console.log(`${N + 1} frame, ${F.moves.length} flask bergerak, jumlah pose ${sum.toFixed(6)}`);
