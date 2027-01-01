// node test/anim3d.test.mjs — timeline Mould M/C tidak boleh membuat part saling tabrak
// (jarak bebas bentuknya dicek di asset/3d/mould_mc.py sepanjang lintasan yang sama)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keyAt, ganttBars, mouldPose, stepAt, shotAt, builtAt, timeline, cuesMould, MOULD, ANIM_MOULD as A, DIM } from "../src/anim3d.mjs";
import { FCLOSING, fcPose, FC, ANIM_FC } from "../src/anim-fclosing.mjs";
import { POURINGCUP, pcPose, PC, KPC, ANIM_PC } from "../src/anim-pouringcup.mjs";
import { DRILL, drPose, DR, KDR, ANIM_DR } from "../src/anim-drill.mjs";
import { SCUTTER, scPose, SC, KSC, ANIM_SC } from "../src/anim-scutter.mjs";
import { VCHECK, vcPose, VC, VC_GUN, ANIM_VC } from "../src/anim-vcheck.mjs";
import { CSJIG, csPose, CS, KCS, ANIM_CS } from "../src/anim-csjig.mjs";
import { POURING, poPose, PO, ANIM_PO } from "../src/anim-pouring.mjs";
import { TCAR, tcPose, TC, ANIM_TC } from "../src/anim-tcar.mjs";
import { BARASHI, brPose, BR, KBR, ANIM_BR } from "../src/anim-barashi.mjs";
import { AB_Y, TURUN_AB } from "../src/pabrik3d.mjs";

assert.equal(keyAt([[1, 0], [3, 10]], 0), 0);
assert.equal(keyAt([[1, 0], [3, 10]], 2), 5);
assert.equal(keyAt([[1, 0], [3, 10]], 9), 10);
// jadwal: tertahan di atas minimum, naik, turun; diam di minimum tidak digambar
assert.deepEqual(ganttBars([[1, 2], [3, 5], [4, 5], [6, 0]], 0, 8).map((g) => [g.t0, g.t1, g.kind]), [[0, 1, "hold"], [1, 3, "up"], [3, 4, "hold"], [4, 6, "down"]]);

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
  if (s.fillOn && s.cart > 0) assert.ok(s.table + s.sandH <= DIM.footZ + 1e-9 && s.table + s.sandD <= s.face + 1e-9, `kaki/pelat pola drag menembus pasir: ${at}`);
  if (s.feet > 0 && s.feet < 1 && s.press && !s.mouldOn) assert.ok(near((s.table - DIM.rest) / (DIM.high - DIM.rest), s.feet) || s.table >= DIM.high - 1e-9, `pelat pola drag tidak turun bersama meja: ${at}`);
  assert.ok(s.sandH <= DIM.flaskH + DIM.frameH + 1e-9, at);
  assert.ok(!(s.fillOn && s.mouldOn), `dua pasir sekaligus: ${at}`);
}
// F/Closing: cope (sudah terbalik dari C/S Jig) bergerak hanya selama dijepit; drag masuk hanya saat cope di atas; cope turun hanya setelah drag di tempat
for (let t = 0; t < ANIM_FC.T; t += 0.01) {
  const s = fcPose(t), u = fcPose(t + 0.01), at = `F/C t=${t.toFixed(2)}`;
  if (s.jaw < 1) assert.ok([0, FC.close].some((y) => near(s.copeY, y)) && [0, 1].some((r) => near(s.copeRot, r)), `cope lepas tapi bergerak: ${at}`);
  if (s.jaw > 0 && s.jaw < 1) assert.ok(near(s.lift, u.lift), `penjepit bergerak saat lengan bergerak: ${at}`);
  assert.ok(near(s.copeRot, 1), `cope tidak dibalik di F/Closing: ${at}`);
  if (s.index > 1 && s.index < 2) assert.ok(near(s.copeY, FC.liftUp) && near(s.copeRot, 1), `drag masuk, cope belum di atas: ${at}`);
  if (u.copeY < s.copeY - 1e-9) assert.ok(near(s.index, 2) && s.jaw > 0.999, `cope turun tanpa drag/penjepit: ${at}`);
  if (s.index > 0 && s.index < 1) assert.ok(near(s.car, 0) && near(s.lift, 0) && near(s.jaw, 0), `line maju saat car/lengan tidak siap: ${at}`);
  if (s.car > 0 && s.car < 1) assert.ok(near(s.index % 1, 0), `car bergerak saat line maju: ${at}`);
}
{ const a = fcPose(0), b = fcPose(ANIM_FC.T); for (const k of ["car", "jaw", "lift"]) assert.ok(near(a[k], b[k]), `F/C loop ${k}`); }

// pasir padat persis saat meja di puncak
assert.ok(near(mouldPose(10.2).sandH, DIM.flaskH) && near(mouldPose(10.2).table, DIM.high));
// loop mulus: akhir siklus = awal siklus (barisan flask sudah maju satu)
const a = mouldPose(0), b = mouldPose(A.T);
for (const k of ["table", "flaskY", "frameY", "louvre", "cart", "feet", "stock"]) assert.ok(near(a[k], b[k]), `loop ${k}`);
assert.equal(stepAt(A.steps, 0), 0);
assert.equal(stepAt(A.steps, A.T - 0.01), A.steps.length - 1);

for (const A of [MOULD.A, FCLOSING.A, POURINGCUP.A, DRILL.A, SCUTTER.A, VCHECK.A, CSJIG.A, POURING.A, TCAR.A, BARASHI.A]) {
  assert.equal(A.icons.length, A.steps.length, "satu ikon per langkah");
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
}

// ukuran gerak di animasi = parameter di skrip Blender
const py = readFileSync(new URL("../asset/3d/mould_mc.py", import.meta.url), "utf8");
const num = (n) => { const m = py.match(new RegExp(`^([A-Z_, ]*\\b${n}\\b[A-Z_, ]*) = ([-\\d., ]+)`, "m")); return +m[2].split(",")[m[1].split(",").findIndex((k) => k.trim() === n)] / 1000; };
for (const [k, n] of Object.entries({ pitch: "PITCH", low: "TABLE_LOW", high: "TABLE_HIGH", rest: "FRAME_REST", flaskH: "FLASK_H", frameH: "FRAME_H", footZ: "FOOT_Z", plateT: "PLATE_T", dragUp: "DRAG_UP" })) assert.ok(near(DIM[k], num(n)), `${k} ≠ ${n}`);
{ // F/Closing = f_closing.py
  const fy = readFileSync(new URL("../asset/3d/f_closing.py", import.meta.url), "utf8");
  const n = (k) => +fy.match(new RegExp(`^([A-Z_, ]*\\b${k}\\b[A-Z_, ]*) = ([-\\d., ]+)`, "m")).slice(1).reduce((names, vals) => vals.split(",")[names.split(",").findIndex((x) => x.trim() === k)]) / 1000;
  for (const [k, p] of Object.entries({ pitch: "PITCH", flaskH: "FLASK_H", bushZ: "BUSH_Z", jaw: "JAW", liftUp: "LIFT_UP", close: "CLOSE", carAway: "CAR_AWAY" })) assert.ok(near(FC[k], n(p)), `F/C ${k} ≠ ${p}`);
  const tl = timeline(FCLOSING), cues = FCLOSING.cues(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < ANIM_FC.LOOP && (!i || cues[i - 1].t <= c.t)), "F/C cue berurutan");
  const seat = cues.filter((c) => c.k === "squeeze");
  assert.equal(seat.length, 2, "cope duduk sekali per siklus");
  for (const c of seat) assert.ok(near(fcPose((c.t - ANIM_FC.IN) % ANIM_FC.T).copeY, FC.close), `cope duduk di ${c.t}`);
}
{ // Pouring cup = pouring_cup.py + line.py; box cutter hanya turun saat cope di stasiun, blok pasir naik bersamanya lalu dihisap
  const py = ["pouring_cup.py", "line.py"].map((f) => readFileSync(new URL(`../asset/3d/${f}`, import.meta.url), "utf8")).join("\n");
  const n = (k) => +py.match(new RegExp(`^([A-Z0-9_, ]*\\b${k}\\b[A-Z0-9_, ]*) = ([-\\d., ]+)`, "m")).slice(1).reduce((names, vals) => vals.split(",")[names.split(",").findIndex((x) => x.trim() === k)]) / 1000;
  for (const [k, p] of Object.entries({ pitch: "PITCH", flaskH: "FLASK_H", home: "HOME", app: "LIFT_APP", cut: "LIFT_CUT", cupX: "CUP_X", cupY: "CUP_Y", cupD: "CUP_D", binX: "BIN_X" })) assert.ok(near(PC[k], n(p)), `P/C ${k} ≠ ${p}`);
  const cupAB = py.match(/^CUP_A, CUP_B = \((\d+), \d+\), \((\d+), \d+\)/m);
  assert.ok(near(PC.cupA, cupAB[1] / 1000) && near(PC.cupB, cupAB[2] / 1000), "P/C cupA/cupB ≠ CUP_A/CUP_B");
  assert.ok(/^DUCT_X = CUP_X - 210\b/m.test(py) && near(PC.ductX, PC.cupX - 0.21), "P/C ductX ≠ DUCT_X");
  for (let t = 0; t < ANIM_PC.T; t += 0.01) {
    const s = pcPose(t);
    if (s.lift > 1e-6) assert.ok(near(s.index, 1), `pisau turun tanpa cope di stasiun: t=${t.toFixed(2)}`);
    if (s.chips) assert.ok(near(s.index, 1) && !s.plug, `pasir jatuh saat line jalan / blok belum dihisap: t=${t.toFixed(2)}`);
    if (s.carry > 0) assert.ok(s.cup === 1 && near(s.carry, s.tip - (PC.flaskH - PC.cupD)), `blok pasir lepas dari cutter: t=${t.toFixed(2)}`);
    if (s.plug && pcPose(t + 0.01).plug === 0) assert.ok(near(s.lift, 0), `blok dihisap sebelum cutter di atas: t=${t.toFixed(2)}`);
  }
  assert.ok(near(pcPose(KPC.lift[2][0]).cup, 1) && pcPose(KPC.lift[1][0]).cup === 0, "cawan mulai dikeruk sesudah pendekatan, penuh di puncak");
  const a = pcPose(0), b = pcPose(ANIM_PC.T);
  for (const k of ["lift", "suck", "carry"]) assert.ok(near(a[k], b[k]), `P/C loop ${k}`);
  const tl = timeline(POURINGCUP), cues = POURINGCUP.cues(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < ANIM_PC.LOOP && (!i || cues[i - 1].t <= c.t)), "P/C cue berurutan");
  assert.equal(cues.filter((c) => c.k === "sand").length, 2, "mengeruk sekali per siklus");
  assert.equal(tl.camera.length, ANIM_PC.steps.length + 1, "P/C kamera: tiap bagian + awal siklus 2");
  assert.equal(tl.sectionOn.length, ANIM_PC.steps.filter((s) => s[4]).length, "P/C penampang sekali per adegan dalam");
}
{ // Drill = drill.py + line.py; bor hanya turun saat cope di stasiun dan berputar, tembus saluran; cope dibalik sesudah dibor
  const py = ["drill.py", "line.py"].map((f) => readFileSync(new URL(`../asset/3d/${f}`, import.meta.url), "utf8")).join("\n");
  const n = (k) => +py.match(new RegExp(`^([A-Z0-9_, ]*\\b${k}\\b[A-Z0-9_, ]*) = ([-\\d., ]+)`, "m")).slice(1).reduce((names, vals) => vals.split(",")[names.split(",").findIndex((x) => x.trim() === k)]) / 1000;
  for (const [k, p] of Object.entries({ pitch: "PITCH", flaskH: "FLASK_H", home: "HOME", app: "LIFT_APP", cut: "LIFT_CUT", cupX: "CUP_X", cupY: "CUP_Y", cupD: "CUP_D", runnerZ: "RUNNER_Z", sprueR: "SPRUE_R", binX: "BIN_X", piv: "PIV", up: "LIFT", jaw: "JAW" })) assert.ok(near(DR[k], n(p)), `Drill ${k} ≠ ${p}`);
  assert.ok(/^FLIP_X = -PITCH\b/m.test(py) && near(DR.flipX, -DR.pitch), "Drill flipX ≠ FLIP_X");
  assert.ok(/^DUCT_X = CUP_X - 210\b/m.test(py) && near(DR.ductX, DR.cupX - 0.21), "Drill ductX ≠ DUCT_X");
  // cope F/Closing = cope_up line.py (cawan + sprue + bekas kaki sama dengan stasiun sebelumnya; letaknya diuji di f_closing.py)
  const fcSand = readFileSync(new URL("../asset/3d/f_closing.py", import.meta.url), "utf8");
  assert.ok(near(DR.cupX, PC.cupX) && near(DR.cupY, PC.cupY) && /^put\("sand_cope", "sand", line\.cope_up\(\)\)/m.test(fcSand) && /^put\("sand_drag", "sand", line\.drag_up\(\)\)/m.test(fcSand), "sprue di bawah cawan Pouring cup; pasir F/Closing = line.py");
  for (let t = 0; t < ANIM_DR.T; t += 0.01) {
    const s = drPose(t);
    if (s.lift > 1e-6) assert.ok(near(s.index, 1) && s.spin > 0, `bor turun tanpa cope di stasiun/berputar: t=${t.toFixed(2)}`);
    if (s.hole > 0 && s.hole < 1) assert.ok(s.spin > 0.999, `mengebor tanpa putaran penuh: t=${t.toFixed(2)}`);
    if (s.index % 1 > 1e-6) assert.ok(s.jaw === 0 && s.up === 0 && s.ang === 0, `line maju saat pembalik bekerja: t=${t.toFixed(2)}`);
    if (s.jaw > 0 || s.up > 0 || s.ang > 0) assert.ok(near(s.index, 2), `pembalik bekerja tanpa cope bersprue di depannya: t=${t.toFixed(2)}`);
    if (s.up > 1e-6 || (s.ang > 1e-6 && t < 14.5)) assert.ok(s.jaw === 1, `cope diangkat/dibalik tanpa dijepit: t=${t.toFixed(2)}`);
    if (t > 14.5 && s.jaw < 1) assert.ok(s.up === 0 && s.fup === 0 && near(s.fang, Math.PI), `penjepit lepas sebelum cope terbalik di rol: t=${t.toFixed(2)}`);
  }
  assert.ok(drPose(KDR.lift[2][0]).tip < DR.runnerZ && drPose(KDR.lift[1][0]).hole === 0, "bor mulai di dasar cawan dan tembus saluran");
  const a = drPose(0), b = drPose(ANIM_DR.T), tooth = (2 * Math.PI) / 3;
  for (const k of ["spin", "lift", "jaw", "up", "ang"]) assert.ok(near(a[k], b[k]), `Drill loop ${k}`);
  assert.ok(near(b.fang, Math.PI) && b.fup === 0, "cope bersprue sudah terbalik di rol sebelum loop");
  assert.ok(Math.abs(b.turn / tooth - Math.round(b.turn / tooth)) < 1e-6 && b.turn > 0, "bor berhenti di kelipatan 120°");
  const tl = timeline(DRILL), cues = DRILL.cues(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < ANIM_DR.LOOP && (!i || cues[i - 1].t <= c.t)), "Drill cue berurutan");
  assert.equal(cues.filter((c) => c.k === "sand").length, 2, "mengebor sekali per siklus");
  assert.equal(tl.camera.length, ANIM_DR.steps.length + 1, "Drill kamera: tiap bagian + awal siklus 2");
  assert.equal(tl.sectionOn.length, ANIM_DR.steps.filter((s) => s[4]).length, "Drill penampang sekali per adegan dalam");
}
{ // S/Cutter = s_cutter.py + line.py; pisau hanya turun saat flask diam di stasiun, bidang potong ikut pisau, cope dan drag dipotong
  const py = ["s_cutter.py", "line.py"].map((f) => readFileSync(new URL(`../asset/3d/${f}`, import.meta.url), "utf8")).join("\n");
  const n = (k) => +py.match(new RegExp(`^([A-Z0-9_, ]*\\b${k}\\b[A-Z0-9_, ]*) = ([-\\d., ]+)`, "m")).slice(1).reduce((names, vals) => vals.split(",")[names.split(",").findIndex((x) => x.trim() === k)]) / 1000;
  for (const [k, p] of Object.entries({ pitch: "PITCH", flaskH: "FLASK_H", excess: "EXCESS", lift: "LIFT", by0: "BY0", by1: "BY1", binX: "BIN_X" })) assert.ok(near(SC[k], n(p)), `S/Cutter ${k} ≠ ${p}`);
  assert.ok(/^CUT_Z = FLASK_H \+ 1\b/m.test(py) && near(SC.cutZ, SC.flaskH + 0.001) && near(SC.sandY, n("IN_Y") / 2 - n("SAND_TOL")), "S/Cutter cutZ/sandY ≠ model");
  for (let t = 0; t < ANIM_SC.T; t += 0.01) {
    const s = scPose(t), still = Math.abs(s.index - Math.round(s.index)) < 1e-6;
    if (s.lift < SC.lift - 1e-6 || s.chips) assert.ok(still, `pisau turun/pasir jatuh saat flask bergerak: t=${t.toFixed(2)}`);
    if (!still) assert.ok(near(s.by, SC.by0), `flask bergerak saat kereta tidak di belakang: t=${t.toFixed(2)}`);
    for (const c of [s.cutA, s.cutB]) if (c < SC.by0 - 1e-6 && c > SC.by1 + 1e-6) assert.ok(near(c, s.by) && s.lift < 1e-6, `bidang potong lepas dari pisau: t=${t.toFixed(2)}`);
    if (scPose(t + 0.01).cutA > s.cutA + 1e-9 || scPose(t + 0.01).cutB > s.cutB + 1e-9) assert.fail(`pasir lebih tumbuh kembali: t=${t.toFixed(2)}`);
  }
  assert.ok(scPose(KSC.index[2][0]).shaved === 1 && scPose(ANIM_SC.T).cutB === SC.by1, "cope dan drag terpotong habis sebelum keluar");
  const a = scPose(0), b = scPose(ANIM_SC.T);
  for (const k of ["by", "lift"]) assert.ok(near(a[k], b[k]), `S/Cutter loop ${k}`);
  const tl = timeline(SCUTTER), cues = SCUTTER.cues(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < ANIM_SC.LOOP && (!i || cues[i - 1].t <= c.t)), "S/Cutter cue berurutan");
  assert.equal(cues.filter((c) => c.k === "sand").length, 4, "cope dan drag dipotong tiap siklus");
  assert.equal(tl.camera.length, ANIM_SC.steps.length + 1, "S/Cutter kamera: tiap bagian + awal siklus 2");
  assert.equal(tl.sectionOn.length, ANIM_SC.steps.filter((s) => s[4]).length, "S/Cutter penampang sekali per adegan dalam");
}
{ // V/Check = v_check.py + line.py; tanpa pembalik: air gun turun hanya saat line diam dan meniup hanya di atas rongga
  const py = ["v_check.py", "line.py"].map((f) => readFileSync(new URL(`../asset/3d/${f}`, import.meta.url), "utf8")).join("\n");
  const n = (k) => +py.match(new RegExp(`^([A-Z0-9_, ]*\\b${k}\\b[A-Z0-9_, ]*) = ([-\\d., ]+)`, "m")).slice(1).reduce((names, vals) => vals.split(",")[names.split(",").findIndex((x) => x.trim() === k)]) / 1000;
  assert.ok(near(VC.pitch, n("PITCH")) && near(VC.gunTop, n("GUN_TOP")) && near(VC.bal[1], n("BAL_Y")) && near(VC.bal[2], n("BAL_Z")), "V/Check ≠ model");
  assert.ok(!/slide|spin|jaw/.test(py), "V/Check tidak punya pembalik");
  assert.deepEqual(VC_GUN.map((g) => g.slice(1)), JSON.parse(py.match(/^GUN = (\[.*?\])\s*#/m)[1].replace(/\(/g, "[").replace(/\)/g, "]")), "lintasan air gun ≠ model");
  const park = VC_GUN[0][3] / 1000;
  for (let t = 0; t < ANIM_VC.T; t += 0.01) {
    const s = vcPose(t), still = Math.abs(s.index - Math.round(s.index)) < 1e-6;
    if (!still) assert.ok(near(s.gz, park) && !s.air, `line maju saat air gun bekerja: t=${t.toFixed(2)}`);
    if (s.air) assert.ok(still && near(s.gz, 0.24) && Math.abs(s.gx) <= 0.3 + 1e-9 && s.gy >= -0.15 - 1e-9 && s.gy <= 0.08 + 1e-9, `air gun meniup di luar rongga: t=${t.toFixed(2)}`);
  }
  const a = vcPose(0), b = vcPose(ANIM_VC.T);
  for (const k of ["gx", "gy", "gz"]) assert.ok(near(a[k], b[k]), `V/Check loop ${k}`);
  const tl = timeline(VCHECK), cues = VCHECK.cues(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < ANIM_VC.LOOP && (!i || cues[i - 1].t <= c.t)), "V/Check cue berurutan");
  assert.equal(tl.camera.length, ANIM_VC.steps.length + 1, "V/Check kamera: tiap bagian + awal siklus 2");
  assert.equal(tl.sectionOn.length, ANIM_VC.steps.filter((s) => s[4]).length, "V/Check penampang sekali per adegan dalam");
}
{ // C/S Jig = c_s_jig.py + line.py; inti hanya berpindah saat dijepit, turun ke drag hanya saat line diam; cope dibalik seperti Drill
  const py = ["c_s_jig.py", "line.py"].map((f) => readFileSync(new URL(`../asset/3d/${f}`, import.meta.url), "utf8")).join("\n");
  const n = (k) => +py.match(new RegExp(`^([A-Z0-9_, ]*\\b${k}\\b[A-Z0-9_, ]*) = ([-\\d., ]+)`, "m")).slice(1).reduce((names, vals) => vals.split(",")[names.split(",").findIndex((x) => x.trim() === k)]) / 1000;
  for (const [k, p] of Object.entries({ pitch: "PITCH", piv: "PIV", up: "LIFT", jaw: "JAW", jigY: "JIG_Y", hingeZ: "HINGE_Z", ls: "LS", finger: "FINGER" })) assert.ok(near(CS[k], n(p)), `C/S Jig ${k} ≠ ${p}`);
  assert.ok(near(CS.hingeY, -n("HINGE_Y")) && near(CS.tilt, n("TILT") * 1000) && /^FLIP_X = -PITCH\b/m.test(py) && near(CS.flipX, -CS.pitch), "C/S Jig engsel/pembalik ≠ model");
  assert.ok(near(CS.coreZ0, n("FLASK_H") - n("DRAG_D") + 0.005 - 0.048), "C/S Jig dasar inti ≠ model");
  const fcCore = readFileSync(new URL("../asset/3d/f_closing.py", import.meta.url), "utf8").match(/^put\("core".*$/m)[0].replace(/\bbores\b/g, "BORES"); // f_closing.py: bores = BORES
  assert.ok(py.includes(fcCore), "inti C/S Jig = inti F/Closing");
  for (let t = 0; t < ANIM_CS.T; t += 0.01) {
    const s = csPose(t), u = csPose(t + 0.01), still = Math.abs(s.index - Math.round(s.index)) < 1e-6, at = `C/S t=${t.toFixed(2)}`;
    if (s.carry && s.sz > 1e-6) assert.ok(near(s.grip, 1), `inti terangkat tanpa dijepit: ${at}`);
    if (s.grip > 0 && s.grip < 1) assert.ok(near(s.sz, 0) && (near(s.sy, 0) || near(s.sy, -CS.jigY)), `jari bergerak di luar dudukan: ${at}`);
    if (Math.abs(u.sy - s.sy) > 1e-9) assert.ok(near(s.sz, CS.ls), `kereta jalan saat penjepit turun: ${at}`);
    if (s.sz < CS.ls - 1e-6 && near(s.sy, -CS.jigY)) assert.ok(near(s.tilt, 0), `penjepit turun ke jig miring: ${at}`);
    if (s.sz < CS.ls - 1e-6 && near(s.sy, 0)) assert.ok(near(s.index, 2), `penjepit turun tanpa drag di bawahnya: ${at}`);
    if (!still) assert.ok(near(s.sz, CS.ls) && s.jaw === 0 && s.up === 0 && s.ang === 0, `line maju saat setter/pembalik bekerja: ${at}`);
    if (s.jaw > 0 || s.up > 0 || s.ang > 0) assert.ok(near(s.index, 2), `pembalik bekerja tanpa cope di depannya: ${at}`);
    if (s.up > 1e-6 || (s.ang > 1e-6 && t < 15)) assert.ok(s.jaw === 1, `cope diangkat/dibalik tanpa dijepit: ${at}`);
    if (s.grow > 0 && s.grow < 1) assert.ok(near(s.tilt, 1), `inti dirakit di jig datar: ${at}`);
  }
  const a = csPose(0), b = csPose(ANIM_CS.T);
  for (const k of ["tilt", "sy", "sz", "grip", "jaw", "up", "ang", "grow"]) assert.ok(near(a[k], b[k]), `C/S Jig loop ${k}`);
  assert.ok(b.set && near(b.fang, Math.PI) && b.fup === 0, "drag berinti dan cope terbalik sebelum loop");
  const tl = timeline(CSJIG), cues = CSJIG.cues(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < ANIM_CS.LOOP && (!i || cues[i - 1].t <= c.t)), "C/S Jig cue berurutan");
  assert.equal(tl.camera.length, ANIM_CS.steps.length + 1, "C/S Jig kamera: tiap bagian + awal siklus 2");
  assert.equal(tl.sectionOn.length, ANIM_CS.steps.filter((s) => s[4]).length, "C/S Jig penampang sekali per adegan dalam");
  assert.ok(KCS.index.length === 4);
}
{ // Pouring = pouring.py + line.py; ladle hanya bergerak di jalan yang dicek tabrakannya, logam hanya mengalir dari ladle yang turun dan miring penuh
  const py = ["line.py", "pouring.py"].map((f) => readFileSync(new URL(`../asset/3d/${f}`, import.meta.url), "utf8")).join("\n");
  const env = {}; // konstanta Python sederhana (angka dan + - * / dari konstanta sebelumnya), termasuk A, B = 1, 2
  for (const [, names, vals] of py.matchAll(/^([A-Z_][A-Z0-9_, ]*?) = ([-\w.,*+/ ]+?)\s*(?:#|$)/gm)) {
    const ns = names.split(",").map((x) => x.trim()), vs = vals.split(",");
    if (ns.length === vs.length) ns.forEach((k, i) => { try { env[k] = Function(...Object.keys(env), `return ${vs[i]}`)(...Object.values(env)); } catch { /* bukan angka */ } });
  }
  const n = (k) => { assert.equal(typeof env[k], "number", `konstanta ${k} tidak ada`); return env[k] / 1000; };
  const tup = (k) => py.match(new RegExp(`^${k} = \\(([-\\d, ]+)\\)`, "m"))[1].split(",").map((v) => +v);
  for (const [v, k] of [[PO.pitch, "PITCH"], [PO.xl, "CUP_X"], [PO.cupY, "CUP_Y"], [PO.yt, "Y_T"], [PO.zt, "Z_T"], [PO.drop, "DROP"], [PO.hoistZ, "HOIST_Z"], [PO.hookTop, "HOOK_TOP"],
    [PO.cableZ, "CABLE_Z"], [-AB_Y, "FLOOR"], [PO.tilt / 1000, "TILT"], [PO.pre * PO.tilt / 1000, "TILT_PRE"], [PO.ratio / 1000, "RATIO"], [PO.flaskH, "FLASK_H"], [PO.melt[0], "MELT_BOT"], [PO.melt[1], "MELT_TOP"], [PO.runner, "RUNNER_TOP"]])
    assert.ok(near(v, n(k)), `Pouring ${k} ≠ model`);
  assert.deepEqual([PO.lip, PO.hw].map((a) => a.map((v) => Math.round(v * 1000))), [tup("LIP"), tup("HW")], "bibir spout / handwheel ≠ model");
  { const [a, b, z0, z1, z2] = tup("SLIT"); assert.ok(a <= -240 && b >= 240 && z0 < 80 && z1 > 210 && z2 < 380, "celah penutup samping menutupi nomor drag/cope (label() di anim3d.mjs)"); }
  for (let t = 0; t < ANIM_PO.T; t += 0.01) {
    const s = poPose(t), u = poPose(t + 0.01), at = `Pouring t=${t.toFixed(2)}`;
    if (s.index > 1e-9 && s.index < 1 - 1e-9) assert.ok(s.hoist === 0 && s.tilt === 0, `line maju di bawah ladle yang turun/miring: ${at}`);
    if (s.hoist > 1e-9 && s.hoist < 1 - 1e-9) assert.ok(near(s.tilt, PO.pre), `hoist bergerak di luar sudut ${PO.pre * PO.tilt}°: ${at}`);
    if (s.tilt > 1e-9 && s.tilt < PO.pre - 1e-9) assert.ok(s.hoist === 0, `ladle miring sebagian di bawah: ${at}`);
    if (s.tilt > PO.pre + 1e-9) assert.ok(s.hoist === 1, `ladle miring penuh di atas: ${at}`);
    if (s.pour) assert.ok(s.hoist === 1 && s.tilt > 0.95, `logam mengalir dari ladle yang belum siap: ${at}`);
    if (Math.abs(u.level - s.level) > 1e-9) assert.ok(s.pour && u.pour, `cavity terisi tanpa aliran: ${at}`);
  }
  const a = poPose(0), b = poPose(ANIM_PO.T);
  assert.ok(a.tilt === b.tilt && a.hoist === b.hoist && a.level === 0 && b.level === 1 && a.index === 0 && b.index === 1 && b.sB === 1, "Pouring loop: mould dituang penuh lalu line maju");
  const tl = timeline(POURING), cues = POURING.cues(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < ANIM_PO.LOOP && (!i || cues[i - 1].t <= c.t)), "Pouring cue berurutan");
  assert.equal(cues.filter((c) => c.k === "pour").length, 2, "satu tuang per siklus");
}
{ // Transfer car = transfer_car.py + line.py; kereta hanya berjalan dengan deck di kolong, deck hanya naik-turun di ujung rel, flask hanya digeser saat deck di atas
  const py = ["line.py", "transfer_car.py"].map((f) => readFileSync(new URL(`../asset/3d/${f}`, import.meta.url), "utf8")).join("\n");
  const env = {};
  for (const [, names, vals] of py.matchAll(/^([A-Z_][A-Z0-9_, ]*?) = ([-\w.,*+/ ]+?)\s*(?:#|$)/gm)) {
    const ns = names.split(",").map((x) => x.trim()), vs = vals.split(",");
    if (ns.length === vs.length) ns.forEach((k, i) => { try { env[k] = Function(...Object.keys(env), `return ${vs[i]}`)(...Object.values(env)); } catch { /* bukan angka */ } });
  }
  const n = (k) => { assert.equal(typeof env[k], "number", `konstanta ${k} tidak ada`); return env[k] / 1000; };
  for (const [v, k] of [[TC.pitch, "PITCH"], [TC.yp, "YP"], [TC.drop, "DROP"], [TC.turun, "TURUN"], [TURUN_AB, "TURUN"], [TC.deckB, "DECK_B"], [TC.hMin, "H_MIN"], [TC.ct, "CT"], [TC.arm, "ARM"], [TC.armX, "ARM_X"],
    [TC.pinD, "PIN_D"], [TC.pushZ, "PUSH_Z"], [TC.plateX, "PLATE_X"], [TC.pitZ, "PIT_Z"]])
    assert.ok(near(v, n(k)), `Transfer car ${k} ≠ model`);
  const mid = (v) => v > 1e-9 && v < 1 - 1e-9, LA = TC.turun / TC.drop; // LA = deck setinggi pouring line
  for (let t = 0; t < ANIM_TC.T; t += 0.01) {
    const s = tcPose(t), at = `Transfer car t=${t.toFixed(2)}`;
    if (mid(s.car)) assert.ok(s.lift === 1, `kereta berjalan dengan deck di atas lantai: ${at}`);
    if (mid(s.lift)) assert.ok(s.car === 0 || s.car === 1, `deck naik-turun di tengah kolong: ${at}`);
    if (mid(s.inP)) assert.ok(s.car === 0 && near(s.lift, LA) && near(s.pull, 1 - s.inP), `mould masuk deck yang tidak siap atau tidak ditarik puller: ${at}`);
    if (s.pull > 1e-9) assert.ok(s.car === 0 && near(s.lift, LA), `puller menjulur tanpa deck di depannya: ${at}`);
    if (mid(s.inC) || (mid(s.push) && tcPose(t + 0.01).push > s.push)) assert.ok(s.car === 1 && s.lift === 0, `pusher mendorong tanpa deck di sisi cooling: ${at}`);
    if (mid(s.push)) assert.ok(s.car === 1, `pusher bergerak saat kereta pergi: ${at}`); // mundur boleh sambil deck turun: pelat di atas deck kosong
    if (mid(s.lift) && !near(s.lift, LA) && s.inC === 0) assert.ok(s.inP === 1, `deck turun sebelum mould naik penuh: ${at}`);
  }
  const a = tcPose(0), b = tcPose(ANIM_TC.T);
  assert.ok(a.lift === b.lift && a.car === b.car && a.push === b.push && a.pull === b.pull && a.inP === 0 && b.inP === 1 && b.inC === 1, "Transfer car loop: satu mould pindah per siklus");
  const tl = timeline(TCAR), cues = TCAR.cues(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < ANIM_TC.LOOP && (!i || cues[i - 1].t <= c.t)), "Transfer car cue berurutan");
}
{ // Barashi = barashi.py + line.py; punch hanya bergerak saat flask diam di bawahnya dan lifter pergi, bridge/hoist hanya bergeser saat lifter di atas
  const py = ["line.py", "barashi.py"].map((f) => readFileSync(new URL(`../asset/3d/${f}`, import.meta.url), "utf8")).join("\n");
  const env = {};
  for (const [, names, vals] of py.matchAll(/^([A-Z_][A-Z0-9_, ]*?) = ([-\w.,*+/ ]+?)\s*(?:#|$)/gm)) {
    const ns = names.split(",").map((x) => x.trim()), vs = vals.split(",");
    if (ns.length === vs.length) ns.forEach((k, i) => { try { env[k] = Function(...Object.keys(env), `return ${vs[i]}`)(...Object.values(env)); } catch { /* bukan angka */ } });
  }
  const n = (k) => { assert.equal(typeof env[k], "number", `konstanta ${k} tidak ada`); return env[k] / 1000; };
  for (const [v, k] of [["px", "PX"], ["py", "PY"], ["kx", "KX"], ["ky", "KY"], ["kPitch", "K_PITCH"], ["tx", "TX"], ["ty", "TY"], ["pitch", "PITCH"], ["plate0", "PLATE0"], ["stroke", "STROKE"],
    ["flaskH", "FLASK_H"], ["gTop", "G_TOP"], ["castDrop", "CAST_DROP"], ["castOut", "CAST_OUT"], ["liftFlask", "LIFT_FLASK"], ["liftCope", "LIFT_COPE"], ["liftPark", "LIFT_PARK"], ["padOpen", "PAD_OPEN"],
    ["chainDn", "CHAIN_DN"], ["chainUp", "CHAIN_UP"]]) assert.ok(near(BR[v], n(k)), `Barashi ${k} ≠ model`);
  const mid = (v) => v % 1 > 1e-9 && v % 1 < 1 - 1e-9, same = (a, b) => a.every((v, i) => near(v, b[i])), jump = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  let q = brPose(0);
  for (let t = 0; t < ANIM_BR.T; t += 0.01) {
    const s = brPose(t), at = `Barashi t=${t.toFixed(2)}`, moved = Math.abs(s.gx - q.gx) + Math.abs(s.gy - q.gy) > 1e-9, rest = t > KBR.grip[2][0] && t < KBR.grip[5][0];
    if (s.ram > 0) assert.ok(same(s.drag, [BR.px, BR.py, 0]) && s.chain === 0 && s.gy === 0, `punch turun saat flask bergerak atau lifter di punch: ${at}`);
    if (mid(s.kz)) assert.ok(s.chain === 1 && s.kx === 1, `flask ke bawah punch tanpa cross chain: ${at}`);
    if (mid(s.kx)) assert.ok(s.chain === 0, `cross chain naik saat flask di roller: ${at}`);
    if (s.block < 0 && t <= KBR.ram[1][0]) assert.ok(near(s.plate, 2 * BR.flaskH + s.block), `blok pasir lepas dari pelat punch: ${at}`);
    assert.ok(s.block >= BR.gTop, `blok menembus grid: ${at}`);
    if (moved) assert.ok(s.gz >= (s.held === 2 ? BR.liftFlask : s.held ? BR.liftCope : BR.liftPark) - 1e-9, `lifter bergeser tidak di atas: ${at}`);
    if (mid(s.grip)) assert.ok(s.gz === 0 || near(s.gz, BR.flaskH), `kait bergerak saat lifter jalan: ${at}`);
    if (rest) assert.ok(same(s.drag, [BR.tx, BR.ty, 0]), `flask belum duduk di line atas: ${at}`);
    if (mid(s.up) && s.up < 1) assert.ok(near(s.cope[0], BR.tx + BR.pitch * s.up), `cope tidak maju bersama line atas: ${at}`);
    if (s.out > 0) assert.ok(s.sink === 1 && s.settle === 1, `casting keluar sebelum pasir rontok: ${at}`);
    assert.ok(jump(s.drag, q.drag) < 0.05 && jump(s.cope, q.cope) < 0.05, `flask melompat: ${at}`);
    q = s;
  }
  const a = brPose(0), b = brPose(ANIM_BR.T);
  for (const k of ["ram", "gx", "gy", "gz", "grip", "chain"]) assert.equal(a[k], b[k], `Barashi loop: ${k}`);
  assert.ok(near(b.drag[0], BR.tx + BR.pitch) && b.cope[0] > 3.4 && b.kx === 1 && b.kz === 1 && b.up === 2, "Barashi loop: satu flask per siklus"); // = unit 0 di awal siklus
  const tl = timeline(BARASHI), cues = BARASHI.cues(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < ANIM_BR.LOOP && (!i || cues[i - 1].t <= c.t)), "Barashi cue berurutan");
}
// suara: kejadian dari pose yang sama; hantaman kaki tepat saat meja di puncak, bunyi berurutan dan di dalam loop
{
  const tl = timeline(MOULD), cues = cuesMould(tl);
  assert.ok(cues.every((c, i) => c.t >= 0 && c.t < A.LOOP && (!i || cues[i - 1].t <= c.t)), "cue berurutan di dalam loop");
  for (const c of cues.filter((c) => c.k === "squeeze")) {
    const L = c.t - A.IN, s = mouldPose(L % A.T);
    assert.ok(Math.abs(s.table - DIM.high) < 0.005, `squeeze di ${c.t}: meja ${s.table}`);
  }
  assert.equal(tl.camera.length, A.steps.length + 1, "kamera: tiap bagian + awal siklus 2");
  assert.equal(A.icons.length, A.steps.length, "satu ikon per langkah");
  assert.equal(tl.sectionOn.length, A.steps.filter((s) => s[4]).length, "penampang sekali per adegan dalam");
}

{ // build.mjs menggabung modul mesin dalam satu scope: nama tingkat atas tidak boleh ganda
  const names = ["anim3d", "anim-fclosing", "anim-pouringcup", "anim-drill", "anim-scutter", "anim-vcheck", "anim-csjig", "anim-pouring", "anim-tcar", "anim-barashi"].flatMap((f) => [...readFileSync(new URL(`../src/${f}.mjs`, import.meta.url), "utf8").matchAll(/^(?:export )?(?:const|let|function) ([\w$]+)/gm)].map((m) => m[1]));
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], "nama ganda antar modul mesin");
}
console.log("anim3d ok");
