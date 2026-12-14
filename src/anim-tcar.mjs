// Popup animasi transfer car Pouring -> cooling tunnel (docs/plan-animasi-line.md): puller hidrolik di sisi deck menjulur
// menjemput closed mould paling depan lalu menariknya ke deck transfer car (pusher di hulu pouring line mendorong deretan satu
// pitch bersamaan); scissor lift menurunkan deck ke kolong, kereta
// berjalan di rail kolong di bawah walkway grating ke sisi cooling, deck naik, lalu pusher hidrolik mendorong mould ke cooling
// tunnel (sejajar pouring line, arah berlawanan). Kerangka popup, suara, dan panel ada di anim3d.mjs.
// Model: asset/3d/transfer-car.glb dari asset/3d/transfer_car.py. Dari video transfer car; ukuran dan waktu perkiraan.
import { keyAt, cueList, svgPath } from "./anim3d.mjs";

// ukuran gerak (m), sama dengan parameter di transfer_car.py / line.py
export const TC = { pitch: 1.6, yp: 1.3, drop: 1.45, deckB: -0.26, hMin: 0.15, ct: -1.86, arm: 1.7, armX: -0.82, pinD: 0.045, pushZ: 0.3, plateX: -0.8, pitZ: -2.14 };
export const KTC = {
  pull: [[0, 0], [1.4, 1], [1.8, 1], [3.6, 0]],                                                 // batang puller pouring: jemput, tarik
  inP: [[1.8, 0], [3.6, 1]],                                                                    // pouring line maju satu pitch (ikut puller)
  lift: [[3.8, 0], [5.2, 1], [7.6, 1], [9, 0], [11.2, 0], [12.2, 1], [14.8, 1], [15.8, 0]],   // 1 = deck di kolong
  car: [[5.3, 0], [7.5, 1], [12.3, 1], [14.7, 0]],                                              // 0 = sisi pouring, 1 = sisi cooling
  push: [[9.2, 0], [11, 1], [11.1, 1], [12.1, 0]],                                            // batang pusher cooling
  inC: [[9.2, 0], [11, 1]],                                                                   // cooling line maju satu pitch
};

export const ANIM_TC = {
  T: 17, IN: 4.8, OUT: 1.2, LOOP: 40, PAINT: [3.6, 4.7],
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Puller", "Puller hidrolik di sisi deck menjulur di atas deck kosong sampai pelat magnetnya menempel di ujung closed mould paling depan.", "Puller menjemput mould.", 0, [0.3, 2.1, -4.8], [0.3, 0.1, -1.3], [0.3, 0, 0]],
    [1.8, "Pull in", "Puller mundur menarik mould ke deck transfer car; pusher di hulu pouring line mendorong deretan satu pitch bersamaan.", "Mould ditarik ke deck.", 0, [3.6, 1.5, -3.2], [1.0, 0.0, -1.3], [-0.4, 0, 0]],
    [3.8, "Lift down", "Scissor lift menurunkan deck 1450 mm sampai atas flask di bawah walkway grating.", "Deck turun ke kolong.", 0, [2.6, 0.5, -3.6], [0.2, -0.9, -1.3], [0, -0.2, 0]],
    [5.3, "Under walkway", "Transfer car berjalan di rail kolong, di bawah walkway, dari pouring line ke sisi cooling.", "Kereta lewat kolong ke sisi cooling.", 1, [3.2, -0.3, 0.6], [0, -1.5, 0], [0, 0, -0.6]],
    [7.6, "Lift up", "Deck naik kembali sampai rail-nya sejajar rail cooling line.", "Deck naik di sisi cooling.", 0, [0.3, 1.0, 4.4], [0.1, -0.4, 1.3], [0.3, 0.2, 0]],
    [9.2, "Pusher", "Pusher hidrolik setinggi parting line mendorong flask dari deck; deretan di cooling line maju satu pitch.", "Pusher mendorong mould ke cooling line.", 0, [-2.4, 1.3, 3.6], [-0.3, 0.2, 1.3], [0.4, 0, 0]],
    [11.1, "Cooling tunnel", "Closed mould masuk cooling tunnel, berlawanan arah dengan pouring line; logamnya mendingin sebelum Barashi.", "Mould masuk cooling tunnel.", 0, [0.6, 1.5, 4.6], [1.6, 0.2, 1.3], [0.3, 0, 0]],
    [12.3, "Car return", "Deck kosong turun dan transfer car kembali lewat kolong ke ujung pouring line.", "Kereta kosong kembali lewat kolong.", 0, [3.4, 0.9, -0.6], [0.2, -1.4, 0], [0, 0, -0.5]],
    [14.8, "Ready", "Deck naik di ujung pouring line, siap menerima mould berikutnya.", "Deck siap di ujung pouring line.", 0, [3.0, 1.3, -3.0], [0.3, -0.3, -1.3], [-0.2, 0, 0]],
  ],
  wide: [[5.0, 3.4, -5.8], [0.2, -0.5, 0]],
  icons: [
    '<path d="M2 12h12M14 9v6M17 7h5v10h-5z"/>',
    '<path d="M3 12h6M6 9l-3 3 3 3M11 7h10v10H11z"/>',
    '<path d="M4 6h16M12 9v9M8 14l4 4 4-4"/>',
    '<path d="M3 8h18M5 8v3h14V8M4 19h16M7 15h10v4H7z"/>',
    '<path d="M4 18h16M12 15V6M8 10l4-4 4 4"/>',
    '<path d="M2 12h8M10 9v6M13 7h9v10h-9z"/>',
    '<path d="M3 20V9l9-5 9 5v11M8 20v-6h8v6M10 10c0-1 1-1 1-2M14 10c0-1 1-1 1-2"/>',
    '<path d="M20 12h-14M9 9l-3 3 3 3M4 18h16"/>',
    '<path d="M4 12l5 5L20 6"/>',
  ],
};

export function tcPose(t) {
  const k = (n) => keyAt(KTC[n], t);
  return { pull: k("pull"), inP: k("inP"), lift: k("lift"), car: k("car"), push: k("push"), inC: k("inC") };
}

// letak mould yang dipindah siklus ini (m, bingkai Blender: x line, y menyeberang, z atas)
export function tcMould(s) {
  return s.inC > 0 ? [s.inC * TC.pitch, -TC.yp, 0] : [(1 - s.inP) * TC.pitch, TC.yp * (1 - 2 * s.car), -TC.drop * s.lift];
}
// sudut lengan scissor dari tinggi deck (rad)
export const tcArm = (s) => Math.asin((TC.hMin + TC.drop * (1 - s.lift) - 2 * TC.pinD) / TC.arm);

export function cuesTC(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.pull) { add(m.start, "ram", m.end - m.start); if (!m.up) add(m.start, "clamp"); }
    for (const m of tl.inP) add(m.start, "rail", m.end - m.start);
    for (const m of tl.lift) { add(m.start, "ram", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.car) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.push) { add(m.start, "ram", m.end - m.start); if (m.up) add(m.start + 0.05, "clamp"); }
  });
}

const tcNo = (i) => 41 + ((i % 40) + 40) % 40; // nomor flask: cope genap, drag ganjil

function tcBuild({ T3, use, pair, wheels, part, atEdge, paintAt, label, edge }) {
  const stat = {};
  for (const [n, k, from] of [["rollP", 0.12, [1.3, 0, 0]], ["rollC", 0.16, [1.3, 0, 0]], ["tunnel", 0.3, [0, 0.9, 0]], ["pusher", 0.42, [-0.9, 0, 0]], ["puller", 0.42, [-0.9, 0, 0]]])
    stat[n] = use(`s_${n}`, part(k, from));
  const floor = pair("s_floor", part(0, [0, -0.3, 0])), pit = pair("s_pit", part(0.04, [0, -0.6, 0])), grate = pair("s_grate", part(0.5, [0, 0.6, 0]));
  // kereta: carriage di rel kolong, scissor, deck
  const carG = new T3.Group(), deckG = new T3.Group();
  part(0.56, [0, 0.9, 0]).add(carG);
  const carriage = pair("carriage", carG), deck = pair("deck", deckG), armA = use("arm_a", carG), armB = use("arm_b", carG);
  carG.add(deckG);
  carriage.forEach((o) => (o.position.y = TC.ct));
  const rod = use("rod", part(0.46, [-0.9, 0, 0])), pull = use("pull", part(0.46, [-0.9, 0, 0]));

  // closed mould: logam di cavity menyala (sudah dituang di Pouring)
  let melt = null;
  const units = ["T", "P2", "P3", "C1", "C2"].map((id, i) => {
    const g = new T3.Group(), top = new T3.Group();
    part(0.2 + i * 0.03, [1.3, 0, 0]).add(g);
    top.position.y = 0.3;
    g.add(top);
    const m = pair("melt", g);
    for (const x of m) x.traverse((o) => { if (o.isMesh && /^lamp/.test(o.material.name)) melt = o.material; });
    return { id, g, sets: [pair("mould", g, atEdge)], melt: m, wh: wheels(g), drag: label(g), cope: label(top) };
  });
  melt.color.setRGB(0.12, 0.025, 0); // terang sendiri: emisi besar dipudarkan tone mapping jadi pucat
  melt.emissive.setRGB(1, 0.36, 0.04);
  melt.clippingPlanes = edge;

  function apply(s, { cycle, section }) {
    const yc = TC.yp * (1 - 2 * s.car), zd = -TC.drop * s.lift, th = tcArm(s);
    carG.position.set(0, 0, -yc);
    deckG.position.y = zd;
    armA.position.set(TC.armX, TC.ct + TC.pinD, 0);
    armA.rotation.z = th;
    armB.position.set(TC.armX, zd + TC.deckB - TC.pinD, 0);
    armB.rotation.z = -th;
    for (const [a, b] of [floor, pit, grate, carriage, deck]) { a.visible = !section; b.visible = section; }
    for (const n of ["rollP", "rollC", "tunnel"]) stat[n].visible = !section; // penampang x > 0 dibuang: rol dan tunnel di depannya juga
    rod.position.x = s.push * TC.pitch;
    pull.position.x = s.pull * TC.pitch;
    const at = { T: tcMould(s), P2: [(2 - s.inP) * TC.pitch, TC.yp, 0], P3: [(3 - s.inP) * TC.pitch, TC.yp, 0], C1: [(1 + s.inC) * TC.pitch, -TC.yp, 0], C2: [(2 + s.inC) * TC.pitch, -TC.yp, 0] };
    const no = { T: 0, P2: 1, P3: 2, C1: -1, C2: -2 };
    for (const u of units) {
      const [x, y, z] = at[u.id], cut = section && u.id === "T", paint = paintAt(x), n = cycle + no[u.id];
      u.g.position.set(x, z, -y);
      u.g.visible = !section || u.id === "T";
      for (const [a, b] of u.sets) { a.visible = !cut; b.visible = cut; }
      u.melt[0].visible = paint > 0.5 && !cut;
      u.melt[1].visible = paint > 0.5 && cut;
      u.wh.set(x, cut);
      for (const [L, k] of [[u.drag, 2 * n + 1], [u.cope, 2 * n]]) { L.label.visible = !cut; L.setNo(tcNo(k)); L.lm.opacity = paint; }
    }
  }
  const anchor = (i, s, section) => {
    const yc = TC.yp * (1 - 2 * s.car), zd = -TC.drop * s.lift;
    return [
      [TC.plateX - 0.4 + s.pull * TC.pitch, TC.pushZ + 0.15, -TC.yp], [(1 - s.inP) * TC.pitch + 0.3, 0.66, -TC.yp], [0.9, zd - 0.25, -yc], [0.3, zd + (section ? 0.3 : 0.7), -yc], [0.9, zd - 0.25, -yc],
      [TC.plateX - 0.4 + s.push * TC.pitch, TC.pushZ + 0.15, TC.yp], [1.4, 1.2, TC.yp], [0.5, TC.ct - 0.2, -yc], [0.9, zd - 0.3, -yc],
    ][i];
  };
  return { apply, anchor, name: (cycle) => `FLASK ${tcNo(2 * cycle)}/${tcNo(2 * cycle + 1)}` };
}

// skema tampak dari ujung line (bidang x = 0, mm): horizontal = y (cooling kiri, pouring kanan), y svg = -z. Rol line, walkway
// grating, dan batang pusher ada di depan bidang ini: garis putus.
function tcPanel() {
  const A = ANIM_TC, { P, rect } = svgPath, mm = (v) => Math.round(v * 1000), Y = mm(TC.yp), ct = mm(TC.ct), pz = mm(TC.pitZ);
  const svg = `<svg viewBox="-2450 -900 4900 3200" role="img" aria-label="Skema tampak dari ujung line: kolong dengan rail di dasarnya, walkway grating di atasnya, transfer car dengan scissor lift membawa closed mould turun, menyeberang, dan naik, rol pouring line di kanan dan cooling line di kiri">
    <path class="an-hatch" d="${P(rect(-2450, -950, -770, -700))}${P(rect(950, 2450, -770, -700))}${P(rect(-1100, -950, pz - 100, -770))}${P(rect(950, 1100, pz - 100, -770))}${P(rect(-1100, 1100, pz - 100, pz))}"/>
    <path class="an-bl" d="M-2450 700H-950M950 700H2450"/>
    <path class="an-st" d="${P(rect(-1980, 1980, pz, pz + 80))}"/>
    <path class="an-hid" d="${P(rect(-600, 600, -740, -700))}${P(rect(Y - 560, Y + 560, -200, 0))}${P(rect(-Y - 560, -Y + 560, -200, 0))}"/>
    <g data-g="car"><path class="an-st" d="${P(rect(-650, 650, ct - 60, ct))}"/>${[-450, 450].map((y) => `<circle class="an-st" cx="${y}" cy="${-(ct - 90)}" r="110"/>`).join("")}
      <path class="an-or" data-g="arms"/><g data-g="deck"><path class="an-st" d="${P(rect(-680, 680, -260, -200))}${P(rect(-660, -580, -200, 72))}${P(rect(580, 660, -200, 72))}"/></g></g>
    <g data-g="mould"><path class="an-sand" d="${P(rect(-470, 470, 0, 600))}"/><path class="an-hatch" d="${P(rect(-500, -470, 0, 600))}${P(rect(470, 500, 0, 600))}"/>
      <path class="an-melt" d="${P(rect(-365, -235, 540, 600))}"/></g>
    <g data-g="rod">${[-Y, Y].map((y, i) => `<circle class="an-hid" cx="${y}" cy="${-mm(TC.pushZ)}" r="45"/><path class="an-hid" data-g="plate${i}" d="${P(rect(y - 160, y + 160, mm(TC.pushZ) - 70, mm(TC.pushZ) + 70))}"/>`).join("")}</g></svg>`;
  const init = (sec) => {
    const g = Object.fromEntries(["car", "deck", "arms", "mould", "plate0", "plate1"].map((n) => [n, sec.querySelector(`[data-g="${n}"]`)]));
    return (s) => {
      const yc = mm(TC.yp * (1 - 2 * s.car)), zd = mm(-TC.drop * s.lift), [x, y, z] = tcMould(s);
      g.car.setAttribute("transform", `translate(${yc} 0)`);
      g.deck.setAttribute("transform", `translate(0 ${-zd})`);
      g.arms.setAttribute("d", [-455, -385, 355, 425].map((a) => P(rect(a, a + 30, ct + 45, zd - 305))).join(""));
      g.mould.style.display = Math.abs(x) < 0.78 ? "" : "none";
      g.mould.setAttribute("transform", `translate(${mm(y)} ${-mm(z)})`);
      g.plate0.style.display = s.push > 0 ? "" : "none";
      g.plate1.style.display = s.pull > 0 ? "" : "none";
    };
  };
  return {
    R: [ // [label, satuan, min, max, desimal, nilai]
      ["Car", "mm", 0, 2600, 0, (s) => s.car * 2600], ["Lift", "mm", 0, 1450, 0, (s) => s.lift * 1450], ["Scissor", "°", 0, 63, 0, (s) => tcArm(s) * 180 / Math.PI],
      ["Pusher", "mm", 0, 1600, 0, (s) => s.push * 1600], ["Puller", "mm", 0, 1600, 0, (s) => s.pull * 1600], ["Time", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Puller", KTC.pull, 0, 1], ["Line", KTC.inP, 0, 1], ["Lift", KTC.lift, 0, 1], ["Car", KTC.car, 0, 1], ["Pusher", KTC.push, 0, 1]],
    lamps: [["Puller", (s) => s.pull > 0], ["Line", (s) => s.inP % 1 > 1e-4], ["Down", (s) => s.lift > 0.999], ["Travel", (s) => s.car % 1 > 1e-4], ["Pusher", (s) => s.push > 0]],
    sec: { svg, init },
  };
}

export const TCAR = { A: ANIM_TC, pose: tcPose, file: "transfer-car", glb: "glb-tcar", data: "mould", cues: cuesTC, build: tcBuild, panel: tcPanel,
  watch: { moving: ["pull", "inP", "lift", "car", "push"] } };
