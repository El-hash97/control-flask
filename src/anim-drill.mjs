// Popup animasi stasiun Drill (docs/plan-animasi-line.md): bor turun dari atas dan membuat lubang sprue di cope, dari dasar
// cawan tuang tembus ke saluran di muka bawah; satu pitch sesudahnya pembalik membalik cope 180° supaya rongganya di atas.
// Drag (rongga sudah di atas sejak Mould M/C) hanya lewat. Kerangka popup, suara, dan panel ada di anim3d.mjs.
// Model: asset/3d/drill.glb dari asset/3d/drill.py. Stasiun ini belum punya foto: bentuk, ukuran, dan waktu perkiraan.
import { keyAt, clamp, put, svgPath, cueList } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di drill.py
export const DR = { piv: 0.15, up: 0.7, jaw: 0.08, flipX: -1.75, pitch: 1.75, flaskH: 0.3, home: 0.52, app: 0.265, cut: 0.49, cupX: -0.43, cupY: -0.3, cupD: 0.06, runnerZ: 0.04, sprueR: 0.024, ductX: -0.64, binX: -0.5 };
const DR_TOP = DR.flaskH - DR.cupD, DR_LEN = DR_TOP - DR.runnerZ; // sprue dari dasar cawan ke atap saluran
export const KDR = {
  index: [[0, 0], [2, 1], [9.2, 1], [11.2, 2]],                    // line maju dua kali: cope masuk ke bor, lalu cope ke pembalik dan drag masuk
  spin: [[2.4, 0], [2.8, 1], [8.6, 1], [9.0, 0]],                  // 1 = putaran penuh
  lift: [[2.8, 0], [3.8, DR.app], [6.8, DR.cut], [7.1, DR.cut], [8.6, 0]], // turun cepat ke dalam cawan, makan sampai tembus, lalu naik
  jaw: [[0, 0], [11.4, 0], [11.8, 1], [14.5, 1], [14.9, 0]],       // pembalik: 1 = bantalan menjepit bos bush cope
  up: [[0, 0], [11.8, 0], [12.6, DR.up], [13.7, DR.up], [14.5, 0]], // angkat cope, lalu turunkan terbalik ke rol
  ang: [[0, 0], [12.6, 0], [13.7, Math.PI], [14.9, Math.PI], [16, 0]], // piringan kembali kosong sesudah penjepit lepas
};
const DR_REL = 14.5; // cope terbalik lepas dari pembalik

export const ANIM_DR = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Roller line", "Cope dengan pouring cup dan drag (cavity sudah di atas) bergantian di line; cope lebih dulu.", "Line maju 1,75 m: cope masuk ke drill.", 0, [2.6, 1.3, 2.9], [0.8, 0.15, 0], [-0.6, 0, 0]],
    [2.0, "Cope sensor", "Sensor membaca cope atau drag di stasiun.", "Cope terbaca: line berhenti, drill boleh turun.", 0, [1.5, 0.55, 2.1], [0.3, 0.15, 0.6], [0, 0, 0.15]],
    [2.7, "Spindle down", "Motor memutar drill; slide meluncur turun di column belakang.", "Drill berputar, turun cepat masuk ke pouring cup sampai 15 mm di atas dasarnya.", 0, [0.7, 1.5, 2.2], [-0.43, 0.9, 0.4], [0, -0.2, 0]],
    [3.8, "Drill bit", "Drill bit Ø48 mm menembus pasir dari dasar pouring cup ke runner di muka bawah cope.", "Drill makan pelan (feed) 200 mm sampai tembus runner.", 1, [0.15, 0.35, 1.45], [-0.43, 0.17, 0.3], [0, -0.04, -0.1]],
    [5.4, "Chip suction", "Suction hood di atas drill menghisap pasir yang naik lewat flute, lalu lewat duct ke bin.", "Serpihan pasir dihisap naik lewat duct, jatuh ke bin di depan mesin.", 0, [-1.4, 0.6, 3.0], [-0.55, -0.1, 0.8], [0.2, 0, 0]],
    [7.0, "Sprue hole", "Sprue Ø48 mm, panjang 200 mm: pouring cup kini tersambung ke runner. Spindle naik dan berhenti.", "Drill naik; sprue tembus dari pouring cup ke runner.", 1, [-0.1, 0.6, 1.3], [-0.43, 0.17, 0.3], [0, 0.05, 0]],
    [9.2, "Drag bypass", "Line maju: cope dengan sprue ke flipper; drag masuk dan lewat tanpa dibor.", "Line maju: cope ke flipper, drag lewat tanpa dibor.", 0, [0.6, 1.9, 3.2], [-0.9, 0.4, 0], [-0.3, 0, 0]],
    [11.4, "Flip 180°", "Clamp menjepit bush boss cope; cope diangkat 700 mm lalu diputar setengah putaran.", "Cope dijepit, naik, dan berputar 180°.", 0, [-1.2, 2.6, 1.6], [-1.75, 0.8, 0], [0.15, 0, 0.1]],
    [13.8, "Cavity up", "Cope turun ke roller: cavity kini di atas, pouring cup di muka bawah; siap ke S/Cutter.", "Cope di roller; clamp lepas, disc berputar kembali.", 0, [-0.9, 1.1, 1.5], [-1.75, 0.15, 0], [-0.15, 0, 0]],
  ],
  wide: [[2.2, 2.6, 6.8], [-0.8, 0.4, 0]],
  icons: [
    '<path d="M3 8h18v6H3z"/><circle cx="6" cy="18" r="1.6"/><circle cx="12" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/>',
    '<path d="M2 9h5v6H2zM17 9h5v6h-5zM7 12h10"/>',
    '<path d="M12 3v9M8 3h8M9 9l3 3 3-3M4 17h16v4H4z"/>',
    '<path d="M3 4h18v5H3zM12 9v12M9 12l3 2 3-2M9 16l3 2 3-2"/>',
    '<path d="M12 21V9M8 5h8l-4 4zM5 15l3 3M19 15l-3 3"/>',
    '<path d="M3 5h18v14H3zM8 5l2 4v10M16 5l-2 4v10"/>',
    '<path d="M3 13h13v6H3zM16 8h6M19.5 5.5 22 8l-2.5 2.5M6 9V5M13 9V5"/>',
    '<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/>',
    '<path d="M3 8h18v12H3zM8 8v5h8V8M6 4h12"/>',
  ],
};

// sudut bor = integral putaran, dibulatkan supaya satu siklus berputar kelipatan 120° (tiga tanda di cekam) dan loop menyambung
const drSpun = (t) => { let a = 0; for (let i = 0, h = t / 64; i < 64; i++) a += keyAt(KDR.spin, (i + 0.5) * h) * h; return a; };
const DR_TOOTH = (2 * Math.PI) / 3, DR_TOTAL = drSpun(ANIM_DR.T), DR_W = (Math.round((DR_TOTAL * 3 * Math.PI) / DR_TOOTH) * DR_TOOTH) / DR_TOTAL;
export function drPose(t) {
  const k = (n) => keyAt(KDR[n], t), lift = k("lift"), tip = DR.home - lift, up = k("up"), ang = k("ang"), hold = t <= DR_REL;
  return {
    index: k("index"), spin: k("spin"), lift, tip, turn: drSpun(t) * DR_W,
    jaw: k("jaw"), up, ang, fup: hold ? up : 0, fang: hold ? ang : Math.PI, // fup/fang = cope slot 1 (dibor siklus ini) di pembalik
    hole: t < KDR.lift[2][0] ? clamp((DR_TOP - tip) / DR_LEN, 0, 1) : 1, // bagian sprue yang sudah dibor
    chips: t > 4.0 && t < 7.4 ? 1 : 0,                                 // serpihan jatuh ke bak selama dan sesaat sesudah mengebor
  };
}

export function cuesDR(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    const [on, off] = [tl.spin[0], tl.spin.at(-1)];
    if (on) { add(on.start, "cart", off.end - on.start); add(off.end, "stop"); }
    for (const m of tl.lift) { add(m.start, "ram", m.end - m.start); add(m.end, "stop"); }
    for (const [a, b] of tl.chips) add(a, "sand", b - a);
    for (const m of tl.jaw) m.up ? add(m.end, "clamp") : add(m.start, "release");
    for (const m of tl.up) { add(m.start, "ram", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.ang) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
  });
}

const drNo = (i) => 41 + ((i % 40) + 40) % 40;

function drBuild({ T3, use, pair, wheels, part, atEdge, paintAt, label, lamps, grains }) {
  for (const [n, k, from] of [
    ["floor", 0, [0, -0.3, 0]], ["roll", 0.12, [1.3, 0, 0]], ["bin", 0.3, [0, 0, 0.9]], ["post", 0.4], ["beam", 0.48], ["rpost", 0.44], ["rcyl", 0.5, [0, 0.6, 0]],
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

  // pembalik di FLIP_X: pelat naik-turun (y = angkat), piringan berputar di sumbu bush; Blender putar +Y = three putar -Z
  const slide = new T3.Group(), rot = new T3.Group();
  part(0.8).add(slide);
  slide.position.x = DR.flipX;
  slide.add(rot);
  rot.position.y = DR.piv;
  use("slide", slide);
  use("spin", rot);
  const jaws = [use("jaw0", rot), use("jaw1", rot)];
  const chips = grains(160);

  // setengah flask di rol; slot j ganjil = cope, genap = drag. f = putaran balik (sumbu di z = piv + angkat), c = flask.
  // Sumbat = isi sprue yang belum dibor
  const units = [-1, 0, 1, 2, 3, 4].map((j, i) => {
    const cope = j % 2 !== 0, g = new T3.Group(), f = new T3.Group(), c = new T3.Group();
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g);
    g.add(f);
    f.add(c);
    c.position.y = -DR.piv;
    const sets = [pair("half", c, atEdge), pair(cope ? "sand_cope" : "sand_drag", c, atEdge)];
    const plug = cope ? pair("plug", c, atEdge) : null;
    return { j, cope, g, f, sets, plug, wh: cope ? null : wheels(c), ...label(c) }; // hanya drag beroda
  });

  function apply(s, { t, cycle, section }) {
    const P = DR.pitch;
    for (const u of units) {
      const x = (u.j - s.index) * P, cut = section && Math.abs(x) < 0.05;
      const [L, a] = !u.cope || u.j > 1 ? [0, 0] : u.j === 1 ? [s.fup, s.fang] : [0, Math.PI]; // cope yang sudah lewat pembalik: terbalik
      u.g.position.x = x;
      u.f.position.y = DR.piv + L;
      u.f.rotation.z = -a;
      for (const [a, b] of u.sets) { a.visible = !cut; b.visible = cut; }
      u.wh?.set(x, cut);
      if (u.plug) {
        const p = u.j < 1 ? 1 : u.j > 1 ? 0 : s.hole; // cope yang sudah lewat: sprue jadi; yang belum: utuh
        for (const o of u.plug) { o.scale.y = Math.max(1 - p, 1e-3); o.position.y = DR.runnerZ * p; } // sisa sumbat: dari atap saluran sampai ujung bor
        u.plug[0].visible = !cut && p < 1; u.plug[1].visible = cut && p < 1;
      }
      u.label.visible = !cut;
      u.setNo(drNo(2 * cycle + u.j));
      u.lm.opacity = paintAt(x);
    }
    sp.position.set(DR.cupX, s.tip, -DR.cupY);
    bit.rotation.y = s.turn;
    for (const p of [spin, drill]) { p[0].visible = !section; p[1].visible = section; }
    beam.visible = Math.abs(s.index - Math.round(s.index)) < 1e-4;
    chips(s.chips, t, DR.ductX, 0.07, 0.07, -0.6, -0.72, false, 1);
    slide.position.y = s.up;
    rot.rotation.z = -s.ang;
    jaws[0].position.z = (1 - s.jaw) * DR.jaw;
    jaws[1].position.z = -(1 - s.jaw) * DR.jaw;
    setLamps([s.index % 1 > 1e-4, s.spin > 0.5, s.jaw > 0.999]);
  }
  const anchor = (i, s, section) => [
    () => [1.175, 0, 0.4], () => [0.4, 0.15, 0.78],
    () => [DR.cupX, s.tip + 0.85, 0.4], () => [DR.cupX, Math.max(s.tip, DR.runnerZ) + 0.05, section ? 0.3 : 0.36],
    () => [DR.ductX, 1.0, 0.34], () => [DR.cupX, 0.14, section ? 0.3 : 0.4],
    () => [(2 - s.index) * DR.pitch, 0.32, 0.1], () => [DR.flipX, DR.piv + s.up + 0.16, 0.2], () => [DR.flipX, 0.2, 0.1],
  ][i]();
  return { apply, anchor, name: (cycle) => `FLASK ${drNo(2 * cycle + 1)}` };
}

// skema penampang y=0 dilihat dari depan (mm, y ke bawah = -z): flask di rol, bor turun dari atas lewat cawan ke saluran;
// pembalik di x=-1750 (di depan/belakang bidang ini: garis putus) membalik cope yang sudah dibor
function drPanel(data) {
  const A = ANIM_DR, { P, both, rect } = svgPath, mm = (v) => v * 1000;
  const x0 = mm(DR.cupX), r = mm(DR.sprueR), top = mm(DR_TOP), bot = mm(DR.runnerZ), dx = mm(DR.ductX);
  const wall = both([[500, 0], [600, 0], [600, 26], [530, 26], [530, 268], [640, 268], [640, 252], [780, 252], [780, 282], [650, 282], [650, 300], [500, 300]]);
  const sand = ([t, b]) => P([...t, ...[...b].reverse()].map(([x, z]) => [x, z ?? 0]));
  const unit = (n, cope) => `<g data-g="${n}"><path class="an-sand" d="${sand(cope ? data.cope : data.drag)}"/>${cope ? `<path class="an-wh" style="stroke:none" data-g="${n}v"/><path data-g="${n}e" style="fill:none"/>` : ""}<path class="an-hatch" d="${wall}"/></g>`;
  const rolls = Array.from({ length: 16 }, (_, i) => `<circle class="an-st" cx="${-2575 + 250 * i}" cy="52" r="50"/>`).join(""), fx = mm(DR.flipX), piv = mm(DR.piv);
  const bit = P([[-23.5, 14], [0, 0], [23.5, 14], [23.5, 290], [-23.5, 290]]) + P(rect(-40, 40, 290, 370));
  const body = [[-90, -82, 300, 400], [82, 90, 300, 400], [-90, -55, 400, 410], [55, 90, 400, 410], [-55, 55, 370, 470], [-75, 75, 470, 730], [-95, 95, 730, 970], [-172, -90, 335, 375]].map((q) => P(rect(...q))).join("");
  const svg = `<svg viewBox="-2650 -2050 3900 2350" role="img" aria-label="Penampang lewat pouring cup stasiun Drill: flask di line, drill turun dari atas lewat pouring cup dan menembus pasir cope sampai runner di muka bawah; satu pitch sesudahnya cope dibalik 180°">
    <path class="an-axis" d="M${x0} -2050V300"/>
    <path class="an-bl" d="M-2650 150H1250"/>${rolls}
    <path class="an-hid" d="${P(rect(fx - 630, fx - 490, -150, 2150))}${P(rect(fx + 490, fx + 630, -150, 2150))}${P(rect(fx - 50, fx + 50, 1200, 2100))}"/>
    <g data-g="sl"><path class="an-hid" d="${P(rect(-480, 480, piv - 260, piv + 260))}${P(rect(-28, 28, piv + 260, piv + 1160))}"/>
      <g data-g="rot"><circle class="an-hid" r="300"/><path class="an-hid" d="M-270 0H270M0 -270V270"/><circle class="an-ch" r="45"/></g></g>
    <path class="an-hid" d="${P(rect(x0 - 85, x0 + 85, 780, 1700))}${P(rect(dx - 36, dx + 36, 330, 1640))}"/>
    <path class="an-hatch" d="${P(rect(x0 - 90, x0 + 90, 1700, 1830))}"/>
    ${unit("a", true)}${unit("b", false)}${unit("c", true)}${unit("d", false)}
    <path class="an-fall" data-g="fall"/>
    <g data-g="sp"><path class="an-ch" d="${bit}"/><path class="an-hatch" d="${body}"/></g>
    <g data-g="dim" class="an-dim"><path data-g="dimp"/><text data-g="dimt" x="${x0 + 140}"></text></g>
    <g class="an-lab"><text x="1230" y="-330" data-g="lab">COPE</text></g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["a", "b", "c", "d", "av", "ae", "cv", "ce", "fall", "sp", "dim", "dimp", "dimt", "lab", "sl", "rot"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const tr = (el, x, y) => el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    const hole = (v, e, h) => { // sprue sedalam h dari dasar cawan: isian putih + dua dinding
      const z = top - h;
      v.setAttribute("d", h > 0.5 ? P(rect(x0 - r, x0 + r, z, top + 1)) : "");
      e.setAttribute("d", h > 0.5 ? `M${x0 - r} ${-top}V${-z}M${x0 + r} ${-top}V${-z}` : "");
    };
    hole(g.av, g.ae, top - bot + 1); // cope slot a sudah bersprue
    return (s, t) => {
      // slot a..d = j -1..2 (cope, drag, cope, drag); cope slot c yang dibor siklus ini
      ["a", "b", "c", "d"].forEach((n, i) => { // cope a (j=-1) sudah dibalik, cope c (j=1) dibalik siklus ini
        const [L, a] = i === 0 ? [0, Math.PI] : i === 2 ? [s.fup, s.fang] : [0, 0];
        g[n].setAttribute("transform", `translate(${((i - 1 - s.index) * 1750).toFixed(1)} ${(-(piv + L * 1000)).toFixed(1)}) rotate(${((a * 180) / Math.PI).toFixed(2)}) translate(0 ${piv})`);
      });
      g.sl.setAttribute("transform", `translate(${fx} ${(-s.up * 1000).toFixed(1)})`);
      g.rot.setAttribute("transform", `translate(0 ${-piv}) rotate(${((s.ang * 180) / Math.PI).toFixed(2)})`);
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
      ["Drill Z", "mm", 30, 520, 0, (s) => s.tip * 1000], ["Speed", "rpm", 0, 900, 0, (s) => s.spin * 900], ["Sprue", "mm", 0, 200, 0, (s) => s.hole * 200],
      ["Flip", "°", 0, 180, 0, (s) => (s.ang * 180) / Math.PI], ["Line X", "mm", 0, 3500, 0, (s) => s.index * 1750], ["Time", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line", KDR.index, 0, 2], ["Spindle", KDR.lift, 0, DR.cut], ["Flip", KDR.ang, 0, Math.PI]],
    lamps: [["Line", (s) => s.index % 1 > 1e-4], ["Spin", (s) => s.spin > 0.5], ["Suction", (s) => s.chips > 0], ["Flip", (s) => s.jaw > 0.999]],
    sec: { svg, init },
  };
}

export const DRILL = { A: ANIM_DR, pose: drPose, file: "drill", glb: "glb-drill", data: "half", cues: cuesDR, build: drBuild, panel: drPanel,
  watch: { moving: ["index", "spin", "lift", "jaw", "up", "ang"], flags: ["chips"] } };
