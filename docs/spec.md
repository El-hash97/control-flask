# Control Flask — Spesifikasi v1

Aplikasi untuk mengetahui posisi setiap flask di line produksi, nomornya, statusnya, dan flask mana yang NG.

Sumber: `Maping Flask.xls` (layout) dan `asset/` (foto referensi flask). Disepakati lewat sesi tanya-jawab 2026-12-02.

## 1. Data flask

- Total **88 flask**, nomor `01`–`88`.
- Setiap flask punya dua atribut yang terpisah:
  - **Status lokasi**: `Inline` · `Full out` · `Out line`
  - **Kondisi**: `OK` · `NG`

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

Penukaran otomatis belum termasuk di v1.

## 2. Layout (dari Excel)

Di line atas, **1 nomor = 1 flask yang tampil di 2 kotak (cope + drag)**, karena cope dan drag masih terpisah sebelum F/Closing. Flask 37 hanya punya 1 kotak.

| Area | Urutan nomor (kiri → kanan / atas → bawah) | Flask |
|---|---|---|
| Pouring Line A | 02 66 19 05 83 76 44 77 27 10 75 15 28 54 55 | 15 |
| Pouring Line B | 24 79 18 21 12 31 42 01 07 48 06 52 61 23 49 | 15 |
| Line atas (F/Closing → C/S Jig → V/Check → S/Cutter → Drill → Pouring cup → Mould M/C) | 13 13 · 04 04 · 25 25 · 26 26 · 29 29 · 40 40 · 56 56 · 74 74 · 16 16 · 20 20 · 37 | 11 (21 kotak) |
| Kolom kanan | 39, 14, 43 (di kanan 39/14), 84, 67 | 5 |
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
- Data status dan kondisi disimpan di **localStorage**.
- Git lokal, **commit di setiap perubahan**.

## 6. Belum termasuk (tahap berikutnya)

- **Animasi flask** berjalan, berputar, dan saling mendorong. Alurnya akan dijelaskan pengguna.
- Riwayat atau log perubahan.
- Pemakaian di banyak perangkat (perlu server + database).
- PIN untuk Pengaturan.
- Penukaran otomatis flask NG dengan standby.
