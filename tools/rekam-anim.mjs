// Rekam popup animasi mesin jadi video, frame demi frame (hasil sama di komputer lambat sekalipun).
//   node build.mjs && node tools/rekam-anim.mjs asset/3d/mould-mc.mp4      (MESIN=fclosing / pouringcup / drill / scutter / vcheck / csjig / pouring / tcar / barashi)
//   BAGIAN=2/3 merekam sepertiga kedua saja: rekam bagian-bagiannya bersamaan, lalu sambung dengan ffmpeg -f concat -c copy
//   node tools/rekam-anim.mjs folder/ 1.5 5 9        -> PNG pada detik itu saja, untuk cek cepat (LAYAR=1366x768: popup biasa di ukuran layar itu)
//   node tools/rekam-anim.mjs fps                    -> beban popup di ukuran laptop (1440x810, skala 1,5), dengan suara
// Butuh Chrome dan ffmpeg. CHROME=... bila Chrome tidak di lokasi standar.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { MOULD } from "../src/anim3d.mjs";
import { FCLOSING } from "../src/anim-fclosing.mjs";
import { POURINGCUP } from "../src/anim-pouringcup.mjs";
import { DRILL } from "../src/anim-drill.mjs";
import { SCUTTER } from "../src/anim-scutter.mjs";
import { VCHECK } from "../src/anim-vcheck.mjs";
import { CSJIG } from "../src/anim-csjig.mjs";
import { POURING } from "../src/anim-pouring.mjs";
import { TCAR } from "../src/anim-tcar.mjs";
import { BARASHI } from "../src/anim-barashi.mjs";

const [out, ...at] = process.argv.slice(2), KEY = process.env.MESIN ?? "mould", M = { mould: MOULD, fclosing: FCLOSING, pouringcup: POURINGCUP, drill: DRILL, scutter: SCUTTER, vcheck: VCHECK, csjig: CSJIG, pouring: POURING, tcar: TCAR, barashi: BARASHI }[KEY], DLG = `#dlg-anim-${KEY}`;
if (!out) throw new Error("pakai: node tools/rekam-anim.mjs <video.mp4 | folder/ detik... | fps>");
const LAYAR = process.env.LAYAR?.split("x").map(Number), [W, H] = LAYAR ?? [1080, 1530], FPS = 60;
const profile = mkdtempSync(join(tmpdir(), "rekam-"));
const chrome = spawn(process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless=new", ...(out === "fps" ? ["--disable-gpu-vsync", "--disable-frame-rate-limit", "--autoplay-policy=no-user-gesture-required"] : []), "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--force-color-profile=srgb", `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
try {
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; !existsSync(portFile); i++) { if (i > 100) throw new Error("Chrome tidak mau jalan"); await wait(100); }
  await wait(200);
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await once(ws, "open");
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data), p = pending.get(m.id); if (p) { pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } });
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { pending.set(++id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const shot = async (t, format) => {
    await js(`document.querySelector("${DLG}").animSeek(${t})`);
    for (let i = 0; ; i++) { // sesekali Chrome menolak satu screenshot; coba lagi
      try { return Buffer.from((await cdp("Page.captureScreenshot", format === "png" ? { format } : { format, quality: 95 })).data, "base64"); } catch (e) { if (i > 4) throw e; await wait(200); }
    }
  };

  await cdp("Emulation.setDeviceMetricsOverride", out === "fps" ? { width: 1440, height: 810, deviceScaleFactor: 1.5, mobile: false } : { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.navigate", { url: new URL("../index.html", import.meta.url).href });
  for (let i = 0; !(await js(`document.readyState === "complete" && !!document.querySelector("[data-anim]")`)); i++) { if (i > 100) throw new Error("halaman tidak selesai dimuat"); await wait(100); }
  // poster penuh satu layar, tanpa tombol
  await js(`${out === "fps" || LAYAR ? "" : `document.head.insertAdjacentHTML("beforeend", "<style>.dlg-anim{width:100vw!important;max-width:none!important;height:100vh;max-height:none!important;border:0;border-radius:0;overflow:hidden}.dlg-anim form{display:flex;flex-direction:column;height:100%;padding:34px 40px 22px}.dlg-anim footer>:not(.an-note),.dlg-anim header>button,.an-hint{display:none!important}.dlg-anim h2{font-size:64px;line-height:66px}.an-grid{flex:1;grid-template-rows:1fr auto auto auto}.an-stage{height:auto}.dlg-anim footer{border:0}</style>");`}
    document.querySelector('[data-anim="${KEY}"]').dispatchEvent(new MouseEvent("click", { bubbles: true }))`);
  for (let i = 0; !(await js(`!!document.querySelector("${DLG}").animSeek`)); i++) {
    if (i > 300) throw new Error("animasi tidak dimuat: " + (await js(`document.querySelector("${DLG} [data-anim-msg]").textContent`)));
    await wait(100);
  }
  await js(`document.activeElement?.blur()`);

  if (out === "fps") {
    // fps = laju nyata tanpa batas layar; cpu = kerja JS per frame; total = cpu + gpu (readPixels menunggu GPU selesai)
    console.log(await js(`(async () => {
      const d = document.querySelector("${DLG}"), o = [], g = d.querySelector("canvas").getContext("webgl2"), px = new Uint8Array(4);
      const sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px), ms = (v) => v.toFixed(1).padStart(5);
      for (let i = 0; i < 4; i++) { let n = 0; const a = performance.now(); await new Promise((r) => { (function f() { n++; performance.now() - a < 3000 ? requestAnimationFrame(f) : r(); })(); }); o.push("fps " + Math.round(n / 3)); }
      for (const t of [2, ${M.A.IN + 3}, ${M.A.IN + 10}, ${M.A.IN + M.A.T + 5}]) {
        d.animSeek(t); sync();
        const a = performance.now(); for (let i = 0; i < 60; i++) d.animSeek(t + i / 60);
        const b = performance.now(); sync();
        o.push("t=" + t.toFixed(1) + " s  cpu " + ms((b - a) / 60) + " ms  total " + ms((performance.now() - a) / 60) + " ms  " + JSON.stringify(d.animInfo()));
      }
      return o.join(String.fromCharCode(10));
    })()`));
  } else if (at.length) {
    for (const t of at) writeFileSync(join(out, `t${t}.png`), await shot(+t, "png"));
  } else {
    const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", FPS, "-i", "-", "-c:v", "libx264", "-crf", "21", "-preset", "slow", "-vf", "scale=out_range=tv:out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
    const done = once(ff, "close");
    const [ke, dari] = (process.env.BAGIAN ?? "1/1").split("/").map(Number), total = M.A.LOOP * FPS, n = Math.round(total * ke / dari);
    for (let i = Math.round(total * (ke - 1) / dari); i < n; i++) {
      if (!ff.stdin.write(await shot(i / FPS, "jpeg"))) await once(ff.stdin, "drain");
      if (i % 120 === 0) console.log(`${i}/${n}`);
    }
    ff.stdin.end();
    const [code] = await done;
    if (code) throw new Error(`ffmpeg keluar dengan kode ${code}`);
  }
  ws.close();
  console.log("selesai", out);
} finally {
  chrome.kill();
  if (chrome.exitCode === null && chrome.signalCode === null) await once(chrome, "close");
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Chrome belum melepas profil sementara; aman ditinggal di temp */ }
}
