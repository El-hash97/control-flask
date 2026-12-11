// Popup animasi stasiun Pouring cup (docs/plan-animasi-line.md): pisau kerucut berputar turun dari atas dan mengeruk
// cawan tuang di muka atas cope; drag hanya lewat. Kerangka popup, suara, dan panel ada di anim3d.mjs.
// Model: asset/3d/pouring-cup.glb dari asset/3d/pouring_cup.py. Stasiun ini belum punya foto: bentuk, ukuran, dan waktu perkiraan.
import { keyAt, clamp, put, svgPath, cueList } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di pouring_cup.py
export const PC = { pitch: 1.75, flaskH: 0.3, home: 0.5, app: 0.185, cut: 0.26, cupX: -0.43, cupD: 0.06, cupR0: 0.05, cupR1: 0.024, ductX: -0.64, binX: -0.5 };
export const KPC = {
  index: [[0, 0], [2, 1], [11.6, 1], [13.6, 2]],                   // line maju dua kali: cope masuk, lalu drag masuk (cope keluar ke Drill)
  spin: [[2.9, 0], [3.4, 1], [9.4, 1], [10.0, 0]],                 // 1 = putaran penuh
  lift: [[3.4, 0], [4.6, PC.app], [7.2, PC.cut], [7.8, PC.cut], [9.4, 0]], // turun cepat, lalu makan pelan sedalam cawan, lalu naik
};

export const ANIM_PC = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Flask beroda", "Cope dan drag datang dari Mould M/C bergantian di rel; cope lebih dulu.", "Line maju 1,75 m: cope masuk, cope bercawan keluar ke Drill.", 0, [2.6, 1.2, 2.9], [0.8, 0.1, 0], [-0.6, 0, 0]],
    [2.1, "Sensor cope", "Sensor membaca cope atau drag di stasiun.", "Cope terbaca: line berhenti, spindel boleh turun.", 0, [1.5, 0.55, 2.1], [0.3, 0.15, 0.6], [0, 0, 0.15]],
    [2.9, "Spindel turun", "Motor memutar pisau; kereta meluncur turun di kolom belakang.", "Pisau berputar, turun cepat sampai 15 mm di atas pasir.", 0, [0.6, 1.3, 1.8], [-0.43, 0.8, 0.1], [0, -0.15, 0]],
    [4.6, "Pisau kerucut", "Pisau berbentuk cawan mengeruk muka atas cope.", "Pisau makan pelan 60 mm ke dalam pasir.", 1, [0.1, 0.5, 1.1], [-0.43, 0.32, 0], [0, -0.03, -0.1]],
    [6.0, "Hisap serpihan", "Selubung di sekeliling pisau menghisap pasir kerukan lewat pipa ke bak.", "Serpihan pasir dihisap naik lewat pipa, jatuh ke bak di depan mesin.", 0, [-1.4, 0.6, 3.0], [-0.55, -0.1, 0.8], [0.2, 0, 0]],
    [7.4, "Cawan tuang", "Cawan Ø100 mm, dalam 60 mm, di muka belakang cope.", "Pisau naik; cawan tuang jadi di muka atas cope.", 1, [-0.1, 0.8, 0.95], [-0.43, 0.3, 0], [0, 0.05, 0]],
    [9.0, "Spindel naik", "Spindel kembali ke atas; pisau berhenti berputar.", "Spindel diam di atas, line boleh jalan.", 0, [0.9, 1.5, 1.6], [-0.45, 0.8, 0], [0, 0.1, 0]],
    [11.5, "Drag dilewati", "Sensor membaca drag: pisau tidak turun.", "Line maju: cope ke Drill, drag masuk dan lewat tanpa dikeruk.", 0, [1.4, 1.8, 2.6], [0.8, 0.1, 0], [-0.3, 0, 0]],
  ],
  wide: [[3.4, 2.0, 6.2], [-0.1, 0.2, 0]],
  icons: [
    '<path d="M3 5h18v9H3zM3 9.5h18"/><circle cx="7.5" cy="18" r="2"/><circle cx="16.5" cy="18" r="2"/>',
    '<path d="M2 9h5v6H2zM17 9h5v6h-5zM7 12h10"/>',
    '<path d="M12 3v9M8 3h8M9 9l3 3 3-3M4 17h16v4H4z"/>',
    '<path d="M3 14h18v6H3zM9 3l3 9 3-9z"/>',
    '<path d="M12 21V9M8 5h8l-4 4zM5 15l3 3M19 15l-3 3"/>',
    '<path d="M3 6h18v13H3zM8 6l2 6h4l2-6"/>',
    '<path d="M12 14V4M9 7l3-3 3 3M4 17h16v4H4z"/>',
    '<path d="M3 13h13v6H3zM16 8h6M19.5 5.5 22 8l-2.5 2.5M6 9V5M13 9V5"/>',
  ],
};

// sudut pisau = integral putaran. Kecepatan tampilan ±1,5 put/s (1400 rpm asli tampak diam di 60 fps), dibulatkan supaya
// satu siklus berputar kelipatan 120° (tiga tanda putaran) dan loop menyambung tanpa lompatan
const pcSpun = (t) => { let a = 0; for (let i = 0, h = t / 64; i < 64; i++) a += keyAt(KPC.spin, (i + 0.5) * h) * h; return a; };
const PC_TOOTH = (2 * Math.PI) / 3, PC_TOTAL = pcSpun(ANIM_PC.T), PC_W = (Math.round((PC_TOTAL * 3 * Math.PI) / PC_TOOTH) * PC_TOOTH) / PC_TOTAL;
export function pcPose(t) {
  const k = (n) => keyAt(KPC[n], t), lift = k("lift"), tip = PC.home - lift;
  return {
    index: k("index"), spin: k("spin"), lift, tip, turn: pcSpun(t) * PC_W,
    cup: t < KPC.lift[2][0] ? clamp((PC.flaskH - tip) / PC.cupD, 0, 1) : 1, // bagian cawan yang sudah dikeruk
    chips: t > 4.8 && t < 8.4 ? 1 : 0,                                  // serpihan jatuh ke bak selama dan sesaat sesudah mengeruk
  };
}

export function cuesPC(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    const [on, off] = [tl.spin[0], tl.spin.at(-1)];
    if (on) { add(on.start, "cart", off.end - on.start); add(off.end, "stop"); }
    for (const m of tl.lift) { add(m.start, "ram", m.end - m.start); add(m.end, "stop"); }
    for (const [a, b] of tl.chips) add(a, "sand", b - a);
  });
}

const pcNo = (i) => 41 + ((i % 40) + 40) % 40;

function pcBuild({ T3, use, pair, part, atEdge, paintAt, label, lamps, grains }) {
  for (const [n, k, from] of [
    ["floor", 0, [0, -0.3, 0]], ["rail", 0.12, [1.3, 0, 0]], ["bin", 0.3, [0, 0, 0.9]], ["post", 0.4], ["beam", 0.48],
    ["col", 0.56], ["duct", 0.62], ["sensor", 0.68, [0, 0, 0.8]], ["panel", 0.92, [0, 0, 0.9]],
  ]) use(`s_${n}`, part(k, from));
  const mast = part(1);
  use("s_mast", mast);
  const setLamps = lamps(mast, 0.9);

  // spindel naik-turun; pisau berputar di dalamnya
  const sp = new T3.Group(), cutter = new T3.Group();
  part(0.74).add(sp);
  sp.add(cutter);
  const spin = pair("spindle", sp, atEdge), knife = pair("cutter", cutter, atEdge);
  const beam = use("beam", part(0.7));
  const chips = grains(160);

  // setengah flask beroda; slot j ganjil = cope, genap = drag. Sumbat = isi cawan yang belum dikeruk
  const units = [-1, 0, 1, 2, 3, 4].map((j, i) => {
    const cope = j % 2 !== 0, g = new T3.Group();
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g);
    const sets = [pair("half", g, atEdge), pair(cope ? "sand_cope" : "sand_drag", g, atEdge)];
    const plug = cope ? pair("plug", g, atEdge) : null;
    const wheels = [-0.48, 0.48].flatMap((x) => [0.465, -0.465].map((z) => { const w = use("wheel", g, x, -0.06, z, atEdge); if (z < 0) w.rotation.y = Math.PI; return w; }));
    return { j, g, sets, plug, wheels, ...label(g) };
  });

  function apply(s, { t, cycle, section }) {
    const P = PC.pitch;
    for (const u of units) {
      const x = (u.j - s.index) * P, cut = section && Math.abs(x) < 0.05;
      u.g.position.x = x;
      for (const [a, b] of u.sets) { a.visible = !cut; b.visible = cut; }
      if (u.plug) {
        const p = u.j < 1 ? 1 : u.j > 1 ? 0 : s.cup; // cope yang sudah lewat: cawan jadi; yang belum: utuh
        for (const o of u.plug) o.position.y = -p * PC.cupD;
        u.plug[0].visible = !cut && p < 1; u.plug[1].visible = cut && p < 1;
      }
      u.wheels.forEach((w, i) => { w.visible = !(cut && i % 2 === 0); w.rotation.z = (i % 2 ? -1 : 1) * (s.index * P) / 0.06; });
      u.label.visible = !cut;
      u.setNo(pcNo(2 * cycle + u.j));
      u.lm.opacity = paintAt(x);
    }
    sp.position.set(PC.cupX, s.tip, 0);
    cutter.rotation.y = s.turn;
    for (const p of [spin, knife]) { p[0].visible = !section; p[1].visible = section; }
    beam.visible = Math.abs(s.index - Math.round(s.index)) < 1e-4;
    chips(s.chips, t, PC.ductX, 0.07, 0.07, -0.6, -0.72, false, 1);
    setLamps([s.index % 1 > 1e-4, s.lift > 1e-4, s.spin > 0.5]);
  }
  const anchor = (i, s, section) => [
    () => [(1 - Math.min(s.index, 1)) * PC.pitch + 0.48, -0.06, 0.5], () => [0.4, 0.15, 0.78],
    () => [PC.cupX, s.tip + 0.64, 0.1], () => [PC.cupX, s.tip + 0.03, section ? 0 : 0.06],
    () => [PC.ductX, 0.8, 0.04], () => [PC.cupX + 0.05, PC.flaskH, section ? 0 : 0.1],
    () => [PC.cupX, s.tip + 0.4, 0.1], () => [(2 - s.index) * PC.pitch + 0.48, -0.06, 0.5],
  ][i]();
  return { apply, anchor, name: (cycle) => `FLASK ${pcNo(2 * cycle + 1)}` };
}

// skema penampang y=0 dilihat dari depan (mm, y ke bawah = -z): flask di rel, spindel turun dari atas
function pcPanel(data) {
  const A = ANIM_PC, { P, both, rect } = svgPath, mm = (v) => v * 1000;
  const x0 = mm(PC.cupX), r0 = mm(PC.cupR0), r1 = mm(PC.cupR1), d = mm(PC.cupD), H = mm(PC.flaskH), dx = mm(PC.ductX);
  const wall = both([[500, 0], [600, 0], [600, 26], [530, 26], [530, 268], [640, 268], [640, 252], [780, 252], [780, 282], [650, 282], [650, 300], [500, 300]]);
  const sand = ([top, bot]) => P([...top, ...[...bot].reverse()].map(([x, z]) => [x, z ?? 0]));
  const unit = (n, cope) => `<g data-g="${n}"><path class="an-sand" d="${sand(cope ? data.cope : data.drag)}"/>${cope ? `<path class="an-sand" data-g="${n}p"/>` : ""}<path class="an-hatch" d="${wall}"/>
    ${[-480, 480].map((x) => `<circle class="an-st" cx="${x}" cy="60" r="60"/>`).join("")}</g>`;
  const knife = P([[-23, 1], [23, 1], [49, 61], [-49, 61]]) + P(rect(-22, 22, 61, 132)) + P(rect(-40, 40, 132, 162));
  const body = [[-90, -82, 70, 170], [82, 90, 70, 170], [-90, -54, 170, 180], [54, 90, 170, 180], [-55, 55, 180, 262], [-75, 75, 262, 522], [-95, 95, 522, 762], [-172, -90, 105, 145]].map((r) => P(rect(...r))).join("");
  const svg = `<svg viewBox="-1250 -1600 2500 1800" role="img" aria-label="Penampang tengah stasiun Pouring cup: flask di rel, spindel dengan pisau kerucut turun dari atas mengeruk cawan tuang di muka atas cope">
    <path class="an-axis" d="M${x0} -1600V200"/>
    <path class="an-bl" d="M-1250 120H1250"/>
    <path class="an-hid" d="${P(rect(x0 - 85, x0 + 85, 700, 1400))}${P(rect(dx - 36, dx + 36, 330, 1340))}"/>
    <path class="an-hatch" d="${P(rect(x0 - 90, x0 + 90, 1400, 1530))}"/>
    ${unit("a", true)}${unit("b", false)}${unit("c", true)}${unit("d", false)}
    <path class="an-fall" data-g="fall"/>
    <g data-g="sp"><path class="an-ch" d="${knife}"/><path class="an-hatch" d="${body}"/></g>
    <g data-g="dim" class="an-dim"><path data-g="dimp"/><text data-g="dimt" x="${x0 + 140}"></text></g>
    <g class="an-lab"><text x="1230" y="-330" data-g="lab">COPE</text></g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["a", "b", "c", "d", "ap", "cp", "fall", "sp", "dim", "dimp", "dimt", "lab"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const tr = (el, x, y) => el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    const r = (z) => r1 + ((r0 - r1) * (z - (H - d))) / d;
    g.ap.style.display = "none"; // cope slot a sudah bercawan
    return (s, t) => {
      // slot a..d = j -1..2 (cope, drag, cope, drag); cope slot c yang dikeruk siklus ini
      ["a", "b", "c", "d"].forEach((n, i) => tr(g[n], (i - 1 - s.index) * 1750, 0));
      const c = s.cup * d, top = H - c;
      g.cp.style.display = s.cup < 1 ? "" : "none";
      if (s.cup < 1) g.cp.setAttribute("d", P([[x0 - r1, H - d], [x0 + r1, H - d], [x0 + r(top), top], [x0 - r(top), top]]));
      const tip = mm(s.tip);
      tr(g.sp, x0, -tip);
      g.fall.style.display = s.chips ? "" : "none";
      if (s.chips) { g.fall.setAttribute("d", `M${x0 - 130} ${-(tip + 125)}H${dx}V-1340`); g.fall.style.strokeDashoffset = (t * 700).toFixed(0); }
      const j = Math.round(s.index), here = Math.abs(s.index - j) < 1e-3;
      g.lab.style.display = here ? "" : "none";
      put(g.lab, j % 2 ? "COPE" : "DRAG"); // di stasiun: slot j = index, ganjil = cope
      const show = s.cup > 0.01 && Math.abs(s.index - 1) < 1e-3;
      g.dim.style.display = show ? "" : "none";
      if (show) {
        g.dimp.setAttribute("d", `M${x0 + 70} ${-H}H${x0 + 130}M${x0 + 70} ${-top}H${x0 + 130}M${x0 + 100} ${-H}V${-top}`);
        g.dimt.setAttribute("y", (-(H + top) / 2 + 22).toFixed(1));
        put(g.dimt, `${Math.round(c)} mm`);
      }
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Pisau Z", "mm", 240, 500, 0, (s) => s.tip * 1000], ["Langkah", "mm", 0, 260, 0, (s) => s.lift * 1000], ["Putaran", "rpm", 0, 1400, 0, (s) => s.spin * 1400],
      ["Cawan", "mm", 0, 60, 0, (s) => s.cup * 60], ["Line X", "mm", 0, 3500, 0, (s) => s.index * 1750], ["Waktu", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line", KPC.index, 0, 2], ["Putar", KPC.spin, 0, 1], ["Spindel", KPC.lift, 0, PC.cut]],
    lamps: [["Line", (s) => s.index % 1 > 1e-4], ["Cope", (s) => Math.abs(s.index - 1) < 1e-4], ["Putar", (s) => s.spin > 0.5], ["Hisap", (s) => s.chips > 0]],
    sec: { svg, init },
  };
}

export const POURINGCUP = { A: ANIM_PC, pose: pcPose, file: "pouring-cup", glb: "glb-pouringcup", data: "half", cues: cuesPC, build: pcBuild, panel: pcPanel,
  watch: { moving: ["index", "spin", "lift"], flags: ["chips"] } };
