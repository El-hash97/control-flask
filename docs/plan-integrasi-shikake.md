# Planning: Integrasi Control Flask ↔ Shikake Produksi

Disepakati lewat sesi tanya-jawab 2026-12-03. Repo Shikake: `C:\Users\El\Documents\kanban-produksi` (deploy Vercel).

## Tujuan

Pergerakan flask di Control Flask mengikuti produksi nyata yang tercatat di Shikake:
**1 lot kecil = 5 flask**, dan saat Shikake mencatat line stop, flask berhenti.

## Keputusan

| # | Keputusan |
|---|---|
| 1 | **Shikake = jam induk.** Takt, jam shift, istirahat, dan line stop diambil dari Shikake. Flask tidak punya timer sendiri. |
| 2 | **Posisi selalu dihitung ulang** dari data Shikake terbaru. Koreksi di Shikake boleh membuat flask melompat (maju/mundur). |
| 3 | **Tutup buku otomatis** di akhir shift. Perangkat flask pertama yang melihat shift berakhir menulis `base` baru. |
| 4 | Data Shikake diambil **lewat server flask** (`GET /api/state` memanggil `SHIKAKE_URL/api/board`), bukan dari browser. |
| 5 | Tombol **Jalan/Jeda dan input Takt dihapus**, diganti badge status. Saat Shikake offline, flask diam lalu mengejar setelah tersambung lagi. |
| 6 | Langkah dihitung **dari `planLots`**: setiap lot yang sudah mulai = 5 langkah, dan lot yang sedang berjalan dihitung parsial. |
| 7 | Shikake mendapat tombol **STOP/JALAN** (line stop terbuka, `endMin` kosong). |
| 8 | Selama STOP, **lot Shikake tergeser live** tiap menit. Ini dihitung saat render dan tidak disimpan. |
| 9 | **STOP sekali tekan** (kategori default AV). Keterangan diisi lewat form saat JALAN dan boleh dilewati (ditandai "keterangan belum diisi"). |
| 10 | Hanya **1 perangkat** yang menginput Shikake, jadi sinkronisasi "tulis terakhir menang" dibiarkan. |
| 11 | Operator **Reset Shikake tiap awal shift**. Instance shift dikenali dari jam: 07–19 dan 19–07. |
| 12 | **5 langkah per lot untuk semua produk** (`TAKT_TO_PITCH_MULTIPLIER`). `moldPerBatch` tidak dipakai. |

## Kontrak data (dibaca flask dari `GET /api/board` Shikake)

```
data.shiftConfig: { startMin, endMin, tTimeSec, shiftNo, breaks[{startMin,endMin,day}] }
data.activeDay:   "DAY" | "FRIDAY"   → istirahat yang berlaku = breaks.filter(b => b.day === activeDay)
data.planLots:    [{ id, productCode, lotNo, startMin, endMin }]
data.lineStops:   [{ id, startMin, endMin | null, keterangan, category }]   ← endMin null = STOP aktif (baru)
```

Semua menit dihitung sejak 00:00 pada hari mulai shift. Shift 2 (19:00) memakai menit > 1440 setelah tengah malam.

## Rumus langkah (flask)

```
t      = menit shift sekarang (shift 2 lewat tengah malam: + 1440)
t      = min(t, stopTerbuka.startMin)            // keputusan 7: beku saat STOP
blocks = istirahat(activeDay) + lineStops (endMin null → t)
takt   = shiftConfig.tTimeSec / 60

langkah(t) = Σ untuk tiap lot dengan startMin ≤ t:
               min(5, floor(menitBebas(lot.startMin, t, blocks) / takt))
```

`menitBebas(a, b, blocks)` = panjang `[a, b]` dikurangi bagian yang tertutup blocks. Ini cara yang sama dengan `advanceFree` di Shikake. Lot yang sudah lewat hasilnya otomatis 5.

Hanya lot yang `startMin`-nya berada di jendela shift aktif (`shiftConfig.startMin`–`endMin`) yang dihitung.

## Model dokumen flask (`flask_doc`)

Field `epoch`, `cycle`, dan `running` diganti dengan:

```
base:       posisi flask di titik acuan
shiftKey:   "2026-12-03#1"  (tanggal mulai shift + nomor shift)
stepsAt:    langkah(t) saat base ditulis (0 di awal shift, > 0 setelah edit manual)
```

`posisi = advance(base, max(0, langkah(sekarang) − stepsAt))`

- **Edit manual / tukar NG** di tengah shift: `base = posisi sekarang` (setelah edit), `stepsAt = langkah(sekarang)`.
- **Tutup buku**: kalau `shiftKey` di dokumen ≠ shift aktif menurut jam, tulis `base = posisi akhir shift lama`, `shiftKey = baru`, `stepsAt = 0`. Penulisan memakai cek versi yang sudah ada, jadi kalau dua perangkat menulis bersamaan, yang kalah mendapat 409 lalu membaca ulang. Hasil hitungnya pasti sama.
- **Tutup buku terlewat** (tidak ada layar menyala, dan Shikake sudah direset ke shift baru): pakai `base` terakhir apa adanya, lalu tampilkan peringatan "posisi mungkin tidak akurat, cek manual".
- **Reset Shikake di tengah shift**: lot hilang, langkah turun, dan posisi kembali ke `base`. Ini sesuai keputusan 2. Reset Shikake sudah punya konfirmasi.

## Pekerjaan

### Fase 1: Shikake (`kanban-produksi`), rilis duluan

1. `LineStop.endMin` jadi `number | null` (begitu juga `durationMin`). Perbarui `types.ts`, `makeLineStop`, dan validasi/migrasi data lama.
2. `blocksFor`: line stop dengan `endMin == null` → `endMin = menit sekarang`. Jadwal dihitung saat render dengan tick per menit (`useNowMin` sudah ada), jadi lot tergeser live tanpa menulis ke DB tiap menit.
3. Tombol **STOP** (hanya tampil kalau tidak ada stop terbuka) → `addLineStop(now, null, '', '', 'AV')`.
4. Tombol **JALAN** → `endMin = now`, `applyLineStops` final, lalu buka form keterangan/kategori/counter measure yang boleh dilewati.
5. Tampilan: blok merah tumbuh live di grid, dan baris di `LineStopPanel` bertanda "berlangsung" atau "keterangan belum diisi".
6. Tes: `scheduling.linestop` untuk stop terbuka (lot tergeser sampai `now`), serta STOP lalu JALAN yang menghasilkan line stop tertutup dengan durasi benar.

### Fase 2: Control Flask

1. `src/shikake.mjs` (murni, tanpa DOM): `shiftWindow(now, shiftConfig)` → `{ key, t }`, `freeMinutes(a, b, blocks)`, `stepsAt(board, t)`, `status(board, t)` (Berjalan + lot / Line stop / Istirahat / Di luar shift / Belum ada plan).
2. `engine.mjs`: perbarui `validDoc` (`shiftKey`, `stepsAt`; hapus `epoch`, `cycle`, `running`) dan migrasi dokumen lama.
3. `api/state.js` GET: ambil `SHIKAKE_URL/api/board` dengan timeout ±5 detik, lalu kembalikan `{ doc, version, now, shikake }`. Kalau gagal, `shikake: null` (status offline). PUT tidak berubah.
4. `app.js`: posisi = rumus di atas. Tambah alur tutup buku, simpan `stepsAt` saat edit/tukar NG, hapus tombol Jalan/Jeda dan input Takt, tambah badge status, dan tampilkan Takt read-only.
5. Mode offline/localStorage (tanpa server): tidak ada data Shikake, jadi flask diam dengan badge "Shikake offline".
6. Env Vercel: `SHIKAKE_URL` (URL deploy Shikake, diambil dari dashboard Vercel).
7. Tes `test/shikake.test.mjs`: lot penuh = 5, lot parsial, istirahat di tengah lot, STOP membekukan, shift 2 lewat tengah malam, lot di luar jendela shift diabaikan, tutup buku menghasilkan `base` yang sama di dua perangkat.
8. Perbarui `docs/spec.md` §5–§7 (animasi sekarang mengikuti cycle nyata dari Shikake).

### Fase 3: Uji di lapangan

- Isi plan di Shikake, lalu cocokkan: lot #N jalan = flask maju 5N langkah.
- Tekan STOP → flask berhenti ≤ 5 detik (interval polling). Tekan JALAN → flask jalan lagi.
- Lewat jam 19:00 → tutup buku terjadi, lalu Reset dan plan baru di Shikake → flask lanjut dari posisi akhir shift 1.

## Risiko yang diterima

- Koreksi line stop di Shikake membuat flask melompat (keputusan 2).
- Tutup buku butuh minimal satu layar flask menyala dalam masa shift berikutnya, sebelum Shikake direset.
- Kalau nanti lebih dari 1 perangkat menginput Shikake, STOP bisa tertimpa. Solusinya endpoint atomik + cek versi di Shikake.
- Latensi: flask tahu STOP paling lambat ±5 detik (polling flask) + ±1–4 detik (sinkronisasi Shikake). Langkah tetap dihitung dari `startMin` STOP, jadi posisi akhirnya tepat.

## Catatan pelaksanaan (2026-12-03)

- **Fase 1 selesai** (kanban-produksi `5169f5b`, sudah live). Beda dari rencana: pergeseran lot selama STOP hanya dihitung saat render (`useLivePlanLots`), tidak disimpan tiap menit. Kalau disimpan, layar penonton dengan data basi bisa menimpa JALAN dari PC input.
- **Fase 2**: `SHIKAKE_URL` punya default `https://kanban-produksi.vercel.app`, jadi env Vercel hanya perlu diisi kalau URL-nya berubah. Logika ada di `src/shikake.mjs` (tes: `test/shikake.test.mjs`). Dokumen versi timer otomatis dimigrasi (`migrateDoc`) dan dijangkarkan ke shift aktif tanpa lompatan.
