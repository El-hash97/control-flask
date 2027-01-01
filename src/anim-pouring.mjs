// Popup animasi stasiun Pouring (docs/plan-animasi-line.md): closed mould dari F/Closing maju di pouring line; ladle bertutup
// di bail pada hook chain hoist monorail tergantung di samping flask (lorong operator), dimiringkan dengan handwheel di
// belakangnya, diturunkan sejajar mould, lalu spout menuang molten iron ke pouring cup kotak di pojok sisi operator.
// Logam turun lewat sprue dan runner dan mengisi cavity dari bawah. Kerangka popup, suara, dan panel ada di anim3d.mjs.
// Model: asset/3d/pouring.glb dari asset/3d/pouring.py. Dari foto pouring1; ukuran, sudut, dan waktu perkiraan.
import { keyAt, clamp, svgPath, cueList } from "./anim3d.mjs";

// ukuran gerak (m, °), sama dengan parameter di pouring.py / line.py
export const PO = { pitch: 1.6, flaskH: 0.3, xl: -0.4, cupY: -0.26, yt: -0.808, zt: 1.208, drop: 0.4, tilt: 40, pre: 0.625, ratio: 12, hw: [-0.69, 0, 0.2],
  lip: [0, 0.489, 0.27], hookTop: 1.42, cableZ: 1.12, hoistZ: 3.0, melt: [0.17, 0.584], runner: 0.34 };
export const KPO = {
  index: [[0, 0], [2.2, 1]],                                                                    // line maju satu pitch
  tilt: [[3.0, 0], [4.2, PO.pre], [5.6, PO.pre], [6.3, 1], [10.9, 1], [11.5, PO.pre], [12.9, PO.pre], [14.1, 0]], // 1 = 40°
  hoist: [[4.3, 0], [5.5, 1], [11.6, 1], [12.8, 0]],                                            // 1 = turun 400 mm
  level: [[6.35, 0], [10.0, 0.72], [10.85, 1]],                                                 // muka logam: dasar cavity -> penuh
};
const PO_FLOW = [6.15, 10.9]; // aliran keluar spout: ladle hampir miring penuh sampai mulai ditegakkan

export const ANIM_PO = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Pouring line", "Closed mould dari F/Closing (pouring cup di atas) maju satu pitch di pouring line; samping flask tertutup, nomornya terlihat lewat celah.", "Pouring line maju 1,6 m; mould berikutnya berhenti di bawah ladle.", 0, [3.0, 1.9, 4.2], [0.6, 0.4, 0], [-0.5, 0, 0]],
    [2.0, "Chain hoist", "Chain hoist di trolley monorail menggantung ladle lewat hook dan bail, di samping flask.", "Ladle tegak menggantung di samping mould.", 0, [1.8, 2.9, 3.6], [-0.4, 2.4, 0.85], [-0.3, 0, 0]],
    [3.0, "Handwheel", "Handwheel di belakang ladle memutar roda gigi di gearbox; trunnion memiringkan ladle 25° sebelum turun.", "Ladle dimiringkan 25° di samping mould.", 0, [-2.9, 2.0, 2.6], [-0.8, 1.3, 0.85], [0, 0.05, 0.15]],
    [4.3, "Hoist down", "Hoist, diatur lewat pendant di kanan handwheel, menurunkan ladle 400 mm sampai sejajar mould.", "Ladle turun sejajar mould; spout di atas pouring cup.", 0, [-2.5, 1.9, 3.3], [-0.5, 1.0, 0.75], [-0.2, -0.2, 0]],
    [5.6, "Molten iron", "Ladle miring 40°: molten iron mengalir dari spout ke pouring cup.", "Molten iron mengalir dari spout.", 0, [-2.2, 1.2, -0.1], [-0.4, 0.75, 0.3], [0.15, 0, 0.15]],
    [7.0, "Sprue", "Logam turun lewat sprue ke runner di parting line, lalu masuk cavity.", "Logam turun lewat sprue dan runner.", 1, [0.0, 0.8, 1.6], [-0.4, 0.42, 0.22], [0.1, 0, 0]],
    [8.4, "Cavity fill", "Cavity drag dan cope terisi dari bawah, mengelilingi core, sampai pouring cup penuh.", "Cavity terisi dari bawah sampai pouring cup penuh.", 1, [0.3, 0.9, 2.4], [-0.05, 0.36, 0.15], [-0.2, 0, 0]],
    [10.9, "Ladle back", "Ladle ditegakkan sedikit supaya aliran putus, lalu hoist mengangkatnya.", "Aliran putus; ladle naik.", 0, [2.0, 1.9, 3.4], [-0.4, 1.0, 0.75], [-0.3, 0.1, 0]],
    [12.9, "Poured mould", "Pouring cup menyala: mould berisi molten iron mendingin di pouring line, lalu ke cooling.", "Mould sudah dituang; lanjut ke mould berikutnya.", 0, [0.45, 1.25, 0.15], [-0.4, 0.6, 0.3], [-0.12, 0, 0]],
  ],
  wide: [[3.9, 3.1, 8.2], [-0.1, 1.2, 0]],
  icons: [
    '<path d="M3 9h18v7H3z"/><circle cx="7" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/><path d="M10 5h4M12 3v4"/>',
    '<path d="M3 3h18M9 3v4h6V3M12 7v5M10 14a2 2 0 1 0 4 0v-2"/>',
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v6M12 14v6M4 12h6M14 12h6"/>',
    '<path d="M12 3v12M8 11l4 4 4-4M5 20h14"/>',
    '<path d="M4 6l9-2 3 7-9 3zM14 10c3 2 3 6 3 10"/>',
    '<path d="M6 3h12l-4 5v8h-4V8zM6 20h12"/>',
    '<path d="M4 4h16v16H4z"/><path d="M4 14h16" stroke-dasharray="2 2"/><path d="M4 17h16"/>',
    '<path d="M12 21V9M8 13l4-4 4 4M6 3h12v3H6z"/>',
    '<path d="M3 10h18v10H3zM9 10V7h2v3"/><circle cx="10" cy="6" r="1"/>',
  ],
};

export function poPose(t) {
  const k = (n) => keyAt(KPO[n], t), [a, b] = PO_FLOW;
  // sA: ujung aliran turun dari bibir ke runner; sB: sesudah aliran putus, ekornya jatuh
  return { index: k("index"), tilt: k("tilt"), hoist: k("hoist"), level: k("level"),
    sA: clamp((t - a) / 0.2, 0, 1), sB: clamp((t - b) / 0.25, 0, 1), pour: t > a && t < b ? 1 : 0 };
}

export function cuesPO(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    for (const m of tl.hoist) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.tilt) add(m.start, "louvre"); // worm gear handwheel
    for (const [a, b] of tl.pour) add(a, "pour", b - a);
  });
}

const poNo = (i) => 41 + ((i % 40) + 40) % 40; // nomor flask: cope genap, drag ganjil

function poBuild({ T3, use, pair, wheels, part, atEdge, paintAt, label, edge }) {
  for (const [n, k, from] of [["floor", 0, [0, -0.3, 0]], ["roll", 0.12, [1.3, 0, 0]], ["side", 0.26, [0, 0, 0.9]], ["hood", 0.32, [0, 0, -0.9]], ["mono", 0.5, [0, 0.9, 0]], ["hoist", 0.62, [0, 0.9, 0]]])
    use(`s_${n}`, part(k, from));

  const side = use("s_side0", part(0.28, [0, 0, 0.9])); // penutup samping mould yang dituang

  // ladle: bail + gearbox di hook (turun-naik), ladle miring pada trunnion (sumbu x), handwheel berputar pada sumbunya
  const rigPart = part(0.74, [0, 0.9, 0]), rig = new T3.Group(), tilt = new T3.Group(), lip = new T3.Group();
  rigPart.add(rig);
  use("bail", rig);
  rig.add(tilt);
  const pool = []; // muka molten iron di dalam ladle (atas ladle terbuka, tutup hanya setengah)
  use("ladle", tilt).traverse((o) => { if (o.isMesh && /^lamp/.test(o.material.name)) pool.push(o); });
  lip.position.set(PO.lip[0], PO.lip[2], -PO.lip[1]);
  tilt.add(lip);
  const wheel = use("hwheel", rig);
  wheel.position.set(PO.hw[0], PO.hw[2], -PO.hw[1]);
  const chain = use("chain", rigPart), cable = use("kabel", rigPart), stream = use("stream"), v = new T3.Vector3();

  // logam cair menyala; dipotong di tepi lantai; mould yang sedang dituang memotongnya juga di muka logam
  let melt = null;
  stream.traverse((o) => { if (o.isMesh) melt = o.material; });
  melt.color.setRGB(0.12, 0.025, 0); // terang sendiri: emisi besar dipudarkan tone mapping jadi pucat
  melt.emissive.setRGB(1, 0.36, 0.04);
  melt.clippingPlanes = edge;
  for (const o of pool) o.material = melt;
  const level = new T3.Plane(new T3.Vector3(0, -1, 0), 0), filling = Object.assign(melt.clone(), { clippingPlanes: [...edge, level], side: T3.DoubleSide });

  // closed mould di rel: k <= 0 sudah dituang, k = 1 dituang siklus ini, k >= 2 belum
  const units = [-2, -1, 0, 1, 2, 3].map((k, i) => {
    const g = new T3.Group(), top = new T3.Group();
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g);
    top.position.y = PO.flaskH;
    g.add(top);
    const m = pair("melt", g);
    if (k === 1) for (const x of m) x.traverse((o) => { if (o.isMesh) o.material = filling; });
    return { k, g, sets: [pair("mould", g, atEdge)], melt: m, wh: wheels(g), drag: label(g), cope: label(top) }; // hanya drag beroda
  });

  function apply(s, { cycle, section }) {
    level.constant = PO.melt[0] + s.level * (PO.melt[1] - PO.melt[0]) + 0.002; // +2 mm: muka atas tidak ikut terpotong saat penuh
    for (const u of units) {
      const x = (u.k - s.index) * PO.pitch, cut = section && Math.abs(x) < 0.05, paint = paintAt(x);
      const full = paint > 0.5 && (u.k <= 0 || (u.k === 1 && s.level > 0)), n = cycle + u.k - 1;
      u.g.position.x = x;
      for (const [a, b] of u.sets) { a.visible = !cut; b.visible = cut; }
      u.melt[0].visible = full && !cut;
      u.melt[1].visible = full && cut;
      u.wh.set(x, cut);
      for (const [L, no] of [[u.drag, 2 * n + 1], [u.cope, 2 * n]]) { L.label.visible = !cut; L.setNo(poNo(no)); L.lm.opacity = paint; }
    }
    const y = PO.zt - PO.drop * s.hoist, a = s.tilt * PO.tilt * Math.PI / 180;
    rig.position.set(PO.xl, y, -PO.yt);
    tilt.rotation.x = -a;
    wheel.rotation.x = -a * PO.ratio; // sumbu handwheel searah line
    for (const o of pool) o.visible = paintAt(PO.xl) > 0.5;
    rig.visible = chain.visible = cable.visible = side.visible = !section; // penampang: ladle dan penutup samping di depan bidang potong disembunyikan, alirannya tetap
    chain.position.set(PO.xl, PO.hoistZ, -PO.yt);
    chain.scale.y = PO.hoistZ - y - PO.hookTop;
    cable.position.copy(chain.position);
    cable.scale.y = PO.hoistZ - y - PO.cableZ;
    stream.visible = s.sA > 0 && s.sB < 1;
    if (stream.visible) {
      // bibir dari matriks lokal tilt dan rig (bingkai part = root): offset pembuka part bisa basi saat melompat waktu
      tilt.updateMatrix();
      rig.updateMatrix();
      v.copy(lip.position).applyMatrix4(tilt.matrix).applyMatrix4(rig.matrix);
      const fall = v.y - PO.runner, top = v.y - s.sB * fall, bot = v.y - s.sA * fall;
      stream.position.set(v.x, top, v.z);
      stream.scale.y = Math.max(top - bot, 1e-4);
    }
  }
  const anchor = (i, s, section) => {
    const y = PO.zt - PO.drop * s.hoist;
    return [
      [(1 - s.index) * PO.pitch + 0.45, 0.32, 0.52], [PO.xl, PO.hoistZ + 0.12, -PO.yt + 0.17], [PO.xl + PO.hw[0], y + PO.hw[2] + 0.27, -PO.yt - PO.hw[1]],
      [PO.xl, (PO.hoistZ + y + PO.hookTop) / 2, -PO.yt], [PO.xl, 0.7, -PO.cupY], [PO.xl, 0.45, -PO.cupY + (section ? 0 : 0.1)], [0.1, 0.38, section ? 0.15 : 0.3],
      [PO.xl, y - 0.2, -PO.yt + 0.36], [(1 - s.index) * PO.pitch + PO.xl + 0.06, 0.6, -PO.cupY + 0.08],
    ][i];
  };
  return { apply, anchor, name: (cycle) => `FLASK ${poNo(2 * cycle)}/${poNo(2 * cycle + 1)}` };
}

// skema tampak depan, penampang bertangga lewat pouring cup dan runner (mm, x ke kanan = arah datang mould, y svg = -z): mould
// dituang di x=0 sesudah line maju.
// Ladle, bail, dan handwheel ada di depan bidang ini: garis putus. Handwheel tampak dari samping (sumbunya searah line).
function poPanel(data) {
  const A = ANIM_PO, { P, both, rect } = svgPath, mm = (v) => v * 1000;
  const half = [[500, 0], [530, 0], [530, 252], [780, 252], [780, 282], [530, 282], [530, 297], [500, 297]];
  const wall = both(half) + both(half.map(([x, z]) => [x, 300 + z])); // cope dibalik dua kali (Drill, C/S Jig): flens di atas
  const rects = (list, z1 = Infinity) => list.filter((r) => r[2] < z1).map(([x0, x1, a, b]) => P(rect(x0, x1, a, Math.min(b, z1)))).join("");
  const cav = rects(data.melt), core = rects(data.core);
  const unit = (k) => `<g data-u="${k}"><path class="an-sand" d="${P(rect(-498, 498, 0, 600))}"/><path class="an-wh" d="${cav}"/>
    <path class="an-melt" data-g="m${k}" d="${k === 0 ? cav : ""}"/><path class="an-core" d="${core}"/><path class="an-hatch" d="${wall}"/>
    ${[-480, 480].map((x) => `<circle class="an-st" cx="${x}" cy="60" r="60"/>`).join("")}</g>`;
  const svg = `<svg viewBox="-1150 -1750 2300 1880" role="img" aria-label="Skema tampak depan stasiun Pouring: closed mould terpotong lewat pouring cup dan runner, ladle di depan bidang potong, aliran molten iron ke pouring cup, dan muka logam yang naik di cavity">
    <path class="an-bl" d="M-1150 120H1150"/>
    ${[0, 1, 2].map(unit).join("")}
    <path class="an-hid" data-g="chain"/><path class="an-hid" data-g="rig"/>
    <g data-g="wheel"><path class="an-hid" d="${P(rect(-14, 14, -270, 270))}M14 0H-100"/></g>
    <path class="an-ms" data-g="flow"/></svg>`;
  const corners = [[-290, -560], [290, -560], [-352, 254], [352, 254], [-358, 328], [358, 328], [500, 240], [500, 300]]; // profil ladle (y, z) dengan spout
  const init = (sec) => {
    const g = Object.fromEntries(["chain", "rig", "wheel", "flow", "m1"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const us = [0, 1, 2].map((k) => sec.querySelector(`[data-u="${k}"]`));
    let lv = -1;
    return (s) => {
      us.forEach((e, k) => e.setAttribute("transform", `translate(${((k - s.index) * 1600).toFixed(1)} 0)`));
      const z = s.level > 0 ? mm(PO.melt[0] + s.level * (PO.melt[1] - PO.melt[0])) : 0;
      if (z !== lv) { lv = z; g.m1.setAttribute("d", z ? rects(data.melt, z) : ""); }
      const a = s.tilt * PO.tilt * Math.PI / 180, zt = mm(PO.zt - PO.drop * s.hoist), x = mm(PO.xl);
      const zs = corners.map(([y, h]) => -y * Math.sin(a) + h * Math.cos(a)), z0 = zt + Math.min(...zs), z1 = zt + Math.max(...zs);
      g.rig.setAttribute("d", P(rect(x - 352, x + 352, z0, z1)) + P(rect(x - 540, x + 540, zt + 950, zt + 1060)) + P(rect(x - 482, x - 442, zt - 90, zt + 950)) + P(rect(x + 442, x + 482, zt - 90, zt + 950)));
      g.chain.setAttribute("d", `M${x} ${-(zt + 1420)}V-1750`);
      g.wheel.setAttribute("transform", `translate(${x + mm(PO.hw[0])} ${-(zt + mm(PO.hw[2]))})`);
      const on = s.sA > 0 && s.sB < 1, lipZ = zt - mm(PO.lip[1]) * Math.sin(a) + mm(PO.lip[2]) * Math.cos(a), fall = lipZ - mm(PO.runner);
      g.flow.style.display = on ? "" : "none";
      if (on) g.flow.setAttribute("d", `M${x} ${-(lipZ - s.sB * fall)}V${-(lipZ - s.sA * fall)}`);
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Tilt", "°", 0, PO.tilt, 0, (s) => s.tilt * PO.tilt], ["Hoist", "mm", 0, 400, 0, (s) => s.hoist * 400],
      ["Handwheel", "rev", 0, 1.33, 2, (s) => s.tilt * PO.tilt * PO.ratio / 360],
      ["Fill", "%", 0, 100, 0, (s) => s.level * 100], ["Line X", "mm", 0, 1600, 0, (s) => s.index * 1600], ["Time", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line", KPO.index, 0, 1], ["Tilt", KPO.tilt, 0, 1], ["Hoist", KPO.hoist, 0, 1], ["Fill", KPO.level, 0, 1]],
    lamps: [["Line", (s) => s.index % 1 > 1e-4], ["Hoist down", (s) => s.hoist > 0.999], ["Pouring", (s) => s.pour > 0], ["Full", (s) => s.level >= 1]],
    sec: { svg, init },
  };
}

export const POURING = { A: ANIM_PO, pose: poPose, file: "pouring", glb: "glb-pouring", data: "mould", cues: cuesPO, build: poBuild, panel: poPanel,
  watch: { moving: ["index", "hoist", "tilt"], flags: ["pour"] } };
