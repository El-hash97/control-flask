// node tools/denah-pabrik.mjs → cek/denah-pabrik.svg + .png: denah Pabrik 3D tampak atas berskala (1 kotak grid = 1 m).
// Gerbang kritik tahap 1/3/5 (docs/plan-pabrik-3d.md): tapak flask 1,56 × 1,0 m bernomor, jalur dan kereta (tracks), dan tapak mesin
// (kotak pembatas model Blender tanpa flask, pasir, lantai, dan rol). Tapak mesin yang menabrak mesin tetangga digambar merah.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { denahMeter, footprints, tracks, support, FLASK_M, CAR_HALF, PIT } from "../src/pabrik3d.mjs";

const root = new URL("../", import.meta.url);
const layout = JSON.parse(readFileSync(new URL("data/layout.json", root)));
const D = denahMeter(layout), T = tracks(D);

// kotak pembatas GLB (meter, three.js: x = arah line, z = kedalaman) tanpa node yang bukan mesin
const SKIP = /flask|half|cope|drag|sand|mould|core|cast|melt|s_floor|s_roll|s_rail/i;
const FILE = { mould: "mould-mc", fclosing: "f-closing", pouringcup: "pouring-cup", drill: "drill", scutter: "s-cutter", vcheck: "v-check", csjig: "c-s-jig", pouring: "pouring", tcar: "transfer-car", barashi: "barashi" };
const mul = (a, b) => { const r = Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return r; };
const trs = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [a, b, c] = n.scale ?? [1, 1, 1], [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0,
    2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, tx, ty, tz, 1];
};
function bbox(file) {
  const b = readFileSync(new URL(`asset/3d/${file}.glb`, root)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const walk = (i, M) => {
    const n = j.nodes[i], W = mul(M, trs(n));
    if (SKIP.test(n.name ?? "")) return;
    if (n.mesh != null) for (const p of j.meshes[n.mesh].primitives) {
      const a = j.accessors[p.attributes.POSITION];
      for (let c = 0; c < 8; c++) { const v = [0, 1, 2].map((k) => ((c >> k) & 1 ? a.max[k] : a.min[k])); for (let k = 0; k < 3; k++) { const w = W[k] * v[0] + W[4 + k] * v[1] + W[8 + k] * v[2] + W[12 + k]; lo[k] = Math.min(lo[k], w); hi[k] = Math.max(hi[k], w); } }
    }
    for (const ch of n.children ?? []) walk(ch, W);
  };
  for (const r of j.scenes[0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return { x0: lo[0], x1: hi[0], z0: lo[2], z1: hi[2] };
}
const machines = D.stations.map((s) => {
  const r = bbox(FILE[s.key]), b = s.axis === "z" ? { x0: r.z0, x1: r.z1, z0: -r.x1, z1: -r.x0 } : r; // diputar 90°: x model → -z denah
  return { ...s, x0: s.x0 ?? s.x + b.x0, x1: s.x1 ?? s.x + b.x1, z0: s.z + b.z0, z1: s.z + b.z1 }; }); // bentang (Pouring) dari denah
const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
const meet = (a, b) => [a.key, b.key].sort().join() === "pouring,tcar"; // pouring line memang berakhir di rel transfer car
for (const m of machines) m.clash = machines.filter((n) => n !== m && hit(m, n) && !meet(m, n)).map((n) => n.name);

// ---------- SVG (px per meter)
const K = 32, pad = 3;
const all = [...machines.flatMap((m) => [[m.x0, m.z0], [m.x1, m.z1]]), ...Object.values(D.cars).flatMap((c) => [[c.x, c.z0], [c.x, c.z1]]), [-D.size.w / 2, -D.size.d / 2], [D.size.w / 2, D.size.d / 2]];
const mx0 = Math.min(...all.map((p) => p[0])) - pad, mx1 = Math.max(...all.map((p) => p[0])) + pad;
const mz0 = Math.min(...all.map((p) => p[1])) - pad, mz1 = Math.max(...all.map((p) => p[1])) + pad;
const px = (x) => +((x - mx0) * K).toFixed(1), pz = (z) => +((z - mz0) * K).toFixed(1);
const W = px(mx1), H = pz(mz1) + 70;
const g = [];
for (let x = Math.ceil(mx0); x <= mx1; x++) g.push(`<line x1="${px(x)}" y1="0" x2="${px(x)}" y2="${pz(mz1)}" stroke="${x % 5 ? "#eee" : "#d6d6d6"}"/>`);
for (let z = Math.ceil(mz0); z <= mz1; z++) g.push(`<line x1="0" y1="${pz(z)}" x2="${W}" y2="${pz(z)}" stroke="${z % 5 ? "#eee" : "#d6d6d6"}"/>`);
// tahap 3: kolong kereta kiri, rel lantai kereta, deck kereta di posisi diam, jalur (dua rel roda drag ±0,465 m)
for (const c of T.cars) {
  if (c.pit) g.push(`<rect x="${px(c.x - PIT.half)}" y="${pz(c.z0)}" width="${2 * PIT.half * K}" height="${(c.z1 - c.z0) * K}" fill="#888" fill-opacity=".18"/>`);
  for (const dx of [-0.6, 0.6]) g.push(`<line x1="${px(c.x + dx)}" y1="${pz(c.z0)}" x2="${px(c.x + dx)}" y2="${pz(c.z1)}" stroke="#777" stroke-width="2"/>`);
  g.push(`<rect x="${px(c.x - CAR_HALF)}" y="${pz(c.rest - 0.68)}" width="${2 * CAR_HALF * K}" height="${1.36 * K}" fill="#f5b72a" fill-opacity=".5" stroke="#b7791f"/>`);
}
for (const t of T.line) for (const d of [-0.465, 0.465]) {
  const [x1, z1, x2, z2] = t.axis === "x" ? [t.a0, t.at + d, t.a1, t.at + d] : [t.at + d, t.a0, t.at + d, t.a1];
  g.push(`<line x1="${px(x1)}" y1="${pz(z1)}" x2="${px(x2)}" y2="${pz(z2)}" stroke="#4b5563" stroke-width="2.5"/>`);
}
for (const m of machines) g.push(`<rect x="${px(m.x0)}" y="${pz(m.z0)}" width="${(m.x1 - m.x0) * K}" height="${(m.z1 - m.z0) * K}" fill="${m.clash.length ? "#e5484d" : "#3b82f6"}" fill-opacity=".12" stroke="${m.clash.length ? "#e5484d" : "#3b82f6"}" stroke-dasharray="6 4"/>`,
  `<text x="${px(m.x)}" y="${pz(m.z0) - 6}" font-size="13" text-anchor="middle" fill="#1e3a8a">${m.name} ${(m.x1 - m.x0).toFixed(1)}×${(m.z1 - m.z0).toFixed(1)} m</text>`);
const no = Object.fromEntries(layout.slots.map((s) => [s.id, s.no]));
const fp = footprints(D, layout.outline.length);
fp.forEach((f) => {
  const n = f.id[0] === "O" ? layout.outline[+f.id.slice(1) - 1] : no[f.id.replace("b", "")];
  g.push(`<rect x="${px(f.x - FLASK_M.x / 2)}" y="${pz(f.z - FLASK_M.z / 2)}" width="${FLASK_M.x * K}" height="${FLASK_M.z * K}" rx="3" fill="${n == null ? "none" : "#f3e8d2"}" fill-opacity=".85" stroke="${f.id[0] === "O" || f.id === "K05" || support(D, T, f.x, f.z) ? "#8a6d3b" : "#e5484d"}" stroke-width="${f.id[0] === "O" || f.id === "K05" || support(D, T, f.x, f.z) ? 1 : 4}"/>`,
    `<text x="${px(f.x)}" y="${pz(f.z) + 5}" font-size="14" font-weight="600" text-anchor="middle" fill="#3d2f14">${n == null ? f.id : String(n).padStart(2, "0")}</text>`);
});
const rowName = { A: "Pouring Line A", B: "Pouring Line B", T: "Line atas", C: "Cooling" };
for (const [r, n] of Object.entries(rowName)) g.push(`<text x="${px(D.slots[r + "01"].x - 1.2)}" y="${pz(D.rows[r]) + 4}" font-size="12" text-anchor="end" fill="#555">${n}</text>`);
g.push(`<line x1="20" y1="${H - 40}" x2="${20 + 10 * K}" y2="${H - 40}" stroke="#111" stroke-width="3"/><text x="20" y="${H - 18}" font-size="14">10 m · denah ${D.size.w} × ${D.size.d} m · ${fp.length} tapak setengah flask · abu = rel jalur, kuning = deck kereta, biru = tapak mesin, merah = menabrak / flask tanpa penopang</text>`);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, sans-serif"><rect width="100%" height="100%" fill="#fff"/>${g.join("")}</svg>`;

mkdirSync(new URL("cek/", root), { recursive: true });
const out = new URL("cek/denah-pabrik.svg", root);
writeFileSync(out, svg);
execFileSync(process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless", "--disable-gpu", `--screenshot=${fileURLToPath(new URL("cek/denah-pabrik.png", root))}`, `--window-size=${Math.ceil(W)},${Math.ceil(H)}`, out.href], { stdio: "ignore" });
for (const m of machines) console.log(m.name.padEnd(15), `${(m.x1 - m.x0).toFixed(2)} × ${(m.z1 - m.z0).toFixed(2)} m`, m.clash.length ? "MENABRAK " + m.clash.join(", ") : "");
