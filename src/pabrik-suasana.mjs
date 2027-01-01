// Suasana Pabrik 3D (docs/plan-pabrik-3d.md, "Realisme"): letak gedung, panas mould, partikel, dan tekstur.
// Tanpa three.js: letak, panas, dan partikel murni (diuji di test/pabrik3d.test.mjs); tekstur dilukis ke canvas 2D saat menu dibuka,
// jadi index.html tidak membawa berkas gambar. Bentuk dan warna dari foto lapangan, letak dan ukuran gedung = perkiraan.
import { PER_LINE } from "./engine.mjs";

// ---------- letak gedung (meter, sumbu scene). Penonton di sisi z0, dinding belakang berisi pipa, kipas, panel di z1. Dinding di tepi lantai; a = putaran sumbu y (radian), sx = panjang untuk modul 1 m
export function gedung(D) {
  const W = D.size.w / 2 + 4, x0 = -W - 1.2, x1 = W, R = D.rows, z0 = R.A - 4, z1 = D.outline.z1 + 1.6, n = 10, h = 7.2, L = D.cars.left.x, M = D.cars.mid.x, K = D.slots.K05, Q = Math.PI / 2;
  const bays = Array.from({ length: n + 1 }, (_, i) => +(x0 + 0.35 + ((x1 - x0 - 0.7) * i) / n).toFixed(3)), out = [], put = (m, x, z, o = {}) => out.push({ m, x: +x.toFixed(3), z: +z.toFixed(3), ...o });
  const row = (m, a, b, z) => { const k = Math.round((b - a) / 2); for (let i = 0; i < k; i++) put(m, a + 1 + 2 * i, z); }; // panel 2 m berderet
  const col = (m, x, a, b) => { const k = Math.max(1, Math.round((b - a) / 2)); for (let i = 0; i < k; i++) put(m, x, a + ((i + 0.5) * (b - a)) / k, { a: Q, sx: (b - a) / k / 2 }); };
  row("pagar", M + 2.8, K.x - 3.6, R.T + 1.95);            // belakang mesin line atas
  col("pagar", K.x + 3.2, K.z - 3.4, K.z + 2.6);           // sisi luar Barashi
  col("partisi", M + 1.0, R.T + 1.15, R.T + 4.75);           // antara daerah pouring dan moulding
  col("pagar", M + 1.0, R.A - 3.1, R.T - 1.25);
  row("rail", L + 8, M + 4, R.C + 1.3);                    // jalan orang di belakang Cooling
  row("rail", L + 1.6, M - 1.6, R.A - 3.25);               // di belakang operator Line A
  row("pagar", L + 3.6, L + 7.6, R.C + 1.7);               // sebelah mulut cooling tunnel
  col("rail", L - 1.15, R.A + 0.6, R.B - 0.6); col("rail", L - 1.15, R.B + 0.6, R.C - 0.6); // tepi kolong transfer car kiri
  for (const x of [-27, -20.5, 9, 27.5]) put("listrik", x, z1 - 0.45);
  put("silo", D.stations.find((s) => s.key === "mould").x - 0.6, z1 - 1.3);
  put("pipa", (x0 + x1) / 2, z1 - 0.1, { sx: x1 - x0 - 0.4 });
  for (const x of [-34, -9, 13, 31]) put("apar", x, z1 - 0.2);
  for (const [x, z, a] of [[K.x + 1.9, K.z + 2.1, 0.5], [K.x + 2.3, K.z - 2.6, 2.2], [D.slots.T05.x2 - 0.9, R.T - 1.9, 1.1], [D.slots.T09.x2 - 1.4, R.T - 1.75, 0.2], [D.slots.T06.x2 - 1.1, R.T - 1.85, 2.7]]) put("gunduk", x, z, { a });
  for (const [x, a] of [[-6, 0], [-4.2, 0.06], [-2.4, -0.04]]) put("bin", x, D.outline.z1 - 0.9, { a });
  const kipas = [-30.5, -16, 5.5, 18].map((x) => ({ x, y: 5.3, z: z1 - 0.3 }));
  for (const k of kipas) put("kipas", k.x, k.z + 0.1, { y: k.y });
  const ducts = ["A", "B"].flatMap((r) => [L + 8, L + 20].map((x) => ({ x, z: R[r] + 0.825 })));
  return { x0, x1, z0, z1, h, bays, items: out, kipas, ducts };
}

// ---------- panas di pouring cup: 1 = baru dituang .. 0 = dingin. Line yang menunggu dituang satu mould per takt dari ujung Cooling,
// line yang berjalan membawa mould yang sudah dituang keluar; di Cooling Area memudar.
export function heatOf(s, id) {
  if (!id) return 0;
  const k = +id.slice(1);
  if (id[0] === "C") return Math.max(0, 0.5 * (1 - (k - 1) / 11));
  if (id[0] !== "A" && id[0] !== "B") return 0;
  if (id[0] === s.active) return k <= PER_LINE - s.count ? 0.55 : 0;
  return k <= s.count ? Math.max(0.55, 1 - 0.04 * (s.count - k)) : 0;
}

// ---------- partikel tanpa keadaan: letak tiap butir hanya fungsi waktu t, jadi gambar yang sama selalu bisa diulang
// n butir per sumber, umur (s), naik (m/s), g (m/s²), sebar (m), hembus ke samping (m/s), ukuran awal → akhir (m), warna sRGB, a = kepekatan, add = memancarkan cahaya
const KIND = {
  asap: { n: 18, life: 4.2, up: 0.62, g: 0, sp: 0.14, out: 0.12, s: [0.22, 1.25], c: [0.76, 0.74, 0.71], a: 0.85 },
  uap: { n: 5, life: 3.2, up: 0.34, g: 0, sp: 0.05, out: 0.06, s: [0.24, 1], c: [0.86, 0.85, 0.83], a: 0.9 },
  debu: { n: 12, life: 2.8, up: 0.3, g: 0, sp: 0.5, out: 0.35, s: [0.35, 1.35], c: [0.6, 0.56, 0.5], a: 0.75 },
  pasir: { n: 22, life: 0.62, up: 0, g: -5, sp: 0.2, out: 0.05, s: [0.075, 0.055], c: [0.13, 0.13, 0.14], a: 0.95 },
  percik: { n: 26, life: 0.7, up: 1.7, g: -7, sp: 0.02, out: 1.1, s: [0.06, 0.02], c: [1, 0.7, 0.2], a: 1, add: true },
  pijar: { n: 1, life: 0, up: 0, g: 0, sp: 0, out: 0, s: [1, 1], c: [1, 0.42, 0.1], a: 0.9, add: true },
};
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
export const MAX_ASAP = 420;
// sumber: [{ kind, x, y, z, k: 0..1 kuat, s: pengali ukuran, w: pengali sebar }]; out = { pos, col (rgb sudah dikali alpha), size }. q = bagian butir yang dipakai. Mengembalikan jumlah butir.
export function butir(t, sources, out, q = 1) {
  let c = 0;
  for (const e of sources) {
    if (!(e.k > 0.01)) continue;
    const K = KIND[e.kind], n = Math.max(1, Math.round(K.n * q)), seed = e.x * 3.1 + e.z * 7.7;
    for (let j = 0; j < n && c < MAX_ASAP; j++, c++) {
      const f = K.life ? t / K.life + (j + hash(j, seed, 1)) / n : 0.5, cyc = Math.floor(f), a = f - cyc, s = a * K.life;
      const an = 6.2832 * hash(j, cyc, seed), r = Math.sqrt(hash(cyc, j, seed + 5)), w = K.sp * (e.w ?? 1) * r + K.out * s * (0.4 + 0.6 * r);
      const fade = K.life ? (K.g ? 1 - a ** 4 : Math.min(1, a * 5) * (1 - a) ** 1.3 * 1.5) : 0.85 + 0.15 * Math.sin(t * 9 + seed) * Math.sin(t * 5.3), al = Math.min(1, K.a * e.k * fade);
      out.pos[c * 3] = e.x + Math.cos(an) * w; out.pos[c * 3 + 1] = Math.max(0.02, e.y + K.up * (0.6 + 0.5 * r) * s + 0.5 * K.g * s * s); out.pos[c * 3 + 2] = e.z + Math.sin(an) * w;
      for (let i = 0; i < 3; i++) out.col[c * 4 + i] = K.c[i] * al;
      out.col[c * 4 + 3] = K.add ? 0 : al;
      out.size[c] = (K.s[0] + (K.s[1] - K.s[0]) * a) * (e.s ?? 1);
    }
  }
  return c;
}

// ---------- tekstur
const acak = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// derau bertingkat yang menyambung di tepi, 0..1
function derau(n, cells, oct, seed) {
  const out = new Float32Array(n * n), rnd = acak(seed);
  for (let o = 0, amp = 0.5; o < oct; o++, amp /= 2) {
    const m = cells << o, g = Float32Array.from({ length: m * m }, rnd), sm = (v) => v * v * (3 - 2 * v);
    for (let y = 0; y < n; y++) { const fy = (y * m) / n, y0 = fy | 0, ty = sm(fy - y0), r0 = y0 * m, r1 = ((y0 + 1) % m) * m;
      for (let x = 0; x < n; x++) { const fx = (x * m) / n, i = fx | 0, j = (i + 1) % m, tx = sm(fx - i), a = g[r0 + i] + (g[r0 + j] - g[r0 + i]) * tx, b = g[r1 + i] + (g[r1 + j] - g[r1 + i]) * tx; out[y * n + x] += amp * (a + (b - a) * ty); } }
  }
  return out;
}
// kotoran permukaan, satu petak = 2 m: R = terang-gelap (rata-rata 0,5), G = karat dan pasir menempel, B = goresan
export const GRUNGE = 512;
export function lukisKotor(g) {
  const n = GRUNGE, a = derau(n, 4, 6, 7), b = derau(n, 3, 5, 21), c = derau(n, 64, 2, 5), im = g.createImageData(n, n), st = (v, lo, hi) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n * n; i++) { im.data[i * 4] = 255 * Math.min(1, Math.max(0, 0.5 + (a[i] - 0.49) * 1.25 + (c[i] - 0.37) * 0.35)); im.data[i * 4 + 1] = 255 * st(b[i] + (c[i] - 0.37) * 0.3, 0.52, 0.72); im.data[i * 4 + 2] = 0; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  const r = acak(3); g.globalCompositeOperation = "lighter"; g.lineWidth = 1;
  for (let i = 0; i < 260; i++) { const x = r() * n, y = r() * n, l = 10 + r() * 60, an = (r() - 0.5) * 0.9 + (r() < 0.3 ? 1.5 : 0); g.strokeStyle = `rgba(0,0,255,${0.2 + 0.6 * r()})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); }
}
// hanya terang-gelapnya, abu-abu: untuk ditumpangkan ke tekstur lain
export function lukisAbu(g, kotor) { g.drawImage(kotor, 0, 0); const im = g.getImageData(0, 0, GRUNGE, GRUNGE), d = im.data; for (let i = 0; i < d.length; i += 4) d[i + 1] = d[i + 2] = d[i]; g.putImageData(im, 0, 0); }
// lantai beton seluruh gedung, digambar dalam meter: sambungan cor, noda, pasir hitam di sepanjang line, checker plate di lorong pouring, garis kuning
export const LANTAI = 32; // piksel per meter
export function lukisLantai(g, D, B, T, kotor) {
  const w = B.x1 - B.x0, d = B.z1 - B.z0, r = acak(11), R = D.rows, L = D.cars.left.x, M = D.cars.mid.x;
  g.scale(LANTAI, LANTAI); g.translate(-B.x0, -B.z0);
  g.fillStyle = "#a19b90"; g.fillRect(B.x0, B.z0, w, d);
  for (let x = B.x0; x < B.x1; x += 6) for (let z = B.z0; z < B.z1; z += 5) { g.fillStyle = `rgba(${r() < 0.5 ? "60,54,46" : "214,206,192"},${0.03 + 0.09 * r()})`; g.fillRect(x, z, 6, 5); }
  g.strokeStyle = "rgba(52,48,42,.55)"; g.lineWidth = 0.035; g.beginPath(); for (let x = B.x0 + 6; x < B.x1; x += 6) { g.moveTo(x, B.z0); g.lineTo(x, B.z1); } for (let z = B.z0 + 5; z < B.z1; z += 5) { g.moveTo(B.x0, z); g.lineTo(B.x1, z); } g.stroke();
  const noda = (x, z, s, a, c = "38,34,30") => { const q = g.createRadialGradient(x, z, 0, x, z, s); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.6, `rgba(${c},${a * 0.6})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - s, z - s, 2 * s, 2 * s); };
  for (let i = 0; i < 90; i++) noda(B.x0 + r() * w, B.z0 + r() * d, 0.3 + r() * 1.6, 0.08 + 0.2 * r());
  // checker plate di lorong operator pouring (foto pouring1)
  for (const z of [R.A - 2.25, R.B - 2.25]) {
    g.fillStyle = "#7f8180"; g.fillRect(L + 1.3, z, M - L - 2.6, 1.5); g.strokeStyle = "rgba(226,228,226,.5)"; g.lineWidth = 0.022; g.beginPath();
    for (let x = L + 1.4, i = 0; x < M - 1.4; x += 0.11, i++) for (let q = z + 0.06, j = 0; q < z + 1.46; q += 0.11, j++) { const s = (i + j) % 2 ? 0.035 : -0.035; g.moveTo(x - 0.035, q - s); g.lineTo(x + 0.035, q + s); }
    g.stroke(); g.strokeStyle = "rgba(40,40,40,.6)"; g.beginPath(); for (let x = L + 1.3; x < M - 1.3; x += 2.4) { g.moveTo(x, z); g.lineTo(x, z + 1.5); } g.stroke();
  }
  // garis jalan kuning yang sudah terkikis
  g.fillStyle = "#c99a26"; for (const [x, z, a, b] of [[L + 2, R.C + 1.95, 26, 0.1], [L + 2, R.C + 3.05, 26, 0.1], [M + 1.6, R.T - 2.85, 33, 0.1], [M + 1.6, R.T - 3.95, 33, 0.1], [L + 2, B.z1 - 1.4, 60, 0.1]]) g.fillRect(x, z, a, b);
  // hazard di tepi kolong transfer car
  for (const [x, c] of [[L - 1.2, "left"], [L + 0.97, "left"], [M - 1.12, "mid"], [M + 0.89, "mid"]]) for (let z = D.cars[c].z0; z < D.cars[c].z1; z += 0.4) { g.fillStyle = "#d0a02a"; g.fillRect(x, z, 0.23, 0.2); g.fillStyle = "#2b2a28"; g.fillRect(x, z + 0.2, 0.23, 0.2); }
  // pasir hitam tercecer: pekat di bawah jalur, menipis ke luar, lalu butiran
  const jalur = T.line.map((t) => ({ t, k: t.id === "T" || t.id === "K" ? 1 : t.id[0] === "F" ? 0.35 : 0.8 }));
  for (const { t, k } of jalur) {
    const a = t.at - 1.25, b = t.at + 1.25, c = t.axis === "x", q = c ? g.createLinearGradient(0, a, 0, b) : g.createLinearGradient(a, 0, b, 0);
    for (const [o, v] of [[0, 0], [0.22, 0.42], [0.5, 0.75], [0.78, 0.42], [1, 0]]) q.addColorStop(o, `rgba(34,33,33,${v * k * 0.8})`);
    g.fillStyle = q; if (c) g.fillRect(t.a0 - 0.3, a, t.a1 - t.a0 + 0.6, 2.5); else g.fillRect(a, t.a0 - 0.3, 2.5, t.a1 - t.a0 + 0.6);
  }
  const kerja = [[D.slots.T08.x2, R.T, 2.6], [D.slots.K05.x, D.slots.K05.z, 3], [D.slots.T06.x2, R.T - 0.8, 1.7], [D.slots.T05.x2, R.T - 0.8, 1.7], [D.slots.T04.x2, R.T - 0.9, 1.9]]; // mesin yang menumpahkan pasir
  for (const [x, z, s] of kerja) noda(x, z, s, 0.75, "28,27,28");
  const titik = (x, z, s, a) => { g.fillStyle = `rgba(${r() < 0.85 ? "24,23,24" : "190,186,178"},${a})`; g.fillRect(x, z, s, s * (0.6 + 0.8 * r())); };
  for (const { t, k } of jalur) for (let i = 0; i < (t.a1 - t.a0) * 110 * k; i++) { const v = t.at + (r() < 0.5 ? -1 : 1) * (0.45 + 1.15 * r() ** 1.6), u = t.a0 + r() * (t.a1 - t.a0), [x, z] = t.axis === "x" ? [u, v] : [v, u]; titik(x, z, 0.02 + 0.05 * r() ** 4, 0.15 + 0.35 * r()); }
  for (const [x, z, s] of kerja) for (let i = 0; i < 700; i++) { const a = r() * 6.283, q = s * 1.25 * Math.sqrt(r()); titik(x + Math.cos(a) * q, z + Math.sin(a) * q, 0.02 + 0.06 * r() ** 4, 0.2 + 0.4 * r()); }
  // Out line: kotak cat kuning; jejak ban forklift ke sana
  const o = D.outline; g.fillStyle = "rgba(222,186,96,.42)"; g.fillRect(o.x0, o.z0, o.x1 - o.x0, o.z1 - o.z0); g.strokeStyle = "#c99a26"; g.lineWidth = 0.1; g.strokeRect(o.x0, o.z0, o.x1 - o.x0, o.z1 - o.z0);
  g.strokeStyle = "rgba(30,28,26,.16)"; g.lineWidth = 0.2; for (let i = 0; i < 7; i++) { const x = o.x0 + 2 + r() * 16, s = r() * 6 - 3; for (const q of [0, 1.05]) { g.beginPath(); g.moveTo(x + q, o.z0 + 0.6); g.bezierCurveTo(x + q, o.z1, x + s + q, o.z1 + 0.6, x + 2 * s + 3 + q, o.z1 + 0.9); g.stroke(); } }
  // gelap di kaki dinding, lalu kotoran halus di atas semuanya
  for (const [z, a, b, vx, vz] of [[B.z1, w, -1.4, 0, -1], [B.z0, 1.4, d, 1, 0]]) { const q = g.createLinearGradient(B.x0, z, B.x0 + 1.4 * vx, z + 1.4 * vz); q.addColorStop(0, "rgba(24,22,20,.5)"); q.addColorStop(1, "rgba(24,22,20,0)"); g.fillStyle = q; g.fillRect(B.x0, z, a, b); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.33; g.globalCompositeOperation = "overlay"; g.fillStyle = g.createPattern(kotor, "repeat"); g.fillRect(0, 0, 9999, 9999);
}
// ---------- blueprint: denah bergaris putih, transparan (kertas biru dan kotak 1 m digambar shader di pabrik3d). Dibaca dari sisi -z: kanan gambar = -x, atas = +z.
// kotak = tapak mesin dari modelnya [{ x0, x1, z0, z1, tipis }], tapak = setengah flask diam, nama = [teks, x, z titik] stasiun line atas
export const lembar = (B) => ({ x0: B.x0 - 4.6, x1: B.x1 + 4.6, z0: B.z0 - 4, z1: B.z1 + 5.6 });
export function lukisDenah(g, s, D, B, T, kotak, tapak, nama) {
  const K = lembar(B), R = D.rows, L = D.cars.left.x, M = D.cars.mid.x, m1 = (v) => v.toFixed(1).replace(".", ",") + " m";
  g.setTransform(-s, 0, 0, -s, K.x1 * s, K.z1 * s); g.lineCap = "butt";
  const pena = (a, w = 0.05, dash = []) => { g.strokeStyle = g.fillStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.setLineDash(dash); };
  const garis = (...p) => { g.beginPath(); for (const [a, b, c, d] of p) { g.moveTo(a, b); g.lineTo(c, d); } g.stroke(); };
  const persegi = (a, b, c, d, isi = 0) => { if (isi) { const f = g.fillStyle; g.fillStyle = `rgba(255,255,255,${isi})`; g.fillRect(a, c, b - a, d - c); g.fillStyle = f; } g.strokeRect(a, c, b - a, d - c); };
  const teks = (t, x, z, h = 0.75, { tegak = false, rata = "center", tebal = 600, hapus = true } = {}) => { g.save(); g.translate(x, z); g.scale(-h / 100, -h / 100); if (tegak) g.rotate(-Math.PI / 2); g.font = `${tebal} 100px 'Segoe UI', system-ui, sans-serif`; g.textAlign = rata; g.textBaseline = "middle";
    if (hapus) { const w = g.measureText(t).width; g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; g.fillRect(rata === "left" ? -12 : -w / 2 - 12, -58, w + 24, 112); g.globalCompositeOperation = "source-over"; g.fillStyle = "#fff"; } // garis di belakang tulisan diputus, seperti gambar teknik
    g.fillText(t, 0, 0); g.restore(); };
  const ukur = (a, b, at, tegak, t = m1(Math.abs(b - a))) => { // garis ukuran dengan tanda miring di kedua ujung
    pena(0.8, 0.04); garis(tegak ? [at, a, at, b] : [a, at, b, at], ...[a, b].map((v) => (tegak ? [at - 0.25, v - 0.25, at + 0.25, v + 0.25] : [v - 0.25, at - 0.25, v + 0.25, at + 0.25])));
    pena(0.95); tegak ? teks(t, at + 0.55, (a + b) / 2, 0.62, { tegak }) : teks(t, (a + b) / 2, at + 0.55, 0.62); };
  // gedung: dinding, as kolom bernomor, pagar dan peralatan
  pena(0.95, 0.12); persegi(B.x0, B.x1, B.z0, B.z1); pena(0.6, 0.04); persegi(B.x0 + 0.25, B.x1 - 0.25, B.z0 + 0.25, B.z1 - 0.25);
  B.bays.forEach((x, i) => { pena(0.3, 0.035, [0.6, 0.2, 0.1, 0.2]); garis([x, B.z0 - 1.3, x, B.z1]); pena(0.9, 0.05); for (const z of [B.z0 + 0.36, B.z1 - 0.36]) persegi(x - 0.17, x + 0.17, z - 0.17, z + 0.17, 0.5); g.beginPath(); g.arc(x, B.z0 - 1.9, 0.6, 0, 7); g.stroke(); teks(String(B.bays.length - i), x, B.z0 - 1.9, 0.62, { hapus: false }); });
  for (const p of B.items) if (/pagar|partisi|rail/.test(p.m)) { const c = p.a ? 0 : 1, l = p.sx ?? 1; pena(0.55, 0.05, p.m === "partisi" ? [] : [0.3, 0.15]); garis([p.x - c * l, p.z - (1 - c) * l, p.x + c * l, p.z + (1 - c) * l]); } else if (/silo|bin|listrik/.test(p.m)) { pena(0.5, 0.04); persegi(p.x - 0.5, p.x + 0.5, p.z - 0.35, p.z + 0.35); }
  // jalur dan transfer car
  for (const t of T.line) { const x = t.axis === "x", l = (o) => (x ? [t.a0, t.at + o, t.a1, t.at + o] : [t.at + o, t.a0, t.at + o, t.a1]); pena(0.8, 0.05); garis(l(-0.465), l(0.465)); pena(0.35, 0.03, [0.7, 0.2, 0.1, 0.2]); garis(l(0)); }
  for (const c of T.cars) { pena(0.7, 0.05, c.pit ? [0.35, 0.2] : []); persegi(c.x - 0.95, c.x + 0.95, c.z0, c.z1); pena(0.95, 0.06); persegi(c.x - 0.8, c.x + 0.8, c.rest - 0.6, c.rest + 0.6, 0.18); }
  pena(0.7, 0.05, [0.4, 0.2]); { const o = D.outline; persegi(o.x0, o.x1, o.z0, o.z1); }
  // mesin, lalu flask (tapak 1,56 × 1,0 m)
  for (const k of kotak) { pena(k.tipis ? 0.4 : 0.95, k.tipis ? 0.035 : 0.07); persegi(k.x0, k.x1, k.z0, k.z1, k.tipis ? 0 : 0.1); }
  pena(0.8, 0.045); for (const f of tapak) persegi(f.x - 0.78, f.x + 0.78, f.z - 0.5, f.z + 0.5, 0.08);
  // nama: line atas berselang dua baris dengan garis penunjuk, sisanya di tempat kosong di sebelahnya
  nama.forEach(([t, x, z], i) => { const y = B.z0 + (i % 2 ? 0.95 : 1.95); pena(0.6, 0.035); garis([x, y + 0.45, x, z]); pena(1); teks(t, x, y, 0.72); });
  pena(1); for (const [t, x, z, o] of [["Pouring Line A", (L + M) / 2, R.A + 2.45], ["Pouring Line B", (L + M) / 2, R.B + 1.95], ["Cooling Area", M - 4, R.C + 1.9], ["Out line", D.outline.x1 - 4, D.outline.z1 - 0.8], ["Full out", D.fullOut.x1 - 1.6, D.fullOut.z + 1.4], ["Line atas", D.slots.T06.x, R.T + 2.6], ["Transfer car", L - 1.75, 0, { tegak: true }], ["Barashi", D.slots.K05.x + 2.3, D.slots.K05.z, { tegak: true }]]) teks(t, x, z, 0.75, o);
  // ukuran: gedung di luar dinding, jarak antar line di sisi Transfer car
  ukur(B.x0, B.x1, B.z1 + 0.9); ukur(B.bays[0], B.bays[1], B.z0 - 3.2); ukur(B.z0, B.z1, B.x1 + 1.2, true); ukur(R.A, R.B, B.x0 - 1.9, true); ukur(R.B, R.C, B.x0 - 1.9, true);
  pena(0.45, 0.03); garis(...["A", "B", "C"].map((r) => [B.x0 - 2.3, R[r], L, R[r]]));
  // bingkai, judul, dan skala batang
  pena(0.8, 0.06); persegi(K.x0 + 0.5, K.x1 - 0.5, K.z0 + 0.2, K.z1 - 0.2);
  pena(1); teks("Denah pabrik flask", B.x1, B.z1 + 4.1, 1.5, { rata: "left", tebal: 700 }); pena(0.85); teks(`Tampak atas. Line ${m1(D.size.w)} × ${m1(D.size.d)}, 1 kotak = 1 m. Letak line dari Maping Flask.xls, jarak Line A dan gedung perkiraan.`, B.x1, B.z1 + 2.7, 0.75, { rata: "left", tebal: 400 });
  for (let i = 0; i < 5; i++) { pena(0.95, 0.05); persegi(B.x0 + 2 * i, B.x0 + 2 * i + 2, B.z1 + 2.7, B.z1 + 3, i % 2 ? 0 : 0.9); } for (const v of [0, 10]) teks(v ? "10 m" : "0", B.x0 + 10 - v, B.z1 + 3.7, 0.62);
}
// satu bentang dinding (persegi): beton 1,3 m, seng bergelombang, jendela kisi, lembar tembus cahaya; atap = seng gelap dengan lembar tembus cahaya
export function lukisDinding(g, n, kotor) {
  const m = n / 7.2, y = (h) => n - h * m, r = acak(5);
  g.fillStyle = "#b9b7a9"; g.fillRect(0, 0, n, n);
  for (let x = 0; x < n; x += m * 0.2) { g.fillStyle = "rgba(60,62,56,.30)"; g.fillRect(x, 0, m * 0.05, n); g.fillStyle = "rgba(255,255,250,.22)"; g.fillRect(x + m * 0.09, 0, m * 0.045, n); }
  g.fillStyle = "rgba(70,72,66,.55)"; for (const h of [3.05, 5.0]) g.fillRect(0, y(h), n, m * 0.03);
  const j = [m * 0.7, y(4.75), n - m * 1.4, m * 1.45]; g.fillStyle = "#5e625e"; g.fillRect(j[0] - 6, j[1] - 6, j[2] + 12, j[3] + 12); // jendela kisi
  const sky = g.createLinearGradient(0, j[1], 0, j[1] + j[3]); sky.addColorStop(0, "#eef4f3"); sky.addColorStop(1, "#c3cdca"); g.fillStyle = sky; g.fillRect(...j);
  g.fillStyle = "rgba(80,88,86,.55)"; for (let k = 0; k < 9; k++) g.fillRect(j[0], j[1] + (k * j[3]) / 9, j[2], m * 0.05); g.fillStyle = "#5e625e"; for (let k = 1; k < 5; k++) g.fillRect(j[0] + (k * j[2]) / 5 - 3, j[1], 6, j[3]);
  g.fillStyle = "rgba(236,243,236,.75)"; g.fillRect(m * 2.6, y(7.0), m * 2, m * 1.7); // lembar tembus cahaya
  g.fillStyle = "#8f8c82"; g.fillRect(0, y(1.3), n, m * 1.3); g.fillStyle = "#4f6f5f"; g.fillRect(0, y(1.36), n, m * 0.1); // beton bawah, garis hijau
  for (let i = 0; i < 70; i++) { const x = r() * n, h = r() * 5 + 1.3, l = m * (0.4 + 2.2 * r()), q = g.createLinearGradient(0, y(h), 0, y(h) + l); q.addColorStop(0, `rgba(48,42,34,${0.08 + 0.22 * r()})`); q.addColorStop(1, "rgba(48,42,34,0)"); g.fillStyle = q; g.fillRect(x, y(h), 2 + r() * 12, l); }
  const q = g.createLinearGradient(0, y(2.2), 0, n); q.addColorStop(0, "rgba(28,26,24,0)"); q.addColorStop(1, "rgba(28,26,24,.6)"); g.fillStyle = q; g.fillRect(0, y(2.2), n, n);
  g.globalAlpha = 0.4; g.globalCompositeOperation = "overlay"; g.fillStyle = g.createPattern(kotor, "repeat"); g.fillRect(0, 0, n, n);
}
export function lukisAtap(g, n) {
  g.fillStyle = "#4b4d4a"; g.fillRect(0, 0, n, n);
  for (let x = 0; x < n; x += n / 24) { g.fillStyle = "rgba(20,20,20,.35)"; g.fillRect(x, 0, n / 70, n); }
  g.fillStyle = "#dfe8e4"; g.fillRect(n * 0.42, 0, n * 0.12, n); g.fillStyle = "rgba(60,64,62,.7)"; for (let k = 0; k < 8; k++) g.fillRect(n * 0.42, (k * n) / 8, n * 0.12, n / 90);
}
// expanded metal: belah ketupat, transparan di antaranya
export function lukisJaring(g, n, kawat = "#3b3a38", kilat = "#8d8a82") {
  g.clearRect(0, 0, n, n); g.lineWidth = n * 0.1; g.strokeStyle = kawat; g.beginPath();
  for (const s of [-1, 0, 1]) { g.moveTo(s * n, 0); g.lineTo((s + 1) * n, n); g.moveTo((s + 1) * n, 0); g.lineTo(s * n, n); }
  g.stroke(); g.lineWidth = n * 0.03; g.strokeStyle = kilat; g.stroke();
}
// tulisan di mesin, atlas n × n: 64 nomor kapur berlingkar (panel cover cooling), 10 nomor skirt smoke collector, papan suhu (foto coling-area-samping, pouring-line-a, atas-transfecar-a)
export const TULIS = { kapur: (i) => [(i % 8) / 16, 1 - ((i >> 3) + 1) / 16, ((i % 8) + 1) / 16, 1 - (i >> 3) / 16], skirt: (i) => [0.5 + (i % 5) / 10, 1 - ((i / 5 | 0) + 1) / 16, 0.6 + (i % 5) / 10, 1 - (i / 5 | 0) / 16], papan: [0, 0, 0.75, 0.5] };
export function lukisTulisan(g, n) {
  const k = n / 16, r = acak(4), f = (px) => `700 ${px}px 'Segoe UI', system-ui, sans-serif`; g.clearRect(0, 0, n, n); g.textAlign = "center"; g.textBaseline = "middle";
  g.strokeStyle = g.fillStyle = "rgba(250,249,244,.92)"; g.lineWidth = k * 0.05; g.font = f(k * 0.5);
  for (let i = 0; i < 64; i++) { const x = ((i % 8) + 0.5) * k, y = ((i >> 3) + 0.5) * k; g.beginPath(); g.ellipse(x, y, k * 0.42, k * 0.4, r(), 0.2, 6.6); g.stroke(); g.fillText(i + 1, x, y + k * 0.03); }
  g.fillStyle = "#2b2a28"; g.font = f(k * 0.72); for (let i = 0; i < 10; i++) g.fillText(String(i + 1).padStart(2, "0"), n / 2 + ((i % 5) + 0.5) * k * 1.6, ((i / 5 | 0) + 0.54) * k);
  const w = 0.75 * n, y0 = n / 2; g.fillStyle = "#f6f3e8"; g.fillRect(0, y0, w, n / 2); g.fillStyle = "#c8281e"; g.fillRect(0, y0, w, n * 0.12);
  g.fillStyle = "#fff"; g.font = f(n * 0.075); g.fillText("POINT PENTING", w / 2, y0 + n * 0.064); g.fillStyle = "#1c1b1a"; g.font = f(n * 0.05); g.fillText("TEMPERATUR AWAL POURING", w / 2, y0 + n * 0.17);
  g.font = f(n * 0.078); g.fillText("FC   1405–1415 °C", w / 2, y0 + n * 0.28); g.fillText("FCD  1415–1435 °C", w / 2, y0 + n * 0.4);
}
// muka pasir cetakan (foto flask isi dan vc input), dua kotak n × n: kiri = punggung cope dengan bekas kaki squeeze dan pouring cup, kanan = rongga blok mesin dengan pin besi
export const CUP = { x: 0.39, z: -0.26, r: 0.085 }; // pouring cup di cope tegak: kiri bawah dilihat operator (-z), satu sisi dengan bush; = CUP_X di pabrik3d.mjs
export function lukisCetakan(g, n, kotor) {
  const r = acak(9), p = (v) => v * n, kotak = (x, y, w, h, f, hi = 0.16) => { g.fillStyle = f; g.fillRect(x, y, w, h); g.fillStyle = `rgba(255,255,255,${hi})`; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h); g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h); };
  g.fillStyle = "#3a3c40"; g.fillRect(0, 0, 2 * n, n);
  kotak(p(0.05), p(0.05), p(0.9), p(0.9), "#46494e"); // punggung cope: petak bekas squeeze, lubang gas
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) kotak(p(0.08 + i * 0.215), p(0.08 + j * 0.215), p(0.195), p(0.195), ["#4d5056", "#484b51", "#51555b"][(i * 2 + j) % 3], 0.12);
  g.fillStyle = "#17181a"; for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(p(0.1 + 0.8 * r()), p(0.1 + 0.8 * r()), 2.4, 0, 7); g.fill(); }
  const u = (CUP.x + 0.49) / 0.98, v = (CUP.z + 0.39) / 0.78, cw = CUP.r / 0.98, ch = CUP.r / 0.78; g.fillStyle = "#565a60"; g.fillRect(p(u - cw * 1.5), p(v - ch * 1.5), p(Math.min(0.98 - u + cw * 1.5, cw * 3)), p(ch * 3)); kotak(p(u - cw), p(v - ch), p(2 * cw), p(2 * ch), "#121315", 0);
  g.save(); g.translate(n, 0); kotak(p(0.04), p(0.04), p(0.92), p(0.92), "#4a4d52", 0.1); kotak(p(0.14), p(0.16), p(0.6), p(0.66), "#1f2023", 0); // rongga: tepi datar, blok 4 silinder, sprue, pin
  for (let i = 0; i < 4; i++) { kotak(p(0.17 + i * 0.14), p(0.24), p(0.125), p(0.3), "#3f4247", 0.2); g.fillStyle = "#17181a"; g.beginPath(); g.arc(p(0.232 + i * 0.14), p(0.39), p(0.034), 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 2; g.stroke(); }
  kotak(p(0.2), p(0.62), p(0.48), p(0.12), "#393c41", 0.16); kotak(p(0.79), p(0.2), p(0.08), p(0.5), "#24262a", 0); g.fillStyle = "#101113"; g.beginPath(); g.arc(p(0.83), p(0.82), p(0.045), 0, 7); g.fill();
  g.fillStyle = "#9a9ea3"; for (const [x, y] of [[0.09, 0.1], [0.9, 0.1], [0.09, 0.9], [0.55, 0.9]]) { g.beginPath(); g.arc(p(x), p(y), 4, 0, 7); g.fill(); }
  g.restore(); g.globalAlpha = 0.55; g.globalCompositeOperation = "overlay"; g.fillStyle = g.createPattern(kotor, "repeat"); g.fillRect(0, 0, 2 * n, n);
}
