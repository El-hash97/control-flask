// Tampilan + animasi Control Flask. Engine (initialState, step, swapIn, ...) di-inline sebelum file ini.
const KEY = "controlFlask.v1";
const NS = "http://www.w3.org/2000/svg";
const $ = (s, r = document) => r.querySelector(s);
const pad2 = (n) => String(n).padStart(2, "0");
const STATUS = { inline: "Inline", fullout: "Full out", outline: "Out line", none: "—" };
const SLOT_IDS = LAYOUT.slots.map((s) => s.id);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

// ---------- data bersama
// Dokumen { base, shiftKey, stepsAt, missed, shift, ui } disimpan di Neon lewat /api/state (tanpa server: localStorage).
// Jam induk = papan Shikake (ikut terkirim di GET /api/state): posisi = advance(base, langkah Shikake − stepsAt),
// dihitung sama di setiap perangkat, jadi layar yang hanya menonton tidak menulis. Yang menulis: edit, shift,
// import, reset, dan tutup buku di pergantian shift (reconcile, hasilnya sama di semua perangkat).
const DOC_KEY = KEY + ".doc";
const prefs = Object.assign({ view: "top" }, JSON.parse(localStorage.getItem(KEY + ".prefs") || "{}")); // hanya pilihan tampilan per perangkat
const savePrefs = () => localStorage.setItem(KEY + ".prefs", JSON.stringify(prefs));
function migrateLocal() {
  // data lama browser ini (v1/v2) jadi dokumen; kondisi diganti hasil lembar cek terbaru
  let base = initialState(LAYOUT);
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (validState(s, SLOT_IDS)) base = { ...(s.v === 2 ? s : fillGaps(s)), v: 2, cond: structuredClone(LAYOUT.cond ?? {}) };
  } catch {}
  return { base, shiftKey: null, stepsAt: 0, shift: prefs.shift === "white" ? "white" : "red" };
}
function localDoc() { try { const d = migrateDoc(JSON.parse(localStorage.getItem(DOC_KEY)), Date.now()); if (validDoc(d, SLOT_IDS)) return d; } catch {} return migrateLocal(); }
let doc = localDoc(), version = 0, remote = false, clockOff = 0, applied = 0;
let board = null; // papan Shikake terakhir; null = tidak tersedia (flask diam di posisi terakhir)
const now = () => Date.now() + clockOff; // jam server, supaya semua perangkat menghitung langkah yang sama
const taktSec = () => doc.manual?.cycle ?? board?.shiftConfig.tTimeSec ?? 48;
const moveMs = () => Math.min(3000, taktSec() * 400);
const swapMs = () => Math.min(4000, taktSec() * 500);
// langkah sejak doc ditulis; Disconnect → timer takt sendiri; Shikake tidak tersedia → tahan di langkah yang sudah tampil
const due = () => (doc.manual ? manualSteps(doc.manual, now()) : dueSteps(doc, board, now()) ?? applied);
let state = advance(doc.base, (applied = due()));
localStorage.setItem(DOC_KEY, JSON.stringify(doc));

// ---------- elemen SVG
const el = (tag, attrs = {}, html = "") => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.innerHTML = html; return e; };
// rangka 50 px = jarak antar slot, jadi flask di baris saling menempel (saling dorong); telinga di sisi atas/bawah
const HALF = (no) => `<rect class="ear" x="-8" y="-25" width="16" height="5" rx="1.5"/><rect class="ear" x="-8" y="20" width="16" height="5" rx="1.5"/>
<rect class="frame" x="-25" y="-21" width="50" height="42" rx="3"/><rect class="bevel" x="-22.5" y="-18.5" width="45" height="37" rx="2"/>
<rect class="sand" x="-19" y="-15" width="38" height="30" rx="2"/>
${[[-22.5, -18.5], [22.5, -18.5], [-22.5, 18.5], [22.5, 18.5]].map(([x, y]) => `<circle class="bolt" cx="${x}" cy="${y}" r="1.1"/>`).join("")}
<circle class="pin" cx="-22.5" cy="0" r="1.8"/><circle class="pin" cx="22.5" cy="0" r="1.8"/>
<rect class="plate" x="-14" y="-10" width="28" height="20" rx="2"/><text y="1">${pad2(no)}</text>`;

// tiap flask punya dua gambar: tampak atas (rep-top) dan 3D isometrik (rep-iso); CSS menampilkan salah satunya
const ISO_HALF = (no) => FLASK3D.replace(">00<", `>${pad2(no)}<`);
const flaskEls = new Map();
const layer = $("#flasks");
for (let no = 1; no <= TOTAL; no++) {
  const g = el("g", { class: "fl", "data-no": no, tabindex: 0, role: "button", "aria-label": `Flask ${pad2(no)}` });
  const top = el("g", { class: "rep-top" }), iso = el("g", { class: "rep-iso" });
  const b = el("g", { class: "half" }, HALF(no)), a = el("g", { class: "half" }, HALF(no));
  const b3 = el("g", { class: "half" }, ISO_HALF(no)), a3 = el("g", { class: "half" }, ISO_HALF(no));
  top.append(b, a); iso.append(b3, a3);
  g.append(top, iso);
  Object.assign(g, { _a: a, _b: b, _a3: a3, _b3: b3, _iso: iso });
  layer.append(g); flaskEls.set(no, g);
}
const CAR = `<rect class="motor" x="-11" y="-34" width="22" height="8" rx="1.5"/>
<rect class="wheel" x="-19" y="-24" width="8" height="11" rx="2"/><rect class="wheel" x="11" y="-24" width="8" height="11" rx="2"/>
<rect class="wheel" x="-19" y="13" width="8" height="11" rx="2"/><rect class="wheel" x="11" y="13" width="8" height="11" rx="2"/>
<rect class="deck" x="-29" y="-27" width="58" height="54" rx="4"/><rect class="deck-in" x="-25" y="-23" width="50" height="46" rx="2.5"/>
${[-18, -9, 0, 9, 18].map((x) => `<line class="roll" x1="${x}" y1="-21" x2="${x}" y2="21"/>`).join("")}
${[[-25.5, -23.5], [25.5, -23.5], [-25.5, 23.5], [25.5, 23.5]].map(([x, y]) => `<circle class="bolt" cx="${x}" cy="${y}" r="1.2"/>`).join("")}`;
const carEls = {}, carY = {};
for (const name of ["left", "mid", "st"]) { carEls[name] = el("g", { class: "car" }, `<g class="rep-top">${CAR}</g><g class="rep-iso">${CAR3D}</g>`); $("#cars").append(carEls[name]); }
function setCar(name, y) {
  carY[name] = y;
  const [sx, sy] = toScreen(G.cars[name].x, y);
  carEls[name].setAttribute("transform", `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`);
}
Object.assign(carY, { left: G.rows[state.active], mid: G.cars.mid.rest, st: G.cars.st.rest }); // digambar oleh setView di akhir

// ---------- posisi
const PAIR = 50;
function poseOf(id) { const s = G.slots[id]; return { x: s.x, y: s.y, s: s.x2 ? s.x2 - s.x : 0, k: 1 }; }
function outlinePose(i, n) {
  const o = G.outline, w = o.x1 - o.x0 - 24, h = o.y1 - o.y0 - 34;
  let k = 1;
  while (k > 0.3 && Math.floor(w / (54 * k)) * Math.floor(h / (50 * k)) < n) k -= 0.05;
  const cols = Math.floor(w / (54 * k));
  return { x: o.x0 + 12 + 27 * k + (i % cols) * 54 * k, y: o.y0 + 28 + 25 * k + Math.floor(i / cols) * 50 * k, s: 0, k };
}
// ---------- mode tampilan: top view atau 3D isometrik (lantai denah dipetakan dengan matriks afine G.iso.m)
let view = "top";
let [ma, mb, mc, md, me, mf] = G.iso.m; // berubah saat kamera 3D diputar
const toScreen = (x, y) => (view === "iso" ? [ma * x + mc * y + me, mb * x + md * y + mf] : [x, y]);
function setPose(g, p) {
  g._p = p; // pose terakhir, dibaca skema 2D konsol
  const f = Math.min(1, p.s / PAIR);
  const [sx, sy] = toScreen(p.x, p.y);
  g.setAttribute("transform", `translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${p.k.toFixed(3)})`);
  if (view === "iso") {
    // drag di lantai, cope duduk di atasnya saat tertutup; saat terpisah (line atas) cope bergeser ke samping di lantai
    g._depth = p.x * G.iso.v[0] + p.y * G.iso.v[1];
    g._b3.setAttribute("transform", `translate(${(ma * p.s).toFixed(1)} ${(mb * p.s).toFixed(1)})`);
    g._a3.setAttribute("transform", `translate(0 ${(-G.iso.zk * G.iso.h * (1 - f)).toFixed(1)})`);
    const coneFirst = f > 0.5 && G.iso.v[0] >= 0; // terpisah: yang lebih jauh dari kamera digambar dulu; tertumpuk: drag dulu
    if (coneFirst !== (g._iso.firstChild === g._a3)) g._iso.prepend(coneFirst ? g._a3 : g._b3);
  } else {
    const off = 3 * (1 - f); // tunggal: drag mengintip di bawah cope (tertumpuk)
    g._b.setAttribute("transform", `translate(${p.s.toFixed(1)} ${off.toFixed(1)})`); // geser ke bawah saja agar tidak menimpa tetangga
  }
}
// di 3D, flask yang lebih dekat ke penonton digambar belakangan
let drawn = [];
function sortDepth() {
  if (view !== "iso") return;
  const order = [...flaskEls.values()].sort((a, b) => a._depth - b._depth);
  if (order.some((g, i) => g !== drawn[i])) { layer.append(...order); drawn = order; }
}
function setView(v) {
  view = v === "iso" || v === "pabrik" ? v : "top";
  prefs.view = view; savePrefs();
  document.body.dataset.view = view;
  $(".static").setAttribute("transform", view === "iso" ? `matrix(${G.iso.m.join(" ")})` : "");
  $("#callouts").setAttribute("transform", floorTf());
  placeStage();
  document.querySelectorAll("button[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === view || (b.dataset.view === "top" && view === "iso"))));
  $(".map").setAttribute("aria-label", view === "iso" ? "Layout flask 3D isometrik" : "Layout flask tampak atas");
  if (view === "pabrik") PABRIK.openPabrik($(".pabrik"), LAYOUT, () => ({ state, shots, takt: taktSec(), left: secLeft(), run: moving(), status: status().text, kind: status().kind }), { flask: openFlask, machine: showAnim, label: (no) => flaskEls.get(no).getAttribute("aria-label") }); else PABRIK.closePabrik($(".pabrik"));
  for (const name in carY) setCar(name, carY[name]);
  render(); // juga saat animasi berjalan: flask yang diam dan lencana Live ikut berpindah mode
  setCam(cam, false); // kotak kamera dihitung ulang di mode baru
}

// ---------- render
function render() {
  labels = lotLabels(); shots = shotsNow();
  for (const no of state.kosong ?? []) labels[no] = "KOSONG"; // flask kosong dandori sampai keluar Barashi
  for (const id of SLOT_IDS) { const no = state.slots[id]; if (no != null) { place(no, poseOf(id), id.startsWith("F") ? "fullout" : "inline"); flaskEls.get(no).dataset.area = id[0] === "R" ? "C" : id[0]; } }
  state.outline.forEach((no, i) => { place(no, outlinePose(i, state.outline.length), "outline"); flaskEls.get(no).dataset.area = "O"; });
  sortDepth(); groupLots(); drawLots();
  if (!anim) setCar("left", G.rows[state.active]);
  const c = counts(state);
  c.ok = TOTAL - c.ng; // flask yang Drag dan Cope-nya OK, di mana pun posisinya
  for (const key in c) $(`[data-count="${key}"]`).textContent = c[key];
  // konteks + bar kapasitas tiap KPI: terhadap posisi line, slot standby, atau total flask
  const POS = SLOT_IDS.length - 3;
  const kpi = {
    inline: [c.inline / POS, `${c.inline} dari ${POS} posisi terisi`],
    ok: [c.ok / TOTAL, `${c.ok} dari ${TOTAL} flask`],
    fullout: [c.fullout / 3, `${3 - c.fullout} dari 3 slot standby kosong`],
    outline: [c.outline / TOTAL, c.outline ? `${c.outline} flask sedang perbaikan` : "Tidak ada perbaikan"],
    ng: [c.ng / TOTAL, c.ng ? `${c.ng} flask perlu diganti` : "Semua flask OK"],
  };
  for (const key in kpi) {
    $(`[data-bar="${key}"]`).style.transform = `scaleX(${Math.min(1, kpi[key][0]).toFixed(3)})`;
    $(`[data-sub="${key}"]`).textContent = kpi[key][1];
  }
  $('[data-kpi="ng"]').toggleAttribute("data-alert", c.ng > 0);
  const ngInline = Object.keys(state.cond).some((n) => isNG(state, +n) && whereIs(state, +n).status === "inline");
  const empty = gaps(state).length;
  // Full out minimal 2 standby
  const warn = empty ? `${empty} posisi line kosong, isi lewat Pengaturan`
    : c.fullout === 0 ? (ngInline ? "Full out kosong, flask NG belum bisa ditukar" : "Full out kosong, minimal 2 standby")
    : c.fullout < 2 ? `Full out tinggal ${c.fullout}, minimal 2 standby` : "";
  const lv = Object.values(shots).map(shotLevel), nMax = lv.filter((l) => l === "max").length, nWarn = lv.filter((l) => l === "warn").length;
  const shotWarn = [nMax && `${nMax} flask capai ${SHOT_MAX} shoot`, nWarn && `${nWarn} flask ≥ ${SHOT_WARN} shoot`].filter(Boolean).join(", ");
  const warnAll = [doc.missed && "Tutup buku shift terlewat, cek posisi flask manual", warn, shotWarn].filter(Boolean).join(" · ");
  $(".warn span").textContent = warnAll;
  $(".warn").hidden = !warnAll;
  renderTools();
  refreshDialogs();
  drawConsole();
  if (view === "pabrik") PABRIK.syncPabrik();
}
function place(no, pose, st) {
  const g = flaskEls.get(no);
  setPose(g, pose);
  g.dataset.st = st;
  const c = condOf(state, no), ng = c.drag === "NG" || c.cope === "NG";
  g.toggleAttribute("data-ng", ng); // tampak atas: seluruh flask berkedip
  g._a3.toggleAttribute("data-ng", c.cope === "NG"); // 3D: hanya bagian yang NG (cope di atas, drag di bawah)
  g._b3.toggleAttribute("data-ng", c.drag === "NG");
  const lot = st === "inline" ? labels[no] : null;
  g.toggleAttribute("data-empty", lot === "KOSONG");
  g.setAttribute("aria-label", `Flask ${pad2(no)}, ${STATUS[st]}${lot === "KOSONG" ? ", kosong (dandori)" : lot ? `, lot ${lot.replace("#", " ")}` : ""}${ng ? `, ${ngParts(c)}` : ""}, ${shots[no] ?? 0} shoot`);
  const sl = shotLevel(shots[no] ?? 0);
  if (sl) g.dataset.shot = sl; else delete g.dataset.shot;
}
// ---------- label lot Shikake: lot yang sedang berjalan di Shikake masuk ke flask yang baru keluar dari F/Closing (T01)
// ke awal pouring; label menempel sampai flask selesai Barashi dan kembali ke Mould M/C (T11)
let labels = {};
// kelima flask satu lot membawa labelnya; di peta digambar satu garis siku per kelompok (lihat groupLots)
// label setelah n langkah dari d.base: simpanan d.lots + flask yang masuk pouring di langkah shift d.stepsAt+1 … +n
// (langkah 1–8 shift = flask kosong dandori, jadi langkah lot = langkah shift − emptyIn)
function lotLabelsFor(d, b, n) {
  const out = { ...(d.lots ?? {}) };
  let s = d.base;
  for (let i = 1; i <= n; i++) {
    const r = step(s); s = r.state;
    for (const m of r.moves) if (m.to === MOULD) delete out[m.no]; // selesai Barashi: label dilepas
    const no = r.moves.find((m) => m.from === POUR_IN)?.no, k = d.stepsAt + i - emptyIn(b), l = lotForStep(b, k);
    if (no == null) continue;
    if (l) out[no] = l; else delete out[no];
  }
  return out;
}
const lotLabels = () => (doc.manual ? {} : board && doc.shiftKey === shiftClock(board, now()).key ? lotLabelsFor(doc, board, applied) : { ...(doc.lots ?? {}) });
// disimpan ke dokumen hanya untuk flask yang masih di line (yang ke Out line/Full out kehilangan labelnya)
// shoot per flask saat ini: catatan dokumen + flask yang masuk pouring sejak dokumen ditulis
let shots = {};
const shotsNow = () => shotsAfter(doc.base, doc.shots, applied);
const keepInline = (lots, s) => Object.fromEntries(Object.entries(lots).filter(([no]) => whereIs(s, +no).status === "inline"));
const lotColor = (code) => board?.products?.find((p) => p.code === code)?.color ?? "#64748b";
// satu garis siku per lot per area: lot yang terbelah (mis. 3 di pouring, 2 di cooling) jadi dua label
let lotGroups = [];
function groupLots() {
  const m = new Map();
  for (const id of SLOT_IDS) {
    const no = state.slots[id], lot = no != null && !id.startsWith("F") && labels[no];
    if (!lot) continue;
    const area = id[0] === "R" ? "C" : id[0], key = `${lot}|${area}`; // R satu baris dengan cooling
    if (!m.has(key)) m.set(key, { lot, area, els: [], ids: [] });
    m.get(key).els.push(flaskEls.get(no)); m.get(key).ids.push(id);
  }
  lotGroups = [...m.values()];
}
const BAR = 14, STEM = 18;
function drawLots() {
  const iso = view === "iso";
  let h = "";
  for (const { lot, area, els, ids } of lotGroups) {
    const ps = els.map((g) => g._p), span = (k) => Math.max(...ps.map((p) => p[k])) - Math.min(...ps.map((p) => p[k]));
    // garis di atas flask; kolom tegak (Barashi) di tampak atas: di sisi kiri; kelompok di R06 (di bawah kolom Barashi): di bawah
    const side = !iso && span("y") > span("x"), under = !iso && !side && ids.includes("R06");
    const d = side ? [-1, 0] : under ? [0, 1] : [0, -1], a = iso ? G.iso.zk * G.iso.h * 2 : side ? 25 : 22;
    const pts = ps.map((p) => { const [x, y] = toScreen(p.x + p.s / 2, p.y); return [x + a * d[0], y + a * d[1]]; });
    let A = pts[0], B = pts[0], far = -1; // ujung kelompok: pasangan titik terjauh
    for (const p of pts) for (const q of pts) { const l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (l > far) { far = l; A = p; B = q; } }
    const off = (p, n) => [p[0] + n * d[0], p[1] + n * d[1]], f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    const A2 = off(A, BAR), B2 = off(B, BAR), M = [(A2[0] + B2[0]) / 2, (A2[1] + B2[1]) / 2], P = off(M, STEM), c = off(P, side ? 24 : 9);
    const [code, n] = lot.split("#"), fill = n ? lotColor(code) : "#94a3b8"; // tanpa nomor = KOSONG
    const [r, gg, bb] = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16) || 0);
    const ink = r * 0.299 + gg * 0.587 + bb * 0.114 > 160 ? "#18181b" : "#fff";
    const dim = focus && focus !== area ? ' class="lot dim"' : ' class="lot"';
    h += `<g${dim}${n ? "" : " data-empty"}><path d="M${f(A)}L${f(A2)}L${f(B2)}L${f(B)}M${f(M)}L${f(P)}"/>`
      + `<rect x="${(c[0] - 24).toFixed(1)}" y="${(c[1] - 9).toFixed(1)}" width="48" height="18" rx="9" style="fill:${fill}"/>`
      + `<text x="${c[0].toFixed(1)}" y="${(c[1] + 0.5).toFixed(1)}" style="fill:${ink}">${n ? `${code}·${n}` : code}</text></g>`;
  }
  $("#lots").innerHTML = h;
}
// langkah ditahan di perangkat ini selama Pengaturan terbuka (slot di form tidak basi); dikejar lagi saat ditutup
let dragging = null; // drag & drop tukar flask sedang berlangsung: langkah line ditahan sebentar
function canRun() { return !$("#dlg-settings").open && !dragging; }
const status = () => (doc.manual ? { kind: doc.manual.running ? "run" : "pause", text: `Disconnect · ${doc.manual.running ? "Live" : "Jeda"}` }
  : board ? lineStatus(board, now()) : { kind: "offline", text: remote ? "Shikake offline" : "Tanpa Shikake (mode lokal)" });
const moving = () => canRun() && status().kind === "run";
const canAnimate = () => !document.hidden && !reduce.matches && view !== "pabrik"; // Pabrik 3D mengalirkan flask sendiri (pabrik3d.mjs)
function renderTools() {
  const run = moving(), st = status(), badge = $("[data-line]");
  badge.dataset.kind = st.kind; badge.textContent = st.text;
  badge.title = doc.manual ? `Disconnect dari Shikake: flask maju sendiri tiap ${taktSec()} detik` : `Status line dari Shikake · takt ${taktSec()} detik`;
  const play = $("[data-play]"), on = !!doc.manual?.running;
  play.hidden = !doc.manual;
  if (play.dataset.state !== String(on)) { play.innerHTML = on ? ICON.pause : ICON.play; play.dataset.state = on; }
  play.setAttribute("aria-label", on ? "Jeda line (semua perangkat)" : "Jalankan line (semua perangkat)"); play.title = play.getAttribute("aria-label");
  renderLive(run);
  drawHero();
  renderLineCtl();
}
// ---------- kontrol line (bar atas): ulangi line aktif, line awal shift, mulai dandori (Disconnect)
const startLineNow = () => (dandoriPending(state) ? state.active : doc.nextLine ?? defaultStart(state));
let ctlHtml = "";
function renderLineCtl() {
  const L = state.active, hold = state.hold ?? 0, pend = dandoriPending(state), sl = startLineNow();
  let h = doc.manual
    ? `<button type="button" class="sync" data-dandori title="Awal shift: reset hitungan line, 8 flask kosong lalu 15 isi">Mulai dandori</button>`
    : `<button type="button" class="sync" data-start-line title="${pend ? "Line awal shift ini (sebelum dorongan dandori pertama)" : "Line awal shift berikutnya"}: klik untuk ganti">${pend ? "Line awal" : "Shift berikut"}: Line ${sl} ⇄</button>`;
  h += hold
    ? `<button type="button" class="sync" data-hold data-on title="Tambah satu ulangan lagi">Line ${L} diulang +${hold * PER_LINE}</button><button type="button" class="sync" data-hold-cancel aria-label="Batalkan satu ulangan Line ${L}">Batal</button>`
    : `<button type="button" class="sync" data-hold title="Saat kuota tercapai, Line ${L} tidak pindah dan menerima 15 flask lagi">Ulangi Line ${L} +${PER_LINE}</button>`;
  if (h !== ctlHtml) $("[data-line-ctl]").innerHTML = ctlHtml = h;
}
$("[data-line-ctl]").addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if ("holdCancel" in b.dataset) { catchUp(); commit(holdLine(state, -1)); return render(); }
  if ("hold" in b.dataset) {
    const L = state.active, left = (state.quota ?? PER_LINE) - state.count;
    if (!(await ask({ title: `Ulangi Line ${L}?`, text: `Setelah ${left} dorongan lagi, line tidak pindah ke Line ${other(L)}: Line ${L} menerima ${PER_LINE} flask lagi. Berlaku untuk semua layar dan bisa dibatalkan sebelum pergantian.`, yes: `Ulangi Line ${L}`, tone: "go" }))) return;
    catchUp(); commit(holdLine(state, 1)); return render();
  }
  if ("startLine" in b.dataset) {
    catchUp();
    const L = other(startLineNow());
    if (dandoriPending(state)) commit(startShift(state, L, state.empty)); // belum ada dorongan: shift ini ikut pindah
    else { doc = { ...doc, nextLine: L }; persist(); }
    return render();
  }
  if ("dandori" in b.dataset) {
    catchUp();
    const def = defaultStart(state);
    const r = await ask({ title: "Mulai dandori (awal shift)?", text: `Hitungan line di-reset: ${EMPTY_N} flask kosong lalu ${PER_LINE} flask isi masuk line yang dipilih, lalu bergantian ${PER_LINE}/${PER_LINE}. Default kebalikan line terakhir (Line ${other(def)}).`, yes: `Mulai di Line ${def}`, alt: `Line ${other(def)}`, tone: "go" });
    if (!r) return;
    catchUp(); commit(startShift(state, r === "alt" ? other(def) : def), { manual: { running: true, epoch: now() } }); render(); schedule();
  }
});
// pouring line yang sedang diisi: latar hijau di lantai + lencana "Live n/15" (di dalam grup lantai, jadi ikut mode 3D)
function renderLive(run) {
  const a = state.active, first = G.slots[`${a}01`], last = G.slots[`${a}15`];
  const x = first.x - 34, y = first.y - 31, w = last.x - first.x + 68, h = 62;
  $("#live").innerHTML = `<rect class="live-band${run ? "" : " paused"}" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>`;
  // lencana di lapisan teratas (tidak tertutup flask di mode 3D), di bawah ujung kiri line: sisi atas untuk label lot
  // lencana di koordinat denah; di 3D grup #live-badge dipetakan ke lantai (rebah, seperti label line)
  $("#live-badge").setAttribute("transform", floorTf());
  $("#live-badge").innerHTML = `<g class="live-badge${run ? "" : " paused"}" transform="translate(${x} ${y + h + 6})"><rect width="${run ? 264 : 190}" height="28" rx="14"/>
<circle cx="16" cy="14" r="4"/><text x="28" y="14">${run ? "Live" : "Jeda"} · Line ${a}</text><text class="live-count" x="176" y="14">${state.count}/${state.quota ?? PER_LINE}</text>
${run ? `<rect class="live-cd-bg" x="186" y="4" width="72" height="20" rx="10"/><text class="live-cd" x="222" y="14" data-cd></text>` : ""}</g>`;
  tickCountdown();
}
// detik sampai langkah berikutnya; null = tidak ada
function secLeft() {
  const m = doc.manual, c = !m && board && shiftClock(board, now());
  return m ? (m.epoch + (applied + 1) * m.cycle * 1000 - now()) / 1000 : c?.matches ? nextStepIn(board, c.t) : null;
}
// hitung mundur ke langkah berikutnya (cycle time), diperbarui 4× per detik
function tickCountdown() {
  const t = $("#live-badge [data-cd]");
  if (!t) return;
  const left = secLeft(), text = anim ? "jalan" : left == null ? "—" : `${Math.ceil(left)} dtk`;
  if (t.textContent !== text) t.textContent = text;
}
setInterval(tickCountdown, 250);
// tanggal, jam, shift, dan PIC di navbar
const PIC = { red: "Bernad", white: "Sigit" };
const tickClock = () => {
  const now = new Date(), t = $("[data-clock]");
  t.textContent = now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }); t.dateTime = now.toISOString();
  $("[data-date]").textContent = now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("[data-date-short]").textContent = now.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};
tickClock(); setInterval(tickClock, 15000);
const shiftSel = $("[data-shift]");
const renderShift = () => { shiftSel.value = doc.shift; shiftSel.dataset.shift = doc.shift; $("[data-pic]").textContent = PIC[doc.shift]; };
shiftSel.addEventListener("change", () => { doc = { ...doc, shift: shiftSel.value }; persist(); renderShift(); refreshDialogs(); });
renderShift();

// ---------- animasi
let anim = null, timer = 0;
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
function sample(kf, u) {
  if (u <= kf[0].t) return kf[0];
  for (let i = 1; i < kf.length; i++) {
    if (u <= kf[i].t) {
      const a = kf[i - 1], b = kf[i], t = b.t === a.t ? 1 : ease((u - a.t) / (b.t - a.t));
      const r = {};
      for (const key of ["x", "y", "s", "k"]) if (key in b) r[key] = lerp(a[key] ?? b[key], b[key], t);
      return r;
    }
  }
  return kf[kf.length - 1];
}
function play(a) { anim = { ...a, start: performance.now() }; profile = a.cars; curU = 0; drawConsole(); requestAnimationFrame(frame); }
function frame(now) {
  if (!anim) return;
  const u = Math.min(1, (now - anim.start) / anim.dur);
  for (const t of anim.tracks) setPose(t.el, { k: 1, ...sample(t.kf, u) });
  sortDepth(); drawLots();
  for (const c of anim.cars) setCar(c.name, sample(c.kf, u).y);
  consoleFrame(u);
  if (u < 1) requestAnimationFrame(frame);
  else { const done = anim.done; anim = null; done(); }
}
const at = (p, t) => ({ t, ...p });

function stepAnim(prev, moves, next) {
  const line = prev.active, ly = G.rows[line], M = G.cars.mid, L = G.cars.left;
  const tracks = moves.map((m) => {
    const A = poseOf(m.from), B = poseOf(m.to);
    let kf;
    // 0–.25 ambil, .25–.55 transfer car jalan, .55–.8 dorong, .8–1 transfer car kembali ke tengah Line A/B
    if (m.from === "T01") kf = [at(A, 0), { t: 0.25, x: M.x, y: G.rows.T, s: 0 }, { t: 0.55, x: M.x, y: ly, s: 0 }, at(B, 0.8)]; // cope ditumpuk di F/Closing
    else if (m.from === `${line}01`) kf = [at(A, 0), { t: 0.25, x: L.x, y: ly, s: 0 }, { t: 0.55, x: L.x, y: G.rows.C, s: 0 }, at(B, 0.8)];
    else kf = [at(A, 0), at(A, 0.55), at(B, 0.8)];
    return { el: flaskEls.get(m.no), kf };
  });
  const car = (name, pick, drop, rest) => ({ name, kf: [{ t: 0, y: carY[name] }, { t: 0.25, y: pick }, { t: 0.55, y: drop }, { t: 0.8, y: drop }, { t: 1, y: rest }] });
  const cars = [car("mid", G.rows.T, ly, G.cars.mid.rest), car("left", ly, G.rows.C, G.rows[next.active])]; // kiri standby di line yang bergerak berikutnya
  return { tracks, cars, line };
}
// animasi tukar manual: flask NG keluar ke Out line, standby dari Full out masuk ke posisinya
function swapAnim(x) {
  const A = poseOf(x.slot), F = poseOf(x.from);
  const O = outlinePose(x.state.outline.length - 1, x.state.outline.length);
  return {
    tracks: [
      { el: flaskEls.get(x.ng), kf: [at(A, 0), at({ ...O, s: 0 }, 0.5), at(O, 1)] },
      { el: flaskEls.get(x.standby), kf: [at(F, 0), at(F, 0.4), at(A, 1)] },
    ],
    cars: [],
  };
}
function doSwap(ng, from) {
  catchUp();
  const x = swapIn(state, ng, from);
  if (x.error) return ask({ title: "Tidak bisa ditukar", text: x.error, yes: "Tutup", cancel: false });
  const a = swapAnim(x);
  commit(x.state);
  const fin = () => { render(); schedule(); };
  if (canAnimate()) play({ ...a, dur: swapMs(), done: fin }); else { anim = null; fin(); }
}
function schedule() {
  clearTimeout(timer); renderTools();
  if (canRun() && !anim) timer = setTimeout(tick, 1000);
}
// kejar langkah yang terlewat tanpa animasi (tab tersembunyi, Pengaturan terbuka, halaman baru dibuka)
function catchUp(keep = 0) {
  const d = due();
  if (anim) return false;
  // Shikake dikoreksi mundur (line stop diinput belakangan, plan direset): hitung ulang dari base
  if (d < applied) { state = advance(doc.base, (applied = d)); return true; }
  const t = d - keep;
  if (t <= applied) return false;
  state = advance(state, t - applied); applied = t; return true;
}
function tick() {
  if (anim || !canRun()) return;
  if (due() <= applied) { if (catchUp()) render(); return schedule(); }
  if (!canAnimate()) { catchUp(); render(); return schedule(); }
  if (catchUp(1)) render(); // tertinggal banyak: lompat, lalu animasikan langkah terakhir saja
  const prev = state, r = step(state);
  state = r.state; applied++;
  play({ ...stepAnim(prev, r.moves, r.state), dur: moveMs(), done: afterStep });
}
function afterStep() { render(); schedule(); }
document.addEventListener("visibilitychange", () => { schedule(); pull(); });
reduce.addEventListener("change", schedule);

// ---------- simpan & sinkron
// perubahan lokal jadi dokumen baru: posisi saat ini sebagai base, langkah Shikake saat ini sebagai stepsAt.
// Edit manual berarti operator sudah memegang posisi, jadi peringatan tutup buku terlewat dihapus.
// Disconnect: fase timer dipertahankan (epoch maju sebanyak langkah yang sudah diterapkan); patch.manual digabung ke situ,
// patch { manual: undefined } = Connect lagi.
function commit(newState, patch = {}) {
  const m = doc.manual && { ...doc.manual, epoch: doc.manual.running ? doc.manual.epoch + applied * doc.manual.cycle * 1000 : now() };
  const manual = "manual" in patch ? patch.manual && { ...m, ...patch.manual } : m;
  if (newState.kosong) newState = { ...newState, kosong: newState.kosong.filter((no) => whereIs(newState, no).status === "inline") };
  doc = { ...doc, base: newState, stepsAt: doc.stepsAt + applied, missed: false, lots: keepInline(lotLabels(), newState), shots: shotsNow(), ...patch, manual };
  applied = 0; state = newState;
  persist();
}
let saving = Promise.resolve();
function persist() {
  localStorage.setItem(DOC_KEY, JSON.stringify(doc));
  if (!remote) return;
  saving = saving.then(async () => {
    try {
      const r = await fetch("/api/state", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ doc, version }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { version = j.version; return setSync("ok"); }
      if (r.status === 409 && validDoc(j.doc, SLOT_IDS)) { adopt(j); return setSync("ok", "Perubahan tertimpa data dari perangkat lain, ulangi bila perlu"); }
      setSync("err");
    } catch { setSync("err"); }
  });
}
// pakai dokumen dari server: posisi dihitung ulang dari waktu sekarang (tanpa animasi)
function adopt(j) {
  doc = migrateDoc(j.doc, now()); version = j.version;
  if (j.now) clockOff = j.now - Date.now();
  localStorage.setItem(DOC_KEY, JSON.stringify(doc));
  anim = null;
  state = advance(doc.base, (applied = due()));
  render(); renderShift(); schedule(); applyParts();
}
// papan Shikake baru: tutup buku bila shift sudah berganti, lalu kejar/mundur ke langkah yang benar
function useBoard(b) {
  board = b;
  if (doc.manual) { if (!anim && catchUp()) render(); return schedule(); } // Disconnect: Shikake diabaikan
  // awal shift baru: hitungan line di-reset, dandori di line pilihan (nextLine) atau kebalikan line terakhir
  const start = (b) => startShift(b, doc.nextLine ?? defaultStart(b), emptyIn(board));
  const r = board && reconcile(doc, board, now(), advance, start);
  if (r) {
    if (doc.shiftKey != null) delete r.nextLine; // sudah dipakai
    // tutup buku: flask yang dicetak di shift lama tetap membawa lotnya (masih di pouring/cooling)
    if (r.base !== doc.base) {
      const n = Math.max(0, stepsAt(board, board.shiftConfig.endMin) - doc.stepsAt);
      r.lots = keepInline(lotLabelsFor(doc, board, n), r.base);
      r.shots = shotsAfter(doc.base, doc.shots, n);
    }
    anim = null; doc = r; state = advance(doc.base, (applied = due())); persist(); render();
  }
  else if (!anim && catchUp()) render();
  schedule();
}
async function pull() {
  if (!remote || document.hidden) return;
  try {
    const r = await fetch("/api/state", { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    clockOff = j.now - Date.now();
    if (j.version !== version && validDoc(migrateDoc(j.doc, now()), SLOT_IDS)) adopt(j);
    useBoard(j.shikake ?? null);
    setSync("ok");
  } catch { setSync("err"); }
}
async function connect() {
  try {
    const r = await fetch("/api/state", { cache: "no-store" });
    if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) throw new Error("tanpa server");
    const j = await r.json();
    remote = true; clockOff = j.now - Date.now();
    const d = migrateDoc(j.doc, now());
    if (validDoc(d, SLOT_IDS)) { adopt(j); if (d !== j.doc) persist(); } // dokumen versi timer: tulis versi baru
    else { version = j.version; persist(); } // server kosong: isi dari perangkat ini
    useBoard(j.shikake ?? null);
    setSync("ok");
    setInterval(pull, 5000);
  } catch { remote = false; setSync("local"); }
}
function setSync(kind, note = "") {
  const el = $("[data-sync]");
  el.dataset.kind = kind;
  el.textContent = note || { ok: "Tersinkron", err: "Gagal sinkron", local: "Mode lokal" }[kind];
  el.title = kind === "local" ? "Tanpa server: data hanya di browser ini" : kind === "err" ? "Server/database tidak bisa dihubungi, dicoba lagi tiap 5 detik" : "Data bersama di database";
}

// ---------- dialog konfirmasi bertema (pengganti confirm/alert bawaan browser)
const dlgConfirm = $("#dlg-confirm");
// alt: tombol pilihan kedua; dengan alt hasilnya "yes" | "alt" | false
function ask({ title, text, yes = "Ya", cancel = true, tone = "go", alt = "" }) {
  $("#confirm-title").textContent = title;
  $(".confirm-msg", dlgConfirm).textContent = text;
  const y = $("[data-confirm-yes]", dlgConfirm), n = $("[data-confirm-no]", dlgConfirm);
  y.textContent = yes; y.dataset.tone = tone; n.hidden = !cancel;
  const a = $("[data-confirm-alt]", dlgConfirm); a.hidden = !alt; a.textContent = alt;
  dlgConfirm.returnValue = "";
  dlgConfirm.showModal(); (cancel ? n : y).focus(); // fokus ke pilihan aman
  return new Promise((done) => dlgConfirm.addEventListener("close", () => {
    const v = dlgConfirm.returnValue;
    done(alt ? (v === "yes" || v === "alt") && v : v === "yes");
  }, { once: true }));
}

// ---------- popup
const dlgList = $("#dlg-list"), dlgFlask = $("#dlg-flask"), dlgSet = $("#dlg-settings");
const locOf = (no) => { const w = whereIs(state, no); return w.slot ? G.slots[w.slot].label : w.status === "outline" ? "Area Out line" : "—"; };
let listKind = null, flaskNo = null;

function openList(kind) { listKind = kind; fillList(); if (!dlgList.open) dlgList.showModal(); }
function fillList() {
  const nos = [];
  for (let no = 1; no <= TOTAL; no++) {
    const w = whereIs(state, no);
    if (listKind === "ng" ? isNG(state, no) : listKind === "ok" ? !isNG(state, no) : w.status === listKind) nos.push(no);
  }
  $("h2", dlgList).textContent = `${{ ng: "NG", ok: "OK" }[listKind] ?? STATUS[listKind]} · ${nos.length} flask`;
  // Inline, OK dan NG tampil sebagai tabel lembar cek; Full out dan Out line tetap kartu
  const sheet = { inline: "Inline", ok: "OK", ng: "NG" }[listKind];
  dlgList.classList.toggle("is-sheet", !!sheet);
  if (sheet) { $(".list", dlgList).innerHTML = sheetHtml(nos, sheet); return; }
  // kartu per flask: swatch status, nomor, status · kondisi (tanpa keterangan posisi)
  $(".list", dlgList).innerHTML = nos.map((no) => {
    const st = whereIs(state, no).status, ng = isNG(state, no);
    return `<button type="button" class="chip" data-no="${no}"${ng ? " data-ng" : ""}><span class="chip-head">${SWATCH(ng ? "ng" : st)}<b>${pad2(no)}</b></span><small>${STATUS[st]} · ${ng ? ngParts(condOf(state, no)) : "OK"}</small></button>`;
  }).join("");
}
const ngParts = (c) => `NG ${["Drag", "Cope"].filter((k) => c[k.toLowerCase()] === "NG").join(" + ")}`;
// list Inline bergaya lembar cek: No | No Flask | Drag | Cope, O = OK, X = NG, baris NG gelap
function sheetHtml(nos, title = "Inline") {
  const cols = 3, per = Math.ceil(nos.length / cols), mark = (v) => (v === "NG" ? "X" : "O");
  const tables = [];
  for (let k = 0; k < cols; k++) {
    const part = nos.slice(k * per, (k + 1) * per);
    if (!part.length) continue;
    tables.push(`<table class="sheet-t"><thead><tr><th>No</th><th>No Flask</th><th>Drag</th><th>Cope</th></tr></thead><tbody>${part.map((no, i) => {
      const c = condOf(state, no), ng = c.drag === "NG" || c.cope === "NG";
      return `<tr data-no="${no}"${ng ? ' class="ng"' : ""}><td>${k * per + i + 1}</td><td>${no}</td><td>${mark(c.drag)}</td><td>${mark(c.cope)}</td></tr>`;
    }).join("")}</tbody></table>`);
  }
  const ng = nos.filter((no) => isNG(state, no)).length;
  const date = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  return `<div class="sheet"><div class="sheet-head"><b>Sheet Pengecekan Flask ${title}</b><span>${doc.shift === "red" ? "Red" : "White"} Shift · ${date} · PIC ${PIC[doc.shift]}</span></div>
<div class="sheet-body">${tables.join("")}</div>
<div class="sheet-foot"><span>Keterangan: O = OK · X = NG</span><span class="tot ok">OK <b>${nos.length - ng}</b></span><span class="tot ng">NG <b>${ng}</b></span></div></div>`;
}
$(".list", dlgList).addEventListener("click", (e) => { const c = e.target.closest(".chip, tr[data-no]"); if (c) openFlask(+c.dataset.no); });
document.querySelectorAll("[data-kpi]").forEach((b) => b.addEventListener("click", () => openList(b.dataset.kpi)));

function openFlask(no) {
  flaskNo = no; fillFlask();
  const fig = $(".flask3d", dlgFlask);
  fig.classList.remove("lift"); void fig.getBoundingClientRect(); fig.classList.add("lift");
  if (!dlgFlask.open) dlgFlask.showModal();
}
function fillFlask() {
  const no = flaskNo, w = whereIs(state, no), c = condOf(state, no);
  $("h2", dlgFlask).textContent = `Flask ${pad2(no)}`;
  $("dl", dlgFlask).innerHTML = `<dt>Nomor</dt><dd>${pad2(no)}</dd>
<dt>Status</dt><dd><span class="badge ${w.status}">${STATUS[w.status]}</span></dd>
<dt>Drag</dt><dd><span class="badge ${c.drag}">${c.drag}</span></dd>
<dt>Cope</dt><dd><span class="badge ${c.cope}">${c.cope}</span></dd>
<dt>Posisi</dt><dd>${locOf(no)}</dd>
<dt>Shoot</dt><dd>${shotText(no)}${shots[no] ? ` <button type="button" class="shot-reset" data-shot0>Flask diganti baru → 0</button>` : ""}</dd>`;
  const fig = $(".flask3d", dlgFlask);
  fig.querySelectorAll("[data-no]").forEach((t) => (t.textContent = pad2(no)));
  fig.dataset.st = w.status;
  fig.toggleAttribute("data-ng-drag", c.drag === "NG");
  fig.toggleAttribute("data-ng-cope", c.cope === "NG");
  // tombol tukar manual: hanya untuk flask NG di line, satu tombol per standby OK di Full out
  const box = $("[data-swap]", dlgFlask), ng = isNG(state, no) && w.status === "inline";
  const standby = ["F01", "F02", "F03"].filter((id) => state.slots[id] != null && !isNG(state, state.slots[id]));
  box.innerHTML = !ng ? "" : standby.length
    ? standby.map((id) => `<button type="button" class="swap-btn" data-from="${id}">Ganti dengan ${pad2(state.slots[id])} (${id.replace("0", "")})</button>`).join("")
    : `<span class="swap-none">Full out kosong, belum ada pengganti</span>`;
  if (ng && standby.length) box.insertAdjacentHTML("beforeend", `<span class="swap-hint">atau seret standby ke flask ini di peta</span>`);
  // Out line: perbaiki dulu (OK), baru boleh masuk Full out
  if (w.status === "outline") {
    const empty = ["F01", "F02", "F03"].filter((id) => state.slots[id] == null);
    box.innerHTML = isNG(state, no)
      ? `<button type="button" class="swap-btn" data-act="repair">Selesai diperbaiki → OK</button><span class="swap-hint">harus OK dulu sebelum masuk Full out</span>`
      : empty.length
        ? empty.map((id) => `<button type="button" class="swap-btn" data-to="${id}">Masukkan ke Full out ${id.replace("0", "")}</button>`).join("")
        : `<span class="swap-none">Full out penuh</span>`;
  }
}
$("[data-swap]", dlgFlask).addEventListener("click", (e) => {
  const no0 = flaskNo, act = e.target.closest("[data-act=repair], [data-to]");
  if (act) {
    const to = act.dataset.to;
    const edit = to ? { no: no0, status: "fullout", slot: to, drag: "OK", cope: "OK" } : { no: no0, status: "outline", slot: null, drag: "OK", cope: "OK" };
    return ask(to
      ? { title: `Masukkan flask ${pad2(no0)} ke Full out?`, text: `Flask ${pad2(no0)} (OK) jadi standby di Full out ${to.replace("0", "")}.`, yes: "Masukkan", tone: "go" }
      : { title: `Flask ${pad2(no0)} selesai diperbaiki?`, text: `Kondisi Drag dan Cope flask ${pad2(no0)} diubah jadi OK. Flask tetap di Out line sampai dimasukkan ke Full out.`, yes: "Ya, sudah OK", tone: "go" })
      .then((ok) => {
        if (!ok) return;
        catchUp();
        const r = applyEdit(state, edit);
        if (r.error) return ask({ title: "Tidak bisa disimpan", text: r.error, yes: "Tutup", cancel: false });
        commit(r.state); render(); // tabel OK/NG dan KPI ikut terbarui lewat render
      });
  }
  const b = e.target.closest("[data-from]");
  if (!b) return;
  const standby = state.slots[b.dataset.from], no = flaskNo;
  ask({ title: `Ganti flask ${pad2(no)}?`, text: `Flask ${pad2(no)} (NG) diganti standby ${pad2(standby)} dari Full out ${b.dataset.from.replace("0", "")}. Flask ${pad2(no)} pindah ke Out line.`, yes: `Ganti dengan ${pad2(standby)}`, tone: "go" })
    .then((ok) => { if (!ok) return; dlgFlask.close(); doSwap(no, b.dataset.from); });
});
// flask diganti dengan flask baru (nomor sama): shoot mulai lagi dari 0
$("dl", dlgFlask).addEventListener("click", (e) => {
  if (!e.target.closest("[data-shot0]")) return;
  const no = flaskNo;
  ask({ title: `Flask ${pad2(no)} sudah diganti baru?`, text: `Shoot flask ${pad2(no)} (${shots[no] ?? 0}) direset ke 0. Berlaku untuk semua perangkat.`, yes: "Ya, reset ke 0", tone: "danger" })
    .then((ok) => { if (!ok) return; catchUp(); commit(state, { shots: { ...shotsNow(), [no]: 0 } }); render(); });
});
layer.addEventListener("click", (e) => { const g = e.target.closest(".fl"); if (g && !dropped) openFlask(+g.dataset.no); dropped = false; });

// ---------- tukar lewat drag & drop: seret standby (Full out) ke flask NG di line, atau sebaliknya
let dropped = false;
const svgMap = $(".map");
const toSvg = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svgMap.getScreenCTM().inverse()); return [p.x, p.y]; };
const standbyOK = (no) => whereIs(state, no).status === "fullout" && !isNG(state, no);
const ngInline = (no) => whereIs(state, no).status === "inline" && isNG(state, no);
// pasangan sah: [flask NG di line, slot Full out]
function pairOf(a, b) {
  if (standbyOK(a) && ngInline(b)) return [b, whereIs(state, a).slot];
  if (ngInline(a) && standbyOK(b)) return [a, whereIs(state, b).slot];
  return null;
}
layer.addEventListener("pointerdown", (e) => {
  const g = e.target.closest(".fl"), no = g && +g.dataset.no;
  if (!g || e.button !== 0 || anim || !(standbyOK(no) || ngInline(no))) return;
  dragging = { g, no, start: toSvg(e), base: g.getAttribute("transform"), moved: false, over: null, id: e.pointerId };
});
layer.addEventListener("pointermove", (e) => {
  const d = dragging;
  if (!d || e.pointerId !== d.id) return;
  const [x, y] = toSvg(e), dx = x - d.start[0], dy = y - d.start[1];
  if (!d.moved) {
    if (Math.hypot(dx, dy) < 6) return; // di bawah 6 px masih dianggap klik
    d.moved = true;
    layer.setPointerCapture(e.pointerId);
    d.g.classList.add("dragging"); layer.append(d.g); // di atas flask lain
    for (const [no, el] of flaskEls) el.classList.toggle("drop-target", no !== d.no && !!pairOf(d.no, no));
    clearTimeout(timer); renderTools();
  }
  d.g.setAttribute("transform", `translate(${dx.toFixed(1)} ${dy.toFixed(1)}) ${d.base}`);
  const hit = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest?.(".fl")).find((el) => el && el !== d.g && el.classList.contains("drop-target"));
  if (hit !== d.over) { d.over?.classList.remove("drop-hover"); hit?.classList.add("drop-hover"); d.over = hit; }
});
function endDrag(e) {
  const d = dragging;
  if (!d || (e && e.pointerId !== d.id)) return;
  dragging = null;
  flaskEls.forEach((el) => el.classList.remove("drop-target", "drop-hover", "dragging"));
  if (!d.moved) return schedule();
  dropped = true; // jangan buka popup dari klik setelah seret
  render(); // flask kembali ke tempatnya dulu
  const pair = d.over && pairOf(d.no, +d.over.dataset.no);
  if (!pair) return schedule();
  const [ng, from] = pair, standby = state.slots[from];
  ask({ title: `Ganti flask ${pad2(ng)}?`, text: `Flask ${pad2(ng)} (NG) diganti standby ${pad2(standby)} dari Full out ${from.replace("0", "")}. Flask ${pad2(ng)} pindah ke Out line.`, yes: `Ganti dengan ${pad2(standby)}`, tone: "go" })
    .then((ok) => (ok ? doSwap(ng, from) : schedule()));
}
layer.addEventListener("pointerup", endDrag);
layer.addEventListener("pointercancel", endDrag);
layer.addEventListener("keydown", (e) => { const g = e.target.closest(".fl"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openFlask(+g.dataset.no); } });
$("[data-edit]").addEventListener("click", () => { dlgFlask.close(); openSettings(flaskNo); });
// label stasiun yang punya animasi proses 3D (Mould M/C) membuka popup animasi
const showAnim = (k) => ANIM3D.openAnim3d($(`#dlg-anim-${k}`), ANIM3D.MESIN[k]);
const openAnim = (e) => { const k = e.target.closest("[data-anim]")?.dataset.anim; if (k) showAnim(k); return !!k; };
svgMap.addEventListener("click", openAnim);
svgMap.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-anim]")) { e.preventDefault(); openAnim(e); } });
function refreshDialogs() { if (dlgList.open) fillList(); if (dlgFlask.open) fillFlask(); if (dlgSet.open) { fillNow(); fillShots(); } }
const shotText = (no) => { const n = shots[no] ?? 0, l = shotLevel(n); return `${n} / ${SHOT_MAX}${l ? ` <span class="badge shot-${l}">${l === "max" ? "Batas tercapai" : "Mendekati batas"}</span>` : ""}`; };

// rekap shoot semua flask, terbanyak dulu; klik baris = isi form Ubah flask
function fillShots() {
  const rows = Array.from({ length: TOTAL }, (_, i) => i + 1).sort((a, b) => (shots[b] ?? 0) - (shots[a] ?? 0) || a - b);
  $("[data-shots]").innerHTML = rows.map((no) => {
    const n = shots[no] ?? 0, l = shotLevel(n);
    return `<tr data-no="${no}"${l ? ` class="shot-${l}"` : ""}><td>${pad2(no)}</td><td>${n}</td><td><i style="width:${Math.min(100, n / SHOT_MAX * 100).toFixed(1)}%"></i></td></tr>`;
  }).join("");
}

// ---------- pengaturan
const form = $("form", dlgSet), f = form.elements;
f.no.innerHTML = Array.from({ length: TOTAL }, (_, i) => `<option value="${i + 1}">${pad2(i + 1)}</option>`).join("");
const msg = (text, ok = false) => { const p = $(".err", dlgSet); p.textContent = text; p.classList.toggle("ok", ok); };
function fillMode() {
  const m = doc.manual;
  $("[data-mode-text]").textContent = m
    ? "Disconnect: flask maju sendiri tiap takt di bawah, tanpa no. lot/product type dan tanpa istirahat/line stop Shikake. Jalan/Jeda dan Mulai dandori ada di bar atas."
    : `Connect: flask mengikuti plan dan line stop Shikake, 1 lot = 5 flask. Takt ${board ? `${taktSec()} detik (dari Shikake)` : "— (Shikake tidak tersedia)"}.`;
  $("[data-mode]").textContent = m ? "Connect ke Shikake" : "Disconnect dari Shikake";
  $("[data-cycle-row]").hidden = !m;
  if (m) f.cycle.value = m.cycle;
}
$("[data-mode]").addEventListener("click", () => {
  const off = !doc.manual, cycle = Math.min(CYCLE_MAX, Math.max(CYCLE_MIN, Math.round(taktSec())));
  ask(off
    ? { title: "Disconnect dari Shikake?", text: `Semua layar: flask maju sendiri tiap ${cycle} detik tanpa no. lot/product type, dan tidak berhenti saat istirahat/line stop Shikake. Pakai Jalan/Jeda di bar atas.`, yes: "Disconnect", tone: "danger" }
    : { title: "Connect ke Shikake?", text: "Semua layar: flask kembali mengikuti plan dan line stop Shikake, lanjut dari posisi sekarang tanpa lompatan.", yes: "Connect", tone: "go" })
    .then((ok) => {
      if (!ok) return;
      catchUp();
      // Connect lagi: shiftKey null → reconcile menjangkarkan di langkah Shikake sekarang (tanpa lompatan)
      commit(state, off ? { manual: { epoch: now(), cycle, running: true }, lots: {} } : { manual: undefined, shiftKey: null, stepsAt: 0 });
      useBoard(board); render(); fillMode(); msg(off ? "Disconnect dari Shikake." : "Connect ke Shikake.", true);
    });
});
f.cycle.addEventListener("change", () => {
  const v = Math.round(+f.cycle.value);
  if (!doc.manual) return;
  if (!(v >= CYCLE_MIN && v <= CYCLE_MAX)) { f.cycle.value = doc.manual.cycle; return msg(`Takt harus ${CYCLE_MIN}–${CYCLE_MAX} detik.`); }
  catchUp(); commit(state, { manual: { cycle: v } }); render(); msg(`Takt ${v} detik.`, true);
});
$("[data-play]").addEventListener("click", () => {
  if (!doc.manual) return;
  const run = !doc.manual.running;
  catchUp(); commit(state, { manual: { running: run, ...(run && { epoch: now() }) } }); render(); schedule();
});
function openSettings(no = 1) {
  f.no.value = no; fillMode(); msg("");
  loadFlaskIntoForm(); fillShots();
  dlgSet.showModal();
  schedule();
}
dlgSet.addEventListener("close", schedule);
function loadFlaskIntoForm() {
  const no = +f.no.value, w = whereIs(state, no);
  const c = condOf(state, no);
  f.status.value = w.status; f.drag.value = c.drag; f.cope.value = c.cope; f.shots.value = shots[no] ?? 0;
  form.dataset.loaded = w.slot || "";
  fillSlots(w.slot); fillNow();
}
function fillNow() { const no = +f.no.value, c = condOf(state, no); $(".now", dlgSet).textContent = `Sekarang: ${STATUS[whereIs(state, no).status]} · Drag ${c.drag}, Cope ${c.cope} · ${locOf(no)}`; }
function fillSlots(current) {
  const status = f.status.value;
  const ids = SLOT_IDS.filter((id) => (status === "fullout" ? id.startsWith("F") : !id.startsWith("F")));
  f.slot.disabled = status === "outline";
  f.slot.innerHTML = status === "outline" ? `<option>— tidak perlu slot —</option>` : ids.map((id) => {
    const occ = state.slots[id];
    return `<option value="${id}">${id} — ${G.slots[id].label}${occ != null ? ` (isi: ${pad2(occ)})` : " (kosong)"}</option>`;
  }).join("");
  if (current && ids.includes(current)) f.slot.value = current;
  else { const empty = ids.find((id) => state.slots[id] == null); if (empty) f.slot.value = empty; }
}
f.no.addEventListener("change", () => { msg(""); loadFlaskIntoForm(); });
$("[data-shots]").addEventListener("click", (e) => { const tr = e.target.closest("tr[data-no]"); if (!tr) return; f.no.value = tr.dataset.no; msg(""); loadFlaskIntoForm(); f.shots.focus(); });
form.addEventListener("change", (e) => { if (e.target.name === "status") fillSlots(whereIs(state, +f.no.value).slot); });
$("[data-save]").addEventListener("click", () => {
  const no = +f.no.value, c = condOf(state, no);
  // flask yang tercatat NG tidak boleh jadi OK diam-diam saat dimasukkan ke Full out: minta konfirmasi perbaikan
  if (f.status.value === "fullout" && isNG(state, no) && f.drag.value === "OK" && f.cope.value === "OK") {
    return ask({ title: `Flask ${pad2(no)} sudah diperbaiki?`, text: `Flask ${pad2(no)} tercatat NG (${ngParts(c).replace("NG ", "")}). Memasukkan ke Full out mengubah kondisinya jadi OK. Lanjutkan hanya kalau flask ini sudah diperbaiki dan dicek.`, yes: "Ya, sudah OK", tone: "go" })
      .then((ok) => (ok ? saveFlask() : msg("Batal: flask tetap NG.")));
  }
  saveFlask();
});
function saveFlask() {
  const no = +f.no.value;
  if (catchUp()) render(); // posisi terkini dulu, baru diedit
  let slot = f.slot.disabled ? null : f.slot.value;
  // slot tidak diubah = tetap di posisi flask saat ini, meski flask sudah berpindah sejak form dibuka
  if (slot && slot === form.dataset.loaded) slot = whereIs(state, no).slot || slot;
  const r = applyEdit(state, { no, status: f.status.value, slot, drag: f.drag.value, cope: f.cope.value });
  if (r.error) return msg(r.error);
  const shot = f.shots.valueAsNumber;
  if (!Number.isInteger(shot) || shot < 0 || shot > 99999) return msg("Shoot aktual harus bilangan bulat 0–99999.");
  commit(r.state, { shots: { ...shotsNow(), [no]: shot } }); render();
  form.dataset.loaded = whereIs(state, no).slot || "";
  fillSlots(form.dataset.loaded); msg("Tersimpan.", true);
}
$("[data-settings]").addEventListener("click", () => openSettings(+f.no.value || 1));
$("[data-export]").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 1)], { type: "application/json" }));
  a.download = `control-flask-${new Date().toISOString().slice(0, 10)}.json`;
  a.click(); URL.revokeObjectURL(a.href);
});
$("[data-import]").addEventListener("change", async (e) => {
  const file = e.target.files[0]; e.target.value = "";
  if (!file) return;
  try {
    const s = JSON.parse(await file.text());
    if (!validState(s, SLOT_IDS)) return msg("File tidak valid: harus berisi 88 flask unik dan semua slot.");
    commit(s, { lots: {} }); render(); loadFlaskIntoForm(); msg("Data diimpor.", true);
  } catch { msg("File bukan JSON yang valid."); }
});
$("[data-reset]").addEventListener("click", () => {
  ask({ title: "Reset ke data awal?", text: "Posisi kembali ke layout Excel dan kondisi ke lembar cek. Berlaku untuk semua perangkat.", yes: "Reset", tone: "danger" })
    .then((ok) => { if (!ok) return; commit(initialState(LAYOUT), { lots: {} }); render(); loadFlaskIntoForm(); msg("Data direset.", true); });
});

// ---------- konsol di kanvas: angka utama, grafik, skema 2D, isolasi subsistem, kamera, callout.
// Semua digambar ulang dari state + frame animasi yang sama dengan peta; tidak ada angka yang diketik.
let profile = null; // kurva transfer car dari animasi terakhir; null = pratinjau langkah berikutnya
let focus = null, cam = "all", curU = 0;
const lineIds = (L) => Array.from({ length: PER_LINE }, (_, i) => `${L}${pad2(i + 1)}`);

function drawHero() {
  $("[data-c-line]").textContent = `Line ${state.active}`;
  $("[data-c-count]").textContent = pad2(state.count);
  const q = state.quota ?? PER_LINE, left = q - state.count, sec = left * taktSec();
  $("[data-c-per]").textContent = `/${q}`;
  const dan = state.empty ? `Dandori: ${state.empty} kosong lagi · ` : "";
  $("[data-c-sub]").textContent = `${dan}${left} langkah lagi (${Math.floor(sec / 60)}:${pad2(Math.round(sec % 60))}), lalu Line ${state.hold ? `${state.active} lagi` : other(state.active)}`;
  // lencana takt ringkas: angka + status kecil, muat di kolom hero tanpa melebarkan kotak
  const rate = $("[data-c-rate]"), html = `<b>Takt ${taktSec()} s</b>${moving() ? "" : "<i>berhenti</i>"}`;
  if (rate.innerHTML !== html) rate.innerHTML = html;
  rate.toggleAttribute("data-stopped", !moving());
}

// grafik 1: posisi Y tiap transfer car selama satu langkah (kurva = keyframe animasi yang sedang/terakhir jalan)
const CX0 = 30, CX1 = 236, CY0 = 10, CY1 = 132;
const gx = (u) => CX0 + (CX1 - CX0) * u, gy = (y) => CY0 + (CY1 - CY0) * (y / G.H);
const CAR_LABEL = { left: "kiri", mid: "tengah", st: "St. Full out" };
let chartCars = null;
function drawCarChart() {
  const cars = profile || stepAnim(state, [], step(state).state).cars;
  chartCars = cars;
  const rows = [["A", G.rows.A], ["T", G.rows.T], ["B", G.rows.B], ["C", G.rows.C]];
  let h = rows.map(([n, y]) => `<line class="ch-grid" x1="${CX0}" x2="${CX1}" y1="${gy(y).toFixed(1)}" y2="${gy(y).toFixed(1)}"/><text class="ch-tick" x="${CX0 - 6}" y="${gy(y).toFixed(1)}">${n}</text>`).join("");
  h += `<line class="ch-axis" x1="${CX0}" x2="${CX1}" y1="${CY1 + 6}" y2="${CY1 + 6}"/>`;
  h += [0, 0.25, 0.55, 0.8, 1].map((u) => `<line class="ch-axis" x1="${gx(u)}" x2="${gx(u)}" y1="${CY1 + 6}" y2="${CY1 + 10}"/>`).join("");
  for (const c of cars) {
    const pts = Array.from({ length: 49 }, (_, i) => `${gx(i / 48).toFixed(1)},${gy(sample(c.kf, i / 48).y).toFixed(1)}`).join(" ");
    const end = sample(c.kf, 1).y;
    h += `<polyline class="ch-car c-${c.name}" points="${pts}"/><text class="ch-name c-${c.name}" x="${CX1 + 6}" y="${gy(end).toFixed(1)}">${CAR_LABEL[c.name]}</text>`;
  }
  h += `<line class="ch-cur" y1="${CY0 - 4}" y2="${CY1 + 6}"/>` + cars.map((c) => `<circle class="ch-dot c-${c.name}" r="3.5"/>`).join("");
  $("[data-chart-car]").innerHTML = h;
  carCursor();
}
function carCursor() {
  const svg = $("[data-chart-car]"), x = gx(curU).toFixed(1);
  const cur = $(".ch-cur", svg); cur.setAttribute("x1", x); cur.setAttribute("x2", x);
  svg.querySelectorAll(".ch-dot").forEach((d, i) => { d.setAttribute("cx", x); d.setAttribute("cy", gy(sample(chartCars[i].kf, curU).y).toFixed(1)); });
}

// grafik 2: siklus pengisian A → B, satu batang per langkah; batang yang sedang diisi tumbuh bersama animasi
function filling() { return anim && anim.line ? { L: anim.line, i: anim.line === state.active ? state.count - 1 : PER_LINE - 1 } : null; }
function drawCycle() {
  const f = filling();
  let h = "";
  for (const L of ["A", "B"]) {
    const x0 = L === "A" ? 6 : 128, on = L === state.active;
    for (let i = 0; i < PER_LINE; i++) {
      const x = (x0 + i * 7.6).toFixed(1), cur = f && f.L === L && f.i === i;
      h += `<rect class="cy-slot" x="${x}" y="34" width="6" height="80" rx="1.5"/>`;
      if (!on || i < state.count || cur) h += `<rect class="cy-bar${on ? "" : " old"}${cur ? " cur" : ""}" x="${x}" y="34" width="6" height="80" rx="1.5"/>`;
    }
    h += `<text class="cy-name" x="${x0}" y="132">Line ${L}</text><text class="cy-val${on ? " on" : ""}" x="${x0}" y="24">${on ? `${pad2(state.count)}/${state.quota ?? PER_LINE} masuk` : "penuh · menunggu"}</text>`;
  }
  $("[data-chart-cycle]").innerHTML = h;
  cycleCursor();
}
function cycleCursor() {
  const b = $("[data-chart-cycle] .cy-bar.cur");
  if (!b) return;
  const hh = 80 * curU; b.setAttribute("height", hh.toFixed(1)); b.setAttribute("y", (114 - hh).toFixed(1));
}

// skema 2D: denah yang sama (koordinat G), alur loop line aktif, titik flask di pose frame ini, transfer car
const schem = $("[data-schem]"), dots = new Map(), carMarks = {};
let schemLine = null;
function drawSchem() {
  if (schemLine !== state.active) {
    schemLine = state.active;
    const pts = (ids) => ids.map((id) => `${G.slots[id].x.toFixed(0)},${G.slots[id].y.toFixed(0)}`).join(" ");
    const o = G.outline;
    schem.innerHTML = `<polyline class="sc-idle" points="${pts(lineIds(other(schemLine)))}"/><polygon class="sc-flow" points="${pts(loopOrder(schemLine))}"/>
<rect class="sc-box out" x="${o.x0}" y="${o.y0}" width="${o.x1 - o.x0}" height="${o.y1 - o.y0}" rx="12"/>`
      + ["left", "mid", "st"].map((n) => `<line class="sc-track" x1="${G.cars[n].x}" x2="${G.cars[n].x}" y1="${G.cars[n].y0}" y2="${G.cars[n].y1}"/>`).join("");
    dots.clear();
    for (let no = 1; no <= TOTAL; no++) { const c = el("circle", { r: 17 }); schem.append(c); dots.set(no, c); }
    for (const n of ["left", "mid", "st"]) { carMarks[n] = el("rect", { class: "sc-car", x: -26, y: -26, width: 52, height: 52, rx: 8 }); schem.append(carMarks[n]); }
  }
  moveSchem();
}
function moveSchem() {
  for (const [no, c] of dots) {
    const g = flaskEls.get(no), p = g._p;
    if (!p) continue;
    c.setAttribute("cx", p.x.toFixed(0)); c.setAttribute("cy", p.y.toFixed(0));
    c.setAttribute("class", `sc-dot ${g.hasAttribute("data-ng") ? "ng" : g.dataset.st}${focus && g.dataset.area !== focus ? " dim" : ""}`);
  }
  for (const n in carMarks) carMarks[n].setAttribute("transform", `translate(${G.cars[n].x} ${carY[n].toFixed(0)})`);
}

// callout: label di ruang kosong (beda untuk top view dan 3D), garis tipis ke bagian yang disebut
const CALLOUTS = [
  { at: () => [G.slots[STATION].x, G.slots[STATION].y], lift: 18, pos: { top: [1180, 724], iso: [1700, 688] }, elbow: { top: true },
    text: () => { const no = state.slots[STATION]; return no == null ? "Stasiun Full out · kosong" : `Stasiun Full out · flask ${pad2(no)} ${isNG(state, no) ? "NG" : "OK"}`; },
    alert: () => state.slots[STATION] != null && isNG(state, state.slots[STATION]) },
  { at: () => [G.slots.F02.x, G.slots.F02.y + 21], lift: 0, pos: { top: [1560, 922], iso: [1160, 904] },
    text: () => `Full out · ${["F01", "F02", "F03"].filter((id) => state.slots[id] != null).length} dari 3 standby` },
];
const calloutEls = CALLOUTS.map(() => {
  const g = el("g", { class: "callout" }, `<path class="co-line"/><circle class="co-end" r="3.5"/><rect class="co-box" height="26" rx="13"/><circle class="co-tick" r="3"/><text class="co-text" y="13"></text>`);
  $("#callouts").append(g); return g;
});
function drawCallouts() {
  CALLOUTS.forEach((c, i) => {
    // 3D: callout memakai koordinat denah (top view) dan grup #callouts dipetakan ke lantai, jadi rebah seperti label line
    const g = calloutEls[i], [lx, ly] = c.pos.top, t = $(".co-text", g);
    const s = c.text();
    if (t.textContent !== s) t.textContent = s;
    const w = t.getComputedTextLength() + 34;
    g.classList.toggle("alert", !!(c.alert && c.alert()));
    $(".co-box", g).setAttribute("x", lx); $(".co-box", g).setAttribute("y", ly); $(".co-box", g).setAttribute("width", w.toFixed(0));
    t.setAttribute("x", lx + 24); t.setAttribute("y", ly + 13);
    $(".co-tick", g).setAttribute("cx", lx + 13); $(".co-tick", g).setAttribute("cy", ly + 13);
    // 3D: label jadi papan tegak yang miring searah line, berporos di sudut kiri atasnya
    const [tx, ty] = c.at();
    // garis keluar dari tepi label yang paling dekat ke target
    const sx = Math.min(Math.max(tx, lx + 13), lx + w - 13), sy = ty < ly ? ly : ty > ly + 26 ? ly + 26 : ly + 13;
    const ex = tx < lx ? lx : tx > lx + w ? lx + w : sx;
    const d = c.elbow && c.elbow.top ? `M${lx + w} ${ly + 13}H${tx.toFixed(1)}V${ty.toFixed(1)}` : `M${(sy === ly + 13 ? ex : sx).toFixed(1)} ${sy}L${tx.toFixed(1)} ${ty.toFixed(1)}`;
    $(".co-line", g).setAttribute("d", d);
    $(".co-end", g).setAttribute("cx", tx.toFixed(1)); $(".co-end", g).setAttribute("cy", ty.toFixed(1));
  });
}

// isolasi subsistem: yang lain memudar, termasuk di skema
function applyFocus() {
  const on = (a) => !focus || a === focus;
  document.querySelectorAll(".static [data-area]").forEach((e) => e.classList.toggle("dim", !on(e.dataset.area)));
  $(".static").classList.toggle("focused", !!focus);
  for (const g of flaskEls.values()) g.classList.toggle("dim", !on(g.dataset.area));
  drawLots();
  for (const n in carEls) carEls[n].classList.toggle("dim", !on("car"));
  $("#live").classList.toggle("dim", !on(state.active)); $("#live-badge").classList.toggle("dim", !on(state.active));
  document.querySelectorAll("[data-sub-area]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.subArea === focus)));
}
document.querySelectorAll("[data-sub-area]").forEach((b) => b.addEventListener("click", () => {
  focus = focus === b.dataset.subArea ? null : b.dataset.subArea;
  applyFocus(); moveSchem();
}));

// kamera: viewBox peta bergerak ke kotak subsistem (dihitung di mode tampilan saat ini); konsol hanya tampil di "Semua"
const CAMS = {
  pour: [...lineIds("A"), ...lineIds("B"), "T01"],
  top: [...Array.from({ length: 11 }, (_, i) => `T${pad2(i + 1)}`), "K05"],
  cool: [...Array.from({ length: 31 }, (_, i) => `C${pad2(i + 1)}`), "R06"],
  st70: ["R02", "R06", "K02", "F01", "F03"],
};
function camBox(name) {
  if (!CAMS[name]) return [0, 0, G.W, G.H];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const id of CAMS[name]) {
    const s = G.slots[id];
    for (const x of [s.x - 45, (s.x2 ?? s.x) + 45]) for (const y of [s.y - 45, s.y + 45]) {
      const [px, py] = toScreen(x, y);
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py - (view === "iso" ? G.iso.zk * G.iso.h * 2 : 0)); y1 = Math.max(y1, py);
    }
  }
  const pad = 60; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  let w = x1 - x0, h = y1 - y0;
  if (w / h > G.W / G.H) { const nh = w * G.H / G.W; y0 -= (nh - h) / 2; h = nh; } else { const nw = h * G.W / G.H; x0 -= (nw - w) / 2; w = nw; }
  return [x0, y0, w, h];
}
let camAnim = 0;
function setCam(name, animate = true) {
  cam = name in CAMS ? name : "all";
  $("main").dataset.cam = cam;
  document.querySelectorAll("[data-cam]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cam === cam)));
  if (view === "pabrik") return PABRIK.camPabrik(cam);
  const svg = $(".map"), to = camBox(cam), from = (svg.getAttribute("viewBox") || "").split(" ").map(Number);
  cancelAnimationFrame(camAnim);
  if (!animate || reduce.matches || from.length !== 4) { svg.setAttribute("viewBox", to.map((v) => v.toFixed(1)).join(" ")); return; }
  const t0 = performance.now();
  const go = (now) => {
    const t = Math.min(1, (now - t0) / 600), e = ease(t);
    svg.setAttribute("viewBox", from.map((v, i) => (v + (to[i] - v) * e).toFixed(1)).join(" "));
    if (t < 1) camAnim = requestAnimationFrame(go);
  };
  camAnim = requestAnimationFrame(go);
}
document.querySelectorAll("button[data-cam]").forEach((b) => b.addEventListener("click", () => setCam(b.dataset.cam)));
new MutationObserver(() => placeStage()).observe($(".map"), { attributes: true, attributeFilter: ["viewBox"] });

// ---------- kamera 3D interaktif: drag = putar (azimuth) & miring (elevasi), scroll/pinch = zoom, Shift+drag = geser.
// Putar/miring menggambar ulang sprite flask di sudut baru (makeIso + kit di-inline); zoom/geser lewat viewBox.
const CAM3D = { az: 66, el: 38, elMin: 15, elMax: 80 };
const cam3d = { az: prefs.cam3d?.az ?? CAM3D.az, el: prefs.cam3d?.el ?? CAM3D.el };
let isoKey = `${G.iso.az}|${G.iso.el}`, spriteKey = isoKey, spriteAt = 0, camFrame = 0;
// final=false (saat drag): posisi & lantai ikut tiap frame (murah); gambar flask yang mahal (~50 ms untuk 176 bagian)
// diperbarui paling sering tiap 180 ms, dan pasti di akhir drag
function applyCam3d(final = true) {
  const az = ((Math.round(cam3d.az) % 360) + 360) % 360, el = Math.round(Math.min(CAM3D.elMax, Math.max(CAM3D.elMin, cam3d.el)));
  const key = `${az}|${el}`;
  if (key === isoKey && (key === spriteKey || !final)) return;
  const iso = makeIso(KIT, G.W, G.H, az, el);
  G.iso = { m: iso.m, zk: iso.zk, v: iso.v, h: iso.h, az, el };
  [ma, mb, mc, md, me, mf] = G.iso.m;
  isoKey = key;
  if (key !== spriteKey && (final || performance.now() - spriteAt > 180)) {
    for (const [no, g] of flaskEls) { const s = iso.flask.replace(">00<", `>${pad2(no)}<`); g._a3.innerHTML = s; g._b3.innerHTML = s; }
    for (const name in carEls) carEls[name].querySelector(".rep-iso").innerHTML = iso.car;
    spriteKey = key; spriteAt = performance.now();
  }
  if (view === "iso") relayout();
}
// posisi semua yang bergantung matriks lantai, tanpa menghitung ulang data
function relayout() {
  $(".static").setAttribute("transform", floorTf());
  $("#callouts").setAttribute("transform", floorTf());
  for (const g of flaskEls.values()) if (g._p) setPose(g, g._p);
  drawLots();
  for (const name in carY) setCar(name, carY[name]);
  sortDepth(); renderLive(canRun()); drawCallouts(); placeStage();
}
const saveCam3d = () => { prefs.cam3d = { az: Math.round(cam3d.az), el: Math.round(cam3d.el) }; savePrefs(); };
const queueCam = () => { if (!camFrame) camFrame = requestAnimationFrame(() => { camFrame = 0; applyCam3d(false); }); };
const mapEl = $(".map");
const vbOf = () => mapEl.getAttribute("viewBox").split(" ").map(Number);
function zoomAt(cx, cy, f) {
  const [x, y, w, h] = vbOf(), r = mapEl.getBoundingClientRect(), s = Math.max(w / r.width, h / r.height);
  const nw = Math.min(G.W * 1.2, Math.max(G.W / 6, w * f)), k = nw / w;
  // titik di bawah kursor tetap di tempatnya
  const px = x + (cx - r.left - (r.width - w / s) / 2) * s, py = y + (cy - r.top - (r.height - h / s) / 2) * s;
  mapEl.setAttribute("viewBox", [px - (px - x) * k, py - (py - y) * k, nw, h * k].map((v) => v.toFixed(1)).join(" "));
  markCustomCam();
}
function panBy(dx, dy, vb0) {
  const r = mapEl.getBoundingClientRect(), s = Math.max(vb0[2] / r.width, vb0[3] / r.height);
  mapEl.setAttribute("viewBox", [vb0[0] - dx * s, vb0[1] - dy * s, vb0[2], vb0[3]].map((v) => v.toFixed(1)).join(" "));
  markCustomCam();
}
const markCustomCam = () => document.querySelectorAll("[data-cam]").forEach((b) => b.setAttribute("aria-pressed", "false"));
const touches = new Map();
let orbit = null;
mapEl.addEventListener("pointerdown", (e) => {
  if (view !== "iso" || dragging) return; // seret flask (tukar) didahulukan
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  orbit = { x: e.clientX, y: e.clientY, az: cam3d.az, el: cam3d.el, pan: e.shiftKey || e.button === 1 || e.button === 2, vb: vbOf(), moved: false,
    pinch: touches.size === 2 ? Math.hypot(...[...touches.values()].reduce((a, p) => [a[0] - p[0], a[1] - p[1]])) : 0 };
});
mapEl.addEventListener("pointermove", (e) => {
  if (!orbit || dragging || !touches.has(e.pointerId)) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2 && orbit.pinch) { // pinch zoom
    const pts = [...touches.values()], d = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
    zoomAt((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2, orbit.pinch / d); orbit.pinch = d; orbit.moved = true; return;
  }
  const dx = e.clientX - orbit.x, dy = e.clientY - orbit.y;
  if (!orbit.moved && Math.hypot(dx, dy) < 5) return;
  if (!orbit.moved) { orbit.moved = true; mapEl.setPointerCapture(e.pointerId); mapEl.classList.add("orbiting"); }
  if (orbit.pan) return panBy(dx, dy, orbit.vb);
  cam3d.az = orbit.az - dx * 0.35;
  cam3d.el = Math.min(CAM3D.elMax, Math.max(CAM3D.elMin, orbit.el + dy * 0.25));
  queueCam();
});
function endOrbit(e) {
  touches.delete(e.pointerId);
  if (!orbit || touches.size) return;
  if (orbit.moved) { dropped = true; saveCam3d(); applyCam3d(true); } // jangan buka popup dari klik setelah memutar
  orbit = null; mapEl.classList.remove("orbiting");
}
mapEl.addEventListener("pointerup", endOrbit);
mapEl.addEventListener("pointercancel", endOrbit);
mapEl.addEventListener("contextmenu", (e) => { if (view === "iso") e.preventDefault(); });
mapEl.addEventListener("wheel", (e) => { if (view !== "iso") return; e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(e.deltaY * 0.0015)); }, { passive: false });
$("[data-cam3d-reset]").addEventListener("click", () => { cam3d.az = CAM3D.az; cam3d.el = CAM3D.el; saveCam3d(); applyCam3d(); setCam("all"); });

// skema 2D dan isolasi subsistem bisa disembunyikan; pilihan ada di dokumen bersama (doc.ui),
// jadi disembunyikan di satu perangkat = tersembunyi di semua perangkat
const ctlPanel = $(".control");
const partOn = (key) => doc.ui?.[key] !== false;
function setPart(b, on) {
  const key = b.dataset.toggle;
  ctlPanel.dataset[key] = on ? "on" : "off";
  b.setAttribute("aria-pressed", String(on));
  b.title = `${on ? "Sembunyikan" : "Tampilkan"} ${b.dataset.label}`;
  // isolasi disembunyikan: jangan tinggalkan kanvas dalam keadaan redup
  if (key === "isol" && !on && focus) { focus = null; applyFocus(); moveSchem(); }
}
function applyParts() { document.querySelectorAll("[data-toggle]").forEach((b) => setPart(b, partOn(b.dataset.toggle))); }
document.querySelectorAll("[data-toggle]").forEach((b) => b.addEventListener("click", () => {
  const key = b.dataset.toggle, on = !partOn(key);
  doc = { ...doc, ui: { ...doc.ui, [key]: on } }; persist();
  setPart(b, on);
}));
applyParts();

function drawConsole() {
  if (!anim) curU = profile ? 1 : 0;
  drawHero(); drawCarChart(); drawCycle(); drawSchem(); drawCallouts(); applyFocus();
}
function consoleFrame(u) { curU = u; carCursor(); cycleCursor(); moveSchem(); drawCallouts(); }
// lapisan konsol memakai satuan peta (1920 × 950), diskalakan sama dengan SVG (viewBox meet)
// matriks lantai iso (denah → layar), sama dengan grup .static
function floorTf() { return view === "iso" ? `matrix(${G.iso.m.join(" ")})` : ""; }
function placeStage() {
  // konsol mengikuti peta persis (termasuk zoom/geser viewBox): matriks layar SVG, lalu di 3D matriks lantai
  const ctm = $(".map").getScreenCTM(), m = $("main").getBoundingClientRect();
  if (!ctm) return;
  const floor = view === "iso" ? ` matrix(${G.iso.m.join(",")})` : "";
  $(".stage").style.transform = `matrix(${[ctm.a, ctm.b, ctm.c, ctm.d, ctm.e - m.left, ctm.f - m.top].map((n) => n.toFixed(4)).join(",")})${floor}`;
}

document.querySelectorAll("button[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view === "iso" && view === "iso" ? "top" : b.dataset.view))); // 3D isometrik = sakelar di layar Top view: ditekan lagi kembali ke tampak atas
// menu utama di tepi kiri: buka dengan klik, tutup dengan memilih, klik di luar, atau Escape
const menuEl = $(".menu"), hubEl = $(".menu-hub");
function openMenu(on) { menuEl.dataset.open = on; hubEl.setAttribute("aria-expanded", String(on)); hubEl.ariaLabel = hubEl.title = on ? "Tutup menu" : "Menu"; }
hubEl.addEventListener("click", () => openMenu(menuEl.dataset.open !== "true"));
$(".menu-ring").addEventListener("click", (e) => { if (e.target.closest("button")) { hubEl.focus(); openMenu(false); } }, true); // sebelum aksinya jalan: popup Pengaturan mengembalikan fokus ke tombol menu
addEventListener("pointerdown", (e) => { if (!menuEl.contains(e.target)) openMenu(false); }, true);
menuEl.addEventListener("keydown", (e) => { if (e.key === "Escape") { hubEl.focus(); openMenu(false); } });
// panel KPI & kontrol ikut skala peta (viewBox meet): di layar 100% laptop panel mengecil bersama kanvas
const mainEl = $("main"), overlayEl = $(".overlay");
new ResizeObserver(() => { overlayEl.style.setProperty("--ui", Math.min(1, mainEl.clientWidth / G.W, mainEl.clientHeight / G.H).toFixed(3)); placeStage(); }).observe(mainEl);
applyCam3d(); // sudut kamera 3D tersimpan di perangkat ini
setView(prefs.view); // juga menggambar mobil dan flask
schedule();
connect();
