// Jam induk dari Shikake (papan produksi): berapa langkah flask yang sudah terjadi di shift ini.
// Murni, tanpa DOM dan tanpa import, supaya bisa dites di Node dan di-inline ke halaman.
// board = data dari GET <Shikake>/api/board: { shiftConfig, activeDay, planLots, lineStops }.
// Menit = menit sejak 00:00 hari mulai shift (shift 2 lewat tengah malam: > 1440), sama seperti Shikake.

export const FLASK_PER_LOT = 5; // 1 lot kecil = 5 flask (pitch Shikake = takt × 5)
const SHIFT_MIN = 720; // dua shift 12 jam yang bersambung

// Jam pabrik (WIB, UTC+7, tanpa DST), bukan zona waktu perangkat: semua layar, termasuk browser/bot ber-zona UTC,
// harus menghitung shift dan langkah yang sama. Shikake menyimpan menit dalam jam pabrik.
export const PLANT_UTC_OFFSET_MIN = 420;
const plant = (ms) => new Date(ms + PLANT_UTC_OFFSET_MIN * 60000); // baca dengan getter UTC
const pad = (n) => String(n).padStart(2, "0");
const minOfDay = (d) => d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + d.getUTCMilliseconds() / 60000;

// Shift aktif menurut jam (bukan menurut Shikake): key "YYYY-MM-DD#n" dari tanggal mulai shift,
// dan t = menit sekarang dalam koordinat menit Shikake. Jam mulai shift 1 diambil dari shiftConfig.
export function shiftClock(board, nowMs) {
  const sc = board.shiftConfig;
  const s1 = (((sc.startMin - (sc.shiftNo === 2 ? SHIFT_MIN : 0)) % 1440) + 1440) % 1440;
  const rel = (minOfDay(plant(nowMs)) - s1 + 1440) % 1440; // menit sejak shift 1 hari ini/kemarin mulai
  const shiftNo = rel < SHIFT_MIN ? 1 : 2;
  const start = plant(nowMs - rel * 60000);
  const key = `${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}-${pad(start.getUTCDate())}#${shiftNo}`;
  const t = s1 + rel; // shift 2 sesudah tengah malam otomatis > 1440
  return { key, shiftNo, t, matches: sc.shiftNo === shiftNo };
}
export const prevShiftKey = (board, nowMs) => shiftClock(board, nowMs - SHIFT_MIN * 60000).key;

// Istirahat (hari aktif) + line stop; line stop yang masih berjalan berakhir di `t`.
function blocks(board, t) {
  return [
    ...board.shiftConfig.breaks.filter((b) => b.day === board.activeDay),
    ...board.lineStops.map((s) => ({ startMin: s.startMin, endMin: s.endMin ?? Math.max(s.startMin, t) })),
  ];
}
// Panjang [a, b] dikurangi bagian yang tertutup blok (blok boleh saling tumpuk).
export function freeMinutes(a, b, bl) {
  if (b <= a) return 0;
  const cut = bl.map((x) => [Math.max(a, x.startMin), Math.min(b, x.endMin)]).filter(([s, e]) => e > s).sort((x, y) => x[0] - y[0]);
  let covered = 0, end = a;
  for (const [s, e] of cut) { if (e > end) { covered += e - Math.max(s, end); end = e; } }
  return b - a - covered;
}
const runningStop = (board) => board.lineStops.find((s) => s.endMin == null);
const lotsInShift = (board) => board.planLots.filter((l) => l.startMin >= board.shiftConfig.startMin && l.startMin < board.shiftConfig.endMin);
// Waktu efektif: beku di awal line stop yang masih berjalan (STOP sudah ditekan, JALAN belum).
const effT = (board, t) => { const s = runningStop(board); return s ? Math.min(t, s.startMin) : t; };

// Dandori awal shift: jendela istirahat bertipe DANDORI di Shikake. Selama jendela itu didorong DANDORI_FLASK flask
// kosong (sama dengan EMPTY_N di engine), 1 tiap takt; yang tidak muat menyusul dan lot pertama ikut mundur di flask.
export const DANDORI_FLASK = 8;
const dandoriOf = (board) => board.shiftConfig.breaks.find((b) => b.type === "DANDORI" && b.day === board.activeDay);
export const emptyIn = (board) => (dandoriOf(board) ? DANDORI_FLASK : 0); // langkah 1..n shift = flask kosong

// Jumlah langkah flask sampai menit t: tiap lot yang sudah mulai = 5 langkah, lot berjalan dihitung per takt
// dari waktu bebasnya (istirahat/line stop di tengah lot tidak dihitung). Ada dandori: 8 kosong dulu, dan total
// dorongan tidak melebihi 1 per takt sejak jendela Dandori mulai (cap), jadi dandori yang molor menggeser lot.
export function stepsAt(board, t) {
  t = effT(board, t);
  const takt = board.shiftConfig.tTimeSec / 60, bl = blocks(board, t);
  let n = 0;
  for (const l of lotsInShift(board)) {
    if (l.startMin > t) continue;
    n += Math.min(FLASK_PER_LOT, Math.floor(freeMinutes(l.startMin, t, bl) / takt + 1e-9));
  }
  const d = dandoriOf(board);
  if (!d) return n;
  const cap = Math.floor(freeMinutes(d.startMin, t, bl.filter((b) => b !== d)) / takt + 1e-9);
  return Math.min(DANDORI_FLASK + n, cap);
}

// Detik sampai langkah berikutnya, null bila tidak ada (line stop, istirahat, plan habis, di luar shift).
// stepsAt selalu naik terhadap t (tanpa STOP berjalan), jadi titik loncatnya dicari dengan bisection.
export function nextStepIn(board, t) {
  if (runningStop(board)) return null;
  const d = dandoriOf(board);
  if (blocks(board, t).some((b) => b !== d && b.startMin <= t && t < b.endMin)) return null;
  const n = stepsAt(board, t);
  let lo = t, hi = board.shiftConfig.endMin;
  if (hi <= t || stepsAt(board, hi) <= n) return null;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (stepsAt(board, m) > n) hi = m; else lo = m; }
  return (hi - t) * 60;
}

// Status line untuk badge: kind = run | stop | break | off | noplan | done.
export function lineStatus(board, nowMs) {
  const c = shiftClock(board, nowMs), sc = board.shiftConfig;
  if (!c.matches || c.t < sc.startMin || c.t >= sc.endMin) return { kind: "off", text: "Di luar shift" };
  const lots = lotsInShift(board);
  if (!lots.length) return { kind: "noplan", text: "Belum ada plan" };
  const hhmm = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(Math.floor(m % 60))}`;
  const open = runningStop(board);
  if (open) return { kind: "stop", text: `Line stop sejak ${hhmm(open.startMin)}` };
  const stop = board.lineStops.find((s) => s.startMin <= c.t && c.t < s.endMin);
  if (stop) return { kind: "stop", text: `Line stop ${hhmm(stop.startMin)}–${hhmm(stop.endMin)}${stop.keterangan ? `: ${stop.keterangan}` : ""}` };
  const d = dandoriOf(board), k = stepsAt(board, c.t);
  if (d && c.t >= d.startMin && k < DANDORI_FLASK) return { kind: "run", text: `Dandori · kosong ${k}/${DANDORI_FLASK}` };
  const brk = sc.breaks.find((b) => b.day === board.activeDay && b.startMin <= c.t && c.t < b.endMin);
  if (brk) return { kind: "break", text: `${brk.label} ${hhmm(brk.startMin)}–${hhmm(brk.endMin)}` };
  const cur = lots.filter((l) => l.startMin <= c.t).at(-1);
  if (!cur) return { kind: "break", text: `Menunggu lot pertama ${hhmm(lots[0].startMin)}` };
  if (cur === lots.at(-1) && k >= lots.length * FLASK_PER_LOT + emptyIn(board)) return { kind: "done", text: "Plan selesai" };
  return { kind: "run", text: `Lot ${cur.productCode} #${cur.lotNo}` };
}

// Langkah sejak dokumen flask ditulis (doc.stepsAt = langkah Shikake saat itu). null = Shikake tidak tersedia
// (flask diam di posisi terakhir). Shift yang belum ditutup buku dihitung 0 sampai reconcile menulisnya.
export function dueSteps(doc, board, nowMs) {
  if (!board) return null;
  const c = shiftClock(board, nowMs);
  if (doc.shiftKey !== c.key || !c.matches) return 0;
  return Math.max(0, stepsAt(board, Math.min(c.t, board.shiftConfig.endMin)) - doc.stepsAt);
}

// Tutup buku: kalau dokumen masih milik shift lain, kembalikan dokumen baru (atau null bila tidak perlu).
// - shiftKey null (dokumen lama/baru): jangkar di posisi sekarang, tanpa lompatan.
// - shift sebelumnya dan Shikake masih memegang plan shift itu: posisi akhir shift itu jadi base baru.
// - selain itu (terlewat): base apa adanya, ditandai missed supaya operator cek manual.
// Hasilnya sama di semua perangkat, jadi tabrakan tulis aman (versi + 409 di /api/state).
// start(base): awal shift baru (reset hitungan line + dandori), dipakai saat tutup buku dan saat terlewat.
export function reconcile(doc, board, nowMs, advance, start = (b) => b) {
  const c = shiftClock(board, nowMs);
  if (doc.shiftKey === c.key) return null;
  if (doc.shiftKey == null) return { ...doc, shiftKey: c.key, stepsAt: c.matches ? stepsAt(board, c.t) : 0 };
  if (doc.shiftKey === prevShiftKey(board, nowMs) && !c.matches) {
    const end = stepsAt(board, board.shiftConfig.endMin);
    return { ...doc, base: start(advance(doc.base, Math.max(0, end - doc.stepsAt))), shiftKey: c.key, stepsAt: 0, missed: false };
  }
  return { ...doc, base: start(doc.base), shiftKey: c.key, stepsAt: 0, missed: true };
}

// Lot untuk langkah lot ke-s (langkah shift − emptyIn): lot ke-i = langkah 5i+1 … 5i+5. Label "KODE#no", null bila di luar plan.
export function lotForStep(board, s) {
  const lots = lotsInShift(board).sort((a, b) => a.startMin - b.startMin);
  const l = s >= 1 && lots[Math.floor((s - 1) / FLASK_PER_LOT)];
  return l ? `${l.productCode}#${l.lotNo}` : null;
}
