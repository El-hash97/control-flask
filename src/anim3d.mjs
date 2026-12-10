// Popup animasi proses per line (docs/plan-animasi-line.md). Baru Mould M/C.
// Satu timeline (mouldPose) menggerakkan model 3D, angka, diagram waktu, dan skema penampang 2D.
// Bagian murni diuji di test/anim3d.test.mjs; openAnim3d hanya jalan di browser.
// Model: asset/3d/mould-mc.glb dari asset/3d/mould_mc.py (meter, Y-up, z=0 bidang tengah, +z = sisi operator).

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (u) => u * u * (3 - 2 * u);
// nilai keyframe [[t, v], ...] pada waktu t: ease antar key, ditahan di luar rentang
export function keyAt(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) { const [t0, v0] = keys[i - 1]; return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0)); }
  }
  return keys[keys.length - 1][1];
}

// ukuran gerak (m), sama dengan parameter di mould_mc.py
export const DIM = { pitch: 1.75, low: -0.26, high: 0.3, rest: 0.06, flaskH: 0.3, frameH: 0.2, footZ: 0.6 };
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
  LOOP: 32,  // siklus 1 = tur kamera per bagian, siklus 2 = mesin utuh
  // [mulai, bagian, keterangan bagian, kejadian di skema, penampang?, kamera, target, geser kamera selama adegan]
  steps: [
    [0, "Flask beroda", "Setengah flask terbuka atas-bawah, berjalan di rel.", "Flask kosong masuk dari kanan, flask yang sudah tercetak keluar ke kiri.", 0, [2.6, 0.72, 3.2], [1.62, 0.04, 0], [-0.3, 0, 0]],
    [2.1, "Meja tekan", "Ram hidrolik mengangkat pelat pola ke dasar flask.", "Meja naik: pola masuk dari bawah, flask terjepit ke filling frame.", 0, [0.5, 0.2, 3.3], [0, -0.16, 0], [-0.4, 0.1, 0]],
    [3.8, "Hopper louvre", "8 bilah dibuka; pasir jatuh rata ke flask dan frame.", "Louvre terbuka, pasir mengisi sampai bibir filling frame.", 1, [0.55, 0.95, 2.75], [0, 0.5, 0], [-0.35, 0, 0.1]],
    [6.6, "Kereta geser", "Hopper dan squeeze head di satu kereta, langkah 1,75 m.", "Kereta bergeser: hopper ke bawah bunker, squeeze head ke atas flask.", 0, [2.3, 2.1, 5.2], [0.05, 0.75, 0], [-0.8, 0, 0]],
    [8.3, "Kaki squeeze", "24 kaki menekan sendiri-sendiri, jadi petak di pasir.", "Meja menekan naik: pasir dipadatkan dari 500 ke 300 mm.", 1, [0.75, 1.0, 2.5], [0, 0.55, 0], [-0.5, -0.1, 0]],
    [10.9, "Filling frame", "Rangka tambahan untuk pasir gembur, dipandu 4 batang.", "Meja turun: frame tertahan, roda flask kembali ke rel.", 0, [-0.55, 0.95, 2.9], [-0.12, 0.36, 0.2], [0.4, 0.05, 0]],
    [12.2, "Pola blok mesin", "Bentuk blok 4 silinder; sisinya miring supaya lepas.", "Pola dicabut pelan ke bawah, rongga produk tertinggal di pasir.", 1, [0.5, 0.48, 2.5], [0, 0.02, 0], [-0.3, 0.1, 0]],
    [14.2, "Cetakan jadi", "Bekas 24 kaki terlihat di muka atas pasir.", "Setengah cetakan siap: lanjut ke Pouring cup.", 0, [-1.3, 1.7, 2.3], [-1.72, 0.17, 0], [-0.3, 0, 0]],
  ],
  wide: [[3.9, 2.4, 7.9], [0, 0.42, 0]],
};
export const stepAt = (steps, t) => steps.findLastIndex(([s]) => t >= s);

export function mouldPose(t) {
  const k = (n) => keyAt(K[n], t);
  const table = k("table"), fill = k("fill");
  // flask dan frame tidak punya penggerak sendiri: terangkat begitu tersentuh dari bawah
  const flaskY = Math.max(0, table), frameY = Math.max(0, table - DIM.rest);
  // tinggi pasir dari pelat pola: naik saat diisi, lalu tertekan muka kaki squeeze
  const sandH = t < 8.4 ? fill * LOOSE : t < 10.2 ? clamp(DIM.footZ - table, DIM.flaskH, LOOSE) : DIM.flaskH;
  return { index: k("index"), table, flaskY, frameY, sandH, louvre: k("louvre"), cart: k("cart"), feet: k("feet"), stock: k("stock"),
    fillOn: fill > 0 && t < 10.2, mouldOn: t >= 10.2, pour: t > 3.9 && t < 6.4, refill: t > 8.6 && t < 11.2, press: t > 8.4 && t < 10.9 };
}

// adegan pada waktu loop L: langkah, kamera, penampang, dan bagian yang disorot (-1 = mesin utuh)
export function shotAt(A, L) {
  const t = L % A.T, i = stepAt(A.steps, t), tour = L < A.T && L > 0.9;
  const at = (j) => {
    if (j < 0) return { pos: A.wide[0], tgt: A.wide[1] };
    const s = A.steps[j], end = A.steps[j + 1]?.[0] ?? A.T, u = clamp((L - s[0]) / (end - s[0]), 0, 1);
    return { pos: s[5].map((v, n) => v + s[7][n] * u), tgt: s[6] };
  };
  const mix = (a, b, u) => ({ pos: a.pos.map((v, n) => v + (b.pos[n] - v) * u), tgt: a.tgt.map((v, n) => v + (b.tgt[n] - v) * u) });
  let cam;
  if (L >= A.T) { // putaran pelan mengelilingi mesin, awal dan akhirnya sama dengan kamera lebar
    const u = (L - A.T) / (A.LOOP - A.T), a = 0.42 * Math.sin(u * Math.PI * 2), [x, y, z] = A.wide[0];
    cam = mix(at(A.steps.length - 1), { pos: [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)], tgt: A.wide[1] }, ease(clamp((L - A.T) / 1.4, 0, 1)));
  } else {
    const start = i ? A.steps[i][0] : 0.5, prev = at(i - 1);
    cam = mix(prev, at(i), ease(clamp((L - start) / (i ? 0.75 : 1.3), 0, 1)));
  }
  return { t, step: i, part: tour ? i : -1, section: tour && !!A.steps[i][4], cam, clay: 1 - ease(clamp((L - 0.2) / 1.1, 0, 1)) + ease(clamp((L - A.LOOP + 0.7) / 0.7, 0, 1)) };
}

// ---------- browser: three.js dan glb di-inline di index.html (gzip + base64), dibaca saat popup pertama dibuka
let anim = null;
export async function openAnim3d(dlg) {
  if (!dlg.open) dlg.showModal();
  const msg = dlg.querySelector("[data-anim-msg]");
  if (!anim) {
    msg.hidden = false;
    msg.textContent = "Memuat model 3D…";
    try { anim = await buildAnim(dlg, ANIM_MOULD); } catch (e) { msg.textContent = `Animasi 3D tidak bisa dimuat: ${e.message}`; return; }
    msg.hidden = true;
  }
  anim.start();
}

const inlined = (id) => {
  const bin = Uint8Array.from(atob(document.getElementById(id).textContent.trim()), (c) => c.charCodeAt(0));
  return new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip")));
};

async function buildAnim(dlg, A) {
  const $ = (s) => dlg.querySelector(`[data-anim-${s}]`);
  const T3 = await import(URL.createObjectURL(new Blob([await inlined("src-three").text()], { type: "text/javascript" })));
  const gltf = await new T3.GLTFLoader().parseAsync(await inlined("glb-mould").arrayBuffer(), "");
  const N = (n) => { const o = gltf.scene.getObjectByName(n); if (!o) throw new Error(`bagian ${n} tidak ada di glb`); return o; };
  const data = JSON.parse(N("pattern").userData.data);

  const canvas = $("canvas");
  const renderer = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T3.NeutralToneMapping;
  renderer.shadowMap.enabled = renderer.localClippingEnabled = true;
  const scene = new T3.Scene();
  scene.environment = new T3.PMREMGenerator(renderer).fromScene(new T3.RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const sun = new T3.DirectionalLight(0xfffaf2, 2.1);
  sun.position.set(3.2, 6.5, 5.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 16 });
  sun.shadow.normalBias = 0.012;
  scene.add(new T3.HemisphereLight(0xffffff, 0xcfcac0, 0.45), sun);

  // material bersama; "tanah liat" = warna aslinya dicampur putih di awal loop
  const mats = new Set();
  gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = o.material.name !== "glass"; mats.add(o.material); } });
  for (const m of mats) m.userData = { color: m.color.clone(), metal: m.metalness };
  // butir pasir: bintik acak per 4 mm, ukurannya tetap walau mesh pasirnya diskalakan
  for (const m of mats) if (/sand$/.test(m.name)) m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
varying vec3 vGrain;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vGrain = position * vec3(length(modelMatrix[0]), length(modelMatrix[1]), length(modelMatrix[2])) * 250.0;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vGrain;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
vec3 gc = floor(vGrain + 0.01); diffuseColor.rgb *= 0.45 + 1.1 * fract(sin(dot(gc, vec3(12.9898, 78.233, 37.719))) * 43758.5453);`);
  };
  const clayColor = new T3.Color(0xd9d7d0);
  let clayNow = -1;
  const setClay = (u) => {
    if (u === clayNow) return;
    clayNow = u;
    for (const m of mats) { m.color.copy(m.userData.color).lerp(clayColor, u); m.metalness = m.userData.metal * (1 - u); }
  };

  // susun bagian: satu node glb bisa dipakai berkali-kali (roda, kaki, bilah, flask)
  const root = new T3.Group();
  scene.add(root);
  const use = (n, parent = root, x = 0, y = 0, z = 0) => { const o = N(n).clone(); o.position.set(x, y, z); parent.add(o); return o; };
  // pasangan utuh/terbelah; alternatif terbelah dipakai di adegan penampang
  const pair = (n, parent) => [use(n, parent), use(`${n}_cut`, parent)];
  use("static");
  const door = N("door").clone();
  root.add(door);
  const doorMats = [];
  door.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.userData.op = o.material.opacity; doorMats.push(o); mats.add(o.material); o.material.userData = { color: o.material.color.clone(), metal: o.material.metalness }; } });
  const lamps = [0, 1, 2].map((i) => use(`lamp${i}`));

  // barisan flask: slot -1 keluar, 0 di mesin, 1 menunggu, 2 masuk; dipotong bersih di tepi lantai
  const edge = [new T3.Plane(new T3.Vector3(1, 0, 0), 2.62), new T3.Plane(new T3.Vector3(-1, 0, 0), 2.62)];
  const clipped = new Map();
  const clip = (o) => o.traverse((m) => {
    if (!m.isMesh) return;
    if (!clipped.has(m.material)) {
      const c = m.material.clone();
      Object.assign(c, { onBeforeCompile: m.material.onBeforeCompile, clippingPlanes: edge, clipShadows: true, side: T3.DoubleSide, userData: { color: m.material.color.clone(), metal: m.material.metalness } });
      clipped.set(m.material, c);
      mats.add(c);
    }
    m.material = clipped.get(m.material);
  });
  const flasks = [-1, 0, 1, 2].map((slot) => {
    const g = new T3.Group();
    root.add(g);
    const [full, half] = pair("flask", g), [mould, mouldCut] = pair("sand_mould", g);
    const wheels = [-0.48, 0.48].flatMap((x) => [0.465, -0.465].map((z) => { const w = use("wheel", g, x, -0.06, z); if (z < 0) w.rotation.y = Math.PI; return w; }));
    clip(g);
    // nomor flask di dinding, seperti cat hijau di flask asli
    const cv = Object.assign(document.createElement("canvas"), { width: 256, height: 128 });
    const tex = new T3.CanvasTexture(cv);
    tex.colorSpace = T3.SRGBColorSpace;
    const label = new T3.Group();
    const lm = new T3.MeshBasicMaterial({ map: tex, transparent: true, clippingPlanes: edge, toneMapped: false });
    for (const i of [0, 1]) {
      const geo = new T3.PlaneGeometry(0.13, 0.13), uv = geo.attributes.uv;
      for (let n = 0; n < 4; n++) uv.setX(n, (uv.getX(n) + i) / 2);
      const p = new T3.Mesh(geo, lm);
      p.position.set(i ? 0.175 : -0.175, 0.145, 0.4695);
      label.add(p);
    }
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
    return { slot, g, full, half, mould, mouldCut, wheels, label, setNo };
  });

  const frame = pair("frame"), press = new T3.Group(), cart = new T3.Group();
  root.add(press, cart);
  const table = pair("table", press), pattern = pair("pattern", press), loose = pair("sand_loose", press);
  // di bidang potong, muka pola digambar di atas muka pasir yang sebidang
  pattern[1].traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); Object.assign(o.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, userData: { color: o.material.color.clone(), metal: o.material.metalness } }); mats.add(o.material); } });
  use("carriage", cart);
  const hopper = pair("hopper", cart), stock = pair("hopper_sand", cart);
  for (const s of stock) s.position.y = 0.76;
  const blades = Array.from({ length: data.blades }, (_, i) => {
    const b = pair("blade", cart);
    for (const o of b) o.position.set((i - (data.blades - 1) / 2) * data.bladeP / 1000, data.bladeZ / 1000, 0);
    return b;
  });
  use("head", cart, DIM.pitch);
  const feet = data.feet.map(([x, y, d]) => ({ o: use("foot", cart, DIM.pitch + x / 1000, 0, -y / 1000), d: d / 1000, front: y < 0 }));

  // butir pasir: dari louvre ke flask, dan dari bunker ke hopper
  const rnd = Float32Array.from({ length: 2700 }, (_, i) => (Math.sin(i * 127.1 + 11.7) * 43758.5453 % 1 + 1) % 1);
  const grains = (n) => {
    const g = new T3.BufferGeometry();
    g.setAttribute("position", new T3.BufferAttribute(new Float32Array(n * 3), 3));
    const p = new T3.Points(g, new T3.PointsMaterial({ color: 0x3a4148, size: 0.017 }));
    p.frustumCulled = false;
    root.add(p);
    return (on, t, x, w, d, top, bottom, half) => {
      p.visible = on && top > bottom;
      if (!p.visible) return;
      const a = g.attributes.position;
      for (let i = 0; i < n; i++) {
        const u = (t * 2.2 + rnd[3 * i + 1]) % 1, z = (rnd[3 * i + 2] - 0.5) * d;
        a.setXYZ(i, x + (rnd[3 * i] - 0.5) * w, top - (top - bottom) * u * u, half ? -Math.abs(z) - 0.004 : z);
      }
      a.needsUpdate = true;
    };
  };
  const pour = grains(900), refill = grains(500);

  // layar panel operator
  const scr = Object.assign(document.createElement("canvas"), { width: 512, height: 380 }), stex = new T3.CanvasTexture(scr);
  stex.colorSpace = T3.SRGBColorSpace;
  const screen = new T3.Mesh(new T3.PlaneGeometry(0.306, 0.226), new T3.MeshBasicMaterial({ map: stex, toneMapped: false }));
  screen.position.set(1.04, 0.245, 1.3412);
  root.add(screen);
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

  const camera = new T3.PerspectiveCamera(30, 1, 0.05, 60);
  const controls = new T3.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 0.8;
  controls.maxDistance = 14;

  function apply(s, t, cycle, section) {
    const half = (p, on = true) => { p[0].visible = on && !section; p[1].visible = on && section; };
    for (const f of flasks) {
      const x = (f.slot - s.index) * DIM.pitch, inMc = Math.abs(x) < 1e-6, cutIt = section && inMc;
      f.g.position.set(x, inMc ? s.flaskY : 0, 0);
      f.full.visible = !cutIt; f.half.visible = cutIt; f.label.visible = !cutIt;
      const done = f.slot <= 0 || (inMc && s.mouldOn);
      f.mould.visible = done && !cutIt; f.mouldCut.visible = done && cutIt;
      f.wheels.forEach((w, i) => { w.visible = !(cutIt && i % 2 === 0); w.rotation.z = (i % 2 ? -1 : 1) * (s.index * DIM.pitch) / 0.06; });
      f.setNo(71 + ((cycle + f.slot) % 20 + 20) % 20);
    }
    for (const o of frame) o.position.y = s.frameY;
    half(frame); half(table); half(pattern); half(loose, s.fillOn);
    press.position.y = s.table;
    for (const o of loose) o.scale.y = Math.max(s.sandH, 1e-3);
    cart.position.x = -s.cart * DIM.pitch;
    half(hopper); half(stock);
    for (const o of stock) o.scale.y = 0.62 * s.stock;
    for (const b of blades) { half(b); for (const o of b) o.rotation.z = s.louvre * Math.PI * 0.48; }
    for (const f of feet) { f.o.position.y = -f.d * s.feet; f.o.visible = !(section && f.front); }
    pour(s.pour, t, 0, 0.94, 0.76, 0.69, s.table + s.sandH, section);
    refill(s.refill, t, cart.position.x, 0.56, 0.42, 1.52, 0.76 + 0.62 * s.stock, false);
    lamps.forEach((l, i) => l.traverse((o) => o.isMesh && o.material.emissive.copy(o.material.userData.color).multiplyScalar((i === 0 && !s.press) || (i === 1 && s.press) ? 2.4 : 0)));
  }

  // ---------- panel 2D
  const ui = panels(dlg, A, data);

  // ---------- pin bagian: titik 3D diproyeksikan ke atas canvas
  const pins = $("pins");
  pins.innerHTML = A.steps.map(([, n], i) => `<span class="an-pin"><b>${i + 1}</b><i>${n}</i></span>`).join("");
  const anchor = (i, s) => [
    () => [(2 - s.index) * DIM.pitch - 0.35, 0.28, 0.5], () => [0.35, s.table - 0.14, 0.41], () => [-s.cart * DIM.pitch - 0.2, 0.8, section ? 0 : 0.44],
    () => [-s.cart * DIM.pitch + 0.9, 1.22, 0.65], () => [(1 - s.cart) * DIM.pitch + 0.24, 0.7, section ? 0 : 0.38], () => [-0.7, 0.47 + s.frameY, 0.63],
    () => [-0.1, s.table + 0.1, section ? 0 : 0.3], () => [-1.75, 0.29, 0.1],
  ][i]();
  const v3 = new T3.Vector3();
  function placePins(s, part) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    [...pins.children].forEach((el, i) => {
      const on = part < 0 ? true : i === part;
      v3.set(...anchor(i, s)).project(camera);
      const x = (v3.x + 1) / 2 * w, y = (1 - v3.y) / 2 * h;
      el.hidden = !on || anchor(i, s)[0] > 2.5 || v3.z > 1 || x < 8 || x > w - 8 || y < 8 || y > h - 8;
      el.classList.toggle("on", i === part);
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    });
  }

  // ---------- kontrol
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const playBtn = $("play"), tourBtn = $("tour"), cutBtn = $("cut"), cap = $("cap"), badge = $("half");
  let L = reduce ? A.T + 5 : 0, loops = 0, speed = 1, playing = !reduce, tour = true, manualCut = false, section = false, step = -1, last = 0, raf = 0;
  const pressed = (b, on) => b.setAttribute("aria-pressed", String(on));
  const setPlaying = (on) => { playing = on; playBtn.textContent = on ? "Jeda" : "Jalan"; };
  const setTour = (on) => { tour = on; pressed(tourBtn, on); if (on) manualCut = false; else manualCut = section; pressed(cutBtn, manualCut); };
  setPlaying(playing);
  setTour(true);
  playBtn.addEventListener("click", () => setPlaying(!playing));
  tourBtn.addEventListener("click", () => setTour(!tour));
  cutBtn.addEventListener("click", () => { const on = !section; setTour(false); manualCut = on; pressed(cutBtn, on); });
  $("speed").addEventListener("change", (e) => (speed = +e.target.value));
  controls.addEventListener("start", () => setTour(false)); // begitu diputar dengan tangan, kamera milik pengguna
  $("parts").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) { L = A.steps[+b.dataset.i][0] + 0.95; setTour(true); } });
  dlg.addEventListener("close", () => { cancelAnimationFrame(raf); raf = 0; });

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, pr = renderer.getPixelRatio();
    if (w && (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr))) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // layar sempit: bidang pandang mendatar dipertahankan supaya mesin tidak terpotong
      camera.fov = 2 * Math.atan(Math.tan(Math.PI / 12) * Math.max(1, 1.62 / camera.aspect)) * 180 / Math.PI;
      camera.updateProjectionMatrix();
    }
    const shot = shotAt(A, L), s = mouldPose(shot.t), cycle = loops * 2 + (L >= A.T ? 1 : 0), part = tour ? shot.part : -1;
    section = tour ? shot.section : manualCut;
    if (tour) { camera.position.set(...shot.cam.pos); controls.target.set(...shot.cam.tgt); camera.lookAt(controls.target); } else controls.update();
    setClay(tour ? shot.clay : 0);
    // pintu jendela memudar saat kamera masuk ke mesin
    const near = tour ? clamp((camera.position.distanceTo(controls.target) - 5) / 2.2, 0, 1) : 0;
    door.visible = near > 0.01;
    for (const o of doorMats) { o.material.opacity = o.userData.op * near; o.castShadow = false; }
    apply(s, shot.t, cycle, section);
    const name = cycle % 2 ? "COPE" : "DRAG"; // cope dan drag dicetak bergantian
    drawScreen(s, shot.step, name);
    renderer.render(scene, camera);
    placePins(s, part);
    ui.draw(s, shot.t, shot.step, part, name);
    if (shot.step !== step) { step = shot.step; cap.textContent = `${step + 1}/${A.steps.length} · ${A.steps[step][3]}`; }
    badge.textContent = name;
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = clamp((now - last) / 1000, 0, 0.1); // frame pertama bisa bercap waktu sebelum start()
    last = now;
    if (playing) { L += dt * speed; if (L >= A.LOOP) { L -= A.LOOP; loops++; } }
    draw();
  }
  // dipakai perekam video (tools/rekam-anim.mjs): berhenti, lompat ke detik tertentu, gambar satu frame
  dlg.animSeek = (t) => { cancelAnimationFrame(raf); raf = 0; setTour(true); L = t % A.LOOP; draw(); };
  return { start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } } };
}

// ---------- angka, diagram waktu, skema penampang, daftar bagian: semua dari pose yang sama dengan 3D
function panels(dlg, A, data) {
  const $ = (s) => dlg.querySelector(`[data-anim-${s}]`);
  const R = [ // [label, satuan, min, max, desimal, nilai, sedang bergerak?]
    ["Meja Z", "mm", -260, 300, 0, (s) => s.table * 1000], ["Kereta X", "mm", 0, 1750, 0, (s) => s.cart * 1750], ["Louvre", "°", 0, 90, 0, (s) => s.louvre * 90],
    ["Tinggi pasir", "mm", 0, 500, 0, (s) => s.sandH * 1000], ["Tekan", "mm", 0, 200, 0, (s, t) => (t >= 8.4 && t < A.T ? (LOOSE - s.sandH) * 1000 : 0)], ["Waktu", "s", 0, A.T, 1, (s, t) => t],
  ];
  $("read").innerHTML = R.map(([n, u, a, b]) => `<div class="an-cell"><p><strong></strong><small>${u}</small></p><span><i></i>${n}<em>${String(a).replace("-", "−")}…${b}</em></span><div class="an-bar"><b></b></div></div>`).join("");
  const cells = [...$("read").children].map((c) => ({ c, v: c.querySelector("strong"), bar: c.querySelector("b"), last: null, key: "" }));

  // diagram waktu: kurva tiap gerak diambil dari keyframe yang menggerakkan model
  const tall = matchMedia("(max-aspect-ratio: 1/1)").matches, RH = tall ? 58 : 33, AH = RH - 13, Y1 = 5 * RH + 9; // layar tegak: baris lebih tinggi
  const W = 560, X0 = 80, X = (t) => X0 + (W - X0 - 8) * t / A.T, rows = [["Flask", K.index, 0, 1], ["Meja", K.table, DIM.low, DIM.high], ["Louvre", K.louvre, 0, 1], ["Kereta", K.cart, 0, 1], ["Isi hopper", K.stock, 0, 1]];
  const line = (k, a, b, y) => Array.from({ length: 161 }, (_, i) => { const t = A.T * i / 160; return `${X(t).toFixed(1)} ${(y + AH + 4 - AH * (keyAt(k, t) - a) / (b - a)).toFixed(1)}`; }).join("L");
  $("time").innerHTML = `<svg viewBox="0 0 ${W} ${Y1 + 48}" role="img" aria-label="Diagram waktu gerak flask, meja, louvre, kereta, dan isi hopper dalam satu siklus">
    ${rows.map(([n, k, a, b], r) => { const y = 4 + r * RH, d = line(k, a, b, y); return `<text x="0" y="${y + AH + 1}">${n}</text><path class="an-area" d="M${X(0)} ${y + AH + 4}L${d}L${X(A.T)} ${y + AH + 4}Z"/><path class="an-line" d="M${d}"/>`; }).join("")}
    ${A.steps.map(([s], i) => { const e = A.steps[i + 1]?.[0] ?? A.T; return `<rect data-s="${i}" x="${X(s) + 1}" y="${Y1}" width="${X(e) - X(s) - 2}" height="18" rx="3"/><text class="an-n" data-s="${i}" x="${(X(s) + X(e)) / 2}" y="${Y1 + 14}">${i + 1}</text>`; }).join("")}
    ${[0, 4, 8, 12, 16].map((t) => `<text class="an-tick" x="${X(t)}" y="${Y1 + 38}" text-anchor="${t === 16 ? "end" : "middle"}">${t}${t === 16 ? " s" : ""}</text>`).join("")}
    <path class="an-now" data-now d="M0 0V${Y1 + 22}"/></svg>`;
  const now = $("time").querySelector("[data-now]"), segs = [...$("time").querySelectorAll("[data-s]")];

  // skema penampang y=0 (mm, y ke bawah = -z)
  const P = (pts) => "M" + pts.map(([x, z]) => `${x} ${-z}`).join("L") + "Z";
  const both = (pts) => P(pts) + P(pts.map(([x, z]) => [-x, z]));
  const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const footRow = data.feet.filter(([, y]) => y > 0).filter(([, y], _, a) => y === Math.min(...a.map((f) => f[1])));
  $("sec").innerHTML = `<svg viewBox="-960 -930 1920 1330" role="img" aria-label="Penampang tengah mesin: hopper atau kaki squeeze di atas, filling frame, flask berisi pasir, pola, dan meja tekan">
    <defs><pattern id="an-h" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="26" height="26" class="h0"/><path d="M0 0V26" class="h1"/></pattern>
    <pattern id="an-g" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" class="g0"/><circle cx="9" cy="11" r="4"/><circle cx="29" cy="27" r="5"/><circle cx="31" cy="6" r="3"/><circle cx="13" cy="33" r="3"/></pattern></defs>
    <path class="an-axis" d="M0 -930V400M-960 0H960"/>
    <g data-g="press"><path class="an-st" d="${P(rect(-550, 550, -30, 0))}"/><path class="an-or" d="${P(rect(-540, 540, -100, -30))}"/><path class="an-st" d="${P(rect(-500, 500, -180, -100))}"/><path class="an-ch" d="${P(rect(-140, 140, -800, -180))}"/>
      <path class="an-sand" data-g="sand"/><path class="an-pat" d="${P([...data.profile, [500, 0]])}"/></g>
    <g data-g="flask">${[0, 1750].map((x) => `<path class="an-hatch" transform="translate(${x})" d="${both([[500, 0], [600, 0], [600, 26], [530, 26], [530, 268], [640, 268], [640, 252], [780, 252], [780, 282], [650, 282], [650, 300], [500, 300]])}"/>`).join("")}</g>
    <path class="an-hatch" data-g="frame" d="${both([[500, 360], [555, 360], [555, 560], [500, 560]])}"/>
    <g data-g="cart"><path class="an-sand" data-g="stock"/><path class="an-st" d="${both([[512, 712], [530, 712], [530, 1430], [512, 1430]])}"/><path class="an-wh" d="${both([[520, 618], [538, 618], [538, 712], [520, 712]])}"/>
      ${Array.from({ length: data.blades }, (_, i) => `<path class="an-bl" data-b="${(i - (data.blades - 1) / 2) * data.bladeP}" d="M-60 0H60"/>`).join("")}
      ${footRow.map(([x, , d]) => `<g data-f="${d}"><path class="an-ch" d="${P(rect(1750 + x - 22, 1750 + x + 22, 770, 1300))}"/><path class="an-st" d="${P(rect(1750 + x - 75, 1750 + x + 75, 600, 770))}"/></g>`).join("")}</g>
    <path class="an-fall" data-g="fall" d="${[-400, -300, -200, -100, 0, 100, 200, 300, 400].map((x) => `M${x} -670V0`).join("")}"/>
    <g data-g="dim" class="an-dim"><path data-g="dimp"/><text data-g="dimt" x="-690"></text></g>
    <g class="an-lab"><text x="930" y="-640" data-g="top"></text><text x="930" y="-450">FRAME</text><text x="930" y="-130">FLASK</text><text x="930" y="250">MEJA</text></g></svg>`;
  const sec = $("sec"), G = (n) => sec.querySelector(`[data-g="${n}"]`);
  const g = Object.fromEntries(["press", "sand", "flask", "frame", "cart", "stock", "fall", "dimp", "dimt", "top"].map((n) => [n, G(n)]));
  const bl = [...sec.querySelectorAll("[data-b]")], ft = [...sec.querySelectorAll("[data-f]")];

  const L4 = [["Flask", (s) => s.index > 0 && s.index < 1], ["Pasir", (s) => s.pour || s.refill], ["Kereta", (s) => s.cart > 0 && s.cart < 1], ["Squeeze", (s) => s.press]];
  $("lamps").innerHTML = L4.map(([n]) => `<span><i></i>${n}</span>`).join("");
  const lampEls = [...$("lamps").children];
  $("parts").innerHTML = A.steps.map(([, n, d], i) => `<li><button type="button" data-i="${i}"><b>${String(i + 1).padStart(2, "0")}</b><span><strong>${n}</strong>${d}</span></button></li>`).join("");
  const parts = [...$("parts").querySelectorAll("button")];
  const evt = $("event"), where = $("where"), put = (el, v) => { if (el.textContent !== v) el.textContent = v; };

  return {
    draw(s, t, step, part, half) {
      R.forEach(([, , a, b, dec, f], i) => {
        const c = cells[i], v = f(s, t);
        put(c.v, (Math.abs(v) < 0.5 && !dec ? 0 : v).toFixed(dec).replace(".", ",").replace("-", "−"));
        c.bar.style.width = `${(clamp((v - a) / (b - a), 0, 1) * 100).toFixed(2)}%`;
        c.c.classList.toggle("on", c.last !== null && Math.abs(v - c.last) > 1e-4);
        c.last = v;
      });
      now.setAttribute("transform", `translate(${X(t).toFixed(2)} 0)`);
      segs.forEach((e) => e.classList.toggle("on", +e.dataset.s === step));
      const mm = (v) => (v * 1000).toFixed(1), h = s.sandH * 1000, mould = s.mouldOn || s.index < 1;
      g.press.setAttribute("transform", `translate(0 ${-mm(s.table)})`);
      g.flask.setAttribute("transform", `translate(${-s.index * 1750} ${-mm(s.flaskY)})`); // flask lama dan flask berikutnya
      g.frame.setAttribute("transform", `translate(0 ${-mm(s.frameY)})`);
      g.cart.setAttribute("transform", `translate(${-s.cart * 1750} 0)`);
      // pasir: bawahnya mengikuti profil pola, atasnya rata atau bekas kaki squeeze
      const top = mould ? footRow.flatMap(([x, , d]) => [[x - 75, 300], [x - 75, 300 - d], [x + 75, 300 - d], [x + 75, 300]]) : [];
      const lvl = mould ? 300 : h;
      // selama pola masih di dalam pasir cukup kotak: pola digambar di atasnya. (Profil yang dipotong setinggi pasir
      // membuat sisi-sisi path berimpit dan proses GPU Chrome crash.)
      g.sand.setAttribute("d", lvl <= 0 ? "" : mould ? P([[-498, 300], ...top, [498, 300], ...[...data.profile].reverse().map(([x, z]) => [clamp(x, -498, 498), z])]) : P(rect(-498, 498, 0, lvl)));
      // sesudah pola dicabut, pasir tinggal di flask (bukan ikut meja)
      const inFlask = mould && s.table < s.flaskY;
      g.sand.setAttribute("transform", s.index < 1 ? `translate(${-s.index * 1750} ${mm(s.table)})` : inFlask ? `translate(0 ${mm(s.table - s.flaskY)})` : "");
      g.stock.setAttribute("d", P(rect(-510, 510, 760, 760 + 620 * s.stock)));
      bl.forEach((b) => b.setAttribute("transform", `translate(${b.dataset.b} ${-data.bladeZ}) rotate(${(-s.louvre * 87).toFixed(1)})`));
      ft.forEach((f) => f.setAttribute("transform", `translate(0 ${(f.dataset.f * s.feet).toFixed(1)})`));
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
      lampEls.forEach((e, i) => e.classList.toggle("on", L4[i][1](s)));
      parts.forEach((b, i) => b.toggleAttribute("aria-current", i === part));
      $("parts").classList.toggle("tour", part >= 0);
      put(evt, A.steps[step][3]);
      put(where, `${half} · ${t.toFixed(1).replace(".", ",")} s`);
    },
  };
}
