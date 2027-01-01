// Popup animasi Barashi (shakeout) sesudah cooling tunnel (docs/plan-animasi-line.md). Letak dan urutan = Pabrik 3D (pengguna
// 2027-01-01): flask dari kolom belakang masuk ke bawah punch C-frame; pelat punch menekan blok pasir + casting turun keluar dari
// flask ke vibrating grid; casting keluar ke kiri; gantry mengangkat flask kosong ke line atas lalu memisahkan cope dari drag di sana.
// Kerangka popup, suara, dan panel ada di anim3d.mjs. Model: asset/3d/barashi.glb dari asset/3d/barashi.py. Belum ada foto
// Barashi: punch-out dari jawaban pengguna, selebihnya disimpulkan; ukuran dan waktu perkiraan.
import { keyAt, cueList, svgPath } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di barashi.py / line.py; x = line, y = menjauh dari operator (three.js z = -y)
export const BR = { px: -0.5, py: 0.8, kx: 1.15, ky: 0, kPitch: 1.27, tx: -0.07, ty: -1.59, pitch: 1.75, plate0: 1.2, stroke: 1.229, flaskH: 0.3, gTop: -0.63,
  castDrop: 0.17, castOut: 2.5, liftFlask: 0.25, liftCope: 0.45, liftPark: 0.43, padOpen: 0.09, chainDn: -0.14, chainUp: 0.02 };
const BR_T10 = BR.tx + BR.pitch;
export const KBR = {
  kx: [[0, 0], [1.2, 1]],                                                                                    // flask digeser di roller ke samping punch
  chain: [[1.2, 0], [1.45, 1], [2.25, 1], [2.45, 0]],                                                        // cross chain naik-turun
  kz: [[1.45, 0], [2.25, 1]],                                                                                 // cross chain membawa flask ke bawah punch, kolom maju satu posisi
  ram: [[2.5, 0], [4.3, 1], [4.7, 1], [6.0, 0]],                                                              // pelat punch turun-naik
  sink: [[4.7, 0], [6.2, 1]],                                                                                 // pasir rontok lewat grid
  settle: [[5.5, 0], [6.2, 1]],                                                                               // casting turun ke grid
  out: [[6.3, 0], [8.0, 1]],                                                                                  // casting dibawa grid ke kiri
  gx: [[6.2, BR.tx], [6.5, BR.px], [9.7, BR.px], [10.0, BR.tx], [11.4, BR.tx], [12.3, BR_T10], [13.5, BR_T10], [14.4, BR.tx]], // lifter searah line (m)
  gy: [[6.6, 0], [7.5, 1], [8.7, 1], [9.7, 0]],                                                               // bridge: 0 = di atas line atas, 1 = di punch
  gz: [[7.5, BR.liftPark], [7.9, 0], [8.2, 0], [8.7, BR.liftFlask], [10.0, BR.liftFlask], [10.4, 0], [10.6, 0], [10.8, BR.flaskH], [11.0, BR.flaskH], // tinggi lifter (m)
    [11.3, BR.liftCope], [12.3, BR.liftCope], [12.9, 0], [13.1, 0], [13.5, BR.liftPark]],
  grip: [[7.9, 0], [8.15, 1], [10.4, 1], [10.6, 0], [10.8, 0], [11.0, 1], [12.9, 1], [13.1, 0]],              // kait lifter
  up: [[11.4, 0], [12.3, 1], [13.9, 1], [15.0, 2]],                                                           // line atas maju dua pitch per siklus
};
const BR_VIB = [4.3, 8.0]; // grid bergetar

export const ANIM_BR = {
  T: 16, IN: 4.8, OUT: 1.2, LOOP: 38, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Line index", "Flask dari cooling line digeser di roller ke samping punch, lalu cross chain naik dan membawanya ke bawah punch.", "Flask masuk ke bawah punch.", 0, [2.7, 1.7, 3.1], [0.1, 0.15, -0.4], [-0.1, 0, -0.2]],
    [2.5, "Punch-out", "Pelat punch hidrolik menekan blok pasir dari atas sampai keluar lewat dasar drag; flask tetap di rail.", "Blok pasir didorong keluar flask.", 1, [0.1, 0.5, 2.7], [-0.5, 0.05, -0.8], [0, -0.1, 0]],
    [4.5, "Shakeout", "Vibrating grid meruntuhkan pasir dan core; pasir lolos ke pan di bawah grid untuk didaur ulang.", "Pasir rontok lewat grid.", 0, [-3.7, 0.85, -0.45], [-0.6, -0.3, -0.8], [0.25, 0, 0]],
    [6.2, "Casting out", "Grid membawa casting ke kiri, lewat di antara dua tiang punch, untuk dilepas dari runner dan pouring cup-nya.", "Casting keluar ke kiri.", 0, [-4.6, 1.9, 0.6], [-1.3, -0.2, -0.75], [0, 0.1, 0.2]],
    [7.7, "Gantry lifter", "Lifter turun di sekeliling flask kosong, kaitnya masuk ke bawah flens, lalu gantry membawa cope dan drag bersama ke line atas.", "Flask kosong ke line atas.", 0, [2.6, 2.3, 4.6], [-0.3, 0.5, 0.2], [-0.3, 0, 0]],
    [10.4, "Cope split", "Di line atas kait pindah ke cope; cope diangkat lepas dari pin pemandu lalu diturunkan satu pitch di depan drag.", "Cope dipisah dari drag.", 0, [1.7, 1.8, 6.0], [0.7, 0.35, 1.5], [0.4, 0, 0]],
    [13.4, "Ready", "Cope dan drag kembali terpisah ke Mould M/C; lifter menunggu flask berikutnya.", "Siap untuk flask berikutnya.", 0, [3.6, 2.6, 5.4], [0, 0.4, 0.2], [-0.2, 0, 0]],
  ],
  wide: [[4.9, 4.3, 8.3], [0, 1.1, 0.1]],
  icons: [
    '<path d="M3 12h10M10 9l3 3-3 3M15 7h6v10h-6z"/>',
    '<path d="M12 3v8M8 11h8M6 14h12v6H6z"/>',
    '<path d="M3 17h18M6 14l1-2M10 14l1-2M14 14l1-2M18 14l1-2M5 20v1M12 20v1M19 20v1"/>',
    '<path d="M20 12H8M12 8l-4 4 4 4M4 6v12"/>',
    '<path d="M7 14V6h10v8M5 14h14v4H5zM12 3v3"/>',
    '<path d="M6 4h12v5H6zM6 15h12v5H6zM12 10v4"/>',
    '<path d="M4 12l5 5L20 6"/>',
  ],
};

const brMix = (a, b, u) => a + (b - a) * u;
export function brPose(t) {
  const s = Object.fromEntries(Object.keys(KBR).map((n) => [n, keyAt(KBR[n], t)])), G = KBR.grip;
  s.ly = brMix(BR.ty, BR.py, s.gy);                                                         // tengah lifter (m)
  s.chY = brMix(BR.chainDn, BR.chainUp, s.chain);                                           // muka atas cross chain
  s.plate = BR.plate0 - BR.stroke * s.ram;                                                  // dasar pelat punch
  s.block = -Math.max(0, 2 * BR.flaskH - (t < KBR.ram[1][0] ? s.plate : BR.plate0 - BR.stroke)); // dasar blok pasir: ikut pelat, lalu tinggal di grid
  s.vib = t > BR_VIB[0] && t < BR_VIB[1] ? Math.sin(t * 157) * 0.003 : 0;
  s.held = t >= G[1][0] && t <= G[2][0] ? 2 : t >= G[5][0] && t <= G[6][0] ? 1 : 0;         // 2 = cope + drag di lifter, 1 = cope saja
  const at = [s.gx, s.ly, s.gz], lift = Math.max(0, s.chY);
  s.drag = t < G[1][0] ? [brMix(BR.kx, BR.px, s.kx), brMix(BR.ky, BR.py, s.kz), lift] : s.held === 2 ? at : [BR.tx + BR.pitch * Math.max(0, s.up - 1), BR.ty, 0];
  s.cope = s.held === 1 ? at : t > G[6][0] ? [BR.tx + BR.pitch * s.up, BR.ty, 0] : [s.drag[0], s.drag[1], s.drag[2] + BR.flaskH]; // [x, y, dasar cope]
  return s;
}

export function cuesBR(all) {
  const tl = { ...all, ...Object.fromEntries(Object.keys(KBR).filter((n) => all[n]).map((n) => [n, all[n].filter((m) => m.end - m.start > 0.05)])) }; // tanpa lompatan pose di pergantian siklus
  return cueList(tl, (add) => {
    for (const n of ["kx", "kz", "up"]) for (const m of tl[n]) add(m.start, "rail", m.end - m.start);
    for (const m of tl.chain) add(m.end, "stop");
    for (const m of tl.ram) { add(m.start, "ram", m.end - m.start); if (m.up) add(m.end, "stop"); }
    for (const m of tl.sink) add(m.start, "sand", m.end - m.start);
    for (const m of tl.out) add(m.start, "cart", m.end - m.start);
    for (const m of tl.grip) add(m.start, m.up ? "clamp" : "release");
    for (const m of tl.gz) add(m.start, "ram", m.end - m.start);
    for (const m of [...tl.gx, ...tl.gy]) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
  });
}

const brNo = (i) => 51 + ((i % 40) + 40) % 40; // nomor flask: cope genap, drag ganjil

function brBuild({ T3, use, pair, wheels, part, atEdge, paintAt, label }) {
  const fixed = [["line", 0.12, [1.3, 0, 0]], ["row", 0.14, [0, 0, -0.9]], ["gantry", 0.5, [0, 0.9, 0]]].map(([n, k, from]) => use(`s_${n}`, part(k, from)));
  use("s_floor", part(0, [0, -0.3, 0]));
  use("s_punch", part(0.4, [0, 0.9, 0]));
  const rail = pair("s_rail", part(0.1, [0, -0.3, 0])), grid = pair("grid", part(0.08, [-0.9, 0, 0])), rod = pair("rod", part(0.44, [0, 0.9, 0]));
  const chain = use("chain", part(0.16, [0, -0.3, 0]));
  const bridge = use("bridge", part(0.56, [0, 0.9, 0])), hoist = use("hoist", part(0.6, [0, 0.9, 0])), lifter = use("lifter", part(0.62, [0, 0.9, 0]));
  const padN = use("pad_n", lifter), padP = use("pad_p", lifter);

  // unit k: 1 = dipunch lalu dipisah siklus ini; 2, 3 = menyusul di kolom; 0 = drag siklus lalu yang masih di line atas
  const units = [0, 1, 2, 3].map((k, i) => {
    const g = new T3.Group(), cg = new T3.Group(), top = new T3.Group(), blk = new T3.Group(), cast = new T3.Group();
    part(0.2 + i * 0.03, k ? [0, 0, -1.3] : [1.3, 0, 0]).add(g, cg, blk, cast);
    top.position.y = BR.flaskH;
    cg.add(top);
    return { k, g, cg, blk, cast, drag: pair("drag", g, atEdge), cope: pair("cope", cg, atEdge), sand: pair("sand", blk, atEdge), metal: pair("cast", cast, atEdge),
      wh: wheels(g), L: [label(g), label(top)] };
  });
  const cut = (o, on) => { o[0].visible = !on; o[1].visible = on; };

  function apply(s, { cycle, section }) {
    rod.forEach((o) => (o.position.y = s.plate - BR.plate0));
    grid.forEach((o) => (o.position.y = s.vib));
    for (const o of [rail, grid, rod]) cut(o, section);
    for (const o of [...fixed, chain, bridge, hoist, lifter]) o.visible = !section; // di depan bidang potong
    chain.position.y = s.chY;
    bridge.position.z = -s.ly;
    hoist.position.set(s.gx, 0, -s.ly);
    lifter.position.set(s.gx, s.gz, -s.ly);
    const o = (1 - s.grip) * BR.padOpen;
    padN.position.z = o;
    padP.position.z = -o;
    for (const u of units) {
      const here = u.k === 1, on = section && here, n = cycle + u.k - 1, full = u.k > 1;
      const d = here ? s.drag : u.k ? [BR.kx, BR.ky + BR.kPitch * (u.k - 1 - s.kz), Math.max(0, s.chY)] : [BR.tx + BR.pitch * (1 + s.up), BR.ty, 0];
      const c = here ? s.cope : [d[0], d[1], d[2] + BR.flaskH], seen = !section || here;
      u.g.position.set(d[0], d[2], -d[1]);
      u.cg.position.set(c[0], c[2] - BR.flaskH, -c[1]);
      u.g.visible = seen && d[0] < 3.5;
      u.cg.visible = seen && u.k > 0 && c[0] < 3.5;
      cut(u.drag, on);
      cut(u.cope, on);
      u.wh.set(d[0], on);
      // blok pasir runtuh di grid (menyusut ke bawah), casting turun ke grid lalu dibawa ke kiri
      const in0 = here && s.ram === 0 && s.sink === 0, y = in0 ? d[2] : s.block;
      u.blk.position.set(here && !in0 ? BR.px : d[0], here ? y : d[2], here && !in0 ? -BR.py : -d[1]);
      u.blk.scale.y = here ? Math.max(0.01, 1 - s.sink) : 1;
      u.blk.visible = seen && (full || (here && s.sink < 1));
      cut(u.sand, on);
      u.cast.position.set((here && !in0 ? BR.px : d[0]) - (here ? BR.castOut * s.out : 0), here ? y - BR.castDrop * s.settle : d[2], here && !in0 ? -BR.py : -d[1]);
      u.cast.visible = seen && (full || (here && s.out < 1));
      cut(u.metal, on);
      for (const [L, no, x] of [[u.L[0], 2 * n + 1, d[0]], [u.L[1], 2 * n, c[0]]]) { L.label.visible = !on; L.setNo(brNo(no)); L.lm.opacity = paintAt(x); }
    }
  }
  const anchor = (i, s, section) => [
    [s.drag[0] + 0.35, s.drag[2] + 0.68, 0.3 - s.drag[1]], [BR.px + 0.35, s.plate + 0.1, (section ? 0 : 0.38) - BR.py], [BR.px - 0.7, BR.gTop + 0.05, 0.42 - BR.py],
    [Math.max(-2.5, BR.px - 0.2 - BR.castOut * s.out), -0.35, 0.2 - BR.py], [s.gx + 0.62, s.gz + 0.74, 0.5 - s.ly], [s.cope[0] - 0.5, s.cope[2] + 0.3, 0.45 - s.cope[1]], [s.gx, 2.3, 0.6 - s.ly],
  ][i];
  return { apply, anchor, name: (cycle) => `FLASK ${brNo(2 * cycle)}/${brNo(2 * cycle + 1)}` };
}

// skema tampak dari ujung line (mm): horizontal = menjauh dari operator (y), line atas di kiri, punch di kanan; y svg = -z
function brPanel() {
  const A = ANIM_BR, { P, rect } = svgPath, mm = (v) => Math.round(v * 1000), PY = mm(BR.py), TY = mm(BR.ty);
  const half = `<path class="an-hatch" d="${P(rect(-500, -400, 0, 300))}${P(rect(400, 500, 0, 300))}"/>`;
  const wheel = [-465, 465].map((y) => `<circle class="an-st" cx="${y}" cy="60" r="60"/>`).join("");
  const svg = `<svg viewBox="-2650 -3850 4700 4700" role="img" aria-label="Skema tampak dari ujung line: punch menekan blok pasir keluar dari flask ke vibrating grid, lalu gantry membawa flask kosong ke line atas di kiri dan mengangkat cope dari drag">
    <path class="an-hatch" d="${P(rect(-2650, 2050, -780, -700))}"/>
    <path class="an-hid" d="${P(rect(PY - 700, PY - 520, -700, 2350))}${P(rect(PY + 520, PY + 700, -700, 2350))}${P(rect(-2450, 1630, 1800, 1900))}${P(rect(-2450, -2350, -700, 1800))}${P(rect(1530, 1630, -700, 1800))}"/>
    <path class="an-st" d="${P(rect(PY - 700, PY + 700, 2350, 2600))}${P(rect(PY - 150, PY + 150, 2600, 3750))}${P(rect(TY - 485, TY - 445, -700, -120))}${P(rect(TY + 445, TY + 485, -700, -120))}${P(rect(PY - 485, PY - 445, -700, -120))}${P(rect(PY + 445, PY + 485, -700, -120))}"/>
    <path class="an-st" data-g="grid" d="${P(rect(PY - 425, PY + 425, -690, -630))}"/>
    <g data-g="rod"><path class="an-ch" d="${P(rect(PY - 60, PY + 60, 1310, 3680))}"/><path class="an-st" d="${P(rect(PY - 380, PY + 380, 1200, 1310))}"/></g>
    <g data-g="drag">${half}${wheel}</g>
    <g data-g="cope">${half}</g>
    <path class="an-sand" data-g="blk"/>
    <g data-g="cast"><path class="an-st" d="${P(rect(-230, 210, 170, 400))}${P(rect(-290, -230, 400, 600))}"/></g>
    <g data-g="bridge"><path class="an-or" d="${P(rect(-720, -500, 1900, 2000))}"/><path class="an-st" d="${P(rect(-730, -490, 2005, 2165))}"/></g>
    <g data-g="lift"><path class="an-ch" d="${P(rect(-642, -578, 740, 2240))}"/><path class="an-or" d="${P(rect(-640, 640, 680, 740))}"/>
      <path class="an-or" data-g="padn" d="${P(rect(-550, -510, 216, 675))}${P(rect(-510, -440, 216, 266))}"/><path class="an-or" data-g="padp" d="${P(rect(510, 550, 216, 675))}${P(rect(440, 510, 216, 266))}"/></g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["grid", "rod", "drag", "cope", "blk", "cast", "bridge", "lift", "padn", "padp"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    const move = (el, y, z) => el.setAttribute("transform", `translate(${mm(y)} ${-mm(z)})`);
    const near = (x) => Math.min(Math.abs(x - BR.px), Math.abs(x - BR.tx)) < 0.78; // hanya yang ada di bidang punch / T11
    return (s) => {
      move(g.rod, 0, s.plate - BR.plate0);
      move(g.grid, 0, s.vib);
      move(g.drag, s.drag[1], s.drag[2]);
      g.drag.style.display = near(s.drag[0]) ? "" : "none";
      move(g.cope, s.cope[1], s.cope[2]);
      g.cope.style.display = near(s.cope[0]) ? "" : "none";
      const in0 = s.ram === 0 && s.sink === 0, y = in0 ? s.drag[1] : BR.py, z = in0 ? s.drag[2] : s.block;
      g.blk.style.display = s.sink < 1 && near(in0 ? s.drag[0] : BR.px) ? "" : "none";
      g.blk.setAttribute("d", P(rect(-398, 398, 0, Math.round(600 * (1 - s.sink)))));
      move(g.blk, y, z);
      g.cast.style.display = s.out < 0.3 && near(in0 ? s.drag[0] : BR.px) ? "" : "none"; // keluar dari bidang skema ke kiri
      move(g.cast, y, z - BR.castDrop * s.settle);
      move(g.bridge, s.ly, 0);
      move(g.lift, s.ly, s.gz);
      const o = (1 - s.grip) * BR.padOpen;
      move(g.padn, -o, 0);
      move(g.padp, o, 0);
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Punch", "mm", 0, 1229, 0, (s) => s.ram * 1229], ["Block", "mm", 0, 629, 0, (s) => -mm(s.block)], ["Gantry", "mm", 0, 2390, 0, (s) => s.gy * 2390],
      ["Lifter Z", "mm", 0, 450, 0, (s) => s.gz * 1000], ["Casting", "mm", 0, 2500, 0, (s) => s.out * 2500], ["Time", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Line in", KBR.kx, 0, 1], ["Punch", KBR.ram, 0, 1], ["Gantry", KBR.gy, 0, 1], ["Lifter", KBR.gz, 0, 0.45], ["Line", KBR.up, 0, 2]],
    lamps: [["Punch", (s) => s.ram > 0], ["Vibrate", (s) => s.vib !== 0], ["Grip", (s) => s.grip > 0.5], ["Line", (s) => s.kx % 1 > 1e-4 || s.up % 1 > 1e-4]],
    sec: { svg, init },
  };
}

export const BARASHI = { A: ANIM_BR, pose: brPose, file: "barashi", glb: "glb-barashi", data: "sand", cues: cuesBR, build: brBuild, panel: brPanel,
  clip: [[0, 0, 1, 2.0]], watch: { moving: ["kx", "kz", "chain", "ram", "sink", "out", "grip", "gx", "gy", "gz", "up"] } };
