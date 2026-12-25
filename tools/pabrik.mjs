// Gerbang kritik Pabrik 3D (docs/plan-pabrik-3d.md): buka index.html di Chrome, pilih menu Pabrik 3D.
//   node build.mjs && node tools/pabrik.mjs cek/            -> cocokkan 88 nomor dengan peta 2D, lalu gambar tiap sudut dan tahap gerak (cek/p-*.png)
//   node tools/pabrik.mjs fps [skala layar, bawaan 1.5]      -> fps dan beban CPU/GPU, 1440x810
// CHROME=... bila Chrome tidak di lokasi standar. ARG="--use-angle=swiftshader" untuk meniru laptop tanpa GPU sama sekali (pakai skala 1 supaya singkat). HALAMAN=../cek/lama.html untuk membandingkan dengan versi lain.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const [out = "cek/", scale = "1.5"] = process.argv.slice(2), fps = out === "fps", [W, H] = fps ? [1440, 810] : [1600, 900];
const profile = mkdtempSync(join(tmpdir(), "pabrik-"));
const chrome = spawn(process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless=new", ...(fps ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : []), ...(process.env.ARG?.split(" ") ?? []), "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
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
  const P = `document.querySelector(".pabrik").pabrik`, STEP = `state = step(state).state; render();`;

  if (fps) {
    const gpu = await js(`(() => { const g = ${P}.renderer.getContext(), e = g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; })()`);
    console.log("GPU:", gpu);
    for (const [name, view] of [["semua", `${P}.cam("all", false)`], ["dekat", `${P}.orbit(-30, 22, 14, 10, -4)`]]) for (const px of new Set([1, +scale]))
      console.log(await js(`(async () => { const p = ${P}, r = p.renderer, g = r.getContext(), b = new Uint8Array(4), sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b);
        r.setPixelRatio(${px}); ${view}; p.hold(null); ${STEP}
        let n = 0; const a = performance.now(); await new Promise((ok) => (function f() { p.draw(); n++; performance.now() - a < 2000 ? requestAnimationFrame(f) : ok(); })());
        sync(); const f = n / (performance.now() - a) * 1000;
        let k = 0, cpu = 0; const c0 = performance.now(); while (k < 40 && performance.now() - c0 < 2500) { const c = performance.now(); p.draw(); cpu += performance.now() - c; sync(); k++; } const c2 = performance.now(), i = p.info();
        return "${name.padEnd(6)} pixelRatio ${px}: fps " + f.toFixed(0).padStart(4) + "  cpu " + (cpu / k).toFixed(1) + " ms  total " + ((c2 - c0) / k).toFixed(1) + " ms  " + i.calls + " draw call  " + (i.tris / 1000).toFixed(0) + " ribu segitiga"; })()`));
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
    await js(`state = { ...state, cond: { ...state.cond, [state.slots.A08]: { cope: "NG" }, [state.slots.C12]: "NG", [state.slots.T04]: { drag: "NG" } }, kosong: [state.slots.B05, state.slots.B06] }; render(); ${P}.cam("all", false)`);
    await shot("semua");
    for (const c of ["pour", "top", "cool", "st70"]) { await js(`${P}.cam("${c}", false)`); await shot(c); }
    await js(`${P}.orbit(-25, 28, 13, 8, -4)`); await shot("dekat");
    await js(`${STEP} ${P}.orbit(-40, 35, 26, -4, -2)`);
    for (const u of [0.06, 0.2, 0.4, 0.46]) { await js(`${P}.hold(${u})`); await shot("mengalir-" + u); }
    await js(`${P}.orbit(35, 32, 20, 29, -1)`);
    for (const u of [0.2, 0.48, 0.58, 0.83]) { await js(`${P}.hold(${u})`); await shot("barashi-" + u); }
    await js(`${P}.orbit(-35, 32, 17, -32, 0.5)`);
    for (const u of [0.05, 0.3, 0.6, 0.82]) { await js(`${P}.hold(${u})`); await shot("kereta-" + u); }
    for (const [n, x, z, us] of [["mould", 21, -4, [0.3, 0.38, 0.75]], ["drill", 10, -4, [0.09, 0.33, 0.7]], ["csjig", 0.5, -4, [0.09, 0.28, 0.58]], ["fclosing", -3.5, -4, [0.05, 0.1, 0.24]], ["ladle", -31, -1.6, [0.3, 0.5, 0.85]]]) {
      await js(`${P}.orbit(${n === "ladle" ? "-62, 16, 6.5" : "-25, 24, 9.5"}, ${x}, ${z})`);
      for (const u of us) { await js(`${P}.hold(${u})`); await shot(n + "-" + u); }
    }
    await js(`${P}.hold(1)`); await wait(150); await js(`${P}.hold(null)`);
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
    console.log(`jalan sendiri: maju ${maju}, mengalir ${jalan}; saat jeda ${f1 - f0} frame, saat menu lain ${f3 - f2} frame; kembali: ${await cocok()}; skala ${await js(`${P}.info().ratio`)}`);
  }
  if (logs.length) console.log("KONSOL:\n" + [...new Set(logs)].join("\n"));
  ws.close();
} finally {
  chrome.kill();
  if (chrome.exitCode === null && chrome.signalCode === null) await once(chrome, "close");
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Chrome belum melepas profil; aman di temp */ }
}
