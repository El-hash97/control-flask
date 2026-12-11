// node test/anim3d.test.mjs — timeline Mould M/C tidak boleh membuat part saling tabrak
// (jarak bebas bentuknya dicek di asset/3d/mould_mc.py sepanjang lintasan yang sama)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keyAt, mouldPose, stepAt, shotAt, builtAt, timelineMould, cuesMould, ANIM_MOULD as A, DIM } from "../src/anim3d.mjs";

assert.equal(keyAt([[1, 0], [3, 10]], 0), 0);
assert.equal(keyAt([[1, 0], [3, 10]], 2), 5);
assert.equal(keyAt([[1, 0], [3, 10]], 9), 10);

const near = (a, b) => Math.abs(a - b) < 1e-6;
for (let t = 0; t < A.T; t += 0.01) {
  const s = mouldPose(t), at = `t=${t.toFixed(2)}`;
  // barisan flask hanya maju saat meja (dan pola di atasnya) di posisi rendah
  if (s.index < 1) assert.ok(near(s.table, DIM.low) && near(s.cart, 0), `flask jalan: ${at}`);
  // kereta hanya bergeser saat filling frame di bawah dan louvre tertutup
  if (s.cart > 0 && s.cart < 1) assert.ok(near(s.frameY, 0) && near(s.louvre, 0), `kereta geser: ${at}`);
  // frame terangkat hanya di bawah squeeze head
  if (s.frameY > 1e-6) assert.ok(near(s.cart, 1), `frame naik: ${at}`);
  // pasir jatuh hanya bila flask terjepit ke frame dan hopper di atasnya
  if (s.pour) assert.ok(near(s.table, DIM.rest) && near(s.cart, 0), `tuang: ${at}`);
  // permukaan pasir tidak menembus kaki squeeze, dan tidak lewat bibir frame
  if (s.fillOn && s.cart > 0) assert.ok(s.table + s.sandH <= DIM.footZ + 1e-9, `kaki menembus pasir: ${at}`);
  assert.ok(s.sandH <= DIM.flaskH + DIM.frameH + 1e-9, at);
  assert.ok(!(s.fillOn && s.mouldOn), `dua pasir sekaligus: ${at}`);
}
// pasir padat persis saat meja di puncak
assert.ok(near(mouldPose(10.2).sandH, DIM.flaskH) && near(mouldPose(10.2).table, DIM.high));
// loop mulus: akhir siklus = awal siklus (barisan flask sudah maju satu)
const a = mouldPose(0), b = mouldPose(A.T);
for (const k of ["table", "flaskY", "frameY", "louvre", "cart", "feet", "stock"]) assert.ok(near(a[k], b[k]), `loop ${k}`);
assert.equal(stepAt(A.steps, 0), 0);
assert.equal(stepAt(A.steps, A.T - 0.01), A.steps.length - 1);

// kamera tidak boleh melompat, juga di sambungan loop
let prev = shotAt(A, A.LOOP - 0.01).cam;
for (let L = 0; L < A.LOOP; L += 0.01) {
  const c = shotAt(A, L).cam;
  assert.ok(Math.hypot(...c.pos.map((v, i) => v - prev.pos[i])) < 0.2, `kamera lompat: L=${L.toFixed(2)}`);
  prev = c;
}

// pembuka: kosong -> dirakit putih -> lengkap sebelum warna masuk -> berwarna sebelum mesin jalan; penutup berakhir kosong
assert.equal(A.LOOP, A.IN + 2 * A.T + A.OUT);
for (const k of [0, 0.5, 1]) {
  assert.equal(builtAt(A, 0, k), 0);
  assert.equal(builtAt(A, A.PAINT[0], k), 1, `bagian ${k} belum terpasang saat diwarnai`);
  assert.ok(near(builtAt(A, A.LOOP - 1e-9, k), 0), `bagian ${k} masih ada di akhir loop`);
  for (let L = A.IN; L <= A.IN + 2 * A.T; L += 0.5) assert.equal(builtAt(A, L, k), 1);
}
assert.ok(builtAt(A, 1, 0) === 1 && builtAt(A, 1, 1) === 0); // lantai duluan
assert.equal(shotAt(A, A.PAINT[0]).paint, 0);
assert.equal(shotAt(A, A.IN).paint, 1);
assert.equal(shotAt(A, A.IN).t, 0);

// ukuran gerak di animasi = parameter di skrip Blender
const py = readFileSync(new URL("../asset/3d/mould_mc.py", import.meta.url), "utf8");
const num = (n) => { const m = py.match(new RegExp(`^([A-Z_, ]*\\b${n}\\b[A-Z_, ]*) = ([-\\d., ]+)`, "m")); return +m[2].split(",")[m[1].split(",").findIndex((k) => k.trim() === n)] / 1000; };
for (const [k, n] of Object.entries({ pitch: "PITCH", low: "TABLE_LOW", high: "TABLE_HIGH", rest: "FRAME_REST", flaskH: "FLASK_H", frameH: "FRAME_H", footZ: "FOOT_Z" })) assert.ok(near(DIM[k], num(n)), `${k} ≠ ${n}`);
// suara: kejadian dari pose yang sama; hantaman kaki tepat saat meja di puncak, bunyi berurutan dan di dalam loop
{
  const tl = timelineMould(A), cues = cuesMould(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < A.LOOP && (!i || cues[i - 1].t <= c.t)), "cue berurutan di dalam loop");
  for (const c of cues.filter((c) => c.k === "squeeze")) {
    const L = c.t - A.IN, s = mouldPose(L % A.T);
    assert.ok(Math.abs(s.table - DIM.high) < 0.005, `squeeze di ${c.t}: meja ${s.table}`);
  }
  assert.equal(tl.camera.length, A.steps.length + 1, "kamera: tiap bagian + awal siklus 2");
  assert.equal(tl.sectionOn.length, A.steps.filter((s) => s[4]).length, "penampang sekali per adegan dalam");
}

console.log("anim3d ok");
