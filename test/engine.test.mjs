// node test/engine.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initialState, step, swapIn, applyEdit, counts, whereIs, loopOrder, gaps, fillGaps, condOf, isNG, advance, validState, validDoc, migrateDoc, TOTAL } from "../src/engine.mjs";

const layout = JSON.parse(readFileSync(new URL("../data/layout.json", import.meta.url)));
const all = (s) => [...Object.values(s.slots).filter((n) => n != null), ...s.outline].sort((a, b) => a - b);
const ALL = Array.from({ length: TOTAL }, (_, i) => i + 1);

let s = initialState(layout);
assert.deepEqual(counts(s), { inline: 83, fullout: 2, outline: 3, ng: 37 }, "awal: lembar cek 5 Nov, 32 & 41 standby, Out line NG");
assert.ok(s.outline.every((no) => isNG(s, no)), "semua Out line NG");
assert.deepEqual(condOf(s, 39), { drag: "NG", cope: "NG" }, "segitiga = NG");
assert.deepEqual(condOf(s, 32), { drag: "OK", cope: "OK" });
assert.deepEqual(all(s), ALL, "88 flask unik");
assert.equal(loopOrder("A").length, 68);

// F/Closing (T01) masuk ke ujung kanan Line A; ujung kiri Line A keluar ke cooling.
const t01 = s.slots.T01, a01 = s.slots.A01, before = { ...s.slots };
const r = step(s);
assert.equal(r.state.slots.A15, t01);
assert.equal(r.state.slots.C01, a01);
for (let i = 1; i <= 15; i++) { const id = `B${String(i).padStart(2, "0")}`; assert.equal(r.state.slots[id], before[id], "Line B diam"); }

// Bergantian setiap 15 langkah, jumlah tetap.
s = r.state;
for (let i = 1; i < 15; i++) s = step(s).state;
assert.equal(s.active, "B");
for (let i = 0; i < 200; i++) s = step(s).state;
assert.deepEqual(all(s), ALL, "tidak ada flask hilang/ganda");

// Aturan edit (mulai dari semua OK).
s = { ...initialState(layout), cond: {} };
assert.ok(applyEdit(s, { no: 32, status: "fullout", slot: "F01", cond: "NG" }).error, "NG dilarang ke Full out");
s = applyEdit(s, { no: 32, status: "fullout", slot: "F01", cond: "OK" }).state;
assert.deepEqual(whereIs(s, 32), { status: "fullout", slot: "F01" });
const old = s.slots.A03;
s = applyEdit(s, { no: 34, status: "inline", slot: "A03", cond: "OK" }).state;
assert.equal(whereIs(s, old).status, "outline", "penghuni lama pindah ke Out line");

// Tukar manual standby ↔ flask NG (tidak otomatis).
const at70 = s.slots.R04;
s = applyEdit(s, { no: at70, status: "inline", slot: "R04", cond: "NG" }).state;
assert.deepEqual(step(s).state.slots.R05, at70, "NG tetap berjalan, tidak ditukar otomatis");
const x = swapIn(s, at70, "F01");
assert.equal(x.state.slots.R04, 32);
assert.equal(x.state.slots.F01, null);
assert.ok(x.state.outline.includes(at70));
assert.deepEqual(all(x.state), ALL);
assert.ok(swapIn(x.state, at70, "F02").error, "flask di Out line tidak bisa diganti lagi");
assert.ok(swapIn(x.state, 32, "F02").error, "flask OK tidak diganti");
assert.ok(swapIn(s, at70, "F03").error, "slot Full out kosong ditolak");

// Data rusak dari bug lama: 2 celah di line, 2 flask OK terdorong ke Out line → diisi kembali.
s = initialState(layout);
const broken = { ...s, v: 1, slots: { ...s.slots, T03: null, B07: null }, outline: [...s.outline, s.slots.T03, s.slots.B07], cond: { 34: "NG" } };
assert.equal(gaps(broken).length, 2);
const fixed = fillGaps(broken);
assert.equal(gaps(fixed).length, 0);
assert.deepEqual(counts(fixed), { inline: 83, fullout: 2, outline: 3, ng: 1 });
assert.ok(fixed.outline.includes(34), "flask NG tetap di Out line");
assert.deepEqual(all(fixed), ALL);

// Drag dan Cope terpisah: satu bagian NG sudah membuat flask NG; data lama "NG" = keduanya NG.
s = { ...initialState(layout), cond: {} };
s = applyEdit(s, { no: 50, status: "inline", slot: whereIs(s, 50).slot, drag: "OK", cope: "NG" }).state;
assert.deepEqual(condOf(s, 50), { drag: "OK", cope: "NG" });
assert.ok(isNG(s, 50));
assert.equal(counts(s).ng, 1);
assert.ok(applyEdit(s, { no: 50, status: "fullout", slot: "F01", drag: "OK", cope: "NG" }).error, "cope NG dilarang ke Full out");
s = applyEdit(s, { no: 50, status: "inline", slot: whereIs(s, 50).slot, drag: "OK", cope: "OK" }).state;
assert.equal(s.cond[50], undefined, "OK keduanya = tidak disimpan");
assert.deepEqual(condOf({ cond: { 7: "NG" } }, 7), { drag: "NG", cope: "NG" });

// advance = step + penukaran, deterministik; validasi data bersama.
s = initialState(layout);
let manual = s;
for (let i = 0; i < 40; i++) manual = step(manual).state;
assert.deepEqual(advance(s, 40), manual);
assert.ok(validState(s) && validState(s, layout.slots.map((x) => x.id)));
assert.ok(!validState({ ...s, outline: [...s.outline, 1] }), "flask ganda ditolak");
assert.ok(!validState({ ...s, cond: { 5: "rusak" } }), "kondisi aneh ditolak");
const D = { base: s, shiftKey: "2026-12-03#1", stepsAt: 12, shift: "red" };
assert.ok(validDoc(D));
assert.ok(validDoc({ ...D, shiftKey: null, stepsAt: 0, missed: true }));
assert.ok(!validDoc({ ...D, shiftKey: "kemarin" }), "shiftKey harus tanggal#shift");
assert.ok(!validDoc({ ...D, stepsAt: -1 }), "stepsAt tidak negatif");
assert.ok(validDoc({ ...D, lots: { 37: "2TR#7", 20: "KAI#1" } }));
assert.ok(!validDoc({ ...D, lots: { 99: "2TR#7" } }), "nomor flask di luar 1–88");
assert.ok(!validDoc({ ...D, lots: { 37: "<b>x</b>" } }), "label lot harus KODE#no");
assert.ok(validDoc({ ...D, ui: { schem: false, isol: true } }));
assert.ok(!validDoc({ ...D, ui: { schem: "x" } }), "ui harus boolean");
// dokumen versi timer: posisi sekarang jadi base, menunggu dijangkarkan ke shift
const legacy = { base: s, epoch: 0, cycle: 48, running: true, shift: "white", ui: { schem: true } };
const m = migrateDoc(legacy, 48000 * 7 + 500);
assert.deepEqual(m, { base: advance(s, 7), shiftKey: null, stepsAt: 0, shift: "white", ui: { schem: true } });
assert.ok(validDoc(m));
assert.equal(migrateDoc({ ...legacy, running: false }, 1e9).base, s, "dijeda: posisi tetap");
assert.equal(migrateDoc(D, 1e9), D, "dokumen baru tidak diubah");

// Full out hanya dari Out line, dan harus OK
s = initialState(layout);
assert.ok(applyEdit(s, { no: s.slots.A01, status: "fullout", slot: "F03", drag: "OK", cope: "OK" }).error, "dari line ditolak");
assert.ok(applyEdit(s, { no: 34, status: "fullout", slot: "F03", drag: "NG", cope: "NG" }).error, "Out line NG ditolak");
s = applyEdit(s, { no: 34, status: "outline", drag: "OK", cope: "OK" }).state; // selesai diperbaiki
s = applyEdit(s, { no: 34, status: "fullout", slot: "F03", drag: "OK", cope: "OK" }).state;
assert.deepEqual(whereIs(s, 34), { status: "fullout", slot: "F03" });

console.log("engine ok");

// shoot: flask yang keluar dari T01 ke pouring dapat +1, flask lain tetap
{
  const { shotsAfter, shotLevel, POUR_IN } = await import("../src/engine.mjs");
  const s0 = initialState(layout);
  const first = s0.slots[POUR_IN];
  const one = shotsAfter(s0, { [first]: 899 }, 1);
  assert.equal(one[first], 900, "flask di F/Closing masuk pouring: +1");
  assert.equal(Object.values(one).reduce((a, b) => a + b, 0), 900, "hanya satu flask per langkah");
  assert.equal(Object.values(shotsAfter(s0, {}, 20)).reduce((a, b) => a + b, 0), 20, "20 langkah = 20 shoot");
  assert.deepEqual([shotLevel(899), shotLevel(900), shotLevel(1000)], [null, "warn", "max"]);
  const d = { base: s0, shiftKey: null, stepsAt: 0, shift: "red" };
  assert.ok(validDoc({ ...d, shots: { 1: 0, 88: 1000 } }));
  assert.ok(!validDoc({ ...d, shots: { 89: 1 } }));
  assert.ok(!validDoc({ ...d, shots: { 1: -1 } }));
  assert.ok(!validDoc({ ...d, shots: { 1: 1.5 } }));
  console.log("shots ok");
}

// Dandori: 8 kosong + 15 isi di line awal (23 dorongan), lalu 15/15; kosong tidak dihitung shoot.
import { startShift, holdLine, defaultStart, dandoriPending, shotsAfter, EMPTY_N, PER_LINE } from "../src/engine.mjs";
{
  let d = startShift(initialState(layout), "B");
  assert.ok(dandoriPending(d) && validState(d));
  const empties = [];
  for (let i = 0; i < EMPTY_N; i++) { const r = step(d); assert.ok(r.empty != null, "dorongan kosong"); empties.push(r.empty); d = r.state; }
  assert.deepEqual(d.kosong, empties);
  assert.equal(step(d).empty, null, "dorongan ke-9 isi");
  assert.ok(!dandoriPending(d));
  for (let i = EMPTY_N; i < EMPTY_N + PER_LINE - 1; i++) d = step(d).state;
  assert.equal(d.active, "B", "dorongan ke-22 masih Line B");
  d = step(d).state;
  assert.deepEqual([d.active, d.count, d.quota], ["A", 0, PER_LINE], "setelah 23 pindah ke A, kuota 15");
  assert.ok(validState(d));
  // kosong dilepas saat kembali ke Mould (T11): satu putaran penuh
  let e = d; for (let i = 0; i < 80 && e.kosong.length; i++) e = step(e).state;
  assert.equal(e.kosong.length, 0);
  const shots = shotsAfter(startShift(initialState(layout), "A"), {}, EMPTY_N + 2);
  assert.equal(Object.values(shots).reduce((a, b) => a + b, 0), 2, "8 kosong tanpa shoot, 2 isi = 2 shoot");
  assert.ok(empties.every((no) => !shotsAfter(startShift(initialState(layout), "B"), {}, EMPTY_N)[no]));
}
// Ulangi line: kuota tercapai, line tetap sekali per antrean; antrean bisa dibatalkan
{
  let h = holdLine(holdLine(initialState(layout), 1), 1);
  assert.equal(h.hold, 2);
  h = holdLine(h, -1);
  for (let i = 0; i < PER_LINE; i++) h = step(h).state;
  assert.deepEqual([h.active, h.count, h.hold], ["A", 0, 0], "A diulang 15 lagi");
  for (let i = 0; i < PER_LINE; i++) h = step(h).state;
  assert.equal(h.active, "B", "antrean habis: pindah");
  assert.equal(holdLine(initialState(layout), -1).hold, 0);
  assert.equal(defaultStart({ active: "A", count: 7 }), "B", "shift lalu berhenti di A: mulai B");
  assert.equal(defaultStart({ active: "B", count: 0 }), "B", "A baru saja penuh: mulai B");
  assert.ok(!validState({ ...initialState(layout), count: 16 }), "count di luar kuota");
  assert.ok(validState({ ...initialState(layout), quota: 23, count: 16 }));
}
console.log("dandori ok");

// Disconnect: timer takt sendiri; dokumen dengan manual tidak dimigrasi sebagai dokumen versi timer.
import { manualSteps } from "../src/engine.mjs";
{
  assert.equal(manualSteps({ epoch: 1000, cycle: 48, running: true }, 1000 + 48000 * 3 + 500), 3);
  assert.equal(manualSteps({ epoch: 1000, cycle: 48, running: false }, 999999), 0, "Jeda: diam");
  assert.equal(manualSteps({ epoch: 5000, cycle: 48, running: true }, 1000), 0);
  const d = { base: initialState(layout), shiftKey: null, stepsAt: 0, shift: "red", manual: { epoch: 1, cycle: 48, running: true }, nextLine: "B" };
  assert.ok(validDoc(d));
  assert.equal(migrateDoc(d, 5), d, "dokumen Disconnect tidak dimigrasi");
  assert.ok(!validDoc({ ...d, manual: { epoch: 1, cycle: 2, running: true } }), "takt < 5 detik ditolak");
  assert.ok(!validDoc({ ...d, nextLine: "C" }));
}
console.log("disconnect ok");
