# Control Flask — Spesifikasi v1

Aplikasi untuk mengetahui posisi setiap flask di line produksi, nomornya, statusnya, dan flask mana yang NG.

Sumber: `Maping Flask.xls` (layout) dan `asset/` (foto referensi flask). Disepakati lewat sesi tanya-jawab 2026-12-02.

## 1. Data flask

- Total **88 flask**, nomor `01`–`88`.
- Setiap flask punya dua atribut yang terpisah:
  - **Status lokasi**: `Inline` · `Full out` · `Out line`
  - **Kondisi** per bagian: **Drag** `OK`/`NG` dan **Cope** `OK`/`NG`. Flask NG kalau salah satu bagiannya NG.

| Status | Arti | Tempat di layar |
|---|---|---|
| Inline | Flask di line produksi | Slotnya di layout |
| Full out | Flask cadangan (standby), siap menggantikan flask NG | Kotak pojok kanan bawah, **3 slot tetap** |
| Out line | Flask NG yang dikeluarkan dari line (perbaikan) | Area Out line, **grid dinamis**, di kiri kotak Full out |

### Aturan

1. Satu flask hanya punya satu status, dan satu slot hanya berisi satu flask.
2. Flask **NG tidak boleh** dimasukkan ke slot Full out.
3. Kalau flask dipindah ke slot yang sudah terisi, flask lama otomatis pindah ke **Out line**.
4. Kondisi NG tetap NG sampai diubah manual menjadi OK, termasuk saat flask berada di Out line.
5. Inline + Full out + Out line = 88.

### Alur penggantian (dilakukan manual lewat Pengaturan)

1. Flask di line ketahuan NG → kondisi diubah menjadi NG (flask berkedip merah).
2. Flask NG diubah ke Out line, lalu slotnya diisi flask dari Full out (yang berubah menjadi Inline).
3. Setelah diperbaiki, flask diubah menjadi OK dan dimasukkan ke slot Full out yang kosong.

Penukaran dilakukan manual dari popup flask NG, lihat bagian 6.

## 2. Layout (dari Excel)

Di line atas, **1 nomor = 1 flask yang tampil di 2 kotak (cope + drag)**, karena cope dan drag masih terpisah sebelum F/Closing. Flask 37 hanya punya 1 kotak.

| Area | Urutan nomor (kiri → kanan / atas → bawah) | Flask |
|---|---|---|
| Pouring Line A | 02 66 19 05 83 76 44 77 27 10 75 15 28 54 55 | 15 |
| Pouring Line B | 24 79 18 21 12 31 42 01 07 48 06 52 61 23 49 | 15 |
| Line atas (F/Closing → C/S Jig → V/Check → S/Cutter → Drill → Pouring cup → Mould M/C) | 13 13 · 04 04 · 25 25 · 26 26 · 29 29 · 40 40 · 56 56 · 74 74 · 16 16 · 20 20 · 37 | 11 (21 kotak) |
| Barashi (kolom kanan) | 39, 14, 43 (di kanan 39/14), 84, 67 | 5 |
| Cooling Area (baris bawah) | 50 53 11 08 33 63 80 65 47 09 36 45 82 58 62 30 78 35 46 73 85 68 57 38 71 88 22 86 87 03 51 | 31 |
| Area kanan bawah | 69, 64, 17, 70, 60, 81 | 6 |
| **Total Inline** | | **83** |

Di layout juga ada dua transfer car (kiri dan tengah) beserta relnya, yang ikut digambar.

### Data awal

- 83 flask **Inline** sesuai tabel di atas.
- 5 flask **Out line**: 32, 34, 41, 59, 72 (tidak ada di layout Excel).
- **Full out kosong.** Angka "69" pada 3 kotak standby di Excel hanya contoh isian.
- Semua flask berkondisi **OK**.

## 3. Layar

- Target **1920×1080 landscape, tanpa scroll**. Tampilan diskalakan otomatis lewat SVG viewBox, dengan bingkai kosong kalau rasio layar bukan 16:9.
- **Tema putih terang.**
- **Atas (±12%)**: judul, 4 KPI card — **Inline · Full out · Out line · NG** — dan tombol ⚙ Pengaturan.
- **Bawah (±88%)**: layout **tampak atas (denah)** yang posisinya persis seperti Excel. Detailnya bergaya skill *anatomy*: rangka baja, baut, pasir, rel, dan transfer car. Label area tetap ditampilkan.
- Area Out line dan kotak Full out berada di pojok kanan bawah. Kalau isi Out line banyak, ukuran kotaknya mengecil supaya tetap muat.
- Warna:

| Keadaan | Tampilan |
|---|---|
| Inline OK | Rangka baja abu-abu |
| Full out | Hijau |
| Out line | Oranye |
| NG | Merah berkedip, di posisi mana pun |

- Nomor flask besar dan terbaca dari jauh.

## 4. Interaksi

- **Klik KPI card** → popup daftar nomor flask di kategori itu beserta status dan lokasinya. Popup ini hanya untuk melihat.
- **Klik flask di layout** → popup detail:
  - nomor, status, kondisi, posisi (contoh: "Pouring Line A, slot 3");
  - **gambar flask 3D isometrik** (SVG gaya anatomy): cope di atas drag, rangka baja dengan bevel, baut sudut, pin pengarah, pasir gelap, dan pelat nomor. Rangka bersinar merah berkedip kalau NG. Saat popup terbuka, cope terangkat sedikit lalu turun lagi sekali, dan gerakan ini mati kalau perangkat memakai *reduced motion*. Satu model dipakai untuk semua flask; yang berubah hanya nomor dan warnanya;
  - tombol **Ubah** → membuka Pengaturan dengan flask itu sudah terpilih.
- **⚙ Pengaturan** (tanpa PIN):
  - pilih flask → ubah status, slot tujuan (untuk Inline / Full out), dan kondisi OK/NG;
  - **Export / Import JSON** untuk backup;
  - **Reset** ke data awal.

## 5. Teknis

- Hasil akhirnya **satu file `index.html`** yang berjalan offline di browser, tanpa server.
- File itu dihasilkan oleh `build.mjs` (Node) yang memakai kit dari skill *anatomy* (`iso-kit.mjs`) untuk gambar flask, rel, transfer car, dan flask 3D di popup.
- Posisi slot diambil sekali dari Excel, lalu disimpan sebagai data di repo.
- Data disimpan bersama di **Neon Postgres** (tabel `flask_doc`, satu baris dokumen JSON) lewat fungsi Vercel `/api/state` (GET + PUT dengan nomor versi). Semua perangkat melihat data yang sama; perangkat memeriksa perubahan tiap 5 detik.
- Posisi flask dihitung dari papan Shikake: `posisi = advance(base, langkah Shikake − stepsAt)`, jadi layar yang hanya menonton tidak menulis ke database. Yang menulis: edit flask, shift, import, reset, dan tutup buku di pergantian shift. Detail: `docs/plan-integrasi-shikake.md`.
- `GET /api/state` ikut membawa papan Shikake (`SHIKAKE_URL`, default `https://kanban-produksi.vercel.app`), diambil di server.
- Tanpa server (file dibuka langsung / server statis), aplikasi memakai **localStorage** di browser itu.
- Kondisi awal Drag/Cope diambil dari lembar "Pengecekan Bibir Flask" Red Shift 5 November 2026 (X dan segitiga = NG).
- Git lokal, **commit di setiap perubahan**.

## 6. Animasi

**Mode Connect (default): mengikuti Shikake.** Pemicu langkah adalah plan dan line stop di Shikake (papan produksi): **1 lot kecil = 5 langkah flask**, lot yang sedang berjalan maju 1 langkah tiap takt. Istirahat, line stop, dan STOP yang masih berjalan menghentikan flask; koreksi di Shikake membuat posisi ikut terkoreksi (bisa mundur).

**Mode Disconnect** (Pengaturan → Koneksi Shikake, berlaku di semua layar): flask maju sendiri tiap takt (bisa diubah di Pengaturan), dengan tombol **Jalan/Jeda** di bar atas. Mode ini tidak memakai label lot/product type, istirahat, line stop, atau tutup buku Shikake, tetapi shoot tetap dihitung. Saat Connect lagi, flask lanjut dari posisi saat itu tanpa lompatan.

### Alur satu putaran

Setiap langkah, seluruh loop maju 1 posisi (flask saling dorong), sehingga jumlah flask di line tetap.

1. **Line atas, bergerak ke kiri:** Mould M/C → Pouring cup → Drill → S/Cutter → V/Check → C/S Jig → F/Closing. Cope dan drag berjalan terpisah (2 kotak per nomor). Di **F/Closing, cope diangkat dan ditumpuk di atas drag**, sehingga menjadi 1 flask tertutup.
2. **Transfer car tengah** mengambil flask tertutup dari F/Closing, lalu mendorongnya ke line yang sedang diisi dari ujung kanan sebanyak **15 kali**. Setelah itu ia pindah ke line lain untuk 15 kali berikutnya, dan seterusnya bergantian. Line yang tidak sedang diisi tetap diam.
   - **Dandori awal shift:** hitungan line di-reset, lalu line awal menerima **8 flask kosong + 15 flask isi (23 dorongan)** sebelum pindah. Saat Connect, dandori berjalan otomatis di jendela *Dandori* Shikake (1 dorongan tiap takt; yang tidak muat menyusul sesudahnya dan menggeser lot pertama). Saat Disconnect, dandori dimulai lewat tombol **Mulai dandori**. Flask kosong berlabel **KOSONG**, tampil tanpa pasir, dan tidak dihitung shoot sampai keluar Barashi.
   - **Line awal** default-nya kebalikan line terakhir yang diisi shift lalu. Tombol *Line awal / Shift berikut* di bar atas menggantinya: sebelum dorongan dandori pertama berlaku untuk shift ini, sesudahnya untuk shift berikutnya.
   - **Ulangi Line X +15** (bar atas, dengan konfirmasi): saat kuota tercapai, line tidak pindah dan menerima 15 flask lagi. Bisa ditumpuk dan dibatalkan sebelum pergantian.
3. **Transfer car kiri** mengambil flask yang terdorong keluar di ujung kiri line yang sedang diisi, lalu mendorongnya ke **Cooling Area**, yang bergerak ke kanan.
4. Cooling Area → kotak kanan bawah (64 → 17 → **70** → 60 → 81) → naik ke Barashi, kolom kanan (67 → 84 → 14 → 39). Di **43**, flask dipisah lagi menjadi cope dan drag (*asumsi, belum dikonfirmasi*), lalu kembali ke Mould M/C.

### Penukaran NG manual (tidak otomatis)

- Flask NG tetap ikut berputar sambil berkedip merah; tidak ada penukaran otomatis di Stasiun Full out (posisi 70).
- Operator membuka popup flask NG yang sedang Inline, lalu menekan **"Ganti dengan NN (F1)"** untuk salah satu standby OK di Full out. Standby masuk ke posisi flask NG (jadi Inline), flask NG pindah ke **Out line** (kondisi tetap NG).
- Kalau **Full out kosong**, tombol diganti keterangan "Full out kosong" dan muncul peringatan. Full out minimal 2 standby.
- Flask di Out line yang sudah diubah menjadi OK dimasukkan ke Full out lewat Pengaturan.

### Kontrol

- **Label lot** di atas flask di line (contoh `2TR·7`, warna produk dari Shikake): lot yang sedang berjalan di Shikake masuk ke flask yang keluar dari F/Closing ke awal pouring (5 flask per lot, satu garis siku di atas kelima flask dengan satu label; bila lot terbelah antar area, mis. 3 di pouring dan 2 di cooling, tiap bagian punya garis siku dan label sendiri), dan label menempel sampai flask selesai Barashi dan kembali ke Mould M/C. Flask di Full out/Out line tidak berlabel. Label flask yang dicetak sebelum edit/tutup buku disimpan di dokumen (`lots`).
- **Shoot per flask**: tiap flask yang keluar dari F/Closing masuk pouring tercatat 1 shoot (disimpan di dokumen, `shots`). Batas 1000 shoot: mulai 900 plat nomor flask kuning dan muncul peringatan, di 1000 merah. Semua mulai dari 0; shoot aktual per flask diisi di Pengaturan (form Ubah flask), dan rekap shoot semua flask ada di Pengaturan → Shoot flask. Reset/Import posisi tidak mengubah shoot. Flask yang diganti flask baru: tombol **Flask diganti baru → 0** di popup flask (dengan konfirmasi) mengembalikan shoot-nya ke 0.
- **Takt dari Shikake** (default 48 detik), ditampilkan di Pengaturan tanpa bisa diubah. Saat Disconnect, takt diisi di Pengaturan. Gerakannya ±3 detik (transfer car jalan, flask saling dorong, cope ditumpuk), sisanya diam.
- **Badge status** di bar atas: Lot yang berjalan / Dandori · kosong k/8 / Line stop / Istirahat / Di luar shift / Belum ada plan / Plan selesai / Shikake offline / Disconnect · Live/Jeda. Tombol Jalan/Jeda hanya ada saat Disconnect.
- Saat Shikake tidak bisa dihubungi, flask diam di posisi terakhir lalu mengejar setelah tersambung lagi.
- **Tutup buku** otomatis di pergantian shift (07:00 / 19:00), sekaligus memulai dandori shift baru. Kalau terlewat (Shikake sudah direset sebelum ada layar yang menyala), muncul peringatan "cek posisi flask manual" sampai ada edit manual.
- Posisi terakhir disimpan di localStorage, jadi setelah halaman dimuat ulang animasi melanjutkan dari posisi itu. **Reset** mengembalikan layout ke susunan Excel.
- Popup flask yang sedang terbuka ikut memperbarui posisinya saat flask berpindah.
- Animasi berhenti sendiri saat *reduced motion* aktif atau tab tidak terlihat.

## 7. Belum termasuk (tahap berikutnya)

- Sinyal langsung dari PLC/sensor (sekarang mengikuti plan + line stop di Shikake).
- Riwayat atau log perubahan.
- Pemakaian di banyak perangkat (perlu server + database).
- PIN untuk Pengaturan.
