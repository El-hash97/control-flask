# Planning: Disconnect Shikake, Dandori, Ulangi Line, Line Awal Shift

Disepakati lewat sesi tanya-jawab 2026-12-06. Melanjutkan [plan-integrasi-shikake.md](plan-integrasi-shikake.md).

## Keputusan

| # | Fitur | Keputusan |
|---|---|---|
| 1 | Disconnect | Saklar **Connect/Disconnect Shikake** ada di Pengaturan, dengan konfirmasi. Mode disimpan di dokumen bersama, jadi berlaku untuk semua layar. |
| 2 | Disconnect | Saat Disconnect, flask maju dengan **timer takt** seperti versi lama (default = takt Shikake terakhir, atau 48 s; bisa diubah di Pengaturan) dan tombol **Jalan/Jeda**. Mode ini tidak memakai no. lot/product type, istirahat, atau line stop Shikake. |
| 3 | Disconnect | **Shoot tetap dihitung** selama Disconnect. |
| 4 | Connect lagi | Posisi saat itu jadi titik awal, lalu langkah Shikake berikutnya ditambahkan di atasnya. **Flask tidak melompat.** |
| 5 | Dandori | Line pertama di awal shift menerima **8 flask kosong lalu 15 flask isi (23 dorongan)**. Setelah itu bergantian 15/15. |
| 6 | Dandori | **Connect**: dandori otomatis mulai di awal jendela *Dandori* Shikake, 1 dorongan tiap takt. **Disconnect**: operator menekan tombol **Mulai dandori**, dan tombol itu juga menandai awal shift. |
| 7 | Dandori | Jumlah kosong **selalu 8**. Kalau jendela Dandori lebih pendek dari 8 × takt, sisa dorongan kosong dilanjutkan sesudahnya dan lot pertama ikut mundur di flask, bukan di Shikake. |
| 8 | Dandori | Flask kosong **tidak dihitung shoot**, tidak berlabel lot, dan bertanda **KOSONG** (tanpa pasir) dari pouring sampai keluar Barashi. |
| 9 | Ulangi line | Tombol **Ulangi Line X +15** bisa ditekan kapan saja selama line X sedang terisi. Saat kuota tercapai, line tidak pindah dan menerima 15 lagi. Berlaku sekali per tekan, bisa ditumpuk, dan bisa dibatalkan sebelum pergantian. |
| 10 | Line awal | Hitungan line **di-reset di awal shift**. Defaultnya kebalikan dari line terakhir yang diisi shift lalu. Pilihan A/B di bar atas: selama dorongan pertama dandori belum terjadi, pilihan itu langsung berlaku untuk shift ini; setelah itu berlaku untuk shift berikutnya. Saat Disconnect, line dipilih di dialog Mulai dandori. |

## Model data

### State flask (`engine.mjs`), field baru opsional

```
quota   jumlah dorongan untuk line aktif sebelum pindah (default 15; 23 di line dandori)
hold    jumlah antrean "ulangi line" (0–9)
empty   sisa dorongan kosong dandori (0–8)
kosong  nomor flask kosong yang masih di line, dilepas saat kembali ke Mould M/C (T11)
```

`step()`:
- Flask yang keluar dari F/Closing (T01) saat `empty > 0` masuk `kosong`, lalu `empty` berkurang 1.
- Kalau `count` mencapai `quota`: jika `hold > 0`, `hold` berkurang 1 dan line tetap; selain itu line berganti. Setelahnya `count = 0` dan `quota = 15`.
- `step()` mengembalikan `empty` (nomor flask kosong yang baru didorong), dan `shotsAfter` melewatinya.

Fungsi baru: `startShift(state, line, empty = 8)`, `holdLine(state, ±1)`, `defaultStart(state)`.

### Dokumen bersama (`flask_doc`), field baru opsional

```
manual:   { epoch, cycle, running }   ada = Disconnect (timer takt), tidak ada = Connect
nextLine: "A" | "B"                    pilihan line awal shift berikutnya (dibuang saat dipakai)
```

- Disconnect: `langkah = running ? floor((sekarang − epoch) / cycle) : 0`. Saat commit, fase dipertahankan dengan `epoch += langkah × cycle`.
- Connect lagi: `manual` dihapus dan `shiftKey = null`, lalu `reconcile` menjangkarkan posisi di langkah Shikake saat itu tanpa lompatan.

## Shikake (`shikake.mjs`)

Jendela Dandori = `shiftConfig.breaks` dengan `type: "DANDORI"` di hari aktif.

```
lot(t)   = langkah lot seperti sekarang
cap(t)   = floor(menitBebas(dandori.startMin, t, blok selain jendela Dandori) / takt)
langkah  = min(8 + lot(t), cap(t))        (tanpa jendela Dandori: lot(t))
```

- Langkah 1–8 shift = kosong. Label lot memakai `langkah − 8`.
- `nextStepIn` dicari dengan bisection pada `stepsAt`, yang selalu naik, jadi berlaku juga untuk dandori yang molor.
- `lineStatus`: `Dandori · kosong k/8` selama dorongan kosong.
- `reconcile(doc, board, now, advance, start)`: saat pergantian shift (tutup buku atau terlewat), base baru diproses `start` = `startShift(base, nextLine ?? defaultStart(base))`.

## Pekerjaan (1 commit per langkah)

1. Dokumen planning ini.
2. Engine: `quota`/`hold`/`empty`/`kosong` di `step`, `startShift`, `holdLine`, `defaultStart`, validasi, shoot melewati flask kosong, tes.
3. Shikake: langkah dandori, `nextStepIn` bisection, status dandori, `reconcile` + `start`, tes.
4. Mode Disconnect: `doc.manual`, timer takt, Jalan/Jeda, saklar + takt di Pengaturan, Connect lagi tanpa lompatan.
5. Kontrol line di bar atas: Ulangi Line X +15 / Batal, Line awal A/B, Mulai dandori (Disconnect), tanda KOSONG di flask, konsol memakai `quota`.
6. Perbarui `docs/spec.md`.

## Risiko yang diterima

- Kalau ada layar yang baru melihat shift baru setelah dandori dimulai, posisi tetap benar karena langkah dihitung dari jam, tetapi pilihan line awal sudah terkunci.
- Default line awal memakai `count` di akhir shift. Kalau shift lalu berakhir tepat setelah "ulangi line" dipakai, default bisa salah. Operator memperbaikinya dengan tombol Line awal.
- Selama Disconnect, Shikake diabaikan sepenuhnya, termasuk tutup buku. Jangan lupa Connect lagi.
