// Pabrik 3D: seluruh denah dalam satu scene (docs/plan-pabrik-3d.md).
// Bagian ini murni (tanpa DOM): denah Excel (pt) → meter, dipakai scene dan test/pabrik3d.test.mjs.
//
// Peta 2D (build.mjs) direnggangkan untuk layar: Y ×2, line atas digeser ke tengah Line A–B, kolom Barashi dirapatkan.
// Untuk skala 1:1 pabrik memakai posisi Excel asli; yang ikut dari peta 2D hanya perataan jarak dalam satu baris.

export const PITCH_M = 1.75;                 // jarak setengah flask di line atas (asset/3d/line.py PITCH)
export const FLASK_M = { x: 1.56, z: 1.0 };  // tapak luar flask (line.py TOP_X × TOP_Y); sumbu panjang selalu searah X denah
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

// Denah dalam meter. Sumbu scene: x = kanan denah, z = bawah denah (ke arah penonton), y = atas. Titik nol = tengah tapak slot.
export function denahMeter(layout) {
  const P = denahPt(layout), s = PITCH_M / P.ptPitch;
  const pts = Object.values(P.slots).flatMap((p) => [p.x, ...(p.x2 ? [p.x2] : [])]);
  const ys = Object.values(P.slots).map((p) => p.y);
  const cx = (Math.min(...pts) + Math.max(...pts)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const X = (x) => +((x - cx) * s).toFixed(3), Z = (y) => +((y - cy) * s).toFixed(3);

  const slots = {};
  for (const [id, p] of Object.entries(P.slots)) slots[id] = { x: X(p.x), z: Z(p.y), ...(p.x2 ? { x2: X(p.x2) } : {}) };
  const rows = Object.fromEntries(Object.entries(P.rows).map(([k, y]) => [k, Z(y)]));
  const c = layout.cars, car = (k) => ({ x: X(c[k].x), z0: Z(c[k].y0), z1: Z(c[k].y1), rest: Z(c[k].y) });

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
    size: { w: +((Math.max(...pts) - Math.min(...pts)) * s).toFixed(2), d: +((Math.max(...ys) - Math.min(...ys)) * s).toFixed(2) },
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
export const WHEEL = { x: 0.48, r: 0.06 };  // roda drag (line.py WHEEL_X, WHEEL_R): tapak roda ±0,54 m dari tengah flask
export const CAR_HALF = 0.8;    // setengah panjang deck transfer car; ponytail: 0,8 bukan 0,88 (transfer_car.py) karena R04–R05
                                // hanya berjarak 1,62 m, deck 1,76 m menabrak flask R05. Ukuran asli belum diketahui.
export const PIT = { half: 0.95, depth: 1.75 };  // kolong transfer car kiri (transfer_car.py PIT_X, kedalaman kira-kira DROP + deck)

// Jalur Full out di Y slot F (garis fullOutTrack Excel 0,09 m di atasnya, digambar terpisah dari kotak slot).
// Jalur flask: { id, axis: "x"|"z", at (z atau x tetap), a0, a1 (rentang sepanjang sumbu) }. Baris berhenti di tepi deck
// transfer car; kolom Barashi berjalan di sumbu z dari baris Cooling sampai K04 (rantai melintang, diperkirakan).
// Kereta: { id, x, z0, z1, rest, pit } bergerak di z. Kereta kiri di kolong berpenutup grating (transfer_car.py); tengah dan
// st70 di rel lantai (diperkirakan, tidak ada model).
export function tracks(D) {
  const { slots: S, rows, cars: c, fullOut: f } = D, end = FLASK_M.x / 2 + 0.1, r = (v) => +v.toFixed(3);
  const L = c.left.x + CAR_HALF, M = c.mid.x - CAR_HALF;
  const line = [
    { id: "A", axis: "x", at: rows.A, a0: L, a1: M },
    { id: "B", axis: "x", at: rows.B, a0: L, a1: M },
    { id: "C", axis: "x", at: rows.C, a0: L, a1: c.st.x - CAR_HALF },
    { id: "R", axis: "x", at: rows.R, a0: c.st.x + CAR_HALF, a1: S.R06.x + end },
    { id: "T", axis: "x", at: rows.T, a0: c.mid.x + CAR_HALF, a1: S.T11.x + end },
    { id: "F1", axis: "x", at: S.F01.z, a0: f.x0, a1: c.st.x - CAR_HALF },
    { id: "F2", axis: "x", at: S.F01.z, a0: c.st.x + CAR_HALF, a1: f.x1 },
    { id: "K", axis: "z", at: S.K01.x, a0: S.K04.z - FLASK_M.z / 2 - 0.1, a1: rows.R },
  ].map((t) => ({ ...t, a0: r(t.a0), a1: r(t.a1) }));
  const cars = Object.entries(c).map(([id, k]) => ({ id, x: k.x, z0: k.z0, z1: k.z1, rest: k.rest, pit: id === "left" }));
  return { line, cars };
}

// Penopang tiap slot: id jalur atau kereta yang menahan kedua pasang roda drag, null bila melayang.
// K05 ditopang mesin Barashi (tahap 5), Out line berdiri di lantai.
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
    legs: Array.from({ length: nl }, (_, i) => +(t.a0 + 0.15 + (i * (len - 0.3)) / (nl - 1)).toFixed(3)),
  };
}
