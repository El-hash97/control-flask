// node test/pabrik3d.test.mjs — aturan Pabrik 3D (docs/plan-pabrik-3d.md): denah (tahap 1), flask (2), jalur dan kereta (3), gerak satu takt (4)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keyAt } from "../src/anim3d.mjs";
import { denahMeter, footprints, overlaps, outlineAt, tracks, support, trackItems, restPoses, flowOf, moveAt, flipped, HALF_H, PITCH_M, FLASK_M, LINE_Y, CAR_HALF } from "../src/pabrik3d.mjs";
import { TOTAL, loopOrder, initialState, startShift, step } from "../src/engine.mjs";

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

// ---------- tahap 3: tidak ada flask melayang. Kedua pasang roda drag tiap slot di atas rel jalur atau deck kereta;
// pengecualian K05 (ditopang mesin Barashi, tahap 5) dan Out line (berdiri di lantai).
const TR = tracks(D), sup = {};
for (const f of footprints(D, 0)) sup[f.id] = support(D, TR, f.x, f.z);
assert.deepEqual(Object.keys(sup).filter((id) => !sup[id] && id !== "K05"), [], "flask tanpa penopang");
assert.equal(sup.R04, "car:st", "R04 di deck kereta st70");
for (const r of ["A", "B", "C", "T"]) assert.equal(sup[r + "01"], r, `${r}01 di jalurnya`);
// deck kereta di posisi diam tidak menabrak flask tetangga (R03/R05 di sebelah kereta st70)
for (const c of TR.cars) for (const f of footprints(D, 0)) if (Math.abs(f.z - c.rest) < 0.05 && sup[f.id] !== "car:" + c.id)
  assert.ok(Math.abs(f.x - c.x) >= CAR_HALF + FLASK_M.x / 2 - 0.02, `deck ${c.id} menabrak ${f.id}`);
// tinggi (GLB, y = atas, 0 = dasar flask): rel jalur dan rel deck = dasar roda drag; atas rol = dasar cope (≤ 4 mm);
// kaki jalur dan rel kereta di lantai; roda kereta di atas rel kereta
near(part("trk_rail").hi[1], gear.lo[1]); near(part("car_deck").lo[1], part("trk_rail").lo[1]);
near(part("trk_roll").hi[1], 0, 0.004); near(part("car_deck").hi[1], 0, 0.004);
near(part("trk_leg").lo[1], -LINE_Y); near(part("car_rail").lo[1], -LINE_Y); near(part("car_wheel").lo[1], part("car_rail").hi[1]);
assert.ok(part("car_deck").hi[0] - part("car_deck").lo[0] <= 2 * CAR_HALF + 1e-6, "deck sepanjang CAR_HALF");
// anggaran jalur ≤ 35 ribu segitiga (rol paling banyak)
let rolls = 0, legs = 0;
for (const t of TR.line) { const it = trackItems(t); rolls += it.rolls.length; legs += it.legs.length; assert.ok([...it.rolls, ...it.legs].every((x) => x >= t.a0 && x <= t.a1)); }
const trackT = (rolls * part("trk_roll").tris + legs * part("trk_leg").tris + TR.line.length * (part("trk_rail").tris + part("trk_frame").tris)
  + 2 * (part("car_deck").tris + part("car_body").tris + part("car_wheel").tris)) / 1000;
assert.ok(trackT <= 35, `jalur ${trackT} ribu segitiga`);

// ---------- tahap 4: 88 flask mengalir satu takt mengikuti step()
const POSE = (p) => [p.x, p.y, p.z, p.f].map((v) => +v.toFixed(4)).join();
const samePose = (a, b, msg) => { for (const h of ["cope", "drag"]) assert.equal(POSE(a[h]), POSE(b[h]), `${msg} ${h}`); };
// kotak setengah flask; saat berputar di sumbu x tinggi dan lebarnya melebar
const box = (p) => { const a = p.f * Math.PI, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hz = (FLASK_M.z / 2) * c + (HALF_H / 2) * s, hy = (HALF_H / 2) * c + (FLASK_M.z / 2) * s, y = p.y + HALF_H / 2;
  return [p.x - FLASK_M.x / 2, p.x + FLASK_M.x / 2, y - hy, y + hy, p.z - hz, p.z + hz]; };
const hit = (a, b, e = 0.004) => a[0] < b[1] - e && b[0] < a[1] - e && a[2] < b[3] - e && b[2] < a[3] - e && a[4] < b[5] - e && b[4] < a[5] - e;

assert.deepEqual(["T06", "T05", "T04", "T03", "T02", "T01"].map((id) => flipped(D, id)), [false, false, true, true, true, false], "cope terbalik sesudah Drill sampai C/S Jig");
let st4 = startShift(initialState(layout), "A"), takts = 0;
const byNo = (F) => new Map(F.moves.map((m) => [m.no, m]));
for (let n = 0; n < 60; n++) { // melewati Line A dan B serta pergantian line
  const next = step(st4).state, F = flowOf(D, st4, next), a = restPoses(D, st4), b = restPoses(D, next);
  assert.equal(a.size, TOTAL, "88 flask di scene");
  assert.ok(F, "satu langkah = aliran");
  const moved = new Set(F.moves.map((m) => m.no));
  for (const m of F.moves) { samePose(moveAt(m, 0), a.get(m.no), `flask ${m.no} mulai ${m.from}`); samePose(moveAt(m, 1), b.get(m.no), `flask ${m.no} selesai ${m.to}`); }
  for (const [no, p] of a) if (!moved.has(no)) samePose(p, b.get(no), `flask ${no} diam`);
  if (n < 3 || st4.active !== next.active || n === 45) { // tabrakan dan penopang kereta sepanjang gerak
    takts++;
    const mv = byNo(F);
    for (let u = 0; u <= 1; u += 0.01) {
      const all = [];
      for (const [no, p] of a) { const q = mv.has(no) ? moveAt(mv.get(no), u) : p; all.push([no + " cope", q.cope], [no + " drag", q.drag]); }
      const bx = all.map(([k, p]) => [k, box(p)]).sort((a, b) => a[1][0] - b[1][0]); // urut x: pasangan yang berjauhan dilewati
      for (let i = 0; i < bx.length; i++) {
        assert.ok(bx[i][1][2] > 0.1, `${bx[i][0]} menembus lantai/rol`);
        for (let j = i + 1; j < bx.length && bx[j][1][0] < bx[i][1][1]; j++) assert.ok(!hit(bx[i][1], bx[j][1]), `u=${u.toFixed(2)}: ${bx[i][0]} menabrak ${bx[j][0]}`);
      }
      for (const c of ["left", "mid"]) for (const [k, p] of all) if (k.endsWith("drag") && Math.abs(p.x - D.cars[c].x) < 0.4 && p.z >= D.cars[c].z0 && p.z <= D.cars[c].z1)
        assert.ok(Math.abs(keyAt(F.cars[c], u) - p.z) < 0.02, `u=${u.toFixed(2)}: ${k} di atas kolong, kereta ${c} tidak di bawahnya`);
    }
  }
  st4 = next;
}
assert.ok(takts >= 5, "pergantian line ikut diuji");
const sw = { ...st4, outline: [...st4.outline].reverse() };
assert.equal(flowOf(D, st4, sw), null, "edit/tukar bukan aliran");
assert.equal(flowOf(D, st4, step(step(st4).state).state), null, "lompat dua takt bukan aliran");

console.log("pabrik3d.test: OK", `flask ${flaskT.toFixed(1)} ribu segitiga (cope ${copeT}, drag ${dragT}), jalur ${trackT.toFixed(1)} ribu (${rolls} rol, ${legs} kaki),`, `denah ${D.size.w} × ${D.size.d} m, ${(D.s * 1000).toFixed(2)} mm/pt`);
