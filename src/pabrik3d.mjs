// Pabrik 3D (menu "3D View", nama dari pengguna 2027-01-01): seluruh denah dalam satu scene (docs/plan-pabrik-3d.md).
// Bagian awal murni (tanpa DOM), diuji di test/pabrik3d.test.mjs: denah Excel (pt) → meter, jalur, gerak satu takt.
// openPabrik di akhir berkas = scene three.js, hanya jalan di browser.
//
// Peta 2D (build.mjs) direnggangkan untuk layar: Y ×2, line atas digeser ke tengah Line A–B, kolom Barashi dirapatkan.
// Untuk skala 1:1 pabrik memakai posisi Excel asli; yang ikut dari peta 2D hanya perataan jarak dalam satu baris.

import { keyAt, ease, loadThree, inlined, mouldPose } from "./anim3d.mjs";
import { step, condOf, shotLevel, loopOrder, other, TOTAL, PER_LINE } from "./engine.mjs";
import { FC, KFC, fcPose } from "./anim-fclosing.mjs";
import { PC, pcPose } from "./anim-pouringcup.mjs";
import { DR, KDR, drPose } from "./anim-drill.mjs";
import { SC, scPose } from "./anim-scutter.mjs";
import { vcPose } from "./anim-vcheck.mjs";
import { CS, csPose } from "./anim-csjig.mjs";
import { PO, poPose } from "./anim-pouring.mjs";
import { KBR } from "./anim-barashi.mjs";
import { gedung, heatOf, butir, MAX_ASAP, GRUNGE, LANTAI, CUP, lukisKotor, lukisAbu, lukisLantai, lukisDinding, lukisAtap, lukisJaring, lukisTulisan, TULIS, lukisCetakan, lukisDenah, lembar } from "./pabrik-suasana.mjs";

export const PITCH_M = 1.75;                 // jarak setengah flask di line atas (asset/3d/line.py PITCH)
export const FLASK_M = { x: 1.56, z: 1.0 };  // tapak luar flask (line.py TOP_X × TOP_Y); sumbu panjang selalu searah X denah
export const LEBAR_AB = 2;                   // Line A digeser keluar sejauh ini dari letaknya di Excel: di sana Line A dan B terlalu rapat (pengguna 2027-01-01), meter, perkiraan
export const OUTLINE_PT = { x0: 1072.6, y0: 503, x1: 1691.6, y1: 592 }; // kotak Out line peta 2D (G.outline) dikembalikan ke pt

// stasiun → kunci mesin (MESIN di build.mjs), sama dengan label yang bisa diklik di build.mjs
export const STATION_KEY = { "Mould M/C": "mould", "F/ Closing": "fclosing", "Pouring cup": "pouringcup", "Drill": "drill", "S/ Cutter": "scutter",
  "V/ Check": "vcheck", "C/S Jig": "csjig", "Pouring Line A": "pouring", "Pouring Line B": "pouring" };

const ids = (a, n) => Array.from({ length: n }, (_, i) => `${a}${String(i + 1).padStart(2, "0")}`);
const spread = (xs) => xs.map((_, i) => xs[0] + ((xs[xs.length - 1] - xs[0]) * i) / (xs.length - 1));

// Denah Excel (pt), dirapikan: tiap baris sejajar dan berjarak rata, 69 (R01) sebaris cooling di tengah 51 dan 64,
// kolom Barashi lurus di atas 81 (R06). Line atas tetap di Y Excel.
export function denahPt(layout) {
  const raw = Object.fromEntries(layout.slots.map((s) => [s.id, s]));
  const rowY = { A: raw.A01.y, B: raw.B01.y, C: raw.C01.y, R: raw.R02.y, T: raw.T01.y };
  const slots = {};
  for (const s of layout.slots) slots[s.id] = { x: s.x, y: rowY[s.area] ?? s.y, ...(s.x2 ? { x2: s.x2 } : {}) };
  for (const [a, n] of [["A", 15], ["B", 15], ["C", 31]]) { const row = ids(a, n); spread(row.map((id) => slots[id].x)).forEach((x, i) => (slots[row[i]].x = x)); }
  slots.R01.x = (slots.C31.x + slots.R02.x) / 2;
  const tIds = ids("T", 11), tBoxes = spread(tIds.flatMap((id) => (slots[id].x2 ? [slots[id].x, slots[id].x2] : [slots[id].x])));
  tIds.forEach((id, i) => Object.assign(slots[id], { x: tBoxes[2 * i], ...(slots[id].x2 ? { x2: tBoxes[2 * i + 1] } : {}) }));
  for (const id of ["K01", "K02", "K03", "K04"]) slots[id].x = slots.R06.x;
  return { slots, rows: rowY, ptPitch: tBoxes[1] - tBoxes[0] };
}

// Denah dalam meter. Sumbu scene: x = kanan denah, z = bawah denah, y = atas. Pabrik dilihat dari sisi -z (line atas di depan, Transfer car di kanan), seperti di lapangan (pengguna 2026-12-26). Titik nol = tengah tapak slot.
export function denahMeter(layout) {
  const P = denahPt(layout), s = PITCH_M / P.ptPitch;
  const pts = Object.values(P.slots).flatMap((p) => [p.x, ...(p.x2 ? [p.x2] : [])]);
  const ys = Object.values(P.slots).map((p) => p.y);
  const cx = (Math.min(...pts) + Math.max(...pts)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const X = (x) => +((x - cx) * s).toFixed(3), Z = (y) => +((y - cy) * s).toFixed(3);

  const geser = (id, y) => +(Z(y) - (id[0] === "A" ? LEBAR_AB : 0)).toFixed(3);
  const slots = {};
  for (const [id, p] of Object.entries(P.slots)) slots[id] = { x: X(p.x), z: geser(id, p.y), ...(p.x2 ? { x2: X(p.x2) } : {}) };
  const rows = Object.fromEntries(Object.entries(P.rows).map(([k, y]) => [k, geser(k, y)]));
  const c = layout.cars, car = (k) => ({ x: X(c[k].x), z0: geser(k === "st70" ? k : "A", c[k].y0), // rel kiri dan tengah ikut memanjang sampai Line A
    z1: Z(c[k].y1), rest: Z(c[k].y) });

  // mesin: stasiun line atas di tengah pasangan cope/drag terdekat; transfer car di rel kiri; Barashi di posisi 43 (K05, label
  // slot di peta 2D). Pouring Line A/B = seluruh baris, dari rel transfer car kiri (ke cooling) sampai rel transfer car tengah
  // (sisi F/Closing) (pengguna 2026-12-14): bentang x0..x1, hood dan monorail ladle sepanjang itu. Letak lain = perkiraan.
  // axis = arah gerak flask di stasiun itu: x (baris) atau z (rel transfer car, kolom Barashi); model diputar 90° bila z.
  const stations = [];
  const x0 = X(c.left.x), x1 = X(c.mid.x);
  for (const l of layout.labels) {
    const key = STATION_KEY[l.text];
    if (!key) continue;
    const name = l.text.replace("/ ", "/");
    if (key === "pouring") { const row = l.text.endsWith("A") ? "A" : "B"; stations.push({ key, name, line: row, axis: "x", x: +((x0 + x1) / 2).toFixed(3), z: rows[row], x0, x1 }); continue; }
    const t = ids("T", 10).map((id) => P.slots[id]).reduce((a, b) => (Math.abs((b.x + b.x2) / 2 - l.x) < Math.abs((a.x + a.x2) / 2 - l.x) ? b : a));
    stations.push({ key, name, axis: "x", x: X((t.x + t.x2) / 2), z: rows.T });
  }
  stations.push({ key: "tcar", name: "Transfer car", axis: "z", x: X(c.left.x), z: Z(c.left.y) });
  stations.push({ key: "barashi", name: "Barashi", axis: "z", x: slots.K05.x, z: slots.K05.z });

  const o = OUTLINE_PT;
  return {
    s, slots, rows, stations,
    cars: { left: car("left"), mid: car("mid"), st: car("st70") },
    fullOut: { z: Z(layout.fullOutTrack.y), x0: X(layout.fullOutTrack.x0), x1: X(layout.fullOutTrack.x1) },
    outline: { x0: X(o.x0), z0: Z(o.y0), x1: X(o.x1), z1: Z(o.y1) },
    size: { w: +((Math.max(...pts) - Math.min(...pts)) * s).toFixed(2), d: +((Math.max(...ys) - Math.min(...ys)) * s + LEBAR_AB).toFixed(2) },
  };
}

// i-ke flask Out line: berderet dari kiri atas kotak, jarak 1,9 m, baris berikut 1,3 m di bawahnya
export function outlineAt(D, i) {
  const pitch = 1.9, cols = Math.max(1, Math.floor((D.outline.x1 - D.outline.x0 - 0.4) / pitch));
  return { x: +(D.outline.x0 + 0.2 + FLASK_M.x / 2 + (i % cols) * pitch).toFixed(3), z: +(D.outline.z0 + 0.3 + FLASK_M.z / 2 + Math.floor(i / cols) * 1.3).toFixed(3) };
}

// Semua tapak setengah flask yang diam di denah (slot + Out line): [{ id, x, z }]. T punya dua: cope (x) dan drag (x2).
export function footprints(D, outlineN) {
  const out = [];
  for (const [id, p] of Object.entries(D.slots)) { out.push({ id, x: p.x, z: p.z }); if (p.x2 != null) out.push({ id: id + "b", x: p.x2, z: p.z }); }
  for (let i = 0; i < outlineN; i++) out.push({ id: "O" + (i + 1), ...outlineAt(D, i) });
  return out;
}

// pasangan tapak yang bertumpuk (celah < gap meter di kedua sumbu)
export function overlaps(fp, gap = 0.05) {
  const bad = [];
  for (let i = 0; i < fp.length; i++) for (let j = i + 1; j < fp.length; j++) {
    const a = fp[i], b = fp[j];
    if (Math.abs(a.x - b.x) < FLASK_M.x + gap && Math.abs(a.z - b.z) < FLASK_M.z + gap) bad.push([a.id, b.id]);
  }
  return bad;
}

// ---------- tahap 3: lantai, jalur, rel transfer car (ukuran dari asset/3d/line.py dan transfer_car.py, meter)
export const LINE_Y = 0.7;      // dasar flask di atas lantai (FLOOR -700 di pouring.py, transfer_car.py, f_closing.py, ...)
// pouring Line A dan B lebih rendah dari line lain: muka atas flask setinggi paha operator (foto dan permintaan pengguna 2027-01-01,
// angkanya perkiraan). 0,5 = paling rendah yang mungkin dengan rel di atas lantai (dasar rel 0,2 m di bawah dasar flask).
export const CUP_X = -PO.xl;     // pouring cup di kiri bawah dilihat operator, satu sisi dengan bush (pengguna 2027-01-01); sisi depan pabrik = -z, jadi kebalikan popup
export const TURUN_AB = 0.5, AB_Y = LINE_Y - TURUN_AB;
export const WHEEL = { x: 0.48, r: 0.06 };  // roda drag (line.py WHEEL_X, WHEEL_R): tapak roda ±0,54 m dari tengah flask
export const CAR_HALF = 0.8;    // setengah panjang deck transfer car; ponytail: 0,8 bukan 0,88 (transfer_car.py) karena R04–R05
                                // hanya berjarak 1,62 m, deck 1,76 m menabrak flask R05. Ukuran asli belum diketahui.
export const PIT = { half: 0.95, depth: 1.44, drop: 1.45, hole: 0.7 };  // kolong transfer car kiri (transfer_car.py PIT_X, PIT_Z, DROP; bukaan ±WALK di tiap baris)

// Jalur Full out di Y slot F (garis fullOutTrack Excel 0,09 m di atasnya, digambar terpisah dari kotak slot).
// Jalur flask: { id, axis: "x"|"z", at (z atau x tetap), a0, a1 (rentang sepanjang sumbu) }. Baris berhenti di tepi deck
// transfer car; kolom Barashi berjalan di sumbu z dari baris Cooling sampai K04 (rantai melintang, diperkirakan).
// Kereta: { id, x, z0, z1, rest, pit } bergerak di z. Kereta kiri di kolong berpenutup grating (transfer_car.py); tengah dan
// st70 diperkirakan, tidak ada model: st70 di rel lantai, tengah di kolong dangkal dengan deck yang naik ke line atas dan turun ke Line A/B.
export function tracks(D) {
  const { slots: S, rows, cars: c, fullOut: f } = D, end = FLASK_M.x / 2 + 0.1, r = (v) => +v.toFixed(3);
  const L = c.left.x + CAR_HALF, M = c.mid.x - CAR_HALF;
  const line = [
    { id: "A", axis: "x", at: rows.A, a0: L, a1: M, y: AB_Y },
    { id: "B", axis: "x", at: rows.B, a0: L, a1: M, y: AB_Y },
    { id: "C", axis: "x", at: rows.C, a0: L, a1: c.st.x - CAR_HALF },
    { id: "R", axis: "x", at: rows.R, a0: c.st.x + CAR_HALF, a1: S.R06.x + end },
    { id: "T", axis: "x", at: rows.T, a0: c.mid.x + CAR_HALF, a1: S.T11.x + end },
    { id: "F1", axis: "x", at: S.F01.z, a0: f.x0, a1: c.st.x - CAR_HALF },
    { id: "F2", axis: "x", at: S.F01.z, a0: c.st.x + CAR_HALF, a1: f.x1 },
    { id: "K", axis: "z", at: S.K01.x, a0: S.K04.z - FLASK_M.z / 2 - 0.1, a1: rows.R },
  ].map((t) => ({ ...t, a0: r(t.a0), a1: r(t.a1) }));
  const cars = Object.entries(c).map(([id, k]) => ({ id, x: k.x, z0: k.z0, z1: k.z1, rest: k.rest, pit: { left: PIT.depth, mid: TURUN_AB }[id] ?? 0, half: id === "left" ? PIT.half : 0.87 })); // pit = dalam kolong, half = setengah lebarnya
  return { line, cars };
}

// Penopang tiap slot: id jalur atau kereta yang menahan kedua pasang roda drag, null bila melayang.
// K05 ditopang rel mesin Barashi, Out line berdiri di lantai.
export function support(D, T, x, z) {
  for (const t of T.line) {
    const [u, v] = t.axis === "x" ? [x, z] : [z, x], half = t.axis === "x" ? WHEEL.x + WHEEL.r : FLASK_M.z / 2;
    if (Math.abs(v - t.at) < 0.05 && u - half >= t.a0 - 1e-6 && u + half <= t.a1 + 1e-6) return t.id;
  }
  for (const k of T.cars) if (Math.abs(x - k.x) + WHEEL.x + WHEEL.r <= CAR_HALF && z >= k.z0 && z <= k.z1) return "car:" + k.id;
  return null;
}

// Letak sepanjang satu jalur (meter dari a0): rol tiap 250 mm (line.py ROLL_P, mulai 125 mm dari ujung), kaki tiap ≤ 1,75 m
// termasuk dekat kedua ujung. Dipakai scene (instancing trk_roll / trk_leg) dan anggaran segitiga di tes.
export const ROLL_P = 0.25, LEG_P = 1.75;
export function trackItems(t) {
  const len = t.a1 - t.a0, nr = Math.floor(len / ROLL_P), nl = Math.ceil((len - 0.3) / LEG_P) + 1;
  return {
    rolls: Array.from({ length: nr }, (_, i) => +(t.a0 + (len - (nr - 1) * ROLL_P) / 2 + i * ROLL_P).toFixed(3)),
    legs: t.y ? [] : Array.from({ length: nl }, (_, i) => +(t.a0 + 0.15 + (i * (len - 0.3)) / (nl - 1)).toFixed(3)),
  };
}

// ---------- tahap 4: gerak flask dalam satu takt (murni). u = 0..1 selama flask mengalir di awal takt, sesudahnya diam.
// Setengah flask = { x, y, z, f }: y = dasar, f = 0 tegak (bush di atas) .. 1 terbalik 180° pada sumbu x.
export const HALF_H = 0.3, FLOOR_FLASK = 0.12; // Out line berdiri di lantai, di atas roda drag
const slotOfStation = new WeakMap(); // dipanggil untuk tiap flask di tiap frame, dan denah tidak pernah berubah: cukup dicari sekali per D
function byStation(D, key) {
  let m = slotOfStation.get(D);
  if (!m) slotOfStation.set(D, (m = {}));
  return (m[key] ??= ids("T", 10).find((id) => Math.abs((D.slots[id].x + D.slots[id].x2) / 2 - D.stations.find((q) => q.key === key).x) < 0.01));
}
const tNo = (id) => +id.slice(1);
// cope dibalik di Drill dan dibalik lagi di C/S Jig (pengguna 2026-12-12), jadi datang terbalik di stasiun di antaranya
// sampai C/S Jig; di F/Closing sudah tegak lagi
export const flipped = (D, id) => id[0] === "T" && tNo(id) < tNo(byStation(D, "drill")) && tNo(id) >= tNo(byStation(D, "csjig"));

// pose diam di slot: line atas T10..T01 terpisah (cope di x, drag di x2), selain itu cope di atas drag
export function slotPose(D, id) {
  const p = D.slots[id], y = id[0] === "A" || id[0] === "B" ? AB_Y : LINE_Y;
  if (p.x2 == null) return { cope: { x: p.x, y: y + HALF_H, z: p.z, f: 0 }, drag: { x: p.x, y, z: p.z, f: 0 } };
  return { cope: { x: p.x, y, z: p.z, f: flipped(D, id) ? 1 : 0 }, drag: { x: p.x2, y, z: p.z, f: 0 } };
}
// semua flask: Map nomor → { cope, drag }
export function restPoses(D, state) {
  const out = new Map();
  for (const id in D.slots) if (state.slots[id] != null) out.set(state.slots[id], slotPose(D, id));
  state.outline.forEach((no, i) => { const o = { ...outlineAt(D, i), f: 0 }; out.set(no, { cope: { ...o, y: FLOOR_FLASK + HALF_H }, drag: { ...o, y: FLOOR_FLASK } }); });
  return out;
}

// Urutan dalam takt: u = 0..1 sepanjang takt. Tiap tahap mengosongkan tempat untuk tahap berikutnya, jadi tidak ada flask yang bertabrakan.
// Line atas maju dua kali 1,75 m seperti di popup: i1 = cope di bawah kepala mesin, i2 = drag di bawah kepala mesin.
// turn = F/Closing menutup dan pembalik Drill, C/S Jig memutar (popup melakukannya sesudah i2; di sini di awal takt berikutnya).
const U = { turn: [0, 0.16], load: [0.17, 0.21], i1: [0.18, 0.22], i2: [0.44, 0.48], end: 0.92, midGo: [0.22, 0.34], midOut: [0.36, 0.46],
  leftOut: [0, 0.03], leftIn: [0.03, 0.1], down: [0.1, 0.18], leftGo: [0.18, 0.52], up: [0.52, 0.6], cool: [0.78, 0.86], coolBack: [0.86, 0.93],
  split: [0.05, 0.11], setDown: [0.22, 0.28], kUp: [0.5, 0.53], kOver: [0.53, 0.6], kSide: [0.6, 0.63], kDown: [0.63, 0.67], k5x: [0.64, 0.675], chUp: [0.675, 0.685], k5z: [0.685, 0.71], col: [0.685, 0.745], chDn: [0.745, 0.75], punch: [0.75, 0.9] };
const lin = (pts, u) => { if (u <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + ((q - p) * (u - a)) / (b - a); } return pts[pts.length - 1][1]; };
// detik popup ↔ u selama `turn`: F/Closing (clamp menutup .. lengan turun lagi) dan pembalik (clamp menutup .. lepas)
const FC_T = [KFC.jaw[0][0], KFC.lift[5][0]], ROT_T = [11.2, KDR.jaw[4][0]];
const inTurn = ([a, b]) => (t) => U.turn[0] + ((t - a) / (b - a)) * (U.turn[1] - U.turn[0]), uFC = inTurn(FC_T), uROT = inTurn(ROT_T);
// p0 + segmen [u0, u1, { sumbu: nilai akhir }] → keyframe per sumbu untuk keyAt
function path(p0, segs) {
  const k = Object.fromEntries(Object.entries(p0).map(([a, v]) => [a, [[0, v]]]));
  for (const [u0, u1, to] of segs) for (const a in to) { const c = k[a], last = c[c.length - 1]; if (u0 > last[0]) c.push([u0, last[1]]); c.push([u1, to[a]]); }
  return k;
}
const both = (segs, dy = HALF_H) => ({ drag: segs, cope: segs.map(([a, b, to]) => [a, b, "y" in to ? { ...to, y: to.y + dy } : to]) });
const HOIST = 0.25; // flask diangkat gantry Barashi dari K05 ke T11: cukup melewati rel, tetap di bawah pelat punch
const LIFT = FC.liftUp; // cope diangkat 450 mm: F/Closing, dan gantry Barashi saat memisahkan cope di T11
function route(D, from, to, line) {
  const A = slotPose(D, from), B = slotPose(D, to), C = D.cars, y = LINE_Y, seg = (k, map, a, to) => [map(k[a][0]), map(k[a + 1][0]), to];
  let r;
  if (from === "T01") { // F/Closing: cope diangkat, drag masuk di bawahnya, cope turun; lalu transfer car tengah ke pouring line
    const go = (h) => [[...U.load, { x: C.mid.x }], [...U.midGo, { z: D.rows[line], y: B[h].y }], [...U.midOut, { x: B.drag.x }]]; // deck turun selagi kereta berjalan
    r = { cope: [seg(KFC.lift, uFC, 0, { y: y + LIFT }), seg(KFC.lift, uFC, 2, { y: y + HALF_H }), ...go("cope")], drag: [seg(KFC.index, uFC, 2, { x: A.cope.x }), ...go("drag")] };
  } else if (from === line + "01") r = both([[...U.leftIn, { x: C.left.x }], [...U.down, { y: y - PIT.drop }], [...U.leftGo, { z: D.rows.C }], [...U.up, { y }], [...U.cool, { x: B.drag.x }]]); // ditarik puller, lewat kolong di bawah grating, didorong pusher
  else if (from === "K05") r = both([[...U.kUp, { y: y + HOIST }], [...U.kOver, { z: B.drag.z }], [...U.kSide, { x: B.drag.x }], [...U.kDown, { y }]]); // diangkat gantry Barashi (diperkirakan): z dulu, baru x, supaya lewat di samping flask K04
  else if (from === "K04") r = both([[...U.k5x, { x: B.drag.x }], [...U.k5z, { z: B.drag.z }]]); // siku: lurus miring menyerempet flask K03
  else if (from === "R06" || from[0] === "K") r = both([[...U.col, { x: B.drag.x, z: B.drag.z }]]);
  else if (from === "T11") r = { drag: [[...U.i2, { x: B.drag.x }]], cope: [[...U.split, { y: y + LIFT }], [...U.i1, { x: B.drag.x }], [...U.setDown, { y }], [...U.i2, { x: B.cope.x }]] }; // gantry memindahkan cope satu pitch ke depan drag
  else if (from[0] === "T") {
    const turn = A.cope.f !== B.cope.f ? [seg(KDR.up, uROT, 1, { y: y + DR.up }), seg(KDR.ang, uROT, 1, { f: B.cope.f }), seg(KDR.up, uROT, 3, { y })] : []; // pembalik Drill dan C/S Jig
    const two = (h) => [[...U.i1, { x: (A[h].x + B[h].x) / 2 }], [...U.i2, { x: B[h].x }]];
    r = { drag: two("drag"), cope: [...turn, ...two("cope")] };
  } else r = both([[...(from[0] === line ? U.midOut : U.cool), { x: B.drag.x }]]); // pouring line didorong kereta tengah, cooling oleh pusher
  return { cope: path(A.cope, r.cope), drag: path(A.drag, r.drag) };
}

// keadaan satu langkah sebelum `s` (untuk menu yang dibuka di tengah takt, atau sesudah tukar): flask mundur satu slot
// ponytail: saat count 0 line sebelumnya dianggap line lain; antrean "ulangi line" yang baru berganti terlihat salah line selama satu takt
export function unstep(s) {
  const active = s.count > 0 ? s.active : other(s.active), order = loopOrder(active), slots = { ...s.slots };
  order.forEach((id, i) => (slots[id] = s.slots[order[(i + 1) % order.length]]));
  return { ...s, slots, active, count: s.count > 0 ? s.count - 1 : PER_LINE - 1, quota: s.count > 0 ? s.quota : PER_LINE, hold: 0, empty: 0 };
}
// Aliran satu takt dari `prev` ke `next`, null bila `next` bukan satu langkah biasa sesudah `prev` (tukar, edit, lompat).
// was = line tempat ladle berada di akhir takt sebelumnya; tanpa itu dianggap line yang sekarang mulai bergerak (pergantian line biasa).
export function flowOf(D, prev, next, was) {
  const r = step(prev), S = r.state.slots;
  if (Object.keys(S).some((id) => S[id] !== next.slots[id]) || String(prev.outline) !== String(next.outline)) return null;
  const line = prev.active, C = D.cars, R = D.rows;
  const pour = other(line), n = prev.count, pourSlot = (k) => D.slots[pour + String(Math.min(k, PER_LINE - 1) + 1).padStart(2, "0")].x + CUP_X, full = S[pour + String(n + 1).padStart(2, "0")];
  // satu ladle, selalu di line yang diam: satu mould per takt dari ujung Cooling ke ujung F/Closing. Sesudah mould terakhir
  // ladle kembali ke depan (ujung Cooling) selagi line itu masih diam; begitu line itu mulai bergerak, ladle menyeberang di depan, lewat rel silang di atas transfer car kiri.
  const cross = n === 0 && (was ?? line) !== pour;
  const ladle = path({ x: pourSlot(n < PER_LINE ? Math.max(0, n - 1) : 0), z: R[cross ? line : pour] },
    cross ? [[0, 0.03, { x: C.left.x }], [0.03, 0.14, { z: R[pour] }], [0.14, 0.18, { x: pourSlot(0) }]] : n >= PER_LINE ? [] : [[0, 0.08, { x: pourSlot(n) }], ...(n === PER_LINE - 1 ? [[0.52, 0.94, { x: pourSlot(0) }]] : [])]);
  return {
    line, next, pour: { line: pour, n: n + 1, ladle, at: cross ? [0.18, 0.98] : [0.08, n === PER_LINE - 1 ? 0.52 : U.end], on: n < PER_LINE && full != null && !(prev.kosong ?? []).includes(full) },
    moves: r.moves.map((m) => ({ no: m.no, from: m.from, to: m.to, press: tNo(m.from) === tNo(byStation(D, "mould")) + 1 && m.from[0] === "T", keys: route(D, m.from, m.to, line) })),
    cars: { // z tiap kereta (lift dan midLift = tinggi deck kiri dan tengah terhadap LINE_Y); kiri menunggu di line yang akan bergerak, tengah di antara Line A dan B
      left: path({ z: R[line] }, [[...U.leftGo, { z: R.C }], [0.9, 0.97, { z: R[next.active] }]]).z,
      lift: path({ y: -TURUN_AB }, [[...U.down, { y: -PIT.drop }], [...U.up, { y: 0 }], [0.86, 0.9, { y: -PIT.drop }], [0.97, 1, { y: -TURUN_AB }]]).y,
      mid: path({ z: C.mid.rest }, [[0, 0.14, { z: R.T }], [...U.midGo, { z: R[line] }], [0.5, 0.64, { z: C.mid.rest }]]).z,
      midLift: path({ y: -TURUN_AB }, [[0, 0.14, { y: 0 }], [...U.midGo, { y: -TURUN_AB }]]).y,
    },
  };
}
// panas mould yang sedang dituang, 0..1: naik selama logam mengalir (6,15 dtk popup), bukan sejak awal takt
export const heatAt = (F, u) => keyAt([[6.15, 0], [9, 1]], lin([[F.pour.at[0], 2.2], [F.pour.at[1], 14.1]], u));
const poseAt = (k, u) => ({ x: keyAt(k.x, u), y: keyAt(k.y, u), z: keyAt(k.z, u), f: keyAt(k.f, u) });
// Mould M/C mencetak dua kali per takt: cope sesudah i1, drag sesudah i2 (pola di squeeze head)
const mouldAt = (u) => { const second = u > (U.i2[0] + U.i2[1]) / 2; return { second, drag: second || u < (U.i1[0] + U.i1[1]) / 2, s: mouldPose(second ? lin([[U.i2[1], 2], [U.end, 14]], u) : lin([[U.i1[1], 2], [U.i2[0], 14]], u)) }; };
export function moveAt(m, u) {
  const p = { cope: poseAt(m.keys.cope, u), drag: poseAt(m.keys.drag, u) };
  if (m.press) { const { second, s } = mouldAt(u); p[second ? "drag" : "cope"].y += s.flaskY; } // press table mengangkat flask ke filling frame
  return p;
}
// pasir satu flask: ada/tidak per setengah flask, dan turunnya blok pasir saat didorong punch Barashi
const PUNCH = { home: 1.2, sink: [[0.84, 0], [0.92, 1]] }; // pelat parkir 1,2 m supaya lifter bisa lewat di bawahnya
const punchAt = (u) => PUNCH.home * (1 - keyAt(KBR.ram, lin([[U.punch[0], KBR.ram[0][0]], [U.punch[1], KBR.ram[3][0]]], u)));
export function sandAt(D, m, u) {
  if (m.press) { const { second, s } = mouldAt(u), full = s.fillOn || s.mouldOn; return { cope: second || full, drag: second && full, dy: 0 }; }
  if (m.to !== "K05") return { cope: hasSand(D, m.from), drag: hasSand(D, m.from), dy: 0 };
  const sink = keyAt(PUNCH.sink, u), on = sink < 1, out = u < PUNCH.sink[0][0] ? Math.max(0, 2 * HALF_H - punchAt(u)) : 2 * HALF_H;
  return { cope: on, drag: on, dy: -out - 0.66 * sink };
}
export const restCars = (D, state) => ({ left: D.rows[state.active], mid: D.cars.mid.rest, st: D.rows.C });

// Pasir ada dari Mould M/C sampai punch Barashi (K05); flask kosong dandori, Full out, dan Out line tanpa pasir.
export const hasSand = (D, id) => !!id && id[0] !== "F" && id !== "K05" && !(id[0] === "T" && tNo(id) > tNo(byStation(D, "mould")));

// ---------- tahap 5: letak mesin. Modul = awalan nama node di asset/3d/pabrik-mesin.sculta; origin modul = origin model popup.
// Kepala mesin line atas bekerja di slot drag (x2), pembalik cope satu pitch di hilirnya = tepat di slot cope (x), sama dengan popup.
// F/Closing menutup di slot cope T01. Semua di y = LINE_Y (origin model = dasar flask), mesin pouring Line A/B TURUN_AB di bawahnya.
// Sisi depan model = +z, sisi depan pabrik = -z: mesin dicerminkan di sumbu z (mz = -1) supaya menghadap penonton tetapi arah alir (x) tetap.
// Kereta dan Barashi tidak: letak dan geraknya di z mengikuti denah.
const cermin = (m) => m !== "tcar" && m !== "barashi";
export function machines(D) {
  const at = (key) => D.slots[byStation(D, key)], R = D.rows, L = D.cars.left.x, M = D.cars.mid.x, out = [], put = (m, x, z, y = 0, id = m) => out.push({ m, id, x: +x.toFixed(3), y, z: +z.toFixed(3), mz: cermin(m) ? -1 : 1 });
  // [stasiun, tengah mesin, letak lampu]
  for (const [key, x, [lx, ly, lz]] of [["mould", at("mould").x2, [0.88, 1.95, 0.8]], ["pouringcup", at("pouringcup").x2, [0.9, 1.55, 0.84]], ["drill", at("drill").x2, [0.9, 1.85, 0.84]],
    ["scutter", at("scutter").x2, [0.88, 0.96, 0.91]], ["vcheck", at("vcheck").x2, [0.55, 1.49, -0.59]], ["csjig", at("csjig").x2, [0.94, 2.03, 1.6]], ["fclosing", at("fclosing").x, [0.56, 2.19, 0.9]]]) {
    put(key, x, R.T); put("panel", x + 1.3, R.T - 1.25); put("lamp", x + lx, R.T - lz, ly);
  }
  for (const key of ["drill", "csjig"]) put("rot", at(key).x, R.T, 0, "rot-" + key);
  for (const k of [0, 1, 2, 3]) put("core", at("csjig").x2, R.T, 0, "core" + k); // core di jig, yang dipasang takt ini, dan di drag T02, T01
  const AB = -TURUN_AB;
  for (const r of ["A", "B"]) { // seluruh baris: hood + monorail 5 bay × 5 m antara rel kedua transfer car
    for (let i = 0; i < 5; i++) put("pbay", (L + 1.1 + M - 1.1) / 2 + (i - 2) * 5, R[r], AB);
    for (const id of ids(r, 15)) put("samping", D.slots[id].x, R[r], AB, "samping" + id); // penutup samping: satu pelat per flask, bercelah di nomornya
    put("ram", L, R[r], AB, "ram" + r); put("cage", L, R[r], AB, "cage" + r);
    for (const x of [L + 1.1, M - 1.1]) put("ujung", x, R[r], AB);
    put("cerobong", M - 1.1, R[r], AB);
  }
  for (let i = 0; i < 5; i++) put("vent", (L + M) / 2 + (i - 2) * 5, R.A); // udara segar di belakang operator Line A
  for (const i of [-1, 1]) put("blower", (L + M) / 2 + i * 5 + 0.8, R.A);
  for (const id of ids("C", 31)) for (const m of ["cover", "tutup"]) put(m, D.slots[id].x, R.C); // cover cooling area: satu modul per flask
  put("silang", L, R.B, AB); put("pouring", D.slots.A01.x + CUP_X, R.A, AB, "pour"); // rel silang antara kedua monorail, dan satu ladle untuk kedua line
  put("ram", L, R.C, 0, "ramC"); put("kaki", L, R.C); put("tunnel", L, R.C); put("tcar", L, 0); put("barashi", D.slots.K05.x, D.slots.K05.z);
  return out;
}
// Pose semua node bergerak di titik u dari takt F, terhadap origin modulnya: "id.node" → { x, y, z, rx, rz, sy, off }. Nilainya dari fungsi pose popup.
export function machinePose(D, F, u) {
  const o = {}, set = (id, nodes) => { for (const n in nodes) o[id + "." + n] = nodes[n]; };
  const clock = (j, j2) => lin([[0, 0], [U.i1[0], 0], [U.i1[1], 2], [U.i2[0], j], [U.i2[1], j2], [U.end, 16]], u); // u → detik popup; j..j2 = line maju kedua
  { const { drag, s } = mouldAt(u), x = -s.cart * PITCH_M, up = 0.15 * (1 - s.feet);
    set("mould", { door: {}, table: { y: s.table }, frame: { y: s.frameY }, carriage: { x }, hopper: { x }, head: { x: x + PITCH_M }, foot: { x: x + PITCH_M, y: -0.02 * s.feet },
      pattern: drag ? { x: x + PITCH_M, y: 0.6 + up, rz: Math.PI } : { y: s.table } }); }
  set("pouringcup", { spindle: { x: CUP_X, y: pcPose(clock(11.6, 13.6)).tip, z: -PC.cupY } });
  { const s = drPose(clock(9.2, 11.2)); set("drill", { spindle: { x: CUP_X, y: s.tip, z: -DR.cupY, ry: s.turn } }); }
  { const s = drPose(lin([[U.turn[0], ROT_T[0]], [U.turn[1], ROT_T[1]], [U.i1[1], 16]], u)), y = DR.piv + s.up, z = (1 - s.jaw) * DR.jaw;
    for (const [id, dir] of [["rot-drill", -1], ["rot-csjig", 1]]) set(id, { slide: { y: s.up }, spin: { y, rz: dir * s.ang }, jaw0: { y, z }, jaw1: { y, z: -z } }); }
  { const s = scPose(clock(8, 10)); set("scutter", { carriage: { z: -s.by }, blade: { y: SC.cutZ + s.lift, z: -s.by } }); }
  { const s = vcPose(clock(8, 10)); set("vcheck", { gun: { x: s.gx, y: s.gz, z: -s.gy } }); }
  { const s = csPose(clock(8, 10)), rx = (s.tilt * CS.tilt * Math.PI) / 180, c = Math.cos(rx), k = Math.sin(rx), hy = CS.hingeZ, hz = CS.hingeY;
    const jig = (z0) => ({ rx, y: hy - hy * c + (hz - z0) * k, z: hz - hy * k - (hz - z0) * c }), // titik asal node di z0, berputar di engsel jig
      line = -PITCH_M * (keyAt([[U.i1[0], 0], [U.i1[1], 1]], u) + keyAt([[U.i2[0], 0], [U.i2[1], 1]], u));
    set("csjig", { carriage: { z: -s.sy }, grip: { y: s.sz, z: -s.sy }, jig: jig(0) });
    o["core0.c"] = { ...jig(CS.jigY), off: s.grow < 0.5 };
    o["core1.c"] = { y: s.set ? 0 : s.sz, z: s.set ? 0 : -s.sy, off: !s.carry && !s.set };
    o["core2.c"] = { x: line };
    o["core3.c"] = { x: -2 * PITCH_M - PITCH_M * keyAt([[uFC(KFC.index[2][0]), 0], [uFC(KFC.index[3][0]), 1]], u), off: u > uFC(KFC.lift[3][0]) }; }
  { const s = fcPose(lin([[U.turn[0], FC_T[0]], [U.turn[1], FC_T[1]]], u)), z = s.jaw * FC.jaw; set("fclosing", { lift: { y: s.lift }, jaw0: { y: s.lift, z: -z }, jaw1: { y: s.lift, z } }); }
  { // ladle: letaknya dari flowOf (monorail ada di sisi operator tiap line). Ditulis di ruang model, lalu ikut dicerminkan di bawah.
    // Setir di lengan +X, berlawanan dengan popup (-X): di pabrik modul ini tercermin, dan begitulah letaknya di foto (dekat operator, spout ke mould)
    const x = keyAt(F.pour.ladle.x, u) - D.slots.A01.x - CUP_X, dz = D.rows.A - keyAt(F.pour.ladle.z, u), [p0, p1] = F.pour.at;
    const s = poPose(F.pour.on ? lin([[p0, 2.2], [p1, 14.1]], u) : 0), a = (s.tilt * PO.tilt * Math.PI) / 180, y = PO.zt - PO.drop * s.hoist, z = dz - PO.yt;
    set("pour", { hoist: { x, z: dz }, chain: { x, y: 2.96, z, sy: 2.96 - y - 1.45 }, kabel: { x, y: 2.96, z, sy: 2.96 - y - 1.12 }, bail: { x, y, z }, ladle: { x, y, z, rx: -a }, hwheel: { x: x - PO.hw[0], y: y + PO.hw[2], z, rx: -a * PO.ratio } });
    if (s.pour) { const c = Math.cos(a), k = Math.sin(a); o.stream = { x: x + D.slots.A01.x + CUP_X, y: y + PO.lip[2] * c - PO.lip[1] * k, z: D.rows.A - (z - PO.lip[2] * k - PO.lip[1] * c) }; } // x, z di pabrik
  }
  const L = D.cars.left.x; // puller keluar, menempel di flask ujung, menariknya ke deck; pusher mendorong flask ke cooling
  for (const r of ["A", "B"]) o["ram" + r + ".rod"] = { x: r === F.line ? keyAt([[U.leftOut[0], 0], [U.leftOut[1], D.slots[r + "01"].x - L], [U.leftIn[1], 0]], u) : 0 };
  o["ramC.rod"] = { x: keyAt([[U.cool[0], 0], [U.cool[1], D.slots.C01.x - L], [U.coolBack[1], 0]], u) };
  { // Barashi: gantry memindahkan cope T11 satu pitch, lalu mengambil flask kosong di K05; sesudah K05 terisi lagi, punch turun
    const g = { x: D.slots.T11.x - D.slots.K05.x, z: D.slots.T11.z - D.slots.K05.z }, park = 0.43;
    const x = keyAt([[U.i1[0], g.x], [U.i1[1], g.x - PITCH_M], [0.33, g.x - PITCH_M], [0.37, 0], [U.kSide[0], 0], [U.kSide[1], g.x]], u), z = keyAt([[0.37, g.z], [0.42, 0], [U.kOver[0], 0], [U.kOver[1], g.z]], u);
    const y = keyAt([[0, park], [0.03, 0], [U.split[0], 0], [U.split[1], LIFT - HALF_H], [U.setDown[0], LIFT - HALF_H], [U.setDown[1], 0], [0.3, 0], [0.33, park], [0.42, park], [0.45, 0], [U.kUp[0], 0], [U.kUp[1], HOIST], [U.kDown[0], HOIST], [U.kDown[1], 0], [0.69, 0], [0.72, park]], u);
    const open = 0.09 * (1 - keyAt([[0.03, 0], [0.05, 1], [U.setDown[1], 1], [0.3, 0], [0.45, 0], [0.47, 1], [U.kDown[1], 1], [0.69, 0]], u));
    set("barashi", { rod: { y: punchAt(u) }, bridge: { z }, chain: { y: keyAt([[U.chUp[0], 0], [U.chUp[1], 0.14], [U.chDn[0], 0.14], [U.chDn[1], 0]], u) }, hoist: { x, z }, lifter: { x, y, z }, padn: { x, y, z: z - open }, padp: { x, y, z: z + open }, grid: { y: u > 0.83 && u < 0.97 ? Math.sin(u * 5000) * 0.003 : 0 } }); }
  for (const k in o) if (k !== "stream" && cermin(k.split(".")[0])) for (const a of ["z", "rx", "ry"]) if (o[k][a]) o[k][a] = -o[k][a];
  Object.assign(o, Object.fromEntries(Object.entries(scissor(keyAt(F.cars.lift, u))).map(([n, h]) => ["tcar." + n, { ...h, z: keyAt(F.cars.left, u) }])));
  return o;
}
// Sumber partikel di titik u (dipakai butir() di pabrik-suasana.mjs): asap dan percikan di ladle, debu di Mould M/C dan Barashi, pasir
// jatuh di mesin yang memotong. pose = machinePose(D, F, u). Uap di atas mould panas ditambahkan scene, karena mengikuti flask.
export function sources(D, F, u, pose) {
  const out = [], T = D.rows.T, at = (key) => D.slots[byStation(D, key)].x2, add = (kind, x, y, z, k = 1, o = {}) => out.push({ kind, x, y, z, k, ...o });
  if (pose.stream) { const s = pose.stream, { x, z } = s, y = AB_Y + 2 * HALF_H; add("asap", x, y + 0.25, z - 0.2, 1, { s: 1.15 }); add("percik", x, y, z); add("pijar", x, y + 0.15, z, 1, { s: 1.5 }); add("pijar", x, AB_Y + s.y, z, 0.8, { s: 0.7 }); }
  { const { s } = mouldAt(u); add("debu", at("mould"), LINE_Y + 1.0, T, s.fillOn ? 1 : 0.15, { s: 0.8 }); if (s.fillOn) add("pasir", at("mould"), LINE_Y + 1.0, T, 1, { w: 2.2 }); }
  for (const [key, node] of [["pouringcup", "spindle"], ["drill", "spindle"]]) { const p = pose[key + "." + node]; if (p.y < HALF_H + 0.02) { add("pasir", at(key) + p.x, LINE_Y + HALF_H + 0.12, T + p.z, 1, { w: 0.7 }); add("debu", at(key) + p.x, LINE_Y + HALF_H, T + p.z, 0.5, { s: 0.5, w: 0.3 }); } }
  { const b = pose["scutter.blade"], v = Math.abs(b.z) < 0.55 && b.y < SC.cutZ + 0.01; if (v) { add("pasir", at("scutter"), LINE_Y + HALF_H, T + b.z, 1, { w: 2.6 }); add("debu", at("scutter"), LINE_Y + HALF_H, T + b.z, 0.5, { s: 0.6 }); } }
  { const { x, z } = D.slots.K05, on = keyAt([[0.83, 0], [0.86, 1], [0.94, 1], [1, 0]], u); add("debu", x, 0.5, z, on, { s: 1.3, w: 1.4 }); add("debu", x, 1.2, z, on, { s: 1.2 }); if (on > 0.3) add("pasir", x, LINE_Y - 0.1, z, 1, { w: 2.4 }); }
  add("asap", D.cars.left.x + 0.8, LINE_Y + 1.1, D.rows.C, 0.45, { s: 0.7 }); // mulut cooling tunnel
  for (const r of ["A", "B"]) add("asap", D.cars.mid.x - 0.46, AB_Y + 7.5, D.rows[r] + 0.525, r === F.pour.line && pose.stream ? 0.9 : 0.3, { s: 1.1 }); // cerobong smoke collector
  return out;
}
// transfer car kiri: deck di lift (≤ 0), lengan scissor dari jarak kedua sendinya (transfer_car.py CT, DECK_B, PIN_D; lengan 1,6 m)
export function scissor(lift) {
  const lo = -1.86 + 0.045, hi = lift - 0.26 - 0.045, a = Math.asin(Math.min(1, (hi - lo) / 1.6));
  return { deck: { y: lift }, arma: { x: -0.8, y: lo, rz: a }, armb: { x: -0.8, y: hi, rz: -a }, carriage: { y: -1.86 } };
}

// ---------- antarmuka: stasiun (urut perjalanan flask), sinar klik, dan lompatan flask saat ditukar
// key = popup animasi proses; tags = label melayang [nama, x, y puncak, z, di bawah titik?]; view = kamera tur [x, z, azimut, elevasi, jarak]
export function stations(D) {
  const R = D.rows, L = D.cars.left.x, K = D.slots.K05, out = [];
  for (const [key, name, top] of [["mould", "Mould M/C", 4.5], ["pouringcup", "Pouring cup", 3.4], ["drill", "Drill", 3.5], ["scutter", "S/Cutter", 2.6], ["vcheck", "V/Check", 3.5], ["csjig", "C/S Jig", 3.5], ["fclosing", "F/Closing", 3.6]]) {
    const s = D.slots[byStation(D, key)], x = key === "fclosing" ? s.x : (s.x + s.x2) / 2;
    out.push({ key, name, tags: [[name, x, top, R.T]], view: [x, R.T, 205, 24, 13] });
  }
  out.push({ key: "pouring", name: "Pouring", tags: ["A", "B"].map((r) => ["Pouring Line " + r, L + 14, 3.5 - TURUN_AB, R[r] - 0.6]), // di muka header: tidak menutupi nomor flask line ini maupun line di belakangnya
     view: [L + 5, (R.A + R.B) / 2, 212, 34, 19] },
    { key: "tcar", name: "Transfer car", tags: [["Transfer car", L, 0.8, (R.B + R.C) / 2 - 0.4]], view: [L + 1.5, 0.5, 215, 32, 18] },
    { key: "barashi", name: "Barashi", tags: [["Barashi", K.x, 4.7, K.z]], view: [K.x - 1.5, K.z, 148, 30, 16] });
  return out;
}
// sinar (o + t·d) × segitiga (Möller–Trumbore): [t, indeks awal segitiga]. Bundel three.js di vendor/ tidak memuat Raycaster.
export function rayTris(pos, idx, [ox, oy, oz], [dx, dy, dz]) {
  let best = [Infinity, -1];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az, vx = pos[c] - ax, vy = pos[c + 1] - ay, vz = pos[c + 2] - az;
    const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-12) continue;
    const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (vx * qx + vy * qy + vz * qz) / det;
    if (t > 0 && t < best[0]) best = [t, i];
  }
  return best;
}
// sinar × setengah flask (kotak): t atau Infinity
export function rayFlask(p, o, d) {
  const c = [p.x, p.y + HALF_H / 2, p.z], h = [FLASK_M.x / 2, HALF_H / 2, FLASK_M.z / 2];
  let a = 0, b = Infinity;
  for (let k = 0; k < 3; k++) { const s = (c[k] - h[k] - o[k]) / d[k], e = (c[k] + h[k] - o[k]) / d[k]; a = Math.max(a, Math.min(s, e)); b = Math.min(b, Math.max(s, e)); }
  return a <= b ? a : Infinity;
}
// flask yang ditukar manual: naik, melayang di atas line, turun (di lapangan memakai hoist/forklift, tidak dimodelkan). k = 0..1
const FAR_PX = 32; // 1 m lebih kecil dari ini di layar (piksel): detail flask dan rol tinggal 1-2 piksel, pakai geometri jauh
export const HOP = { ms: 3200, y: 2.4 };
export function hopPose(a, b, k) {
  const e = keyAt([[0.25, 0], [0.75, 1]], k), up = keyAt([[0, 0], [0.25, 1], [0.75, 1], [1, 0]], k), mix = (p, q) => p + (q - p) * e;
  return Object.fromEntries(["cope", "drag"].map((h) => [h, { x: mix(a[h].x, b[h].x), z: mix(a[h].z, b[h].z), f: mix(a[h].f, b[h].f), y: mix(a[h].y, b[h].y) * (1 - up) + (LINE_Y + HOP.y + (h === "cope" ? HALF_H : 0)) * up }]));
}
const spotOf = (state) => new Map([...Object.entries(state.slots).map(([id, no]) => [no, id]), ...state.outline.map((no, i) => [no, "O" + i])]);

// ---------- blueprint: denah biru, lalu pabrik terbangun di atasnya. Semuanya fungsi dari t (detik), jadi bisa digeser maju mundur.
// Sebelum `balik` pabrik turun ke kertas; sesudahnya jalur, mesin, flask, gedung naik bergantian, lalu gelombang material menyebar dari ladle.
export const BP = { kertas: [0, 1.5], turun: [0.2, 1.6], tinta: [1.5, 3.8], balik: 4.4, jalur: [6.2, 9.4], mesin: [8.9, 12.9], flask: [12.2, 16.4], gedung: [15.9, 18.7], nyata: [19.1, 22.9], kamera: [5.6, 20.5], akhir: 23.3, jauh: 135 };
const bagian = ([a, b], t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export function bangunAt(t) {
  const awal = t < BP.balik, turun = 1 - bagian(BP.turun, t), o = { tinta: bagian(BP.tinta, t), kamera: ease(bagian(BP.kamera, t)), hias: awal ? 0 : bagian([BP.nyata[1] - 1, BP.nyata[1]], t), gel: BP.jauh * (awal ? (1 - bagian(BP.kertas, t)) ** 2 : bagian(BP.nyata, t) ** 1.7) }; // gel: jari-jari daerah yang bermaterial asli
  for (const k of ["jalur", "mesin", "flask", "gedung"]) o[k] = awal ? turun : bagian(BP[k], t);
  o.langkah = t < BP.jalur[0] ? 0 : t < BP.mesin[0] ? 1 : t < BP.flask[0] ? 2 : t < BP.gedung[0] ? 3 : t < BP.nyata[0] ? 4 : 5;
  return o;
}
// seberapa jauh bagian di x sudah jadi (0..1) saat tahapnya di titik t: menyapu dari kiri layar (+x) ke kanan. w = lebar sapuan. Rumus yang sama dipakai shader.
export const tumbuh = (x, t, w = 0.3) => 1 - (1 - Math.min(1, Math.max(0, (t * (1 + w) - (0.5 - x / 84)) / w))) ** 3;
const TUMBUH = "float tumbuh(float x, float t, float w) { float s = 1.0 - clamp((t * (1.0 + w) - (0.5 - x / 84.0)) / w, 0.0, 1.0); return 1.0 - s * s * s; }";

// ---------- browser: satu scene, dibuat saat menu pertama dibuka. get() = { state, shots, takt, left, run, status } dashboard; pabrik tidak punya data sendiri.
// act = { flask(no), machine(key), label(no) }: popup flask, popup animasi proses, dan keterangan flask milik dashboard
let scene3 = null, building = null;
export async function openPabrik(host, layout, get, act) {
  const msg = host.querySelector("[data-pabrik-msg]");
  host.hidden = false;
  if (!scene3) {
    msg.hidden = false; msg.textContent = "Memuat 3D View…";
    try { scene3 = await (building ??= buildPabrik(host, layout, get, act)); } catch (e) { building = null; msg.textContent = `3D View tidak bisa dimuat: ${e.message}`; return; }
    msg.hidden = true;
  }
  if (!host.hidden) scene3.start();
}
export const closePabrik = (host) => { host.hidden = true; scene3?.stop(); };
export const syncPabrik = () => scene3?.sync();
export const camPabrik = (name) => scene3?.cam(name);

const STEEL = [0.4, 0.42, 0.44];
async function buildPabrik(host, layout, live, act) {
  const still = matchMedia("(prefers-reduced-motion: reduce)"), sameSlots = (a, b) => a.active === b.active && a.count === b.count && String(a.outline) === String(b.outline) && Object.keys(b.slots).every((id) => a.slots[id] === b.slots[id]);
  // Tanpa Shikake tidak ada takt: pabrik berjalan sendiri dari posisi dashboard (Simulasi). Data dashboard tidak disentuh. Bila Shikake atau
  // mode Disconnect memberi keadaan line, pabrik selalu mengikuti itu, termasuk saat line berhenti.
  let sim = null, simOn = true, wasSim = false;
  function get() {
    const g = live();
    if (!simOn || g.kind !== "offline" || still.matches) { sim = null; return g; }
    if (!sim || (sim.src !== g.state && !sameSlots(sim.src, g.state))) sim = { t0: performance.now(), move: g.state };
    sim.src = g.state;
    const { slots, active, count, quota, hold, empty, outline } = sim.move;
    return { ...g, state: { ...g.state, slots, active, count, quota, hold, empty, outline }, left: Math.max(0, g.takt - (performance.now() - sim.t0) / 1000), run: true, sim: true };
  }
  const simStep = () => { const g = get(); if (!!g.sim !== wasSim) sync(); else if (g.sim && g.left <= 0) { sim.move = step(g.state).state; sim.t0 = performance.now(); sync(); } };
  const T3 = await loadThree();
  const [gltf, mesin, jauh, bangun] = await Promise.all(["glb-pabrik", "glb-mesin", "glb-jauh", "glb-gedung"].map(async (id) => new T3.GLTFLoader().parseAsync(await inlined(id).arrayBuffer(), "")));
  const D = denahMeter(layout), T = tracks(D), canvas = host.querySelector("canvas");
  // matriks flask dan pemilahan yang terlihat dihitung modul Rust (src/pabrik.rs); lariknya tinggal di memori modul, dibaca langsung oleh WebGL
  const rust = (await WebAssembly.instantiate(await inlined("wasm-pabrik").arrayBuffer())).instance.exports;
  let top = rust.memory.buffer.byteLength; // di atas stack dan data milik modul
  rust.memory.grow(32); // 2 MB, sekali saja: menambah lagi memutus semua larik. Kalau kurang, take() gagal dengan RangeError
  const take = (n, T = Float32Array) => { const a = new T(rust.memory.buffer, top, n); top += Math.ceil(a.byteLength / 16) * 16; return a; };
  // tanpa GPU (Chrome menggambar dengan CPU): tanpa antialias, mulai dari resolusi 1
  const probe = document.createElement("canvas").getContext("webgl2"), dbg = probe?.getExtension("WEBGL_debug_renderer_info"), soft = !!dbg && /swiftshader|basic render|llvmpipe|software/i.test(probe.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
  probe?.getExtension("WEBGL_lose_context")?.loseContext();
  const renderer = new T3.WebGLRenderer({ canvas, antialias: !soft, alpha: true });
  const scene = new T3.Scene(), camera = new T3.PerspectiveCamera(30, 1, 1, 260);
  // lampu atap + pantulan lantai dihitung per titik, bukan per piksel: muka datar hasilnya sama dengan MeshLambertMaterial, jauh lebih murah tanpa GPU
  // SUN dari samping agak belakang (penonton di sisi z0): bayangan jatuh ke lantai di depan mesin, bukan tersembunyi di belakangnya
  const SUN = new T3.Vector3(24, 30, 10).normalize().toArray(), rgb = (hex, k) => new T3.Color(hex).toArray().map((v) => (v * k) / Math.PI), sunC = rgb(0xfff4e2, 2.25), skyC = rgb(0xf4f8ff, 1.75), gndC = rgb(0xa89c88, 1.5);
  const v3 = (a) => `vec3(${a.map((v) => v.toFixed(6))})`;
  // Bayangan lembut: peta bayangan tampak atas. Tiap titik digeser searah sinar SUN sampai ke lantai (x, z), kedalamannya = tinggi benda,
  // jadi petanya pas selebar gedung. uBd = tinggi (dibandingkan GPU), uBh = tinggi penghalang yang dirata-rata (mipmap) untuk lebar tepi:
  // tajam di dekat benda, makin lembut makin jauh. Tanpa GPU tidak dipakai: hanya bercak di lantai seperti sebelumnya.
  const GD = gedung(D), SB = { ax: SUN[0] / SUN[1], az: SUN[2] / SUN[1], y0: -1.3, h: 9.8 }, uBd = { value: null }, uBh = { value: null };
  for (const [k, l, a, b, g] of [["x", "w", GD.x0, GD.x1, SB.ax], ["z", "d", GD.z0, GD.z1, SB.az]]) { SB[k] = a - Math.max(0, g * 7.3); SB[l] = b - Math.min(0, g * 7.3) - SB[k]; } // 7,3 m: puncak dinding ikut tergeser
  const SINAR = `vec3 sinar(vec3 n) { vec3 m = max(dot(n, ${v3(SUN)}), 0.0) * ${v3(sunC)}; return m / (m + mix(${v3(gndC)}, ${v3(skyC)}, 0.5 * n.y + 0.5)); }`; // bagian cahaya yang datang dari lampu, hilang di dalam bayangan
  const BAYANG = `uniform highp sampler2DShadow uBd; uniform sampler2D uBh;
float terang(vec3 p, vec3 n) {
  const vec3 S = vec3(${SB.ax.toFixed(5)}, 1.0, ${SB.az.toFixed(5)}); const vec2 U = vec2(${SB.w.toFixed(4)}, ${SB.d.toFixed(4)});
  float hadap = dot(n, S); if (hadap < 0.02) return 1.0;
  vec2 uv = (p.xz - S.xz * p.y - vec2(${SB.x.toFixed(4)}, ${SB.z.toFixed(4)})) / U; float y = (p.y - ${SB.y0.toFixed(2)}) / ${SB.h.toFixed(2)}, ada = 0.0; vec2 q = vec2(0.0);
  for (int i = 0; i < 5; i++) { vec2 o = i == 4 ? vec2(0.0) : vec2(i < 2 ? -0.24 : 0.24, (i & 1) == 0 ? -0.24 : 0.24), h = textureLod(uBh, uv + o / U, 4.0).ra; float t = h.x / max(h.y, 0.004); ada += h.y; q += vec2(t, 1.0) * h.y * smoothstep(y, y + 0.02, t); }
  if (ada < 0.004) return 1.0;
  float lebar = clamp((q.x / max(q.y, 0.004) - y) * ${(SB.h * 0.13).toFixed(3)}, 0.025, 0.42), a = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))), s = 0.0;
#pragma unroll_loop_start
  for (int i = 0; i < 16; i ++) {{
    vec2 o = lebar * sqrt((float(UNROLLED_LOOP_INDEX) + 0.5) / 16.0) * vec2(cos(a), sin(a)); a += 2.39996;
    s += textureLod(uBd, vec3(uv + o / U, 1.0 - y - (0.02 + clamp(-dot(n.xz, o) / max(hadap, 0.2), -0.8, 0.8)) / ${SB.h.toFixed(2)}), 0.0); // bidang penerima yang miring tidak membayangi dirinya sendiri
  }}
#pragma unroll_loop_end
  return s / 16.0;
}`;
  const teduh = (n) => (soft ? "" : `diffuseColor.rgb *= 1.0 - 1.5 * vSinar * (1.0 - terang(vW, ${n}));`);
  // lit = cahaya di titik ini; makin dekat lantai makin gelap (pengganti ambient occlusion). vW = titik di scene
  const LIT = `vec3 nW = normal; mat4 mW = modelMatrix;
#ifdef USE_INSTANCING
  mW = modelMatrix * instanceMatrix;
#endif
  nW = normalize(mat3(mW) * nW); vW = (mW * vec4(position, 1.0)).xyz;
  vec3 lit = (max(dot(nW, ${v3(SUN)}), 0.0) * ${v3(sunC)} + mix(${v3(gndC)}, ${v3(skyC)}, 0.5 * nW.y + 0.5)) * mix(0.6, 1.0, smoothstep(0.0, 1.0, vW.y));${soft ? "" : "\n  vSinar = sinar(nW);"}`;
  // Tahap blueprint: [warna kilat saat dibangun, tinggi potong (m) atau -tinggi jatuh]. Hanya dikompilasi (define BANGUN) selama blueprint dibuka.
  const TAHAP = Object.fromEntries(Object.entries({ jalur: [0xf2b52e, 1.6], mesin: [0xf2462e, 8.4], flask: [0x3fa36c, -7], gedung: [0x5aa9e6, 9], tetap: [0xffffff, 99] }).map(([k, [c, h]]) => [k, { uBt: { value: 1 }, uBs: { value: [...new T3.Color(c).toArray(), h] } }]));
  const uGel = { value: new T3.Vector3() }, lits = []; // gelombang material: x, z pusat (ladle), jari-jari
  const bangun3 = (sh, th) => {
    Object.assign(sh.uniforms, TAHAP[th], { uGel });
    const VAR = `#include <common>\n#ifdef BANGUN\nvarying vec3 vBw; varying float vBt; uniform float uBt; uniform vec4 uBs; uniform vec3 uGel; ${TUMBUH}\n#endif`;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", VAR).replace("#include <project_vertex>", `#include <project_vertex>
#ifdef BANGUN
  vec4 pB = vec4(transformed, 1.0); vBt = 1.0;
#ifdef USE_INSTANCING
  pB = instanceMatrix * pB; if (uBs.w < 0.0) vBt = tumbuh(instanceMatrix[3].x, uBt, 0.3);
#endif
  pB = modelMatrix * pB;
  if (uBs.w < 0.0) { pB.y -= (1.0 - vBt) * uBs.w; gl_Position = vBt > 0.0 ? projectionMatrix * viewMatrix * pB : vec4(2.0, 2.0, 2.0, 1.0); }
  vBw = pB.xyz;
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", VAR).replace("#include <opaque_fragment>", `#ifdef BANGUN
  float jB = uBs.w < 0.0 ? vBt : tumbuh(vBw.x, uBt, 0.1);
  if (uBs.w > 0.0 && vBw.y > jB * uBs.w) discard;
  float gB = distance(vBw.xz, uGel.xy) - uGel.z;
  vec3 lB = mix(vec3(0.20, 0.33, 0.52), vec3(0.88, 0.92, 0.97), 0.2 + 0.8 * max(dot(normalize(cross(dFdx(vBw), dFdy(vBw))), ${v3(SUN)}), 0.0)); // tanah liat putih
  outgoingLight = mix(outgoingLight, mix(lB, uBs.rgb, 0.85 * (1.0 - jB)), step(0.0, gB)) + vec3(1.0, 0.36, 0.06) * exp(-abs(gB) * 1.1) * step(0.5, uGel.z);
#endif
#include <opaque_fragment>`);
  };
  function litMat(key, opts, edit, tahap) {
    const m = new T3.MeshBasicMaterial(opts); lits.push(m);
    m.onBeforeCompile = (sh, r) => { edit(sh, r); if (!soft) { Object.assign(sh.uniforms, { uBd, uBh }); sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vSinar; ${SINAR}`); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSinar; ${BAYANG}`); } bangun3(sh, tahap); }; m.customProgramCacheKey = () => key; // edit yang berbeda tidak boleh berbagi program
    return m;
  }
  const canvasTex = (w, h, draw, aniso = soft ? 2 : 8) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = Math.min(aniso, renderer.capabilities.getMaxAnisotropy()); return t; };
  const ulang = (t) => { t.wrapS = t.wrapT = 1000; return t; }; // 1000 = RepeatWrapping
  const kotor = ulang(canvasTex(GRUNGE, GRUNGE, lukisKotor)); kotor.colorSpace = ""; // data, bukan warna
  const abu = canvasTex(GRUNGE, GRUNGE, (g) => lukisAbu(g, kotor.image)).image;
  const uApi = { value: new T3.Color(0, 0, 0) }, uApiAt = { value: new T3.Vector3() }; // cahaya logam cair di dekat ladle (warna × kuat, letak)
  const API = `vec3 dA = uApiAt - vW; diffuseColor.rgb += uApi * (0.05 + diffuseColor.rgb) / (0.45 + dot(dA, dA));`;
  // Permukaan: warna per titik × kotoran dan karat, goresan, dan (dengan GPU) pantulan lampu di logam. Tekstur ditempel menurut arah muka:
  // "dunia" = diam di tempat, "benda" = ikut benda yang bergerak. aM = kilap logam per titik.
  function surface(key, benda, tahap, vert = "", attr = "") {
    const m = litMat(key, { vertexColors: true, map: kotor }, (sh) => {
      Object.assign(sh.uniforms, { uApi, uApiAt });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nattribute float aM; varying float vM; varying vec3 vW, vN; ${attr}`)
        .replace("#include <color_vertex>", `#include <color_vertex>\n${LIT}\nvN = nW; vM = aM; vec3 qP = ${benda ? "position" : "vW"}, qN = abs(${benda ? "normal" : "nW"});
  vMapUv = (qN.y > 0.6 ? qP.xz : qN.x > 0.5 ? qP.zy : qP.xy) * 0.5; vColor.rgb *= lit;\n${vert}`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vM; varying vec3 vW, vN; uniform vec3 uApi, uApiAt;").replace("#include <map_fragment>", "")
        .replace("#include <color_fragment>", `#include <color_fragment>
  vec3 k = texture2D(map, vMapUv).rgb;
  diffuseColor.rgb *= 0.5 + k.r + 0.22 * k.b;
  float gelap = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.47, 0.37) * gelap, k.g * 0.5);
  ${teduh("normalize(vN)")}
#ifdef KILAP
  vec3 e = normalize(vW - cameraPosition), n1 = normalize(vN), r = reflect(e, n1);
  float lampu = smoothstep(0.7, 1.0, sin(r.x / max(r.y, 0.2) * 5.0)) * smoothstep(0.15, 0.6, r.y);
  diffuseColor.rgb += vM * (1.0 - 0.7 * k.g) * (0.35 + k.r) * (0.3 * lampu + 0.12 * r.y * r.y) * mix(vec3(1.0), diffuseColor.rgb * 2.0, 0.4) + 0.06 * vM * pow(1.0 - max(dot(-e, n1), 0.0), 4.0);
#endif
  ${API}`);
    }, tahap);
    if (!soft) m.defines = { KILAP: 1 };
    return m;
  }

  // Ladle (satu buah, sering dilihat dari dekat): tekstur lebih rapat dan timbul. aT = bahan: 1 refraktori, 2 logam cair, 3 baja badan dan tutup, 0 lainnya.
  // Muka logam cair datar terhadap dunia: tinggi tiap titiknya dihitung dari kemiringan ladle, dan turun sampai sebatas bibir spout.
  function ladleMat() {
    const m = surface("ladle", true, "mesin", "vK = aT; vP = position;", "attribute float aT; varying float vK, vD; varying vec3 vP;"), dasar = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      dasar(sh, r);
      sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position; vec3 naik = vec3(modelMatrix[0].y, modelMatrix[1].y, modelMatrix[2].y);
  float landai = -naik.z / max(naik.y, 0.2), muka = min(0.05, ${(PO.lip[2] - 0.004).toFixed(3)} - ${PO.lip[1].toFixed(3)} * landai);
  if (aT > 1.5 && aT < 2.5) { float h = muka + position.z * landai;
    if (position.z > 0.291) transformed.y = max(h, 0.243 + (position.z - 0.27) * 0.036); // lidah logam di alur spout: di bawah dasar alur sebelum dituang
    else { transformed.xz *= clamp((0.255 + (h + 0.45) * 0.055) / 0.29, 0.8, 1.03); transformed.y = muka + transformed.z * landai; } }
  vD = position.y - muka - position.z * landai;`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vK, vD; varying vec3 vP;").replace(API, `
  float h1 = texture2D(map, vMapUv * 5.3).r, h2 = texture2D(map, vMapUv * 5.3 + vec2(0.004, 0.007)).r, timbul = 1.0 + (h1 - h2) * (vK > 0.5 && vK < 1.5 ? 2.2 : 0.7);
  if (vK > 1.5 && vK < 2.5) { // logam cair: terang sendiri, kerak terak mengapung
    float kerak = smoothstep(0.54, 0.66, texture2D(map, vP.xz * 0.9 + 0.3).r + 0.25 * (h1 - 0.5)) * (1.0 - smoothstep(0.2, 0.32, vP.z));
    diffuseColor.rgb = mix(mix(vec3(1.0, 0.30, 0.035), vec3(1.0, 0.62, 0.2), h1), vec3(0.42, 0.075, 0.015) * (0.6 + h1), kerak);
  } else {
    diffuseColor.rgb *= timbul * (0.8 + 0.4 * h1);
    if (vK > 0.5) {
      float depan = smoothstep(-0.1, 0.45, vP.z), alir = texture2D(map, vP.y > 0.316 ? vP.xz * 0.7 : vec2(abs(atan(vP.x, vP.z)) * 0.55, vP.y * 0.06)).r; // lelehan searah tinggi; tutup: datar
      if (vK < 1.5) { // refraktori: hangus di bibir, membara dekat muka logam
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.36, 0.33), smoothstep(0.35, 0.75, h1 * 0.5 + alir * 0.4 + 0.3 * depan));
        diffuseColor.rgb += vec3(1.0, 0.24, 0.03) * 0.85 * exp(-max(vD, 0.0) * 7.0) * (0.55 + 0.7 * h1);
      } else { // baja badan: biru-cokelat bekas panas di atas dan di sekitar spout, lelehan terak, cipratan refraktori
        float panas = smoothstep(-0.25, 0.3, vP.y + 0.35 * (alir - 0.5)) * (0.45 + 0.55 * depan);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.50, 0.40, 0.36), panas);
        float leleh = smoothstep(0.56, 0.64, alir + 0.22 * depan) * smoothstep(-0.32 + 0.4 * alir, 0.1, vP.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.36, 0.30, 0.28), leleh);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.31, 0.27) * (0.5 + h1), smoothstep(0.52, 0.85, h1) * smoothstep(0.12, 0.28, vP.y) * 0.5);
        diffuseColor.rgb += vec3(1.0, 0.2, 0.02) * 0.16 * smoothstep(0.1, 0.31, vP.y) * depan * (0.4 + h1);
      }
    }
  }
  ${API}`);
    };
    return m;
  }

  // ---------- geometri: node glb digabung, warna per vertex; aT = 1 untuk baja flask yang boleh diwarnai status (ladle: nomor bahan)
  const N = (n) => { const o = gltf.scene.getObjectByName(n) ?? mesin.scene.getObjectByName(n) ?? jauh.scene.getObjectByName(n) ?? bangun.scene.getObjectByName(n); if (!o?.isMesh) throw new Error(`bagian ${n} tidak ada di glb`); return o; };
  const KILAP = { chrome: 1, steel: 0.7, galv: 0.6, bronze: 0.6, cast: 0.3, dark: 0.3, black: 0.2, yellow: 0.25, orange: 0.25, blue: 0.25, red: 0.25, green: 0.2, cream: 0.18, ladle: 0.3, white: 0.2, screen: 0.8, hood: 0.3, hangus: 0.1, rust: 0.2, olive: 0.2, marun: 0.25, lid: 0.5 }; // sisanya (pasir, beton, kain) tidak mengilap
  const BAHAN = { liner: 1, melt: 2, ladle: 3 };
  function merge(names, at = null) { // at: letak tiap node [x, y, z, putar y, skala x, cermin z] (bagian diam semua mesin jadi satu geometri)
    const ms = names.map(N), nv = ms.reduce((n, m) => n + m.geometry.attributes.position.count, 0);
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), aT = new Float32Array(nv), aM = new Float32Array(nv), idx = [];
    let v = 0;
    for (const [i, m] of ms.entries()) {
      m.updateMatrix(); // Sculta memakai ulang geometri yang sama dengan geser/skala di node
      const g = m.geometry.clone().applyMatrix4(m.matrix), n = g.attributes.position.count, warna = m.name.split("_").at(-1), terang = warna === "lampu" ? 4 : 1; // lampu menyala: lebih terang dari cahaya yang jatuh padanya
      if (at) { const [x, y, z, a = 0, sx = 1, mz = 1] = at[i], id = g.index.array; g.applyMatrix4(new T3.Matrix4().makeRotationY(a).scale(new T3.Vector3(sx, 1, mz)).setPosition(x, y, z));
        if (mz < 0) for (let k = 0; k < id.length; k += 3) [id[k], id[k + 1]] = [id[k + 1], id[k]]; } // cermin membalik arah segitiga
      pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3);
      for (let k = v; k < v + n; k++) { m.material.color.toArray(col, k * 3); for (let q = 0; q < 3; q++) col[k * 3 + q] *= terang; aM[k] = KILAP[warna] ?? 0; aT[k] = /^(flask|far)_steel$|_lid$/.test(m.name) ? 1 : m.name.startsWith("pouring_ladle_") ? BAHAN[m.material.name] ?? 0 : 0; }
      for (const k of g.index.array) idx.push(k + v);
      v += n;
    }
    const geo = new T3.BufferGeometry();
    for (const [n, a, k] of [["position", pos, 3], ["normal", nor, 3], ["color", col, 3], ["aT", aT, 1], ["aM", aM, 1]]) geo.setAttribute(n, new T3.BufferAttribute(a, k));
    geo.setIndex(new T3.BufferAttribute(new (nv > 65535 ? Uint32Array : Uint16Array)(idx), 1));
    return geo;
  }
  // quad datar: [x, y, z tengah, lebar, tinggi, arah "atas" | "balik" (atas, terbaca dari -z) | "depan" | "belakang", uv]
  function quads(list) {
    const pos = [], nor = [], uv = [], idx = [];
    for (const [x, y, z, w, h, face, [u0, v0, u1, v1] = [0, 0, 1, 1]] of list) {
      const b = pos.length / 3, R = face === "belakang" || face === "balik" ? -1 : 1, datar = face === "atas" || face === "balik";
      for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const X = x + (R * a * w) / 2;
        pos.push(X, datar ? y : y + (c * h) / 2, datar ? z - (R * c * h) / 2 : z);
        nor.push(...{ atas: [0, 1, 0], balik: [0, 1, 0], depan: [0, 0, 1], belakang: [0, 0, -1] }[face]);
        uv.push(a < 0 ? u0 : u1, c < 0 ? v0 : v1);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const geo = new T3.BufferGeometry();
    for (const [n, a, k] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2]]) geo.setAttribute(n, new T3.BufferAttribute(new Float32Array(a), k));
    geo.setIndex(new T3.BufferAttribute(new Uint16Array(idx), 1));
    return geo;
  }
  const add = (mesh, order = 0) => { mesh.renderOrder = order; mesh.frustumCulled = false; scene.add(mesh); return mesh; }; // satu batch selebar pabrik, selalu terlihat
  // body: diam; moving: ikut benda; tinted: flask, aT = 1 baja yang diwarnai status
  const [relM, body, gedungM] = ["jalur", "mesin", "gedung"].map((t) => surface("badan", false, t)), [keretaM, moving, pasirM, daunM] = ["jalur", "mesin", "flask", "gedung"].map((t) => surface("gerak", true, t)), tinted = surface("flask", true, "flask", "vColor.rgb *= mix(vec3(1.0), aTint, aT);", "attribute float aT; attribute vec3 aTint;");

  // ---------- tumpukan instance: tiap frame hanya yang terlihat dikirim ke GPU, yang kecil di layar memakai geometri jauh (LOD)
  const batches = [], seen = new Float32Array(16), view = take(16, Float64Array);
  const instanced = (geo, mat, n) => { const m = new T3.InstancedMesh(geo, mat, 0); m.instanceMatrix = new T3.InstancedBufferAttribute(take(n * 16), 16); m.count = n; return add(m); };
  function batch(near, far, mat, n, attrs = {}, { r = 1.1, px = FAR_PX } = {}) { // attrs: nama → [larik per instance (dari take), jumlah angka]; r: jari-jari bola pembungkus; px: batas geometri jauh
    const names = Object.keys(attrs), kinds = (far ? [near, far] : [near]).map((g) => { for (const k of names) g.setAttribute(k, new T3.InstancedBufferAttribute(take(n * attrs[k][1]), attrs[k][1])); return instanced(g, mat, n); });
    const out = names.map((k) => kinds.map((m) => m.geometry.attributes[k])), desc = take(names.length * 4, Uint32Array);
    names.forEach((k, i) => desc.set([attrs[k][0].byteOffset, attrs[k][1], out[i][0].array.byteOffset, out[i].at(-1).array.byteOffset], i * 4));
    const b = { src: take(n * 16), desc, out, kinds, n, r, px, old: true };
    batches.push(b);
    return b;
  }
  function render() {
    camera.updateMatrixWorld();
    { const p = camera.position; atas.visible = p.y < 8.4 && p.x > GD.x0 && p.x < GD.x1 && p.z > GD.z0 && p.z < GD.z1; }
    const P = M4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, moved = P.some((v, i) => Math.fround(v) !== seen[i]);
    seen.set(P); view.set(P);
    const f = camera.projectionMatrix.elements, mx = Math.hypot(f[0], 1), my = Math.hypot(f[5], 1), far = (canvas.height * f[5]) / 2; // jarak (m) saat 1 m = 1 piksel
    for (const b of batches) if (moved || b.old) {
      b.old = false;
      const [m, m2] = b.kinds, c = rust.cull(b.src.byteOffset, b.n, m.instanceMatrix.array.byteOffset, m2?.instanceMatrix.array.byteOffset ?? 0, b.desc.byteOffset, b.out.length, view.byteOffset, b.r, mx, my, far / b.px);
      b.kinds.forEach((m, k) => { m.count = k ? c >>> 16 : c & 0xffff; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; for (const o of b.out) o[k].needsUpdate = true; });
    }
    if (teduhan?.old) teduhan.gambar();
    renderer.render(scene, camera);
  }

  // ---------- bagian diam: modul jalur diulang lewat instancing
  const M4 = new T3.Matrix4(), V = new T3.Vector3();
  const at4 = (p) => M4.makeRotationY(p.r ? Math.PI / 2 : 0).scale(V.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1)).setPosition(p.x, p.y ?? LINE_Y, p.z);
  const place = (names, list, mat = relM) => { // [{ x, y, z, sx, sy, sz, r }]
    const m = add(new T3.InstancedMesh(merge(names), mat, list.length));
    list.forEach((p, i) => m.setMatrixAt(i, at4(p)));
    return m;
  };
  const many = (near, far, list) => { const b = batch(near, far, relM, list.length); list.forEach((p, i) => at4(p).toArray(b.src, i * 16)); }; // modul kecil yang banyak
  const on = (t, a) => (t.axis === "x" ? { x: a, y: t.y, z: t.at } : { x: t.at, z: a, r: 1 });
  place(["trk_rail", "trk_frame"], T.line.map((t) => ({ ...on(t, (t.a0 + t.a1) / 2), sx: t.a1 - t.a0 })));
  // rol jauh: hanya muka atas (4 segitiga, bukan 40)
  const rollFar = quads([0.359, -0.359].map((z) => [0, -0.002, z, 0.08, 0.106, "atas"]));
  rollFar.setAttribute("aM", new T3.BufferAttribute(new Float32Array(rollFar.attributes.position.count).fill(0.7), 1));
  rollFar.setAttribute("color", new T3.BufferAttribute(new Float32Array(rollFar.attributes.position.count * 3).map((_, i) => STEEL[i % 3]), 3));
  many(merge(["trk_roll"]), rollFar, T.line.flatMap((t) => trackItems(t).rolls.map((a) => on(t, a))));
  many(merge(["trk_leg"]), null, T.line.flatMap((t) => trackItems(t).legs.map((a) => on(t, a))));
  place(["car_rail"], T.cars.map((c) => ({ x: c.x, y: LINE_Y - c.pit, z: (c.z0 + c.z1) / 2, sz: c.z1 - c.z0 }))); // rel di dasar kolong
  const PITS = T.cars.filter((c) => c.pit).sort((a, b) => a.x - b.x), pit = PITS[0]; // kolong kereta kiri dan tengah
  place(["pit"], PITS.map((c) => ({ x: c.x, y: -0.02, z: (c.z0 + c.z1) / 2, sx: 2 * c.half, sy: c.pit, sz: c.z1 - c.z0 })));
  const holes = [D.rows.A, D.rows.B, D.rows.C], edges = [pit.z0, ...holes.flatMap((z) => [z - PIT.hole, z + PIT.hole]), pit.z1]; // grating di antara bukaan deck
  place(["grate"], [0, 2, 4, 6].map((i) => ({ x: pit.x, y: 0, z: (edges[i] + edges[i + 1]) / 2, sx: 2 * PIT.half, sz: edges[i + 1] - edges[i] })));
  const RC = T.cars.filter((c) => c !== pit), cars = [["car_body", "car_wheel"], ["car_deck"], ["car_lift"]].map((n) => place(n, RC.map((c) => ({ x: c.x, z: c.rest })), keretaM)); // badan, deck, tiang lift di antaranya

  // ---------- mesin: semua bagian diam jadi satu mesh; tiap node bergerak satu mesh, digerakkan machinePose
  const parts2 = (m) => { const out = []; bangun.scene.traverse((o) => { if (o.isMesh && o.name.startsWith(m + "_")) out.push(o.name); }); if (!out.length) throw new Error(`modul ${m} tidak ada di glb`); return out; };
  const MC = machines(D), parts = {}, mov = new Map(); // parts: modul → node → [nama bagian glb]
  mesin.scene.traverse((o) => { if (o.isMesh) { const [m, n] = o.name.split("_"); ((parts[m] ??= {})[n] ??= []).push(o.name); } });
  const LEPAS = ["cover", "tutup"], MF = MC.filter((p) => !LEPAS.includes(p.m)), fixed = MF.flatMap((p) => // cover cooling digambar sendiri: berulang 31 kali, lid-nya bisa dibuka
     Object.entries(parts[p.m]).filter(([n]) => /^s\d?$/.test(n)).flatMap(([, l]) => l.map((name) => [name, [p.x, LINE_Y + p.y, p.z, 0, 1, p.mz]])));
  const fixedM = add(new T3.Mesh(merge(fixed.map((f) => f[0]), fixed.map((f) => f[1])), body));
  // stasiun pemilik tiap bagian (untuk klik): panel dan lampu ikut mesin sebelumnya di daftar
  const OWNER = { "rot-drill": "drill", "rot-csjig": "csjig", core: "csjig", pbay: "pouring", samping: "pouring", silang: "pouring", ujung: "pouring", cerobong: "pouring", vent: "pouring", blower: "pouring", ram: "tcar", kaki: "tcar", cage: "tcar", tunnel: null, cover: null, tutup: null };
  let lastKey = null;
  for (const p of MC) p.of = p.m === "panel" || p.m === "lamp" ? lastKey : (lastKey = p.id in OWNER ? OWNER[p.id] : p.m in OWNER ? OWNER[p.m] : p.m);
  const fixedOf = []; // [indeks akhir, stasiun]
  for (const p of MF) for (const [n, l] of Object.entries(parts[p.m])) if (/^s\d?$/.test(n)) for (const name of l) fixedOf.push([(fixedOf.at(-1)?.[0] ?? 0) + N(name).geometry.index.count, p.of]);
  const geoOf = {}, ladleM = ladleMat(), byId = new Map(MC.map((p) => [p.id, p]));
  for (const p of MC) for (const [n, l] of Object.entries(parts[p.m])) if (!/^s\d?$/.test(n)) {
    const k = p.m + "." + n, o = new T3.Mesh((geoOf[k] ??= merge(k === "tcar.deck" ? ["car_deck", ...l] : l, p.mz < 0 ? l.map(() => [0, 0, 0, 0, 1, -1]) : null)), p.m === "pouring" ? ladleM : moving);
    scene.add(o); mov.set(p.id + "." + n, [o, p]);
  }
  // aliran logam dari spout ke pouring cup
  const stream = new T3.Mesh(quads([[0, -0.5, 0, 0.045, 1, "depan"], [0, -0.5, 0, 0.045, 1, "belakang"]]), new T3.MeshBasicMaterial({ color: 0xff8a2a }));
  const across = stream.clone(); across.rotation.y = Math.PI / 2; stream.add(across); // dua bidang bersilang: terlihat juga dari samping
  scene.add(stream);
  function setMachines(pose) {
    for (const [k, [o, p]] of mov) {
      const h = pose[k];
      if (!h) throw new Error(`node ${k} tidak punya pose`);
      o.visible = !h.off;
      o.position.set(p.x + (h.x ?? 0), LINE_Y + p.y + (h.y ?? 0), p.z + (h.z ?? 0)); o.rotation.set(h.rx ?? 0, h.ry ?? 0, h.rz ?? 0); o.scale.y = h.sy ?? 1;
    }
    { const h = pose["pour.ladle"], p = byId.get("pour"); shade(H + T.line.length + T.cars.length + MC.indexOf(p), p.x + h.x, p.z + h.z, 1, 1); }
    const s = pose.stream;
    stream.visible = !!s;
    if (s) { stream.position.set(s.x, AB_Y + s.y, s.z); stream.scale.y = s.y - (2 * HALF_H - PC.cupD); }
  }

  // ---------- gedung (pabrik-suasana.mjs). Potongan terbuka: dinding dan atap hanya terlihat dari dalam (muka belakangnya tidak digambar),
  // rangka atap, tiang depan, dan ducting di atas line hanya tampil saat kamera ada di dalam gedung
  const satu = (list) => add(new T3.Mesh(merge(list.map((l) => l[0]), list.map((l) => l[1])), gedungM)), modul = (m, at) => parts2(m).map((n) => [n, at]);
  satu([...GD.items.flatMap((p) => modul(p.m, [p.x, p.y ?? 0, p.z, p.a ?? 0, p.sx ?? 1, -1])), ...GD.bays.flatMap((x) => [...modul("tiang_bawah", [x, 0, GD.z1 - 0.36]), ...modul("tiang_atas", [x, 0, GD.z1 - 0.36]), ...modul("tiang_bawah", [x, 0, GD.z0 + 0.36])])]);
  const mid = (GD.z0 + GD.z1) / 2, sz = (GD.z1 - GD.z0) / 18.68, atas = satu( // 18,68 m: panjang truss di pabrik-gedung.sculta
    [...GD.bays.flatMap((x) => [...modul("tiang_atas", [x, 0, GD.z0 + 0.36]), ...modul("atap", [x, 0, mid, 0, 1, sz])]), ...modul("gording", [(GD.x0 + GD.x1) / 2, 0, mid, 0, GD.x1 - GD.x0, sz]),
    ...GD.bays.slice(1).flatMap((x, i) => [-4.6, 4.6].flatMap((z) => modul("bay", [(x + GD.bays[i]) / 2, 0, mid + z]))), ...GD.ducts.flatMap((d) => modul("duct", [d.x, 0, d.z, 0, 1, -1]))]);
  // quad tegak: [x, y bawah, z, lebar, tinggi, putar y, ulang u, ulang v, condong (m, tepi atas ke arah muka)]
  function walls(list) {
    const g = quads(list.map(([, y, , w, h, , u, v]) => [0, y + h / 2, 0, w, h, "depan", [0, 0, u, v]])), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const [x, , z, , , a, , , c = 0] = list[i >> 2], q = p.getX(i), k = i % 4 > 1 ? c : 0; p.setXYZ(i, x + q * Math.cos(a) + k * Math.sin(a), p.getY(i), z - q * Math.sin(a) + k * Math.cos(a)); g.attributes.normal.setXYZ(i, Math.sin(a), 0, Math.cos(a)); }
    return g;
  }
  const lebar = GD.x1 - GD.x0, dalam = GD.z1 - GD.z0, bx = (GD.x0 + GD.x1) / 2, Q = Math.PI / 2, tinggi = 7.24, bentang = GD.bays.length - 1;
  const kain = (key, map, tahap, halus = "", opts = {}) => litMat(key, { map, ...opts }, (sh) => { // bidang bertekstur yang ikut tersinari logam cair
    Object.assign(sh.uniforms, { uApi, uApiAt, uKotor: { value: kotor } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW, vN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;" + (soft ? "" : "\nvN = normal; vSinar = sinar(normal);"));
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW, vN; uniform vec3 uApi, uApiAt; uniform sampler2D uKotor;").replace("#include <map_fragment>", `#include <map_fragment>\n${halus}${teduh("vN")}${API}`);
  }, tahap);
  add(new T3.Mesh(walls([[bx, 0, GD.z0, lebar, tinggi, 0, bentang, 1], [bx, 0, GD.z1, lebar, tinggi, Math.PI, bentang, 1], [GD.x0, 0, mid, dalam, tinggi, Q, 3, 1], [GD.x1, 0, mid, dalam, tinggi, -Q, 3, 1]]), kain("kain", ulang(canvasTex(512, 512, (g) => lukisDinding(g, 512, abu))), "gedung")));
  { const g = quads([[bx, 8.52, mid, lebar, dalam, "atas", [0, 0, bentang, 3]]]), i = g.index.array; [i[1], i[2], i[4], i[5]] = [i[2], i[1], i[5], i[4]]; add(new T3.Mesh(g, new T3.MeshBasicMaterial({ map: ulang(canvasTex(128, 128, (c) => lukisAtap(c, 128))) }))); } // menghadap ke bawah
  const jala = (list, ...warna) => { const m = add(new T3.Mesh(walls(list), new T3.MeshBasicMaterial({ map: ulang(canvasTex(64, 64, (g) => lukisJaring(g, 64, ...warna))), transparent: true, depthWrite: false, side: T3.DoubleSide })), 5); m.material.color.setScalar(0.85); return m; };
  const jaring = jala([...GD.items.filter((p) => p.m === "pagar").map((p) => [p.x, 0.12, p.z, 1.9 * (p.sx ?? 1), 1.95, p.a ?? 0, 19, 11]), ...MC.filter((p) => p.m === "pbay").map((p) => [p.x, AB_Y + 0.98, p.z + 0.62, 5, 0.8, 0, 40, 7, -0.46])]); // pagar, dan screen miring di dalam smoke collector
  const jaringK = jala([...MC.filter((p) => p.m === "ram").flatMap((p) => { const Y = LINE_Y + p.y, C = p.id === "ramC", d = C ? 0.7 : 0.2, h = C ? 1.18 : 0.92, x = p.x - (C ? 0.965 : 0.87); // terowongan di sekeliling ram, lalu muka cage (Cooling: layar di tepi kolong)
      return [...[-0.41, 0.41].map((z) => [p.x - 1.855, Y - 0.18, p.z + z, 0.59, 0.4, 0, 6, 6.5]), ...[-0.21, 0.21].map((z) => [p.x - 1.222, Y - d, p.z + z, 0.645, d + 0.45, 0, 6.5, 16 * (d + 0.45)]), [p.x - 1.222, Y + 0.45, p.z - 0.21, 0.645, 0, 0, 6.5, 6.5, 0.42],
        ...[-0.455, 0.455].map((z) => [x, Y - d, p.z + z, 0.49, h, Q, 5, 16 * h]), ...(C ? [] : [[x, Y + 0.45, p.z, 0.42, 0.27, Q, 4, 4.3]])]; }), ...MC.filter((p) => p.m === "cage").flatMap((p) => [...[-0.73, 0.73].map((z) => [p.x - 0.05, 0, p.z + z, 1.58, AB_Y + 0.54, 0, 16, 12]), [p.x - 0.05, AB_Y + 0.609, p.z - 0.73, 1.66, 0, 0, 17, 23, 1.46]])], "#e0a812", "#ffe08a"); // jendela cover pusher; cage di atas transfer car, tempat thermo holder: dua sisi dan atap (tinggi 0, condong = rebah)
  { const TU = [["cover", (p, i) => [-0.43, 0.43].map((x, k) => [p.x + x, LINE_Y + 0.72, p.z - 0.8215, 0.36, 0.36, "belakang", TULIS.kapur(2 * i + k)])], ["pbay", (p, i) => [-1.25, 1.25].map((x, k) => [p.x + x, AB_Y + 1.85, p.z - 0.0715, 0.64, 0.4, "belakang", TULIS.skirt(2 * (i % 5) + k)])], ["cage", (p) => [[p.x - 1.475, AB_Y + 1.83, p.z + 0.384, 0.93, 0.6, "belakang", TULIS.papan]]]];
    add(new T3.Mesh(quads(TU.flatMap(([m, f]) => MC.filter((p) => p.m === m).flatMap(f))), kain("tulisan", canvasTex(1024, 1024, (g) => lukisTulisan(g, 1024)), "mesin", "", { transparent: true, depthWrite: false })), 1); }
  const daunGeo = merge(["kipas_daun_galv"]), daun = GD.kipas.map((k) => { const m = add(new T3.Mesh(daunGeo, daunM)); m.position.set(k.x, k.y, k.z); return m; }); // kipas dinding

  // lantai dengan lubang kolong, sorotan line aktif, nama area di lantai (nama stasiun: label melayang)
  const o = D.outline, { x0: fx0, x1: fx1, z0, z1 } = GD, W = fx1;
  const rect = (a, b, c, d, y = 0) => [(a + b) / 2, y, (c + d) / 2, b - a, d - c, "atas"];
  const flat = (color, extra) => new T3.MeshBasicMaterial({ color, depthWrite: false, transparent: true, ...extra });
  const lantai = quads([...PITS, null].flatMap((c, i) => [rect(i ? PITS[i - 1].x + PITS[i - 1].half : fx0, c ? c.x - c.half : fx1, z0, z1), ...(c ? [rect(c.x - c.half, c.x + c.half, z0, c.z0), rect(c.x - c.half, c.x + c.half, c.z1, z1)] : [])])), lp = lantai.attributes.position;
  for (let i = 0; i < lp.count; i++) lantai.attributes.uv.setXY(i, (lp.getX(i) - fx0) / lebar, 1 - (lp.getZ(i) - z0) / dalam);
  add(new T3.Mesh(lantai, kain("lantai", canvasTex(Math.round(lebar * LANTAI), Math.round(dalam * LANTAI), (g) => lukisLantai(g, D, GD, T, abu)), "tetap", soft ? "" : "float b1 = 0.5 * (texture2D(uKotor, vW.xz * 1.9).r + texture2D(uKotor, vec2(vW.x * 0.6 - vW.z * 0.8, vW.x * 0.8 + vW.z * 0.6) * 0.83).r); diffuseColor.rgb *= mix(1.0, 0.5 + b1, clamp(1.3 - distance(vW, cameraPosition) / 16.0, 0.0, 1.0));\n")));
  const liveM = add(new T3.Mesh(quads([rect(D.cars.left.x + CAR_HALF, D.cars.mid.x - CAR_HALF, -0.95, 0.95, 0.008)]), flat(0x2f7a52, { opacity: 0.22 })), 1);
  const names = [["Cooling Area", D.cars.mid.x + 9, D.rows.C - 1.3], ["Full out", D.fullOut.x1 + 5, D.slots.F01.z], ["Out line", o.x1 - 3, o.z1 - 0.6]];
  const rowH = 64, tex = canvasTex(512, rowH * names.length, (g) => { g.font = "600 46px 'Segoe UI', system-ui, sans-serif"; g.fillStyle = "#f1ecdd"; g.textBaseline = "middle"; names.forEach(([t], i) => g.fillText(t, 2, (i + 0.5) * rowH)); });
  const namaM = add(new T3.Mesh(quads(names.map(([, x, z], i) => [x - 3.2, 0.012, z, 6.4, 0.8, "balik", [0, 1 - (i + 1) / names.length, 1, 1 - i / names.length]])), flat(0xffffff, { map: tex })), 2);

  // ---------- 176 setengah flask: indeks 0..87 cope, 88..175 drag (nomor − 1)
  const H = TOTAL * 2, tint = take(H * 3).fill(1);
  const putar = (names) => merge(names, names.map(() => [0, 0, 0, Math.PI])); // flask menghadap penonton: bush di kiri seperti di foto
  const half = (names, a0) => batch(putar(names), putar(["far_steel", "far_plate"]), tinted, TOTAL, { aTint: [tint.subarray(a0 * 3, (a0 + TOTAL) * 3), 3] });
  const copeM = half(["flask_steel", "flask_plate", "flask_boss", "flask_hole", "flask_bush"], 0), dragM = half(["flask_steel", "flask_plate", "flask_boss", "flask_hole", "flask_gear"], TOTAL);
  const sandM = batch(merge(["sand"]), null, pasirM, H);
  // muka pasir: punggung cope (atas), rongga (muka pisah: atas drag, bawah cope). aHot = panas logam di pouring cup
  const hot = take(H), cetakan = canvasTex(1024, 512, (g) => lukisCetakan(g, 512, abu));
  const cetakMat = litMat("cetak", { map: cetakan }, (sh) => {
    Object.assign(sh.uniforms, { uApi, uApiAt });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aHot; varying float vHot; varying vec3 vW, vL;").replace("#include <uv_vertex>", `#include <uv_vertex>\n${LIT}\nvL = lit; vHot = aHot;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vHot; varying vec3 vW, vL; uniform vec3 uApi, uApiAt;").replace("#include <map_fragment>", `#include <map_fragment>
  diffuseColor.rgb *= vL * 1.15; ${teduh("vec3(0.0, 1.0, 0.0)")}
  vec2 c = abs((vMapUv * vec2(2.0, 1.0) - vec2(${((CUP.x + 0.49) / 0.98).toFixed(4)}, ${((0.39 - CUP.z) / 0.78).toFixed(4)})) * vec2(0.98, 0.78));
  float d = max(c.x, c.y), isi = 1.0 - smoothstep(${(CUP.r - 0.012).toFixed(3)}, ${CUP.r.toFixed(3)}, d);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.75, 0.05, 0.01), vec3(1.0, 0.62, 0.2), vHot), isi * smoothstep(0.0, 0.25, vHot)) + vec3(0.5, 0.1, 0.01) * vHot * (1.0 - isi) * exp(-d * 14.0);
  ${API}`);
  }, "flask");
  const muka = (list, a0) => { const b = batch(quads(list), null, cetakMat, TOTAL, { aHot: [hot.subarray(a0, a0 + TOTAL), 1] }); b.src = sandM.src.subarray(a0 * 16, (a0 + TOTAL) * 16); return b; };
  const dasar = quads([[0, 0, 0, 0.98, 0.78, "atas", [0.5, 0, 1, 1]]]); // dipakai menyusun muka bawah cope
  const copeTop = muka([[0, 0.2995, 0, 0.98, 0.78, "atas", [0, 0, 0.5, 1]]], 0), dragTop = muka([[0, 0.2995, 0, 0.98, 0.78, "atas", [0.5, 0, 1, 1]]], TOTAL);
  { const i = dasar.index.array; [i[1], i[2], i[4], i[5]] = [i[2], i[1], i[5], i[4]]; for (let k = 0; k < 4; k++) { dasar.attributes.position.setY(k, 0.0005); dasar.attributes.normal.setXYZ(k, 0, -1, 0); } }
  const copeBot = (() => { const b = batch(dasar, null, cetakMat, TOTAL, { aHot: [take(TOTAL), 1] }); b.src = copeTop.src; return b; })();
  // plat nomor: di atas pasir dan di dinding depan/belakang; satu atlas 10 × 18 (baris 9 ke bawah: nomor dengan tulisan KOSONG), warna plat = tingkat shoot (sama dengan 2D)
  const plate = take(H * 3).fill(1), noOf = take(H); // noOf diisi paint()
  const cw = 128, ch = 90, atlas = canvasTex(cw * 10, ch * 18, (g) => {
    g.fillStyle = "#fbf8f1"; g.fillRect(0, 0, cw * 10, ch * 9); g.fillStyle = "#143526"; g.font = "700 84px 'Segoe UI', system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const cell = (i, dy) => g.fillText(String(i + 1).padStart(2, "0"), ((i % 10) + 0.5) * cw, (Math.floor(i / 10) + dy) * ch);
    for (let i = 0; i < TOTAL; i++) cell(i, 0.54);
    g.fillStyle = "#143526"; g.fillRect(0, ch * 9, cw * 10, ch * 9); g.fillStyle = "#fbf8f1"; g.font = "700 58px 'Segoe UI', system-ui, sans-serif";
    for (let i = 0; i < TOTAL; i++) cell(i, 9.36);
    g.font = "700 27px 'Segoe UI', system-ui, sans-serif";
    for (let i = 0; i < TOTAL; i++) g.fillText("KOSONG", ((i % 10) + 0.5) * cw, (Math.floor(i / 10) + 9.8) * ch);
  });
  const noMat = litMat("nomor", { map: atlas }, (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aNo; attribute vec3 aPlate; varying vec3 vPlate, vW;")
      .replace("#include <uv_vertex>", `#include <uv_vertex>\nvMapUv = vec2(mod(aNo, 10.0) + uv.x, 17.0 - floor(aNo / 10.0 + 0.001) + uv.y) / vec2(10.0, 18.0);\n${LIT}\nvPlate = aPlate * lit;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlate, vW;").replace("#include <map_fragment>", `#include <map_fragment>\ndiffuseColor.rgb *= vPlate; ${teduh("vec3(0.0, 1.0, 0.0)")}`);
  }, "flask");
  const plates = (list, far = null, px) => batch(quads(list), far && quads(far), noMat, H, { aNo: [noOf, 1], aPlate: [plate, 3] }, { px });
  // dari dekat plat mengecil di pojok supaya cetakan pasirnya terlihat; dari jauh besar supaya nomor terbaca
  const topM = plates([[-0.3, HALF_H + 0.006, 0.25, 0.34, 0.24, "balik"]], [[0, HALF_H + 0.006, 0, 0.8, 0.56, "balik"]], 95), sideM = plates([[-0.33, 0.139, 0.4695, 0.4, 0.2, "depan"], [0.33, 0.139, -0.4695, 0.4, 0.2, "belakang"]]);
  // cover cooling area: badan (panel samping) tetap, lid bisa dibuka. Lid merah = flask NG di bawahnya, platnya = nomor flask di bawahnya
  const CV = MC.filter((p) => p.m === "cover"), cvTint = take(CV.length * 3).fill(1), cvPlate = take(CV.length * 3).fill(1), cvNo = take(CV.length), cermin1 = (m, n) => { const l = parts[m][n].concat(n === "s2" ? parts[m].s : []); return merge(l, l.map(() => [0, 0, 0, 0, 1, -1])); };
  const lidM = surface("lid", false, "mesin", "vColor.rgb *= mix(vec3(1.0), aTint, aT);", "attribute float aT; attribute vec3 aTint;"), R17 = { r: 1.7 };
  const coverB = batch(cermin1("cover", "s2"), cermin1("cover", "s"), body, CV.length, {}, R17), lidB = batch(cermin1("tutup", "s2"), cermin1("tutup", "s"), lidM, CV.length, { aTint: [cvTint, 3] }, R17);
  // nomor di separuh belakang lid: dari sudut Semua separuh depannya tertutup platform Line B
  const lidNo = batch(quads([[0, 1.106, 0.36, 0.62, 0.5, "balik"]]), null, noMat, CV.length, { aNo: [cvNo, 1], aPlate: [cvPlate, 3] }, R17);
  CV.forEach((p, i) => { for (const b of [coverB, lidB, lidNo]) M4.makeTranslation(p.x, LINE_Y, p.z).toArray(b.src, i * 16); });
  let lidBuka = false;
  function bukaLid(on) {
    lidBuka = on;
    for (const b of [lidB, lidNo]) { b.n = on ? 0 : CV.length; b.old = true; }
    if (teduhan) teduhan.old = true;
    $$("[data-lid]").setAttribute("aria-pressed", String(on)); kick();
  }
  // bayangan blob di lantai: setengah flask, jalur, kereta. Dengan peta bayangan hanya pelengkap: gelap di sekeliling kaki benda
  const blob = canvasTex(64, 64, (g) => { const im = g.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const f = (v) => Math.min(1, (32 - Math.abs(v - 31.5)) / 14), a = ease(Math.max(0, f(i % 64))) * ease(Math.max(0, f(i >> 6))); im.data[i * 4 + 3] = 255 * a; } g.putImageData(im, 0, 0); }, 1);
  const BLOB = soft ? 0.4 : 0.14, shM = instanced(quads([[0, 0.016, 0, 1, 1, "atas"]]), flat(0x14120e, { map: blob, opacity: BLOB }), H + T.line.length + T.cars.length + MC.length);
  shM.renderOrder = 3;
  const shade = (i, x, z, w, d) => shM.setMatrixAt(i, M4.makeScale(w, 1, d).setPosition(x, 0, z));
  T.line.forEach((t, i) => { const c = (t.a0 + t.a1) / 2, l = t.a1 - t.a0 + 0.6; t.axis === "x" ? shade(H + i, c, t.at, l, 1.7) : shade(H + i, t.at, c, 1.7, l); });
  const FOOT = { mould: [3.4, 2.8], panel: [0.9, 0.6], pbay: [0, 0], lamp: [0, 0], pouring: [0, 0], silang: [0, 0], ram: [0, 0], tunnel: [0, 0], tcar: [0, 0], cover: [1.75, 2], tutup: [0, 0], cage: [0, 0], samping: [0, 0], kaki: [0, 0], ujung: [0, 0], cerobong: [0, 0], vent: [5.2, 1.2], blower: [0, 0], rot: [2, 2.4], barashi: [2.4, 2] }; // lebar × dalam bayangan (ladle: ikut geraknya, di setMachines)
  MC.forEach((p, i) => { const [w, d] = FOOT[p.m] ?? [2.6, 2.5]; shade(H + T.line.length + T.cars.length + i, p.x, p.z, w, d); });

  // peta bayangan: salinan ringan semua benda (flask memakai geometri jauh, semua 176 setengah walau di luar layar), digambar ulang hanya bila ada yang bergerak
  const teduhan = !soft && (() => {
    const px = Math.min(4096, renderer.capabilities.maxTextureSize), rt = new T3.WebGLRenderTarget(px, Math.round((px * SB.d) / SB.w), { generateMipmaps: true, minFilter: 1008 }); // LinearMipmapLinear
    rt.depthTexture = new T3.DepthTexture(rt.width, rt.height); rt.depthTexture.magFilter = rt.depthTexture.minFilter = 1006; rt.depthTexture.compareFunction = 515; // Linear, LessEqual
    const sc = new T3.Scene(), cm = new T3.PerspectiveCamera(), mat = new T3.MeshBasicMaterial({ side: T3.DoubleSide }), ikut = [];
    const kx = 2 / SB.w, kz = 2 / SB.d, ky = 2 / SB.h;
    cm.projectionMatrix.set(kx, -kx * SB.ax, 0, -kx * SB.x - 1, 0, -kz * SB.az, kz, -kz * SB.z - 1, 0, -ky, 0, 1 + ky * SB.y0, 0, 0, 0, 1);
    mat.onBeforeCompile = (sh) => { sh.fragmentShader = "void main() { gl_FragColor = vec4(vec3(1.0 - gl_FragCoord.z), 1.0); }"; };
    const taruh = (m) => { m.frustumCulled = false; sc.add(m); return m; }, salin = (geo, im, n) => { const m = taruh(new T3.InstancedMesh(geo, mat, 0)); m.instanceMatrix = im; m.count = n; if (geo === lidB.kinds[1].geometry) lidS = m; return m.instanceMatrix; };
    let lidS;
    scene.updateMatrixWorld();
    for (const o of scene.children) if ([relM, body, gedungM, keretaM].includes(o.material) && o !== atas) { if (!o.isInstancedMesh) { ikut.push([taruh(new T3.Mesh(o.geometry, mat)), o]); } else if (!batches.some((b) => b.kinds.includes(o))) salin(o.geometry, o.instanceMatrix, o.count); }
    for (const [o] of mov.values()) ikut.push([taruh(new T3.Mesh(o.geometry, mat)), o]);
    for (const [m, o] of ikut) { m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrixWorld = o.matrixWorld; }
    const jauhG = putar(["far_steel", "far_plate"]), gerak = [[jauhG, copeM], [jauhG, dragM], [merge(["sand"]), sandM], [coverB.kinds[1].geometry, coverB], [lidB.kinds[1].geometry, lidB]].map(([g, b]) => salin(g, new T3.InstancedBufferAttribute(b.src, 16), b.n));
    uBd.value = rt.depthTexture; uBh.value = rt.texture;
    return { old: true, gambar() {
      this.old = false; scene.updateMatrixWorld();
      for (const [m, o] of ikut) m.visible = o.visible;
      for (const a of gerak) a.needsUpdate = true;
      lidS.visible = !lidBuka;
      renderer.info.autoReset = false; renderer.setRenderTarget(rt); renderer.render(sc, cm); renderer.setRenderTarget(null); renderer.info.autoReset = true; renderer.info.render.frame--; // hitungan frame dan draw call tetap milik gambar utama
    } };
  })();

  const pose8 = take(H * 8, Float64Array); // per setengah flask, isinya dijelaskan di lay() (src/pabrik.rs)
  const FULL = { cope: true, drag: true, dy: 0 }, NONE = { cope: false, drag: false, dy: 0 };
  let empty = new Set();
  function setFlask(no, pose, sand) {
    const i = no - 1, sd = empty.has(no) ? NONE : sand;
    const closed = pose.cope.y - pose.drag.y < HALF_H + 0.01 && Math.abs(pose.cope.x - pose.drag.x) < 0.01; // nomor atas drag tertutup cope; di flask tanpa pasir jangan tembus
    for (const [p, j, on] of [[pose.cope, i, sd.cope], [pose.drag, i + TOTAL, sd.drag]])
      pose8.set([p.x, p.y, p.z, p.f, on ? 1 : 0, sd.dy, closed && j >= TOTAL ? 0 : 1, PITS.some((c) => Math.abs(p.x - c.x) < c.half) ? 0 : 1.9], j * 8);
    pos.set(no, pose);
  }
  const pos = new Map(), HALVES = [copeM, dragM, sandM, copeTop, copeBot, dragTop, topM, sideM];
  const setCars = (z) => {
    RC.forEach((c, i) => { const y = LINE_Y - c.pit, naik = c.id === "mid" ? z.midLift + c.pit : 0; // deck di atas badannya
      cars[0].setMatrixAt(i, M4.makeTranslation(c.x, y, z[c.id])); cars[1].setMatrixAt(i, M4.makeTranslation(c.x, y + naik, z[c.id]));
      cars[2].setMatrixAt(i, M4.makeScale(1, naik, 1).setPosition(c.x, y - 0.2, z[c.id])); });
    T.cars.forEach((c, i) => shade(H + T.line.length + i, c.x, z[c.id], c.pit ? 0 : 2.1, 1.8)); // di atas kolong tidak ada lantai untuk bayangan
  };
  const upload = () => {
    [copeM, dragM].forEach((b, k) => rust.lay(pose8.byteOffset + k * TOTAL * 64, TOTAL, b.src.byteOffset, ...[sandM.src, topM.src, sideM.src, shM.instanceMatrix.array].map((a) => a.byteOffset + k * TOTAL * 64)));
    for (const b of HALVES) b.old = true; shM.instanceMatrix.needsUpdate = true; for (const m of cars) m.instanceMatrix.needsUpdate = true; if (teduhan) teduhan.old = true;
  };

  // ---------- warna status = 2D: NG tomat per setengah, Full out hijau, Out line oker; plat kuning ≥ 900, merah ≥ 1000 shoot
  const lin = (hex) => new T3.Color(hex).toArray(), rel = (hex) => lin(hex).map((v, k) => v / STEEL[k]);
  const TINT = { ng: rel(0xf2462e), F: rel(0xcbe0cb), O: rel(0xf4dba6), in: [1, 1, 1] }, PLATE = { warn: lin(0xfcd34d), max: lin(0xf87171), null: [1, 1, 1] };
  // lid menampilkan flask yang sedang ada di bawahnya: sebelum didorong pusher isi slot masih yang lama
  let lidDi = null;
  function isiLid(u) {
    const lama = u < (U.cool[0] + U.cool[1]) / 2;
    if (lidDi === lama) return;
    lidDi = lama;
    CV.forEach((_, i) => {
      const id = "C" + String(i + 1).padStart(2, "0"), no = (lama && flow.moves.find((m) => m.from === id)?.no) || flow.next.slots[id], j = no - 1;
      if (no == null) return;
      const ng = condOf(shown, no); cvTint.set(ng.cope === "NG" || ng.drag === "NG" ? TINT.ng : TINT.in, i * 3); cvPlate.set(plate.subarray(j * 3, j * 3 + 3), i * 3); cvNo[i] = noOf[j];
    });
    lidB.old = lidNo.old = true;
  }
  let panas = []; // flask yang masih menyala: [nomor, panas]
  function paint({ state, shots }) {
    const slot = new Map(Object.entries(state.slots).map(([id, no]) => [no, id]));
    empty = new Set(state.kosong ?? []);
    for (let no = 1; no <= TOTAL; no++) {
      const id = slot.get(no), c = condOf(state, no), base = !id ? "O" : id[0] === "F" ? "F" : "in", pl = PLATE[shotLevel(shots[no] ?? 0)];
      tint.set(TINT[c.cope === "NG" ? "ng" : base], (no - 1) * 3); tint.set(TINT[c.drag === "NG" ? "ng" : base], (no - 1 + TOTAL) * 3);
      plate.set(pl, (no - 1) * 3); plate.set(pl, (no - 1 + TOTAL) * 3);
      hot[no - 1] = empty.has(no) ? 0 : heatOf(state, id);
      noOf[no - 1] = noOf[no - 1 + TOTAL] = no - 1 + (empty.has(no) ? 90 : 0);
    }
    lidDi = null;
    panas = Array.from({ length: TOTAL }, (_, i) => i + 1).filter((no) => hot[no - 1] > 0.05);
    for (const b of HALVES) b.old = true;
  }
  // asap, uap, debu, pasir jatuh, percikan: satu larik titik, dihitung ulang tiap frame dari waktu
  const puff = { pos: new Float32Array(MAX_ASAP * 3), col: new Float32Array(MAX_ASAP * 4), size: new Float32Array(MAX_ASAP) }, puffGeo = new T3.BufferGeometry();
  for (const [n, a, k] of [["position", puff.pos, 3], ["color", puff.col, 4], ["aS", puff.size, 1]]) puffGeo.setAttribute(n, new T3.BufferAttribute(a, k));
  const puffTex = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 1], [0.25, 0.8], [0.55, 0.38], [0.8, 0.1], [1, 0]].forEach(([o, a]) => q.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, 1);
  const puffMat = new T3.PointsMaterial({ map: puffTex, vertexColors: true, transparent: true, depthWrite: false, premultipliedAlpha: true }); // warna sudah dikali alpha: alpha 0 = cahaya ditambahkan, bukan menutupi
  puffMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aS;").replace("gl_PointSize = size;", "gl_PointSize = aS * projectionMatrix[1][1];");
    sh.fragmentShader = sh.fragmentShader.replace("#include <colorspace_fragment>", "").replace("#include <premultiplied_alpha_fragment>", "gl_FragColor = vColor * texture2D(map, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)).a;");
  };
  const puffs = add(new T3.Points(puffGeo, puffMat), 6);
  function drawAir(u, pose, t) {
    const list = sources(D, flow, u, pose);
    for (const no of panas) { const p = pos.get(no).cope, k = hot[no - 1]; list.push({ kind: "pijar", x: p.x + CUP.x, y: p.y + HALF_H + 0.04, z: p.z + CUP.z, k: k * 0.7, s: 0.55 }, { kind: "uap", x: p.x + CUP.x, y: p.y + HALF_H, z: p.z + CUP.z, k: 0.35 + 0.65 * k }); }
    puffGeo.setDrawRange(0, butir(t, list, puff, soft ? 0.5 : 1));
    for (const n of ["position", "color", "aS"]) puffGeo.attributes[n].needsUpdate = true;
    const s = pose.stream, api = s ? 0.95 + 0.2 * Math.sin(t * 13) * Math.sin(t * 7.1) : 0;
    uApi.value.setRGB(api, api * 0.36, api * 0.06); if (s) uApiAt.value.copy(stream.position);
    for (const m of daun) m.rotation.z = t * 5;
  }

  // ---------- keadaan dashboard → scene. Selalu ada satu takt F yang tampil, dari keadaan sebelumnya ke keadaan dashboard;
  // u mengikuti hitung mundur dashboard, jadi pabrik berjalan sepanjang takt dan membeku saat jeda. Lompat, tukar, atau buka menu di tengah takt: takt itu dihitung mundur dari keadaan sekarang.
  let shown = null, flow = null, rest = null, hop = null, held = null; // hop: flask yang sedang ditukar; held: u ditahan (gambar kritik)
  function sync() {
    const g = get(), prev = !!g.sim === wasSim ? shown : null; // mulai atau berhenti simulasi (mis. Shikake tersambung): mulai dari keadaan dashboard, jangan tertinggal di tengah gerakan
    if (!running) { shown = null; return; }
    wasSim = !!g.sim;
    shown = g.state; paint(g);
    if (!prev || !sameSlots(prev, g.state)) {
      const next = prev && flowOf(D, prev, g.state, flow.pour.line), same = !next && prev && prev.active === g.state.active && prev.count === g.state.count; // same: bukan langkah line, tetapi flask ditukar atau dipindah lewat Pengaturan
      hop = null;
      if (same && !still.matches) {
        const a = spotOf(prev), b = spotOf(g.state), moved = [...b].filter(([no, id]) => a.get(no) !== id);
        if (moved.length <= 4) hop = { t0: performance.now(), list: moved.map(([no, id]) => ({ no, from: pos.get(no), at: id[0] === "O" ? [0, 0.55] : [0.45, 1] })) }; // yang keluar dulu, lalu penggantinya
        if (moved.some(([no, id]) => id[0] === "C" || a.get(no)?.[0] === "C")) bukaLid(true); // flask cooling hanya bisa diangkat kalau lid terbuka
      }
      flow = { ...(next ?? flowOf(D, unstep(g.state), g.state)), u: same ? flow.u : g.run && !still.matches ? 0 : 1 };
      liveM.position.z = D.rows[g.state.active];
    }
    const slot = new Map(Object.entries(g.state.slots).map(([id, no]) => [no, id]));
    rest = new Map([...restPoses(D, g.state)].map(([no, p]) => [no, [p, hasSand(D, slot.get(no)) ? FULL : NONE]]));
    for (const [no, [p, sand]] of rest) setFlask(no, p, sand); // yang tidak ikut takt ini: line yang menunggu, Full out, Out line
    drawFlow(held ?? flow.u); kick();
  }
  function drawFlow(u) {
    isiLid(u);
    for (const m of flow.moves) setFlask(m.no, moveAt(m, u), sandAt(D, m, u));
    if (hop) {
      const k = (performance.now() - hop.t0) / HOP.ms;
      for (const { no, from, at: [a, b] } of hop.list) { const m = flow.moves.find((x) => x.no === no); setFlask(no, hopPose(from, m ? moveAt(m, u) : rest.get(no)[0], Math.min(1, Math.max(0, (k - a) / (b - a)))), m ? sandAt(D, m, u) : rest.get(no)[1]); }
      if (k >= 1) hop = null;
    }
    const pose = machinePose(D, flow, u), fill = flow.pour.on && flow.next.slots[flow.pour.line + String(flow.pour.n).padStart(2, "0")]; // mould yang sedang dituang memanas selama aliran logam
    if (fill) hot[fill - 1] = heatAt(flow, u);
    setCars({ left: keyAt(flow.cars.left, u), mid: keyAt(flow.cars.mid, u), midLift: keyAt(flow.cars.midLift, u), st: D.rows.C }); setMachines(pose); upload();
    drawAir(u, pose, held == null ? performance.now() / 1000 : u * 48);
  }
  // jam takt; tidak pernah mundur (sesudah jeda hitung mundur dashboard mulai lagi dari penuh: pabrik menunggu sampai tersusul)
  const ticking = () => { const g = get(); return !!flow && g.run && !still.matches && flow.u < 1; };
  function tickFlow() { simStep(); const g = get(); if (g.left != null) flow.u = Math.max(flow.u, Math.min(1, 1 - g.left / g.takt)); }

  // ---------- kamera: tombol yang sama dengan peta 2D; jarak dihitung supaya kotaknya pas di layar
  const controls = new T3.OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 4, maxPolarAngle: 1.5, screenSpacePanning: false });
  const xs = (ids) => { const v = ids.flatMap((id) => [D.slots[id].x, D.slots[id].x2 ?? D.slots[id].x]); return [Math.min(...v) - 1.2, Math.max(...v) + 1.2]; };
  const CAM = { all: [[-W + 3, W - 3], [z0, z1 - 2.6], 186, 54], pour: [[D.cars.left.x - 1, D.cars.mid.x + 1], [D.rows.A - 0.8, D.rows.B + 0.8], 204, 52], top: [xs(["T01", "T11"]), [D.rows.T - 0.8, D.rows.T + 0.8], 204, 30],
    cool: [xs(["C01", "C31"]), [D.rows.C - 0.8, D.rows.C + 0.8], 190, 60], st70: [xs(["R01", "R06"]), [D.rows.T - 2.5, D.slots.F01.z + 0.8], 204, 38] };
  let camName = "all", fly = null;
  function viewOf([[xa, xb], [za, zb], az, el]) {
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, target = new T3.Vector3((xa + xb) / 2, 0.5, (za + zb) / 2), dir = new T3.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    const cam = camera.clone(), pts = [xa, xb].flatMap((x) => [za, zb].flatMap((z) => [0, 1.4].map((y) => [x, y, z])));
    let lo = 4, hi = 200;
    for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; cam.position.copy(target).addScaledVector(dir, d); cam.lookAt(target); cam.updateMatrixWorld(); pts.every((p) => { const q = V.set(...p).project(cam); return Math.abs(q.x) < 0.96 && Math.abs(q.y) < 0.9 && q.z < 1; }) ? (hi = d) : (lo = d); }
    return { target, position: target.clone().addScaledVector(dir, hi) };
  }
  function cam(name, animate = true) {
    camName = name in CAM ? name : "all";
    flyTo(viewOf(CAM[camName]), animate);
  }
  function flyTo(to, animate = true) {
    if (animate && !still.matches) fly = { t0: performance.now(), a: { target: controls.target.clone(), position: camera.position.clone() }, b: to };
    else { fly = null; controls.target.copy(to.target); camera.position.copy(to.position); controls.update(); }
    kick();
  }
  const batasZoom = () => { const semua = viewOf(CAM.all); controls.maxDistance = bp ? 400 : 1.1 * semua.position.distanceTo(semua.target); }; // zoom out berhenti saat seluruh pabrik pas di layar (sisa 10% untuk sudut lain)
  const free = () => { camName = null; document.querySelectorAll("button[data-cam]").forEach((b) => b.setAttribute("aria-pressed", "false")); }; // kamera tidak lagi di salah satu tombol
  controls.addEventListener("start", () => { fly = null; free(); tour.play = false; if (bp) { bp.camLama = bp.cam; bp.cam = false; } hud(); });
  controls.addEventListener("change", () => { tagsOld = true; kick(); });

  // ---------- label stasiun: tombol HTML di atas mesin, digeser hanya saat kamera bergerak. Yang bertumpuk naik satu baris dan diberi garis.
  const $$ = (q) => host.querySelector(q), ST = stations(D), tagBox = $$(".pb-tags"), size = { w: 1, h: 1 };
  let tagsOld = true;
  const tags = ST.flatMap((s) => s.tags.map(([name, x, y, z, below]) => {
    const el = document.createElement("button");
    el.type = "button"; el.textContent = name; el.setAttribute("aria-label", `${name}: buka animasi proses 3D`); el.onclick = () => act.machine(s.key);
    tagBox.append(el);
    return { el, x, y, z, below, w: 0 };
  }));
  const toScreen = (x, y, z) => { V.set(x, y, z).project(camera); return [((V.x + 1) / 2) * size.w, ((1 - V.y) / 2) * size.h, V.z]; };
  function layTags() {
    tagsOld = false;
    const h = 26, done = [];
    for (const t of tags) { t.w ||= t.el.offsetWidth; t.p = toScreen(t.x, t.y, t.z); }
    for (const t of [...tags].sort((a, b) => a.p[0] - b.p[0])) {
      const [x, y, z] = t.p, off = z > 1 || x < 0 || x > size.w || y < 0 || y > size.h;
      t.el.style.visibility = off ? "hidden" : "";
      if (off) continue;
      let top = t.below ? y : y - h - 8;
      while (done.some(([a, b, c]) => Math.abs(a - x) < (b + t.w) / 2 + 4 && Math.abs(c - top) < h + 4)) top -= h + 4;
      done.push([x, t.w, top]);
      t.el.style.transform = `translate(${(x - t.w / 2).toFixed(1)}px, ${top.toFixed(1)}px)`; t.el.style.setProperty("--stem", `${Math.max(0, y - top - h).toFixed(1)}px`);
    }
  }

  // ---------- klik dan arahkan: flask → popup flask, mesin → popup animasi proses
  function pick(px, py) {
    const o = camera.position.toArray(), far = V.set((px / size.w) * 2 - 1, 1 - (py / size.h) * 2, 0.5).unproject(camera).toArray(), d = far.map((v, k) => v - o[k]);
    let [best, i] = rayTris(fixedM.geometry.attributes.position.array, fixedM.geometry.index.array, o, d), hit = i < 0 ? null : { machine: fixedOf.find(([end]) => i < end)[1] };
    for (const [m, p] of mov.values()) if (m.visible) { // sinar dibawa ke ruang lokal node, t tetap sama
      M4.copy(m.matrixWorld).invert();
      const a = V.fromArray(o).applyMatrix4(M4).toArray(), b = V.fromArray(far).applyMatrix4(M4).toArray(), [t] = rayTris(m.geometry.attributes.position.array, m.geometry.index.array, a, b.map((v, k) => v - a[k]));
      if (t < best) { best = t; hit = { machine: p.of }; }
    }
    for (const [no, p] of pos) for (const h of ["cope", "drag"]) { const t = rayFlask(p[h], o, d); if (t < best) { best = t; hit = { no }; } }
    return hit;
  }
  const tip = $$(".pb-tip");
  let down = null, mouse = null;
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * size.w, ((e.clientY - r.top) / r.height) * size.h]; };
  function hover() {
    const h = mouse && !bp && pick(...mouse), text = h?.no ? act.label(h.no) : h?.machine ? `${ST.find((s) => s.key === h.machine).name}: klik untuk animasi proses` : "";
    canvas.style.cursor = text ? "pointer" : ""; tip.hidden = !text;
    if (!text) return;
    if (tip.textContent !== text) tip.textContent = text;
    tip.style.transform = `translate(${Math.min(mouse[0] + 14, size.w - tip.offsetWidth - 8).toFixed(0)}px, ${(mouse[1] + 18).toFixed(0)}px)`;
  }
  canvas.addEventListener("pointerdown", (e) => { down = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null; mouse = null; hover(); });
  canvas.addEventListener("pointerup", (e) => {
    let click = down && e.isPrimary && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6; // lebih jauh dari itu = memutar kamera
    down = null;
    if (bp && click) { bp.cam = bp.camLama; click = false; kick(); } // klik biasa selama blueprint: kamera tetap berjalan
    const h = click && pick(...at(e));
    if (h?.no) act.flask(h.no); else if (h?.machine) act.machine(h.machine);
  });
  canvas.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || e.buttons) return; const first = !mouse; mouse = at(e); if (first) requestAnimationFrame(hover); else hoverOld = true; kick(); });
  canvas.addEventListener("pointerleave", () => { mouse = null; hover(); });
  let hoverOld = false;

  // ---------- tur antar stasiun dan penunjuk takt (diperbarui 4× per detik, bukan tiap frame)
  const STOP_MS = 9000, tour = { i: -1, play: false, next: 0 };
  function visit(i, play) {
    tutupBiru();
    tour.i = (i + ST.length) % ST.length; tour.play = play; tour.next = performance.now() + STOP_MS;
    const s = ST[tour.i], [x, z, az, el, dist] = s.view, a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, k = dist * Math.max(1, 1.5 / camera.aspect), target = new T3.Vector3(x, 1.1, z);
    const intro = document.querySelector(`#dlg-anim-${s.key} .an-intro`); // teks yang sama dengan popup
    $$("[data-pb-no]").textContent = `${tour.i + 1}/${ST.length}`; $$("[data-pb-name]").textContent = s.name;
    $$("[data-pb-text]").textContent = intro.querySelector("p").textContent.split(/(?<=\.)\s/)[0]; // satu kalimat; sisanya di popup
    free(); flyTo({ target, position: target.clone().add(V.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(k)) }); hud();
  }
  function endTour() { tour.i = -1; tour.play = false; hud(); }
  $$(".pb-panel").addEventListener("click", (e) => {
    const k = e.target.closest("button")?.dataset.tour;
    if (k === "prev") visit(tour.i < 0 ? -1 : tour.i - 1, false); else if (k === "next") visit(tour.i + 1, false);
    else if (k === "play") tour.play ? ((tour.play = false), hud()) : visit(Math.max(0, tour.i), true);
    else if (k === "detail") act.machine(ST[tour.i].key); else if (k === "end") { endTour(); document.querySelector('button[data-cam="all"]').click(); }
  });

  // ---------- blueprint: jam t memajukan bangunAt; kamera turun dari tampak atas ke sudut Semua, kecuali pengguna memutarnya sendiri
  let bp = null, kertas = null; // bp: { t, play, last, cam, asal }
  const hiasan = [[jaring, 1], [jaringK, 1], [liveM, 0.22], [namaM, 1], [shM, BLOB]], LB = lembar(GD), uKertas = { value: 0 }; // bahan tembus pandang tanpa tahap: muncul di ujung gelombang
  function buatKertas() {
    const kotak = new Map(), S = Math.min(50, renderer.capabilities.maxTextureSize / (LB.x1 - LB.x0));
    for (const p of MC) if (!["lamp", "core", "tunnel", "silang", "pouring", "cover", "tutup", "cage", "ujung", "cerobong", "blower"].includes(p.m)) for (const [n, l] of Object.entries(parts[p.m])) if (/^s\d?$/.test(n)) for (const nama of l) { // tapak = kotak pembatas bagian diam
      const m = N(nama), b = kotak.get(p) ?? { x0: 99, x1: -99, z0: 99, z1: -99, tipis: ["panel", "pbay", "ram", "rot"].includes(p.m) }; m.updateMatrix(); m.geometry.computeBoundingBox();
      for (const v of [m.geometry.boundingBox.min, m.geometry.boundingBox.max]) { V.copy(v).applyMatrix4(m.matrix); const x = p.x + V.x, z = p.z + p.mz * V.z; Object.assign(b, { x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), z0: Math.min(b.z0, z), z1: Math.max(b.z1, z) }); }
      kotak.set(p, b);
    }
    const nama = ST.filter((s) => s.tags[0][3] === D.rows.T).map((s) => [s.name, s.tags[0][1], D.rows.T - 0.6]);
    const map = canvasTex(Math.floor((LB.x1 - LB.x0) * S), Math.floor((LB.z1 - LB.z0) * S), (g) => lukisDenah(g, S, D, GD, T, [...kotak.values()], footprints(D, 3), nama)), m = new T3.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uGel, uKertas });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vP; uniform vec3 uGel; uniform float uKertas;
float kisi(vec2 p, float lebar) { vec2 w = fwidth(p), g = abs(fract(p - 0.5) - 0.5) / w; return (1.0 - min(min(g.x, g.y) / lebar, 1.0)) * (1.0 - smoothstep(0.15, 0.5, max(w.x, w.y))); }`).replace("#include <map_fragment>", `
  float d = distance(vP.xz, uGel.xy) - uGel.z; if (d < 0.0) discard;
  vec2 q = vec2(${LB.x1.toFixed(3)} - vP.x, vP.z - ${LB.z0.toFixed(3)}) / vec2(${(LB.x1 - LB.x0).toFixed(3)}, ${(LB.z1 - LB.z0).toFixed(3)});
  float tinta = texture2D(map, q).a * step(0.0, min(q.x, q.y)) * step(max(q.x, q.y), 1.0), pena = uKertas * 1.05 - q.x;
  vec3 biru = vec3(0.016, 0.075, 0.19);
  diffuseColor.rgb = mix(biru, vec3(0.45, 0.65, 0.9), 0.10 * kisi(vP.xz, 1.0) + 0.16 * kisi(vP.xz / 5.0, 1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.93, 1.0), tinta * smoothstep(0.0, 0.03, pena)) + vec3(1.0, 0.36, 0.06) * exp(-d * 1.1) * step(0.5, uGel.z);
  diffuseColor.a = 1.0 - smoothstep(95.0, ${BP.jauh.toFixed(1)}, length(vP.xz));`);
    };
    return add(new T3.Mesh(quads([[0, 0.02, 0, 2 * BP.jauh, 2 * BP.jauh, "atas"]]), m), 4);
  }
  const susun = (on) => { for (const m of lits) { const { BANGUN, ...d } = m.defines ?? {}; m.defines = on ? { ...d, BANGUN: 1 } : d; m.needsUpdate = true; } }; // three.js menyimpan kedua program: hanya pertama kali dikompilasi
  function bukaBiru(t = 0, play = true) {
    if (!running) return;
    if (tour.i >= 0) endTour();
    kertas ??= buatKertas();
    if (!bp) { bp = { skala: ratio, asal: { target: controls.target.clone(), position: camera.position.clone() } }; susun(true); }
    Object.assign(bp, { t, play, last: performance.now(), cam: true });
    if (still.matches && play) Object.assign(bp, { t: BP.balik, play: false }); // gerak dikurangi: langsung denah jadi, langkahnya digeser sendiri
    kertas.visible = true; host.dataset.biru = ""; fly = null; free(); batasZoom(); mouse = null; hover(); drawBiru(); kick();
  }
  function tutupBiru() {
    if (!bp) return false;
    if (ratio !== bp.skala) { ratio = bp.skala; slow = 0; renderer.setPixelRatio(ratio); } // blueprint yang berat tidak boleh menurunkan resolusi pabrik sesudahnya
    bp = null; susun(false); kertas.visible = false; puffs.visible = true; delete host.dataset.biru;
    for (const [m, a] of hiasan) { m.visible = true; m.material.opacity = a; }
    batasZoom(); drawFlow(held ?? flow.u); hud(); kick();
    return true;
  }
  const selesaiBiru = () => { const ikut = bp?.cam; if (tutupBiru() && ikut) document.querySelector('button[data-cam="all"]').click(); };
  function drawBiru() {
    const { t } = bp, o = bangunAt(t), l = mov.get("pour.ladle")[0].position, [a, b] = [[[LB.x0, LB.x1], [LB.z0, LB.z1], 180, 88], CAM.all];
    for (const k of ["jalur", "mesin", "flask", "gedung"]) TAHAP[k].uBt.value = o[k];
    uGel.value.set(l.x, l.z, o.gel); uKertas.value = o.tinta;
    for (const [m, k] of hiasan) { m.visible = o.hias > 0; m.material.opacity = k * o.hias; }
    puffs.visible = o.hias > 0; if (!o.hias) stream.visible = false;
    if (bp.cam) {
      const mix = (p, q) => p + (q - p) * o.kamera, to = viewOf([[0, 1].map((i) => mix(a[0][i], b[0][i])), [0, 1].map((i) => mix(a[1][i], b[1][i])), mix(a[2], b[2]), mix(a[3], b[3])]), e = ease(Math.min(1, t / BP.turun[1]));
      controls.target.lerpVectors(bp.asal.target, to.target, e); camera.position.lerpVectors(bp.asal.position, to.position, e);
    }
    const n = [...pos.values()].filter((p) => tumbuh(p.drag.x, o.flask) > 0.999).length;
    const [nama, teks] = [["Denah", `Tampak atas, panjang line ${D.size.w.toFixed(0)} m. Satu kotak 1 m.`], ["Jalur", `${T.line.length} jalur, ${T.line.reduce((s, x) => s + trackItems(x).rolls.length, 0)} roller, ${T.cars.length} transfer car.`], ["Mesin", `${ST.length} stasiun dari Mould M/C sampai Barashi.`],
      ["Flask", `${n} dari ${TOTAL} flask di posisinya sekarang.`], ["Gedung", `${GD.bays.length} baris tiang, dinding, dan pagar.`], ["Material", "Dari ladle, seluruh pabrik mendapat warna aslinya."]][o.langkah];
    setText($$("[data-biru-nama]"), nama); setText($$("[data-biru-no]"), `${o.langkah + 1}/6`); setText($$("[data-biru-teks]"), teks);
    const r = $$('[data-biru="geser"]'); r.value = t; r.setAttribute("aria-valuetext", nama);
  }
  function jalanBiru(now) { // satu frame
    if (bp.play) bp.t += Math.min(0.1, (now - bp.last) / 1000);
    bp.last = now;
    bp.t >= BP.akhir && bp.play ? selesaiBiru() : drawBiru();
  }
  $$(".pb-panel").addEventListener("click", (e) => {
    const k = e.target.closest("button")?.dataset.biru;
    if (k === "buka") bp ? selesaiBiru() : bukaBiru(); else if (k === "tutup") { selesaiBiru(); $$('[data-biru="buka"]').focus(); }
    else if (k === "putar") { bp.play = !bp.play; bp.last = performance.now(); if (bp.play && bp.t >= BP.akhir - 0.05) bp.t = BP.balik; }
    if (k) { hud(); kick(); }
  });
  $$("[data-lid]").addEventListener("click", () => bukaLid(!lidBuka));
  $$('[data-biru="geser"]').max = BP.akhir;
  $$('[data-biru="geser"]').addEventListener("input", (e) => { bp.play = false; bp.t = +e.target.value; hud(); kick(); });

  const busy = () => document.body.classList.contains("anim-open"); // popup animasi punya scene sendiri: pabrik di belakangnya berhenti digambar
  const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function hud() {
    const g = get(), now = performance.now(), u = g.left == null ? 0 : Math.min(1, Math.max(0, 1 - g.left / g.takt)), play = $$('[data-tour="play"]');
    $$(".pb-panel").dataset.run = g.run; $$(".pb-panel").dataset.tur = tour.i >= 0;
    setText($$("[data-pb-line]"), `Line ${g.state.active} · ${g.state.count}/${g.state.quota ?? PER_LINE}`);
    setText($$("[data-pb-left]"), g.run && g.left != null ? `${g.sim ? "Simulasi, " : ""}${Math.ceil(g.left)} dtk lagi` : g.run ? "" : g.status);
    $$("[data-pb-bar]").style.transform = `scaleX(${u.toFixed(3)})`;
    $$(".pb-biru").hidden = !bp; $$('[data-biru="buka"]').setAttribute("aria-expanded", String(!!bp)); $$('[data-biru="putar"]').setAttribute("aria-pressed", String(!!bp?.play));
    $$(".pb-stop").hidden = tour.i < 0; play.setAttribute("aria-pressed", String(tour.play)); setText(play.querySelector("span"), tour.play ? "Jeda tur" : tour.i < 0 ? "Tur pabrik" : "Putar tur");
    if (document.querySelector("dialog[open]")) tour.next = now + STOP_MS; // popup dibuka: tur menunggu
    else if (tour.play && now > tour.next) visit(tour.i + 1, true);
  }

  // ---------- menggambar hanya bila ada yang berubah: flask mengalir, kamera bergerak, atau data baru
  // ditinggal tanpa disentuh 5 detik: cukup 30 fps, setengah beban untuk layar yang menyala terus
  let raf = 0, poll = 0, running = false, ratio = Math.min(devicePixelRatio, soft ? 1 : 1.5), last = 0, slow = 0, touched = 0;
  for (const e of ["pointermove", "pointerdown", "wheel", "keydown"]) host.addEventListener(e, () => (touched = performance.now()), { passive: true });
  // skala dinamis: 2 detik lebih banyak frame > 22 ms daripada tidak → resolusi turun satu tingkat (1,5 → 1 → 0,75)
  function pace(now, cap) {
    const dt = now - last; last = now;
    if (dt > 250) return (slow = 0); // baru mulai bergerak lagi, bukan frame lambat
    slow = Math.max(0, slow + (dt > (cap ? 40 : 22) ? dt : -dt));
    if (slow > 2000 && ratio > 0.75) { ratio = ratio > 1 ? 1 : 0.75; slow = 0; renderer.setPixelRatio(ratio); }
  }
  const kick = () => { if (!raf && running) raf = requestAnimationFrame(frame); };
  function frame(now) {
    raf = 0;
    if (!running || busy()) return;
    const cap = !fly && !hop && !bp?.play && now - touched > 5000;
    if (cap && now - last < 24) return kick(); // ponytail: rAF tetap jalan di layar 60 Hz, hanya gambarnya yang dilewati
    pace(now, cap);
    const go = held == null && ticking();
    if (go) tickFlow();
    if (go || held != null || hop) drawFlow(held ?? flow.u);
    if (fly) { const u = Math.min(1, Math.max(0, (now - fly.t0) / 700)), e = ease(u); controls.target.lerpVectors(fly.a.target, fly.b.target, e); camera.position.lerpVectors(fly.a.position, fly.b.position, e); if (u === 1) fly = null; }
    if (bp) jalanBiru(now);
    controls.update();
    render();
    if (tagsOld) layTags();
    if (hoverOld) { hoverOld = false; hover(); }
    if (go || fly || hop || bp?.play) kick();
  }
  function resize(w, h) {
    if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix(); size.w = w; size.h = h; tagsOld = true;
    batasZoom();
    if (camName) cam(camName, false);
    kick();
  }
  new ResizeObserver(([e]) => resize(e.contentRect.width, e.contentRect.height)).observe(host);
  // dipakai tools/pabrik.mjs untuk gambar dan ukuran beban
  host.pabrik = { D, pos, cam, camera, controls, scene, renderer, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, frame: renderer.info.render.frame, ratio, soft }), flowing: () => ticking(), simulate: (on) => { simOn = on; sim = null; sync(); }, pick, toScreen, lid: bukaLid, lidNo: () => Array.from(cvNo, (n) => (n % 90) + 1), blueprint: (t) => bukaBiru(t, false), hopping: () => !!hop, hold: (u) => { held = u; drawFlow(held ?? flow.u); kick(); }, draw: () => { drawFlow(held ?? 0.4); render(); },
    orbit: (az, el, dist, x = 0, z = 0) => { fly = null; camName = null; const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; controls.target.set(x, 0.6, z); camera.position.set(x + dist * Math.sin(a) * Math.cos(e), 0.6 + dist * Math.sin(e), z + dist * Math.cos(a) * Math.cos(e)); controls.update(); } };
  return {
    start() { if (sim) sim.t0 = performance.now(); running = true; resize(host.clientWidth, host.clientHeight); sync(); clearInterval(poll); hud(); poll = setInterval(() => { if (!busy()) simStep(); hud(); if (mouse && !busy()) hoverOld = true; if (ticking() || hoverOld) kick(); }, 250); }, // line jalan lagi sesudah berhenti
    stop() { tutupBiru(); running = false; shown = null; cancelAnimationFrame(raf); raf = 0; clearInterval(poll); },
    sync, cam(name) { endTour(); if (bp) bp.cam = false; if (name === "cool") bukaLid(true); cam(name); },
  };
}
