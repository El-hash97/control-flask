// node test/anim3d.test.mjs — timeline Mould M/C tidak boleh membuat part saling tabrak
// (jarak bebasnya dicek di asset/3d/mould-mc.sculta untuk posisi ekstrem yang sama)
import assert from "node:assert/strict";
import { keyAt, mouldPose, stepAt, ANIM_MOULD } from "../src/anim3d.mjs";

assert.equal(keyAt([[1, 0], [3, 10]], 0), 0);
assert.equal(keyAt([[1, 0], [3, 10]], 2), 5);
assert.equal(keyAt([[1, 0], [3, 10]], 9), 10);

const { T, steps } = ANIM_MOULD;
const near = (a, b) => Math.abs(a - b) < 1e-6;
for (let t = 0; t < T; t += 0.01) {
  const s = mouldPose(t), at = `t=${t.toFixed(2)}`;
  // hopper hanya boleh maju saat squeeze head di atas dan flask diam di tengah dengan frame turun
  if (s.hopperZ > 0) assert.ok(near(s.headY, 1.15) && near(s.flaskX, 0) && near(s.frameY, 0), `hopper maju: ${at}`);
  // flask hanya bergerak saat head di atas dan frame naik
  if (!near(s.flaskX, 0)) assert.ok(near(s.headY, 1.15) && near(s.frameY, 0.1), `flask jalan: ${at}`);
  // head hanya turun saat hopper sudah kembali ke bunker
  if (s.headY < 1.15) assert.ok(near(s.hopperZ, 0), `head turun: ${at}`);
  // muka pola (y = 0.30 + headY) tidak pernah di bawah permukaan pasir penuh
  if (s.fillOn) assert.ok(s.sandY * 0.3 <= 0.3 + s.headY + 1e-9, `pola menembus pasir: ${at}`);
  // pasir padat persis saat pola di bawah
  if (near(s.headY, 0) && s.fillOn) assert.ok(near(s.sandY, 1), at);
}
// loop mulus: keadaan akhir siklus = keadaan awal (kecuali flask, yang diganti flask berikutnya)
const a = mouldPose(0), b = mouldPose(T);
for (const k of ["frameY", "headY", "hopperZ", "shutterZ", "hopperSand"]) assert.ok(near(a[k], b[k]), `loop ${k}`);
assert.equal(stepAt(steps, 0), 0);
assert.equal(stepAt(steps, 9.5), 5);
assert.equal(stepAt(steps, T - 0.01), steps.length - 1);
console.log("anim3d ok");
