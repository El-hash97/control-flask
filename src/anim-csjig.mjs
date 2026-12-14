// Popup animasi stasiun C/S Jig (docs/plan-animasi-line.md): paket inti dirakit di jig miring di sisi operator; jig didatarkan,
// penjepit setter di rangka kuning mengangkat inti, membawanya ke atas drag di line, dan menurunkannya ke rongga. Satu pitch
// sesudahnya pembalik (= Drill) membalik cope 180° supaya rongganya di bawah untuk F/Closing. Kerangka popup ada di anim3d.mjs.
// Model: asset/3d/c-s-jig.glb dari asset/3d/c_s_jig.py. Dari foto: jig bertuas, pagar pipa, rangka kuning; ukuran dan waktu perkiraan.
import { keyAt, put, svgPath, cueList } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di line.py / c_s_jig.py
export const CS = { pitch: 1.75, flipX: -1.75, piv: 0.15, up: 0.7, jaw: 0.08, jigY: 1.15, hingeY: 1.39, hingeZ: 0.07, tilt: 15, ls: 0.35, finger: 0.04, coreZ0: 0.127 };
export const KCS = {
  index: [[0, 0], [2, 1], [8, 1], [10, 2]],                          // cope masuk ke bawah setter; lalu cope ke pembalik, drag ke bawah setter
  tilt: [[0, 1], [2.0, 1], [2.8, 0], [6.8, 0], [7.8, 1]],            // 1 = jig miring 15° (perakitan), 0 = datar (diambil)
  sy: [[0, 0], [1.2, 0], [2.9, -CS.jigY], [5.4, -CS.jigY], [7.2, 0]], // kereta setter (y Blender): 0 = di atas line
  sz: [[0, CS.ls], [3.0, CS.ls], [3.8, 0], [4.5, 0], [5.3, CS.ls], [10.3, CS.ls], [11.5, 0], [12.5, 0], [13.5, CS.ls]],
  grip: [[0, 0], [3.9, 0], [4.3, 1], [11.6, 1], [12.0, 0]],          // 1 = jari menjepit inti
  jaw: [[0, 0], [12.2, 0], [12.6, 1], [15.0, 1], [15.3, 0]],         // pembalik: 1 = bantalan menjepit bos bush cope
  up: [[0, 0], [12.6, 0], [13.3, CS.up], [14.3, CS.up], [15.0, 0]],
  ang: [[0, 0], [13.3, 0], [14.3, Math.PI], [15.3, Math.PI], [16, 0]],
};
const CS_PICK = 4.3, CS_SET = 12.0, CS_REL = 15.0, CS_GROW = [[8.0, 0], [9.4, 1]]; // inti diambil, dilepas di drag; cope lepas; inti baru dirakit

export const ANIM_CS = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Roller line", "Drag berisi core keluar ke F/Closing; cope dari V/Check (cavity di atas) masuk ke bawah setter tanpa core.", "Line maju 1,75 m: cope masuk, drag berisi core keluar.", 0, [3.4, 1.6, 2.2], [1.0, 0.2, 0], [-0.8, 0, 0]],
    [1.9, "Core jig", "Core set dirakit operator di jig yang dimiringkan; lever mendatarkan jig sebelum core diambil.", "Jig kembali datar.", 0, [-0.6, 1.1, 3.2], [0, 0.25, 1.15], [0.2, 0, 0]],
    [2.6, "Setter", "Carriage setter meluncur di beam frame kuning ke atas jig, lalu gripper turun.", "Setter ke atas jig dan turun.", 0, [-1.2, 2.6, 3.4], [0, 1.0, 0.9], [0.2, 0, 0]],
    [3.7, "Gripper", "Dua finger menjepit ujung core set; setter mengangkatnya 350 mm dari jig.", "Core dijepit dan diangkat.", 0, [-0.5, 0.9, 2.5], [0, 0.35, 1.15], [0.1, 0, 0]],
    [5.4, "Carry to line", "Carriage membawa core dari sisi operator ke atas line; jig dimiringkan lagi untuk core berikutnya.", "Core dibawa ke atas line; jig miring lagi.", 0, [2.4, 1.3, 2.7], [0, 0.6, 0.5], [-0.3, 0, 0]],
    [8.0, "Line index", "Cope ke flipper; drag dari V/Check masuk ke bawah core yang menunggu. Core set baru dirakit di jig.", "Line maju: cope ke flipper, drag ke bawah setter.", 0, [0.6, 1.9, 3.4], [-0.6, 0.4, 0.2], [-0.3, 0, 0]],
    [10.2, "Core setting", "Core turun ke cavity drag: core print masuk print hole, badannya menonjol 50 mm di atas muka drag.", "Core turun ke cavity drag dan dilepas.", 1, [0.45, 0.75, 1.5], [0, 0.2, 0], [0.1, 0, 0]],
    [12.2, "Flip 180°", "Cope dijepit di bush boss, diangkat 700 mm, dan diputar setengah putaran: kedua kalinya sesudah Drill.", "Cope dijepit, naik, dan berputar 180°.", 0, [-1.2, 2.6, 1.6], [-1.75, 0.8, 0], [0.15, 0, 0.1]],
    [14.4, "Cavity down", "Cope turun ke roller dengan cavity di bawah dan pouring cup di atas, siap menutup drag berisi core di F/Closing.", "Cope terbalik di roller; clamp lepas.", 0, [-0.9, 1.1, 1.5], [-1.75, 0.15, 0], [-0.15, 0, 0]],
  ],
  wide: [[3.0, 2.6, 6.8], [-0.6, 0.7, 0.3]],
  icons: [
    '<path d="M3 8h18v6H3z"/><circle cx="6" cy="18" r="1.6"/><circle cx="12" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/>',
    '<path d="M4 14l14-4M4 14v6M18 10v10M18 10l3-6"/><circle cx="21" cy="4" r="1.3"/>',
    '<path d="M2 4h20M8 4v4h8V4M12 8v8M8 16h8"/>',
    '<path d="M12 3v6M7 9h10M7 9v8M17 9v8M9 14h6v6H9z"/>',
    '<path d="M3 5h18M5 5v6h6V5M8 11v4M16 15H4M13 12l3 3-3 3"/>',
    '<path d="M3 13h13v6H3zM16 8h6M19.5 5.5 22 8l-2.5 2.5M6 9V5M13 9V5"/>',
    '<path d="M3 11h18v9H3zM8 11v4h8v-4M12 2v6M9 5l3 3 3-3"/>',
    '<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/>',
    '<path d="M3 4h18v12H3zM8 16v-5h8v5M6 20h12"/>',
  ],
};

export function csPose(t) {
  const k = (n) => keyAt(KCS[n], t), up = k("up"), ang = k("ang"), hold = t <= CS_REL;
  return {
    index: k("index"), tilt: k("tilt"), sy: k("sy"), sz: k("sz"), grip: k("grip"), jaw: k("jaw"), up, ang,
    fup: hold ? up : 0, fang: hold ? ang : Math.PI,                              // cope slot 1 di pembalik
    carry: t >= CS_PICK && t < CS_SET ? 1 : 0, set: t >= CS_SET ? 1 : 0,      // inti di penjepit; inti sudah di drag slot 2
    grow: t < CS_PICK ? 1 : keyAt(CS_GROW, t),                               // inti di jig (0 = kosong, naik = dirakit)
  };
}

export function cuesCS(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    for (const m of tl.tilt) { add(m.start, "louvre"); add(m.end, "stop"); }
    for (const m of tl.sy) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.sz) { add(m.start, "ram", m.end - m.start); add(m.end, "stop"); }
    for (const k of ["grip", "jaw"]) for (const m of tl[k]) m.up ? add(m.end, "clamp") : add(m.start, "release");
    for (const m of tl.up) { add(m.start, "ram", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.ang) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
  });
}

const csNo = (i) => 41 + ((i % 40) + 40) % 40;

function csBuild({ T3, use, pair, wheels, part, atEdge, paintAt, label, lamps }) {
  for (const [n, k, from] of [
    ["floor", 0, [0, -0.3, 0]], ["roll", 0.12, [1.3, 0, 0]], ["jig", 0.3, [0, 0, 0.9]], ["frame", 0.4], ["rpost", 0.44], ["rcyl", 0.5, [0, 0.6, 0]],
    ["sensor", 0.68, [0, 0, 0.8]], ["panel", 0.92, [0, 0, 0.9]],
  ]) use(`s_${n}`, part(k, from));
  const mast = part(1);
  use("s_mast", mast);
  const setLamps = lamps(mast, 0.9);
  const beam = use("beam", part(0.7));

  // jig: diputar pada engsel tepi depan (Blender putar +X = three putar +X); inti di jig tumbuh dari dasarnya saat dirakit
  const jp = new T3.Group(), ji = new T3.Group(), kg = new T3.Group();
  part(0.36, [0, 0, 0.9]).add(jp);
  jp.position.set(0, CS.hingeZ, CS.hingeY);
  jp.add(ji);
  ji.position.set(0, -CS.hingeZ, -CS.hingeY);
  use("jig", ji);
  ji.add(kg);
  kg.position.set(0, CS.coreZ0, CS.jigY);
  const jigCore = use("core", kg, 0, -CS.coreZ0, 0);

  // setter: kereta di balok rangka (z three = -y Blender); penjepit naik-turun, jari membuka searah X
  const cart = use("carriage", part(0.6, [0, 0.6, 0])), gp = new T3.Group();
  part(0.64, [0, 0.6, 0]).add(gp);
  const grip = pair("grip", gp, atEdge), fingers = [pair("finger0", gp, atEdge), pair("finger1", gp, atEdge)], held = pair("core", gp, atEdge);

  // pembalik di flipX (= Drill)
  const slide = new T3.Group(), rot = new T3.Group();
  part(0.8).add(slide);
  slide.position.x = CS.flipX;
  slide.add(rot);
  rot.position.y = CS.piv;
  use("slide", slide);
  use("spin", rot);
  const jaws = [use("jaw0", rot), use("jaw1", rot)];

  // setengah flask di rol; slot j ganjil = cope, genap = drag (berinti). f = putaran balik (sumbu di z = piv + angkat), c = flask
  const units = [-1, 0, 1, 2, 3].map((j, i) => {
    const cope = j % 2 !== 0, g = new T3.Group(), f = new T3.Group(), c = new T3.Group();
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g);
    g.add(f);
    f.add(c);
    c.position.y = -CS.piv;
    const sets = [pair(cope ? "cope_half" : "half", c, atEdge), pair(cope ? "sand_cope" : "sand_drag", c, atEdge)];
    return { j, cope, g, f, sets, core: cope ? null : pair("core", c, atEdge), wh: cope ? null : wheels(c), ...label(c) }; // hanya drag beroda
  });
  const show = (p, on, cut) => { p[0].visible = on && !cut; p[1].visible = on && cut; };

  function apply(s, { cycle, section }) {
    for (const u of units) {
      const x = (u.j - s.index) * CS.pitch, cut = section && Math.abs(x) < 0.05;
      const [L, a] = !u.cope || u.j > 1 ? [0, 0] : u.j === 1 ? [s.fup, s.fang] : [0, Math.PI]; // cope yang sudah lewat pembalik: terbalik
      u.g.position.x = x;
      u.f.position.y = CS.piv + L;
      u.f.rotation.z = -a;
      for (const p of u.sets) show(p, true, cut);
      if (u.core) show(u.core, u.j < 2 || (u.j === 2 && s.set > 0), cut);
      u.wh?.set(x, cut);
      u.label.visible = !cut;
      u.setNo(csNo(2 * cycle + u.j));
      u.lm.opacity = paintAt(x);
    }
    jp.rotation.x = (s.tilt * CS.tilt * Math.PI) / 180;
    jigCore.visible = s.grow > 1e-3;
    kg.scale.y = Math.max(s.grow, 1e-3);
    cart.position.z = -s.sy;
    gp.position.set(0, s.sz, -s.sy);
    const o = (1 - s.grip) * CS.finger;
    fingers[0].forEach((m) => (m.position.x = -o));
    fingers[1].forEach((m) => (m.position.x = o));
    for (const p of [grip, ...fingers]) show(p, true, section);
    show(held, s.carry > 0, section);
    beam.visible = Math.abs(s.index - Math.round(s.index)) < 1e-4;
    slide.position.y = s.up;
    rot.rotation.z = -s.ang;
    jaws[0].position.z = (1 - s.jaw) * CS.jaw;
    jaws[1].position.z = -(1 - s.jaw) * CS.jaw;
    setLamps([s.index % 1 > 1e-4, s.grip > 0.999, s.jaw > 0.999]);
  }
  const anchor = (i, s, section) => [
    () => [1.175, 0, 0.4], () => [0, 0.42, CS.jigY], () => [0, 2.26, -s.sy], () => [0, s.sz + 0.45, -s.sy], () => [0.9, 2.2, 0.4],
    () => [(2 - s.index) * CS.pitch, 0.32, 0.1], () => [0, 0.38, section ? 0 : 0.1], () => [CS.flipX, CS.piv + s.up + 0.16, 0.2], () => [CS.flipX, 0.2, 0.1],
  ][i]();
  return { apply, anchor, name: (cycle) => `FLASK ${csNo(2 * cycle + 2)}` };
}

// skema tampak dari ujung line, penampang x=-64 mm (mm, y Blender ke kanan, y svg = -z): drag di line (x=0), jig di sisi operator
// (kiri), setter di atasnya. Pembalik ada satu pitch di belakang bidang ini, tidak digambar.
function csPanel(data) {
  const { P, both, rect } = svgPath, J = -CS.jigY * 1000, HY = -CS.hingeY * 1000, HZ = CS.hingeZ * 1000;
  const W = [[[400, 0], [430, 0], [430, 268], [500, 268], [500, 297], [400, 297]], rect(452, 468, 25, 268)];
  const wall = W.map(both).join(""), wallC = W.map((pts) => both(pts.map(([x, z]) => [x, 300 - z]))).join(""); // cope sebelum dibalik di sini: flens di bawah
  const sand = (b) => P([...b, [396, 0], [-396, 0]]);
  const core = `<path class="an-core" d="${P([...data.core[0], ...[...data.core[1]].reverse()])}"/>`;
  const flask = (cope) => `<g class="${cope ? "c" : "d"}"><path class="an-sand" d="${sand(cope ? data.cope : data.drag)}"/><path class="an-hatch" d="${cope ? wallC : wall}"/></g>`;
  const rolls = [-1, 1].map((s) => P(rect(...[s * 306, s * 412].sort((a, b) => a - b), -100, 0)) + P(rect(s * 465 - 20, s * 465 + 20, -142, -120))).join("");
  const grip = P(rect(-110, 90, 360, 390)) + P(rect(-100, 80, 318, 360)) + P(rect(-40, 20, 430, 1390));
  const svg = `<svg viewBox="-1750 -2350 2800 3150" role="img" aria-label="Skema tampak dari ujung line stasiun C/S Jig: core jig di sisi operator, setter di frame kuning membawa core ke cavity drag di line">
    <path class="an-bl" d="M-1750 700H1050"/><path class="an-st" d="${rolls}"/>
    <path class="an-hid" d="${P(rect(-1620, -1500, -700, 2150))}${P(rect(740, 860, -700, 2150))}${P(rect(-1620, 860, 2030, 2150))}"/>
    <path class="an-hatch" d="${P(rect(J - 180, J + 170, -700, 40))}${P(rect(HY - 45, HY + 45, 40, 88))}"/>
    <path class="an-st" d="M-1480 700V-420Q-1480 -520 -1440 -520H-1300"/>
    <g data-g="jig"><path class="an-hatch" d="${P(rect(J - 220, J + 220, 95, 124))}${P(rect(J - 200, J + 180, 124, 250))}"/>
      <g data-g="jc">${core}</g></g>
    <g data-g="u">${flask(true)}${flask(false)}<g data-g="dc">${core}</g></g>
    <g data-g="cart"><path class="an-hatch" d="${P(rect(-160, 140, 2159, 2199))}"/><path class="an-hid" d="${P(rect(-70, 50, 1350, 2150))}"/></g>
    <g data-g="sg"><path class="an-ch" d="${grip}"/><g data-g="hc">${core}</g></g>
    <g class="an-lab"><text x="1000" y="-1500" text-anchor="end" data-g="lab">COPE</text></g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["jig", "jc", "u", "dc", "cart", "sg", "hc", "lab"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const c = g.u.querySelector(".c"), d = g.u.querySelector(".d");
    return (s) => {
      const j = Math.round(s.index), cope = j % 2 !== 0;
      c.style.display = cope ? "" : "none"; d.style.display = cope ? "none" : "";
      g.dc.style.display = !cope && (j === 0 || s.set) ? "" : "none";
      g.jig.setAttribute("transform", `rotate(${(-s.tilt * CS.tilt).toFixed(2)} ${HY} ${-HZ})`);
      g.jc.style.display = s.grow > 1e-3 ? "" : "none";
      g.jc.setAttribute("transform", `translate(${J} ${-CS.coreZ0 * 1000}) scale(1 ${Math.max(s.grow, 1e-3).toFixed(3)}) translate(0 ${CS.coreZ0 * 1000})`);
      const y = (s.sy * 1000).toFixed(1);
      g.cart.setAttribute("transform", `translate(${y} 0)`);
      g.sg.setAttribute("transform", `translate(${y} ${(-s.sz * 1000).toFixed(1)})`);
      g.hc.style.display = s.carry ? "" : "none";
      g.lab.style.display = Math.abs(s.index - j) < 1e-3 ? "" : "none";
      put(g.lab, cope ? "COPE" : "DRAG");
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Setter Y", "mm", -1150, 0, 0, (s) => s.sy * 1000], ["Setter Z", "mm", 0, 350, 0, (s) => s.sz * 1000], ["Jig", "°", 0, CS.tilt, 0, (s) => s.tilt * CS.tilt],
      ["Flip", "°", 0, 180, 0, (s) => (s.ang * 180) / Math.PI], ["Line X", "mm", 0, 3500, 0, (s) => s.index * 1750], ["Time", "s", 0, ANIM_CS.T, 1, (s, t) => t],
    ],
    rows: [["Line", KCS.index, 0, 2], ["Setter Y", KCS.sy, -CS.jigY, 0], ["Setter Z", KCS.sz, 0, CS.ls], ["Flip", KCS.ang, 0, Math.PI]],
    lamps: [["Line", (s) => s.index % 1 > 1e-4], ["Jig flat", (s) => s.tilt < 1e-3], ["Core grip", (s) => s.grip > 0.999], ["Flip", (s) => s.jaw > 0.999]],
    sec: { svg, init },
  };
}

export const CSJIG = { A: ANIM_CS, pose: csPose, file: "c-s-jig", glb: "glb-csjig", data: "half", cues: cuesCS, build: csBuild, panel: csPanel,
  watch: { moving: ["index", "tilt", "sy", "sz", "grip", "jaw", "up", "ang"] } };
