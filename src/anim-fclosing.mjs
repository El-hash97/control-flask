// Popup animasi F/Closing (docs/plan-animasi-line.md): cope (sudah dibalik di C/S Jig, rongga di bawah) dijepit di bush,
// diangkat, lalu diturunkan ke drag berinti; transfer car membawa flask tertutup ke belakang. Kerangka popup, suara, dan panel ada di anim3d.mjs.
// Model: asset/3d/f-closing.glb dari asset/3d/f_closing.py. Ukuran dan waktu diperkirakan dari video.
import { keyAt, put, svgPath, cueList } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di f_closing.py
export const FC = { pitch: 1.75, flaskH: 0.3, bushZ: 0.15, jaw: 0.08, liftUp: 0.45, close: 0.3, carAway: 2.1 };
export const KFC = {
  index: [[0, 0], [2, 1], [7.6, 1], [9.6, 2]],                         // line maju dua kali: cope masuk, lalu drag masuk
  car: [[2.1, 0], [4.3, 1], [12.8, 1], [15.2, 0]],                     // 1 = di belakang, flask tertutup sudah diturunkan
  jaw: [[3.9, 0], [4.5, 1], [11.7, 1], [12.3, 0]],                     // 1 = pin penjepit di dalam bush
  lift: [[4.6, 0], [5.8, FC.liftUp], [9.8, FC.liftUp], [11.2, FC.close], [12.4, FC.close], [13.6, 0]],
};

export const ANIM_FC = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Roller line", "Cope di short roller, drag dengan wheel di rail.", "Cope masuk dari kanan; closed mould keluar ke transfer car.", 0, [2.2, 2.0, 3.0], [0.6, 0.1, 0], [-0.6, 0, 0]],
    [2.1, "Transfer car", "Transfer car membawa closed mould ke belakang, ke pouring line.", "Transfer car berangkat dengan closed mould, lalu kembali kosong.", 0, [-3.6, 1.9, 2.6], [-1.75, -0.1, -0.6], [0.4, 0, -0.2]],
    [3.8, "Bush clamp", "Clamp pin masuk 80 mm ke bush di tengah dinding cope.", "Clamp kiri-kanan menutup ke bush cope.", 0, [2.0, 0.4, 1.1], [0, 0.15, 0.6], [0, 0.05, 0.15]],
    [5.9, "Lift arm", "Lift arm mengangkat cope 450 mm, di atas guide pin. Cope sudah dibalik di C/S Jig: cavity-nya menghadap ke bawah.", "Cope diangkat dan menunggu drag.", 0, [3.0, 1.5, 1.5], [0, 0.6, 0], [0, 0.1, 0.5]],
    [7.5, "Drag in", "Drag berisi core (C/S Jig) berhenti di bawah cope.", "Drag berisi core masuk di bawah cope yang menunggu.", 0, [2.6, 1.5, 2.4], [0.8, 0.45, 0], [-0.5, 0, 0]],
    [9.7, "Guide pin", "Dua guide pin di flange drag masuk ke lubang flange cope.", "Cope turun 150 mm; guide pin menuntun ke drag.", 1, [-0.95, 0.8, 2.5], [-0.45, 0.4, -0.2], [0.25, 0, 0]],
    [11.5, "Release", "Clamp dibuka, lift arm turun kembali.", "Clamp lepas, lift arm kembali ke posisi awal.", 0, [-2.4, 0.9, 1.4], [0, 0.35, 0.55], [0.3, 0, 0]],
    [13.9, "Mould closed", "Satu mould: cavity cope dan drag mengapit core; pouring cup di atas.", "Closed mould siap dituang: lanjut ke pouring line.", 1, [0.5, 1.0, 2.4], [0, 0.35, -0.2], [-0.3, 0, 0]],
  ],
  wide: [[3.6, 2.5, 6.9], [-0.35, 0.7, -0.2]],
  icons: [
    '<path d="M4 5h16v8H4z"/><circle cx="5" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="19" cy="18" r="2"/>',
    '<path d="M2 8h12v7H2zM16 11.5h6M19.5 9l2.5 2.5-2.5 2.5"/><circle cx="5" cy="18.5" r="1.6"/><circle cx="11" cy="18.5" r="1.6"/>',
    '<circle cx="12" cy="12" r="3"/><path d="M2 12h5M17 12h5M4.5 9.5 7 12l-2.5 2.5M19.5 9.5 17 12l2.5 2.5"/>',
    '<path d="M12 21V8M8 12l4-4 4 4M5 3h14v3H5z"/>',
    '<path d="M3 3h13v6H3zM3 14h13v6H3zM22 17h-4M20 15l-2 2 2 2"/>',
    '<path d="M3 3h18v6H3zM3 15h18v6H3zM8 9v6M16 9v6"/>',
    '<circle cx="12" cy="12" r="3"/><path d="M2 12h5M17 12h5M4.5 9.5 2 12l2.5 2.5M19.5 9.5 22 12l-2.5 2.5"/>',
    '<path d="M4 5h16v14H4zM4 12h16M11 5V2h2v3"/>',
  ],
};

export function fcPose(t) {
  const k = (n) => keyAt(KFC[n], t), lift = k("lift");
  // cope ikut lengan selama dijepit; sesudah dilepas duduk di drag. Cope selalu terbalik (copeRot 1 = 180°, dari C/S Jig)
  return { index: k("index"), car: k("car"), jaw: k("jaw"), lift, copeY: t < 12.4 ? lift : FC.close, copeRot: 1 };
}

export function cuesFC(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    for (const m of tl.car) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.jaw) if (m.up) add(m.end, "louvre"); else add(m.start, "release");
    for (const m of tl.lift) { add(m.start, "ram", m.end - m.start); add(m.end, !m.up && Math.abs(m.to - FC.close) < 1e-3 ? "squeeze" : "stop"); } // cope duduk di drag
  });
}

const no = (i) => 41 + ((i % 40) + 40) % 40; // nomor flask: cope genap, drag ganjil

function fcBuild({ T3, use, pair, wheels, part, atEdge, paintAt, label, lamps }) {
  for (const [n, k, from] of [
    ["floor", 0, [0, -0.3, 0]], ["roll", 0.12, [1.3, 0, 0]], ["xrail", 0.2, [0, 0, -0.9]], ["post", 0.28], ["beam", 0.4], ["cyl", 0.5],
    ["guard", 0.58, [0, 0, 0.8]], ["hyd", 0.64, [0.9, 0, 0]], ["hose", 0.7], ["panel", 0.92, [0, 0, 0.9]],
  ]) use(`s_${n}`, part(k, from));
  const mast = part(1);
  use("s_mast", mast);
  const setLamps = lamps(mast, 0.56);

  // transfer car: digambar di x=0, berjalan ke belakang (-z) dan hilang di bidang potong belakang
  const car = new T3.Group();
  part(0.36, [0, 0, -0.9]).add(car);
  use("car", car, 0, 0, 0, atEdge);

  // setengah flask di rol; cope terbalik pada sumbu bush (z = BUSH_Z), nomornya dicat terbalik supaya terbaca
  const unit = (cope, k) => {
    const g = new T3.Group(), inner = new T3.Group();
    part(k, [1.3, 0, 0]).add(g);
    g.add(inner);
    if (cope) inner.position.y = -FC.bushZ;
    const sets = [pair(cope ? "cope_half" : "half", inner, atEdge), pair(cope ? "sand_cope" : "sand_drag", inner, atEdge), ...(cope ? [] : [pair("core", inner, atEdge), pair("pins", inner, atEdge)])];
    return { g, cope, sets, wh: cope ? null : wheels(inner), ...label(inner, cope) }; // hanya drag beroda
  };
  const place = (u, x, y, rot, cut, n, z = 0) => {
    u.g.position.set(x, (u.cope ? FC.bushZ : 0) + y, z);
    u.g.rotation.z = -rot * Math.PI;
    for (const [a, b] of u.sets) { a.visible = !cut; b.visible = cut; }
    u.wh?.set(x, cut);
    u.label.visible = !cut;
    u.setNo(no(n));
    u.lm.opacity = paintAt(x);
  };
  const prev = [unit(false, 0.4), unit(true, 0.42)], cur = [unit(true, 0.46), unit(false, 0.48)], next = [unit(true, 0.5), unit(false, 0.52)];

  // lengan angkat kiri-kanan: sisi belakang = sisi depan diputar 180° pada sumbu tegak
  const arms = [-1, 1].map((side, i) => {
    const g = new T3.Group(), spin = new T3.Group(), jaw = new T3.Group();
    part(0.8 + i * 0.03).add(g);
    g.rotation.y = side < 0 ? 0 : Math.PI;
    const lift = use("lift", g);
    g.add(spin);
    use("spin", spin);
    spin.add(jaw);
    use("jaw", jaw);
    return { g, side, lift, spin, jaw };
  });

  function apply(s, { t, cycle, section }) {
    const P = FC.pitch, i1 = Math.min(s.index, 1), at = (x) => section && Math.abs(x) < 0.05, c = 2 * cycle + 2;
    // flask tertutup siklus lalu: ke transfer car, lalu ke belakang
    const xc = -i1 * P, zc = -s.car * FC.carAway;
    place(prev[0], xc, 0, 0, at(xc), c - 1, zc);
    place(prev[1], xc, FC.close, 1, at(xc), c - 2, zc);
    for (const u of prev) u.g.visible = t < 12.8; // car kembali kosong
    place(cur[0], (1 - i1) * P, s.copeY, s.copeRot, at((1 - i1) * P), c);
    place(cur[1], (2 - s.index) * P, 0, 0, at((2 - s.index) * P), c + 1);
    place(next[0], (3 - s.index) * P, 0, 1, false, c + 2);
    place(next[1], (4 - s.index) * P, 0, 0, false, c + 3);
    car.position.set(-P, 0, zc);
    for (const a of arms) {
      a.g.visible = !(section && a.side < 0); // penampang: lengan depan disembunyikan, lengan belakang terlihat di bush
      a.lift.position.y = s.lift;
      a.spin.position.y = FC.bushZ + s.lift;
      a.jaw.position.z = -s.jaw * FC.jaw;
    }
    setLamps([!(s.jaw > 0.5), s.jaw > 0.5, false]);
  }
  const anchor = (i, s, section) => [
    () => [2.1, -0.02, 0.42], () => [-FC.pitch - 0.5, -0.15, 0.56 - s.car * FC.carAway], () => [0, FC.bushZ + s.copeY, section ? -0.6 : 0.62],
    () => [0, 0.35 + s.lift, 0.76], () => [(2 - s.index) * FC.pitch + 0.4, 0.3, 0.5], () => [-0.71, 0.4, section ? 0 : 0.1],
    () => [0.17, FC.bushZ + s.lift, 0.72], () => [0.55, 0.62, section ? 0 : 0.5],
  ][i]();
  return { apply, anchor, name: (cycle) => `FLASK ${no(2 * cycle + 2)}/${no(2 * cycle + 3)}` };
}

// skema penampang y=0 dilihat dari depan (mm, y ke bawah = -z): flask di stasiun, cope terbalik diangkat di sumbu bush
function fcPanel(data) {
  const A = ANIM_FC, { P, both, rect } = svgPath;
  const wall = both([[500, 0], [600, 0], [600, 26], [530, 26], [530, 268], [640, 268], [640, 252], [683, 252], [683, 282], [650, 282], [650, 300], [500, 300]]) + both(rect(737, 780, 252, 282));
  const sand = (prof) => P([[-498, 0], ...prof.map(([x, z]) => [x, z ?? 0]), [498, 0]]); // sprue tembus: tanpa muka atas
  const core = P([...data.core.map(([x, , z]) => [x, z]), ...[...data.core].reverse().map(([x, z]) => [x, z])]);
  const drag = (n) => `<g data-g="${n}"><path class="an-sand" d="${sand(data.drag)}"/><path class="an-core" d="${core}"/><path class="an-hatch" d="${wall}"/><path class="an-ch" d="${both(rect(685, 735, 226, 380))}"/></g>`;
  const cope = (n) => `<g data-g="${n}"><path class="an-sand" d="${sand(data.cope)}"/><path class="an-hatch" d="${wall}"/></g>`;
  const svg = `<svg viewBox="-1250 -1680 2500 1830" role="img" aria-label="Penampang tengah F/Closing: drag berisi core di rail, cope terbalik yang diangkat pada sumbu bush, lalu duduk di drag">
    <path class="an-axis" d="M0 -1680V150"/>
    ${Array.from({ length: 9 }, (_, i) => `<circle class="an-st" cx="${-875 + 250 * i}" cy="52" r="50"/>`).join("")}
    ${drag("pd")}${cope("pc")}${drag("cd")}${cope("cc")}
    <g data-g="arm"><circle class="an-hid" r="160"/><path class="an-hid" d="M0 0H160"/><circle class="an-or" data-g="pin" r="26"/></g>
    <g data-g="dim" class="an-dim"><path data-g="dimp"/><text data-g="dimt" x="-1240"></text></g>
    <g class="an-lab"><text x="1230" data-g="lc">COPE</text><text x="1230" y="-130" data-g="ld">DRAG</text></g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["pd", "pc", "cd", "cc", "arm", "pin", "dim", "dimp", "dimt", "lc", "ld"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const tr = (el, x, y, deg = 0) => el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})${deg ? ` rotate(${deg.toFixed(2)} 0 -150)` : ""}`);
    return (s) => {
      const i1 = Math.min(s.index, 1), mm = (v) => v * 1000;
      tr(g.pd, -i1 * 1750, 0); tr(g.pc, -i1 * 1750, -300, 180);
      tr(g.cd, (2 - s.index) * 1750, 0); tr(g.cc, (1 - i1) * 1750, -mm(s.copeY), s.copeRot * 180);
      g.arm.setAttribute("transform", `translate(0 ${(-150 - mm(s.lift)).toFixed(1)})`);
      g.pin.style.opacity = s.jaw;
      // di stasiun: flask tertutup lama, lalu cope dan drag siklus ini
      const old = s.index < 0.5, copeIn = old || i1 > 0.5, dragIn = old || s.index > 1.5, cy = old ? FC.close : s.copeY;
      g.lc.style.display = copeIn ? "" : "none";
      g.lc.setAttribute("y", -mm(cy) - 130);
      g.ld.style.display = dragIn ? "" : "none";
      // ukuran: tinggi angkat sebelum drag masuk, celah ke drag sesudahnya
      let z0 = 0, z1 = 0;
      if (s.index > 1.999) [z0, z1] = [300, mm(s.copeY)];
      else if (s.index >= 1 && s.copeY > 0.005) [z0, z1] = [0, mm(s.copeY)];
      const show = z1 - z0 > 5;
      g.dim.style.display = show ? "" : "none";
      if (show) {
        g.dimp.setAttribute("d", `M-1000 ${-z0}H-940M-1000 ${-z1}H-940M-970 ${-z0}V${-z1}`);
        g.dimt.setAttribute("y", -(z0 + z1) / 2 + 22);
        put(g.dimt, `${Math.round(z1 - z0)} mm`);
      }
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Arm Z", "mm", 0, 450, 0, (s) => s.lift * 1000], ["Gap", "mm", 0, 450, 0, (s) => Math.max(0, s.copeY - FC.close) * 1000], ["Clamp", "mm", 0, 80, 0, (s) => s.jaw * 80],
      ["Line X", "mm", 0, 3500, 0, (s) => s.index * 1750], ["Transfer car", "mm", 0, 2100, 0, (s) => s.car * 2100], ["Time", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line", KFC.index, 0, 2], ["Car", KFC.car, 0, 1], ["Clamp", KFC.jaw, 0, 1], ["Arm", KFC.lift, 0, FC.liftUp]],
    lamps: [["Line", (s) => s.index % 1 > 1e-4], ["Car", (s) => s.car > 0 && s.car < 1], ["Clamp", (s) => s.jaw > 0.99], ["Seated", (s) => s.index > 1.999 && Math.abs(s.copeY - FC.close) < 1e-4]],
    sec: { svg, init },
  };
}

export const FCLOSING = { A: ANIM_FC, pose: fcPose, file: "f-closing", glb: "glb-fclosing", data: "half", cues: cuesFC, build: fcBuild, panel: fcPanel,
  clip: [[0, 0, 1, 1.45]], watch: { moving: ["index", "car", "jaw", "lift"] } };
