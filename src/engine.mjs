// Logika murni Control Flask: data posisi, satu langkah loop, penukaran NG, edit manual.
// Tanpa DOM, supaya bisa dites di Node dan di-inline ke halaman.

export const TOTAL = 88;
export const PER_LINE = 15;
export const STATION = "R04"; // Stasiun Full out (posisi 70 di Excel)
const FULL_OUT = ["F01", "F02", "F03"];

export function initialState(layout) {
  const slots = {};
  for (const s of layout.slots) slots[s.id] = s.no ?? null;
  return { v: 2, slots, outline: [...layout.outline], cond: structuredClone(layout.cond ?? {}), active: "A", count: 0 };
}

// n langkah. Murni, jadi semua perangkat yang mulai dari dokumen dan waktu yang sama mendapat posisi
// yang sama tanpa saling kirim data. Penukaran NG tidak otomatis: lewat swapIn (tombol di popup flask).
export function advance(state, n) {
  let s = state;
  for (let i = 0; i < n; i++) s = step(s).state;
  return s;
}

// Shoot: tiap flask yang keluar dari F/Closing (T01) masuk pouring = 1 shoot. Batas pakai 1000, peringatan mulai 900.
// Flask kosong dandori (tidak dituang) tidak dihitung.
export const POUR_IN = "T01", MOULD = "T11", SHOT_MAX = 1000, SHOT_WARN = 900;
export function shotsAfter(state, shots, n) {
  const out = { ...(shots ?? {}) };
  let s = state;
  for (let i = 0; i < n; i++) {
    const r = step(s); s = r.state;
    const m = r.moves.find((x) => x.from === POUR_IN);
    if (m && m.no !== r.empty) out[m.no] = (out[m.no] ?? 0) + 1;
  }
  return out;
}

// Awal shift: dandori = `empty` flask kosong lalu 15 flask isi ke `line` (satu kuota), lalu bergantian 15/15.
export const EMPTY_N = 8, HOLD_MAX = 9;
export const other = (L) => (L === "A" ? "B" : "A");
export const startShift = (state, line, empty = EMPTY_N) => ({ ...state, active: line, count: 0, quota: empty + PER_LINE, hold: 0, empty });
// Ulangi line aktif: tiap antrean = line tidak pindah sekali saat kuota tercapai (+15 lagi). d = +1 / -1.
export const holdLine = (state, d) => ({ ...state, hold: Math.max(0, Math.min(HOLD_MAX, (state.hold ?? 0) + d)) });
// Line awal default shift berikut = kebalikan line yang terakhir diisi (count 0 = baru saja pindah, jadi line aktif belum diisi).
export const defaultStart = (state) => (state.count > 0 ? other(state.active) : state.active);
// Belum ada dorongan dandori: line awal shift ini masih boleh diganti.
export const dandoriPending = (state) => state.count === 0 && (state.empty ?? 0) > 0;
export const shotLevel = (n) => (n >= SHOT_MAX ? "max" : n >= SHOT_WARN ? "warn" : null);

// Validasi data (dipakai di browser dan di server /api/state).
const SLOT_RE = /^[ABCRKTF]\d\d$/;
const okCond = (c) => c === "NG" || (c && typeof c === "object" && Object.keys(c).length > 0 && Object.entries(c).every(([k, v]) => (k === "drag" || k === "cope") && v === "NG"));
export function validState(s, slotIds) {
  if (!s || typeof s.slots !== "object" || !Array.isArray(s.outline) || !s.cond || typeof s.cond !== "object") return false;
  const ids = Object.keys(s.slots);
  if (slotIds ? !slotIds.every((id) => id in s.slots) : ids.length !== 86 || !ids.every((id) => SLOT_RE.test(id))) return false;
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const quota = s.quota ?? PER_LINE;
  if (!["A", "B"].includes(s.active) || !int(quota, 1, PER_LINE + EMPTY_N) || !int(s.count, 0, quota - 1)) return false;
  if (!int(s.hold ?? 0, 0, HOLD_MAX) || !int(s.empty ?? 0, 0, EMPTY_N)) return false;
  if (s.kosong !== undefined && !(Array.isArray(s.kosong) && s.kosong.length <= TOTAL && new Set(s.kosong).size === s.kosong.length && s.kosong.every((n) => int(n, 1, TOTAL)))) return false;
  if (!Object.entries(s.cond).every(([no, c]) => +no >= 1 && +no <= TOTAL && okCond(c))) return false;
  const nos = [...Object.values(s.slots).filter((n) => n != null), ...s.outline];
  return nos.length === TOTAL && new Set(nos).size === TOTAL && nos.every((n) => Number.isInteger(n) && n >= 1 && n <= TOTAL);
}
// Dokumen bersama: posisi dasar + shift yang memilikinya + langkah Shikake saat ditulis (lihat shikake.mjs).
// shiftKey null = belum dijangkarkan ke shift mana pun; missed = tutup buku terlewat (posisi perlu dicek manual).
export const validDoc = (d, slotIds) => !!d && validState(d.base, slotIds) &&
  (d.shiftKey === null || (typeof d.shiftKey === "string" && /^\d{4}-\d\d-\d\d#[12]$/.test(d.shiftKey))) &&
  Number.isInteger(d.stepsAt) && d.stepsAt >= 0 && (d.missed === undefined || typeof d.missed === "boolean") &&
  // lots: label lot Shikake per flask yang dicetak sebelum base ditulis, { "37": "2TR#7" }, opsional
  (d.lots === undefined || (!!d.lots && typeof d.lots === "object" && Object.keys(d.lots).length <= TOTAL &&
    Object.entries(d.lots).every(([no, l]) => +no >= 1 && +no <= TOTAL && typeof l === "string" && /^[A-Za-z0-9]{1,8}#\d{1,4}$/.test(l)))) &&
  // shots: jumlah shoot per flask { "37": 912 }, opsional (flask tanpa catatan = 0)
  (d.shots === undefined || (!!d.shots && typeof d.shots === "object" && Object.keys(d.shots).length <= TOTAL &&
    Object.entries(d.shots).every(([no, v]) => +no >= 1 && +no <= TOTAL && Number.isInteger(v) && v >= 0 && v <= 99999))) &&
  (d.shift === "red" || d.shift === "white") &&
  // manual: Disconnect dari Shikake, flask maju sendiri tiap `cycle` detik sejak `epoch` selama running, opsional
  (d.manual === undefined || (!!d.manual && Number.isFinite(d.manual.epoch) && Number.isInteger(d.manual.cycle) &&
    d.manual.cycle >= CYCLE_MIN && d.manual.cycle <= CYCLE_MAX && typeof d.manual.running === "boolean")) &&
  // nextLine: line awal shift berikutnya yang dipilih operator, opsional
  (d.nextLine === undefined || d.nextLine === "A" || d.nextLine === "B") &&
  // ui: tampil/sembunyi panel bersama (skema 2D, isolasi), opsional
  (d.ui === undefined || (!!d.ui && typeof d.ui === "object" && Object.keys(d.ui).length <= 8 && Object.values(d.ui).every((v) => typeof v === "boolean")));

// Mode Disconnect (doc.manual): timer takt sendiri, seperti versi sebelum Shikake.
export const CYCLE_MIN = 5, CYCLE_MAX = 600;
export const manualSteps = (m, nowMs) => (m.running ? Math.max(0, Math.floor((nowMs - m.epoch) / (m.cycle * 1000))) : 0);

// Dokumen versi timer (epoch + cycle + running) → versi Shikake: posisi saat ini jadi base, lalu dijangkarkan
// ke shift aktif begitu data Shikake tersedia (shiftKey null). Dokumen lain dikembalikan apa adanya.
export function migrateDoc(d, nowMs) {
  if (!d || !("epoch" in d) || !Number.isFinite(d.epoch) || !(d.cycle >= 5) || !validState(d.base)) return d;
  const steps = d.running ? Math.max(0, Math.floor((nowMs - d.epoch) / (d.cycle * 1000))) : 0;
  const { epoch, cycle, running, ...rest } = d;
  return { ...rest, base: advance(d.base, steps), shiftKey: null, stepsAt: 0 };
}

// Kondisi per bagian flask: cond[no] = { drag: "NG", cope: "NG" } (bagian yang OK tidak disimpan).
// Data lama menyimpan cond[no] = "NG" untuk satu flask: dibaca sebagai drag dan cope sama-sama NG.
export function condOf(state, no) {
  const c = state.cond[no];
  if (c === "NG") return { drag: "NG", cope: "NG" };
  return { drag: c?.drag === "NG" ? "NG" : "OK", cope: c?.cope === "NG" ? "NG" : "OK" };
}
export const isNG = (state, no) => { const c = condOf(state, no); return c.drag === "NG" || c.cope === "NG"; };

// Posisi line yang kosong (bukan slot Full out).
export const gaps = (state) => Object.keys(state.slots).filter((id) => !id.startsWith("F") && state.slots[id] == null);

// Isi posisi line kosong dengan flask OK yang terakhir masuk Out line.
// Dipakai sekali untuk data v1: bug lama di Pengaturan mendorong flask OK ke Out line dan meninggalkan celah.
export function fillGaps(state) {
  const slots = { ...state.slots }, outline = [...state.outline];
  for (const id of gaps(state)) {
    const i = outline.findLastIndex((no) => !isNG(state, no));
    if (i < 0) break;
    slots[id] = outline.splice(i, 1)[0];
  }
  return { ...state, slots, outline, v: 2 };
}

const range = (area, n, from = 1) => Array.from({ length: n }, (_, i) => `${area}${String(from + i).padStart(2, "0")}`);

// Urutan perjalanan satu putaran, dimulai dari stasiun pisah (T11) di kanan atas.
export function loopOrder(active) {
  return [
    ...range("T", 11).reverse(),          // T11 → T01 (F/Closing), bergerak ke kiri
    ...range(active, PER_LINE).reverse(), // masuk dari kanan, keluar di kiri
    ...range("C", 31),                    // cooling bergerak ke kanan
    ...range("R", 6),
    ...range("K", 5),                     // naik Barashi (kolom kanan) → 43 → kembali ke T11
  ];
}

// Satu langkah: semua flask di loop maju satu posisi. Line yang tidak aktif diam.
// Line pindah setelah `quota` dorongan (15, atau 23 di line dandori), kecuali ada antrean ulangi (hold).
// Selama dandori (empty > 0) flask yang didorong dari F/Closing kosong: dicatat di `kosong` sampai kembali ke Mould (T11).
export function step(state) {
  const order = loopOrder(state.active);
  const slots = { ...state.slots };
  const moves = [];
  order.forEach((id, i) => {
    const to = order[(i + 1) % order.length];
    slots[to] = state.slots[id];
    if (state.slots[id] != null) moves.push({ no: state.slots[id], from: id, to });
  });
  let { active, count, quota = PER_LINE, hold = 0, empty = 0 } = state;
  let kosong = (state.kosong ?? []).filter((no) => !moves.some((m) => m.no === no && m.to === MOULD));
  const pushed = empty > 0 ? state.slots[POUR_IN] : null;
  if (empty > 0) { empty--; if (pushed != null) kosong = [...kosong, pushed]; }
  if (++count >= quota) { if (hold > 0) hold--; else active = other(active); count = 0; quota = PER_LINE; }
  return { state: { ...state, slots, active, count, quota, hold, empty, kosong }, moves, empty: pushed };
}

// Tukar manual: flask standby dari slot Full out `from` masuk ke posisi flask NG `ng` di line,
// flask NG keluar ke Out line. Dipicu operator dari popup flask, tidak otomatis.
export function swapIn(state, ng, from) {
  const slot = Object.keys(state.slots).find((id) => state.slots[id] === ng);
  if (!slot || slot.startsWith("F")) return { error: "Flask ini tidak sedang di line." };
  if (!isNG(state, ng)) return { error: "Hanya flask NG yang bisa diganti." };
  if (!FULL_OUT.includes(from) || state.slots[from] == null) return { error: "Slot Full out itu kosong." };
  const standby = state.slots[from];
  if (isNG(state, standby)) return { error: "Flask standby itu NG." };
  return {
    state: { ...state, slots: { ...state.slots, [slot]: standby, [from]: null }, outline: [...state.outline, ng] },
    ng, standby, from, slot,
  };
}

export function whereIs(state, no) {
  const slot = Object.keys(state.slots).find((id) => state.slots[id] === no);
  if (slot) return { status: slot.startsWith("F") ? "fullout" : "inline", slot };
  if (state.outline.includes(no)) return { status: "outline", slot: null };
  return { status: "none", slot: null };
}

export function counts(state) {
  let inline = 0, fullout = 0;
  for (const [id, no] of Object.entries(state.slots)) if (no != null) id.startsWith("F") ? fullout++ : inline++;
  const ng = Object.keys(state.cond).filter((no) => isNG(state, +no)).length;
  return { inline, fullout, outline: state.outline.length, ng };
}

// Edit manual dari Pengaturan. status: inline | fullout | outline; slot wajib untuk inline/fullout.
// drag/cope: "OK" | "NG" per bagian; cond (satu nilai untuk keduanya) tetap diterima.
export function applyEdit(state, { no, status, slot, cond, drag = cond, cope = cond }) {
  if (!(no >= 1 && no <= TOTAL)) return { error: "Nomor flask tidak valid." };
  if (![drag, cope].every((c) => c === "OK" || c === "NG")) return { error: "Kondisi Drag dan Cope harus OK atau NG." };
  if (status === "fullout" && (drag === "NG" || cope === "NG")) return { error: "Flask NG tidak boleh masuk Full out." };
  // Full out hanya diisi dari Out line (flask yang sudah diperbaiki), atau pindah antar slot Full out
  const from = whereIs(state, no).status;
  if (status === "fullout" && from !== "outline" && from !== "fullout") return { error: "Full out hanya bisa diisi dari Out line." };
  if (status !== "outline") {
    if (!slot || !(slot in state.slots)) return { error: "Pilih slot tujuan." };
    if (slot.startsWith("F") !== (status === "fullout")) return { error: "Slot tidak cocok dengan status." };
  }
  const slots = { ...state.slots };
  const outline = state.outline.filter((n) => n !== no);
  for (const id in slots) if (slots[id] === no) slots[id] = null;
  if (status === "outline") outline.push(no);
  else {
    const occupant = slots[slot];
    if (occupant != null) outline.push(occupant); // aturan 3: penghuni lama ke Out line
    slots[slot] = no;
  }
  const condMap = { ...state.cond };
  if (drag === "NG" || cope === "NG") condMap[no] = { ...(drag === "NG" && { drag }), ...(cope === "NG" && { cope }) }; else delete condMap[no];
  return { state: { ...state, slots, outline, cond: condMap } };
}
