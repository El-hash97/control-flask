// Popup animasi stasiun V/Check (docs/plan-animasi-line.md): pembalik menjepit bos tengah dinding flask, mengangkat, membalik 180°,
// lalu menurunkan flask dengan rongga menghadap ke atas; satu pitch sesudahnya air gun di bawah kap berlampu meniup rongga.
// Cope dan drag sama-sama dibalik. Kerangka popup, suara, dan panel ada di anim3d.mjs.
// Model: asset/3d/v-check.glb dari asset/3d/v_check.py. Dari foto: kap, air gun, baki alat; pembalik dan semua ukuran/waktu perkiraan.
import { keyAt, clamp, put, svgPath, cueList } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di v_check.py; lift = angkat pembalik dari posisi jepit, ang = sudut balik (rad)
export const VC = { pitch: 1.75, piv: 0.15, lift: 0.56, down: -0.12, jaw: 0.08, ix: -1.75, gunTop: 0.31, bal: [0, 0.47, 1.44] };
// lintasan ujung nozzle air gun (mm, relatif posisi periksa) = GUN di v_check.py, dengan detiknya
export const VC_GUN = [[4.6, 300, 300, 700], [5.2, -300, -150, 240], [6.3, 300, -150, 240], [6.6, 300, 80, 240], [7.6, -300, 80, 240], [7.95, 300, 300, 700]];
const vcHalf = (k) => [...k, ...k.map(([t, v]) => [t + 8, v])]; // cope lalu drag dengan gerak yang sama
const vcGun = (i) => vcHalf(VC_GUN.map((g) => [g[0], g[i] / 1000]));
export const KVC = {
  index: [[0, 0], [2, 1], [8, 1], [10, 2]],                        // line maju dua kali: cope masuk pembalik, lalu drag
  jaw: vcHalf([[0, 0], [2.6, 0], [3.1, 1], [5.7, 1], [6.1, 0]]),   // 1 = bantalan menjepit bos dinding
  lift: vcHalf([[0, 0], [3.1, 0], [3.9, VC.lift], [5.0, VC.lift], [5.7, VC.down], [7.2, VC.down], [7.6, 0]]),
  ang: vcHalf([[0, 0], [3.9, 0], [5.0, Math.PI], [6.1, Math.PI], [7.2, 0]]), // kembali kosong sesudah penjepit lepas
  gx: vcGun(1), gy: vcGun(2), gz: vcGun(3),
};
const VC_REL = 5.7, VC_AIR = [[5.2, 6.3], [6.6, 7.6]]; // flask lepas dari pembalik; sapuan air gun

export const ANIM_VC = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Flask beroda", "Cope dan drag dari S/Cutter, rongga masih di muka bawah.", "Line maju 1,75 m: flask masuk pembalik, flask yang sudah dibalik maju ke kap.", 0, [2.6, 1.3, 2.9], [0.8, 0.15, 0], [-0.6, 0, 0]],
    [1.9, "Sensor flask", "Sensor membaca flask di pembalik.", "Flask terbaca: line berhenti.", 0, [0.95, 0.4, 1.7], [0.68, 0.12, 0.78], [0, 0, 0.1]],
    [2.6, "Penjepit", "Bantalan depan dan belakang menjepit bos di tengah dinding panjang flask.", "Penjepit menutup 80 mm ke bos dinding.", 0, [0.25, 1.5, 0.95], [0, 0.18, 0.56], [0.05, 0, 0]],
    [3.6, "Balik 180°", "Flask diangkat 560 mm lalu diputar setengah putaran pada sumbu penjepit.", "Flask naik dan berputar 180°.", 0, [2.3, 1.8, 2.5], [0, 0.6, 0], [0, 0.1, 0.4]],
    [5.0, "Turun ke rel", "Flask turun dengan bibir atasnya di rel: rongga kini menghadap ke atas, roda di atas.", "Flask di rel; penjepit lepas, piringan berputar kembali.", 0, [-0.9, 1.3, 1.6], [0, 0, 0.25], [-0.15, 0, 0]],
    [5.75, "Air gun", "Di bawah kap berlampu, air gun di selang gantung meniup sisa pasir dari rongga; debunya dihisap kap.", "Air gun menyapu rongga flask sebelumnya.", 0, [-1.0, 1.1, 1.5], [-1.75, 0.3, 0], [-0.15, 0, 0]],
    [6.8, "Rongga terbuka", "Rongga menghadap ke atas untuk diperiksa; alat perapi siap di baki hijau di depan.", "Rongga diperiksa; alat perapi di baki depan.", 1, [-1.35, 0.8, 1.3], [-1.75, 0.15, 0], [0.15, 0, 0]],
    [8.0, "Drag dibalik", "Line maju: drag masuk dan dibalik dengan gerak yang sama.", "Drag masuk dan dibalik seperti cope.", 0, [-1.4, 1.8, 3.0], [-0.3, 0.45, 0], [0.4, 0, 0]],
  ],
  wide: [[3.0, 2.4, 6.6], [-0.7, 0.5, 0]],
  icons: [
    '<path d="M3 5h18v9H3zM3 9.5h18"/><circle cx="7.5" cy="18" r="2"/><circle cx="16.5" cy="18" r="2"/>',
    '<path d="M2 9h5v6H2zM17 9h5v6h-5zM7 12h10"/>',
    '<path d="M2 12h5M17 12h5M7 9v6M17 9v6M9 8h6v8H9z"/>',
    '<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/>',
    '<path d="M5 6h14v6H5zM12 14v5M9 16l3 3 3-3M3 21h18"/>',
    '<path d="M6 3h6v5H6zM9 8v6M7 14h4M9 17v1M7 19v1M11 19v1M14 5h6"/>',
    '<path d="M3 8h18v12H3zM8 8v5h8V8M6 4h12"/>',
    '<path d="M3 13h18v6H3zM12 3a5 5 0 0 1 5 5M15 6l2 2 2-2"/>',
  ],
};

export function vcPose(t) {
  const k = (n) => keyAt(KVC[n], t), h = t < 8 ? 0 : 1, u = t - 8 * h, lift = k("lift"), ang = k("ang"), hold = u <= VC_REL;
  return {
    index: k("index"), jaw: k("jaw"), lift, ang, cur: h + 1, // cur = slot flask yang sedang di pembalik (j < cur sudah dibalik)
    flift: hold ? lift : VC.down, fang: hold ? ang : Math.PI, gx: k("gx"), gy: k("gy"), gz: k("gz"),
    air: VC_AIR.some(([a, b]) => u > a && u < b) ? 1 : 0, lamp: u > 4.4 ? 1 : 0, chk: clamp((u - VC_AIR[0][0]) / (VC_AIR[1][1] - VC_AIR[0][0]), 0, 1),
  };
}

export function cuesVC(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    for (const m of tl.jaw) m.up ? add(m.end, "clamp") : add(m.start, "release");
    for (const m of tl.lift) { add(m.start, "ram", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.ang) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
    for (const [a, b] of tl.air) { add(a, "release"); add(a, "sand", b - a); }
  });
}

const vcNo = (i) => 41 + ((i % 40) + 40) % 40;

function vcBuild({ T3, use, pair, part, atEdge, paintAt, clayColor, label, lamps, grains }) {
  for (const [n, k, from] of [
    ["floor", 0, [0, -0.3, 0]], ["rail", 0.12, [1.3, 0, 0]], ["post", 0.3], ["cyl", 0.4, [0, 0.6, 0]], ["tray", 0.56, [0, 0, 0.9]],
    ["sensor", 0.62, [0, 0, 0.8]], ["panel", 0.92, [0, 0, 0.9]],
  ]) use(`s_${n}`, part(k, from));
  const hood = part(0.48, [0, 0, -0.9]);
  use("s_hood", hood);
  const lamp = use("hoodlamp", hood), lampMat = lamp.children[0].material, lampColor = lampMat.color.clone();
  const mast = part(1);
  use("s_mast", mast);
  const setLamps = lamps(mast, VC.pitch * 0.32);

  // pembalik: pelat naik-turun (y = angkat), piringan berputar di sumbu penjepit; Blender putar +Y = three putar -Z
  const slide = new T3.Group(), spin = new T3.Group();
  part(0.7).add(slide);
  slide.add(spin);
  spin.position.y = VC.piv;
  use("slide", slide);
  use("spin", spin);
  const jaws = [use("jaw0", spin), use("jaw1", spin)];
  const beam = use("beam", part(0.66));

  // air gun di selang gantung; selang 1 m diregang dari sambungan gun ke balancer
  const gunPart = part(0.76, [0, 0.6, 0]), gun = use("gun", gunPart), hose = use("hose", gunPart);
  const bal = new T3.Vector3(VC.ix + VC.bal[0], VC.bal[2], -VC.bal[1]), up = new T3.Vector3(0, 1, 0), dir = new T3.Vector3();
  const puff = grains(160);

  // setengah flask beroda; slot j ganjil = cope, genap = drag. f = pembalik (sumbu di z = piv + angkat), c = flask
  const units = [-1, 0, 1, 2, 3, 4].map((j, i) => {
    const cope = j % 2 !== 0, g = new T3.Group(), f = new T3.Group(), c = new T3.Group();
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g);
    g.add(f);
    f.add(c);
    c.position.y = -VC.piv;
    const sets = [pair("half", c, atEdge), pair(cope ? "sand_cope" : "sand_drag", c, atEdge)];
    const wheels = [-0.48, 0.48].flatMap((x) => [0.465, -0.465].map((z) => { const w = use("wheel", c, x, -0.06, z, atEdge); if (z < 0) w.rotation.y = Math.PI; return w; }));
    return { j, g, f, sets, wheels, ...label(c) };
  });

  function apply(s, { t, cycle, section }) {
    const P = VC.pitch;
    for (const u of units) {
      const x = (u.j - s.index) * P, cut = section && Math.abs(x - VC.ix) < 0.05;
      const [L, a] = u.j < s.cur ? [VC.down, Math.PI] : u.j === s.cur ? [s.flift, s.fang] : [0, 0];
      u.g.position.x = x;
      u.f.position.y = VC.piv + L;
      u.f.rotation.z = -a;
      for (const [A, B] of u.sets) { A.visible = !cut; B.visible = cut; }
      u.wheels.forEach((w, i) => { w.visible = !(cut && i % 2 === 0); w.rotation.z = ((i % 2 ? -1 : 1) * Math.min(s.index, u.j) * P) / 0.06; });
      u.label.visible = !cut;
      u.setNo(vcNo(2 * cycle + u.j));
      u.lm.opacity = paintAt(x);
    }
    slide.position.y = s.lift;
    spin.rotation.z = -s.ang;
    jaws[0].position.z = (1 - s.jaw) * VC.jaw;
    jaws[1].position.z = -(1 - s.jaw) * VC.jaw;
    beam.visible = Math.abs(s.index - Math.round(s.index)) < 1e-4;
    gun.position.set(VC.ix + s.gx, s.gz, -s.gy);
    hose.position.set(gun.position.x, s.gz + VC.gunTop, gun.position.z);
    dir.subVectors(bal, hose.position);
    hose.scale.y = dir.length();
    hose.quaternion.setFromUnitVectors(up, dir.normalize());
    puff(s.air, t, VC.ix + s.gx, 0.07, 0.07, s.gz, 0.1, false, -s.gy);
    const lit = paintAt(VC.ix);
    lampMat.color.copy(clayColor).lerp(lampColor, lit);
    lampMat.emissive.copy(lampColor).multiplyScalar(s.lamp ? 1.6 * lit : 0);
    setLamps([s.index % 1 > 1e-4, s.jaw > 0.999, s.air > 0]);
  }
  const anchor = (i, s) => [
    () => [(1 - Math.min(s.index, 1)) * VC.pitch + 0.48, -0.06, 0.5], () => [0.7, 0.15, 0.78],
    () => [0, VC.piv + s.lift + 0.06, 0.52 + (1 - s.jaw) * VC.jaw], () => [0.22, VC.piv + s.lift + 0.22, 0.68],
    () => [0.62, VC.down + 0.02, 0.47], () => [VC.ix + s.gx, s.gz + 0.22, -s.gy],
    () => [VC.ix, VC.piv * 2 + VC.down + 0.02, 0.1], () => [(2 - s.index) * VC.pitch, VC.piv + (s.cur === 2 ? s.flift : 0) + 0.2, 0.1],
  ][i]();
  return { apply, anchor, name: (cycle) => `FLASK ${vcNo(2 * cycle + 1)}` };
}

// skema tampak depan, penampang y=60 mm (mm, x ke kanan = arah datang flask, y svg = -z): pembalik di x=0, kap periksa di x=-1750.
// Pembalik dan kap ada di depan/belakang bidang ini: digambar garis putus.
function vcPanel(data) {
  const A = ANIM_VC, { P, both, rect } = svgPath, piv = 150, X0 = VC.ix * 1000;
  const wall = both([[500, 0], [530, 0], [530, 252], [780, 252], [780, 282], [530, 282], [530, 297], [500, 297]]);
  const body = (b) => P([...b.map(([x, z]) => [x, z ?? 0]), [498, 301], [-498, 301]]);
  const flask = (cope) => `<g class="${cope ? "c" : "d"}"><path class="an-sand" d="${body(cope ? data.cope : data.drag)}"/><path class="an-hatch" d="${wall}"/>
    ${[-480, 480].map((x) => `<circle class="an-st" cx="${x}" cy="60" r="60"/>`).join("")}</g>`;
  const unit = [0, 1, 2, 3].map((i) => `<g data-u="${i}">${flask(true)}${flask(false)}</g>`).join("");
  const gun = P(rect(-5, 5, 0, 150)) + P(rect(-17, 17, 150, 270)) + P(rect(17, 50, 160, 262));
  const svg = `<svg viewBox="-2650 -2120 3900 3200" role="img" aria-label="Skema tampak depan stasiun V/Check: pembalik menjepit, mengangkat, dan membalik flask 180°; satu pitch sesudahnya air gun di bawah kap berlampu meniup rongga yang kini menghadap ke atas">
    <path class="an-bl" d="M-2650 120H1250"/>
    <path class="an-hid" d="${P(rect(-630, -490, -1000, 1950))}${P(rect(490, 630, -1000, 1950))}${P(rect(-630, 630, 1950, 2050))}${P(rect(-50, 50, 1100, 2000))}"/>
    <path class="an-hid" d="${P(rect(X0 - 650, X0 + 650, 380, 1450))}${P(rect(X0 - 180, X0 + 180, 1450, 2100))}"/>
    <path class="an-ch" data-g="lamp" d="${P(rect(X0 - 350, X0 + 350, 1405, 1425))}"/>
    <path class="an-hatch" d="${P(rect(X0 - 55, X0 + 55, 1440, 1570))}${P(rect(X0 - 520, X0 + 520, 170, 200))}"/>
    ${unit}
    <g data-g="sl"><path class="an-hid" d="${P(rect(-480, 480, piv - 260, piv + 260))}${P(rect(-28, 28, piv + 260, piv + 1260))}"/>
      <g data-g="sp"><circle class="an-hid" r="300"/><path class="an-hid" d="M-270 0H270M0 -270V270"/><circle class="an-ch" r="45"/></g></g>
    <path class="an-hid" data-g="hose"/>
    <g data-g="gun"><path class="an-ch" d="${gun}"/></g>
    <path class="an-fall" data-g="air"/>
    <g class="an-lab"><text x="900" y="-1500" data-g="lab">COPE</text></g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["lamp", "sl", "sp", "hose", "gun", "air", "lab"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const us = [0, 1, 2, 3].map((i) => { const e = sec.querySelector(`[data-u="${i}"]`); return { e, c: e.querySelector(".c"), d: e.querySelector(".d") }; });
    return (s) => {
      us.forEach((u, i) => { // slot cur-2 .. cur+1: keluar, diperiksa, di pembalik, masuk
        const j = s.cur - 2 + i, x = (j - s.index) * 1750, cope = j % 2 !== 0;
        const [L, a] = j < s.cur ? [VC.down, Math.PI] : j === s.cur ? [s.flift, s.fang] : [0, 0];
        u.c.style.display = cope ? "" : "none"; u.d.style.display = cope ? "none" : "";
        u.e.setAttribute("transform", `translate(${x.toFixed(1)} ${(-(piv + L * 1000)).toFixed(1)}) rotate(${((a * 180) / Math.PI).toFixed(2)}) translate(0 ${piv})`);
      });
      g.sl.setAttribute("transform", `translate(0 ${(-s.lift * 1000).toFixed(1)})`);
      g.sp.setAttribute("transform", `translate(0 ${-piv}) rotate(${((s.ang * 180) / Math.PI).toFixed(2)})`);
      const gx = X0 + s.gx * 1000, gz = s.gz * 1000;
      g.gun.setAttribute("transform", `translate(${gx.toFixed(1)} ${(-gz).toFixed(1)})`);
      g.hose.setAttribute("d", `M${gx.toFixed(1)} ${(-gz - 310).toFixed(1)}L${X0} -1440`);
      g.air.style.display = s.air ? "" : "none";
      if (s.air) g.air.setAttribute("d", `M${gx.toFixed(1)} ${(-gz).toFixed(1)}V-100`);
      g.lamp.style.opacity = s.lamp ? 1 : 0.25;
      g.lab.style.display = Math.abs(s.index - Math.round(s.index)) < 1e-3 ? "" : "none";
      put(g.lab, s.cur % 2 ? "COPE" : "DRAG");
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Angkat", "mm", -120, 560, 0, (s) => s.lift * 1000], ["Balik", "°", 0, 180, 0, (s) => (s.ang * 180) / Math.PI], ["Penjepit", "mm", 0, 80, 0, (s) => (1 - s.jaw) * 80],
      ["Periksa", "%", 0, 100, 0, (s) => s.chk * 100], ["Line X", "mm", 0, 3500, 0, (s) => s.index * 1750], ["Waktu", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line", KVC.index, 0, 2], ["Angkat", KVC.lift, VC.down, VC.lift], ["Balik", KVC.ang, 0, Math.PI]],
    lamps: [["Line", (s) => s.index % 1 > 1e-4], ["Penjepit", (s) => s.jaw > 0.999], ["Balik", (s) => s.ang > 1e-4 && s.ang < Math.PI - 1e-4], ["Air gun", (s) => s.air > 0]],
    sec: { svg, init },
  };
}

export const VCHECK = { A: ANIM_VC, pose: vcPose, file: "v-check", glb: "glb-vcheck", data: "half", cues: cuesVC, build: vcBuild, panel: vcPanel,
  watch: { moving: ["index", "jaw", "lift", "ang"], flags: ["air"] } };
