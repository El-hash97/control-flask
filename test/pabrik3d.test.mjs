// node test/pabrik3d.test.mjs — aturan Pabrik 3D (docs/plan-pabrik-3d.md): denah (tahap 1), flask (2), jalur dan kereta (3), gerak satu takt (4)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keyAt } from "../src/anim3d.mjs";
import { PO } from "../src/anim-pouring.mjs";
import { CUP_X, denahMeter, footprints, overlaps, outlineAt, tracks, support, trackItems, restPoses, flowOf, moveAt, flipped, machines, stations, rayTris, rayFlask, hopPose, slotPose, machinePose, heatAt, sources, sandAt, unstep, hasSand, PIT, HALF_H, PITCH_M, FLASK_M, LINE_Y, AB_Y, CAR_HALF, BP, bangunAt, tumbuh } from "../src/pabrik3d.mjs";
import { CUP, gedung, heatOf, butir, MAX_ASAP } from "../src/pabrik-suasana.mjs";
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
assert.ok(D.rows.B - D.rows.A >= 7, "Line A dan B berjarak lebar (pengguna 2027-01-01)");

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
// flask pouring lebih rendah dari line lain, dan tiap flask punya celah di depan plat nomornya (sideM: x 0,13..0,53; drag y 0,04..0,24, cope 0,34..0,54)
assert.ok(slotPose(D, "A08").drag.y === AB_Y && slotPose(D, "B08").drag.y === AB_Y && AB_Y < LINE_Y && slotPose(D, "C08").drag.y === LINE_Y);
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
// kotak setengah flask; saat berputar di sumbu clamp (z) panjang dan tingginya berubah
const box = (p) => { const a = p.f * Math.PI, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hx = (FLASK_M.x / 2) * c + (HALF_H / 2) * s, hy = (HALF_H / 2) * c + (FLASK_M.x / 2) * s, y = p.y + HALF_H / 2;
  return [p.x - hx, p.x + hx, y - hy, y + hy, p.z - FLASK_M.z / 2, p.z + FLASK_M.z / 2]; };
const hit = (a, b, e = 0.004) => a[0] < b[1] - e && b[0] < a[1] - e && a[2] < b[3] - e && b[2] < a[3] - e && a[4] < b[5] - e && b[4] < a[5] - e;

assert.deepEqual(["T06", "T05", "T04", "T03", "T02", "T01"].map((id) => flipped(D, id)), [false, false, true, true, true, false], "cope terbalik sesudah Drill sampai C/S Jig");
// ---------- tahap 5: segitiga semua mesin di denah (bagian diam + node bergerak di posisi diamnya), kotak batas per segitiga.
// Bentuknya balok sejajar sumbu, jadi kotak batas segitiga hampir sama dengan segitiganya; bidang miring dinilai lebih besar (aman).
const buf = readFileSync(new URL("../asset/3d/pabrik-mesin.glb", import.meta.url)), jl = buf.readUInt32LE(12), MG = JSON.parse(buf.subarray(20, 20 + jl)), bin = buf.subarray(28 + jl);
assert.ok(CUP_X > 0 && Math.abs(CUP.x - CUP_X) < 0.02 && CUP.z < 0, "pouring cup di kiri bawah dilihat operator (+x, -z), sama untuk tekstur, mesin, dan ladle");
const PLACES = machines(D), solid = [], nodes = []; // solid: bagian diam [stasiun ke-, "id.node", kotak]; nodes: bagian bergerak, segitiga lokal
let meshT = 0;
const spin = ([x, y, z], h) => { // urutan sama dengan Euler XYZ three.js: z, lalu y, lalu x (ry hanya mata bor)
  const [a, b] = [Math.cos(h.rz ?? 0), Math.sin(h.rz ?? 0)]; [x, y] = [x * a - y * b, x * b + y * a];
  const [c, d] = [Math.cos(h.ry ?? 0), Math.sin(h.ry ?? 0)]; [x, z] = [x * c + z * d, z * c - x * d];
  const [e, f] = [Math.cos(h.rx ?? 0), Math.sin(h.rx ?? 0)]; return [x, y * e - z * f, y * f + z * e]; };
const quat = ([x, y, z], q) => { if (!q) return [x, y, z]; const [a, b, c, w] = q, t = [2 * (b * z - c * y), 2 * (c * x - a * z), 2 * (a * y - b * x)]; return [x + w * t[0] + b * t[2] - c * t[1], y + w * t[1] + c * t[0] - a * t[2], z + w * t[2] + a * t[1] - b * t[0]]; };
const triBox = (W, I, i) => { const t = [W[I[i]], W[I[i + 1]], W[I[i + 2]]]; return [0, 1, 2].flatMap((k) => [Math.min(...t.map((v) => v[k])), Math.max(...t.map((v) => v[k]))]); };
for (const n of MG.nodes) if (n.mesh != null) {
  const [mod, node] = n.name.split("_"), p = MG.meshes[n.mesh].primitives[0], [pa, ia] = [p.attributes.POSITION, p.indices].map((i) => MG.accessors[i]), off = (a) => (MG.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0);
  assert.ok(PLACES.some((q) => q.m === mod), `modul ${mod} tidak dipasang di denah`);
  const P = Array.from({ length: pa.count }, (_, i) => quat([0, 1, 2].map((k) => bin.readFloatLE(off(pa) + i * (MG.bufferViews[pa.bufferView].byteStride ?? 12) + k * 4) * (n.scale?.[k] ?? 1)), n.rotation).map((v, k) => v + (n.translation?.[k] ?? 0)));
  const I = Array.from({ length: ia.count }, (_, i) => (ia.componentType === 5125 ? bin.readUInt32LE(off(ia) + i * 4) : bin.readUInt16LE(off(ia) + i * 2)));
  PLACES.forEach((q, qi) => {
    if (q.m !== mod) return;
    meshT += I.length / 3;
    if (!/^s\d?$/.test(node)) return nodes.push({ qi, q, k: q.id + "." + node, name: n.name, P, I });
    const W = P.map(([x, y, z]) => [x + q.x, y + LINE_Y + q.y, z * q.mz + q.z]);
    for (let i = 0; i < I.length; i += 3) solid.push([qi, `${q.id}.${node}`, triBox(W, I, i)]);
  });
}
const nodeAt = (n, h) => n.P.map((v) => { const [x, y, z] = spin([v[0], v[1] * (h.sy ?? 1), v[2] * n.q.mz], h); return [x + n.q.x + (h.x ?? 0), y + LINE_Y + n.q.y + (h.y ?? 0), z + n.q.z + (h.z ?? 0)]; });
assert.ok(meshT / 1000 <= 60, `mesin ${meshT} segitiga`);
for (const [, k, b] of solid) assert.ok(b[2] >= -0.03, `${k} menembus lantai (${b[2].toFixed(2)})`);
assert.equal(new Set(PLACES.map((q) => q.m)).size, new Set(MG.nodes.filter((n) => n.mesh != null).map((n) => n.name.split("_")[0])).size);
// mesin stasiun berbeda tidak saling menembus (bagian satu stasiun, mis. drill + rot + panel, boleh bersentuhan)
const near2 = (a, b, e) => a[0] < b[1] - e && b[0] < a[1] - e && a[2] < b[3] - e && b[2] < a[3] - e && a[4] < b[5] - e && b[4] < a[5] - e;
const groupOf = (() => { let g = 0; return PLACES.map((q) => (["panel", "lamp"].includes(q.m) ? g : q.m === "rot" ? "rot" + q.x : ["pbay", "samping", "ujung", "cerobong", "vent", "blower", "pouring", "silang"].includes(q.m) ? "pour" : ["tunnel", "cover", "tutup", "tcar", "ram", "kaki", "cage"].includes(q.m) ? "tcar" : ++g)); })();
const clash = new Set();
const ord = [...solid].sort((a, b) => a[2][0] - b[2][0]);
for (let i = 0; i < ord.length; i++) for (let j = i + 1; j < ord.length && ord[j][2][0] < ord[i][2][1]; j++) if (groupOf[ord[i][0]] !== groupOf[ord[j][0]]) {
  // segitiga pipih: beri tebal nol, jadi dua bidang yang bersilangan tetap terdeteksi lewat toleransi negatif
  if (near2(ord[i][2], ord[j][2], -0.001)) clash.add(`${ord[i][1]} × ${ord[j][1]}`);
}
assert.deepEqual([...clash], [], "mesin saling menembus");
// yang boleh bersentuhan dengan flask: tidak ada. Jalur flask satu takt diperiksa bersama tabrakan flask di bawah.
const cells = new Map(); // petak 1 m di sumbu x, supaya tiap flask hanya dibandingkan dengan mesin di sekitarnya
for (const q of solid) for (let c = Math.floor(q[2][0]); c <= q[2][1]; c++) cells.has(c) ? cells.get(c).push(q) : cells.set(c, [q]);
const solidHits = (bx) => { const out = new Set(); for (let c = Math.floor(bx[0]); c <= bx[1]; c++) for (const [, k, b] of cells.get(c) ?? []) if (near2(b, bx, 0.004)) out.add(k); return [...out]; };
for (const r of ["A", "B"]) for (const id of ids(r, 15)) { const P = solid.filter(([, k]) => k.startsWith("samping" + id + ".")).map((q) => q[2]), x = D.slots[id].x;
  assert.ok(P.length && Math.min(...P.map((b) => b[2])) < 0.01, `${id} tertutup sampai lantai`);
  for (const y of [0.04, 0.34]) assert.ok(!P.some((b) => b[0] < x + 0.53 && b[1] > x + 0.13 && b[2] < AB_Y + y + 0.2 && b[3] > AB_Y + y), `nomor ${id} tertutup pelat`); }
assert.equal(support(D, TR, D.slots.K05.x, D.slots.K05.z), null);
const railB = solid.filter(([, k, b]) => k === "barashi.s" && Math.abs(b[3] - (LINE_Y - 0.12)) < 1e-3 && b[2] === b[3]);
assert.ok(Math.min(...railB.map((q) => q[2][0])) <= D.slots.K05.x - 0.54 && Math.max(...railB.map((q) => q[2][1])) >= D.slots.K05.x + 0.54, "K05 berdiri di rel Barashi");

// node bergerak di titik u: { k, kotak, W }
const nodesAt = (F, u) => { const pose = machinePose(D, F, u); return nodes.flatMap((n) => { const h = pose[n.k]; assert.ok(h, `${n.k} punya pose`); if (h.off) return []; const W = nodeAt(n, h); return [{ ...n, W, bx: [0, 1, 2].flatMap((k) => W.reduce(([a, b], v) => [Math.min(a, v[k]), Math.max(b, v[k])], [9e9, -9e9])) }]; }); };
const clip = (P, bx, e) => { // potong segitiga dengan kotak: kotak batas saja salah lapor untuk segitiga besar yang miring (badan ladle)
  for (let k = 0; k < 6 && P.length; k++) { const a = k >> 1, s = k % 2 ? -1 : 1, d = (p) => s * (p[a] - bx[k]) - e, Q = [];
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], m = d(p), n = d(q); if (m > 0) Q.push(p); if (m > 0 !== n > 0) Q.push(p.map((v, j) => v + ((q[j] - v) * m) / (m - n))); }); P = Q; }
  return P.length > 0; };
const nodeHit = (n, bx, e = 0.004) => { if (!near2(n.bx, bx, e)) return false; for (let i = 0; i < n.I.length; i += 3) if (near2(triBox(n.W, n.I, i), bx, e) && clip([0, 1, 2].map((j) => n.W[n.I[i + j]]), bx, e)) return true; return false; };
assert.ok(clip([[0, 0, 0], [2, 0, 0], [0, 2, 0]], [0.1, 0.5, 0.1, 0.5, -1, 1], 0) && !clip([[0, 0, 0], [2, 0, 0], [0, 2, 0]], [1.5, 2, 1.5, 2, -1, 1], 0), "clip");
// yang memang memegang atau membawa flask yang bergeser: deck, puller/pusher, gantry Barashi, core di cavity drag
const HOLD = /^(tcar|ram.|core\d|barashi\.(lifter|pad))/;

let st4 = startShift(initialState(layout), "A"), takts = 0;
const byNo = (F) => new Map(F.moves.map((m) => [m.no, m]));
for (let n = 0; n < 60; n++) { // melewati Line A dan B serta pergantian line
  const next = step(st4).state, F = flowOf(D, st4, next), a = restPoses(D, st4), b = restPoses(D, next);
  assert.equal(a.size, TOTAL, "88 flask di scene");
  assert.ok(F, "satu langkah = aliran");
  if (n === 0 || n === 23) assert.ok(new Set(F.pour.ladle.z.map(([, z]) => z)).size === 2, `takt ${n}: ladle menyeberang`);
  const moved = new Set(F.moves.map((m) => m.no));
  for (const m of F.moves) { samePose(moveAt(m, 0), a.get(m.no), `flask ${m.no} mulai ${m.from}`); samePose(moveAt(m, 1), b.get(m.no), `flask ${m.no} selesai ${m.to}`); }
  for (const [no, p] of a) if (!moved.has(no)) samePose(p, b.get(no), `flask ${no} diam`);
  if (n < 3 || n === 14 || n === 23 || st4.active !== next.active || n === 45) { // tabrakan dan penopang kereta sepanjang gerak
    takts++;
    const mv = byNo(F), bad = new Set(), slotOf = new Map(Object.entries(st4.slots).map(([id, no]) => [no, id]));
    for (let u = 0; u <= 1; u += 0.01) {
      const all = [];
      for (const [no, p] of a) { const q = mv.has(no) ? moveAt(mv.get(no), u) : p; all.push([no + " cope", q.cope], [no + " drag", q.drag]); }
      const bx = all.map(([k, p]) => [k, box(p)]).sort((a, b) => a[1][0] - b[1][0]); // urut x: pasangan yang berjauhan dilewati
      for (let i = 0; i < bx.length; i++) {
        const [x0, x1, y0, y1, z0, z1] = bx[i][1], inPit = Math.abs((x0 + x1) / 2 - D.cars.left.x) < 0.01;
        assert.ok(y0 > (inPit ? -PIT.depth + 0.5 : 0.1), `${bx[i][0]} menembus lantai/rol`);
        if (inPit && y0 < 0.1) assert.ok(y1 <= -0.04 || ["A", "B", "C"].some((r) => z0 >= D.rows[r] - PIT.hole && z1 <= D.rows[r] + PIT.hole), `u=${u.toFixed(2)}: ${bx[i][0]} menabrak grating`);
        if (n < 2) for (const k of solidHits(bx[i][1])) bad.add(`${k} × ${slotOf.get(+bx[i][0].split(" ")[0])} ${bx[i][0].split(" ")[1]}`);
        for (let j = i + 1; j < bx.length && bx[j][1][0] < bx[i][1][1]; j++) assert.ok(!hit(bx[i][1], bx[j][1]), `u=${u.toFixed(2)}: ${bx[i][0]} menabrak ${bx[j][0]}`);
      }
      if (n < 2 || n === 14 || n === 23) { // n = 0 dan 23 (line pertama 23 dorongan, dandori): ladle menyeberang A → B dan B → A; 14: kembali ke depan. Mesin diam atau minggir saat flask bergeser lewat; ladle dan gantry tidak menembus tiang
        const N = nodesAt(F, u), P0 = F.moves.flatMap((m) => ["cope", "drag"].map((h) => [m, h, moveAt(m, u)[h], moveAt(m, Math.min(1, u + 0.004))[h]])).filter(([, , p, q]) => Math.hypot(p.x - q.x, p.z - q.z) > 1e-3);
        for (const [m, h, p] of P0) for (const nd of N) if (!HOLD.test(nd.k) && nodeHit(nd, box(p))) bad.add(`${nd.k} × ${m.from} ${h} bergeser u=${u.toFixed(2)}`);
        const h0 = machinePose(D, F, u), h1 = machinePose(D, F, Math.min(1, u + 0.004)), go = new Set(P0.map(([m, h]) => `${m.no} ${h}`)); // ladle dan gantry yang bergeser tidak menyapu flask yang diam
        for (const nd of N) if (/^(pour|barashi\.(lifter|pad))/.test(nd.k) && ["x", "z"].some((v) => { const k = nd.k.replace(/pad[np]/, "lifter"); return Math.abs((h0[k][v] ?? 0) - (h1[k][v] ?? 0)) > 1e-3; })) // pad yang menjepit di tempat boleh menyentuh
          for (const [k, b] of bx) if (!go.has(k) && nodeHit(nd, b)) bad.add(`${nd.k} bergeser × ${k} u=${u.toFixed(2)}`);
        for (const nd of N) if (/^(pour|barashi\.(lifter|pad))/.test(nd.k)) {
          if (nd.k.startsWith("barashi") && nodeHit(nd, N.filter((q) => q.k === "barashi.rod").reduce((a, q) => a.map((v, i) => (i % 2 ? Math.max(v, q.bx[i]) : Math.min(v, q.bx[i]))), [9e9, -9e9, 9e9, -9e9, 9e9, -9e9]))) bad.add(`${nd.k} × barashi.rod u=${u.toFixed(2)}`);
          for (const [, k, b] of solid) if (near2(nd.bx, b, 0) && !k.startsWith("tunnel") && nodeHit(nd, [b[0] - 0.002, b[1] + 0.002, b[2] - 0.002, b[3] + 0.002, b[4] - 0.002, b[5] + 0.002], 0)) bad.add(`${nd.k} × ${k} u=${u.toFixed(2)}`);
        }
      }
      for (const c of ["left", "mid"]) for (const [k, p] of all) if (k.endsWith("drag") && Math.abs(p.x - D.cars[c].x) < 0.4 && p.z >= D.cars[c].z0 && p.z <= D.cars[c].z1)
        assert.ok(Math.abs(keyAt(F.cars[c], u) - p.z) < 0.02 && Math.abs(LINE_Y + keyAt(F.cars[c === "mid" ? "midLift" : "lift"], u) - p.y) < 0.02, `u=${u.toFixed(2)}: ${k} di atas kolong, kereta ${c} tidak di bawahnya`);
    }
    assert.deepEqual([...bad], [], "mesin × flask");
  }
  // akhir takt = awal takt berikutnya untuk semua node (core berganti nama: yang dipasang jadi core di T02, lalu T01), dan pasir
  { const e = machinePose(D, F, 1), G = flowOf(D, next, step(next).state), s = machinePose(D, G, 0), as = { "core1.c": "core2.c", "core2.c": "core3.c" };
    for (const k in e) { const a = e[k], b = s[as[k] ?? k]; if (k === "core3.c") { assert.ok(a.off && s["core1.c"].off); continue; }
      for (const v of ["x", "y", "z", "rx", "rz"]) { const d = (a[v] ?? 0) - (b[v] ?? 0); assert.ok(Math.abs(/^r/.test(v) ? Math.sin(d) : d) < 1e-3, `takt ${n}: ${k}.${v} melompat ${d}`); } }
    for (const m of G.moves) { const q = F.moves.find((x) => x.no === m.no); if (q) { const a = sandAt(D, q, 1), b = sandAt(D, m, 0); assert.deepEqual([a.cope, a.drag], [b.cope, b.drag], `pasir ${m.no} di ${m.from}`); } }
    for (const [id, no] of Object.entries(next.slots)) { const q = F.moves.find((x) => x.no === no); if (q) assert.equal(sandAt(D, q, 1).drag, hasSand(D, id), `pasir di ${id}`); } }
  if (next.count > 0) { const F2 = flowOf(D, unstep(next), next); assert.deepEqual(F2.moves, F.moves, "unstep = kebalikan step"); }
  st4 = next;
}
assert.ok(takts >= 5, "pergantian line ikut diuji");
// satu ladle, selalu di line yang flasknya diam (permintaan 2026-12-26); menuang tepat di mould ke-n line itu
{ assert.equal(PLACES.filter((q) => q.m === "pouring").length, 1, "satu ladle");
  const at = (F, u) => { const h = machinePose(D, F, u)["pour.ladle"], p = PLACES.find((q) => q.id === "pour"); return [p.x + h.x - CUP_X, p.z + h.z - PO.yt]; };
  let s = startShift(initialState(layout), "A"), last = null, line = new Set();
  for (let n = 0; n < 47; n++) {
    if (n === 20) s = { ...s, hold: 1 }; // "ulangi line": Line B diisi dua kali, ladle tetap di Line A
    const next = step(s).state, F = flowOf(D, s, next, last), diam = s.active === "A" ? "B" : "A", pindah = last ? last !== diam : s.count === 0;
    let mulai = false;
    for (let u = 0; u <= 1; u += 0.02) {
      const [x0, z] = at(F, u), o = machinePose(D, F, u).stream;
      if (!pindah || u >= 0.14) assert.ok(Math.abs(z - D.rows[diam]) < 1e-3, `takt ${n} u=${u.toFixed(2)}: ladle di z ${z}, line yang diam ${diam}`);
      if (Object.values(D.rows).every((r) => Math.abs(z - r) > 1e-3)) assert.ok(Math.abs(x0 + CUP_X - D.cars.left.x) < 1e-3, `takt ${n}: ladle menyeberang di x ${x0}, bukan di depan`);
      if (o) mulai = true; assert.ok(mulai || !F.pour.on || heatAt(F, u) < 0.02, `takt ${n} u=${u.toFixed(2)}: mould panas sebelum dituang`);
      if (o) { const x = D.slots[diam + String(s.count + 1).padStart(2, "0")].x + CUP_X; assert.ok(Math.abs(o.x - x) < 1e-3 && Math.abs(o.z - (D.rows[diam] + PO.cupY)) < 0.12, `takt ${n}: menuang di ${o.x}, ${o.z}`); line.add(diam); }
    }
    assert.equal(heatAt(F, 1), 1);
    const G = flowOf(D, next, step(next).state, diam), a = at(F, 1), b = at(G, 0); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3, `takt ${n}: ladle melompat`);
    last = diam; s = next;
  }
  assert.equal(line.size, 2, "kedua line dituang"); }
// setir dan tutup setengah di belakang (permintaan 2026-12-26): spout ke mould, tutup di sisi seberangnya, setir di lengan +X sejajar poros gearbox
{ const s = startShift(initialState(layout), "A"), N = nodesAt(flowOf(D, s, step(s).state), 0), mid = (name) => { const b = N.find((n) => n.name === name).bx; return [0, 2, 4].map((i) => (b[i] + b[i + 1]) / 2); };
  const [x, , z] = mid("pouring_ladle_melt").map((v, i) => (i === 2 ? mid("pouring_ladle_liner")[2] : v)), row = Object.values(D.rows).reduce((a, r) => (Math.abs(r - z) < Math.abs(a - z) ? r : a)), kemould = Math.sign(row - z);
  assert.ok((mid("pouring_ladle_liner2")[2] - z) * kemould > 0.3, "spout menghadap mould");
  assert.ok((mid("pouring_ladle_steel")[2] - z) * kemould < -0.1, "tutup setengah di belakang, menjauhi spout");
  assert.ok(mid("pouring_hwheel_dark")[0] - x > 0.6 && mid("pouring_bail_cast")[0] - x > 0.4, "setir dan gearbox di lengan +X");
  { const box = (name) => N.find((n) => n.name === name).bx, p = box("pouring_bail_orange"), w = box("pouring_hwheel_dark"), k = box("pouring_kabel_black"), c = box("pouring_bail_cream"); // pendant di dudukan: kanan setir = menjauhi mould, setinggi setir, tersambung kabel
    assert.ok((kemould > 0 ? w[4] - p[5] : p[4] - w[5]) > 0.02 && p[2] < w[3] && p[3] > w[2], "pendant di sebelah kanan setir"); assert.ok(near2(k, c, 0) && near2(c, p, 0), "kabel sampai ke pendant"); }
  near(mid("pouring_hwheel_chrome")[1], mid("pouring_bail_cast")[1] + 0.13, 0.03); }
const sw = { ...st4, outline: [...st4.outline].reverse() };
assert.equal(flowOf(D, st4, sw), null, "edit/tukar bukan aliran");
assert.equal(flowOf(D, st4, step(step(st4).state).state), null, "lompat dua takt bukan aliran");

// ---------- tahap 7: antarmuka
{ const ST = stations(D), html = readFileSync(new URL("../build.mjs", import.meta.url), "utf8");
  assert.equal(new Set(ST.map((s) => s.key)).size, 10, "10 stasiun");
  for (const s of ST) assert.ok(html.includes(`  ${s.key}: animDlg("${s.key}"`), `${s.key} punya popup`);
  // label tidak tertanam di mesinnya: di atas semua bagian diam dalam 0,6 m dari titik label
  for (const s of ST) for (const [name, x, y, z] of s.tags) for (const [, k, b] of solid) assert.ok(!(b[0] < x + 0.1 && b[1] > x - 0.1 && b[4] < z + 0.1 && b[5] > z - 0.1 && b[3] > y), `label ${name} di dalam ${k} (puncak ${b[3].toFixed(2)})`);
  const tri = [[0, 0, 0, 2, 0, 0, 0, 2, 0], [0, 1, 2]];
  assert.deepEqual(rayTris(...tri, [0.5, 0.5, 3], [0, 0, -1]), [3, 0]); assert.equal(rayTris(...tri, [1.5, 1.5, 3], [0, 0, -1])[1], -1, "di luar segitiga"); assert.equal(rayTris(...tri, [0.5, 0.5, -3], [0, 0, -1])[1], -1, "di belakang");
  const f = { x: 5, y: 0.7, z: -4 };
  assert.ok(Math.abs(rayFlask(f, [5.2, 10, -4.1], [1e-9, -1, 1e-9]) - (10 - 0.7 - HALF_H)) < 1e-6); assert.equal(rayFlask(f, [7, 10, -4], [1e-9, -1, 1e-9]), Infinity);
  const a = slotPose(D, "C10"), b = slotPose(D, "F01");
  samePose(hopPose(a, b, 0), a, "tukar mulai"); samePose(hopPose(a, b, 1), b, "tukar selesai");
  for (let k = 0; k < 1; k += 0.01) { const p = hopPose(a, b, k), q = hopPose(a, b, k + 0.01); if (Math.abs(p.drag.x - q.drag.x) > 1e-6) assert.ok(p.drag.y > LINE_Y + 2 * HALF_H + 1, "flask melayang di atas flask lain saat bergeser"); }
}
// ---------- tahap 8: flask versi jauh = ukuran luar dan warna yang sama, paling banyak 100 segitiga
{ const b = readFileSync(new URL("../asset/3d/pabrik-jauh.glb", import.meta.url)), J = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  const info = (g, name) => { const n = g.nodes.find((x) => x.name === name), p = g.meshes[n.mesh].primitives[0], a = g.accessors[p.attributes.POSITION]; assert.ok(!n.translation && !n.rotation && !n.scale, name); return { a, tris: g.accessors[p.indices].count / 3, color: g.materials[p.material].pbrMetallicRoughness.baseColorFactor }; };
  let tris = 0;
  for (const n of ["steel", "plate"]) { const f = info(J, "far_" + n), o = info(G, "flask_" + n); tris += f.tris; for (const k of [0, 1, 2]) { near(f.a.min[k], o.a.min[k], 0.002); near(f.a.max[k], o.a.max[k], 0.002); near(f.color[k], o.color[k]); } }
  assert.ok(tris <= 100, `flask jauh ${tris} segitiga`);
}
// ---------- realisme: gedung, panas mould, partikel (src/pabrik-suasana.mjs)
{ const b = readFileSync(new URL("../asset/3d/pabrik-gedung.glb", import.meta.url)), jl = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl), GD = gedung(D), mods = {};
  for (const n of J.nodes) if (n.mesh != null) { const p = J.meshes[n.mesh].primitives[0], [pa, ia] = [p.attributes.POSITION, p.indices].map((i) => J.accessors[i]), off = (a) => (J.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0);
    const P = Array.from({ length: pa.count }, (_, i) => quat([0, 1, 2].map((k) => bin.readFloatLE(off(pa) + i * (J.bufferViews[pa.bufferView].byteStride ?? 12) + k * 4) * (n.scale?.[k] ?? 1)), n.rotation).map((v, k) => v + (n.translation?.[k] ?? 0))), I = Array.from({ length: ia.count }, (_, i) => (ia.componentType === 5125 ? bin.readUInt32LE(off(ia) + i * 4) : bin.readUInt16LE(off(ia) + i * 2)));
    (mods[n.name.split("_")[0]] ??= []).push([P, I, n.name]); }
  const all = [...GD.items, ...GD.bays.flatMap((x) => [{ m: "tiang", x, z: GD.z0 + 0.36 }, { m: "tiang", x, z: GD.z1 - 0.36 }])]; // letak yang sama dengan yang dipasang di scene
  const boxes = (p) => mods[p.m].flatMap(([P, I]) => { const c = Math.cos(p.a ?? 0), s = Math.sin(p.a ?? 0), k = p.sx ?? 1, W = P.map(([x, y, z]) => [p.x + x * k * c - z * s, y + (p.y ?? 0), p.z - x * k * s - z * c]), out = []; for (let i = 0; i < I.length; i += 3) out.push(triBox(W, I, i)); return out; });
  const tris = all.reduce((n, p) => n + mods[p.m].reduce((m, [, I]) => m + I.length / 3, 0), 0); assert.ok(tris <= 40000, `gedung ${tris} segitiga`);
  // tidak ada perlengkapan yang menghalangi flask, transfer car, mesin (diam dan bergerak), atau menembus dinding
  const top = LINE_Y + 2 * HALF_H, jalan = [...TR.line.map((t) => [t.id, t.axis === "x" ? [t.a0, t.a1, 0.02, top, t.at - FLASK_M.z / 2, t.at + FLASK_M.z / 2] : [t.at - FLASK_M.x / 2, t.at + FLASK_M.x / 2, 0.02, top, t.a0, t.a1]]), ...TR.cars.map((c) => ["car:" + c.id, [c.x - CAR_HALF, c.x + CAR_HALF, 0.02, top, c.z0, c.z1]]),
    ...footprints(D, 20).map((f) => [f.id, [f.x - FLASK_M.x / 2, f.x + FLASK_M.x / 2, 0.02, top, f.z - FLASK_M.z / 2, f.z + FLASK_M.z / 2]])];
  const s0 = startShift(initialState(layout), "A"), F = flowOf(D, s0, step(s0).state), gerak = [], bad = new Set();
  for (let u = 0; u <= 1; u += 0.04) { const pose = machinePose(D, F, u); for (const n of nodes) if (pose[n.k]) { const W = nodeAt(n, pose[n.k]); gerak.push([n.k, [0, 1, 2].flatMap((k) => [Math.min(...W.map((v) => v[k])), Math.max(...W.map((v) => v[k]))])]); } }
  for (const p of all) { const B = boxes(p), W = [0, 1, 2].flatMap((k) => [Math.min(...B.map((q) => q[2 * k])), Math.max(...B.map((q) => q[2 * k + 1]))]), nm = `${p.m} ${p.x},${p.z.toFixed(1)}`;
    if (W[0] < GD.x0 || W[1] > GD.x1 || W[4] < GD.z0 - 0.01 || W[5] > GD.z1 + 0.01) bad.add(nm + " di luar gedung");
    for (const [k, w] of jalan) if (near2(w, W, 0.004) && B.some((q) => near2(q, w, 0.004))) bad.add(`${nm} × jalur ${k}`);
    if (p.m === "gunduk") continue; // gundukan pasir memang menumpuk di kaki mesin
    for (const q of B) for (const k of solidHits(q)) bad.add(`${nm} × ${k}`);
    for (const [k, w] of gerak) if (near2(w, W, 0.004) && B.some((q) => near2(q, w, 0.004))) bad.add(`${nm} × ${k}`); }
  assert.deepEqual([...bad], [], "gedung menabrak line");
  // panas: hanya mould yang sudah dituang, dan memudar sepanjang Cooling Area
  const s = { active: "A", count: 4 }, B4 = "B04", other = s.active === "A" ? "B" : "A";
  assert.equal(heatOf(s, B4), 1); assert.equal(heatOf(s, other + "05"), 0); assert.ok(heatOf(s, "B01") < 1 && heatOf(s, "B01") > 0.5); assert.ok(heatOf(s, "A11") > 0); assert.equal(heatOf(s, "A12"), 0);
  assert.ok(heatOf(s, "C01") > heatOf(s, "C06") && heatOf(s, "C06") > 0); for (const id of ["C12", "C20", "T04", "K02", "F01", null]) assert.equal(heatOf(s, id), 0, id);
  // partikel: hanya fungsi waktu, tidak melewati larik, tidak di bawah lantai, alpha dan warna 0..1
  const mk = () => ({ pos: new Float32Array(MAX_ASAP * 3), col: new Float32Array(MAX_ASAP * 4), size: new Float32Array(MAX_ASAP) }), a = mk(), c = mk(), seen = new Set();
  for (let u = 0; u < 1; u += 0.02) { const L = sources(D, F, u, machinePose(D, F, u)); L.forEach((e) => seen.add(e.kind)); const n = butir(u * 48, L, a), m = butir(u * 48, L, c); assert.equal(n, m); assert.deepEqual(a, c); assert.ok(n > 0 && n <= MAX_ASAP - 27 * 6, `${n} butir: tidak tersisa tempat untuk uap 27 mould`);
    for (let i = 0; i < n; i++) assert.ok(a.pos[i * 3 + 1] >= 0.02 - 1e-6 && a.size[i] > 0 && [0, 1, 2, 3].every((k) => a.col[i * 4 + k] >= 0 && a.col[i * 4 + k] <= 1)); }
  assert.deepEqual([...seen].sort(), ["asap", "debu", "pasir", "percik", "pijar"]);
  assert.equal(butir(1, Array(99).fill({ kind: "asap", x: 0, y: 1, z: 0, k: 1 }), a), MAX_ASAP);
}
// ---------- blueprint: mulai dan berakhir sebagai pabrik biasa, denah kosong di antaranya, dan tiap tahap hanya maju
{ const T4 = ["jalur", "mesin", "flask", "gedung"], xs = Object.values(D.slots).map((s) => s.x), jadi = (o) => T4.every((k) => o[k] === 1);
  for (const t of [0, BP.akhir]) { const o = bangunAt(t); assert.ok(jadi(o) && o.gel === BP.jauh, "ujung blueprint = pabrik utuh"); }
  assert.equal(bangunAt(BP.akhir).hias, 1);
  for (const t of [BP.balik - 0.01, BP.balik, BP.jalur[0]]) { const o = bangunAt(t); assert.ok(o.gel === 0 && T4.every((k) => o[k] === 0) && o.tinta === 1, "denah lengkap tanpa bangunan"); }
  let lama = bangunAt(BP.balik);
  for (let t = BP.balik; t <= BP.akhir; t += 0.05) { const o = bangunAt(t); for (const k of [...T4, "gel", "kamera", "langkah"]) assert.ok(o[k] >= lama[k], k + " mundur"); if (o.gel > 0) assert.ok(jadi(o), "material sebelum selesai dibangun"); lama = o; }
  assert.equal(lama.langkah, 5);
  for (const x of xs) { for (const w of [0.1, 0.3]) { assert.equal(tumbuh(x, 0, w), 0); assert.ok(tumbuh(x, 1, w) > 1 - 1e-9); } }
  assert.ok(tumbuh(20, 0.4) > tumbuh(-20, 0.4), "menyapu dari kiri layar (+x)");
}
// ---------- modul Rust (src/pabrik.rs → asset/pabrik.wasm): matriks dan pemilahan sama dengan rumus acuan di sini
{ const X = (await WebAssembly.instantiate(readFileSync(new URL("../asset/pabrik.wasm", import.meta.url)))).instance.exports; // tanpa impor
  let top = X.memory.buffer.byteLength; X.memory.grow(8);
  const take = (n, T = Float32Array) => { const a = new T(X.memory.buffer, top, n); top += Math.ceil(a.byteLength / 16) * 16; return a; }, at = (a) => a.byteOffset, same = (a, b, msg) => { for (let i = 0; i < b.length; i++) assert.ok(Math.abs(a[i] - b[i]) < 1e-5, `${msg}[${i}]: ${a[i]} ≠ ${b[i]}`); };
  const n = 60, pose = take(n * 8, Float64Array), [half, sand, topM, side, shadow] = Array.from({ length: 5 }, () => take(n * 16)), h = HALF_H / 2;
  for (let i = 0; i < n; i++) pose.set([i - 30, 0.7 + (i % 5) / 10, (i % 7) - 3, [0, 0.25, 0.5, 0.8, 1][i % 5], i % 2, -0.1 * (i % 3), i % 3 ? 1 : 0, i % 4 ? 1.9 : 0], i * 8);
  X.lay(at(pose), n, at(half), at(sand), at(topM), at(side), at(shadow));
  const put = (x, y, z, f, k, dy) => { const a = -f * Math.PI, c = Math.cos(a), s = Math.sin(a); return [c * k, s * k, 0, 0, -s * k, c * k, 0, 0, 0, 0, k, 0, x + s * h, y + h - c * h + dy, z, 1]; };
  for (let i = 0; i < n; i++) { const [x, y, z, f, on, dy, lid, w] = pose.subarray(i * 8, i * 8 + 8), g = f > 0.5 ? f - 1 : f, m = (a) => a.subarray(i * 16, i * 16 + 16);
    same(m(half), put(x, y, z, f, 1, 0), "setengah"); same(m(sand), put(x, y, z, f, on, dy), "pasir"); same(m(topM), put(x, y, z, g, lid, 0), "plat atas"); same(m(side), put(x, y, z, g, 1, 0), "plat sisi");
    same(m(shadow), [w, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1.35, 0, x, 0, z, 1], "bayangan"); }
  // kamera di (0, 0, 20) menghadap -z, bukaan 45°: yang tersembunyi dan di luar layar dibuang, yang jauh ke larik kedua, atribut ikut pindah
  const V = take(16, Float64Array), f = 1 / Math.tan(Math.PI / 8), near = take(n * 16), far = take(n * 16), tag = take(n * 2).map((_, i) => i), src = take(n * 2), tn = take(n * 2), tf = take(n * 2), desc = take(4, Uint32Array); src.set(tag);
  V.set([f, 0, 0, 0, 0, f, 0, 0, 0, 0, -1, -1, 0, 0, 18, 20]); desc.set([at(src), 2, at(tn), at(tf)]);
  const r = 1.1, mx = Math.hypot(f, 1), run = (dst2, limit) => { const c = X.cull(at(sand), n, at(near), dst2, at(desc), 1, at(V), r, mx, mx, limit); return [c & 0xffff, c >>> 16]; };
  const want = [[], []], pick = (limit) => { want[0] = []; want[1] = []; for (let i = 0; i < n; i++) { const [x, y, z] = sand.subarray(i * 16 + 12, i * 16 + 15), w = 20 - z; if (i % 2 && w >= -r && Math.abs(f * x) <= w + r * mx && Math.abs(f * y) <= w + r * mx) want[w > limit ? 1 : 0].push(i); } };
  const check = (got) => { assert.deepEqual(got, want.map((l) => l.length)); want.forEach((l, k) => l.forEach((i, c) => { same([near, far][k].subarray(c * 16, c * 16 + 16), sand.subarray(i * 16, i * 16 + 16), "terlihat"); assert.deepEqual([...[tn, tf][k].subarray(c * 2, c * 2 + 2)], [i * 2, i * 2 + 1], "atribut"); })); };
  pick(20); check(run(at(far), 20)); assert.ok(want[0].length && want[1].length && want[0].length + want[1].length < n / 2, "ketiga nasib teruji");
  pick(Infinity); check(run(0, 20)); // tanpa geometri jauh: semua ke larik pertama
}
{ // cross chain Barashi: naik hanya saat flask dibawa ke K05 atau kolom maju, turun saat flask digeser di roller dan saat punch menekan
  const s0 = startShift(initialState(layout), "A"), F = flowOf(D, s0, step(s0).state), m = F.moves.find((v) => v.from === "K04");
  let naik = 0, q = moveAt(m, 0).drag;
  for (let u = 0.001; u <= 1; u += 0.001) {
    const M = machinePose(D, F, u), d = moveAt(m, u).drag, { chain, rod } = Object.fromEntries(["chain", "rod"].map((n) => [n, M[`barashi.${n}`]])), at = `u=${u.toFixed(3)}`;
    if (Math.abs(d.z - q.z) > 1e-6) { assert.ok(chain.y > 0.139, `flask ke K05 tanpa cross chain: ${at}`); naik++; }
    if (Math.abs(d.x - q.x) > 1e-6 || rod.y < 1.19) assert.ok(chain.y < 1e-9, `cross chain naik saat flask di roller atau punch turun: ${at}`);
    q = d;
  }
  assert.ok(naik > 5, "flask K04 tidak bergerak ke K05");
}

console.log("pabrik3d.test: OK", `flask ${flaskT.toFixed(1)} ribu segitiga (cope ${copeT}, drag ${dragT}), jalur ${trackT.toFixed(1)} ribu (${rolls} rol, ${legs} kaki), mesin ${(meshT / 1000).toFixed(1)} ribu,`, `denah ${D.size.w} × ${D.size.d} m, ${(D.s * 1000).toFixed(2)} mm/pt`);
