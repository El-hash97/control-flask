// node test/pabrik3d.test.mjs — aturan denah Pabrik 3D (docs/plan-pabrik-3d.md, tahap 1)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { denahMeter, footprints, overlaps, outlineAt, PITCH_M, FLASK_M } from "../src/pabrik3d.mjs";
import { TOTAL, loopOrder } from "../src/engine.mjs";

const layout = JSON.parse(readFileSync(new URL("../data/layout.json", import.meta.url)));
const D = denahMeter(layout);
const near = (a, b, tol = 0.002) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const ids = (a, n) => Array.from({ length: n }, (_, i) => `${a}${String(i + 1).padStart(2, "0")}`);

// jumlah flask 1:1: 86 slot, nomor di slot + Out line = semua flask 1..TOTAL tepat sekali
assert.equal(Object.keys(D.slots).length, 86);
const nos = [...layout.slots.map((s) => s.no).filter((n) => n != null), ...layout.outline].sort((a, b) => a - b);
assert.deepEqual(nos, Array.from({ length: TOTAL }, (_, i) => i + 1));

// skala dari pitch line atas; line.py PITCH = 1750 mm
const T = ids("T", 11).flatMap((id) => [D.slots[id].x, ...(D.slots[id].x2 != null ? [D.slots[id].x2] : [])]);
T.slice(1).forEach((x, i) => near(x - T[i], PITCH_M));
assert.equal(new Set(ids("T", 11).map((id) => D.slots[id].z)).size, 1, "line atas lurus");

// baris lurus dan jarak antar flask cukup untuk panjang flask (sumbu panjang searah baris)
for (const [a, n] of [["A", 15], ["B", 15], ["C", 31], ["R", 6]]) {
  const row = ids(a, n).map((id) => D.slots[id]);
  assert.equal(new Set(row.map((p) => p.z)).size, 1, `baris ${a} lurus`);
  row.slice(1).forEach((p, i) => assert.ok(p.x - row[i].x > FLASK_M.x, `baris ${a}: flask ${i + 1}–${i + 2} bertumpuk`));
}
// kolom Barashi naik dari 81 (R06): flask bergeser menyamping, jadi jaraknya cukup ≥ lebar flask
const K = ["R06", "K01", "K02", "K03", "K04"].map((id) => D.slots[id]);
K.forEach((p) => near(p.x, K[0].x));
K.slice(1).forEach((p, i) => assert.ok(K[i].z - p.z > FLASK_M.z, "kolom Barashi bertumpuk"));

// tidak ada dua setengah flask yang bertumpuk, juga dengan Out line penuh 10 flask
assert.deepEqual(overlaps(footprints(D, layout.outline.length)), []);
assert.deepEqual(overlaps(footprints(D, 10)), []);
assert.ok(outlineAt(D, 9).z + FLASK_M.z / 2 <= D.outline.z1 + 0.6, "Out line 10 flask masih di kotaknya");

// urutan loop tetap sama dengan peta 2D: tiap langkah pindah ke slot tetangga (≤ 1 pitch baris, atau lewat transfer car)
const order = loopOrder("A");
// K02→K03: di Excel ada celah satu posisi di kolom Barashi (2,53 m); dipertahankan, isinya belum diketahui
const CAR = { "A01>C01": "left", "T01>A15": "mid", "K05>T11": "K", "K04>K05": "K", "R06>K01": "K", "K02>K03": "celah" };
order.forEach((id, i) => {
  const to = order[(i + 1) % order.length], a = D.slots[id], b = D.slots[to];
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const max = id[0] === "T" ? 2 * PITCH_M + 0.01 : 2.0; // line atas: satu takt = pasangan cope + drag maju 2 pitch
  if (!CAR[`${id}>${to}`]) assert.ok(d < max, `${id}→${to} melompat ${d.toFixed(2)} m`);
});
// transfer car tengah di antara Line A/B dan line atas; transfer car kiri di ujung kiri Line A/B
assert.ok(D.cars.mid.x > D.slots.A15.x + FLASK_M.x / 2 && D.cars.mid.x < D.slots.T01.x - FLASK_M.x / 2);
assert.ok(D.cars.left.x < D.slots.A01.x - FLASK_M.x / 2 && D.cars.left.x < D.slots.C01.x - FLASK_M.x / 2);
for (const r of ["A", "B", "T"]) assert.ok(D.rows[r] >= D.cars.mid.z0 && D.rows[r] <= D.cars.mid.z1, `rel tengah mencapai baris ${r}`);
for (const r of ["A", "B", "C"]) assert.ok(D.rows[r] >= D.cars.left.z0 && D.rows[r] <= D.cars.left.z1, `rel kiri mencapai baris ${r}`);

// 11 stasiun: 7 di line atas berurutan F/Closing → Mould M/C, satu Pouring per line, transfer car, Barashi
const st = D.stations;
assert.equal(st.length, 11);
const top = st.filter((s) => s.z === D.rows.T).map((s) => s.key);
assert.deepEqual(top, ["fclosing", "csjig", "vcheck", "scutter", "drill", "pouringcup", "mould"]);
// tiap stasiun di pasangan T-nya sendiri: jarak kelipatan 3,5 m (T07 antara Pouring cup dan Mould M/C tanpa stasiun)
st.filter((s) => s.z === D.rows.T).forEach((s, i, a) => { if (!i) return; const n = (s.x - a[i - 1].x) / (2 * PITCH_M); assert.ok(n >= 0.99 && Math.abs(n - Math.round(n)) < 0.01, `${s.name}: ${n}`); });
assert.deepEqual(st.filter((s) => s.key === "pouring").map((s) => s.line).sort(), ["A", "B"]);
// Pouring Line A/B membentang dari rel transfer car kiri sampai rel transfer car tengah, semua 15 mould di dalamnya
for (const s of st.filter((s) => s.key === "pouring")) {
  assert.equal(s.x0, D.cars.left.x); assert.equal(s.x1, D.cars.mid.x); assert.equal(s.z, D.rows[s.line]);
  for (const id of ids(s.line, 15)) assert.ok(D.slots[id].x - FLASK_M.x / 2 > s.x0 && D.slots[id].x + FLASK_M.x / 2 < s.x1, `${id} di luar pouring line`);
}
for (const s of st) assert.ok(s.axis === "x" || s.axis === "z");

// ---------- model pabrik (asset/3d/pabrik.glb dari pabrik.sculta), Y-up meter
const glb = readFileSync(new URL("../asset/3d/pabrik.glb", import.meta.url));
const G = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
const part = (name) => {
  const n = G.nodes.find((x) => x.name === name);
  assert.ok(n && n.mesh != null && !n.translation && !n.rotation, `node ${name} tanpa transformasi`);
  const prims = G.meshes[n.mesh].primitives, A = (p) => G.accessors[p.attributes.POSITION];
  const lo = [0, 1, 2].map((k) => Math.min(...prims.map((p) => A(p).min[k]))), hi = [0, 1, 2].map((k) => Math.max(...prims.map((p) => A(p).max[k])));
  return { lo, hi, tris: prims.reduce((s, p) => s + G.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0) };
};
const fs_ = part("flask_steel"), gear = part("flask_gear"), sandP = part("sand");
// ukuran = line.py: TOP_X × TOP_Y 1560 × 1000, FLASK_H 300 (bibir atas 297), roda WHEEL_R 60 di bawah dasar
near(fs_.hi[0] - fs_.lo[0], FLASK_M.x); near(fs_.hi[2] - fs_.lo[2], FLASK_M.z); near(fs_.lo[1], 0); near(fs_.hi[1], 0.297);
near(gear.lo[1], -0.12); near(sandP.hi[1], 0.298);
assert.ok(sandP.hi[0] - sandP.lo[0] < 1.0 && sandP.hi[2] - sandP.lo[2] < 0.8, "pasir di dalam lubang flask 1000 × 800");
// lubang pin ±0,6 m dari tengah (foto dan jawaban pengguna 2026-12-14), di flens atas tengah (±0,65 m, muka atas 297 mm):
// lubang rata di kedua sisi (+X lebih kecil), tembus ke muka bawah 252 mm; cincin bush menonjol hanya di cope sisi -X,
// karena muka atas drag = muka pisah (cincin di drag akan mengganjal cope)
const PIN = 0.6, bush = part("flask_bush"), hole = part("flask_hole");
near((bush.lo[0] + bush.hi[0]) / 2, -PIN); near((bush.lo[2] + bush.hi[2]) / 2, 0);
near(bush.lo[1], 0.297); assert.ok(bush.hi[1] > 0.305, "cincin bush menonjol di atas flens atas");
near(hole.hi[1], 0.298); assert.ok(hole.lo[1] < 0.252 && hole.hi[0] < 0.65, "lubang rata, tembus ke muka bawah, di dalam flens atas");
assert.ok(-PIN - hole.lo[0] > hole.hi[0] - PIN, "lubang sisi +X lebih kecil dari sisi -X");
// anggaran segitiga: ≤ 500 per setengah flask, 176 setengah + pasir ≤ 80 ribu
const base = ["flask_steel", "flask_plate", "flask_boss", "flask_hole"].reduce((s, n) => s + part(n).tris, 0);
const copeT = base + bush.tris, dragT = base + gear.tris;
assert.ok(copeT <= 500 && dragT <= 500, `cope ${copeT}, drag ${dragT} segitiga`);
const flaskT = (TOTAL * (copeT + dragT + 2 * sandP.tris)) / 1000;
assert.ok(flaskT <= 80, `${flaskT} ribu segitiga untuk ${TOTAL} flask`);

console.log("pabrik3d.test: OK", `flask ${flaskT.toFixed(1)} ribu segitiga (cope ${copeT}, drag ${dragT}),`, `denah ${D.size.w} × ${D.size.d} m, ${(D.s * 1000).toFixed(2)} mm/pt`);
