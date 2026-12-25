// Popup animasi proses per line (docs/plan-animasi-line.md): bagian umum + mesin Mould M/C. F/Closing di anim-fclosing.mjs.
// Satu timeline (fungsi pose mesin) menggerakkan model 3D, angka, diagram waktu, dan skema penampang 2D.
// Bagian murni diuji di test/anim3d.test.mjs; openAnim3d hanya jalan di browser.
// Mesin = { A, pose, file, glb, data, watch, cues, build, panel }; model glb meter, Y-up, z=0 bidang tengah, +z = sisi operator.
// Mould M/C: asset/3d/mould-mc.glb dari asset/3d/mould_mc.py.

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = (u) => u * u * (3 - 2 * u);
// nilai keyframe [[t, v], ...] pada waktu t: ease antar key, ditahan di luar rentang
export function keyAt(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]; // tanpa destructuring: dipanggil ratusan kali per frame
    if (t <= b[0]) { const a = keys[i - 1]; return a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0])); }
  }
  return keys[keys.length - 1][1];
}

// ukuran gerak (m), sama dengan parameter di mould_mc.py
export const DIM = { pitch: 1.75, low: -0.26, high: 0.3, rest: 0.06, flaskH: 0.3, frameH: 0.2, footZ: 0.6, plateT: 0.02, dragUp: 0.15 };
const LOOSE = DIM.flaskH + DIM.frameH; // pasir gembur rata dengan bibir filling frame
const K = {
  index: [[0, 0], [2, 1]],                                                      // barisan flask maju satu jarak
  table: [[2.1, DIM.low], [3.5, DIM.rest], [8.4, DIM.rest], [10.2, DIM.high], [10.9, DIM.high], [12.1, 0], [14, DIM.low]],
  louvre: [[3.7, 0], [4.1, 1], [6.2, 1], [6.6, 0]],
  fill: [[3.9, 0], [6.4, 1]],
  stock: [[3.9, 1], [6.4, 0.4], [8.6, 0.4], [11.2, 1]],                         // isi hopper; diisi ulang di bawah bunker
  cart: [[6.8, 0], [8.2, 1], [12.3, 1], [13.7, 0]],                             // 0 = hopper di atas flask, 1 = squeeze head
  feet: [[8.4, 0], [10.2, 1], [10.9, 1], [11.3, 0]],
};

export const ANIM_MOULD = {
  T: 16,     // detik per setengah flask (dipercepat; takt aktual 48 s)
  // loop: IN mesin dirakit (putih) lalu diwarnai, siklus 1 = tur kamera per bagian, siklus 2 = mesin utuh, OUT = bagian terangkat pergi
  IN: 4.8, OUT: 1.2, LOOP: 38,
  PAINT: [3.6, 4.7], // sapuan warna dari kanan ke kiri
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Flask on rail", "Drag beroda di rail; cope tanpa wheel, di atas short roller.", "Flask kosong masuk dari kanan, flask yang sudah tercetak keluar ke kiri.", 0, [2.6, 0.72, 3.2], [1.62, 0.04, 0], [-0.3, 0, 0]],
    [2.1, "Press table", "Hydraulic ram mengangkat pattern plate ke dasar flask.", "Table naik: pattern masuk dari bawah, flask terjepit ke filling frame.", 0, [0.5, 0.2, 3.3], [0, -0.16, 0], [-0.4, 0.1, 0]],
    [3.8, "Hopper louvre", "8 blade dibuka; pasir jatuh rata ke flask dan frame.", "Louvre terbuka, pasir mengisi sampai bibir filling frame.", 1, [0.55, 0.95, 2.75], [0, 0.5, 0], [-0.35, 0, 0.1]],
    [6.6, "Shuttle carriage", "Hopper dan squeeze head di satu carriage, stroke 1,75 m.", "Carriage bergeser: hopper ke bawah bunker, squeeze head ke atas flask.", 0, [2.3, 2.1, 5.2], [0.05, 0.75, 0], [-0.8, 0, 0]],
    [8.3, "Squeeze feet", "24 squeeze foot menekan sendiri-sendiri, jadi petak di pasir.", "Table menekan naik: pasir dipadatkan dari 500 ke 300 mm.", 1, [0.75, 1.0, 2.5], [0, 0.55, 0], [-0.5, -0.1, 0]],
    [10.9, "Filling frame", "Frame tambahan untuk pasir gembur, dipandu 4 guide rod.", "Table turun: frame tertahan, flask kembali duduk di rail dan roller.", 0, [-0.55, 0.95, 2.9], [-0.12, 0.36, 0.2], [0.4, 0.05, 0]],
    [12.2, "Engine block pattern", "Bentuk blok 4 silinder; sisinya miring (draft) supaya lepas.", "Pattern dicabut pelan ke bawah, cavity produk tertinggal di pasir.", 1, [0.5, 0.48, 2.5], [0, 0.02, 0], [-0.3, 0.1, 0]],
    [14.2, "Mould half done", "Bekas 24 squeeze foot terlihat di muka atas pasir.", "Mould half siap: lanjut ke Pouring cup.", 0, [-1.3, 1.7, 2.3], [-1.72, 0.17, 0], [-0.3, 0, 0]],
  ],
  wide: [[3.9, 2.4, 7.9], [0, 0.42, 0]],
  // siklus drag (siklus kedua): pola di squeeze head, meja rata
  alt: { DRAG: {
    1: "Table naik: table plate rata, flask terjepit ke filling frame.",
    4: "Table menekan naik, drag pattern plate di bawah squeeze foot turun: pasir 500 ke 300 mm, cavity di muka atas.",
    6: "Drag pattern plate naik lebih dulu, table turun: cavity drag terbuka di muka atas.",
    7: "Drag mould half siap: cavity di atas, lanjut ke Pouring cup.",
  } },
  icons: [
    '<path d="M3 5h18v9H3zM3 9.5h18"/><circle cx="7.5" cy="18" r="2"/><circle cx="16.5" cy="18" r="2"/>',
    '<path d="M4 13h16M10 13v8h4v-8M12 10V3M9 6l3-3 3 3"/>',
    '<path d="M4 3h16l-5 8v3H9v-3zM10 18v1M14 18v1M12 20.5v1"/>',
    '<path d="M7 3h10v7H7zM3 13h18M5 18h14M7.5 15.5 5 18l2.5 2.5M16.5 15.5 19 18l-2.5 2.5"/>',
    '<path d="M4 3h16v4H4zM7 7v6M12 7v6M17 7v6M5.5 13h3M10.5 13h3M15.5 13h3M3 17h18M3 21h18"/>',
    '<path d="M5 4h14v7H5zM5 13h14v7H5zM2 2v20M22 2v20"/>',
    '<path d="M3 7h18v10H3z"/><circle cx="6.9" cy="12" r="1.4"/><circle cx="10.3" cy="12" r="1.4"/><circle cx="13.7" cy="12" r="1.4"/><circle cx="17.1" cy="12" r="1.4"/>',
    '<path d="M4 4h16v16H4zM8 12l3 3 5-6"/>',
  ],
};
export const stepAt = (steps, t) => steps.findLastIndex(([s]) => t >= s);
// diagram waktu sebagai jadwal: rentang bergerak (naik/turun) dan rentang tertahan di atas minimum, dari keyframe [[t, v], ...]
export function ganttBars(keys, a, T) {
  const out = [], push = (t0, t1, v0, v1) => { if (t1 - t0 > 1e-6 && (v0 !== v1 || v0 > a + 1e-9)) out.push({ t0, t1, v0, v1, kind: v1 > v0 ? "up" : v1 < v0 ? "down" : "hold" }); };
  push(0, keys[0][0], keys[0][1], keys[0][1]);
  for (let i = 1; i < keys.length; i++) push(keys[i - 1][0], keys[i][0], keys[i - 1][1], keys[i][1]);
  push(keys.at(-1)[0], T, keys.at(-1)[1], keys.at(-1)[1]);
  return out;
}

export function mouldPose(t) {
  const k = (n) => keyAt(K[n], t);
  const table = k("table"), fill = k("fill");
  // flask dan frame tidak punya penggerak sendiri: terangkat begitu tersentuh dari bawah
  const flaskY = Math.max(0, table), frameY = Math.max(0, table - DIM.rest);
  // tinggi pasir dari pelat pola: naik saat diisi, lalu tertekan muka kaki squeeze (cope) atau muka pelat pola drag yang turun
  const feet = k("feet"), face = DIM.footZ + DIM.dragUp * (1 - feet);
  const press = (f) => (t < 8.4 ? fill * LOOSE : t < 10.2 ? clamp(f - table, DIM.flaskH, LOOSE) : DIM.flaskH);
  return { index: k("index"), table, flaskY, frameY, sandH: press(DIM.footZ), sandD: press(face), face, louvre: k("louvre"), cart: k("cart"), feet, stock: k("stock"),
    fillOn: fill > 0 && t < 10.2, mouldOn: t >= 10.2, pour: t > 3.9 && t < 6.4, refill: t > 8.6 && t < 11.2, press: t > 8.4 && t < 10.9 };
}

// pembuka dan penutup. k = urutan bagian 0..1 (0 = lantai); hasil 0 = belum ada, 1 = terpasang
export function builtAt(A, L, k) {
  const end = L - A.IN - 2 * A.T;
  if (end > 0) return 1 - clamp((end - (1 - k) * 0.4) / 0.65, 0, 1) ** 2;
  return 1 - (1 - clamp((L - 0.1 - k * 2.6) / 0.6, 0, 1)) ** 3;
}

// adegan pada waktu loop L: langkah, kamera, penampang, dan bagian yang disorot (-1 = mesin utuh)
export function shotAt(A, L) {
  const run = 2 * A.T, P = clamp(L - A.IN, 0, run - 1e-6), t = P % A.T, i = stepAt(A.steps, t), tour = P < A.T && P > 0.9;
  const at = (j) => {
    if (j < 0) return { pos: A.wide[0], tgt: A.wide[1] };
    const s = A.steps[j], end = A.steps[j + 1]?.[0] ?? A.T, u = clamp((P - s[0]) / (end - s[0]), 0, 1);
    return { pos: s[5].map((v, n) => v + s[7][n] * u), tgt: s[6] };
  };
  const mix = (a, b, u) => ({ pos: a.pos.map((v, n) => v + (b.pos[n] - v) * u), tgt: a.tgt.map((v, n) => v + (b.tgt[n] - v) * u) });
  const orbit = (a) => { const [x, y, z] = A.wide[0]; return { pos: [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)], tgt: A.wide[1] }; };
  const turn = 0.42 * Math.PI * 2 / A.T; // rad/s di ujung siklus 2, diteruskan selama penutup
  let cam;
  if (L < A.IN) cam = orbit(turn * A.OUT * (1 - L / A.IN) ** 2);
  else if (L >= A.IN + run) cam = orbit(turn * (L - A.IN - run));
  else if (P >= A.T) // putaran pelan mengelilingi mesin, awal dan akhirnya sama dengan kamera lebar
    cam = mix(at(A.steps.length - 1), orbit(0.42 * Math.sin((P - A.T) / A.T * Math.PI * 2)), ease(clamp((P - A.T) / 1.4, 0, 1)));
  else cam = mix(at(i - 1), at(i), ease(clamp((P - (i ? A.steps[i][0] : 0.5)) / (i ? 0.75 : 1.3), 0, 1)));
  return { t, step: i, part: tour ? i : -1, section: tour && !!A.steps[i][4], cam, cycle: P >= A.T ? 1 : 0, pins: L >= A.IN - 0.1 && L < A.IN + run,
    built: L >= A.IN && L < A.IN + run, paint: clamp((L - A.PAINT[0]) / (A.PAINT[1] - A.PAINT[0]), 0, 1) };
}

// detik kejadian satu loop (dengan sampel 1/120 s dari pose yang sama dengan gambar): dipakai suara popup dan video.
// watch.moving: rentang saat nilai berubah ({start, end, up = arah, to = nilai akhir}); watch.flags: rentang saat bendera menyala
export function timeline(M) {
  const { A, pose, watch } = M, dt = 1 / 120, r = (v) => Math.round(v * 1000) / 1000;
  const moving = Object.fromEntries(watch.moving.map((f) => [f, []])), flags = Object.fromEntries((watch.flags ?? []).map((f) => [f, []]));
  const camera = [], sectionOn = [], sectionOff = [];
  let prev = null, prevShot = null;
  for (let L = 0; L < A.LOOP; L += dt) {
    const shot = shotAt(A, L), s = pose(shot.t);
    if (prev) {
      for (const f in moving) {
        const on = Math.abs(s[f] - prev[f]) > 1e-6, list = moving[f], last = list.at(-1);
        if (on && (!last || last.end !== null)) list.push({ start: r(L - dt), end: null, up: s[f] > prev[f] });
        if (!on && last && last.end === null) Object.assign(last, { end: r(L - dt), to: r(s[f]) });
      }
      for (const f in flags) {
        const list = flags[f], last = list.at(-1);
        if (s[f] && !prev[f]) list.push([r(L), null]);
        if (!s[f] && prev[f] && last) last[1] = r(L);
      }
      if (shot.part >= 0 && shot.part !== prevShot.part) camera.push(r(L));
      if (shot.cycle !== prevShot.cycle && L > A.IN) camera.push(r(L));
      if (shot.section && !prevShot.section) sectionOn.push(r(L));
      if (!shot.section && prevShot.section) sectionOff.push(r(L));
    }
    prev = s; prevShot = shot;
  }

  return {
    duration: A.LOOP, fps: 60,
    assemble: Array.from({ length: 21 }, (_, i) => r(0.7 + 2.6 * (i / 20))), // bagian k = 0..1 mendarat di L = 0.1 + 2.6k + 0.6 (builtAt)
    paint: A.PAINT, camera, sectionOn, sectionOff, outro: [A.IN + 2 * A.T],
    ...Object.fromEntries(Object.entries(moving).map(([f, list]) => [f, list.map((m) => ({ ...m, end: m.end ?? r(A.LOOP), to: m.to ?? r(prev[f]) }))])), ...flags,
  };
}

// daftar bunyi berurutan: bunyi tur (pembuka, kamera, penampang, penutup; hanya saat tur kamera) + bunyi gerak mesin dari more(add)
export function cueList(tl, more) {
  const c = [], add = (t, k, d = 0, tour = false, i = 0) => c.push({ t, k, d, tour, i });
  tl.assemble.forEach((t, i) => add(t, "land", 0, true, i));
  add(tl.paint[0], "paint", tl.paint[1] - tl.paint[0], true);
  tl.camera.forEach((t) => add(t - 0.1, "cam", 0, true));
  tl.sectionOn.forEach((t) => add(t, "cutOn", 0, true));
  tl.sectionOff.forEach((t) => add(t, "cutOff", 0, true));
  add(tl.outro[0], "outro", 0, true);
  more(add);
  return c.sort((a, b) => a.t - b.t);
}

export function cuesMould(tl) {
  return cueList(tl, (add) => {
    for (const m of tl.index) add(m.start, "rail", m.end - m.start);
    for (const m of tl.table) { add(m.start, "ram", m.end - m.start); if (m.up) add(m.end, "clamp"); }
    for (const m of tl.louvre) add(m.start, "louvre");
    for (const [a, b] of tl.pour) add(a, "sand", b - a);
    for (const m of tl.cart) { add(m.start, "cart", m.end - m.start); add(m.end, "stop"); }
    for (const m of tl.feet) add(m.up ? m.end : m.start, m.up ? "squeeze" : "release");
  });
}

// siklus drag: tinggi pasir mengikuti pelat pola drag di squeeze head
const mouldHalf = (s, name) => (name === "DRAG" ? { ...s, sandH: s.sandD, drag: 1 } : s);
export const MOULD = { A: ANIM_MOULD, pose: mouldPose, half: mouldHalf, file: "mould-mc", glb: "glb-mould", data: "pattern", cues: cuesMould, build: mouldBuild, panel: mouldPanel,
  watch: { moving: ["index", "table", "louvre", "cart", "feet"], flags: ["pour", "press"] } };


// efek suara dengan Web Audio, tiruan sfx/ skill teardown yang membuat suara video (tools/suara-anim.py).
// Bandpass di sana SVF Chamberlin: q = 1/Q dan puncaknya 1/q, jadi Q = 1/q dan gain dikali 1/q.
export function sfx(ctx, out) {
  const sr = ctx.sampleRate, white = ctx.createBuffer(1, sr * 2, sr), wd = white.getChannelData(0);
  for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
  const gainAt = (t, g, a, d, r) => { // naik a detik, tahan, turun r detik sampai t + d
    const n = ctx.createGain(); n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(g, t + a);
    n.gain.setValueAtTime(g, t + Math.max(a, d - r)); n.gain.linearRampToValueAtTime(0, t + d); n.connect(out); return n;
  };
  const tone = (t, f, g, decay, pan = 0, type = "sine") => { // dentum/klik: nada yang meluruh
    const o = ctx.createOscillator(), n = ctx.createGain(), p = ctx.createStereoPanner();
    o.type = type; o.frequency.value = f; p.pan.value = pan;
    n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(g, t + 0.002); n.gain.setTargetAtTime(0, t + 0.002, decay);
    o.connect(n).connect(p).connect(out); o.start(t); o.stop(t + 0.002 + decay * 7);
  };
  const noise = (t, d, f0, f1, q, g, a, r) => { // desis/desau: derau melewati bandpass yang bergeser f0 -> f1
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter();
    src.buffer = white; src.loop = true; bp.type = "bandpass"; bp.Q.value = 1 / q;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + d);
    src.connect(bp).connect(gainAt(t, g / q, a, d, r)); src.start(t, Math.random()); src.stop(t + d);
  };
  const hum = (t, d, f, g, type, a, r) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(gainAt(t, g, a, d, r)); o.start(t); o.stop(t + d); };
  // banyak benda kecil (roda di sambungan rel, butir pasir): 2 s ketukan acak dihitung sekali saat popup dibuka, lalu diputar berulang
  const ticks = (rate, f) => {
    const b = ctx.createBuffer(1, 2 * sr, sr), x = b.getChannelData(0), n = Math.round(0.03 * sr);
    const shapes = [0.75, 1, 1.25].map((p) => Float32Array.from({ length: n }, (_, j) => Math.sin(2 * Math.PI * f * p * j / sr) * Math.exp(-j / (0.004 * sr))));
    for (let u = 0; u < 2; u += -Math.log(1 - Math.random()) / rate) {
      const sh = shapes[Math.floor(Math.random() * 3)], v = 0.4 + 0.6 * Math.random(), i0 = Math.floor(u * sr);
      for (let j = 0; j < n; j++) x[(i0 + j) % x.length] += v * sh[j];
    }
    return b;
  };
  const rail = ticks(7, 800), grains = ticks(40, 2400);
  const rattle = (t, d, b, g) => { const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.connect(gainAt(t, g, d / 2, d, d / 2)); src.start(t, Math.random() * 2); src.stop(t + d); };
  const click = (t, f, g, pan) => { tone(t, f, g, 0.012, pan); noise(t, 0.01, 3000, 3000, 0.5, g * 0.3, 0.0005, 0.008); };
  return (k, t, d, i = 0) => ({
    land: () => { const pan = 0.5 - i / 20; tone(t, 150, 0.03, 0.025, pan); click(t, 2600, 0.012, pan); },
    paint: () => noise(t, d + 0.3, 500, 3200, 0.9, 0.03 * 1.6, (d + 0.3) * 0.7, (d + 0.3) * 0.3),
    cam: () => noise(t, 1.2, 700, 1500, 0.7, 0.018 * 0.6 * 1.4, 0.6, 0.6),
    cutOn: () => click(t, 1800, 0.05),
    cutOff: () => click(t, 1200, 0.04),
    outro: () => noise(t, 1.2, 3000, 400, 0.9, 0.03 * 1.6, 0.35, 0.85),
    rail: () => { hum(t, d, 55, 0.02, "sine", 0.3, 0.4); rattle(t, d, rail, 0.012); },
    ram: () => { hum(t, d, 110, 0.01 * 0.35, "sawtooth", 0.06, 0.1); noise(t, d, 500, 500, 0.8, 0.01 * 0.5, 0.06, 0.1); },
    clamp: () => tone(t, 70, 0.05, 0.06),
    louvre: () => { tone(t, 260, 0.035, 0.02); click(t, 900, 0.025); },
    sand: () => { noise(t, d, 1800, 1800, 0.5, 0.02 * 1.3, 0.15, 0.25); rattle(t, d, grains, 0.01); },
    cart: () => { hum(t, d, 110, 0.014 * 0.35, "sawtooth", 0.06, 0.1); noise(t, d, 1400, 1400, 0.8, 0.014 * 0.5, 0.06, 0.1); },
    stop: () => tone(t, 90, 0.03, 0.04),
    squeeze: () => tone(t, 55, 0.07, 0.08),
    release: () => noise(t, 0.3, 900, 900, 0.6, 0.03 * 1.6, 0.03, 0.27),
    pour: () => { noise(t, d, 700, 700, 0.5, 0.03 * 1.3, 0.2, 0.3); hum(t, d, 40, 0.015, "sine", 0.2, 0.3); rattle(t, d, grains, 0.008); },
  })[k]();
}

// ---------- browser: three.js dan glb di-inline di index.html (gzip + base64), dibaca saat popup pertama dibuka
const anims = new Map(); // satu scene per dialog mesin
let three = null;
export async function openAnim3d(dlg, M) {
  if (!dlg.open) dlg.showModal();
  // peta di belakang popup berhenti berkedip. Sengaja bukan body:has(...): itu menghitung ulang gaya seluruh dashboard tiap frame (30 ms)
  document.body.classList.add("anim-open");
  dlg.addEventListener("close", () => document.body.classList.remove("anim-open"), { once: true });
  const msg = dlg.querySelector("[data-anim-msg]");
  if (!anims.has(dlg)) {
    msg.hidden = false;
    msg.textContent = "Memuat model 3D…";
    try { anims.set(dlg, await buildAnim(dlg, M)); } catch (e) { msg.textContent = `Animasi 3D tidak bisa dimuat: ${e.message}`; return; }
    msg.hidden = true;
  }
  anims.get(dlg).start();
}

export const loadThree = () => (three ??= inlined("src-three").text().then((src) => import(URL.createObjectURL(new Blob([src], { type: "text/javascript" })))));
export const inlined = (id) => {
  const bin = Uint8Array.from(atob(document.getElementById(id).textContent.trim()), (c) => c.charCodeAt(0));
  return new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip")));
};

async function buildAnim(dlg, M) {
  const A = M.A, $ = (s) => dlg.querySelector(`[data-anim-${s}]`);
  const T3 = await loadThree();
  const gltf = await new T3.GLTFLoader().parseAsync(await inlined(M.glb).arrayBuffer(), "");
  const N = (n) => { const o = gltf.scene.getObjectByName(n); if (!o) throw new Error(`bagian ${n} tidak ada di glb`); return o; };
  const data = JSON.parse(N(M.data).userData.data);

  const canvas = $("canvas");
  const renderer = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T3.NeutralToneMapping;
  renderer.shadowMap.enabled = renderer.localClippingEnabled = true;
  renderer.shadowMap.autoUpdate = false; // beban GPU terbesar: dihitung ulang hanya bila ada yang bergerak
  let shadowKey = "";
  const scene = new T3.Scene();
  scene.environment = new T3.PMREMGenerator(renderer).fromScene(new T3.RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const sun = new T3.DirectionalLight(0xfffaf2, 2.1);
  sun.position.set(3.2, 6.5, 5.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 16 });
  sun.shadow.normalBias = 0.012;
  scene.add(new T3.HemisphereLight(0xffffff, 0xcfcac0, 0.45), sun);

  // Semua bagian buram memakai satu material; warna, metal, kasar, dan butir pasir disimpan per vertex,
  // jadi satu bagian = satu draw call walau bahannya banyak. "Tanah liat" putih diwarnai sapuan bidang x di shader.
  const clayColor = new T3.Color(0xc6c6c3), front = { value: 0 }, clay = { value: clayColor };
  const paintShader = (sh) => {
    Object.assign(sh.uniforms, { uFront: front, uClay: clay });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
attribute vec3 pbr; varying vec3 vPbr; varying vec3 vGrain; varying float vX;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vPbr = pbr; vX = (modelMatrix * vec4(position, 1.0)).x;
vGrain = position * vec3(length(modelMatrix[0]), length(modelMatrix[1]), length(modelMatrix[2])) * 250.0;`);
    // butir pasir: bintik acak per 4 mm, ukurannya tetap walau mesh pasirnya diskalakan
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
uniform float uFront; uniform vec3 uClay; varying vec3 vPbr; varying vec3 vGrain; varying float vX;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
float paintK = smoothstep(0.0, 0.9, vX - uFront);
if (vPbr.z > 0.5) diffuseColor.rgb *= 0.45 + 1.1 * fract(sin(dot(floor(vGrain + 0.01), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
diffuseColor.rgb = mix(uClay, diffuseColor.rgb, paintK);`)
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vPbr.x * paintK;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.75, vPbr.y, paintK);");
  };
  const paintAt = (x) => ease(clamp((x - front.value) / 0.9, 0, 1)); // sama dengan paintK, untuk yang tidak lewat shader ini
  const variant = (over) => Object.assign(body.clone(), { onBeforeCompile: paintShader }, over);
  let body;
  gltf.scene.traverse((o) => { if (!body && o.isMesh && o.material.name === "cream") body = o.material.clone(); });
  body.color.set(0xffffff);
  Object.assign(body, { name: "body", vertexColors: true, onBeforeCompile: paintShader });
  // di bidang potong, muka pola digambar di atas muka pasir yang sebidang
  const overSand = variant({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // barisan flask dipotong bersih di tepi lantai (dan bidang tambahan mesin, mis. tepi belakang)
  const edge = [[1, 0, 0, 2.62], [-1, 0, 0, 2.62], ...(M.clip ?? [])].map(([x, y, z, c]) => new T3.Plane(new T3.Vector3(x, y, z), c));
  const atEdge = variant({ clippingPlanes: edge, clipShadows: true, side: T3.DoubleSide });

  function fuse(node, mat) {
    const all = [], out = new T3.Group();
    node.traverse((o) => { if (o.isMesh) all.push(o); });
    const own = (m) => /^(glass|lamp)/.test(m.material.name), solid = all.filter((m) => !own(m));
    for (const m of all.filter(own)) { const c = new T3.Mesh(m.geometry, m.material); c.castShadow = c.receiveShadow = m.material.name !== "glass"; out.add(c); }
    if (solid.length) {
      const nv = solid.reduce((n, m) => n + m.geometry.attributes.position.count, 0), ni = solid.reduce((n, m) => n + m.geometry.index.count, 0);
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), pbr = new Float32Array(nv * 3), idx = new Uint32Array(ni);
      let v = 0, i = 0;
      for (const { geometry: g, material: m } of solid) {
        const n = g.attributes.position.count;
        pos.set(g.attributes.position.array, v * 3);
        nor.set(g.attributes.normal.array, v * 3);
        for (let k = v; k < v + n; k++) { m.color.toArray(col, k * 3); pbr.set([m.metalness, m.roughness, /sand$/.test(m.name) ? 1 : 0], k * 3); }
        for (const k of g.index.array) idx[i++] = k + v;
        v += n;
      }
      const geo = new T3.BufferGeometry();
      for (const [n, a] of Object.entries({ position: pos, normal: nor, color: col, pbr })) geo.setAttribute(n, new T3.BufferAttribute(a, 3));
      geo.setIndex(new T3.BufferAttribute(idx, 1));
      const mesh = new T3.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      out.add(mesh);
    }
    return out;
  }

  // susun bagian: satu node glb bisa dipakai berkali-kali (roda, kaki, bilah, flask)
  const root = new T3.Group(), fused = new Map();
  scene.add(root);
  const use = (n, parent = root, x = 0, y = 0, z = 0, mat = body) => {
    const key = `${n}|${mat.uuid}`;
    if (!fused.has(key)) fused.set(key, fuse(N(n), mat));
    const o = fused.get(key).clone();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  // pasangan utuh/terbelah; alternatif terbelah dipakai di adegan penampang
  const pair = (n, parent, mat, cutMat = mat) => [use(n, parent, 0, 0, 0, mat), use(`${n}_cut`, parent, 0, 0, 0, cutMat)];
  // roda drag (hanya drag yang beroda, 2026-12-12): 4 roda di rel + dudukan; set(x jalan, terbelah?) memutar roda dan menyembunyikan sisi depan
  const wheels = (g, bkt = true) => {
    const w = [-0.48, 0.48].flatMap((x) => [0.465, -0.465].map((z) => { const o = use("wheel", g, x, -0.06, z, atEdge); if (z < 0) o.rotation.y = Math.PI; return o; }));
    const b = bkt ? pair("wheel_bkt", g, atEdge) : null;
    return { w, set(x, cut, on = true) {
      w.forEach((o, i) => { o.visible = on && !(cut && i % 2 === 0); o.rotation.z = (i % 2 ? -1 : 1) * -x / 0.06; });
      if (b) { b[0].visible = on && !cut; b[1].visible = on && cut; }
    } };
  };

  // pembuka: tiap bagian punya pembungkus yang digeser dari `from` ke tempatnya sambil muncul berbintik (alphaHash)
  const built = [];
  const part = (k, from = [0, 0.95, 0], parent = root) => { const g = new T3.Group(); parent.add(g); built.push({ g, k, from, u: -1 }); return g; };
  const setBuilt = (b, u) => {
    if (u === b.u) return;
    b.u = u;
    b.g.visible = u > 0.004;
    b.g.position.set(...b.from.map((v) => v * (1 - u)));
    if (!b.meshes) { b.fade = new Map(); b.meshes = []; b.g.traverse((o) => { if (o.isMesh && !o.userData.solo) b.meshes.push({ o, m: o.material, shadow: o.castShadow }); }); }
    for (const { o, m, shadow } of b.meshes) {
      if (!b.fade.has(m)) b.fade.set(m, Object.assign(m.clone(), { onBeforeCompile: m.onBeforeCompile, alphaHash: !m.transparent }));
      const f = b.fade.get(m);
      f.opacity = m.opacity * u;
      f.color.copy(m.color);
      f.emissive.copy(m.emissive);
      o.material = u < 1 ? f : m;
      o.castShadow = shadow && u > 0.35;
    }
  };

  // nomor flask di dinding depan, seperti cat hijau di flask asli; flip = terbalik (cope yang nanti dibalik)
  const label = (g, flip = false) => {
    const cv = Object.assign(document.createElement("canvas"), { width: 256, height: 128 });
    const tex = new T3.CanvasTexture(cv);
    tex.colorSpace = T3.SRGBColorSpace;
    const label = new T3.Group();
    const lm = new T3.MeshBasicMaterial({ map: tex, transparent: true, clippingPlanes: edge, toneMapped: false });
    for (const i of [0, 1]) {
      const geo = new T3.PlaneGeometry(0.13, 0.13), uv = geo.attributes.uv;
      for (let n = 0; n < 4; n++) uv.setX(n, (uv.getX(n) + i) / 2);
      const p = new T3.Mesh(geo, lm);
      p.userData.solo = true;
      p.position.set(i ? 0.175 : -0.175, 0.145, 0.4695);
      label.add(p);
    }
    if (flip) { label.position.y = 0.29; label.rotation.z = Math.PI; }
    g.add(label);
    let no = null;
    const setNo = (v) => {
      if (v === no) return;
      no = v;
      const c = cv.getContext("2d");
      c.clearRect(0, 0, 256, 128);
      c.fillStyle = "#1c6b45";
      c.font = "800 124px 'Segoe UI', sans-serif";
      c.textAlign = "center";
      [...String(v).padStart(2, "0")].forEach((d, i) => c.fillText(d, 64 + 128 * i, 108));
      tex.needsUpdate = true;
    };
    return { label, lm, setNo };
  };
  // lampu menara: putih seperti mesin sampai warna menyapu titik x, lalu menyala sesuai on[i]
  const lamps = (parent, x) => {
    const ls = [0, 1, 2].map((i) => use(`lamp${i}`, parent)), mats = ls.map((l) => l.children[0].material);
    for (const l of ls) l.traverse((o) => { if (o.isMesh) o.userData.color = o.material.color.clone(); });
    return (on) => { const lit = paintAt(x); ls.forEach((l, i) => l.traverse((o) => { if (o.isMesh) { const m = mats[i], c = o.userData.color; m.color.copy(clayColor).lerp(c, lit); m.emissive.copy(c).multiplyScalar(on[i] ? 2.4 * lit : 0); } })); };
  };

  const camera = new T3.PerspectiveCamera(30, 1, 0.05, 60);
  const controls = new T3.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 0.8;
  controls.maxDistance = 14;
  // butir pasir (titik): grains(n) -> (nyala, t, x, lebar, dalam, atas, bawah, setengah, z) jatuh dari atas ke bawah
  const rnd = Float32Array.from({ length: 2700 }, (_, i) => (Math.sin(i * 127.1 + 11.7) * 43758.5453 % 1 + 1) % 1);
  const grains = (n) => {
    const g = new T3.BufferGeometry();
    g.setAttribute("position", new T3.BufferAttribute(new Float32Array(n * 3), 3));
    const p = new T3.Points(g, new T3.PointsMaterial({ color: 0x3a4148, size: 0.017 }));
    p.frustumCulled = false;
    root.add(p);
    return (on, t, x, w, d, top, bottom, half, z0 = 0) => {
      p.visible = Boolean(on) && top > bottom; // three hanya menyembunyikan visible === false: bendera 0/1 harus jadi boolean
      if (!p.visible) return;
      const a = g.attributes.position;
      for (let i = 0; i < n; i++) {
        const u = (t * 2.2 + rnd[3 * i + 1]) % 1, z = (rnd[3 * i + 2] - 0.5) * d;
        a.setXYZ(i, x + (rnd[3 * i] - 0.5) * w, top - (top - bottom) * u * u, (half ? -Math.abs(z) - 0.004 : z) + z0);
      }
      a.needsUpdate = true;
    };
  };
  const m = M.build({ T3, N, data, A, root, use, pair, wheels, part, body, overSand, atEdge, edge, variant, paintAt, clayColor, label, lamps, grains, camera, controls });

  // ---------- panel 2D
  const ui = panels(dlg, M, data);

  // ---------- pin bagian: titik 3D diproyeksikan ke atas canvas
  const pins = $("pins");
  pins.innerHTML = A.steps.map(([, n], i) => `<span class="an-pin"><b>${i + 1}</b><i>${n}</i></span>`).join("");
  const v3 = new T3.Vector3(), pinEls = [...pins.children].map((el) => ({ el, key: "" }));
  let w = 0, h = 0;
  function placePins(s, part, show) {
    pinEls.forEach((p, i) => {
      let key = "";
      if (show && (part < 0 || i === part)) {
        const a = m.anchor(i, s, section);
        v3.set(...a).project(camera);
        const x = (v3.x + 1) / 2 * w, y = (1 - v3.y) / 2 * h;
        if (a[0] <= 2.5 && v3.z <= 1 && x >= 8 && x <= w - 8 && y >= 8 && y <= h - 8) key = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      }
      if (key !== p.key) { p.el.hidden = !key; if (key) p.el.style.transform = key; p.key = key; }
      if (p.on !== (i === part)) p.el.classList.toggle("on", (p.on = i === part));
    });
  }
  for (const p of pinEls) p.el.hidden = true;

  // ---------- kontrol
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const playBtn = $("play"), tourBtn = $("tour"), cutBtn = $("cut"), soundBtn = $("sound"), cap = $("cap"), badge = $("half");
  let L = reduce ? A.IN + A.T + 5 : 0, loops = 0, speed = 1, playing = !reduce, tour = true, manualCut = false, section = false, step = -1, capName = "", last = 0, raf = 0;
  const pressed = (b, on) => b.setAttribute("aria-pressed", String(on));
  // suara: dibuat saat popup mulai (sesudah klik pengguna), dihentikan saat jeda, bisu, atau popup ditutup
  const cues = M.cues(timeline(M));
  let sound = localStorage.getItem("anim-suara") !== "0", ac = null, play = null;
  const audio = () => {
    if (!ac && sound && window.AudioContext) {
      ac = new AudioContext();
      // keras kira-kira sama dengan video (RMS ±-21 dB); limiter menahan puncak hantaman seperti master tools/suara-anim.py
      const master = ac.createGain(), limit = ac.createDynamicsCompressor();
      master.gain.value = 10;
      for (const [k, v] of [["threshold", -9], ["knee", 6], ["ratio", 12], ["attack", 0.002], ["release", 0.15]]) limit[k].value = v;
      master.connect(limit).connect(ac.destination);
      play = sfx(ac, master);
    }
    if (ac) (sound && playing && dlg.open ? ac.resume() : ac.suspend()).catch(() => {});
  };
  const hear = (a, b) => { // bunyi yang waktunya lewat di (a, b]; tanpa lompatan, jadi klik bagian tidak memicu bunyi yang dilewati
    if (!ac || ac.state !== "running") return;
    for (const c of cues) if (c.t > a && c.t <= b && (tour || !c.tour)) play(c.k, ac.currentTime, c.d / speed, c.i);
  };
  pressed(soundBtn, sound);
  soundBtn.addEventListener("click", () => { sound = !sound; pressed(soundBtn, sound); localStorage.setItem("anim-suara", sound ? "1" : "0"); audio(); });
  const setPlaying = (on) => { playing = on; const t = on ? "Jeda" : "Jalan"; playBtn.dataset.on = on; playBtn.title = t; playBtn.setAttribute("aria-label", t); audio(); }; // ikon: jeda saat jalan, putar saat berhenti
  const setTour = (on) => { tour = on; pressed(tourBtn, on); if (on) manualCut = false; else manualCut = section; pressed(cutBtn, manualCut); };
  setPlaying(playing);
  setTour(true);
  playBtn.addEventListener("click", () => setPlaying(!playing));
  tourBtn.addEventListener("click", () => setTour(!tour));
  cutBtn.addEventListener("click", () => { const on = !section; setTour(false); manualCut = on; pressed(cutBtn, on); });
  $("speed").addEventListener("change", (e) => (speed = +e.target.value));
  controls.addEventListener("start", () => setTour(false)); // begitu diputar dengan tangan, kamera milik pengguna
  $("parts").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) { L = A.IN + A.steps[+b.dataset.i][0] + 0.95; setTour(true); } });
  dlg.addEventListener("close", () => { cancelAnimationFrame(raf); raf = 0; audio(); });

  // ukuran dari ResizeObserver, bukan clientWidth per frame: membacanya sesudah DOM berubah memaksa layout ulang
  let sized = false;
  new ResizeObserver(([e]) => { const b = e.contentRect; if (b.width && (b.width !== w || b.height !== h)) { w = b.width; h = b.height; sized = false; } }).observe(canvas);
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  function draw() {
    if (!sized && w) {
      sized = true;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // layar sempit: bidang pandang mendatar dipertahankan supaya mesin tidak terpotong
      camera.fov = 2 * Math.atan(Math.tan(Math.PI / 12) * Math.max(1, 1.62 / camera.aspect)) * 180 / Math.PI;
      camera.updateProjectionMatrix();
    }
    const shot = shotAt(A, L), cycle = loops * 2 + shot.cycle, part = tour ? shot.part : -1, name = m.name(cycle);
    const s = M.half ? M.half(M.pose(shot.t), name) : M.pose(shot.t); // pose yang berbeda antara siklus cope dan drag
    section = tour ? shot.section : manualCut;
    if (tour) { camera.position.set(...shot.cam.pos); controls.target.set(...shot.cam.tgt); camera.lookAt(controls.target); } else controls.update();
    front.value = 2.7 - 6.3 * shot.paint; // tepi lantai x = ±2,65; lebar sapuan 0,9
    m.apply(s, { t: shot.t, cycle, section, L, tour, step: shot.step, name });
    for (const b of built) setBuilt(b, shot.built ? 1 : builtAt(A, L, b.k));
    const key = [section, cycle, shot.built ? 1 : L, ...Object.values(s)].join(); // semua nilai pose: bayangan dihitung ulang bila ada yang bergerak
    if (key !== shadowKey) { shadowKey = key; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
    placePins(s, part, shot.pins);
    const intro = L < A.IN;
    const ev = (i) => A.alt?.[name]?.[i] ?? A.steps[i][3]; // kejadian di skema; bisa berbeda per setengah flask (cope/drag)
    ui.draw(s, shot.t, shot.step, part, name, intro ? "Mesin dirakit dari bagian-bagiannya." : ev(shot.step));
    if (!intro && (shot.step !== step || name !== capName)) { step = shot.step; capName = name; cap.textContent = `${step + 1}/${A.steps.length} · ${ev(step)}`; }
    if (badge.textContent !== name) badge.textContent = name;
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = clamp((now - last) / 1000, 0, 0.1); // frame pertama bisa bercap waktu sebelum start()
    last = now;
    if (playing) {
      const from = L;
      L += dt * speed;
      const end = tour ? A.LOOP : A.IN + 2 * A.T; // kamera di tangan pengguna: mesin jalan terus tanpa dibongkar-pasang
      if (L >= end) { hear(from, end); L = tour ? L - end : A.IN; loops++; hear(tour ? -1 : A.IN - 1e-6, L); } else hear(from, L);
    }
    draw();
  }
  // dipakai perekam video (tools/rekam-anim.mjs): berhenti, lompat ke detik tertentu, gambar satu frame
  dlg.animSeek = (t) => { cancelAnimationFrame(raf); raf = 0; setTour(true); L = t % A.LOOP; draw(); };
  dlg.animInfo = () => renderer.info.render; // draw call dan segitiga, untuk mengukur beban
  // siapkan semua shader (terpasang dan sedang muncul) sebelum frame pertama, supaya pembukanya tidak tersendat
  const L0 = L;
  for (L of [A.IN + A.T + 5, 1.5]) { draw(); for (const b of built) if (L < A.IN) setBuilt(b, 0.5); renderer.render(scene, camera); }
  L = L0;
  return { start() { audio(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } } };
}

// ---------- Mould M/C: susunan bagian dan gerak per frame
function mouldBuild({ T3, N, data, A, root, use, pair, wheels, part, body, overSand, atEdge, paintAt, label, lamps, grains, camera, controls }) {
  for (const [n, k, from] of [
    ["floor", 0, [0, -0.3, 0]], ["base", 0.1], ["rail", 0.17], ["post", 0.24], ["cab", 0.3, [-0.9, 0, 0]], ["hyd", 0.34, [0.9, 0, 0]], ["guide", 0.36], ["pipe", 0.42, [0, 0, 0.8]],
    ["track", 0.5], ["cyl", 0.6], ["bunker", 0.66], ["roof", 0.76], ["belt", 0.8], ["sign", 0.84, [0, 0, 0.8]], ["guard", 0.86], ["valve", 0.9], ["hose", 0.93],
  ]) use(`s_${n}`, part(k, from));
  const panelPart = part(0.94, [0, 0, 0.9]), mast = part(1);
  use("s_panel", panelPart);
  use("s_mast", mast);
  const setLamps = lamps(mast, 0.82);
  // pintu: materialnya sendiri karena ikut memudar saat kamera masuk ke mesin
  const doorPart = part(0.97, [0, 0, 0.9]), doorMats = [];
  const door = use("door", doorPart, ...N("door").position.toArray());
  door.traverse((o) => { if (o.isMesh) { o.userData = { solo: true, op: o.material.opacity }; o.material = Object.assign(o.material.clone(), { onBeforeCompile: o.material.onBeforeCompile, transparent: true }); o.castShadow = false; doorMats.push(o); } });

  // barisan flask: slot -1 keluar, 0 di mesin, 1 menunggu, 2 masuk
  const flasks = [-1, 0, 1, 2].map((slot) => {
    const g = new T3.Group();
    part(0.44 + slot * 0.04, [1.3, 0, 0]).add(g); // masuk lewat rel
    const [full, half] = pair("flask", g, atEdge), moulds = [pair("sand_mould", g, atEdge), pair("sand_drag", g, atEdge)]; // cope, drag
    return { slot, g, full, half, moulds, bush: pair("bush", g, atEdge), wh: wheels(g), ...label(g) }; // roda hanya di drag, cincin bush hanya di cope
  });

  const framePart = part(0.56), frame = pair("frame", framePart, body), press = new T3.Group(), cart = new T3.Group();
  part(0.4).add(press);
  root.add(cart);
  const table = pair("table", press, body), pattern = pair("pattern", press, body, overSand), loose = pair("sand_loose", press, body);
  use("carriage", part(0.62, undefined, cart));
  const hopperPart = part(0.67, undefined, cart), headPart = part(0.72, undefined, cart);
  const hopper = pair("hopper", hopperPart, body), stock = pair("hopper_sand", hopperPart, body);
  for (const s of stock) s.position.y = 0.76;
  const blades = Array.from({ length: data.blades }, (_, i) => {
    const b = pair("blade", part(0.7 + i * 0.015, [0, -0.5, 0], cart), body);
    for (const o of b) o.position.set((i - (data.blades - 1) / 2) * data.bladeP / 1000, data.bladeZ / 1000, 0);
    return b;
  });
  use("head", headPart, DIM.pitch);
  const topPart = part(0.77, [0, -0.6, 0], cart), patTop = pair("pattern_top", topPart, body, overSand); // pelat pola drag
  for (const o of patTop) o.position.x = DIM.pitch;
  const feet = data.feet.map(([x, y, d], i) => ({ o: use("foot", part(0.78 + i * 0.006, [0, -0.6, 0], cart), DIM.pitch + x / 1000, 0, -y / 1000), d: d / 1000, front: y < 0 }));

  const pour = grains(900), refill = grains(500);

  // layar panel operator
  const scr = Object.assign(document.createElement("canvas"), { width: 512, height: 380 }), stex = new T3.CanvasTexture(scr);
  stex.colorSpace = T3.SRGBColorSpace;
  const screen = new T3.Mesh(new T3.PlaneGeometry(0.306, 0.226), new T3.MeshBasicMaterial({ map: stex, toneMapped: false }));
  screen.position.set(1.04, 0.245, 1.3412);
  screen.material.transparent = true;
  screen.userData.solo = true;
  panelPart.add(screen);
  let scrKey = "";
  function drawScreen(s, i, half) {
    const key = `${i}${half}${Math.round(s.table * 200)}${Math.round(s.sandH * 100)}`;
    if (key === scrKey) return;
    scrKey = key;
    const c = scr.getContext("2d");
    c.fillStyle = "#07151c"; c.fillRect(0, 0, 512, 380);
    c.fillStyle = "#123440"; c.fillRect(0, 0, 512, 58);
    c.fillStyle = "#d8f3ea"; c.font = "600 30px 'Segoe UI', sans-serif";
    c.fillText(`MOULD M/C  ${half}`, 22, 40);
    c.font = "700 46px 'Segoe UI', sans-serif"; c.fillStyle = "#5ff0b0";
    c.fillText(`${i + 1} ${A.steps[i][1]}`, 22, 124);
    c.font = "500 30px 'Segoe UI', sans-serif";
    [["Meja", s.table * 1000, (s.table - DIM.low) / (DIM.high - DIM.low)], ["Pasir", s.sandH * 1000, s.sandH / LOOSE], ["Kereta", s.cart * 1750, s.cart]].forEach(([n, v, u], r) => {
      const y = 190 + r * 64;
      c.fillStyle = "#9cc2c0"; c.fillText(n, 22, y);
      c.fillStyle = "#16323b"; c.fillRect(136, y - 22, 220, 22);
      c.fillStyle = "#f2a33a"; c.fillRect(136, y - 22, 220 * clamp(u, 0, 1), 22);
      c.fillStyle = "#d8f3ea"; c.fillText(v.toFixed(0), 374, y);
    });
    stex.needsUpdate = true;
  }
  function apply(s, { t, cycle, section, L, tour, step, name }) {
    const half = (p, on = true) => { p[0].visible = on && !section; p[1].visible = on && section; };
    for (const f of flasks) {
      const x = (f.slot - s.index) * DIM.pitch, inMc = Math.abs(x) < 1e-6, cutIt = section && inMc;
      f.g.position.set(x, inMc ? s.flaskY : 0, 0);
      f.full.visible = !cutIt; f.half.visible = cutIt; f.label.visible = !cutIt;
      const done = f.slot <= 0 || (inMc && s.mouldOn), drag = (((cycle + f.slot) % 2) + 2) % 2; // flask slot ini dicetak di siklus cycle + slot
      f.moulds.forEach(([a, b], i) => { a.visible = done && !cutIt && i === drag; b.visible = done && cutIt && i === drag; });
      f.bush[0].visible = !drag && !cutIt; f.bush[1].visible = !drag && cutIt;
      f.wh.set(-s.index * DIM.pitch, cutIt, drag === 1);
      f.setNo(71 + ((cycle + f.slot) % 20 + 20) % 20);
    }
    for (const o of frame) o.position.y = s.frameY;
    half(frame); half(table); half(pattern, !s.drag); half(patTop, !!s.drag); half(loose, s.fillOn);
    for (const o of patTop) o.position.y = DIM.dragUp * (1 - s.feet);
    press.position.y = s.table;
    for (const o of loose) o.scale.y = Math.max(s.sandH, 1e-3);
    cart.position.x = -s.cart * DIM.pitch;
    half(hopper); half(stock);
    for (const o of stock) o.scale.y = 0.62 * s.stock;
    for (const b of blades) { half(b); for (const o of b) o.rotation.z = s.louvre * Math.PI * 0.48; }
    for (const f of feet) { f.o.position.y = s.drag ? DIM.plateT + 0.012 + DIM.dragUp * (1 - s.feet) : -f.d * s.feet; f.o.visible = !(section && f.front); } // drag: kaki menekan pelat pola
    pour(s.pour, t, 0, 0.94, 0.76, 0.69, s.table + s.sandH, section);
    refill(s.refill, t, cart.position.x, 0.56, 0.42, 1.52, 0.76 + 0.62 * s.stock, false);
    setLamps([!s.press, s.press, false]);
    // pintu jendela memudar saat kamera masuk ke mesin
    const near = (tour ? clamp((camera.position.distanceTo(controls.target) - 5) / 2.2, 0, 1) : 0) * builtAt(A, L, 0.97);
    door.visible = near > 0.01;
    for (const o of doorMats) o.material.opacity = o.userData.op * near;
    for (const f of flasks) f.lm.opacity = paintAt(f.g.position.x);
    screen.material.opacity = paintAt(1.04);
    drawScreen(s, step, name);
  }
  const anchor = (i, s, section) => [
    () => [(2 - s.index) * DIM.pitch - 0.35, 0.28, 0.5], () => [0.35, s.table - 0.14, 0.41], () => [-s.cart * DIM.pitch - 0.2, 0.8, section ? 0 : 0.44],
    () => [-s.cart * DIM.pitch + 0.9, 1.22, 0.65], () => [(1 - s.cart) * DIM.pitch + 0.24, 0.7, section ? 0 : 0.38], () => [-0.7, 0.47 + s.frameY, 0.63],
    () => [-0.1, s.table + 0.1, section ? 0 : 0.3], () => [-1.75, 0.29, 0.1],
  ][i]();
  return { apply, anchor, name: (cycle) => cycle % 2 ? "DRAG" : "COPE" }; // cope dan drag dicetak bergantian; tur kamera = cope
}


// ---------- angka, diagram waktu, skema penampang, daftar bagian: semua dari pose yang sama dengan 3D. Isi khusus mesin dari M.panel(data)
function panels(dlg, M, data) {
  const A = M.A, mp = M.panel(data), R = mp.R, $ = (s) => dlg.querySelector(`[data-anim-${s}]`);
  $("read").innerHTML = R.map(([n, u, a, b]) => `<div class="an-cell"><p><strong></strong><small>${u}</small></p><span><i></i>${n}<em>${String(a).replace("-", "−")}…${b}</em></span><div class="an-bar"><b></b></div></div>`).join("");
  const cells = [...$("read").children].map((c) => ({ c, v: c.querySelector("strong"), bar: c.querySelector("b"), last: null, key: "" }));

  // diagram waktu sebagai jadwal: bar penuh = bergerak (hijau naik/maju, oranye turun/kembali, juga ditandai ▲▼),
  // bar tipis = tertahan, makin pekat makin tinggi nilainya. Semua dari keyframe yang menggerakkan model
  const tall = matchMedia("(max-aspect-ratio: 1/1)").matches, RH = tall ? 58 : 33, AH = RH - 13, Y1 = mp.rows.length * RH + 9; // layar tegak: baris lebih tinggi
  const W = 560, X0 = 80, X = (t) => X0 + (W - X0 - 8) * t / A.T, rows = mp.rows, MH = Math.min(AH, 18);
  const sec = (t) => t.toFixed(1).replace(".", ",");
  const bars = rows.flatMap(([n, k, a, b], r) => ganttBars(k, a, A.T).map((g) => ({ ...g, n, a, b, cy: 6 + r * RH + AH / 2 })));
  const pct = (g, v) => Math.round((v - g.a) / (g.b - g.a) * 100);
  const bar = (g) => {
    const x0 = X(g.t0) + 1, w = Math.max(X(g.t1) - X(g.t0) - 2, 2), hold = g.kind === "hold", h = hold ? MH / 2 : MH;
    const tip = `<title>${g.n}: ${hold ? `tertahan ${pct(g, g.v0)} %` : `${pct(g, g.v0)} → ${pct(g, g.v1)} %`}, ${sec(g.t0)}–${sec(g.t1)} s</title>`;
    const mark = !hold && w >= 14 ? `<text class="an-dir" x="${(x0 + w / 2).toFixed(1)}" y="${(g.cy + 3.5).toFixed(1)}">${g.kind === "up" ? "▲" : "▼"}</text>` : "";
    const op = hold ? ` fill-opacity="${(0.16 + 0.34 * clamp((g.v0 - g.a) / (g.b - g.a), 0, 1)).toFixed(2)}"` : "";
    return `<g class="an-bar ${g.kind}"><rect x="${x0.toFixed(1)}" y="${(g.cy - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="${Math.min(3, h / 2)}"${op}/>${mark}${tip}</g>`;
  };
  const ticks = Array.from({ length: Math.floor(A.T / 4) + 1 }, (_, i) => i * 4);
  $("time").innerHTML = `<svg viewBox="0 0 ${W} ${Y1 + 66}" role="img" aria-label="Jadwal gerak ${rows.map(([n]) => n.toLowerCase()).join(", ")} dalam satu siklus: kapan tiap bagian bergerak dan tertahan">
    ${rows.map(([n], r) => { const cy = 6 + r * RH + AH / 2; return `<text x="0" y="${cy + 5}">${n}</text><path class="an-track" d="M${X(0)} ${cy}H${X(A.T)}"/>`; }).join("")}
    ${bars.map(bar).join("")}
    ${A.steps.map(([s], i) => { const e = A.steps[i + 1]?.[0] ?? A.T; return `<rect data-s="${i}" x="${X(s) + 1}" y="${Y1}" width="${X(e) - X(s) - 2}" height="18" rx="3"/><text class="an-n" data-s="${i}" x="${(X(s) + X(e)) / 2}" y="${Y1 + 14}">${i + 1}</text>`; }).join("")}
    ${ticks.map((t) => `<text class="an-tick" x="${X(t)}" y="${Y1 + 38}" text-anchor="${t === A.T ? "end" : "middle"}">${t}${t === A.T ? " s" : ""}</text>`).join("")}
    <g class="an-key" transform="translate(${X0} ${Y1 + 58})"><g class="an-bar up"><rect y="-9" width="22" height="12" rx="3"/><text class="an-dir" x="11" y="0.5">▲</text></g><text x="28" y="1">up / advance</text>
      <g class="an-bar down" transform="translate(130 0)"><rect y="-9" width="22" height="12" rx="3"/><text class="an-dir" x="11" y="0.5">▼</text></g><text x="158" y="1">down / return</text>
      <g class="an-bar hold" transform="translate(290 0)"><rect y="-6" width="22" height="6" rx="3" fill-opacity="0.4"/></g><text x="318" y="1">hold</text></g>
    <path class="an-now" data-now d="M0 0V${Y1 + 22}"/></svg>`;
  const now = $("time").querySelector("[data-now]"), segs = [...$("time").querySelectorAll("[data-s]")];
  const barEls = [...$("time").querySelectorAll(":scope svg > .an-bar")].map((el, i) => ({ el, g: bars[i], on: false }));

  $("sec").innerHTML = mp.sec.svg;
  const drawSec = mp.sec.init($("sec"));
  const L4 = mp.lamps;
  $("lamps").innerHTML = L4.map(([n]) => `<span><i></i>${n}</span>`).join("");
  const lampEls = [...$("lamps").children];
  const flow = $("parts"), N = A.steps.length;
  flow.style.setProperty("--n", N);
  flow.innerHTML = `<div class="an-track" aria-hidden="true"><i></i><span><b></b></span></div>
    <ol>${A.steps.map(([, n], i) => `<li><button type="button" data-i="${i}"><svg viewBox="0 0 24 24" aria-hidden="true">${A.icons[i]}</svg><span>${n}</span></button></li>`).join("")}</ol><p class="an-desc"></p>`;
  const items = [...flow.querySelectorAll("li")], parts = items.map((li) => li.firstChild), desc = flow.querySelector(".an-desc");
  let flowStep = -1, flowP = -1;
  const evt = $("event"), where = $("where");

  return {
    draw(s, t, step, part, half, event) {
      R.forEach(([, , a, b, dec, f], i) => {
        const c = cells[i], v = f(s, t);
        put(c.v, (Math.abs(v) < 0.5 && !dec ? 0 : v).toFixed(dec).replace(".", ",").replace("-", "−"));
        c.bar.style.width = `${(clamp((v - a) / (b - a), 0, 1) * 100).toFixed(2)}%`;
        c.c.classList.toggle("on", c.last !== null && Math.abs(v - c.last) > 1e-4);
        c.last = v;
      });
      now.setAttribute("transform", `translate(${X(t).toFixed(2)} 0)`);
      for (const e of barEls) { const on = t >= e.g.t0 && t < e.g.t1; if (on !== e.on) e.el.classList.toggle("on", (e.on = on)); }
      segs.forEach((e) => e.classList.toggle("on", +e.dataset.s === step));
      drawSec(s, t, half);
      lampEls.forEach((e, i) => e.classList.toggle("on", L4[i][1](s)));
      parts.forEach((b, i) => b.toggleAttribute("aria-current", i === part));
      const s0 = A.steps[step][0], p = clamp((step + clamp((t - s0) / ((A.steps[step + 1]?.[0] ?? A.T) - s0), 0, 1)) / (N - 1), 0, 1);
      if (Math.abs(p - flowP) > 1e-3) flow.style.setProperty("--p", (flowP = p).toFixed(4));
      flow.style.setProperty("--q", ((t / 1.6) % 1).toFixed(3)); // denyut langkah aktif ikut waktu animasi, jadi sama di video
      if (step !== flowStep) {
        items.forEach((li, i) => { li.classList.toggle("done", i < step); li.classList.toggle("on", i === step); });
        desc.innerHTML = `<b>${A.steps[step][1]}:</b> ${A.steps[step][2]}`;
        flowStep = step;
      }
      put(evt, event);
      put(where, `${half} · ${t.toFixed(1).replace(".", ",")} s`);
    },
  };
}

function mouldPanel(data) {
  const A = ANIM_MOULD;
  return {
    R: [ // [label, satuan, min, max, desimal, nilai, sedang bergerak?]
      ["Table Z", "mm", -260, 300, 0, (s) => s.table * 1000], ["Carriage X", "mm", 0, 1750, 0, (s) => s.cart * 1750], ["Louvre", "°", 0, 90, 0, (s) => s.louvre * 90],
      ["Sand height", "mm", 0, 500, 0, (s) => s.sandH * 1000], ["Squeeze", "mm", 0, 200, 0, (s, t) => (t >= 8.4 && t < A.T ? (LOOSE - s.sandH) * 1000 : 0)], ["Time", "s", 0, A.T, 1, (s, t) => t],
    ],
    rows: [["Flask", K.index, 0, 1], ["Table", K.table, DIM.low, DIM.high], ["Louvre", K.louvre, 0, 1], ["Carriage", K.cart, 0, 1], ["Hopper fill", K.stock, 0, 1]],
    lamps: [["Flask", (s) => s.index > 0 && s.index < 1], ["Sand", (s) => s.pour || s.refill], ["Carriage", (s) => s.cart > 0 && s.cart < 1], ["Squeeze", (s) => s.press]],
    sec: { svg: mouldSection(data), init: mouldSectionDraw(data) },
  };
}

// skema penampang y=0 (mm, y ke bawah = -z)
const P = (pts) => "M" + pts.map(([x, z]) => `${x} ${-z}`).join("L") + "Z";
const both = (pts) => P(pts) + P(pts.map(([x, z]) => [-x, z]));
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// setengah flask di bidang y=0, bingkai flask_half (flens di atas) = line.py: lubang pin tembus di x = ±600 (-X 52 mm, +X 44 mm),
// cincin bush cope 90 x 12 mm di -X. flip = cope sesudah dibalik di Drill (cope_half: x -> -x, z -> 300 - z); dz = geser tegak.
const flaskY0 = ({ flip = false, ring = false, dz = 0 } = {}) => {
  const side = (s, h) => [[[500, 0], [600 - h, 0], [600 - h, 26], [530, 26], [530, 268], [600 - h, 268], [600 - h, 300], [500, 300]],
    [[600 + h, 268], [640, 268], [640, 252], [780, 252], [780, 282], [650, 282], [650, 300], [600 + h, 300]]].map((pts) => pts.map(([x, z]) => [s * x, z]));
  const f = (pts) => P(pts.map(([x, z]) => (flip ? [-x, 300 - z + dz] : [x, z + dz])));
  return { wall: [...side(-1, 26), ...side(1, 22)].map(f).join(""), ring: ring ? f(rect(-645, -626, 300, 312)) + f(rect(-574, -555, 300, 312)) : "" };
};
export const svgPath = { P, both, rect, flaskY0 };
export const put = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const footRowOf = (data) => data.feet.filter(([, y]) => y > 0).filter(([, y], _, a) => y === Math.min(...a.map((f) => f[1])));
function mouldSection(data) {
  const footRow = footRowOf(data);
  return `<svg viewBox="-960 -930 1920 1330" role="img" aria-label="Penampang tengah mesin: hopper atau squeeze foot di atas, filling frame, flask berisi pasir, pattern, dan press table">
    <path class="an-axis" d="M0 -930V400M-960 0H960"/>
    <g data-g="press"><path class="an-st" d="${P(rect(-550, 550, -30, 0))}"/><path class="an-or" d="${P(rect(-540, 540, -100, -30))}"/><path class="an-st" d="${P(rect(-500, 500, -180, -100))}"/><path class="an-ch" d="${P(rect(-140, 140, -800, -180))}"/>
      <path class="an-sand" data-g="sand"/><path class="an-pat" data-g="pat" d="${P([...data.profile, [500, 0]])}"/></g>
    <g data-g="flask">${[0, 1750].map((x, i) => `<g transform="translate(${x})"><path class="an-hatch" d="${flaskY0().wall}"/><path class="an-ch" data-g="ring${i}" d="${flaskY0({ ring: true }).ring}"/></g>`).join("")}</g>
    <path class="an-hatch" data-g="frame" d="${both([[500, 360], [550, 360], [550, 560], [500, 560]])}"/>
    <g data-g="cart"><path class="an-sand" data-g="stock"/><path class="an-st" d="${both([[512, 712], [530, 712], [530, 1430], [512, 1430]])}"/><path class="an-wh" d="${both([[520, 618], [538, 618], [538, 712], [520, 712]])}"/>
      ${Array.from({ length: data.blades }, (_, i) => `<path class="an-bl" data-b="${(i - (data.blades - 1) / 2) * data.bladeP}" d="M-60 0H60"/>`).join("")}
      <g data-g="tp"><path class="an-st" d="${P(rect(1750 - 485, 1750 + 485, 600, 600 + data.plateT))}"/><path class="an-pat" d="${P([[1750 - 342, 601], ...data.patTop.map(([x, z]) => [1750 + x, z]), [1750 + 342, 601]])}"/></g>
      ${footRow.map(([x, , d]) => `<g data-f="${d}"><path class="an-ch" d="${P(rect(1750 + x - 22, 1750 + x + 22, 770, 1300))}"/><path class="an-st" d="${P(rect(1750 + x - 75, 1750 + x + 75, 600, 770))}"/></g>`).join("")}</g>
    <path class="an-fall" data-g="fall" d="${[-400, -300, -200, -100, 0, 100, 200, 300, 400].map((x) => `M${x} -670V0`).join("")}"/>
    <g data-g="dim" class="an-dim"><path data-g="dimp"/><text data-g="dimt" x="-690"></text></g>
    <g class="an-lab"><text x="930" y="-640" data-g="top"></text><text x="930" y="-450">FRAME</text><text x="930" y="-130">FLASK</text><text x="930" y="250">TABLE</text></g></svg>`;
}
function mouldSectionDraw(data) {
  const footRow = footRowOf(data);
  return (sec) => {
    const G = (n) => sec.querySelector(`[data-g="${n}"]`);
    const g = Object.fromEntries(["press", "sand", "pat", "tp", "flask", "frame", "cart", "stock", "fall", "dimp", "dimt", "top", "ring0", "ring1"].map((n) => [n, G(n)]));
    const bl = [...sec.querySelectorAll("[data-b]")], ft = [...sec.querySelectorAll("[data-f]")];
    return (s, t) => {
          const mm = (v) => (v * 1000).toFixed(1), h = s.sandH * 1000, mould = s.mouldOn || s.index < 1, drag = !!s.drag;
          g.pat.style.display = drag ? "none" : ""; g.tp.style.display = drag ? "" : "none"; // drag: pola di squeeze head, meja rata
          g.tp.setAttribute("transform", `translate(0 ${-mm(DIM.dragUp * (1 - s.feet))})`);
          g.press.setAttribute("transform", `translate(0 ${-mm(s.table)})`);
          g.flask.setAttribute("transform", `translate(${-s.index * 1750} ${-mm(s.flaskY)})`); // flask lama dan flask berikutnya
          g.ring0.style.display = drag ? "none" : ""; g.ring1.style.display = drag ? "" : "none"; // cincin bush hanya di cope
          g.frame.setAttribute("transform", `translate(0 ${-mm(s.frameY)})`);
          g.cart.setAttribute("transform", `translate(${-s.cart * 1750} 0)`);
          // pasir: bawahnya mengikuti profil pola, atasnya rata atau bekas kaki squeeze
          const top = mould ? footRow.flatMap(([x, , d]) => [[x - 75, 300], [x - 75, 300 - d], [x + 75, 300 - d], [x + 75, 300]]) : [];
          const lvl = mould ? 300 : h;
          // selama pola masih di dalam pasir cukup kotak: pola digambar di atasnya. (Profil yang dipotong setinggi pasir
          // membuat sisi-sisi path berimpit dan proses GPU Chrome crash.)
          g.sand.setAttribute("d", lvl <= 0 ? "" : mould && drag ? P([[-498, 0], [498, 0], ...[...data.dragTop].reverse()])
            : mould ? P([[-498, 300], ...top, [498, 300], ...[...data.profile].reverse().map(([x, z]) => [clamp(x, -498, 498), z])]) : P(rect(-498, 498, 0, lvl)));
          // sesudah pola dicabut, pasir tinggal di flask (bukan ikut meja)
          const inFlask = mould && s.table < s.flaskY;
          g.sand.setAttribute("transform", s.index < 1 ? `translate(${-s.index * 1750} ${mm(s.table)})` : inFlask ? `translate(0 ${mm(s.table - s.flaskY)})` : "");
          g.stock.setAttribute("d", P(rect(-510, 510, 760, 760 + 620 * s.stock)));
          bl.forEach((b) => b.setAttribute("transform", `translate(${b.dataset.b} ${-data.bladeZ}) rotate(${(-s.louvre * 87).toFixed(1)})`));
          ft.forEach((f) => f.setAttribute("transform", `translate(0 ${(drag ? -(DIM.plateT + 0.012 + DIM.dragUp * (1 - s.feet)) * 1000 : f.dataset.f * s.feet).toFixed(1)})`));
          g.fall.style.display = s.pour ? "" : "none";
          g.fall.setAttribute("d", [-400, -300, -200, -100, 0, 100, 200, 300, 400].map((x) => `M${x} -670V${-mm(s.table + s.sandH)}`).join(""));
          g.fall.style.strokeDashoffset = -t * 700;
          const b0 = (mould ? s.flaskY : s.table) * 1000, show = s.index >= 1 && lvl > 20;
          g.dimp.parentNode.style.display = show ? "" : "none";
          g.dimp.setAttribute("d", `M-850 ${-b0}H-800M-850 ${-b0 - lvl}H-800M-825 ${-b0}V${-b0 - lvl}`);
          g.dimt.setAttribute("x", -930);
          g.dimt.setAttribute("y", -b0 + 66);
          put(g.dimt, `${Math.round(lvl)} mm`);
          put(g.top, s.cart < 0.5 ? "HOPPER" : "KAKI");
    };
  };
}
