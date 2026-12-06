// node test/shikake.test.mjs
import assert from "node:assert/strict";
import { shiftClock, stepsAt, nextStepIn, lineStatus, dueSteps, reconcile, freeMinutes } from "../src/shikake.mjs";

// Papan sintetis: shift 1 07:00–19:00, takt 48 dtk (0,8 menit), pitch lot 4 menit, istirahat 12:00–13:00.
const lots = (from, n) => Array.from({ length: n }, (_, i) => ({ productCode: "2TR", lotNo: i + 1, startMin: from + 4 * i, endMin: from + 4 * i + 1 }));
const board = (over = {}) => ({
  shiftConfig: { startMin: 420, endMin: 1140, shiftNo: 1, tTimeSec: 48, breaks: [{ startMin: 720, endMin: 780, day: "DAY", label: "Istirahat" }, { startMin: 720, endMin: 730, day: "FRIDAY", label: "Jumat" }] },
  activeDay: "DAY", planLots: lots(440, 10), lineStops: [], ...over,
});
const at = (d, hh, mm, ss = 0) => Date.UTC(2026, 11, d, hh - 7, mm, ss); // jam pabrik WIB, 3 Des 2026 = Kamis

// jam → shift
assert.deepEqual(shiftClock(board(), at(3, 8, 0)), { key: "2026-12-03#1", shiftNo: 1, t: 480, matches: true });
const n = shiftClock(board(), at(4, 2, 30));
assert.equal(n.key, "2026-12-03#2", "02:30 tanggal 4 = shift 2 tanggal 3");
assert.equal(n.t, 1590, "shift 2 lewat tengah malam: menit > 1440");
assert.equal(n.matches, false, "Shikake masih shift 1");
assert.equal(shiftClock({ ...board(), shiftConfig: { ...board().shiftConfig, startMin: 1140, endMin: 1860, shiftNo: 2 } }, at(4, 2, 30)).t, 1590, "Shikake shift 2: koordinat sama");

// langkah: lot penuh = 5, lot berjalan dihitung per takt
assert.equal(stepsAt(board(), 439), 0, "sebelum lot pertama");
assert.equal(stepsAt(board(), 440), 0, "lot baru mulai: belum ada takt lewat");
assert.equal(stepsAt(board(), 440.8), 1, "satu takt");
assert.equal(stepsAt(board(), 443.99), 4);
assert.equal(stepsAt(board(), 444), 5, "lot 1 penuh");
assert.equal(stepsAt(board(), 600), 50, "10 lot × 5 = 50, plan habis tetap 50");

// istirahat di tengah lot tidak dihitung
const b2 = board({ planLots: [{ productCode: "KAI", lotNo: 1, startMin: 718, endMin: 719 }] });
assert.equal(stepsAt(b2, 720), 2, "718–720: 2 menit = 2 takt");
assert.equal(stepsAt(b2, 779), 2, "istirahat: diam");
assert.equal(stepsAt(b2, 782), 5, "4 menit bebas = lot penuh");
assert.equal(stepsAt(b2, 781.6), 4, "lanjut setelah istirahat: 2 + 1,6 menit = 4 takt");
assert.equal(stepsAt({ ...b2, activeDay: "FRIDAY" }, 732), 5, "Jumat: istirahat lain");

// line stop tertutup & STOP yang masih berjalan
assert.equal(stepsAt(board({ planLots: lots(440, 1), lineStops: [{ startMin: 441, endMin: 450 }] }), 450.8), 2, "441–450 dipotong: 1 + 0,8 menit bebas");
const run = board({ lineStops: [{ startMin: 441, endMin: null }] });
assert.equal(stepsAt(run, 441), 1);
assert.equal(stepsAt(run, 470), 1, "STOP berjalan: beku di jam STOP");
assert.equal(nextStepIn(run, 470), null);
assert.equal(lineStatus(run, at(3, 7, 50)).kind, "stop");

// lot di luar jendela shift diabaikan; hitung mundur
assert.equal(stepsAt(board({ planLots: lots(1150, 3) }), 1200), 0);
assert.ok(Math.abs(nextStepIn(board(), 440.5) - 18) < 1e-6, "0,3 menit lagi = 18 dtk");
assert.ok(Math.abs(nextStepIn(board(), 430) - 648) < 1e-6, "10 menit ke lot pertama + 1 takt ke dorongan pertama");
assert.equal(nextStepIn(board(), 750), null, "istirahat");
assert.equal(freeMinutes(0, 10, [{ startMin: 2, endMin: 5 }, { startMin: 4, endMin: 6 }]), 6, "blok bertumpuk");

// status
assert.equal(lineStatus(board(), at(3, 7, 42)).text, "Lot 2TR #6", "07:42 = menit 462, lot #6 mulai 460");
assert.equal(lineStatus(board(), at(3, 12, 30)).kind, "break");
assert.equal(lineStatus(board({ planLots: [] }), at(3, 8, 0)).kind, "noplan");
assert.equal(lineStatus(board(), at(3, 20, 0)).kind, "off");
assert.equal(lineStatus(board(), at(3, 9, 0)).kind, "done");

// dokumen flask: langkah sejak ditulis, tutup buku
const adv = (base, k) => base + k; // base = angka, cukup untuk menguji aritmetikanya
const doc = { base: 100, shiftKey: "2026-12-03#1", stepsAt: 5 };
assert.equal(dueSteps(doc, null, at(3, 8, 0)), null, "Shikake offline: diam");
assert.equal(dueSteps(doc, board(), at(3, 8, 0)), 45, "50 langkah − 5 saat ditulis");
assert.equal(dueSteps({ ...doc, shiftKey: "2026-12-02#2" }, board(), at(3, 8, 0)), 0, "belum ditutup buku");
assert.equal(reconcile(doc, board(), at(3, 8, 0), adv), null, "shift sama: tidak ada tulis");
assert.deepEqual(reconcile({ ...doc, shiftKey: null }, board(), at(3, 7, 42), adv), { base: 100, shiftKey: "2026-12-03#1", stepsAt: 27 }, "jangkar di posisi sekarang (5 lot + 2 takt)");
const closed = reconcile(doc, board(), at(3, 19, 5), adv);
assert.deepEqual(closed, { base: 145, shiftKey: "2026-12-03#2", stepsAt: 0, missed: false }, "akhir shift 1: 50 − 5 langkah masuk base");
assert.deepEqual(reconcile(doc, board(), at(3, 19, 5), adv), closed, "dua perangkat: hasil sama");
const shikake2 = board({ shiftConfig: { ...board().shiftConfig, startMin: 1140, endMin: 1860, shiftNo: 2 }, planLots: [] });
assert.equal(reconcile(doc, shikake2, at(3, 19, 5), adv).missed, true, "Shikake sudah direset ke shift 2: terlewat");
assert.equal(reconcile({ ...doc, shiftKey: "2026-12-01#1" }, board(), at(3, 8, 0), adv).missed, true, "dokumen basi beberapa shift");

console.log("shikake ok");

// label lot per langkah: lot 1 = langkah 1–5, lot 2 = 6–10
import { lotForStep } from "../src/shikake.mjs";
assert.equal(lotForStep(board(), 1), "2TR#1");
assert.equal(lotForStep(board(), 5), "2TR#1");
assert.equal(lotForStep(board(), 6), "2TR#2");
assert.equal(lotForStep(board(), 51), null, "di luar plan");
assert.equal(lotForStep(board(), 0), null);
console.log("lot ok");

// Dandori: jendela DANDORI 420–430 (10 menit), 8 flask kosong tiap takt, lot mulai 430
import { emptyIn, DANDORI_FLASK } from "../src/shikake.mjs";
{
  const dan = (takt = 48, over = {}) => board({ shiftConfig: { ...board().shiftConfig, tTimeSec: takt, breaks: [{ startMin: 420, endMin: 430, day: "DAY", type: "DANDORI", label: "Dandori" }, ...board().shiftConfig.breaks] }, planLots: lots(430, 3), ...over });
  assert.equal(emptyIn(dan()), DANDORI_FLASK);
  assert.equal(emptyIn(board()), 0, "tanpa jendela Dandori: tidak ada kosong");
  assert.equal(stepsAt(dan(), 420), 0);
  assert.equal(stepsAt(dan(), 420.8), 1, "dorongan kosong pertama 1 takt setelah dandori mulai");
  assert.equal(stepsAt(dan(), 426.4), 8, "8 kosong selesai");
  assert.equal(stepsAt(dan(), 429.9), 8, "menunggu lot pertama");
  assert.equal(stepsAt(dan(), 430.8), 9, "lot pertama");
  assert.equal(stepsAt(dan(), 500), 8 + 15, "3 lot");
  assert.equal(lineStatus(dan(), at(3, 7, 3)).text, "Dandori · kosong 3/8", "07:03 = 3,75 takt");
  assert.equal(lineStatus(dan(), at(3, 7, 8)).kind, "break", "dandori selesai, jendela belum habis");
  assert.equal(lineStatus(dan(), at(3, 9, 0)).kind, "done", "plan selesai termasuk 8 kosong");
  assert.ok(Math.abs(nextStepIn(dan(), 420.5) - 18) < 1e-6, "selama dandori ada hitung mundur");
  // takt 90 dtk: 10 menit hanya muat 6 kosong, 2 sisanya menyusul dan lot pertama mundur 2 takt
  assert.equal(stepsAt(dan(90), 430), 6);
  assert.equal(stepsAt(dan(90), 433), 8, "kosong ke-7 dan ke-8 setelah jendela");
  assert.equal(stepsAt(dan(90), 434.5), 9, "lot pertama baru masuk");
  assert.equal(lineStatus(dan(90), at(3, 7, 10, 30)).text, "Dandori · kosong 7/8", "dandori molor tetap tampil");
  // line stop di tengah dandori membekukan dorongan
  assert.equal(stepsAt(dan(48, { lineStops: [{ startMin: 421, endMin: 425 }] }), 426.4), 3, "1 + 0,8+0,6 menit bebas");
  // tutup buku: base baru diproses start (reset line + dandori)
  const st = (b) => b * 10;
  const doc2 = { base: 100, shiftKey: "2026-12-03#1", stepsAt: 5 };
  assert.equal(reconcile(doc2, board(), at(3, 19, 5), adv, st).base, 1450, "start dipakai setelah posisi akhir shift");
  assert.equal(reconcile({ ...doc2, shiftKey: "2026-12-01#1" }, board(), at(3, 8, 0), adv, st).base, 1000, "terlewat: start juga");
  assert.equal(reconcile({ ...doc2, shiftKey: null }, board(), at(3, 8, 0), adv, st).base, 100, "jangkar tengah shift: tanpa start");
}
console.log("dandori shikake ok");
