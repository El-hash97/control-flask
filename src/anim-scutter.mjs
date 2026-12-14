// Popup animasi stasiun S/Cutter (sand cutter, docs/plan-animasi-line.md): pisau datar selebar flask turun sampai 1 mm di atas
// bibir flask, lalu kereta menyapu dari belakang ke depan dan membuang pasir lebih ke talang dan bak. Cope (sudah dibalik di
// Drill) dan drag sama-sama dipotong di muka rongga, di atas rol. Kerangka popup, suara, dan panel ada di anim3d.mjs.
// Model: asset/3d/s-cutter.glb dari asset/3d/s_cutter.py. Stasiun ini belum punya foto: bentuk, ukuran, dan waktu perkiraan.
import { keyAt, clamp, put, svgPath, cueList } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di s_cutter.py; by = posisi Y pisau (Blender, + = belakang)
export const SC = { pitch: 1.75, flaskH: 0.3, cutZ: 0.301, excess: 0.018, lift: 0.15, by0: 0.46, by1: -0.47, sandY: 0.398, binX: 0 };
export const KSC = {
  index: [[0, 0], [2, 1], [8, 1], [10, 2]],                        // line maju dua kali: cope masuk, lalu drag masuk (cope keluar ke V/Check)
  lift: [[0, SC.lift], [2.6, SC.lift], [3.1, 0], [5.5, 0], [5.9, SC.lift], [10.4, SC.lift], [10.9, 0], [13.3, 0], [13.7, SC.lift]],
  by: [[0, SC.by0], [3.1, SC.by0], [5.5, SC.by1], [5.9, SC.by1], [7.3, SC.by0], [10.9, SC.by0], [13.3, SC.by1], [13.7, SC.by1], [15.1, SC.by0]],
};
const SC_A = KSC.by.slice(1, 3), SC_B = KSC.by.slice(5, 7); // sapuan cope dan sapuan drag (pisau turun)

export const ANIM_SC = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Roller line", "Cope (sudah dibalik di Drill) dan drag bergantian di line, cavity di atas; keduanya dipotong.", "Line maju 1,75 m: cope masuk, flask yang sudah rata keluar ke V/Check.", 0, [2.6, 1.3, 2.9], [0.8, 0.15, 0], [-0.6, 0, 0]],
    [1.9, "Flask sensor", "Sensor membaca flask di stasiun.", "Flask terbaca: line berhenti, blade boleh turun.", 0, [0.2, 0.45, 1.9], [0.7, 0.15, 0.75], [0, 0, 0.15]],
    [2.6, "Blade down", "Dua cylinder menurunkan cutter blade sampai 1 mm di atas bibir flask, di belakang pasir.", "Blade turun 150 mm di belakang pasir.", 0, [0.8, 1.4, 1.6], [0.2, 0.55, -0.3], [0, -0.1, 0]],
    [3.3, "Cutter blade", "Flat blade selebar flask menyapu dari belakang ke depan dan memotong excess sand 18 mm di sekeliling cavity.", "Carriage maju 930 mm; pasir di atas bibir flask terpotong.", 1, [0.9, 0.75, 1.5], [0, 0.32, -0.15], [-0.25, 0, 0]],
    [4.3, "Sand chute", "Excess sand terdorong jatuh dari tepi depan flask ke chute, lalu ke bin.", "Potongan pasir jatuh ke chute dan bin.", 0, [1.5, 0.6, 1.05], [0, 0.05, 0.7], [0, 0, 0.1]],
    [5.6, "Carriage return", "Blade naik; carriage kembali ke belakang di rail atas.", "Blade naik, carriage kembali ke belakang.", 0, [2.0, 1.8, 0.5], [0, 0.8, 0], [0, 0, 0.3]],
    [6.8, "Face flush", "Muka cavity kini rata dengan bibir flask; cavity dan runner tetap utuh.", "Muka pasir rata, sisa 1 mm di atas bibir flask.", 1, [-0.5, 0.9, 1.2], [0, 0.3, -0.05], [0.2, 0, 0]],
    [8.0, "Drag cut", "Line maju: drag masuk dan dipotong dengan gerak yang sama.", "Drag masuk dan dipotong sama seperti cope.", 0, [-1.6, 1.6, 2.6], [0.2, 0.3, 0], [0.4, 0, 0]],
  ],
  wide: [[3.4, 2.3, 6.4], [-0.1, 0.3, 0]],
  icons: [
    '<path d="M3 8h18v6H3z"/><circle cx="6" cy="18" r="1.6"/><circle cx="12" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/>',
    '<path d="M2 9h5v6H2zM17 9h5v6h-5zM7 12h10"/>',
    '<path d="M12 3v8M9 8l3 3 3-3M4 14h16v3H4zM3 20h18"/>',
    '<path d="M3 17h18M7 17V8M7 8h3M12 12h7M17 10l2 2-2 2"/>',
    '<path d="M4 6h6l10 12M7 9v2M8 13v2M12 14v2"/>',
    '<path d="M3 6h18M7 6v6M17 6v6M20 16H6M9 13l-3 3 3 3"/>',
    '<path d="M3 10h18v9H3zM6 10V7h12v3M9 14h6"/>',
    '<path d="M3 12h18v7H3zM6 8h12M12 3v5M9 6l3 2 3-2"/>',
  ],
};

// bagian pasir lebih yang sudah terbuang untuk bidang potong y=cut (pasir di y -sandY..sandY)
const scShaved = (cut) => clamp((SC.sandY - cut) / (2 * SC.sandY), 0, 1);
export function scPose(t) {
  const k = (n) => keyAt(KSC[n], t), index = k("index"), j = Math.round(index);
  const cutA = keyAt(SC_A, t), cutB = keyAt(SC_B, t); // bidang potong cope / drag siklus ini: ikut pisau saat menyapu
  const chips = [SC_A, SC_B].some(([[a], [b]]) => t > a + 1.2 && t < b + 0.5) ? 1 : 0; // pasir jatuh dari tepi depan
  return { index, lift: k("lift"), by: k("by"), cutA, cutB, shaved: j < 1 ? 1 : j > 2 ? 0 : scShaved(j === 1 ? cutA : cutB), chips };
}

export function cuesSC(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    for (const m of tl.by) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.lift) { add(m.start, "ram", m.end - m.start); add(m.end, "stop"); }
    for (const [a, b] of tl.chips) add(a, "sand", b - a);
  });
}

const scNo = (i) => 41 + ((i % 40) + 40) % 40;

function scBuild({ T3, use, pair, wheels, part, atEdge, edge, variant, paintAt, label, lamps, grains }) {
  for (const [n, k, from] of [
    ["floor", 0, [0, -0.3, 0]], ["roll", 0.12, [1.3, 0, 0]], ["bin", 0.3, [0, 0, 0.9]], ["chute", 0.36, [0, 0, 0.9]], ["post", 0.42], ["beam", 0.5],
    ["sensor", 0.6, [0, 0, 0.8]], ["panel", 0.92, [0, 0, 0.9]],
  ]) use(`s_${n}`, part(k, from));
  const mast = part(1);
  use("s_mast", mast);
  const setLamps = lamps(mast, 0.9);

  // kereta menyapu searah Y (three: z = -by); pisau naik-turun di dalamnya
  const car = new T3.Group(), blade = new T3.Group();
  part(0.7).add(car);
  car.add(blade);
  use("carriage", car);
  use("blade", blade);
  const beam = use("beam", part(0.66));
  const chips = grains(260);

  // setengah flask di rol; slot j ganjil = cope, genap = drag. Pasir lebih dipotong bidang yang ikut pisau (z + c >= 0 tersisa)
  const units = [-1, 0, 1, 2, 3, 4].map((j, i) => {
    const cope = j % 2 !== 0, g = new T3.Group(), plane = new T3.Plane(new T3.Vector3(0, 0, 1), SC.by0);
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g);
    const skinMat = variant({ clippingPlanes: [...edge, plane], clipShadows: true, side: T3.DoubleSide });
    const sets = [pair(cope ? "cope_half" : "half", g, atEdge), pair(cope ? "sand_cope" : "sand_drag", g, atEdge)];
    const skin = pair(cope ? "skin_cope" : "skin_drag", g, skinMat);
    return { j, g, sets, skin, plane, wh: cope ? null : wheels(g), ...label(g) }; // hanya drag beroda
  });

  function apply(s, { t, cycle, section }) {
    const P = SC.pitch;
    for (const u of units) {
      const x = (u.j - s.index) * P, cut = section && Math.abs(x) < 0.05;
      u.g.position.x = x;
      for (const [a, b] of u.sets) { a.visible = !cut; b.visible = cut; }
      u.wh?.set(x, cut);
      const c = u.j < 1 ? SC.by1 : u.j === 1 ? s.cutA : u.j === 2 ? s.cutB : SC.by0; // flask yang sudah lewat: rata; yang belum: utuh
      u.plane.constant = c;
      u.skin[0].visible = !cut && c > -SC.sandY; u.skin[1].visible = cut && c > -SC.sandY;
      u.label.visible = !cut;
      u.setNo(scNo(2 * cycle + u.j));
      u.lm.opacity = paintAt(x);
    }
    car.position.z = -s.by;
    blade.position.y = SC.cutZ + s.lift;
    beam.visible = Math.abs(s.index - Math.round(s.index)) < 1e-4;
    chips(s.chips, t, 0, 0.98, 0.04, SC.flaskH + SC.excess, 0.24, false, 0.52);
    setLamps([s.index % 1 > 1e-4, s.lift < SC.lift - 1e-4, s.lift < 1e-4]);
  }
  const anchor = (i, s) => [
    () => [1.175, 0, 0.4], () => [0.7, 0.15, 0.78],
    () => [0.42, SC.cutZ + s.lift + 0.35, -s.by], () => [0.25, SC.cutZ + s.lift + 0.06, -s.by],
    () => [0, 0.05, 0.75], () => [0, 1.15, -s.by],
    () => [0.42, SC.cutZ + 0.01, 0.3], () => [(2 - s.index) * SC.pitch + 0.3, SC.flaskH + 0.03, 0.1],
  ][i]();
  return { apply, anchor, name: (cycle) => `FLASK ${scNo(2 * cycle + 1)}` };
}

// skema penampang x=79 mm dilihat dari +X (mm, s = -y: belakang di kiri, depan dan talang di kanan; y svg = -z):
// flask di rol, pisau menyapu ke kanan, pasir lebih jatuh ke talang. data = [atas pasir lebih (null di rongga), atas, bawah]
function scPanel(data) {
  const A = ANIM_SC, { P, both, rect } = svgPath, cz = 301, sy = SC.sandY * 1000;
  const W = [[400, 0], [430, 0], [430, 1], [500, 1], [500, 26], [430, 26], [430, 268], [500, 268], [500, 297], [455, 297], [455, 300], [400, 300]];
  const wall = both(W), wallC = both(W.map(([x, z]) => [x, 300 - z])); // cope sudah dibalik di Drill: flens di bawah
  const body = ([, t, b]) => P([...b.map(([x, z]) => [x, z ?? 0]), ...[...t].reverse().map(([x, z]) => [x, z ?? cz])]);
  const flask = (n, cope) => `<g data-g="${n}"><path class="an-sand" d="${body(cope ? data.cope : data.drag)}"/><path class="an-sand" data-g="${n}k"/><path class="an-hatch" d="${cope ? wallC : wall}"/></g>`;
  const blade = P(rect(-6, 6, 0, 100)) + P(rect(-22, 22, 100, 140)) + P(rect(-18, 18, 140, 305));
  const svg = `<svg viewBox="-1050 -1200 2450 2250" role="img" aria-label="Penampang samping stasiun S/Cutter: flask di stasiun, flat blade menyapu dari belakang ke depan membuang excess sand di atas bibir flask ke chute dan bin">
    <path class="an-bl" d="M-1050 150H1400"/><path class="an-st" d="${P(rect(-470, -330, -102, -2))}${P(rect(330, 470, -102, -2))}"/>
    <path class="an-hid" d="${P(rect(-890, 890, 880, 960))}${P(rect(-890, -750, -1000, 880))}${P(rect(750, 890, -1000, 880))}"/>
    <path class="an-hatch" d="${P([[525, 250], [545, 250], [1000, -640], [980, -640]])}${P(rect(880, 1300, -1000, -620))}"/>
    <path class="an-sand" d="${P(rect(902, 1278, -980, -760))}"/>
    <g data-g="fl">${flask("c", true)}${flask("d", false)}</g>
    <path class="an-fall" data-g="fall" d="M515 -318V-250L990 600"/>
    <g data-g="car"><path class="an-hatch" d="${P(rect(-60, 60, 1000, 1110))}${P(rect(-40, 40, 600, 1000))}"/><g data-g="bl"><path class="an-ch" d="${blade}"/></g></g>
    <g class="an-lab"><text x="1380" y="-520" data-g="lab">COPE</text></g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["fl", "c", "d", "ck", "dk", "fall", "car", "bl", "lab"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const at = (pts, s) => { // tinggi profil atas di s (titik-titik ujung tiap bagian datar)
      let i = pts.findIndex(([x]) => x >= s);
      if (i <= 0) return pts[Math.max(i, 0)][1];
      const [[x0, z0], [x1, z1]] = [pts[i - 1], pts[i]];
      return z0 + ((z1 - z0) * (s - x0)) / (x1 - x0 || 1);
    };
    const skin = (top, c) => { // pasir lebih yang tersisa di depan bidang potong y = c (s > -c)
      const s0 = Math.max(-sy, -c * 1000);
      return s0 >= sy ? "" : P([[s0, cz], [s0, at(top, s0)], ...top.filter(([x]) => x > s0), [sy, cz]]); // rongga: null = cz, tebal 0
    };
    const tops = Object.fromEntries(["cope", "drag"].map((k) => [k, data[k][0].map(([x, z]) => [x, z ?? cz])]));
    return (s, t) => {
      const j = Math.round(s.index), f = Math.abs(s.index - j), cope = j % 2 !== 0;
      const c = j < 1 ? SC.by1 : j === 1 ? s.cutA : j === 2 ? s.cutB : SC.by0;
      g.c.style.display = cope ? "" : "none"; g.d.style.display = cope ? "none" : "";
      g.fl.style.opacity = clamp(1 - 2.5 * f, 0, 1).toFixed(2); // flask bergeser tegak lurus bidang gambar
      (cope ? g.ck : g.dk).setAttribute("d", skin(tops[cope ? "cope" : "drag"], c));
      g.car.setAttribute("transform", `translate(${(-s.by * 1000).toFixed(1)} 0)`);
      g.bl.setAttribute("transform", `translate(0 ${(-(cz + s.lift * 1000)).toFixed(1)})`);
      g.fall.style.display = s.chips ? "" : "none";
      if (s.chips) g.fall.style.strokeDashoffset = (t * 700).toFixed(0);
      g.lab.style.display = f < 1e-3 ? "" : "none";
      put(g.lab, cope ? "COPE" : "DRAG");
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Blade Y", "mm", -470, 460, 0, (s) => s.by * 1000], ["Lift", "mm", 0, 150, 0, (s) => s.lift * 1000], ["Cut", "mm", 0, 796, 0, (s) => s.shaved * 796],
      ["Excess sand", "%", 0, 100, 0, (s) => (1 - s.shaved) * 100], ["Line X", "mm", 0, 3500, 0, (s) => s.index * 1750], ["Time", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line", KSC.index, 0, 2], ["Carriage", KSC.by, SC.by1, SC.by0], ["Lift", KSC.lift, 0, SC.lift]],
    lamps: [["Line", (s) => s.index % 1 > 1e-4], ["Flask", (s) => Math.abs(s.index - Math.round(s.index)) < 1e-4], ["Cut", (s) => s.lift < 1e-4], ["Chute", (s) => s.chips > 0]],
    sec: { svg, init },
  };
}

export const SCUTTER = { A: ANIM_SC, pose: scPose, file: "s-cutter", glb: "glb-scutter", data: "half", cues: cuesSC, build: scBuild, panel: scPanel,
  watch: { moving: ["index", "by", "lift"], flags: ["chips"] } };
