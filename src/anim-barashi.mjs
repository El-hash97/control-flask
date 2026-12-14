// Popup animasi Barashi (shakeout) sesudah cooling tunnel (docs/plan-animasi-line.md): pelat punch hidrolik menekan blok pasir
// + casting turun keluar dari flask ke vibrating grid; pasir lolos ke kolong, casting dibawa grid ke sisi operator. Satu pitch
// kemudian cope lifter menjepit cope kosong, mengangkatnya dari drag, dan menaruhnya di cope return conveyor; drag terus di line.
// Kerangka popup, suara, dan panel ada di anim3d.mjs. Model: asset/3d/barashi.glb dari asset/3d/barashi.py. Belum ada foto
// Barashi: bentuk dari jawaban pengguna, ukuran dan waktu perkiraan.
import { keyAt, cueList, svgPath } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di barashi.py / line.py
export const BR = { pitch: 1.6, plate0: 0.68, stroke: 0.7, flaskH: 0.3, gTop: -0.701, castDrop: 0.17, castOut: 2.0, liftX: -1.6, gripZ: 0.3, liftZ: 0.7, yc: 1.4, padOpen: 0.09 };
const BR_SINK = 0.65; // pasir turun lewat grid ke kolong
const BR_PUSHED = 2 * BR.flaskH - BR.plate0 + BR.stroke, BR_REST = BR.gTop + 0.001; // blok sesudah didorong / di atas grid (dasar blok, m)
export const KBR = {
  index: [[0, 0], [1.8, 1]],                                                                                 // line maju satu pitch
  ram: [[2.0, 0], [4.0, 1], [4.4, 1], [5.8, 0]],                                                              // pelat punch turun-naik
  drop: [[4.0, 0], [4.25, 1]],                                                                                // blok jatuh ke grid
  sink: [[4.4, 0], [7.0, 1]],                                                                                 // pasir rontok lewat grid
  settle: [[6.0, 0], [7.0, 1]],                                                                               // casting turun ke grid
  out: [[9.4, 0], [11.6, 1]],                                                                                 // casting dibawa ke sisi operator
  grip: [[6.0, 0], [6.4, 1], [10.6, 1], [11.0, 0]],                                                           // pad lifter
  gz: [[6.5, 0.3], [7.5, 0.7], [9.3, 0.7], [10.5, 0], [11.1, 0], [12.1, 0.7], [13.9, 0.7], [14.9, 0.3]],     // dasar cope di lifter (m)
  gy: [[7.6, 0], [9.2, 1], [12.2, 1], [13.8, 0]],                                                             // 1 = di atas cope return conveyor
};
const BR_VIB = [4.3, 11.6]; // grid bergetar

export const ANIM_BR = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Line index", "Line maju satu pitch: closed mould dari cooling tunnel berhenti di bawah punch, flask yang sudah kosong pindah ke cope lifter.", "Mould berhenti di bawah punch.", 0, [3.6, 1.4, 2.6], [1.0, 0.2, 0], [-0.4, 0, 0]],
    [2.0, "Punch-out", "Pelat punch hidrolik menekan blok pasir dari atas sampai keluar lewat dasar drag; flask tetap di rel.", "Blok pasir didorong keluar flask.", 1, [0.5, 0.4, 3.0], [0, -0.1, 0], [0, -0.2, 0]],
    [4.3, "Shakeout", "Blok jatuh ke vibrating grid; getaran meruntuhkan pasir dan core, pasir lolos ke kolong untuk didaur ulang.", "Pasir rontok lewat grid.", 0, [1.6, 0.5, 2.8], [0, -0.7, 0.4], [0.2, 0, 0]],
    [6.0, "Cope lifter", "Pad lifter menjepit dinding cope kosong lalu mengangkatnya dari drag, lepas dari pin pemandu.", "Cope diangkat dari drag.", 0, [-0.2, 1.4, 2.8], [-1.6, 0.6, 0], [-0.3, 0.1, 0]],
    [7.6, "Cope return", "Lifter menggeser cope ke cope return conveyor; cope dan drag kembali terpisah ke Mould M/C.", "Cope ke cope return conveyor.", 0, [0.2, 2.2, 2.4], [-1.6, 0.4, -0.9], [0, 0, -0.3]],
    [9.4, "Casting out", "Grid membawa casting ke sisi operator untuk dilepas dari runner dan pouring cup-nya.", "Casting keluar ke sisi operator.", 0, [2.0, 1.0, 3.4], [0, -0.6, 1.4], [0, 0, 0.3]],
    [12.0, "Ready", "Lifter kosong kembali di atas line; drag menunggu index berikutnya.", "Siap untuk mould berikutnya.", 0, [3.2, 1.8, 3.2], [-0.6, 0.3, 0], [-0.2, 0, 0]],
  ],
  wide: [[5.0, 3.2, 5.4], [-0.4, 0, 0]],
  icons: [
    '<path d="M3 12h10M10 9l3 3-3 3M15 7h6v10h-6z"/>',
    '<path d="M12 3v8M8 11h8M6 14h12v6H6z"/>',
    '<path d="M3 17h18M6 14l1-2M10 14l1-2M14 14l1-2M18 14l1-2M5 20v1M12 20v1M19 20v1"/>',
    '<path d="M7 14V6h10v8M5 14h14v4H5zM12 3v3"/>',
    '<path d="M4 8h12M13 5l3 3-3 3M6 14h12v4H6z"/>',
    '<path d="M12 4v12M8 12l4 4 4-4M6 20h12"/>',
    '<path d="M4 12l5 5L20 6"/>',
  ],
};

export function brPose(t) {
  const s = Object.fromEntries(Object.keys(KBR).map((n) => [n, keyAt(KBR[n], t)]));
  s.plate = BR.plate0 - BR.stroke * s.ram;                                                  // dasar pelat punch (m)
  s.block = t <= KBR.drop[0][0] ? -Math.max(0, 2 * BR.flaskH - s.plate) : -BR_PUSHED + (BR_REST + BR_PUSHED) * s.drop; // dasar blok pasir
  s.vib = t > BR_VIB[0] && t < BR_VIB[1] ? Math.sin(t * 157) * 0.003 : 0;
  s.held = t >= KBR.grip[1][0] && t <= KBR.grip[2][0];                                      // cope siklus ini di lifter
  s.sep = t > KBR.grip[2][0];                                                               // cope siklus ini di return conveyor
  return s;
}

// cope yang dipisah siklus ini: [y, dasar cope] di bingkai Blender (m); null = masih duduk di drag
export const brCope = (s) => (s.held ? [s.gy * BR.yc, s.gz] : s.sep ? [BR.yc, 0] : null);

export function cuesBR(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    for (const m of tl.ram) add(m.start, "ram", m.end - m.start);
    for (const m of tl.drop) add(m.end, "stop");
    for (const m of tl.sink) add(m.start, "sand", m.end - m.start);
    for (const m of tl.out) add(m.start, "cart", m.end - m.start);
    for (const m of tl.grip) add(m.start, m.up ? "clamp" : "release");
    for (const m of tl.gz) add(m.start, "ram", m.end - m.start);
    for (const m of tl.gy) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
  });
}

const brNo = (i) => 51 + ((i % 40) + 40) % 40; // nomor flask: cope genap, drag ganjil

function brBuild({ T3, use, pair, wheels, part, atEdge, paintAt, label }) {
  for (const [n, k, from] of [["roll", 0.12, [1.3, 0, 0]], ["rollR", 0.16, [-1.3, 0, 0]], ["punch", 0.4, [0, 0.9, 0]], ["gantry", 0.5, [0, 0.9, 0]]])
    use(`s_${n}`, part(k, from));
  const floor = pair("s_floor", part(0, [0, -0.3, 0])), pit = pair("s_pit", part(0.04, [0, -0.6, 0]));
  const gridG = new T3.Group();
  part(0.08, [0, 0, 0.9]).add(gridG);
  const grid = pair("grid", gridG), rod = pair("rod", part(0.44, [0, 0.9, 0]));
  const bridge = use("bridge", part(0.56, [0, 0.9, 0])), lifter = use("lifter", part(0.62, [0, 0.9, 0]));
  const padN = use("pad_n", lifter), padP = use("pad_p", lifter);

  // unit k: x = (k - index) * pitch; k = 1 dipunch siklus ini, k = 0 copenya dipisah, k = -1 drag keluar + cope di return conveyor
  const units = [-1, 0, 1, 2].map((k, i) => {
    const g = new T3.Group(), cg = new T3.Group(), top = new T3.Group(), blk = new T3.Group(), cast = new T3.Group();
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g, cg, blk, cast);
    top.position.y = BR.flaskH;
    cg.add(top);
    return { k, g, cg, blk, cast, drag: pair("drag", g, atEdge), cope: pair("cope", cg, atEdge), sand: pair("sand", blk, atEdge), metal: pair("cast", cast, atEdge),
      wh: wheels(g), L: [label(g), label(top)] };
  });
  const cut = (o, on) => { o[0].visible = !on; o[1].visible = on; };

  function apply(s, { cycle, section }) {
    rod.forEach((o) => (o.position.y = s.plate - BR.plate0));
    gridG.position.y = s.vib;
    for (const o of [floor, pit, grid, rod]) cut(o, section);
    bridge.position.z = -s.gy * BR.yc;
    lifter.position.set(0, s.gz - BR.gripZ, -s.gy * BR.yc);
    const o = (1 - s.grip) * BR.padOpen, cope = brCope(s);
    padN.position.z = o;
    padP.position.z = -o;
    for (const u of units) {
      const x = (u.k - s.index) * BR.pitch, here = u.k === 1, on = section && here, paint = paintAt(x), n = cycle + u.k - 1;
      u.g.position.x = x;
      u.g.visible = u.cg.visible = !section || here;
      cut(u.drag, on);
      cut(u.cope, on);
      u.wh.set(x, on);
      // cope: di drag, di lifter (siklus ini), atau di return conveyor
      const c = u.k === -1 ? [BR.yc, 0] : u.k === 0 && cope ? cope : [0, BR.gripZ];
      u.cg.position.set(x, c[1] - BR.gripZ, -c[0]);
      // blok pasir dan casting: unit di punch dikeluarkan siklus ini; unit sesudahnya sudah kosong
      u.blk.position.set(x, here ? s.block - BR_SINK * s.sink : 0, 0);
      u.blk.visible = (u.k >= 2 || (here && s.sink < 1)) && (!section || here);
      cut(u.sand, on);
      u.cast.position.set(x, here ? s.block - BR.castDrop * s.settle : 0, here ? BR.castOut * s.out : 0);
      u.cast.visible = (u.k >= 2 || (here && s.out < 1)) && (!section || here);
      cut(u.metal, on);
      for (const [L, no] of [[u.L[0], 2 * n + 1], [u.L[1], 2 * n]]) { L.label.visible = !on; L.setNo(brNo(no)); L.lm.opacity = paint; }
    }
  }
  const anchor = (i, s, section) => {
    const ly = s.gz + 0.38, lz = -s.gy * BR.yc;
    return [
      [(1 - s.index) * BR.pitch + 0.35, 0.68, 0.3], [0.35, s.plate + 0.1, section ? 0.2 : 0.45], [0.5, -0.65, 0.7], [BR.liftX + 0.5, ly, lz + 0.64],
      [BR.liftX - 0.4, ly, lz], [0.3, -0.55, BR.castOut * s.out + 0.2], [BR.liftX + 0.3, ly, lz + 0.64],
    ][i];
  };
  return { apply, anchor, name: (cycle) => `FLASK ${brNo(2 * cycle)}/${brNo(2 * cycle + 1)}` };
}

// skema tampak samping di bidang y = 0 (mm): horizontal = x line, y svg = -z. Punch di x = 0, cope lifter di x = -1600.
function brPanel() {
  const A = ANIM_BR, { P, rect, flaskY0 } = svgPath, mm = (v) => Math.round(v * 1000), cf = flaskY0({ ring: true, dz: 300 }); // cope: flens + cincin di atas
  const unit = (k) => `<g data-g="u${k}"><path class="an-hatch" d="${flaskY0().wall}"/>
      <g data-g="c${k}"><path class="an-hatch" d="${cf.wall}"/><path class="an-ch" d="${cf.ring}"/></g></g>`;
  const svg = `<svg viewBox="-2500 -2700 5000 4600" role="img" aria-label="Skema tampak samping Barashi: punch menekan blok pasir keluar dari flask ke vibrating grid di atas kolong, cope lifter mengangkat cope kosong dari drag">
    <path class="an-hatch" d="${P(rect(-2500, -750, -770, -700))}${P(rect(750, 2500, -770, -700))}${P(rect(-900, -750, -1800, -770))}${P(rect(750, 900, -1800, -770))}${P(rect(-900, 900, -1800, -1700))}"/>
    <path class="an-sand" d="${P(rect(-750, 750, -1700, -1450))}"/>
    <path class="an-st" data-g="grid" d="${P(rect(-750, 750, -801, -701))}"/>
    <path class="an-bl" d="M-2500 120H2500"/>
    <path class="an-st" d="${P(rect(-150, 150, 1700, 2600))}${P(rect(-150, 150, 1500, 1700))}"/>
    <g data-g="rod"><path class="an-ch" d="${P(rect(-60, 60, 790, 2480))}"/><path class="an-st" d="${P(rect(-480, 480, 680, 790))}"/></g>
    ${[-1, 0, 1, 2].map(unit).join("")}
    <g data-g="blk"><path class="an-sand" d="${P(rect(-498, 498, 0, 600))}"/></g>
    <g data-g="cast"><path class="an-st" d="${P(rect(-340, 340, 170, 400))}${P(rect(406, 454, 400, 600))}"/></g>
    <g data-g="lift"><path class="an-or" d="${P(rect(-620, 620, 620, 680))}${P(rect(-240, -160, 340, 620))}${P(rect(160, 240, 340, 620))}"/></g></svg>`;
  const init = (sec) => {
    const q = (n) => sec.querySelector(`[data-g="${n}"]`), g = Object.fromEntries(["grid", "rod", "blk", "cast", "lift"].map((n) => [n, q(n)]));
    const us = [-1, 0, 1, 2].map((k) => ({ k, u: q(`u${k}`), c: q(`c${k}`) }));
    return (s) => {
      const cope = brCope(s), x1 = mm((1 - s.index) * BR.pitch);
      g.rod.setAttribute("transform", `translate(0 ${-mm(s.plate - BR.plate0)})`);
      g.grid.setAttribute("transform", `translate(0 ${-mm(s.vib)})`);
      g.blk.style.display = s.sink < 1 ? "" : "none";
      g.blk.setAttribute("transform", `translate(${x1} ${-mm(s.block - BR_SINK * s.sink)})`);
      g.cast.style.display = s.out < 0.3 ? "" : "none"; // keluar dari bidang skema ke sisi operator
      g.cast.setAttribute("transform", `translate(${x1} ${-mm(s.block - BR.castDrop * s.settle)})`);
      g.lift.style.display = s.gy < 0.05 ? "" : "none";
      g.lift.setAttribute("transform", `translate(${mm(BR.liftX)} ${-mm(s.gz - BR.gripZ)})`);
      for (const { k, u, c } of us) {
        u.setAttribute("transform", `translate(${mm((k - s.index) * BR.pitch)} 0)`);
        c.style.display = k === -1 || (k === 0 && cope && cope[0] > 0.05) ? "none" : "";
        c.setAttribute("transform", `translate(0 ${k === 0 && cope ? -mm(cope[1] - BR.gripZ) : 0})`);
      }
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Punch", "mm", 0, 700, 0, (s) => s.ram * 700], ["Block", "mm", 0, 1350, 0, (s) => -mm(s.block - BR_SINK * s.sink)], ["Lifter Z", "mm", 0, 700, 0, (s) => s.gz * 1000],
      ["Lifter Y", "mm", 0, 1400, 0, (s) => s.gy * 1400], ["Casting", "mm", 0, 2000, 0, (s) => s.out * 2000], ["Time", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line", KBR.index, 0, 1], ["Punch", KBR.ram, 0, 1], ["Lifter", KBR.gz, 0, 0.7], ["Shift", KBR.gy, 0, 1]],
    lamps: [["Punch", (s) => s.ram > 0], ["Vibrate", (s) => s.vib !== 0], ["Grip", (s) => s.grip > 0.5], ["Line", (s) => s.index % 1 > 1e-4]],
    sec: { svg, init },
  };
}

export const BARASHI = { A: ANIM_BR, pose: brPose, file: "barashi", glb: "glb-barashi", data: "sand", cues: cuesBR, build: brBuild, panel: brPanel,
  watch: { moving: ["index", "ram", "drop", "sink", "out", "grip", "gz", "gy"] } };
