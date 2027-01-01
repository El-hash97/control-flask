// Gerbang kritik Pabrik 3D (docs/plan-pabrik-3d.md): buka index.html di Chrome, pilih menu Pabrik 3D.
//   node build.mjs && node tools/pabrik.mjs cek/            -> cocokkan 88 nomor dengan peta 2D, lalu gambar tiap sudut dan tahap gerak (cek/p-*.png)
//   node tools/pabrik.mjs fps [skala layar, bawaan 1.5]      -> fps dan beban CPU/GPU, 1440x810
//   node tools/pabrik.mjs nyata [skala]                      -> fps nyata di layar 60 Hz saat line jalan, disentuh dan ditinggal
//   node tools/pabrik.mjs klik                               -> uji klik flask/mesin/label, tur, putar tangan, tukar, buka-tutup menu (gambar cek/k-*.png)
//   node tools/pabrik.mjs menu                               -> uji menu utama setengah lingkaran dan batas zoom (gambar cek/k-menu-*.png, k-zoom-*.png)
//   node tools/pabrik.mjs biru                               -> uji blueprint: tombol, geseran, putar sampai habis, tutup di tengah (gambar cek/k-biru-*.png)
// BAGIAN=1 | 2 membagi uji klik menjadi dua, BAGIAN=390 | 844 | 1600 | zoom membagi uji menu, dan BAGIAN=gambar | jalan membagi pemeriksaan pertama menjadi dua yang bisa dijalankan bersamaan.
// CHROME=... bila Chrome tidak di lokasi standar. ARG="--disable-gpu" untuk meniru laptop tanpa GPU (Chrome di Windows lalu memakai WARP; pakai skala 1 supaya singkat). HALAMAN=../cek/lama.html untuk membandingkan dengan versi lain.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const [out = "cek/", scale = "1.5"] = process.argv.slice(2), fps = out === "fps" || out === "nyata", [W, H] = fps ? [1440, 810] : [1600, 900];
const profile = mkdtempSync(join(tmpdir(), "pabrik-"));
const chrome = spawn(process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless=new", ...(out === "fps" ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : []), ...(process.env.ARG?.split(" ") ?? []), "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
try {
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; !existsSync(portFile); i++) { if (i > 100) throw new Error("Chrome tidak mau jalan"); await wait(100); }
  await wait(200);
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await once(ws, "open");
  let id = 0;
  const pending = new Map(), logs = [];
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data), p = pending.get(m.id);
    if (p) { pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
    else if (m.method === "Runtime.exceptionThrown") logs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === "Runtime.consoleAPICalled" && /error|warning/.test(m.params.type)) logs.push(m.params.args.map((a) => a.value ?? a.description).join(" ")); });
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { pending.set(++id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => { const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const until = async (expr, what) => { for (let i = 0; !(await js(expr)); i++) { if (i > 300) throw new Error(what + ": " + logs.join("\n") + (await js(`document.querySelector("[data-pabrik-msg]")?.textContent`))); await wait(100); } };

  await cdp("Runtime.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: fps ? +scale : 1, mobile: false });
  await cdp("Page.navigate", { url: new URL(process.env.HALAMAN ?? "../index.html", import.meta.url).href });
  await until(`document.readyState === "complete" && !!document.querySelector('[data-view="pabrik"]')`, "halaman tidak selesai dimuat");
  const t0 = Date.now();
  await js(`document.querySelector('button[data-view="pabrik"]').click()`);
  await until(`!!document.querySelector(".pabrik").pabrik && document.querySelector(".pabrik").pabrik.info().calls > 0`, "pabrik tidak dimuat");
  console.log(`dimuat ${Date.now() - t0} ms`);
  await js(`document.querySelector(".pabrik").pabrik.simulate(false)`); // simulasi tanpa Shikake diuji sendiri di bagian jalan; selain itu pabrik harus sama dengan peta 2D
  const P = `document.querySelector(".pabrik").pabrik`, STEP = `state = step(state).state; render();`;

  if (out === "klik" || out === "menu" || out === "biru") {
    const ok = (v, what) => { console.log((v ? "ok    " : "GAGAL ") + what); if (!v) process.exitCode = 1; };
    const shot = async (name) => writeFileSync(join("cek", `k-${name}.png`), Buffer.from((await cdp("Page.captureScreenshot", { format: "png" })).data, "base64"));
    const mouse = (type, [x, y], extra = {}) => cdp("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !extra.buttons ? "none" : "left", clickCount: 1, ...extra });
    const click = async (p) => { await mouse("mouseMoved", p); await mouse("mousePressed", p); await mouse("mouseReleased", p); await wait(150); };
    const key = async (k, code = k) => { await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: { Enter: 13, Escape: 27, Tab: 9 }[k], text: k === "Enter" ? "\r" : undefined }); await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: { Enter: 13, Escape: 27, Tab: 9 }[k] }); await wait(150); };
    const at = (expr) => js(`(() => { const p = ${P}, r = document.querySelector(".pabrik canvas").getBoundingClientRect(), [x, y] = p.toScreen(...(${expr})); return [x + r.left, y + r.top]; })()`);
    const flaskAt = (no) => at(`(() => { const q = p.pos.get(${no}).cope; return [q.x, q.y + 0.3, q.z]; })()`), open = () => js(`document.querySelector("dialog[open]")?.id ?? null`), box = (q) => js(`(() => { const r = document.querySelector(${JSON.stringify(q)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    if (out === "biru") {
      const geser = (t) => js(`(() => { const r = document.querySelector('[data-biru="geser"]'); r.value = ${t}; r.dispatchEvent(new Event("input", { bubbles: true })); })()`), teks = () => js(`["nama", "no", "teks"].map((k) => document.querySelector("[data-biru-" + k + "]").textContent).join(" | ")`);
      const buka = () => js(`!document.querySelector(".pb-biru").hidden`), piksel = () => js(`(() => { const p = ${P}; p.renderer.render(p.scene, p.camera); const g = p.renderer.getContext(), b = new Uint8Array(4 * 400), a = []; g.readPixels(0, g.drawingBufferHeight >> 1, 400, 1, g.RGBA, g.UNSIGNED_BYTE, b); for (let i = 0; i < 1600; i += 80) a.push(b[i], b[i + 1], b[i + 2]); return a.join(); })()`);
      await js(`${P}.cam("all", false); ${P}.hold(0.4)`); await wait(500); await shot("biru-sebelum"); const p0 = await piksel(), t1 = Date.now();
      await click(await box('[data-biru="buka"]')); ok(await buka(), `tombol Blueprint membuka kartu, ${Date.now() - t1} ms`); await wait(500); await shot("biru-awal");
      for (const [t, n] of [[4.4, "Denah"], [8, "Jalur"], [11, "Mesin"], [14.5, "Flask"], [17.4, "Gedung"], [20.8, "Material"], [22, "Material"]]) { await geser(t); await wait(250); await shot("biru-" + t); const s = await teks(); ok(s.startsWith(n), `t ${t}: ${s}`); }
      await geser(4.4); await wait(200); await click([800, 520]); ok((await open()) === null, "klik mesin mati selama blueprint");
      await js(`(() => { const p = ${P}; window.__f = p.info().frame; window.__a = performance.now(); })()`); await click(await box('[data-biru="putar"]')); await wait(3000); console.log("fps " + (await js(`((${P}.info().frame - __f) / (performance.now() - __a) * 1000).toFixed(0)`)));
      await geser(20.5); await click(await box('[data-biru="putar"]')); await wait(4500); await shot("biru-sesudah");
      ok(!(await buka()) && (await piksel()) === p0 && (await js(`document.querySelector('button[data-cam="all"]').getAttribute("aria-pressed")`)) === "true", "habis diputar: kartu tertutup, piksel sama dengan sebelum dibuka");
      await click(await box('[data-biru="buka"]')); await geser(12); await wait(200); await mouse("mousePressed", [800, 500]); for (let i = 1; i <= 5; i++) await mouse("mouseMoved", [800 + i * 20, 480], { buttons: 1 }); await mouse("mouseReleased", [900, 480]); await wait(800); const c1 = await js(`${P}.camera.position.x`); await geser(13); await wait(300); ok(Math.abs((await js(`${P}.camera.position.x`)) - c1) < 0.5, "kamera yang diputar tangan tidak direbut kembali"); await shot("biru-putar");
      await click(await box('[data-tour="play"]')); await wait(900); ok(!(await buka()) && (await js(`!document.querySelector(".pb-stop").hidden`)), "tur menutup blueprint"); await shot("biru-tur"); await js(`document.querySelector('[data-tour="end"]').click()`); await wait(900);
      await click(await box('[data-biru="buka"]')); await geser(10); await js(`setView("top")`); await wait(200); await js(`setView("pabrik")`); await wait(900); ok(!(await buka()) && (await piksel()) === p0, "pindah menu di tengah blueprint: kembali sebagai pabrik biasa");
      for (const [w, h] of [[390, 700], [1280, 640]]) { await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await wait(300); await js(`${P}.blueprint(4.4)`); await wait(400); await shot("biru-layar-" + w); await geser(14.5); await wait(300); await shot("biru-layar-" + w + "b"); ok(await js(`(() => { const p = document.querySelector(".pb-panel"), r = p.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && p.scrollWidth <= p.clientWidth; })()`), `panel muat di ${w}x${h}`); }
      await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await js(`document.querySelector('[data-biru="tutup"]').click()`); await wait(200); await js(`document.querySelector('[data-biru="buka"]').click()`); await wait(200); ok((await teks()).startsWith("Denah") && (await js(`document.querySelector('[data-biru="putar"]').getAttribute("aria-pressed")`)) === "false", "gerak dikurangi: berhenti di denah jadi");
    } else if (out === "menu") {
    // menu utama: klik sungguhan di tiap butir, di tiap ukuran layar
    const menu = () => js(`document.querySelector(".menu").dataset.open + " " + document.body.dataset.view + " " + getComputedStyle(document.querySelector(".menu-ring")).visibility`), pilih = async (q) => { await click(await box(".menu-hub")); await wait(500); await click(await box(q)); await wait(400); return menu(); };
    const sakelar = async () => { await js(`document.querySelector(".iso-seg").scrollIntoView({ inline: "end", block: "nearest" })`); await wait(150); await click(await box(".iso-seg button")); await wait(150); await shot("menu-sakelar-" + await js("innerWidth")); await js(`document.querySelector(".menu").scrollIntoView({ inline: "start", block: "nearest" }); scrollTo(0, 0)`); }; // layar sempit: halaman digeser ke kanan dulu, seperti dengan jari
    const B = process.env.BAGIAN; for (const [w, h] of [[390, 700], [844, 390], [W, H]].filter(([w]) => !B || B === String(w))) { await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await wait(300); const got = []; for (const v of ["top", "iso", "pabrik"]) { if (v === "iso") { await sakelar(); await wait(400); got.push(await menu()); } else got.push(await pilih(`.menu [data-view="${v}"]`)); await shot(`menu-${w}-tutup-${v}`); }
      const iso = [await js(`getComputedStyle(document.querySelector(".iso-seg")).display`)]; await js(`setView("iso")`); iso.push(await js(`document.querySelector('.menu [data-view="top"]').getAttribute("aria-pressed")`)); await sakelar(); await wait(300); iso.push(await js(`document.body.dataset.view`)); ok(iso.join() === "none,true,top" && !(await js(`!!document.querySelector('.menu [data-view="iso"]')`)), `3D isometrik di ${w}x${h}: sakelar di Top view, tidak ada di menu dan Pabrik 3D (${iso.join(", ")})`); await js(`setView("pabrik")`); await wait(300);
      await pilih(".menu [data-settings]"); got.push(await open()); await key("Escape"); got.push(await js(`document.activeElement.className`)); await click(await box(".menu-hub")); await wait(500); for (const v of ["top", "iso", "pabrik"]) { await js(`setView("${v}")`); await wait(v === "pabrik" ? 900 : 300); await shot(`menu-${w}-${v}`); }
      const cincin = await js(`(() => { const c = getComputedStyle(document.querySelector(".menu-ring"), "::before"), m = document.querySelector(".menu").getBoundingClientRect(), r = parseFloat(c.width) / 2, tengah = (c.boxSizing === "border-box" ? r : r + parseFloat(c.borderTopWidth)) - parseFloat(c.borderTopWidth) / 2; return [...document.querySelectorAll(".menu-ring i")].every((e) => { const b = e.getBoundingClientRect(); return Math.abs(Math.hypot(b.left + 20 - m.left, b.top + 20 - m.top) - tengah) < 1 && b.top > 64 && b.bottom < innerHeight; }); })()`);
      ok(cincin, `cincin di ${w}x${h}: ikon di tengah pita dan di dalam layar`); await key("Escape"); await wait(300); got.push(await menu());
      await click(await box(".menu-hub")); await click([w - 30, h - 8]); await wait(300); got.push(await menu()); ok(got.join() === "false top hidden,false iso hidden,false pabrik hidden,dlg-settings,menu-hub,false pabrik hidden,false pabrik hidden", `menu di ${w}x${h}: ${got.join(", ")}`); }
      // zoom out berhenti di sekitar ukuran sudut Semua, di layar lebar dan tegak; zoom in tetap bisa
      for (const [w, h] of B && B !== "zoom" ? [] : [[390, 700], [W, H]]) { await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await wait(300); await js(`document.querySelector('button[data-cam="all"]').click()`); await wait(900);
        const jauh = () => js(`${P}.camera.position.distanceTo(${P}.controls.target)`), roda = async (deltaY) => { for (let i = 0; i < 40; i++) await cdp("Input.dispatchMouseEvent", { type: "mouseWheel", x: w / 2, y: h - 120, deltaX: 0, deltaY }); await wait(900); return jauh(); };
        const semua = await jauh(), luar = await roda(240); await shot("zoom-" + w); const dalam = await roda(-240); ok(luar > semua && luar <= semua * 1.101 && dalam < semua / 3, `zoom di ${w}x${h}: Semua ${semua.toFixed(1)} m, paling jauh ${luar.toFixed(1)} m, paling dekat ${dalam.toFixed(1)} m`); }
    } else {
    const n = await js(`document.querySelectorAll(".pb-tags button").length`);
    if (process.env.BAGIAN !== "2") {
    await js(`${P}.cam("all", false)`); await wait(400); await shot("semua");
    const tutup = await js(`(() => { const p = ${P}, r = document.querySelector(".pabrik canvas").getBoundingClientRect(), T = [...document.querySelectorAll(".pb-tags button")].filter((b) => b.style.visibility !== "hidden").map((b) => [b.textContent, b.getBoundingClientRect()]), out = [];
      for (const [no, q] of p.pos) for (const dx of [-0.4, 0, 0.4]) for (const dz of [-0.28, 0.28]) { const [x, y] = p.toScreen(q.cope.x + dx, q.cope.y + 0.3, q.cope.z + dz); for (const [t, b] of T) if (x + r.left > b.left && x + r.left < b.right && y + r.top > b.top && y + r.top < b.bottom) out.push(t + " x " + no); } return [...new Set(out)].join(", "); })()`);
    ok(!tutup, "label tidak menutupi nomor flask di sudut Semua" + (tutup && ": " + tutup));
    // klik nomor di beberapa tempat denah: popup flask yang sama
    for (const slot of ["C20", "K02", "F01", "A08"]) {
      const no = await js(`state.slots.${slot}`), p = await flaskAt(no);
      await mouse("mouseMoved", p); await wait(250); const tip = await js(`(() => { const t = document.querySelector(".pb-tip"); return t.hidden ? "" : t.textContent; })()`);
      await click(p); const h = await js(`document.querySelector("#dlg-flask h2").textContent`);
      ok((await open()) === "dlg-flask" && h === `Flask ${String(no).padStart(2, "0")}` && tip.startsWith(h), `klik flask ${no} di ${slot}: ${h}; keterangan "${tip}"`); await key("Escape");
    }
    // lid cooling: tombol membuka dan menutup; sudut Cooling membukanya sendiri
    { const lid = () => js(`document.querySelector("[data-lid]").getAttribute("aria-pressed")`), a = [await lid()]; await click(await box("[data-lid]")); a.push(await lid()); await click(await box("[data-lid]")); a.push(await lid()); await js(`document.querySelector('button[data-cam="cool"]').click()`); await wait(900); a.push(await lid()); await shot("lid"); await js(`document.querySelector('button[data-cam="all"]').click()`); await wait(900);
      ok(a.join() === "false,true,false,true", "tombol lid cooling: " + a.join()); }
    { const beda = await js(`(() => { const p = ${P}, out = []; for (const u of [0, 0.4, 0.75, 0.9, 1]) { p.hold(u); p.lidNo().forEach((no, i) => { const s = p.D.slots["C" + String(i + 1).padStart(2, "0")], q = p.pos.get(no).drag; if (Math.hypot(q.x - s.x, q.z - s.z) > 0.01) out.push("u " + u + " C" + (i + 1) + ": " + no); }); } p.hold(null); return out.join(", "); })()`); ok(!beda, "nomor di lid = flask di bawahnya sepanjang takt" + (beda && ": " + beda)); }
    // mesin: tiap label, dan badan mesin (Mould M/C, hood pouring, kolom Barashi)
    const seen = [];
    for (let i = 0; i < n; i++) { const on = await js(`(() => { const b = document.querySelectorAll(".pb-tags button")[${i}]; return b.style.visibility !== "hidden" && (b.focus(), true); })()`); if (!on) continue; await key("Enter"); seen.push(await open()); await key("Escape"); await wait(50); }
    ok(seen.length === 11 && new Set(seen).size === 10 && seen.every((d) => d?.startsWith("dlg-anim-")), `11 label dengan Enter membuka 10 popup: ${[...new Set(seen)].join(" ").replaceAll("dlg-anim-", "")}`);
    for (const [name, dlg, view, pt] of [["badan Mould M/C", "mould", "205, 24, 16, 26, -4", "[p.D.slots.T08.x2, 2.53, p.D.rows.T - 0.95]"], ["kolom Barashi", "barashi", "35, 32, 16, 29, -1", "[p.D.slots.K05.x + 1.25, 2, p.D.slots.K05.z + 0.69]"], ["puller Line B", "tcar", "215, 32, 17, -32, 0.5", "[p.D.cars.left.x - 1.6, 1, p.D.rows.B - 0.09]"]]) {
      await js(`${P}.orbit(${view})`); await wait(200); const q = await at(pt), got = await js(`(() => { const r = document.querySelector(".pabrik canvas").getBoundingClientRect(); return ${P}.pick(${q[0]} - r.left, ${q[1]} - r.top); })()`); await click(q); ok((await open()) === "dlg-anim-" + dlg, `klik ${name}: ${await open()} ${JSON.stringify(got)}`); await wait(200); await key("Escape");
    }
    // putar tangan tidak dianggap klik, dan menghentikan tur
    await js(`${P}.cam("all", false)`); await wait(200); await click(await box('[data-tour="play"]')); await wait(900); await shot("tur1");
    ok(await js(`!document.querySelector(".pb-stop").hidden && document.querySelector("[data-pb-name]").textContent === "Mould M/C"`), "tur mulai di Mould M/C");
    const c0 = await js(`${P}.camera.position.toArray()`), m0 = [800, 520]; await mouse("mousePressed", m0); for (let i = 1; i <= 6; i++) await mouse("mouseMoved", [800 + i * 25, 520], { buttons: 1 }); await mouse("mouseReleased", [950, 520]); await wait(200);
    ok((await open()) === null && (await js(`${P}.camera.position.toArray()`)).some((v, i) => Math.abs(v - c0[i]) > 0.5) && (await js(`document.querySelector('[data-tour="play"]').getAttribute("aria-pressed")`)) === "false", "drag memutar kamera, tidak membuka popup, tur berhenti");
    const names = []; for (let i = 0; i < 10; i++) { await click(await box('[data-tour="next"]')); await wait(750); names.push(await js(`document.querySelector("[data-pb-name]").textContent`)); if ([6, 7, 8].includes(i)) await shot("tur-" + i); }
    ok(new Set(names).size === 10, "tur keliling: " + names.join(" > "));
    await click(await box('[data-tour="detail"]')); ok((await open()) === "dlg-anim-mould", "tombol Buka animasi proses"); await key("Escape");
    await click(await box('[data-tour="end"]')); ok(await js(`document.querySelector(".pb-stop").hidden && document.querySelector('button[data-cam="all"]').getAttribute("aria-pressed") === "true"`), "akhiri tur kembali ke Semua");
    }
    if (process.env.BAGIAN !== "1") {
    // tukar manual: flask NG keluar ke Out line, standby masuk; pabrik mengikuti 2D
    await js(`(() => { const no = state.slots.C20; state = { ...state, cond: { ...state.cond, [no]: "NG", [state.slots.F01]: "OK" } }; render(); ${P}.orbit(190, 40, 34, 12, 2); window.__t = [no, state.slots.F01]; doSwap(no, "F01"); })()`);
    await wait(900); await shot("tukar1"); ok(await js(`${P}.hopping()`), "flask melayang saat ditukar"); await wait(1200); await shot("tukar2"); await wait(1600);
    ok(await js(`(() => { const p = ${P}, [a, b] = window.__t, q = p.pos.get(b).drag, s = p.D.slots.C20; return !p.hopping() && state.slots.C20 === b && Math.hypot(q.x - s.x, q.z - s.z) < 0.01 && p.pos.get(a).drag.y < 0.5; })()`), "sesudah tukar: pengganti di C20, NG di Out line");
    console.log("pick " + (await js(`(() => { const p = ${P}, t = performance.now(); for (let i = 0; i < 40; i++) p.pick(200 + i * 25, 400); return ((performance.now() - t) / 40).toFixed(2); })()`)) + " ms");
    // line jalan: takt menghitung mundur, tur pindah sendiri, dan pabrik berhenti digambar di belakang popup animasi
    await js(`commit(step(state).state, { manual: { running: true, cycle: 48, epoch: now() - 20000 } }); render(); schedule(); document.querySelector('[data-tour="play"]').click()`); await wait(1000); await shot("jalan");
    ok(await js(`/^2\\d dtk lagi$/.test(document.querySelector("[data-pb-left]").textContent)`), "takt: " + (await js(`document.querySelector("[data-pb-line]").textContent + ", " + document.querySelector("[data-pb-left]").textContent`)));
    await wait(8800); ok((await js(`document.querySelector("[data-pb-name]").textContent`)) === "Pouring cup", "tur pindah sendiri ke stasiun berikutnya");
    await js(`document.querySelector('[data-tour="detail"]').click()`); await wait(600); const f0 = await js(`${P}.info().frame`); await wait(700); const f1 = await js(`${P}.info().frame`); await key("Escape"); await wait(800); const f2 = await js(`${P}.info().frame`);
    ok(f1 === f0 && f2 > f1 + 3, `di belakang popup ${f1 - f0} frame, sesudah ditutup ${f2 - f1} frame`); await js(`document.querySelector('[data-tour="end"]').click()`);
    // kosong + buka-tutup menu berulang
    await js(`state = { ...state, kosong: [state.slots.A05, state.slots.A06, state.slots.C05] }; render(); ${P}.orbit(190, 38, 15, -24, -1)`); await wait(300); await shot("kosong"); await js(`document.querySelector(".pb-legend").open = true`); await wait(100); await shot("legenda");
    for (let i = 0; i < 6; i++) { await js(`document.querySelector('[data-view="${i % 2 ? "pabrik" : "top"}"]').click()`); await wait(120); }
    ok(await js(`document.querySelectorAll(".pb-tags button").length === ${n} && !document.querySelector(".pabrik").hidden && ${P}.pos.size === 88`), "buka-tutup menu 3x: label tidak berlipat, 88 flask");
    for (const [w, h] of [[1280, 640], [900, 600]]) { await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await js(`document.querySelector(".pb-legend").open = false; document.querySelector('button[data-cam="all"]').click()`); await wait(900); await click(await box('[data-tour="next"]')); await wait(900); await shot(`layar-${w}`); await click(await box('[data-tour="end"]')); }
    }
    }
  } else if (fps) {
    const gpu = await js(`(() => { const g = ${P}.renderer.getContext(), e = g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; })()`);
    console.log("GPU:", gpu);
    // fps nyata: line jalan, sudut Semua, dihitung dari frame yang benar-benar digambar halaman
    if (out === "nyata") console.log(await js(`(async () => { const p = ${P}, w = (ms) => new Promise((k) => setTimeout(k, ms)), out = []; commit(step(state).state, { manual: { running: true, cycle: 60, epoch: now() - 1000 } }); render(); schedule(); p.cam("all", false);
      const run = async (name, ms, poke) => { const t = poke && setInterval(() => document.querySelector(".pabrik").dispatchEvent(new PointerEvent("pointermove")), 200); await w(poke ? 3500 : 5600); const f = p.info().frame, a = performance.now(); await w(ms); out.push(name + " " + ((p.info().frame - f) / (performance.now() - a) * 1000).toFixed(0) + " fps (skala " + p.info().ratio + ")"); clearInterval(t); };
      await run("disentuh", 4000, true); await run("ditinggal", 4000, false); p.hold(null); return "line jalan: " + out.join(", "); })()`));
    else for (const [name, view] of [["semua", `${P}.cam("all", false)`], ["dekat", `${P}.orbit(210, 22, 14, 10, -4)`]]) for (const px of new Set([1, +scale]))
      console.log(await js(`(async () => { const p = ${P}, r = p.renderer, g = r.getContext(), b = new Uint8Array(4), sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b);
        r.setPixelRatio(${px}); ${view}; p.hold(null); ${STEP}
        let n = 0; const a = performance.now(); await new Promise((ok) => (function f() { p.draw(); n++; performance.now() - a < 2000 ? requestAnimationFrame(f) : ok(); })());
        sync(); const f = n / (performance.now() - a) * 1000;
        const cpu = [], all = [], mid = (a) => a.sort((x, y) => x - y)[a.length >> 1].toFixed(1), c0 = performance.now(); while (all.length < 60 && performance.now() - c0 < 2500) { const c = performance.now(); p.draw(); cpu.push(performance.now() - c); sync(); all.push(performance.now() - c); } const i = p.info();
        return "${name.padEnd(6)} pixelRatio ${px}: fps " + f.toFixed(0).padStart(4) + "  cpu " + mid(cpu) + " ms  total " + mid(all) + " ms  " + i.calls + " draw call  " + (i.tris / 1000).toFixed(0) + " ribu segitiga"; })()`));
  } else {
    mkdirSync(out, { recursive: true });
    const shot = async (name) => { await wait(120); writeFileSync(join(out, `p-${name}.png`), Buffer.from((await cdp("Page.captureScreenshot", { format: "png" })).data, "base64")); };
    // slot tiap flask menurut gambar 3D (posisi drag) dibandingkan dengan gambar 2D (pose elemen SVG): harus sama untuk 88 nomor
    const cocok = () => js(`(() => { const p = ${P}, D = p.D, bad = []; let n = 0;
      for (const [no, g] of flaskEls) { const q = p.pos.get(no); if (!q) { bad.push(no + " tidak ada"); continue; } n++;
        const s2 = SLOT_IDS.find((id) => Math.hypot(G.slots[id].x - g._p.x, G.slots[id].y - g._p.y) < 1) ?? "Out line";
        const s3 = SLOT_IDS.find((id) => Math.hypot((D.slots[id].x2 ?? D.slots[id].x) - q.drag.x, D.slots[id].z - q.drag.z) < 0.01) ?? "Out line";
        if (s2 !== s3) bad.push(no + ": 2D " + s2 + ", 3D " + s3); }
      return n + " flask" + (bad.length ? " BEDA " + bad.join("; ") : ", semua sama dengan peta 2D"); })()`);
    console.log("awal:", await cocok());
    if (process.env.BAGIAN !== "jalan") {
    await js(`state = { ...state, cond: { ...state.cond, [state.slots.A08]: { cope: "NG" }, [state.slots.C20]: "NG", [state.slots.T04]: { drag: "NG" } }, kosong: [state.slots.B05, state.slots.B06] }; render(); ${P}.cam("all", false)`);
    // warna status dari piksel: flens tiap flask Cooling merah bila dan hanya bila cope-nya NG, juga pada geometri jauh (C01 tertutup tunnel). Lid terpasang: lid-nya yang merah
    const warna = (lid) => js(`(() => { const p = ${P}; p.lid(${!lid}); const g = p.renderer.getContext(), b = new Uint8Array(4), k = g.drawingBufferWidth / g.canvas.clientWidth, bad = []; let n = 0, ng = 0; const uap = p.scene.children.filter((o) => o.isPoints); uap.forEach((o) => (o.visible = false)); p.draw(); /* uap flask panas memucatkan piksel */
      for (let i = 2; i <= 31; i++) { const no = state.slots["C" + String(i).padStart(2, "0")], q = p.pos.get(no).cope, [x, y] = p.toScreen(q.x - 0.65, ${lid ? 1.8 : 1.297}, q.z + 0.3); if (x < 0 || y < 0 || x > g.canvas.clientWidth || y > g.canvas.clientHeight) continue;
        g.readPixels(Math.round(x * k), g.drawingBufferHeight - Math.round(y * k), 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); n++; const merah = b[0] > 1.8 * b[1], harus = condOf(state, no).cope === "NG"; ng += harus; if (merah !== harus) bad.push(no + " " + [...b]); }
      uap.forEach((o) => (o.visible = true)); return n + " flask, " + ng + " NG" + (bad.length ? " SALAH WARNA " + bad.join("; ") : ", warna benar"); })()`);
    console.log("warna dari jauh:", await warna()); await shot("semua-lid-buka"); console.log("warna lid dari jauh:", await warna(true)); await shot("semua");
    await js(`${P}.orbit(180, 45, 14, ${P}.D.slots.C20.x, 2)`); console.log("warna lid dari dekat:", await warna(true)); console.log("warna dari dekat:", await warna());
    for (const c of ["pour", "top", "cool", "st70"]) { await js(`${P}.cam("${c}", false)`); await shot(c); }
    await js(`${P}.orbit(205, 28, 13, 8, -4)`); await shot("dekat");
    await js(`${STEP} ${P}.orbit(220, 35, 26, -4, -2)`);
    for (const u of [0.06, 0.2, 0.4, 0.46]) { await js(`${P}.hold(${u})`); await shot("mengalir-" + u); }
    await js(`${P}.orbit(145, 32, 20, 29, -1)`);
    for (const u of [0.2, 0.48, 0.58, 0.83]) { await js(`${P}.hold(${u})`); await shot("barashi-" + u); }
    await js(`${P}.orbit(215, 32, 17, -32, 0.5)`);
    for (const u of [0.05, 0.3, 0.6, 0.82]) { await js(`${P}.hold(${u})`); await shot("kereta-" + u); }
    for (const [n, x, z, us] of [["mould", 21, -4, [0.3, 0.38, 0.75]], ["drill", 10, -4, [0.09, 0.33, 0.7]], ["csjig", 0.5, -4, [0.09, 0.28, 0.58]], ["fclosing", -3.5, -4, [0.05, 0.1, 0.24]], ["ladle", -31, -1.6, [0.3, 0.5, 0.85]]]) {
      await js(`${P}.orbit(${n === "ladle" ? "242, 16, 6.5" : "205, 24, 9.5"}, ${x}, ${z})`);
      for (const u of us) { await js(`${P}.hold(${u})`); await shot(n + "-" + u); }
    }
    }
    if (process.env.BAGIAN !== "gambar") {
    // tanpa Shikake: pabrik berjalan sendiri, satu slot per takt, tanpa mengubah data dashboard; dimatikan lagi = sama dengan 2D
    { const data = () => js(`JSON.stringify(state)`), letak = () => js(`(() => { const p = ${P}; return JSON.stringify([...p.pos].map(([no, q]) => [no, +q.drag.x.toFixed(2), +q.drag.z.toFixed(2)])); })()`), d0 = await data();
      await js(`${P}.hold(null); ${P}.simulate(true)`); await wait(700); const a = await letak(), hud = await js(`document.querySelector("[data-pb-left]").textContent`), hidup = await js(`${P}.flowing()`);
      const cope = () => js(`JSON.stringify([...${P}.pos.values()].map((q) => [q.cope.x, q.cope.y, q.cope.z]))`), g0 = await cope(); await wait(700); const gerak = (await cope()) !== g0;
      await js(`{ const n = performance.now.bind(performance); window.__n = n; performance.now = () => n() + 47000; }`); await wait(3500); const b = await letak(), d1 = await data();
      await js(`performance.now = window.__n; ${P}.simulate(false)`); await wait(300);
      console.log(`simulasi: ${hidup ? "jalan" : "GAGAL diam"}, ${gerak ? "flask bergerak" : "GAGAL flask diam"}, HUD "${hud}"${/^Simulasi, \d+ dtk lagi$/.test(hud) ? "" : " GAGAL"}, sesudah satu takt ${a !== b ? "maju" : "GAGAL tidak maju"}, data dashboard ${d0 === d1 ? "tetap" : "GAGAL berubah"}; dimatikan: ${await cocok()}`); }
    await js(`${STEP} ${P}.hold(1)`); await wait(150); await js(`${P}.hold(null)`);
    console.log("sesudah 1 takt:", await cocok());
    await js(`for (let i = 0; i < 37; i++) state = step(state).state; render();`); await wait(150);
    console.log("sesudah lompat 37 takt:", await cocok());
    // jalan sendiri lewat timer dashboard (mode Disconnect, takt 6 dtk), diam saat jeda, dan tidak menggambar saat menu lain dibuka
    const frames = () => js(`${P}.info().frame`), manual = (o) => js(`commit(state, { manual: ${o} }); render(); schedule();`);
    const a0 = await js("JSON.stringify(state.slots)");
    await manual("{ epoch: now(), cycle: 6, running: true }"); await wait(8000);
    const jalan = await js(`${P}.flowing()`), maju = (await js("JSON.stringify(state.slots)")) !== a0;
    await shot("jalan"); await manual("{ epoch: now(), cycle: 6, running: false }"); await wait(1200);
    const f0 = await frames(); await wait(1500); const f1 = await frames();
    await manual("{ epoch: now(), cycle: 6, running: true }"); await js(`document.querySelector('[data-view="top"]').click()`); await wait(500);
    const f2 = await frames(); await wait(8000); const f3 = await frames(); await shot("kembali-2d");
    await js(`document.querySelector('[data-view="pabrik"]').click(); ${P}.hold(1)`); await wait(300);
    await manual("{ epoch: now(), cycle: 6, running: false }"); await wait(1500); // jeda dulu: di laptop yang sibuk takt baru bisa mulai dan flask 2D sedang bergeser di antara dua slot
    console.log(`jalan sendiri: maju ${maju}, mengalir ${jalan}; saat jeda ${f1 - f0} frame, saat menu lain ${f3 - f2} frame; kembali: ${await cocok()}; skala ${await js(`${P}.info().ratio`)}`);
    }
  }
  if (logs.length) console.log("KONSOL:\n" + [...new Set(logs)].join("\n"));
  ws.close();
} finally {
  chrome.kill();
  if (chrome.exitCode === null && chrome.signalCode === null) await once(chrome, "close");
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Chrome belum melepas profil; aman di temp */ }
}
