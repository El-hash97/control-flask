// node build.mjs → index.html (satu file, offline)
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import * as k from "./vendor/anatomy/iso-kit.mjs";
import { makeIso } from "./src/iso3d.mjs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const packed = (p) => gzipSync(readFileSync(new URL(p, import.meta.url)), { level: 9 }).toString("base64"); // dibuka DecompressionStream di anim3d.mjs
const layout = JSON.parse(read("./data/layout.json"));

// ---------- Koordinat Excel (pt) → layar (1920 × 950). Y direnggangkan supaya layar penuh tanpa scroll.
const W = 1920, H = 950, SX = 0.95, OX = 20, SY = 2.0, OY = 125;
const X = (x) => +((x - OX) * SX).toFixed(1);
const Y = (y) => +((y - OY) * SY).toFixed(1);
const BOX = { w: 50, h: 42 };

const AREA = { A: "Pouring Line A", B: "Pouring Line B", C: "Cooling Area", R: "Area kanan bawah", K: "Barashi", T: "Line atas", F: "Full out" };
const stations = layout.labels.filter((l) => Math.abs(l.y - 209) < 2);
const slots = {};
for (const s of layout.slots) {
  const n = +s.id.slice(1);
  let label = `${AREA[s.area]}, slot ${n}`;
  if (s.area === "T") {
    const near = stations.find((l) => Math.abs(l.x - (s.x + (s.x2 ?? s.x)) / 2) < 45);
    label = `Line atas (cope + drag)${near ? " · " + near.text.replace("/ ", "/") : ""}, posisi ${n}`;
    if (s.id === "T11") label = "Line atas · titik pisah cope/drag";
  }
  if (s.id === "R04") label = "Stasiun Full out (penukaran NG)";
  if (s.id === "K05") label = "Barashi · posisi 43";
  // baris lurus: teks Excel ada yang 1 pt lebih tinggi, jadi Y diambil dari slot pertama barisnya
  const row = { A: "A01", B: "B01", C: "C01", R: "R02" }[s.area];
  const y = row && row !== s.id ? layout.slots.find((t) => t.id === row).y : s.y;
  slots[s.id] = { x: X(s.x), y: Y(y), ...(s.x2 ? { x2: X(s.x2) } : {}), label };
}
// Barashi (kolom kanan) dirapatkan: jarak 50 px seperti baris, mulai tepat di atas 81
const PITCH = 50;
["K01", "K02", "K03", "K04"].forEach((id, i) => Object.assign(slots[id], { x: slots.R06.x, y: slots.R06.y - PITCH * (i + 1) }));
Object.assign(slots.K05, { y: (slots.K03.y + slots.K04.y) / 2 });

// jarak antar flask rata di tiap baris (posisi teks di Excel tidak rata, mis. antara 42 dan 01)
const spread = (xs) => xs.map((_, i) => +(xs[0] + ((xs[xs.length - 1] - xs[0]) * i) / (xs.length - 1)).toFixed(1));
const ids = (a, n) => Array.from({ length: n }, (_, i) => `${a}${String(i + 1).padStart(2, "0")}`);
// 69 (R01) sebaris dengan cooling, di tengah antara 51 dan 64
for (const [a, n] of [["A", 15], ["B", 15], ["C", 31]]) { const row = ids(a, n); spread(row.map((id) => slots[id].x)).forEach((x, i) => (slots[row[i]].x = x)); }
slots.R01.x = +((slots.C31.x + slots.R02.x) / 2).toFixed(1);
// line atas: 21 kotak (10 pasang cope+drag + 37) berjarak rata, sejajar transfer car tengah di antara Line A dan B
const rowY = (a) => slots[`${a}01`].y;
const midAB = +((rowY("A") + rowY("B")) / 2).toFixed(1);
const tIds = ids("T", 11);
const tBoxes = spread(tIds.flatMap((id) => (slots[id].x2 ? [slots[id].x, slots[id].x2] : [slots[id].x])));
tIds.forEach((id, i) => Object.assign(slots[id], { y: midAB, x: tBoxes[2 * i], ...(slots[id].x2 ? { x2: tBoxes[2 * i + 1] } : {}) }));
const c = layout.cars;
const G = {
  W, H, box: BOX, slots,
  cars: {
    left: { x: X(c.left.x), y0: Y(c.left.y0), y1: Y(c.left.y1) }, // standby di line yang sedang bergerak (lihat app.js)
    mid: { x: X(c.mid.x), y0: Y(c.mid.y0), y1: Y(c.mid.y1), rest: midAB },
    st: { x: X(c.st70.x), y0: Y(c.st70.y0), y1: Y(c.st70.y1), rest: slots.R04.y, track: Y(layout.fullOutTrack.y), bottom: Y(c.st70.y1) - 34 },
  },
  rows: { A: rowY("A"), B: rowY("B"), T: rowY("T"), C: rowY("C") },
  outline: { x0: 1000, y0: 756, x1: 1588, y1: 934 },
};

// ---------- Gambar statis tampak atas (gaya anatomy: garis tipis, nada lo/mid/faint, baut sebagai titik)
const out = [];
const line = (x1, y1, x2, y2, cls = "ln-mid") => `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const bolts = (pts, r = 1.3) => pts.map(([x, y]) => `<circle class="bolt" cx="${x}" cy="${y}" r="${r}"/>`).join("");

function conveyor(area, x0, x1, y, vertical = false) {
  // roller conveyor: dua rel, rol tiap 12 px, stopper di ujung, baut rel tiap ±96 px
  const g = [];
  const [a, b] = [x0, x1].sort((p, q) => p - q);
  const P = (u, v) => (vertical ? [v, u] : [u, v]);
  const seg = (u1, v1, u2, v2, cls) => { const [p, q] = P(u1, v1), [r, s] = P(u2, v2); return line(p, q, r, s, cls); };
  { const [p, q] = P(a - 6, y - 31); g.push(`<rect class="belt-bed" x="${p}" y="${q}" width="${vertical ? 62 : b - a + 12}" height="${vertical ? b - a + 12 : 62}" rx="8"/>`); }
  for (let u = a + 6; u < b - 2; u += 12) g.push(seg(u, y - 22, u, y + 22, "roller"));
  for (const v of [y - 25, y + 25]) g.push(seg(a, v, b, v, "rail"));
  for (const u of [a, b]) { const [p, q] = P(u - 2, y - 27); g.push(`<rect class="stop" x="${p}" y="${q}" width="${vertical ? 54 : 4}" height="${vertical ? 4 : 54}" rx="1"/>`); }
  const bp = [];
  for (let u = a + 24; u < b - 10; u += 96) bp.push(P(u, y - 25), P(u, y + 25));
  g.push(bolts(bp, 1.1));
  return `<g class="conveyor" data-area="${area}">${g.join("")}</g>`;
}

function track(x, y0, y1, half = 15) {
  // rel transfer car: bantalan tiap 16 px, dua rel, buffer stop di ujung
  const g = [];
  for (let y = y0 + 6; y < y1 - 2; y += 16) g.push(`<rect class="sleeper" x="${x - half - 7}" y="${y - 2}" width="${2 * half + 14}" height="4" rx="1"/>`);
  for (const dx of [-half, half]) g.push(line(x + dx, y0, x + dx, y1, "rail-heavy"));
  for (const yy of [y0 - 3, y1 - 3]) g.push(`<rect class="buffer" x="${x - half - 5}" y="${yy}" width="${2 * half + 10}" height="6" rx="1.5"/>`);
  g.push(bolts([[x - half, y0 + 4], [x + half, y0 + 4], [x - half, y1 - 4], [x + half, y1 - 4]]));
  return `<g class="track" data-area="car">${g.join("")}</g>`;
}

const S = G.slots, R = G.rows, pad = 32;
out.push(conveyor("A", S.A01.x - pad, S.A15.x + pad, R.A));
out.push(conveyor("B", S.B01.x - pad, S.B15.x + pad, R.B));
out.push(conveyor("T", S.T01.x - pad, S.T11.x + pad, R.T));
out.push(conveyor("C", S.C01.x - pad, S.R06.x + pad, R.C));
out.push(conveyor("K", S.K04.y - pad, S.R06.y - 26, S.K01.x, true));
out.push(conveyor("K", S.T11.y + 26, S.K05.y + pad, S.K05.x, true));
for (const car of Object.values(G.cars)) out.push(track(car.x, car.y0, car.y1));
// label Barashi: tegak di sisi kiri kolom kanan, di celah antara alas conveyor dan panel konsol
{ const bx = S.K01.x - 46, by = (S.K01.y + S.K04.y) / 2;
  out.push(`<text class="area-label" data-area="K" x="${bx}" y="${by}" text-anchor="middle" transform="rotate(-90 ${bx} ${by})" data-anim="barashi" role="button" tabindex="0" aria-label="Barashi: buka animasi proses 3D">Barashi<tspan class="anim-cue" dx="5">▶</tspan></text>`); }
// lintasan Full out (dua rel horizontal dari Excel)
const ft = layout.fullOutTrack;
const fo = []; // subsistem Full out: rel, kotak putus-putus, slot standby, label
for (const yy of [Y(505.5), Y(525.5)]) fo.push(line(X(ft.x0), yy, G.cars.st.x - 22, yy, "rail"), line(G.cars.st.x + 22, yy, X(ft.x1), yy, "rail"));
const db = layout.dashedBox;
fo.push(`<rect class="dashed" x="${X(db.x)}" y="${Y(db.y)}" width="${(db.w * SX).toFixed(1)}" height="${(db.h * SY).toFixed(1)}" rx="6"/>`);
for (const id of ["F01", "F02", "F03"]) fo.push(`<rect class="slot-empty" x="${S[id].x - BOX.w / 2}" y="${S[id].y - BOX.h / 2}" width="${BOX.w}" height="${BOX.h}" rx="5"/><text class="slot-tag" x="${S[id].x}" y="${S[id].y + 4}">${id.replace("0", "")}</text>`);
fo.push(`<text class="area-label" x="${X(db.x) + 12}" y="${S.F01.y + 44}">Full out</text>`);
out.push(`<g data-area="F">${fo.join("")}</g>`);
const ol = G.outline;
out.push(`<g data-area="O"><rect class="outline-area" x="${ol.x0}" y="${ol.y0}" width="${ol.x1 - ol.x0}" height="${ol.y1 - ol.y0}" rx="8"/><text class="area-label orange" x="${ol.x0 + 12}" y="${ol.y0 + 20}">Out line</text></g>`);
// label stasiun & area dari Excel, ejaan asli
for (const l of layout.labels) {
  const big = !stations.includes(l);
  // stasiun yang sudah punya animasi proses 3D: label bisa diklik (src/anim3d.mjs)
  const key = { "Mould M/C": "mould", "F/ Closing": "fclosing", "Pouring cup": "pouringcup", "Drill": "drill", "S/ Cutter": "scutter", "V/ Check": "vcheck", "C/S Jig": "csjig", "Pouring Line A": "pouring", "Pouring Line B": "pouring", "Cooling Area": "tcar" }[l.text];
  const anim = key ? ` data-anim="${key}" role="button" tabindex="0" aria-label="${l.text.replace("/ ", "/")}: buka animasi proses 3D"` : "";
  const cue = anim ? '<tspan class="anim-cue" dx="5">▶</tspan>' : "";
  out.push(`<text class="${big ? "area-label" : "station"}"${big ? "" : ' data-area="T"'}${anim} x="${X(l.x)}" y="${big ? Y(l.y) + 4 : G.rows.T - 52}" text-anchor="middle">${l.text.replace("/ ", "/")}${cue}</text>`);
}
const staticSvg = out.join("");

// ---------- Flask 3D isometrik untuk popup (kit anatomy, tema terang)
function flask3d(className = "flask3d") {
  const FW = 140, FD = 104, T = 9, HD = 34, HC = 34, LIFT = 26;
  const plan = { x: -FW / 2, y: -FD / 2, w: FW, d: FD, r: 4 };
  const P = k.fitProjection([...k.boxCorners(k.insetPlan(plan, -16), 0, HD + HC + LIFT)], 360, 290, { pad: 18, azimuth: 38, elevation: 32 });
  const at = (p) => k.iso(p, P);
  const Sd = (paths, o) => k.solidSvg(paths, o);
  const Ln = (d, o) => k.lineSvg(d, o);
  const depth = (pl, z) => k.depthOf([pl.x + pl.w / 2, pl.y + pl.d / 2, z], P);

  function half(z0, h, top) {
    const g = [];
    const walls = [
      { x: plan.x, y: plan.y, w: FW, d: T, r: 1.5 },
      { x: plan.x, y: plan.y + FD - T, w: FW, d: T, r: 1.5 },
      { x: plan.x, y: plan.y + T, w: T, d: FD - 2 * T, r: 1 },
      { x: plan.x + FW - T, y: plan.y + T, w: T, d: FD - 2 * T, r: 1 },
    ].sort((a, b) => depth(a, z0) - depth(b, z0));
    // telinga (trunnion) di sisi pendek
    const ears = [-1, 1].map((s) => ({ x: s < 0 ? plan.x - 12 : plan.x + FW, y: -11, w: 12, d: 22, r: 2 })).sort((a, b) => depth(a, z0) - depth(b, z0));
    g.push(Sd(k.slabOf(ears[0], z0 + h * 0.3, h * 0.4, P, 3, 0.5), { tone: "mid", className: "frame" }));
    walls.slice(0, 2).forEach((w) => g.push(Sd(k.slabOf(w, z0, h, P, 3, 0.6), { tone: "mid", className: "frame" })));
    // pasir: permukaan sedikit di bawah bibir rangka
    const sand = k.insetPlan(plan, T);
    g.push(Sd(k.slabOf(sand, z0 + h - 5, 0.6, P, 3), { tone: "lo", className: "sand", crease: "none" }));
    g.push(top(z0 + h - 4.4, sand));
    walls.slice(2).forEach((w) => g.push(Sd(k.slabOf(w, z0, h, P, 3, 0.6), { tone: "mid", className: "frame", inner: Ln(k.sideSeam(w, z0 + h * 0.5, P, 3), { tone: "faint" }) })));
    g.push(Sd(k.slabOf(ears[1], z0 + h * 0.3, h * 0.4, P, 3, 0.5), { tone: "mid", className: "frame" }));
    // baut sudut di bibir rangka
    g.push(k.dotsSvg(k.corners(plan, 4.5).map(([x, y]) => at([x, y, z0 + h])), { size: 0.55, tone: "mid" }));
    return g.join("");
  }

  const dragTop = (z, sand) => {
    // rongga cetakan: grid blok berlubang seperti di foto
    const g = [];
    const cols = 4, rows = 3, gw = (sand.w - 16) / cols, gd = (sand.d - 14) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const cell = { x: sand.x + 8 + i * gw + 2, y: sand.y + 7 + j * gd + 2, w: gw - 4, d: gd - 4, r: 1.5 };
      g.push(Ln(k.planOutline(cell, z, P, 3), { tone: "mid" }));
      g.push(k.dotsSvg([[cell.x + 3.5, cell.y + 3.5], [cell.x + cell.w - 3.5, cell.y + cell.d - 3.5]].map(([x, y]) => at([x, y, z])), { size: 0.45, tone: "mid" }));
    }
    return g.join("");
  };
  const copeTop = (z, sand) => {
    const g = [];
    const cup = { x: sand.x + 8, y: sand.y + 8, w: 24, d: 18, r: 2 };
    g.push(Ln(k.planOutline(cup, z, P, 3), { tone: "hi" }));
    g.push(Ln(k.planOutline(k.insetPlan(cup, 3), z, P, 3), { tone: "mid" }));
    const vents = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if (!(i < 2 && j < 2)) vents.push([sand.x + 14 + i * 17, sand.y + 12 + j * 18]);
    g.push(Ln(vents.map(([x, y]) => k.ring(x, y, 2, z, P, 12)).join(""), { tone: "mid" }));
    return g.join("");
  };

  const pins = k.corners(plan, 4.5).filter((_, i) => i === 1 || i === 2);
  const pinSvg = pins.map(([x, y]) => Sd(k.cylinder(x, y, 2.6, HD, 14, P, 16), { tone: "hi" })).join("");
  // pelat nomor: plat tipis di sisi panjang depan, nomor tercetak di mukanya
  const plate = (z) => {
    const pl = { x: -20, y: plan.y + FD, w: 40, d: 1.6, r: 0.5 };
    return Sd(k.slabOf(pl, z - 11, 20, P, 2, 0.3), { tone: "hi", className: "plate3d" })
      + k.dotsSvg([[pl.x + 3, z + 5], [pl.x + pl.w - 3, z + 5], [pl.x + 3, z - 7], [pl.x + pl.w - 3, z - 7]].map(([x, zz]) => at([x, pl.y + pl.d, zz])), { size: 0.4, tone: "mid" })
      + k.faceTextSvg(k.sideMatrix([0, pl.y + pl.d], z - 6.5, P, "left"), "00", { size: 14, tone: "hi", anchor: "middle" }).replace("<text ", '<text data-no="1" ');
  };
  const halo = `<path class="iso-halo" d="${k.haloOf(plan, 0, 0.1, P)}" style="filter:blur(5px)"/>`;
  const body = [
    halo,
    `<g class="drag">${half(0, HD, dragTop)}${plate(HD - 10)}${pinSvg}</g>`,
    `<g class="cope">${half(HD, HC, copeTop)}${plate(HD + HC - 10)}</g>`,
  ];
  return k.figureSvg({ width: 360, height: 290, label: "Flask tampak isometrik: cope di atas drag, steel frame dengan lug, corner bolt, guide pin, pasir dan mould cavity.", body, className });
}

// ---------- Mode 3D isometrik: lantai = denah yang sama dipetakan ke bidang iso, flask & transfer car jadi benda 3D.
// Sudut awal kamera; di browser kamera bisa diputar (makeIso dipanggil ulang dengan kit yang di-inline).
const ISO3 = makeIso(k, W, H, 66, 38);
G.iso = { m: ISO3.m, zk: ISO3.zk, v: ISO3.v, h: ISO3.h, az: ISO3.az, el: ISO3.el };

const strip = (src) => src.replace(/^export /gm, "").replace(/^import .*$/gm, ""); // import antar modul: semua sudah satu skrip
const NEED = [...read("./src/pabrik3d.mjs").matchAll(/^import \{ (.*) \} from "\.\/anim/gm)].map((m) => m[1]).join(", "); // yang dipakai pabrik dari modul animasi mesin

// popup animasi proses 3D per mesin (src/anim3d.mjs, src/anim-fclosing.mjs, src/anim-pouringcup.mjs, src/anim-drill.mjs, src/anim-scutter.mjs, src/anim-vcheck.mjs, src/anim-csjig.mjs, src/anim-pouring.mjs); isinya sama, teksnya per mesin
const animDlg = (key, { title, legend, ask, intro, aria, note }) => `<dialog id="dlg-anim-${key}" class="dlg-anim" aria-labelledby="anim-title-${key}"><form method="dialog">
  <header><div><h2 id="anim-title-${key}">${title}</h2>
      <ul class="an-legend">${legend.map(([n, c]) => `<li style="--c:${c}">${n}</li>`).join("")}</ul></div>
    <div class="an-intro"><h3>${ask}</h3>
      <p>${intro}</p></div>
    <button aria-label="Tutup">${ICON.close}</button></header>
  <div class="an-grid">
    <div class="an-stage"><canvas data-anim-canvas role="img" aria-label="${aria}"></canvas>
      <div class="an-pins" data-anim-pins aria-hidden="true"></div><span class="an-half" data-anim-half></span><p class="an-msg" data-anim-msg hidden></p></div>
    <div class="an-read" data-anim-read></div>
    <section class="an-card an-prog"><h3>Diagram waktu</h3><div data-anim-time></div></section>
    <section class="an-card an-cut"><h3>Skema penampang <span data-anim-where></span></h3><div data-anim-sec></div>
      <div class="an-lamps" data-anim-lamps></div><p data-anim-event></p></section>
    <div class="an-flow" data-anim-parts></div>
  </div>
  <p class="an-live" data-anim-cap aria-live="polite"></p>
  <footer><p class="an-note">${note} <span class="an-hint">Drag untuk memutar, scroll untuk zoom.</span></p>
    <button type="button" class="secondary an-ic" data-anim-tour aria-pressed="true" aria-label="Tur kamera" title="Tur kamera">${ICON.video}</button>
    <button type="button" class="secondary an-ic" data-anim-cut aria-pressed="false" aria-label="Penampang 3D" title="Penampang 3D">${ICON.cut}</button>
    <label class="an-speed" title="Kecepatan">${ICON.gauge}<select data-anim-speed aria-label="Kecepatan"><option value="0.25">0,25×</option><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label>
    <button type="button" class="secondary an-ic" data-anim-sound aria-pressed="true" aria-label="Suara" title="Suara">${ICON.sound}${ICON.mute}</button>
    <button type="button" class="primary an-ic" data-anim-play aria-label="Jeda" title="Jeda">${ICON.pause}${ICON.play}</button></footer>
</form></dialog>`;
const ANIM_DLG = () => ({ // fungsi: ICON baru ada di bawah
  mould: animDlg("mould", { title: "Mould M/C",
    legend: [["Frame", "#d6d2c1"], ["Steel", "#9da1a5"], ["Cast iron", "#5f6b77"], ["Pattern", "#c98a3c"], ["Sand", "#3f464c"], ["Section", "#d9432b"]],
    ask: "Bagaimana mould half dibuat?",
    intro: "Flask kosong berhenti di mesin, pasir jatuh dari hopper, lalu press table menekan pasir ke squeeze head. Cope: pattern di table masuk dari bawah, 24 squeeze foot menekan muka atas. Drag: pattern plate di bawah squeeze foot, cavity-nya di muka atas. Cope dan drag dibuat bergantian.",
    aria: "Animasi 3D mesin Mould M/C: flask drag beroda di rail dan cope di roller, press table dengan pattern, filling frame, hopper pasir, dan squeeze head",
    note: "Dipercepat: 16 detik per setengah flask, takt aktual 48 detik. Ukuran diperkirakan dari foto." }),
  fclosing: animDlg("fclosing", { title: "F/Closing",
    legend: [["Frame", "#d6d2c1"], ["Steel", "#9da1a5"], ["Lift arm", "#e98a4f"], ["Sand", "#3f464c"], ["Core", "#ae7c4b"], ["Section", "#d9432b"]],
    ask: "Bagaimana cope dan drag menjadi satu mould?",
    intro: "Cope datang lebih dulu, sudah dibalik di C/S Jig (cavity di bawah, pouring cup di atas). Clamp menjepit bush di kedua sisinya lalu lift arm mengangkatnya. Drag berisi core masuk di bawahnya, cope diturunkan lewat guide pin, dan closed mould dibawa transfer car.",
    aria: "Animasi 3D mesin F/Closing: roller line, lift arm dengan bush clamp, cope, drag berisi core, dan transfer car",
    note: "Dipercepat: 16 detik per closed mould. Ukuran dan waktu diperkirakan dari video." }),
  pouringcup: animDlg("pouringcup", { title: "Pouring cup",
    legend: [["Frame", "#d6d2c1"], ["Steel", "#9da1a5"], ["Motor", "#2f6fb5"], ["Sand", "#3f464c"], ["Section", "#d9432b"]],
    ask: "Bagaimana pouring cup dibuat di cope?",
    intro: "Cope datang dari Mould M/C dan berhenti di bawah ram. Box cutter ditekan turun di pojok sisi operator dan memotong pouring cup kotak di muka atas cope; blok pasirnya ikut naik lalu dihisap ke bin. Drag (cavity sudah di atas) lewat tanpa dipotong.",
    aria: "Animasi 3D stasiun Pouring cup: flask di roller, ram dengan box cutter dari atas, suction hood, chip duct, dan bin",
    note: "Dipercepat: 16 detik per pasang flask. Stasiun ini belum difoto: bentuk, ukuran, dan waktu adalah perkiraan." }),
  drill: animDlg("drill", { title: "Drill",
    legend: [["Frame", "#d6d2c1"], ["Steel", "#9da1a5"], ["Motor", "#2f6fb5"], ["Sand", "#3f464c"], ["Section", "#d9432b"]],
    ask: "Bagaimana sprue hole dibuat di cope?",
    intro: "Cope dengan pouring cup berhenti di bawah spindle. Drill bit Ø48 mm turun lewat cup dan menembus pasir sampai runner di muka bawah; serpihannya dihisap ke bin. Satu pitch kemudian flipper membalik cope 180° supaya cavity-nya di atas. Drag lewat tanpa dibor.",
    aria: "Animasi 3D stasiun Drill: flask di roller, spindle dengan drill bit dari atas, suction hood, chip duct, bin, dan cope flipper",
    note: "Dipercepat: 16 detik per pasang flask. Stasiun ini belum difoto: bentuk, ukuran, dan waktu adalah perkiraan." }),
  scutter: animDlg("scutter", { title: "S/Cutter",
    legend: [["Frame", "#d6d2c1"], ["Steel", "#9da1a5"], ["Motor", "#2f6fb5"], ["Sand", "#3f464c"], ["Section", "#d9432b"]],
    ask: "Bagaimana excess sand di atas flask dibuang?",
    intro: "Cope (sudah dibalik di Drill) dan drag datang di roller dengan cavity di atas; pasir menonjol 18 mm di atas bibir flask. Cutter blade turun sampai 1 mm di atas bibir, lalu carriage menyapu dari belakang ke depan; excess sand jatuh ke chute dan bin.",
    aria: "Animasi 3D stasiun S/Cutter: flask di roller dengan cavity di atas, gantry dengan carriage dan cutter blade, sand chute, dan bin",
    note: "Dipercepat: 16 detik per pasang flask. Stasiun ini belum difoto: bentuk, ukuran, dan waktu adalah perkiraan." }),
  vcheck: animDlg("vcheck", { title: "V/Check",
    legend: [["Frame", "#d6d2c1"], ["Steel", "#9da1a5"], ["Hood", "#2a2e33"], ["Sand", "#3f464c"], ["Section", "#d9432b"]],
    ask: "Bagaimana cavity flask diperiksa?",
    intro: "Flask datang di atas roller dengan cavity di atas: drag sejak Mould M/C, cope sesudah dibalik di Drill. Di bawah lit hood, air gun di hanging hose meniup sisa pasir dari cavity; finishing tool siap di tool tray depan. Tanpa flip.",
    aria: "Animasi 3D stasiun V/Check: flask di atas roller, lit suction hood, air gun di hanging hose, dan tool tray",
    note: "Dipercepat: 16 detik per pasang flask. Hood, air gun, dan tool tray dari foto; ukuran dan waktu adalah perkiraan." }),
  csjig: animDlg("csjig", { title: "C/S Jig",
    legend: [["Frame", "#d6d2c1"], ["Setter", "#f5b52a"], ["Steel", "#9da1a5"], ["Sand", "#3f464c"], ["Core", "#ae7c4b"], ["Section", "#d9432b"]],
    ask: "Bagaimana core dipasang di drag?",
    intro: "Core set dirakit di core jig yang miring di sisi operator, lalu jig didatarkan. Gripper setter di frame kuning mengangkat core, membawanya ke atas drag di line, dan menurunkannya ke cavity. Satu pitch kemudian cope dibalik 180° supaya cavity-nya di bawah untuk F/Closing.",
    aria: "Animasi 3D stasiun C/S Jig: core jig dengan lever, frame kuning dengan carriage dan gripper setter, drag di rail, dan cope flipper",
    note: "Dipercepat: 16 detik per pasang flask. Jig, guard rail, dan frame kuning dari foto; ukuran dan waktu adalah perkiraan." }),
  pouring: animDlg("pouring", { title: "Pouring",
    legend: [["Frame", "#d6d2c1"], ["Ladle", "#8f8c87"], ["Pendant", "#e98a4f"], ["Molten iron", "#f7a21b"], ["Sand", "#3f464c"], ["Section", "#d9432b"]],
    ask: "Bagaimana molten iron dituang ke mould?",
    intro: "Closed mould dari F/Closing maju di pouring line. Ladle di hook chain hoist tergantung di samping flask; handwheel di belakangnya memiringkan ladle, hoist menurunkannya sejajar mould, lalu molten iron mengalir dari spout ke pouring cup dan mengisi cavity dari bawah.",
    aria: "Animasi 3D stasiun Pouring: closed mould di pouring line, chain hoist di monorail, ladle di bail dengan handwheel dan pendant, penutup samping flask, aliran molten iron ke pouring cup, dan hood",
    note: "Dipercepat: 16 detik per mould. Ladle, hoist, dan hood dari foto; di animasi line yang maju, di lapangan ladle digeser di monorail. Ukuran, sudut, dan waktu adalah perkiraan." }),
  barashi: animDlg("barashi", { title: "Barashi",
    legend: [["Frame", "#d6d2c1"], ["Lifter", "#f5b52a"], ["Gantry", "#e98a4f"], ["Casting", "#8d9297"], ["Sand", "#3f464c"], ["Section", "#d9432b"]],
    ask: "Bagaimana pasir dan casting dikeluarkan dari flask?",
    intro: "Punch hidrolik menekan blok pasir keluar lewat dasar drag ke vibrating grid. Pasir lolos lewat grid, casting dibawa keluar ke kiri. Gantry lalu mengangkat flask kosong ke line atas dan memisahkan cope dari drag di sana.",
    aria: "Animasi 3D Barashi: kolom flask, punch C-frame, vibrating grid, casting, gantry dengan lifter, dan line atas",
    note: "Dipercepat: 16 detik per flask. Letak sama dengan Pabrik 3D. Belum ada foto Barashi: punch-out dari atas dan pemisahan cope dari jawaban pengguna; grid, gantry, lifter, roller, dan cross chain disimpulkan. Ukuran dan waktu adalah perkiraan." }),
  tcar: animDlg("tcar", { title: "Transfer car",
    legend: [["Frame", "#d6d2c1"], ["Car", "#f5b52a"], ["Scissor", "#e98a4f"], ["Molten iron", "#f7a21b"], ["Sand", "#3f464c"], ["Section", "#d9432b"]],
    ask: "Bagaimana mould pindah dari pouring line ke cooling tunnel?",
    intro: "Puller menarik mould paling depan dari pouring line ke deck transfer car di dalam cage berjaring. Scissor lift menurunkannya ke kolong, kereta menyeberang di bawah walkway, deck naik, lalu pusher hidrolik mendorong mould ke cooling tunnel.",
    aria: "Animasi 3D transfer car: pouring line, cage berjaring dengan thermo holder, puller dan pusher di balik cover kuning, kolong dengan rail, transfer car dengan scissor lift dan deck, walkway grating, cooling line, dan cooling tunnel dengan lengan pengarah, pintu bernomor, dan lid",
    note: "Dipercepat: 16 detik per mould. Deck, locating post, dan pusher dari video; cage, cover kuning, dan cooling tunnel dari foto; jaring di celah pusher usulan untuk safety; scissor lift dan kolong disimpulkan. Ukuran dan waktu adalah perkiraan." }),
});
// kit anatomy untuk browser: dibungkus agar namanya tidak bentrok dengan app.js
const kitRaw = read("./vendor/anatomy/iso-kit.mjs");
const kitNames = [...kitRaw.matchAll(/^export (?:function|const|let|class) (\w+)/gm)].map((m) => m[1]);
const kitSrc = strip(kitRaw).replace(/<\/script/gi, "<\\/script"); // jangan menutup <script> halaman
// ikon garis (lucide, 18 px, stroke 1.5) dan swatch flask mini: tanda yang sama di KPI, daftar, dan peta
const svgIcon = (body) => `<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICON = {
  pause: svgIcon('<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>'),
  menu: svgIcon('<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>'),
  play: svgIcon('<path d="M6 3l14 9-14 9V3z"/>'),
  prev: svgIcon('<path d="M15 18l-6-6 6-6"/>'),
  next: svgIcon('<path d="M9 18l6-6-6-6"/>'),
  settings: svgIcon('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
  alert: svgIcon('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'),
  rotate: svgIcon('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
  legend: svgIcon('<rect x="3" y="4" width="6" height="6" rx="1.5"/><rect x="3" y="14" width="6" height="6" rx="1.5"/><path d="M13 7h8"/><path d="M13 17h8"/>'),
  close: svgIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  video: svgIcon('<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>'),
  cut: svgIcon('<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>'),
  gauge: svgIcon('<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>'),
  sound: svgIcon('<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/>').replace('class="icon"', 'class="icon an-on"'),
  mute: svgIcon('<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>').replace('class="icon"', 'class="icon an-off"'),
  top: svgIcon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>'),
  lidTutup: svgIcon('<path d="M3 10h18v9H3z"/><path d="M3 10V7h18v3"/><path d="M9 7V5h6v2"/>'),
  lidBuka: svgIcon('<path d="M3 12h18v8H3z"/><path d="M3 7l17-4"/><path d="M9.500 5.500 9 3.400l5-1.200.5 2.100"/>'),
  blueprint: svgIcon('<path d="M3 5h18v14H3z"/><path d="M3 10h7v9"/><path d="M14 5v5h7"/><path d="M14 15h3"/>'),
  pabrik: svgIcon('<path d="M3 21V9l6 4V9l6 4V4h4l1 17Z"/><path d="M3 21h18"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>'),
  iso: svgIcon('<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>'),
};
const MENU = [['data-view="top" aria-pressed="true"', "top", "Top view"], ['data-view="pabrik" aria-pressed="false"', "pabrik", "Pabrik 3D"], ["data-settings", "settings", "Pengaturan"]];
const SWATCH = (st) => `<svg class="sw" data-st="${st}" viewBox="0 0 24 22" width="24" height="22" aria-hidden="true"><rect class="sw-frame" x="1" y="1" width="22" height="20" rx="3"/><rect class="sw-sand" x="6" y="6" width="12" height="10" rx="1.5"/></svg>`;
const html = `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dashboard Management Flask Moulding</title>
<style>${k.ISO_CSS}
${read("./src/style.css")}</style></head>
<body class="iso" data-theme="light">
<header>
  <span></span>
  <h1><span class="brand" aria-hidden="true">${flask3d("flask3d brand-flask").replace('viewBox="0 0 360 290"', 'viewBox="66 56 228 208"')}</span>DASHBOARD MANAGEMENT FLASK MOULDING</h1>
  <div class="meta">
    <span class="date"><span class="date-long" data-date></span><span class="date-short" data-date-short></span></span>
    <time class="clock" data-clock></time>
    <label class="shift">Shift
      <select data-shift><option value="red">Red</option><option value="white">White</option></select>
    </label>
    <span class="pic">PIC <b data-pic></b></span>
  </div>
</header>
<main>
  <svg class="map" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Layout flask tampak atas">
    <g class="static"><g id="live"></g>${staticSvg}</g>
    <g id="cars"></g>
    <g id="flasks"></g>
    <g id="live-badge"></g>
    <g id="lots" aria-hidden="true"></g>
    <g id="callouts" aria-hidden="true"></g>
  </svg>
  <div class="stage">
    <section class="panel console" aria-label="Konsol pouring">
      <div class="hero">
        <span class="eyebrow">Pouring aktif · <span data-c-line></span></span>
        <b class="hero-num"><span data-c-count>00</span><small data-c-per></small></b>
        <span class="hero-sub" data-c-sub></span>
        <span class="hero-sub" data-c-rate></span>
      </div>
      <figure class="chart"><figcaption>Transfer car · posisi selama satu langkah</figcaption><svg data-chart-car viewBox="0 0 290 150" aria-hidden="true"></svg></figure>
      <figure class="chart"><figcaption>Siklus pengisian Line A → B</figcaption><svg data-chart-cycle viewBox="0 0 244 140" aria-hidden="true"></svg></figure>
    </section>
    <section class="panel control" aria-label="Skema dan isolasi subsistem">
      <figure class="schem"><figcaption>Skema alur 2D</figcaption><svg data-schem viewBox="0 0 ${W} ${H}" aria-hidden="true"></svg></figure>
      <div class="subsys"><div class="subsys-head"><span class="eyebrow">Isolasi subsistem</span><span class="toggles"><button type="button" class="panel-toggle" data-toggle="schem" data-label="skema alur 2D" aria-pressed="true">Skema 2D</button><button type="button" class="panel-toggle" data-toggle="isol" data-label="isolasi subsistem" aria-pressed="true">Isolasi</button></span></div>
        <div class="sub-grid">${[["A", "Line A"], ["B", "Line B"], ["T", "Line atas"], ["C", "Cooling"], ["K", "Barashi"], ["car", "Transfer car"], ["F", "Full out"], ["O", "Out line"]].map(([a, t]) => `<button type="button" data-sub-area="${a}" aria-pressed="false">${t}</button>`).join("")}</div>
      </div>
    </section>
  </div>
  <div class="pabrik" hidden><canvas role="img" aria-label="Pabrik 3D: seluruh line dan 88 flask, skala sebenarnya"></canvas><p data-pabrik-msg role="status" hidden></p>
    <div class="pb-tags" role="group" aria-label="Stasiun di pabrik"></div>
    <div class="pb-tip" aria-hidden="true" hidden></div>
    <section class="pb-panel" aria-label="Takt, tur, dan legenda">
      <div class="pb-stop" hidden><h3 aria-live="polite"><span data-pb-name></span> <small data-pb-no></small></h3><button type="button" data-tour="end" aria-label="Akhiri tur" title="Akhiri tur">${ICON.close}</button>
        <p data-pb-text></p><button type="button" data-tour="detail">Buka animasi proses${ICON.next}</button></div>
      <div class="pb-stop pb-biru" hidden><h3 aria-live="polite"><span data-biru-nama></span> <small data-biru-no></small></h3><button type="button" data-biru="tutup" aria-label="Tutup blueprint" title="Tutup blueprint">${ICON.close}</button>
        <p data-biru-teks></p><div class="pb-geser"><button type="button" data-biru="putar" aria-pressed="false" aria-label="Putar pembangunan" title="Putar atau jeda">${ICON.play}${ICON.pause}</button><input type="range" data-biru="geser" min="0" step="0.05" value="0" aria-label="Langkah pembangunan"></div></div>
      <div class="pb-bar"><div class="pb-takt"><b data-pb-line></b><span data-pb-left></span></div>
        <button type="button" data-tour="prev" aria-label="Stasiun sebelumnya" title="Stasiun sebelumnya">${ICON.prev}</button><button type="button" data-tour="play" aria-pressed="false" title="Tur pabrik">${ICON.play}${ICON.pause}<span>Tur pabrik</span></button><button type="button" data-tour="next" aria-label="Stasiun berikutnya" title="Stasiun berikutnya">${ICON.next}</button>
        <button type="button" data-biru="buka" aria-expanded="false" aria-label="Blueprint" title="Blueprint: denah, lalu pabrik terbangun">${ICON.blueprint}<span>Blueprint</span></button>
        <button type="button" data-lid aria-pressed="false" aria-label="Buka lid cooling area" title="Buka atau tutup lid cooling area">${ICON.lidTutup}${ICON.lidBuka}</button>
        <details class="pb-legend"><summary aria-label="Legenda" title="Legenda">${ICON.legend}</summary><ul>${[["#b9bcbe", "Flask di line, OK"], ["#f2462e", "NG (per cope / drag)"], ["#cbe0cb", "Full out (standby)"], ["#f4dba6", "Out line (perbaikan)"], ["#fcd34d", "Plat nomor: shoot ≥ 900"], ["#f87171", "Plat nomor: shoot ≥ 1000"], ["#143526", "Plat KOSONG: tanpa pasir (dandori)"], ["#9dbb9f", "Lantai: line yang sedang diisi"]].map(([k, t]) => `<li style="--c:${k}">${t}</li>`).join("")}</ul></details></div>
      <i class="pb-line" aria-hidden="true"><i data-pb-bar></i></i>
    </section></div>
  <p class="cam3d-hint" aria-hidden="true">Klik flask atau mesin: detail · Drag: putar kamera · Scroll / pinch: zoom · Shift + drag: geser</p>
  <div class="overlay">
  <nav class="kpis" aria-label="Ringkasan status flask">
    ${[["inline", "Inline"], ["ok", "OK"], ["ng", "NG"], ["fullout", "Full out"], ["outline", "Out line"]].map(([key, label]) =>
      `<button class="kpi" data-kpi="${key}" aria-describedby="sub-${key}">
      <span class="kpi-label">${SWATCH(key)}${label}</span>
      <b data-count="${key}">0</b>
      <span class="kpi-sub" id="sub-${key}" data-sub="${key}"></span>
      <span class="kpi-bar" aria-hidden="true"><i data-bar="${key}"></i></span>
    </button>`).join("\n    ")}
  </nav>
  <div class="tools">
    <div class="seg iso-seg"><button type="button" data-view="iso" aria-pressed="false">${ICON.iso}3D isometrik</button></div>
    <div class="seg cam" role="group" aria-label="Kamera">
      ${[["all", "Semua"], ["pour", "Pouring"], ["top", "Line atas"], ["cool", "Cooling"], ["st70", "St. Full out"]].map(([c, t]) => `<button type="button" data-cam="${c}" aria-pressed="${c === "all"}">${t}</button>`).join("")}
    </div>
    <button class="tool" data-play hidden></button>
    <button class="tool cam3d" data-cam3d-reset aria-label="Reset kamera 3D" title="Reset kamera 3D">${ICON.rotate}</button>
  </div>
  <!-- baris status di bawah tombol tampilan, rata kanan, supaya tidak menutupi flask di Line A -->
  <div class="tools">
    <a class="sync shikake" href="https://shikake.vercel.app" target="_blank" rel="noopener noreferrer" title="Buka Shikake: plan produksi dan line stop">Shikake ↗</a>
    <span class="sync line" data-line role="status" aria-live="polite"></span>
    <span class="line-ctl" data-line-ctl role="group" aria-label="Kontrol line pouring"></span>
    <span class="sync" data-sync role="status"></span>
  </div>
  <p class="warn" role="status" hidden>${ICON.alert}<span></span></p>
  </div>
  <nav class="menu" aria-label="Menu utama" data-open="false">
    <button type="button" class="menu-hub" aria-expanded="false" aria-controls="menu-ring" aria-label="Menu" title="Menu">${ICON.menu}${ICON.close}</button>
    <div class="menu-ring" id="menu-ring">
      ${MENU.map(([attr, icon, label], i) => { const a = (i - (MENU.length - 1) / 2) * 48 * Math.PI / 180, y = 102 * Math.sin(a); // ikon di tengah cincin (jari-jari 102), nama tepat di luar cincin (126)
        return `<button type="button" ${attr} style="--x:${(102 * Math.cos(a)).toFixed(1)}px;--y:${y.toFixed(1)}px;--l:${Math.sqrt(126 ** 2 - y ** 2).toFixed(1)}px;--i:${i}"><i>${ICON[icon]}</i><span>${label}</span></button>`; }).join("\n      ")}
    </div>
  </nav>
</main>

<dialog id="dlg-confirm" class="confirm" aria-labelledby="confirm-title"><form method="dialog">
  <header><h2 id="confirm-title"></h2></header>
  <p class="confirm-msg"></p>
  <footer><button value="no" class="secondary" data-confirm-no>Batal</button><button value="alt" class="secondary" data-confirm-alt hidden></button><button value="yes" class="primary" data-confirm-yes>Ya</button></footer>
</form></dialog>

<dialog id="dlg-list"><form method="dialog"><header><h2></h2><button aria-label="Tutup">${ICON.close}</button></header><div class="list"></div></form></dialog>

<dialog id="dlg-flask"><form method="dialog"><header><h2></h2><button aria-label="Tutup">${ICON.close}</button></header>
  <div class="detail"><div class="fig">${flask3d()}</div><dl></dl></div>
  <footer><div class="swap" data-swap></div><button type="button" class="primary" data-edit>Ubah</button></footer></form></dialog>

${ANIM_DLG().mould}

${ANIM_DLG().fclosing}
${ANIM_DLG().pouringcup}
${ANIM_DLG().drill}
${ANIM_DLG().scutter}
${ANIM_DLG().vcheck}
${ANIM_DLG().csjig}
${ANIM_DLG().pouring}
${ANIM_DLG().tcar}
${ANIM_DLG().barashi}

<dialog id="dlg-settings"><form method="dialog" class="settings"><header><h2>Pengaturan</h2><button aria-label="Tutup">${ICON.close}</button></header>
  <fieldset><legend>Ubah flask</legend>
    <label>Nomor flask <select name="no"></select></label>
    <p class="now"></p>
    <div class="row" role="radiogroup" aria-label="Status">
      <label><input type="radio" name="status" value="inline"> Inline</label>
      <label><input type="radio" name="status" value="fullout"> Full out</label>
      <label><input type="radio" name="status" value="outline"> Out line</label>
    </div>
    <label>Slot tujuan <select name="slot"></select></label>
    ${["drag", "cope"].map((k) => `<div class="row" role="radiogroup" aria-label="Kondisi ${k === "drag" ? "Drag" : "Cope"}">
      <span class="lbl">${k === "drag" ? "Drag" : "Cope"}</span>
      <label><input type="radio" name="${k}" value="OK"> OK</label>
      <label><input type="radio" name="${k}" value="NG"> NG</label>
    </div>`).join("\n    ")}
    <label>Shoot aktual <input type="number" name="shots" min="0" max="99999" step="1" inputmode="numeric"></label>
    <p class="err" role="alert"></p>
    <button type="button" class="primary" data-save>Simpan</button>
  </fieldset>
  <fieldset><legend>Shoot flask</legend>
    <p>1 shoot dihitung tiap flask keluar dari F/Closing masuk pouring. Batas 1000 shoot, peringatan mulai 900. Klik baris untuk mengisi shoot aktual di form di atas.</p>
    <div class="shots-box"><table class="shots-t"><thead><tr><th>Flask</th><th>Shoot</th><th>dari 1000</th></tr></thead><tbody data-shots></tbody></table></div>
  </fieldset>
  <fieldset><legend>Koneksi Shikake</legend>
    <p data-mode-text></p>
    <label data-cycle-row>Takt (detik) <input type="number" name="cycle" min="5" max="600" step="1" inputmode="numeric"></label>
    <div class="row"><button type="button" data-mode></button></div>
  </fieldset>
  <fieldset><legend>Data</legend>
    <div class="row">
      <button type="button" data-export>Export JSON</button>
      <label class="file">Import JSON <input type="file" accept="application/json" data-import hidden></label>
      <button type="button" class="danger" data-reset>Reset ke data awal</button>
    </div>
  </fieldset>
</form></dialog>

<!-- animasi proses 3D: three.js (vendor/three) dan model glb, baru dibaca saat popup animasi dibuka -->
<script type="text/plain" id="src-three">${packed("./vendor/three/three-anim.min.js")}</script>
<script type="text/plain" id="glb-mould">${packed("./asset/3d/mould-mc.glb")}</script>
<script type="text/plain" id="glb-fclosing">${packed("./asset/3d/f-closing.glb")}</script>
<script type="text/plain" id="glb-pouringcup">${packed("./asset/3d/pouring-cup.glb")}</script>
<script type="text/plain" id="glb-drill">${packed("./asset/3d/drill.glb")}</script>
<script type="text/plain" id="glb-scutter">${packed("./asset/3d/s-cutter.glb")}</script>
<script type="text/plain" id="glb-vcheck">${packed("./asset/3d/v-check.glb")}</script>
<script type="text/plain" id="glb-csjig">${packed("./asset/3d/c-s-jig.glb")}</script>
<script type="text/plain" id="glb-pouring">${packed("./asset/3d/pouring.glb")}</script>
<script type="text/plain" id="glb-tcar">${packed("./asset/3d/transfer-car.glb")}</script>
<script type="text/plain" id="glb-barashi">${packed("./asset/3d/barashi.glb")}</script>
<script type="text/plain" id="glb-pabrik">${packed("./asset/3d/pabrik.glb")}</script>
<script type="text/plain" id="glb-mesin">${packed("./asset/3d/pabrik-mesin.glb")}</script>
<script type="text/plain" id="glb-jauh">${packed("./asset/3d/pabrik-jauh.glb")}</script>
<script type="text/plain" id="glb-gedung">${packed("./asset/3d/pabrik-gedung.glb")}</script>
<script type="text/plain" id="wasm-pabrik">${packed("./asset/pabrik.wasm")}</script>
<!-- arsir dan butir pasir skema penampang, dipakai semua popup animasi (tidak di dalam dialog yang tertutup) -->
<svg class="an-defs" width="0" height="0" aria-hidden="true" style="position:absolute"><defs><pattern id="an-h" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="26" height="26" class="h0"/><path d="M0 0V26" class="h1"/></pattern>
<pattern id="an-g" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" class="g0"/><circle cx="9" cy="11" r="4"/><circle cx="29" cy="27" r="5"/><circle cx="31" cy="6" r="3"/><circle cx="13" cy="33" r="3"/></pattern></defs></svg>
<script>
const LAYOUT = ${JSON.stringify(layout)};
const G = ${JSON.stringify(G)};
const ICON = ${JSON.stringify(ICON)};
const SWATCH = ${SWATCH.toString()};
const FLASK3D = ${JSON.stringify(ISO3.flask)};
const CAR3D = ${JSON.stringify(ISO3.car)};
const KIT = (() => {
${kitSrc}
return { ${kitNames.join(", ")} };
})();
${strip(read("./src/iso3d.mjs"))}
${strip(read("./src/engine.mjs"))}
${strip(read("./src/shikake.mjs"))}
const ANIM3D = (() => {
${strip(read("./src/anim3d.mjs"))}
${strip(read("./src/anim-fclosing.mjs"))}
${strip(read("./src/anim-pouringcup.mjs"))}
${strip(read("./src/anim-drill.mjs"))}
${strip(read("./src/anim-scutter.mjs"))}
${strip(read("./src/anim-vcheck.mjs"))}
${strip(read("./src/anim-csjig.mjs"))}
${strip(read("./src/anim-pouring.mjs"))}
${strip(read("./src/anim-tcar.mjs"))}
${strip(read("./src/anim-barashi.mjs"))}
return { ${NEED}, openAnim3d, MESIN: { mould: MOULD, fclosing: FCLOSING, pouringcup: POURINGCUP, drill: DRILL, scutter: SCUTTER, vcheck: VCHECK, csjig: CSJIG, pouring: POURING, tcar: TCAR, barashi: BARASHI } };
})();
const PABRIK = (() => {
const { ${NEED} } = ANIM3D;
${strip(read("./src/pabrik-suasana.mjs"))}
${strip(read("./src/pabrik3d.mjs"))}
return { openPabrik, closePabrik, syncPabrik, camPabrik };
})();
${read("./src/app.js")}
</script>
</body></html>`;

writeFileSync(new URL("./index.html", import.meta.url), html);
console.log("wrote index.html", (html.length / 1024).toFixed(0) + " KB");
