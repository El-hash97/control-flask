// Popup animasi 3D proses per line (docs/plan-animasi-line.md). Baru Mould M/C.
// Bagian murni (keyAt, mouldPose, ANIM_MOULD) diuji di test/anim3d.test.mjs; openAnim3d hanya jalan di browser.
// Model: asset/3d/mould-mc.glb (Y-up, origin tiap node = posisi rumah saat squeeze selesai).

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

export const ANIM_MOULD = {
  title: "Mould M/C",
  T: 14.5, // detik per setengah flask (dipercepat; takt aktual 48 s)
  steps: [
    [0, "Flask masuk", "Flask kosong beroda berjalan di rel dari kanan ke tengah mesin."],
    [2, "Frame turun", "Filling frame turun dan duduk di bibir flask."],
    [3, "Semprot pola", "Muka pola di squeeze head disemprot parting agent supaya pasir tidak lengket."],
    [4, "Isi pasir", "Hopper maju dari bunker, shutter dibuka, pasir mengisi flask + frame sampai munjung."],
    [7, "Squeeze", "Squeeze head + pola turun, pin masuk bushing, pasir dipadatkan dari 0.50 ke 0.30 m."],
    [9, "Strip pola", "Pola diangkat pelan; rongga cetakan menghadap ke atas."],
    [11.5, "Frame naik", "Filling frame kembali ke atas."],
    [12.5, "Flask keluar", "Setengah cetakan berjalan ke kiri menuju Pouring cup."],
  ],
};
// keyframe per gerak, sumbu Three.js (tabel di docs/plan-animasi-line.md)
const K = {
  flaskX: [[0, 2], [2, 0], [12.5, 0], [14.5, -2]],
  frameY: [[2, 0.1], [3, 0], [11.5, 0], [12.5, 0.1]],
  headY: [[7, 1.15], [9, 0], [9.3, 0], [11.5, 1.15]],
  hopperZ: [[4, 0], [4.7, 1.54], [6.3, 1.54], [7, 0]],
  shutterZ: [[4.7, 0], [4.9, -0.85], [6.1, -0.85], [6.3, 0]], // relatif hopper
  fill: [[4.9, 0], [6.1, 1]],
  hopperSand: [[4.9, 1], [6.1, 0.4], [7, 0.4], [8, 1]],
  spray: [[3, 0], [3.3, 1], [3.7, 1], [4, 0]],
};
const SAND_H = 0.3, HEAP = 0.5 / SAND_H; // tinggi pasir padat; munjung sampai atas frame (0.50 m)

export function mouldPose(t) {
  const k = (n) => keyAt(K[n], t);
  const headY = k("headY");
  // pasir naik saat diisi, lalu tertekan muka pola (muka pola di y = 0.30 + headY)
  const sandY = t < 7 ? k("fill") * HEAP : Math.max(1, Math.min(HEAP, (SAND_H + headY) / SAND_H));
  return {
    flaskX: k("flaskX"), frameY: k("frameY"), headY, hopperZ: k("hopperZ"), shutterZ: k("shutterZ"), hopperSand: k("hopperSand"),
    sandY, fillOn: t > 4.9 && t < 9, mouldOn: t >= 9, pour: t > 4.9 && t < 6.1, spray: k("spray"),
  };
}
export const stepAt = (steps, t) => steps.findLastIndex(([s]) => t >= s);

// ---------- browser: three.js dan glb di-inline di index.html sebagai <script type="text/plain">, dimuat saat popup pertama dibuka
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

async function buildAnim(dlg, A) {
  const src = document.getElementById("src-three").textContent;
  const T3 = await import(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
  const bin = Uint8Array.from(atob(document.getElementById("glb-mould").textContent.trim()), (c) => c.charCodeAt(0));
  const gltf = await new T3.GLTFLoader().parseAsync(bin.buffer, "");

  const canvas = dlg.querySelector("[data-anim-canvas]");
  const renderer = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T3.ACESFilmicToneMapping;
  const scene = new T3.Scene();
  scene.add(new T3.HemisphereLight(0xfff8ec, 0x7d7360, 2.4));
  const sun = new T3.DirectionalLight(0xffffff, 2.6);
  sun.position.set(3, 6, 4);
  scene.add(sun, gltf.scene);
  const floor = new T3.Mesh(new T3.PlaneGeometry(14, 10), new T3.MeshStandardMaterial({ color: 0xd3c4a8, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.95;
  scene.add(floor);
  const camera = new T3.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(5.6, 3.8, 6.8);
  const controls = new T3.OrbitControls(camera, canvas);
  controls.target.set(0, 1.1, 0);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();

  const N = (n) => { const o = gltf.scene.getObjectByName(n); if (!o) throw new Error(`bagian ${n} tidak ada di glb`); return o; };
  const P = Object.fromEntries(["flask", "sand_fill", "sand_mould", "squeeze_head", "pattern_plate", "filling_frame", "hopper", "hopper_sand", "hopper_shutter"].map((n) => [n, N(n)]));
  P.hopper_sand.geometry.translate(0, -0.66, 0); // skala isi hopper dari dasarnya (y = 0.66)
  P.hopper_sand.position.y = 0.66;

  // partikel: pasir jatuh dari hopper, kabut semprot di bawah pola
  const rnd = Float32Array.from({ length: 360 * 3 }, Math.random);
  const pts = (n, color, size) => {
    const g = new T3.BufferGeometry();
    g.setAttribute("position", new T3.BufferAttribute(new Float32Array(n * 3), 3));
    const p = new T3.Points(g, new T3.PointsMaterial({ color, size, transparent: true }));
    p.frustumCulled = false;
    scene.add(p);
    return p;
  };
  const sandP = pts(360, 0x3f464c, 0.03), mistP = pts(160, 0xf4f7f8, 0.025);

  function apply(t) {
    const s = mouldPose(t);
    for (const n of ["flask", "sand_fill", "sand_mould"]) P[n].position.x = s.flaskX;
    P.squeeze_head.position.y = P.pattern_plate.position.y = s.headY;
    P.filling_frame.position.y = s.frameY;
    P.hopper.position.z = P.hopper_sand.position.z = s.hopperZ;
    P.hopper_shutter.position.z = s.hopperZ + s.shutterZ;
    P.hopper_sand.scale.y = s.hopperSand;
    P.sand_fill.visible = s.fillOn;
    P.sand_fill.scale.y = Math.max(s.sandY, 1e-3);
    P.sand_mould.visible = s.mouldOn;
    sandP.visible = s.pour;
    if (s.pour) {
      const a = sandP.geometry.attributes.position, top = s.sandY * SAND_H;
      for (let i = 0; i < 360; i++) a.setXYZ(i, (rnd[3 * i] - 0.5) * 0.9, 0.6 - ((t * 2.4 + rnd[3 * i + 1]) % 1) * (0.6 - top), (rnd[3 * i + 2] - 0.5) * 0.7);
      a.needsUpdate = true;
    }
    mistP.visible = s.spray > 0.01;
    if (mistP.visible) {
      const a = mistP.geometry.attributes.position, face = 0.2 + s.headY;
      for (let i = 0; i < 160; i++) a.setXYZ(i, (rnd[3 * i] - 0.5) * 0.95, face - 0.02 - ((t * 1.5 + rnd[3 * i + 1]) % 1) * 0.18, (rnd[3 * i + 2] - 0.5) * 0.75);
      a.needsUpdate = true;
      mistP.material.opacity = s.spray;
    }
  }

  // kontrol: daftar langkah (klik = lompat), jeda/jalan, kecepatan, keterangan langkah untuk pembaca layar
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const list = dlg.querySelector("[data-anim-steps]"), cap = dlg.querySelector("[data-anim-cap]");
  const playBtn = dlg.querySelector("[data-anim-play]"), half = dlg.querySelector("[data-anim-half]");
  list.innerHTML = A.steps.map(([s, name], i) => `<li><button type="button" data-t="${s}"><b>${i + 1}</b>${name}</button></li>`).join("");
  let t = 0, speed = 1, playing = !reduce, cycle = 0, step = -1, last = 0, raf = 0;
  const setPlaying = (on) => { playing = on; playBtn.textContent = on ? "Jeda" : "Jalan"; playBtn.setAttribute("aria-pressed", String(!on)); };
  setPlaying(playing);
  playBtn.addEventListener("click", () => setPlaying(!playing));
  dlg.querySelector("[data-anim-speed]").addEventListener("change", (e) => (speed = +e.target.value));
  list.addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) t = +b.dataset.t + 1e-3; });
  dlg.addEventListener("close", () => { cancelAnimationFrame(raf); raf = 0; });

  function showStep(i) {
    step = i;
    list.querySelectorAll("button").forEach((b, j) => b.toggleAttribute("aria-current", j === i));
    cap.textContent = `${i + 1}/${A.steps.length} · ${A.steps[i][2]}`;
    half.textContent = cycle % 2 ? "COPE" : "DRAG"; // cope dan drag dicetak bergantian
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing) { t += dt * speed; if (t >= A.T) { t -= A.T; cycle++; step = -1; } }
    apply(t);
    const i = stepAt(A.steps, t);
    if (i !== step) showStep(i);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    controls.update();
    renderer.render(scene, camera);
  }
  return { start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } } };
}
