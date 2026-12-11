// Popup animasi stasiun Drill (docs/plan-animasi-line.md): bor turun dari atas dan membuat lubang sprue di cope, dari dasar
// cawan tuang tembus ke saluran di muka bawah; drag hanya lewat. Kerangka popup, suara, dan panel ada di anim3d.mjs.
// Model: asset/3d/drill.glb dari asset/3d/drill.py. Stasiun ini belum punya foto: bentuk, ukuran, dan waktu perkiraan.
import { keyAt, clamp, put, svgPath, cueList } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di drill.py
export const DR = { pitch: 1.75, flaskH: 0.3, home: 0.52, app: 0.265, cut: 0.49, cupX: -0.43, cupD: 0.06, runnerZ: 0.04, sprueR: 0.024, ductX: -0.64, binX: -0.5 };
const DR_TOP = DR.flaskH - DR.cupD, DR_LEN = DR_TOP - DR.runnerZ; // sprue dari dasar cawan ke atap saluran
export const KDR = {
  index: [[0, 0], [2, 1], [11.6, 1], [13.6, 2]],                   // line maju dua kali: cope masuk, lalu drag masuk (cope keluar ke S/Cutter)
  spin: [[2.6, 0], [3.0, 1], [9.6, 1], [10.0, 0]],                 // 1 = putaran penuh
  lift: [[3.0, 0], [4.2, DR.app], [7.6, DR.cut], [7.9, DR.cut], [9.6, 0]], // turun cepat ke dalam cawan, makan sampai tembus, lalu naik
};

export const ANIM_DR = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Flask beroda", "Cope bercawan dari Pouring cup dan drag bergantian di rel; cope lebih dulu.", "Line maju 1,75 m: cope masuk, cope bersprue keluar ke S/Cutter.", 0, [2.6, 1.3, 2.9], [0.8, 0.15, 0], [-0.6, 0, 0]],
    [2.0, "Sensor cope", "Sensor membaca cope atau drag di stasiun.", "Cope terbaca: line berhenti, bor boleh turun.", 0, [1.5, 0.55, 2.1], [0.3, 0.15, 0.6], [0, 0, 0.15]],
    [2.9, "Spindel turun", "Motor memutar bor; kereta meluncur turun di kolom belakang.", "Bor berputar, turun cepat masuk ke cawan sampai 15 mm di atas dasarnya.", 0, [0.7, 1.5, 1.9], [-0.43, 0.9, 0.1], [0, -0.2, 0]],
    [4.2, "Mata bor", "Bor Ø48 mm menembus pasir dari dasar cawan ke saluran di muka bawah cope.", "Bor makan pelan 200 mm sampai tembus saluran.", 1, [0.15, 0.35, 1.15], [-0.43, 0.17, 0], [0, -0.04, -0.1]],
    [6.0, "Hisap serpihan", "Selubung di atas bor menghisap pasir yang naik lewat alur, lalu lewat pipa ke bak.", "Serpihan pasir dihisap naik lewat pipa, jatuh ke bak di depan mesin.", 0, [-1.4, 0.6, 3.0], [-0.55, -0.1, 0.8], [0.2, 0, 0]],
    [7.9, "Lubang sprue", "Sprue Ø48 mm, panjang 200 mm: cawan kini tersambung ke saluran.", "Bor naik; sprue tembus dari cawan ke saluran.", 1, [-0.1, 0.6, 1.0], [-0.43, 0.17, 0], [0, 0.05, 0]],
    [9.6, "Spindel naik", "Putaran berhenti; spindel diam di atas.", "Spindel diam di atas, line boleh jalan.", 0, [0.9, 1.7, 1.7], [-0.45, 0.95, 0], [0, 0.1, 0]],
    [11.5, "Drag dilewati", "Sensor membaca drag: bor tidak turun.", "Line maju: cope ke S/Cutter, drag masuk dan lewat tanpa dibor.", 0, [1.4, 1.8, 2.6], [0.8, 0.1, 0], [-0.3, 0, 0]],
  ],
  wide: [[3.4, 2.2, 6.4], [-0.1, 0.3, 0]],
  icons: [
    '<path d="M3 5h18v9H3zM3 9.5h18"/><circle cx="7.5" cy="18" r="2"/><circle cx="16.5" cy="18" r="2"/>',
    '<path d="M2 9h5v6H2zM17 9h5v6h-5zM7 12h10"/>',
    '<path d="M12 3v9M8 3h8M9 9l3 3 3-3M4 17h16v4H4z"/>',
    '<path d="M3 4h18v5H3zM12 9v12M9 12l3 2 3-2M9 16l3 2 3-2"/>',
    '<path d="M12 21V9M8 5h8l-4 4zM5 15l3 3M19 15l-3 3"/>',
    '<path d="M3 5h18v14H3zM8 5l2 4v10M16 5l-2 4v10"/>',
    '<path d="M12 14V4M9 7l3-3 3 3M4 17h16v4H4z"/>',
    '<path d="M3 13h13v6H3zM16 8h6M19.5 5.5 22 8l-2.5 2.5M6 9V5M13 9V5"/>',
  ],
};

// sudut bor = integral putaran, dibulatkan supaya satu siklus berputar kelipatan 120° (tiga tanda di cekam) dan loop menyambung
const drSpun = (t) => { let a = 0; for (let i = 0, h = t / 64; i < 64; i++) a += keyAt(KDR.spin, (i + 0.5) * h) * h; return a; };
const DR_TOOTH = (2 * Math.PI) / 3, DR_TOTAL = drSpun(ANIM_DR.T), DR_W = (Math.round((DR_TOTAL * 3 * Math.PI) / DR_TOOTH) * DR_TOOTH) / DR_TOTAL;
export function drPose(t) {
  const k = (n) => keyAt(KDR[n], t), lift = k("lift"), tip = DR.home - lift;
  return {
    index: k("index"), spin: k("spin"), lift, tip, turn: drSpun(t) * DR_W,
    hole: t < KDR.lift[2][0] ? clamp((DR_TOP - tip) / DR_LEN, 0, 1) : 1, // bagian sprue yang sudah dibor
    chips: t > 4.4 && t < 8.6 ? 1 : 0,                                 // serpihan jatuh ke bak selama dan sesaat sesudah mengebor
  };
}

export function cuesDR(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    const [on, off] = [tl.spin[0], tl.spin.at(-1)];
    if (on) { add(on.start, "cart", off.end - on.start); add(off.end, "stop"); }
    for (const m of tl.lift) { add(m.start, "ram", m.end - m.start); add(m.end, "stop"); }
    for (const [a, b] of tl.chips) add(a, "sand", b - a);
  });
}

const drNo = (i) => 41 + ((i % 40) + 40) % 40;

function drBuild({ T3, use, pair, part, atEdge, paintAt, label, lamps, grains }) {
  for (const [n, k, from] of [
    ["floor", 0, [0, -0.3, 0]], ["rail", 0.12, [1.3, 0, 0]], ["bin", 0.3, [0, 0, 0.9]], ["post", 0.4], ["beam", 0.48],
    ["col", 0.56], ["duct", 0.62], ["sensor", 0.68, [0, 0, 0.8]], ["panel", 0.92, [0, 0, 0.9]],
  ]) use(`s_${n}`, part(k, from));
  const mast = part(1);
  use("s_mast", mast);
  const setLamps = lamps(mast, 0.9);

  // spindel naik-turun; mata bor berputar di dalamnya
  const sp = new T3.Group(), bit = new T3.Group();
  part(0.74).add(sp);
  sp.add(bit);
  const spin = pair("spindle", sp, atEdge), drill = pair("cutter", bit, atEdge);
  const beam = use("beam", part(0.7));
  const chips = grains(160);

  // setengah flask beroda; slot j ganjil = cope, genap = drag. Sumbat = isi sprue yang belum dibor
  const units = [-1, 0, 1, 2, 3, 4].map((j, i) => {
    const cope = j % 2 !== 0, g = new T3.Group();
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g);
    const sets = [pair("half", g, atEdge), pair(cope ? "sand_cope" : "sand_drag", g, atEdge)];
    const plug = cope ? pair("plug", g, atEdge) : null;
    const wheels = [-0.48, 0.48].flatMap((x) => [0.465, -0.465].map((z) => { const w = use("wheel", g, x, -0.06, z, atEdge); if (z < 0) w.rotation.y = Math.PI; return w; }));
    return { j, g, sets, plug, wheels, ...label(g) };
  });

  function apply(s, { t, cycle, section }) {
    const P = DR.pitch;
    for (const u of units) {
      const x = (u.j - s.index) * P, cut = section && Math.abs(x) < 0.05;
      u.g.position.x = x;
      for (const [a, b] of u.sets) { a.visible = !cut; b.visible = cut; }
      if (u.plug) {
        const p = u.j < 1 ? 1 : u.j > 1 ? 0 : s.hole; // cope yang sudah lewat: sprue jadi; yang belum: utuh
        for (const o of u.plug) { o.scale.y = Math.max(1 - p, 1e-3); o.position.y = DR.runnerZ * p; } // sisa sumbat: dari atap saluran sampai ujung bor
        u.plug[0].visible = !cut && p < 1; u.plug[1].visible = cut && p < 1;
      }
      u.wheels.forEach((w, i) => { w.visible = !(cut && i % 2 === 0); w.rotation.z = (i % 2 ? -1 : 1) * (s.index * P) / 0.06; });
      u.label.visible = !cut;
      u.setNo(drNo(2 * cycle + u.j));
      u.lm.opacity = paintAt(x);
    }
    sp.position.set(DR.cupX, s.tip, 0);
    bit.rotation.y = s.turn;
    for (const p of [spin, drill]) { p[0].visible = !section; p[1].visible = section; }
    beam.visible = Math.abs(s.index - Math.round(s.index)) < 1e-4;
    chips(s.chips, t, DR.ductX, 0.07, 0.07, -0.6, -0.72, false, 1);
    setLamps([s.index % 1 > 1e-4, s.lift > 1e-4, s.spin > 0.5]);
  }
  const anchor = (i, s, section) => [
    () => [(1 - Math.min(s.index, 1)) * DR.pitch + 0.48, -0.06, 0.5], () => [0.4, 0.15, 0.78],
    () => [DR.cupX, s.tip + 0.85, 0.1], () => [DR.cupX, Math.max(s.tip, DR.runnerZ) + 0.05, section ? 0 : 0.06],
    () => [DR.ductX, 1.0, 0.04], () => [DR.cupX, 0.14, section ? 0 : 0.1],
    () => [DR.cupX, s.tip + 0.6, 0.1], () => [(2 - s.index) * DR.pitch + 0.48, -0.06, 0.5],
  ][i]();
  return { apply, anchor, name: (cycle) => `FLASK ${drNo(2 * cycle + 1)}` };
}

// skema penampang y=0 dilihat dari depan (mm, y ke bawah = -z): flask di rel, bor turun dari atas lewat cawan ke saluran
function drPanel(data) {
  const A = ANIM_DR, { P, both, rect } = svgPath, mm = (v) => v * 1000;
  const x0 = mm(DR.cupX), r = mm(DR.sprueR), top = mm(DR_TOP), bot = mm(DR.runnerZ), dx = mm(DR.ductX);
  const wall = both([[500, 0], [600, 0], [600, 26], [530, 26], [530, 268], [640, 268], [640, 252], [780, 252], [780, 282], [650, 282], [650, 300], [500, 300]]);
  const sand = ([t, b]) => P([...t, ...[...b].reverse()].map(([x, z]) => [x, z ?? 0]));
  const unit = (n, cope) => `<g data-g="${n}"><path class="an-sand" d="${sand(cope ? data.cope : data.drag)}"/>${cope ? `<path class="an-wh" style="stroke:none" data-g="${n}v"/><path data-g="${n}e" style="fill:none"/>` : ""}<path class="an-hatch" d="${wall}"/>
    ${[-480, 480].map((x) => `<circle class="an-st" cx="${x}" cy="60" r="60"/>`).join("")}</g>`;
  const bit = P([[-23.5, 14], [0, 0], [23.5, 14], [23.5, 290], [-23.5, 290]]) + P(rect(-40, 40, 290, 370));
  const body = [[-90, -82, 300, 400], [82, 90, 300, 400], [-90, -55, 400, 410], [55, 90, 400, 410], [-55, 55, 370, 470], [-75, 75, 470, 730], [-95, 95, 730, 970], [-172, -90, 335, 375]].map((q) => P(rect(...q))).join("");
  const svg = `<svg viewBox="-1250 -1900 2500 2100" role="img" aria-label="Penampang tengah stasiun Drill: flask di rel, bor turun dari atas lewat cawan tuang dan menembus pasir cope sampai saluran di muka bawah">
    <path class="an-axis" d="M${x0} -1900V200"/>
    <path class="an-bl" d="M-1250 120H1250"/>
    <path class="an-hid" d="${P(rect(x0 - 85, x0 + 85, 780, 1700))}${P(rect(dx - 36, dx + 36, 330, 1640))}"/>
    <path class="an-hatch" d="${P(rect(x0 - 90, x0 + 90, 1700, 1830))}"/>
    ${unit("a", true)}${unit("b", false)}${unit("c", true)}${unit("d", false)}
    <path class="an-fall" data-g="fall"/>
    <g data-g="sp"><path class="an-ch" d="${bit}"/><path class="an-hatch" d="${body}"/></g>
    <g data-g="dim" class="an-dim"><path data-g="dimp"/><text data-g="dimt" x="${x0 + 140}"></text></g>
    <g class="an-lab"><text x="1230" y="-330" data-g="lab">COPE</text></g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["a", "b", "c", "d", "av", "ae", "cv", "ce", "fall", "sp", "dim", "dimp", "dimt", "lab"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const tr = (el, x, y) => el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    const hole = (v, e, h) => { // sprue sedalam h dari dasar cawan: isian putih + dua dinding
      const z = top - h;
      v.setAttribute("d", h > 0.5 ? P(rect(x0 - r, x0 + r, z, top + 1)) : "");
      e.setAttribute("d", h > 0.5 ? `M${x0 - r} ${-top}V${-z}M${x0 + r} ${-top}V${-z}` : "");
    };
    hole(g.av, g.ae, top - bot + 1); // cope slot a sudah bersprue
    return (s, t) => {
      // slot a..d = j -1..2 (cope, drag, cope, drag); cope slot c yang dibor siklus ini
      ["a", "b", "c", "d"].forEach((n, i) => tr(g[n], (i - 1 - s.index) * 1750, 0));
      const h = s.hole * (top - bot);
      hole(g.cv, g.ce, s.hole < 1 ? h : top - bot + 1);
      const tip = mm(s.tip);
      tr(g.sp, x0, -tip);
      g.fall.style.display = s.chips ? "" : "none";
      if (s.chips) { g.fall.setAttribute("d", `M${x0 - 130} ${-(tip + 355)}H${dx}V-1640`); g.fall.style.strokeDashoffset = (t * 700).toFixed(0); }
      const j = Math.round(s.index), here = Math.abs(s.index - j) < 1e-3;
      g.lab.style.display = here ? "" : "none";
      put(g.lab, j % 2 ? "COPE" : "DRAG"); // di stasiun: slot j = index, ganjil = cope
      const show = s.hole > 0.01 && Math.abs(s.index - 1) < 1e-3;
      g.dim.style.display = show ? "" : "none";
      if (show) {
        g.dimp.setAttribute("d", `M${x0 + 70} ${-top}H${x0 + 130}M${x0 + 70} ${-(top - h)}H${x0 + 130}M${x0 + 100} ${-top}V${-(top - h)}`);
        g.dimt.setAttribute("y", (-(top - h / 2) + 22).toFixed(1));
        put(g.dimt, `${Math.round(h)} mm`);
      }
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Bor Z", "mm", 30, 520, 0, (s) => s.tip * 1000], ["Langkah", "mm", 0, 490, 0, (s) => s.lift * 1000], ["Putaran", "rpm", 0, 900, 0, (s) => s.spin * 900],
      ["Sprue", "mm", 0, 200, 0, (s) => s.hole * 200], ["Line X", "mm", 0, 3500, 0, (s) => s.index * 1750], ["Waktu", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line", KDR.index, 0, 2], ["Putar", KDR.spin, 0, 1], ["Spindel", KDR.lift, 0, DR.cut]],
    lamps: [["Line", (s) => s.index % 1 > 1e-4], ["Cope", (s) => Math.abs(s.index - 1) < 1e-4], ["Putar", (s) => s.spin > 0.5], ["Hisap", (s) => s.chips > 0]],
    sec: { svg, init },
  };
}

export const DRILL = { A: ANIM_DR, pose: drPose, file: "drill", glb: "glb-drill", data: "half", cues: cuesDR, build: drBuild, panel: drPanel,
  watch: { moving: ["index", "spin", "lift"], flags: ["chips"] } };
