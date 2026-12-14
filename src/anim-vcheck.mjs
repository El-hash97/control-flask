// Popup animasi stasiun V/Check (docs/plan-animasi-line.md): flask datang di atas rol dengan rongga sudah di atas (drag sejak
// Mould M/C, cope sesudah dibalik di Drill); di bawah kap berlampu air gun di selang gantung meniup sisa pasir dari rongga.
// Tidak ada pembalikan di stasiun ini. Kerangka popup, suara, dan panel ada di anim3d.mjs.
// Model: asset/3d/v-check.glb dari asset/3d/v_check.py. Dari foto: kap, air gun, baki alat; ukuran dan waktu perkiraan.
import { keyAt, clamp, put, svgPath, cueList } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di line.py / v_check.py
export const VC = { pitch: 1.75, gunTop: 0.31, bal: [0, 0.47, 1.44] };
// lintasan ujung nozzle air gun (mm, relatif posisi periksa) = GUN di v_check.py, dengan detiknya
export const VC_GUN = [[2.4, 300, 300, 700], [3.0, -300, -150, 240], [4.1, 300, -150, 240], [4.4, 300, 80, 240], [5.4, -300, 80, 240], [5.75, 300, 300, 700]];
const vcHalf = (k) => [...k, ...k.map(([t, v]) => [t + 8, v])]; // cope lalu drag dengan gerak yang sama
const vcGun = (i) => vcHalf(VC_GUN.map((g) => [g[0], g[i] / 1000]));
export const KVC = {
  index: [[0, 0], [2, 1], [8, 1], [10, 2]], // line maju dua kali: cope, lalu drag
  gx: vcGun(1), gy: vcGun(2), gz: vcGun(3),
};
const VC_AIR = [[3.0, 4.1], [4.4, 5.4]]; // dua lajur sapuan air gun

export const ANIM_VC = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Roller line", "Cope dari Drill (sudah dibalik) dan drag dari Mould M/C datang di atas line, cavity keduanya di atas.", "Line maju 1,75 m.", 0, [2.6, 1.3, 2.9], [0.8, 0.15, 0], [-0.6, 0, 0]],
    [1.9, "Flask sensor", "Sensor membaca flask di bawah hood.", "Flask terbaca: line berhenti.", 0, [0.05, 0.45, 1.75], [0.7, 0.12, 0.78], [0.1, 0, 0]],
    [2.6, "Lit hood", "Lamp di langit-langit hood menyala; hood menghisap debu yang ditiup dari cavity.", "Hood lamp menyala.", 0, [0.9, 1.0, 2.0], [0, 0.8, -0.6], [-0.2, 0, 0]],
    [3.4, "Air gun", "Air gun di hanging hose menyapu cavity dua lajur dan meniup sisa pasir.", "Air gun menyapu cavity.", 0, [0.75, 1.1, 1.5], [0, 0.3, 0], [-0.15, 0, 0]],
    [5.6, "Cavity check", "Cavity bersih dan menghadap ke atas untuk diperiksa.", "Cavity diperiksa.", 1, [0.4, 0.8, 1.3], [0, 0.15, 0], [0.15, 0, 0]],
    [6.7, "Tool tray", "Finishing tool siap di tool tray hijau di depan untuk merapikan cavity bila perlu.", "Finishing tool di tray depan.", 0, [0.9, 0.9, 1.6], [0, 0.2, 0.64], [-0.2, 0, 0]],
    [8.0, "Drag check", "Line maju: drag masuk dan diperiksa dengan cara yang sama.", "Drag masuk dan diperiksa seperti cope.", 0, [-0.6, 1.8, 3.0], [0.3, 0.45, 0], [0.4, 0, 0]],
  ],
  wide: [[3.0, 2.4, 6.6], [0, 0.5, 0]],
  icons: [
    '<path d="M3 8h18v6H3z"/><circle cx="6" cy="18" r="1.6"/><circle cx="12" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/>',
    '<path d="M2 9h5v6H2zM17 9h5v6h-5zM7 12h10"/>',
    '<path d="M10 2h4v3h-4zM4 5h16v8H4zM8 10h8M8 17l-1 3M12 17v3M16 17l1 3"/>',
    '<path d="M6 3h6v5H6zM9 8v6M7 14h4M9 17v1M7 19v1M11 19v1M14 5h6"/>',
    '<path d="M3 8h18v12H3zM8 8v5h8V8M6 4h12"/>',
    '<path d="M3 14h18l-2 4H5zM7 14V8M11 14V6M15 14V8"/>',
    '<path d="M3 13h18v6H3zM12 3a5 5 0 0 1 5 5M15 6l2 2 2-2"/>',
  ],
};

export function vcPose(t) {
  const k = (n) => keyAt(KVC[n], t), h = t < 8 ? 0 : 1, u = t - 8 * h;
  return {
    index: k("index"), cur: h + 1, gx: k("gx"), gy: k("gy"), gz: k("gz"), // cur = slot flask di posisi periksa
    air: VC_AIR.some(([a, b]) => u > a && u < b) ? 1 : 0, lamp: u > 2.2 ? 1 : 0, chk: clamp((u - VC_AIR[0][0]) / (VC_AIR[1][1] - VC_AIR[0][0]), 0, 1),
  };
}

export function cuesVC(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    for (const [a, b] of tl.air) { add(a, "release"); add(a, "sand", b - a); }
  });
}

const vcNo = (i) => 41 + ((i % 40) + 40) % 40;

function vcBuild({ T3, use, pair, wheels, part, atEdge, paintAt, clayColor, label, lamps, grains }) {
  for (const [n, k, from] of [
    ["floor", 0, [0, -0.3, 0]], ["roll", 0.12, [1.3, 0, 0]], ["tray", 0.56, [0, 0, 0.9]], ["sensor", 0.62, [0, 0, 0.8]], ["panel", 0.92, [0, 0, 0.9]],
  ]) use(`s_${n}`, part(k, from));
  const hood = part(0.35, [0, 0, -0.9]);
  use("s_hood", hood);
  const lamp = use("hoodlamp", hood), lampMat = lamp.children[0].material, lampColor = lampMat.color.clone();
  const mast = part(1);
  use("s_mast", mast);
  const setLamps = lamps(mast, 0.62);
  const beam = use("beam", part(0.66));

  // air gun di selang gantung; selang 1 m diregang dari sambungan gun ke balancer
  const gunPart = part(0.76, [0, 0.6, 0]), gun = use("gun", gunPart), hose = use("hose", gunPart);
  const bal = new T3.Vector3(VC.bal[0], VC.bal[2], -VC.bal[1]), up = new T3.Vector3(0, 1, 0), dir = new T3.Vector3();
  const puff = grains(160);

  // setengah flask di rol, rongga di atas; slot j ganjil = cope, genap = drag
  const units = [-1, 0, 1, 2, 3].map((j, i) => {
    const g = new T3.Group();
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g);
    return { j, g, sets: [pair(j % 2 !== 0 ? "cope_half" : "half", g, atEdge), pair(j % 2 !== 0 ? "sand_cope" : "sand_drag", g, atEdge)], wh: j % 2 !== 0 ? null : wheels(g), ...label(g) }; // hanya drag beroda
  });

  function apply(s, { t, cycle, section }) {
    for (const u of units) {
      const x = (u.j - s.index) * VC.pitch, cut = section && Math.abs(x) < 0.05;
      u.g.position.x = x;
      for (const [A, B] of u.sets) { A.visible = !cut; B.visible = cut; }
      u.wh?.set(x, cut);
      u.label.visible = !cut;
      u.setNo(vcNo(2 * cycle + u.j));
      u.lm.opacity = paintAt(x);
    }
    beam.visible = Math.abs(s.index - Math.round(s.index)) < 1e-4;
    gun.position.set(s.gx, s.gz, -s.gy);
    hose.position.set(gun.position.x, s.gz + VC.gunTop, gun.position.z);
    dir.subVectors(bal, hose.position);
    hose.scale.y = dir.length();
    hose.quaternion.setFromUnitVectors(up, dir.normalize());
    puff(s.air, t, s.gx, 0.07, 0.07, s.gz, 0.1, false, -s.gy);
    const lit = paintAt(0);
    lampMat.color.copy(clayColor).lerp(lampColor, lit);
    lampMat.emissive.copy(lampColor).multiplyScalar(s.lamp ? 1.6 * lit : 0);
    setLamps([s.index % 1 > 1e-4, s.lamp > 0, s.air > 0]);
  }
  const anchor = (i, s) => [
    () => [1.175, 0, 0.4], () => [0.7, 0.15, 0.78], () => [0, 1.4, -0.85], () => [s.gx, s.gz + 0.22, -s.gy],
    () => [0, 0.2, 0.1], () => [0, 0.2, 0.64], () => [(2 - s.index) * VC.pitch, 0.32, 0.1],
  ][i]();
  return { apply, anchor, name: (cycle) => `FLASK ${vcNo(2 * cycle + 1)}` };
}

// skema tampak depan, penampang y=60 mm (mm, x ke kanan = arah datang flask, y svg = -z): posisi periksa di x=0, flask di rol.
// Kap ada di belakang bidang ini: digambar garis putus.
function vcPanel(data) {
  const A = ANIM_VC, { P, both, rect } = svgPath;
  const W = [[500, 0], [530, 0], [530, 252], [780, 252], [780, 282], [530, 282], [530, 297], [500, 297]];
  const wall = both(W), wallC = both(W.map(([x, z]) => [x, 300 - z])); // cope sudah dibalik di Drill: flens di bawah
  const body = (b) => P([...b.map(([x, z]) => [x, z ?? 0]), [496, 0], [-496, 0]]);
  const flask = (cope) => `<g class="${cope ? "c" : "d"}"><path class="an-sand" d="${body(cope ? data.cope : data.drag)}"/><path class="an-hatch" d="${cope ? wallC : wall}"/></g>`;
  const unit = [0, 1, 2].map((i) => `<g data-u="${i}">${flask(true)}${flask(false)}</g>`).join("");
  const rolls = Array.from({ length: 16 }, (_, i) => `<circle class="an-st" cx="${-1325 + 250 * i}" cy="52" r="50"/>`).join("");
  const gun = P(rect(-5, 5, 0, 150)) + P(rect(-17, 17, 150, 270)) + P(rect(17, 50, 160, 262));
  const svg = `<svg viewBox="-1400 -2120 3900 3200" role="img" aria-label="Skema tampak depan stasiun V/Check: flask di atas roller dengan cavity di atas; air gun di bawah lit hood meniup cavity">
    <path class="an-bl" d="M-1400 150H2500"/>${rolls}
    <path class="an-hid" d="${P(rect(-650, 650, 380, 1450))}${P(rect(-180, 180, 1450, 2100))}"/>
    <path class="an-ch" data-g="lamp" d="${P(rect(-350, 350, 1405, 1425))}"/>
    <path class="an-hatch" d="${P(rect(-55, 55, 1440, 1570))}${P(rect(-520, 520, 170, 200))}"/>
    ${unit}
    <path class="an-hid" data-g="hose"/>
    <g data-g="gun"><path class="an-ch" d="${gun}"/></g>
    <path class="an-fall" data-g="air"/>
    <g class="an-lab"><text x="1300" y="-1500" data-g="lab">COPE</text></g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["lamp", "hose", "gun", "air", "lab"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const us = [0, 1, 2].map((i) => { const e = sec.querySelector(`[data-u="${i}"]`); return { e, c: e.querySelector(".c"), d: e.querySelector(".d") }; });
    return (s) => {
      us.forEach((u, i) => { // slot cur-1 .. cur+1: keluar, diperiksa, masuk
        const j = s.cur - 1 + i, cope = j % 2 !== 0;
        u.c.style.display = cope ? "" : "none"; u.d.style.display = cope ? "none" : "";
        u.e.setAttribute("transform", `translate(${((j - s.index) * 1750).toFixed(1)} 0)`);
      });
      const gx = s.gx * 1000, gz = s.gz * 1000;
      g.gun.setAttribute("transform", `translate(${gx.toFixed(1)} ${(-gz).toFixed(1)})`);
      g.hose.setAttribute("d", `M${gx.toFixed(1)} ${(-gz - 310).toFixed(1)}L0 -1440`);
      g.air.style.display = s.air ? "" : "none";
      if (s.air) g.air.setAttribute("d", `M${gx.toFixed(1)} ${(-gz).toFixed(1)}V-180`);
      g.lamp.style.opacity = s.lamp ? 1 : 0.25;
      g.lab.style.display = Math.abs(s.index - Math.round(s.index)) < 1e-3 ? "" : "none";
      put(g.lab, s.cur % 2 ? "COPE" : "DRAG");
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Nozzle X", "mm", -300, 300, 0, (s) => s.gx * 1000], ["Nozzle Y", "mm", -150, 300, 0, (s) => s.gy * 1000], ["Height", "mm", 240, 700, 0, (s) => s.gz * 1000],
      ["Inspect", "%", 0, 100, 0, (s) => s.chk * 100], ["Line X", "mm", 0, 3500, 0, (s) => s.index * 1750], ["Time", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line", KVC.index, 0, 2], ["Height", KVC.gz, 0.24, 0.7], ["Sweep", KVC.gx, -0.3, 0.3]],
    lamps: [["Line", (s) => s.index % 1 > 1e-4], ["Hood lamp", (s) => s.lamp > 0], ["Air gun", (s) => s.air > 0], ["Done", (s) => s.chk >= 1]],
    sec: { svg, init },
  };
}

export const VCHECK = { A: ANIM_VC, pose: vcPose, file: "v-check", glb: "glb-vcheck", data: "half", cues: cuesVC, build: vcBuild, panel: vcPanel,
  watch: { moving: ["index"], flags: ["air"] } };
