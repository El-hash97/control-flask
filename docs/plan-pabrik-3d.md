# Planning: Menu "Pabrik 3D" (semua mesin dalam satu halaman)

Nama menunya di aplikasi **3D View** sejak 2027-01-01 (permintaan pengguna); catatan dan kode tetap memakai nama "Pabrik 3D".

Dibuat 2026-12-14. Melanjutkan [plan-animasi-line.md](plan-animasi-line.md).

## Tujuan

Menu baru, sejajar **Top view** dan **3D isometrik**: **Pabrik 3D** (sejak 2026-12-28 Top view, Pabrik 3D, dan Pengaturan ada di menu setengah lingkaran di tepi kiri tengah; 3D isometrik jadi tombol di kanan atas layar Top view). Isinya satu scene Three.js berisi seluruh denah dalam skala 1:1:

- 10 stasiun yang sudah punya animasi (Mould M/C, Pouring cup, Drill, S/Cutter, V/Check, C/S Jig, F/Closing, Pouring Line A/B, Transfer car, Barashi), di posisi label masing-masing di denah.
- Semua flask: **88 flask** (85 di 86 slot line, F03 kosong, plus 3 di Out line: 34, 59, 72), masing-masing cope + drag = 176 setengah flask, dengan nomor yang sama dengan denah 2D.
- Pabrik terus berjalan: flask maju satu slot tiap takt (sama dengan `step()` di `engine.mjs`), mesin bergerak dengan siklusnya sendiri.
- Jalan lancar di laptop tanpa GPU terpisah (Intel UHD).

## Yang sudah ada dan dipakai ulang

| Bagian | Sumber | Dipakai untuk |
|---|---|---|
| Posisi slot, label stasiun, transfer car | `data/layout.json` (dari `Maping Flask.xls`) | Letak flask dan mesin |
| Logika langkah flask | `engine.mjs` (`step`, `loopOrder`, `TOTAL = 88`) | Flask mana pindah ke mana tiap takt |
| Status hidup (slot, NG, KOSONG, takt 48 dtk) | `app.js` (`state`, `taktSec`) | Pabrik 3D menampilkan keadaan yang sama dengan dashboard |
| Gerak tiap mesin | `M.pose(t)` di `src/anim-*.mjs` (siklus `T = 16` dtk) | Satu sumber gerak, juga di pabrik |
| Popup detail per mesin | `openAnim3d(dialog, M)` | Klik mesin di pabrik = buka popup detail yang sudah ada |
| Bundel three.js, lazy load, `fuse()` | `vendor/three`, `anim3d.mjs` | Tetap dimuat hanya saat menu dibuka |

## Kritik terhadap permintaan (dan keputusan)

1. **"Lewat Sculta agar lebih ringan."** Ringan atau tidaknya scene ditentukan jumlah segitiga, draw call, dan bayangan, bukan alat pembuatnya. Mould M/C dulu dibuat di Sculta lalu diganti Blender karena butuh rinci. Gabungan 10 GLB detail saat ini sudah **252 ribu segitiga dan ±734 primitive**, dan tiap GLB membawa flask-nya sendiri (akan dobel dengan 176 flask pabrik).
   **Keputusan:** Sculta dipakai untuk membuat **versi pabrik (low-poly)** tiap mesin dan flask: bentuk tetap sesuai model Blender (ukuran diambil dari konstanta `*.py` yang sama), tapi tanpa rongga pasir, baut, dan detail yang tak terlihat dari jarak 10–60 m. Model detail Blender tetap dipakai di popup.
2. **"1:1."** Denah Excel adalah skema: jarak antar baris (Y) di Excel tidak pasti berskala sama dengan jarak antar flask (X). Skala ditentukan dari pitch flask line atas (1,75 m = jarak satu kotak di denah), lalu setiap mesin dicek **tabrakan footprint** dengan flask/line di sebelahnya. Bila tabrakan, ditandai di laporan (bukan diam-diam digeser).
3. **"Selalu berjalan."** Flask di denah pindah sekaligus tiap 48 detik. Di 3D, perpindahan itu dibuat mengalir: roller conveyor membawa flask selama beberapa detik di awal takt, lalu mesin menjalankan siklusnya, lalu diam sampai takt berikut. Bila dashboard dijeda/line stop, pabrik ikut diam (status sama).
4. **Jumlah flask.** `TOTAL = 88` di engine, tapi denah hanya menampilkan 85 di line. Tiga flask Out line tetap digambar di area Out line agar jumlahnya 88.

## Anggaran performa (laptop Intel UHD, 1920×1080)

| Ukuran | Batas | Cara |
|---|---|---|
| Draw call | ≤ 120 | Satu `InstancedMesh` untuk cope, satu untuk drag, satu untuk nomor; bagian diam tiap mesin digabung `fuse()` |
| Segitiga | ≤ 200 ribu | Mesin pabrik 2–8 ribu segitiga; flask ±1,5 ribu × 176 lewat instancing |
| Bayangan | Tanpa shadow map real-time (sejak 2026-12-28 ada, lihat "Soft shadow") | Lantai dengan AO dipanggang + bayangan blob (quad transparan) di bawah tiap flask/mesin, ikut instancing |
| Resolusi | `pixelRatio` 1, turun otomatis ke 0,75 bila frame > 22 ms selama 2 dtk | Skala dinamis |
| Material | `MeshLambertMaterial` + warna per vertex | Lebih murah dari `MeshStandard` per piksel |
| CPU per frame | < 4 ms | Update 176 matriks instance + node bergerak mesin; tanpa sentuh DOM di render loop |
| Target fps | ≥ 45 (minimum 30) | Diukur dengan `tools/rekam-anim.mjs fps` pada skala layar asli |

Hemat lain: render berhenti saat menu ditutup atau tab tersembunyi; mesin yang di luar layar tidak dihitung posenya (frustum check per mesin); label 2D (nama stasiun, angka) memakai satu canvas overlay yang diperbarui maksimal 4× per detik.

## Struktur kode

```
asset/3d/pabrik.sculta        skrip Sculta: flask low-poly + 10 mesin low-poly + lantai/conveyor/rel
asset/3d/pabrik.glb           hasil ekspor (satu file, node per mesin, node bergerak bernama)
src/pabrik3d.mjs              scene pabrik: denah → meter, instancing flask, mesin, kamera, loop
test/pabrik3d.test.mjs        aturan: 88 flask, tidak ada dua flask di satu slot, posisi = denah, tanpa tabrakan
```

- `build.mjs`: tombol `data-view="pabrik"` di navbar + GLB di-inline (gzip + base64), seperti mesin lain.
- `app.js`: `setView("pabrik")` menyembunyikan peta SVG dan memanggil `openPabrik(stage, () => state)`. Pabrik membaca `state` dashboard, tidak punya data sendiri.
- Tiap modul `anim-*.mjs` mendapat satu fungsi tipis `factory(node, pose)` yang memetakan nilai pose ke node low-poly (mis. kepala squeeze naik-turun, kereta bergeser, cope dibalik). Gerak tetap dari `M.pose(t)`, jadi popup dan pabrik tidak bisa berbeda.

## Tahapan (tiap tahap: buat → kritik → perbaiki → commit)

Tiap tahap ditutup dengan **gerbang kritik**: screenshot dari 3 sudut, dibandingkan dengan denah 2D dan model Blender, ukur fps, tulis apa yang salah, perbaiki, baru lanjut.

| # | Tahap | Hasil | Gerbang kritik |
|---|---|---|---|
| 1 | Denah → meter | Fungsi konversi slot/label → (x, z) meter; skala dari pitch 1,75 m; tes posisi | Overlay titik slot 3D di atas top view 2D: harus berimpit; laporan jarak antar baris dalam meter |
| 2 | Flask low-poly di Sculta | Cope + drag ±1,5 ribu segitiga, ukuran dari `line.py` (1560 × 1000 × 300 mm) | Bandingkan siluet dengan flask Blender; cek nomor terbaca |
| 3 | Lantai, conveyor, rel, transfer car | Roller conveyor tiap baris (A, B, Cooling, line atas), rel transfer car kiri/tengah/st70 | Semua slot duduk di atas conveyor; tidak ada flask melayang |
| 4 | 176 flask hidup | Instancing, nomor, warna NG/KOSONG sama dengan 2D, pindah mengalir tiap takt mengikuti `step()` | Hitung 88 di scene; cocokkan 10 nomor acak dengan 2D; fps pertama diukur di sini |
| 5 | 10 mesin low-poly di Sculta | Satu per stasiun, node bergerak bernama sama dengan pose | Bandingkan dengan sheet Blender tiap mesin; cek footprint tidak menabrak line |
| 6 | Mesin bergerak | `factory(node, pose)` per mesin, siklus sinkron ke takt | Mesin bergerak saat flask di dalamnya, diam saat flask lewat |
| 7 | Antarmuka | Tur kamera antar stasiun, klik mesin → popup detail, klik flask → popup flask yang sudah ada, legenda, indikator takt | Uji klik, keyboard, putar tangan, buka-tutup menu berulang |
| 8 | Optimasi dan ukur | Skala dinamis, frustum per mesin, ukuran `index.html` | fps di laptop tanpa GPU ≥ 45; `cpu` < 4 ms; draw call ≤ 120 |

Setiap tahap di-commit lokal. Push hanya bila diminta.

## Hasil tahap 1: denah → meter (2026-12-14)

Kode: `denahPt` / `denahMeter` di [src/pabrik3d.mjs](../src/pabrik3d.mjs), aturan di [test/pabrik3d.test.mjs](../test/pabrik3d.test.mjs), gambar kritik dengan `node tools/denah-pabrik.mjs` (→ `cek/denah-pabrik.png`, 1 kotak grid = 1 m).

- **Skala 33,32 mm per pt Excel** (21 kotak line atas berjarak 1,75 m). Denah pabrik **63,0 × 10,6 m**.
- **Koordinat dari Excel asli, bukan dari peta 2D.** Peta 2D direnggangkan untuk layar (Y ×2), line atas digeser ke tengah Line A–B, dan kolom Barashi dirapatkan menjadi 0,83 m antar flask, lebih sempit dari lebar flask 1,0 m. Pabrik 3D memakai Y Excel (line atas 1,15 m di bawah Line A, tidak bersilangan karena berbeda rentang X) dan jarak kolom Barashi Excel 1,27 m. Urutan dan nomor flask tetap sama dengan peta 2D.
- **Jarak antar baris:** Line A → line atas 1,15 m, line atas → Line B 3,92 m, Line B → Cooling 4,01 m. Pitch Line A/B 1,69 m, Cooling 1,70 m, baris kanan bawah 1,62–1,85 m; semuanya lebih panjang dari flask 1,56 m.
- **Tidak ada flask yang bertumpuk** (99 tapak setengah flask: 86 slot, 10 drag kedua di line atas, 3 Out line; tetap aman sampai 10 flask Out line).
- Di line atas satu takt memindahkan pasangan cope + drag **3,5 m** (2 pitch). Jarak antar stasiun juga 3,5 m; posisi T07 (antara Pouring cup dan Mould M/C) tanpa stasiun.

Temuan untuk tahap 5 (mesin):
- Model Blender beberapa mesin **lebih panjang dari 3,5 m** jatah satu stasiun, sehingga bertabrakan dengan tetangganya: F/Closing 4,75 m ↔ C/S Jig 4,0 m, S/Cutter 2,6 m ↔ Drill 4,0 m. Penyebab utamanya pembalik cope yang di model diletakkan satu pitch dari stasiun. Versi pabrik harus menaruh pembalik di posisi pitch yang benar dan memotong lebar mesin ke 3,5 m.
- Tapak F/Closing (sisi kiri) ±0,3 m masuk ke jalur flask di atas transfer car tengah.
- **Koreksi pengguna (2026-12-14): Pouring Line A dan B adalah seluruh baris**, dari ujung transfer car kiri (ke Cooling Area) sampai ujung transfer car tengah (sisi F/Closing), bentang 27,2 m berisi 15 mould. Versi pabrik: hood dan monorail ladle sepanjang bentang itu, bukan satu mesin di tengah baris. Satu set per line; hanya line yang aktif yang bergerak.
- **Gerak ladle (pengguna 2026-12-14):** ladle berjalan mundur (melawan arah aliran mould) dari mould ke mould, mulai dari ujung transfer car Cooling Area sampai ujung transfer car F/Closing, di monorail sepanjang pouring line.
- Transfer car dan Barashi digerakkan sepanjang Z denah (`axis: "z"`), jadi modelnya diputar 90°.

## Hasil tahap 2: flask low-poly di Sculta (2026-12-14)

Sumber [asset/3d/pabrik.sculta](../asset/3d/pabrik.sculta) → `asset/3d/pabrik.glb` (22 KB). Ukuran dari `line.py`: 1560 × 1000 × 300 mm, lubang 1000 × 800, flens atas dan flens ujung, pelat putih di dinding panjang, bos bush, roda drag 4 × Ø120 di bawah dasar.

| Versi | cope | drag | 88 flask (cope + drag + pasir) | Masalah yang ditemukan |
|---|---|---|---|---|
| 1 | 544 | 760 | 122 ribu | Lebih dari separuh anggaran; semua abu-abu (pelat putih hilang); warna pasir bukan palet Blender |
| 2 | 488 | 784 | 120 ribu | Boolean union memecah pelat putih (107 segitiga untuk 2 balok) dan roda (236) |
| 3 | 224 | 384 | 58 ribu | Lubang pin di flens ujung dibuang, padahal terlihat jelas dari atas (foto pengguna) |
| 4 | 332 | 492 | 77 ribu | Di ±0,6 m cincin bush di drag ada di muka pisah, cope tidak bisa duduk rata |
| 5 (dipakai) | 368 | 464 | **78 ribu** | — |

Perbaikan di versi 3: bagian yang tidak perlu dilebur (pelat, bos, roda) diekspor sebagai node sendiri lalu digabung di three.js; sudut lubang chamfer 1 segmen; dinding luar tanpa bevel (tertutup flens); rib di bawah flens dibuang. Warna = palet `bentuk.py` (steel, white, dark, sand), sama dengan popup.

Versi 4 (foto pengguna 2026-12-14, cope di Mould M/C, cup kotak di kiri bawah = sisi −X, −Y): di sisi −X ada bush dengan cincin sedikit menonjol ke atas (perkiraan Ø90 mm, tinggi 12 mm, lubang Ø52); di sisi +X lubang sedikit lebih kecil (perkiraan Ø44) tanpa cincin. Lubang tembus, jadi lingkaran gelap juga di muka bawah flens untuk cope yang dibalik.

Posisi: pengguna mengonfirmasi pusat lubang **±0,6 m** dari tengah flask (dari foto tampak dekat tepi lubang dalam), bukan `PIN_X` ±710 mm di `line.py`. Di ±0,6 m lubang ada di flens atas tengah (±0,65 m, muka atas 297 mm), jadi cincin bush duduk di 297 mm. Karena muka atas drag adalah muka pisah, pengguna memilih **cincin hanya di cope** (versi 5); drag punya dua lubang rata. Bush dibuat tabung terbuka (lubang gelap terlihat di dalam cincin). Model Blender di popup sedang diperbarui di sesi terpisah ("Bush pin flask di model Blender popup").

Sengaja dibuang (tak terlihat dari 10–60 m): rongga dan pouring cup di pasir, slot di pelat putih, bibir chrome, baut. Tes menjaga ukuran = `line.py` dan anggaran ≤ 450 segitiga per setengah flask.

## Hasil tahap 3: lantai, jalur, transfer car (2026-12-14)

Kode: `tracks`, `support`, `trackItems` di [src/pabrik3d.mjs](../src/pabrik3d.mjs); modul `trk_*`, `car_*`, `pit`, `grate` di [asset/3d/pabrik.sculta](../asset/3d/pabrik.sculta); gambar kritik `node tools/denah-pabrik.mjs` (rel abu, deck kuning) dan `cek/jalur-contoh.png` (contoh 3D).

- **Jalur = rel + rol, bukan roller conveyor biasa.** Sesuai `line.py`: drag beroda di dua rel (±465 mm, kepala rel 120 mm di bawah dasar flask), cope di rol pendek di antara rel (atas rol = dasar flask). Satu ketinggian untuk seluruh denah: dasar flask **0,7 m** di atas lantai (FLOOR −700 di sebagian besar model Blender; Mould M/C, Pouring cup, Drill, S/Cutter memakai −1000).
- **8 jalur**: Line A, Line B, Cooling (dua bagian, terpotong kereta st70), line atas, Full out (dua bagian), kolom Barashi (bergerak di sumbu z, rantai melintang, diperkirakan). Baris berhenti di tepi deck kereta.
- **3 kereta**: kiri = kolong 1,9 m × 12,2 m dalam 1,75 m dengan grating (mesin Transfer car, scissor lift, dibuat di tahap 5); tengah dan st70 = carriage kuning di rel lantai dengan deck berisi rel + rol line (diperkirakan, tidak ada model).
- **Aturan di tes:** kedua pasang roda drag tiap slot di atas rel jalur atau deck kereta (K05 ditopang Barashi, Out line di lantai); tinggi rel jalur = rel deck = dasar roda drag; atas rol = dasar cope (≤ 4 mm); kaki dan rel kereta di lantai.
- **Anggaran:** jalur 33 ribu segitiga (647 pasang rol, 105 kaki), 1 draw call per modul lewat instancing. Bersama flask 111 ribu dari 200 ribu; sisa ±89 ribu untuk 10 mesin.

Kritik dan perbaikan:
| Temuan | Perbaikan |
|---|---|
| Deck 1,76 m (`transfer_car.py`) menabrak flask R05: R04–R05 hanya 1,62 m | Deck pabrik 1,6 m (`CAR_HALF` 0,8) |
| Garis Full out di Excel 0,09 m di atas kotak slot F, flask F tidak di rel | Jalur Full out di Y slot F |
| Rel deck kereta 20 mm lebih rendah dari rel line | Rel deck setinggi rel line (−120 mm) |
| Rol segi-6: sisi datar atasnya 9 mm di bawah dasar cope (cope melayang) | Sumbu rol dinaikkan 7 mm |
| Roda kereta tersembunyi di dalam badan | Badan disempitkan, rangka samping dinaikkan |

Belum: lantai dengan lubang kolong dan susunan modul di three.js dibuat di tahap 4 (scene pertama). Rol adalah bagian terberat (26 ribu segitiga, sebagian besar tertutup flask); bila fps kurang di tahap 8, turunkan jadi segi-4 atau hanya di celah antar flask.

## Hasil tahap 4: 88 flask hidup, menu Pabrik 3D (2026-12-25)

Kode: gerak murni `restPoses`, `flowOf`, `moveAt` dan scene `openPabrik` di [src/pabrik3d.mjs](../src/pabrik3d.mjs); menu di `build.mjs` dan `setView` di `app.js`; gerbang kritik [tools/pabrik.mjs](../tools/pabrik.mjs) (`node tools/pabrik.mjs cek/` dan `node tools/pabrik.mjs fps`).

- **Menu "Pabrik 3D"** di sebelah 3D isometrik. Membaca `state`, `shots`, dan takt dashboard; tombol kamera yang sama (Semua, Pouring, Line atas, Cooling, St. Full out) dipakai untuk kamera 3D.
- **88 flask = 176 setengah flask.** Slot semua 88 nomor (bukan hanya 10) dibandingkan otomatis dengan gambar 2D: keadaan awal, sesudah 1 takt, sesudah lompat 37 takt, sesudah buka-tutup menu; semuanya sama.
- **Aliran satu takt** mengikuti `step()`: maksimal 16 detik (atau 60% takt) di awal takt, lalu diam. Urutannya mengosongkan tempat dulu: F/Closing menutup dan kereta tengah menarik mould, line atas maju, Barashi naik, kolom Barashi maju, lalu pouring line dan Cooling didorong keretanya. Tukar, edit, atau lompat beberapa takt langsung di tempat (tanpa gerak). Jeda = diam.
- **Tes** (60 takt, termasuk pergantian line): mulai dan berakhir tepat di slot; di 5 takt lebih, 101 titik per takt, tidak ada dua setengah flask yang bertabrakan, dan kereta selalu di bawah flask yang berada di atas relnya.
- Cope terbalik di S/Cutter, V/Check, C/S Jig; berputar di Drill dan C/S Jig. Pasir ada dari Mould M/C sampai Barashi; flask KOSONG, Full out, dan Out line tanpa pasir.
- Warna = 2D: NG tomat per setengah flask (tanpa kedip), Full out hijau, Out line oker, plat nomor kuning ≥ 900 dan merah ≥ 1000 shoot, sorotan hijau di line aktif.

| fps (1440 × 810) | pixelRatio 1 | pixelRatio 1,5 | CPU per frame |
|---|---|---|---|
| Intel UHD, semua / dekat | 219 / 275 | 189 / 193 | ≤ 0,7 ms |
| Tanpa GPU sama sekali (SwiftShader), semua | 21 | 7 | — |

17 draw call, 113 ribu segitiga (batas 120 dan 200 ribu; sisa ±87 ribu untuk mesin). Angka fps tanpa batas layar. Resolusi bawaan 1,5 dan turun sendiri ke 1 lalu 0,75 bila frame > 22 ms selama 2 detik (dimajukan dari tahap 8). Scene hanya digambar bila ada yang bergerak: 0 frame saat jeda dan saat menu lain dibuka. Mulai tahap 6 mesin bergerak terus, jadi ukur lagi.

Kritik dan perbaikan:
| Temuan | Perbaikan |
|---|---|
| K04 → K05 miring menyerempet flask di K03 (tertangkap tes) | Jalur siku: ke samping, lalu maju |
| Nomor drag tembus lewat lubang flask tanpa pasir (12, 31, 34 dobel) | Plat atas drag disembunyikan selama tertutup cope |
| Sudut "Semua" dari depan menyisakan separuh layar kosong; terlalu miring membuat ujung jauh tak terbaca | Kamera diputar 13° dari sisi operator (sejak 2026-12-26: 6°, lebih tinggi, dari sisi line atas) |
| Sudut "St. Full out" menaruh kolom Barashi di balik panel KPI | Kotak kamera sampai line atas |
| Tepi kolong bergerigi (dua bidang sama tinggi) | Dinding kolong turun 20 mm |

Belum: K05 tampak melayang sampai mesin Barashi dibuat (tahap 5), begitu juga pengangkatnya; cope yang berputar belum dipegang pembalik; kereta kiri masih kereta rel biasa, bukan scissor lift di kolong; label KOSONG dan lot belum ada di 3D (tahap 7).

## Hasil tahap 5: 10 mesin low-poly terpasang (2026-12-25)

Sumber: [asset/3d/pabrik-mesin.sculta](../asset/3d/pabrik-mesin.sculta) → `pabrik-mesin.glb` (371 KB, 68 KB sesudah gzip). Letak mesin: `machines(D)`, pose node bergerak: `machinePose(D, F, u)` (tahap 6), scissor lift: `scissor(lift)` di [src/pabrik3d.mjs](../src/pabrik3d.mjs).

- **16 modul, 6,8 ribu segitiga; 10,2 ribu sesudah dipasang di denah** (modul berulang: 10 bay pouring, 2 pembalik cope, 3 pusher/puller, 7 panel dan lampu). Ukuran dari model Blender popup.
- **Origin modul = origin popup.** Kepala Mould M/C, Pouring cup, Drill, S/Cutter, V/Check, dan C/S Jig ada di slot drag; pembalik cope satu pitch di hilirnya jatuh tepat di slot cope. F/Closing di slot cope T01.
- **Node bergerak terpisah** dengan nama sama seperti popup, siap digerakkan `pose(t)` di tahap 6. Semua bagian diam menjadi satu mesh.
- **Transfer car kiri = scissor lift di kolong**: deck naik setinggi line di baris aktif, turun 1,45 m, lewat di bawah grating, naik di Cooling, lalu didorong pusher. Grating terbuka ±0,7 m di Line A, B, dan Cooling.
- **Barashi** di K05, relnya menopang flask; gantry mengangkat flask 0,25 m ke T11. Sejak 2027-01-01 flask dari K04 digeser di short roller ke samping punch, lalu cross chain naik 0,14 m dan membawanya ke K05 sekaligus memajukan kolom (bentuk dan waktu perkiraan).
- **Tes baru**: tiap segitiga mesin (bagian diam dan node di posisi diam) terhadap 176 setengah flask sepanjang 2 takt (transfer car kiri hanya sebelum ia bergerak); antar mesin tidak saling menembus; mesin tidak menembus lantai; flask di kolong tidak menabrak grating; deck kiri selalu tepat di bawah flask.

| Diukur bergantian, 1440 × 810 | Tahap 4 | Tahap 5 |
|---|---|---|
| Intel UHD, semua: pixelRatio 1 / 1,5 | 193 / 114 fps | 197 / 121 fps |
| Intel UHD, dekat: pixelRatio 1 / 1,5 | 178 / 140 fps | 188 / 95 fps |
| Tanpa GPU (SwiftShader), semua, pixelRatio 1 | 74–79 ms per frame | 84–90 ms per frame |
| Draw call / segitiga | 17 / 113 ribu | 68 / 124 ribu |

CPU ≤ 0,8 ms per frame. Alat ukur sekarang menunggu GPU selesai sebelum menghitung fps, jadi angka SwiftShader tahap 4 yang lama (21 fps) terlalu tinggi: antreannya belum selesai digambar. Beban laptop juga banyak memengaruhi angka, jadi bandingkan versi hanya bergantian di waktu yang sama.

Kritik dan perbaikan:
| Temuan | Perbaikan |
|---|---|
| Lembaran gelap melayang di atas line, balok pouring salah letak | Sculta memakai ulang geometri dengan geser dan skala di node; penggabung mesh sekarang menerapkannya |
| Flask yang diangkat Barashi menabrak kolom Barashi (tertangkap tes) | Urutan takt disusun ulang; gantry ke samping kolom dulu, baru ke T11 |
| Cope yang berputar di Drill menyerempet tiang S/Cutter (tertangkap tes) | S/Cutter 6 cm lebih sempit per sisi (lebih sempit dari model popup) |
| Sisi mesin yang membelakangi cahaya terlalu gelap | Cahaya dari bawah dinaikkan |
| Label Pouring Line B tertutup flask Cooling Area | Label digeser ke dekat line |

Belum: semua mesin masih diam, termasuk pusher, pengangkat Barashi, dan ladle (tahap 6), jadi flask yang diangkat atau diputar belum tampak dipegang. Label Pouring Line A tertutup hood Line B dari sudut "Semua" (label tampilan di tahap 7).

## Hasil tahap 6: mesin bergerak (2026-12-25)

- **Satu jam takt.** `u` = 0..1 mengikuti hitung mundur dashboard sepanjang takt (dulu flask selesai bergeser dalam 16 detik lalu pabrik diam). Jeda = beku, 0 frame. Menu yang dibuka di tengah takt langsung berada di titik yang benar: langkah sebelumnya dihitung dengan `unstep(state)`.
- **Satu sumber gerak.** `machinePose(D, F, u)` memakai fungsi pose popup (`mouldPose`, `drPose`, `csPose`, `fcPose`, dan lain-lain). Gantry Barashi, transfer car, dan perjalanan ladle ditulis khusus untuk pabrik.
- **Line atas** maju dua kali 1,75 m per takt: cope dikerjakan di antara maju pertama dan kedua, drag sesudahnya. Pembalik cope (Drill, C/S Jig) dan F/Closing bekerja di awal takt, saat line diam.
- **Pouring**: satu ladle untuk kedua line (pengguna 2026-12-26), selalu di line yang flasknya diam. Ladle bergeser satu mould per takt dari ujung Cooling ke ujung F/Closing dan menuang. Sesudah mould terakhir ladle kembali ke depan (ujung Cooling) selagi line itu masih diam. Begitu line itu mulai bergerak, ladle menyeberang di depan, lewat rel silang di atas transfer car kiri, lalu menuang mould pertama di line satunya (pengguna 2026-12-26: pindah lewat depan, bukan belakang). Saat antrean "ulangi line", ladle tetap di line yang diam. Flask kosong tidak dituang.
- **Transfer car kiri**: puller keluar, menempel, dan menarik flask ke deck; deck turun, lewat kolong, naik di Cooling; pusher mendorong.
- **Barashi**: gantry memisahkan cope di T11, mengambil flask kosong dari K05, lalu punch mendorong pasir flask berikutnya ke grating.
- **Pasir** muncul saat Mould M/C mengisi dan hilang saat punch turun, per setengah flask.
- **Tes baru**: mesin tidak menyentuh flask yang sedang bergeser; ladle dan gantry tidak menyapu flask diam, tiang, atau punch; akhir takt = awal takt berikutnya untuk semua node dan pasir; `unstep` = kebalikan `step`. Dicoba dengan 5 gerak yang sengaja dirusak: 4 tertangkap. Yang lolos: pisau S/Cutter menyapu saat line maju, karena ujung pisau 1 mm di atas flask dan memang tidak bersentuhan.

| Diukur bergantian, 1440 × 810 | Tahap 5 | Tahap 6 |
|---|---|---|
| Intel UHD, semua: pixelRatio 1 / 1,5 | 5,2 / 6,2 ms per frame | 5,3 / 6,4 ms per frame |
| Intel UHD, dekat: pixelRatio 1 / 1,5 | 6,6 / 6,7 ms per frame | 6,6 / 6,7 ms per frame |
| Tanpa GPU (SwiftShader), semua / dekat, pixelRatio 1 | 82 / 81 ms per frame | 84 / 84 ms per frame |
| CPU per frame (Intel) | 0,6–0,9 ms | 0,9–1,3 ms |
| Draw call / segitiga | 68 / 124 ribu | 71 / 124 ribu |

Tabel memakai ms per frame, bukan fps: saat diukur, versi tahap 5 menggambar dua kali per frame. Tanpa GPU sama sekali hasilnya ±12 fps, di bawah batas minimum 30. Karena pabrik sekarang bergerak sepanjang takt, bebannya juga terus-menerus. Keduanya dikerjakan di tahap 8.

Kritik dan perbaikan:
| Temuan | Perbaikan |
|---|---|
| Halaman gagal dimuat (`KFC is not defined`) padahal tes Node lolos | Build mengambil daftar nama dari baris `import` pabrik3d, bukan ditulis tangan |
| Tes tidak menangkap gantry yang diparkir terlalu rendah | Tes baru: ladle dan gantry yang bergeser tidak boleh menyapu flask diam |
| S/Cutter dicoba kembali ke lebar asli, menembus cope di T05 | Tetap 6 cm lebih sempit per sisi |
| Rel gantry Barashi terlalu pendek untuk memindahkan cope satu pitch | Gantry diperlebar 2 m ke arah line atas (perkiraan) |
| Aliran logam tidak terlihat dari samping | Dua bidang bersilang |

## Hasil tahap 7: antarmuka (2026-12-25)

- **Klik.** Flask → popup flask yang sama dengan peta 2D (termasuk tombol tukar); mesin → popup animasi prosesnya. Arahkan mouse untuk membaca keterangan. Geser > 6 px dihitung memutar kamera, bukan klik. Uji sinar ditulis sendiri (`rayTris`, `rayFlask`) karena bundel three.js tidak memuat `Raycaster`; 0,35 ms per klik.
- **Label stasiun** melayang di atas mesin: 11 tombol HTML (bisa dengan Tab dan Enter), menggantikan nama di lantai yang tertutup hood. Digeser hanya saat kamera bergerak; yang bertumpuk naik satu baris.
- **Tur** 10 stasiun urut perjalanan flask, pindah tiap 9 detik dan berulang. Teksnya dua kalimat pertama popup mesin itu, jadi satu sumber. Tur menunggu saat popup terbuka dan berhenti saat kamera diputar tangan.
- **Penunjuk takt**: line aktif, hitungan, detik tersisa, dan bar; diperbarui 4× per detik, bukan tiap frame.
- **Legenda** warna flask, plat nomor, dan lantai. **KOSONG** tertulis di plat nomor flask dandori.
- **Tukar manual**: flask NG diangkat ke Out line, lalu penggantinya masuk. Berlaku juga untuk flask yang dipindah lewat Pengaturan.
- **Hemat**: pabrik tidak digambar selama popup animasi terbuka.
- Belum: label lot Shikake belum digambar di 3D (terbaca di keterangan flask). Menu yang dibuka saat line berhenti baru bergerak di takt pertama sesudah line jalan.

Cek otomatis dengan mouse dan keyboard sungguhan: `node tools/pabrik.mjs klik`.

| Diukur bergantian, 1440 × 810, Intel UHD | Tahap 6 | Tahap 7 |
|---|---|---|
| Semua: pixelRatio 1 / 1,5 | 3,7 / 5,2 ms per frame | 3,3 / 5,9 ms per frame |
| Dekat: pixelRatio 1 / 1,5 | 4,2 / 6,0 ms per frame | 3,6 / 5,9 ms per frame |
| Draw call / segitiga | 72 / 124 ribu | 72 / 124 ribu |

Kritik dan perbaikan:
| Temuan | Perbaikan |
|---|---|
| Label Pouring Line B menutupi flask Line A, lalu flask Cooling | Dipindah ke ujung kanan line; ada cek otomatis label × nomor flask |
| Teks panel tur terlalu kecil di layar kecil | Panel tidak ikut mengecil bersama peta |
| Tombol "Semua" tetap menyala padahal kamera sudah pindah | Tombol kamera padam saat tur atau putar tangan |
| Sesudah tukar, mesin melompat ke akhir takt | Titik takt dipertahankan saat hanya flask yang berpindah |

## Hasil tahap 8: optimasi (2026-12-25)

Tanpa GPU, yang mahal ternyata mengolah titik segitiga, bukan piksel: di resolusi 10% pun satu frame masih 50 ms.

- **Versi jauh (LOD).** Flask yang di layar lebih kecil dari 32 piksel per meter memakai model ringkas dari Sculta ([pabrik-jauh.sculta](../asset/3d/pabrik-jauh.sculta)): ukuran luar dan warna sama, tanpa boss, roda, lubang pin, bush. Rol jauh hanya muka atasnya.
- **Hanya yang terlihat.** Flask, plat nomor, rol, dan kaki jalur di luar layar tidak dikirim ke GPU (`batch`, `render`).
- **Cahaya per titik**, bukan per piksel; muka datar hasilnya sama.
- **Tanpa GPU** (WARP, SwiftShader): tanpa antialias, mulai dari resolusi 1.
- **Ditinggal 5 detik tanpa disentuh: 30 fps**, disentuh kembali 60. Beban layar yang menyala terus jadi separuhnya.
- Penyaringan tekstur bayangan 8× dibuang (10 ms per frame di SwiftShader, gambarnya memang buram).

Fps nyata di layar 60 Hz, line jalan, sudut Semua (`node tools/pabrik.mjs nyata 1`), disentuh / ditinggal:
| Laptop ini (12 thread) | Tahap 7 | Tahap 8 |
|---|---|---|
| Intel UHD, skala 1,5 | tidak diukur dengan cara ini | 60 / 30 |
| GPU dimatikan, Chrome 159 memakai WARP | 55 / 54 | 60 / 30 |
| SwiftShader (dipaksa) | 10 / 10 | 17 / 17 |

| Beban per frame, sudut Semua, skala 1 | Tahap 7 | Tahap 8 |
|---|---|---|
| Segitiga / draw call | 124 ribu / 72 | 39 ribu / 72 |
| WARP | 19,3 ms | 6,6 ms |
| SwiftShader | 76 ms | 26 ms |
| Intel UHD | 4,9–6,2 ms | 6,2–6,7 ms (tidak lebih cepat; sudah jauh di bawah 16 ms) |

Target tahap ini tercapai di WARP: ≥ 45 fps, `cpu` 0,6 ms (batas 4), draw call 72 (batas 120). SwiftShader tetap di bawah 30 fps. Laptop dengan CPU lebih lemah belum diuji.

`index.html` 4,2 MB. Sekitar tiga perempatnya (3,3 MB) model popup yang sudah ada, dibaca hanya saat dibuka, jadi tidak diperkecil; model pabrik sendiri ±0,1 MB. Tanpa GPU, pembukaan WebGL pertama di SwiftShader bisa 7–10 detik; itu waktu Chrome, menyusun pabriknya sendiri ±0,1 detik.

Kritik dan perbaikan:
| Temuan | Perbaikan |
|---|---|
| Flask NG tidak merah dari sudut Semua: baja versi jauh tidak ikut diwarnai | Diperbaiki; alat kritik sekarang membaca warna piksel tiap flask Cooling, dari jauh dan dekat |
| `failIfMajorPerformanceCaveat` tidak mengenali SwiftShader | Dikenali dari nama penggambarnya |
| Fps tanpa batas layar memberi 38, di layar 60 Hz hanya 17 | Mode ukur `nyata` memakai layar 60 Hz |

## Uji Rust dengan fast-anything (2026-12-25)

Beban uji tetap: `node tools/beban.mjs 12000` (pose 68 flask bergerak dan semua mesin). Ulangi dengan `fast-anything scan --quick --no-infer -- node tools/beban.mjs 12000`.

- **Dipasang, JavaScript:** `byStation` dicari sekali per denah (sebelumnya untuk tiap flask di tiap frame) dan `keyAt` tanpa destructuring. Terverifikasi 1,691 → 0,815 detik, 2,08× (95%: 1,88–2,38×). `pabrik3d.test` 8,9 → 3,3 detik.
- **Dipasang atas permintaan, Rust/WebAssembly:** `lay` (matriks 176 setengah flask, pasir, plat nomor, bayangan) dan `cull` (pemilahan yang terlihat dan LOD) di `src/pabrik.rs`; versi JavaScript-nya dihapus. Hasil kompilasi `asset/pabrik.wasm` ikut di repo, jadi `node build.mjs` tidak butuh Rust; perintah kompilasinya di kepala `src/pabrik.rs`.
  - Di halaman: pemilahan 0,14–0,15 → 0,05–0,06 ms (Intel), 0,09–0,13 → 0,03–0,04 ms (tanpa GPU). `drawFlow` tidak berbeda jelas (0,2–0,6 ms, sebagian besar masih pose di JavaScript). Fps sama, 61–62.
  - 33 gambar kritik dibandingkan dengan versi JavaScript: selisih piksel paling besar 5 dari 255. `index.html` +6 KB. `test/pabrik3d.test.mjs` membandingkan modulnya dengan rumus acuan.
- **Bukan sasaran Rust:** tanpa GPU sebagian besar waktu ada di penggambar CPU milik Chrome; `build.mjs` 75% gzip (sudah kode C); `pick()` 0,3 ms.
- Fps tanpa GPU ikut beban laptop: halaman yang sama terukur 33–61 fps, versi lama maupun baru.

Pindahkan juga pose (`moveAt`, `machinePose`) ke Rust hanya bila `drawFlow` + `cull` melewati ±3 ms per frame, misalnya kalau jumlah flask berlipat.

## Realisme dan simulasi (2026-12-25)

Permintaan: seperti pabrik asli (material, tiang, debu, pasir, asap, dinding, pagar), dan semua mesin serta flask berjalan.

- **Gedung**: [asset/3d/pabrik-gedung.sculta](../asset/3d/pabrik-gedung.sculta) → `pabrik-gedung.glb`: tiang H, rangka atap, lampu high-bay, pagar expanded metal, railing pipa, partisi, panel listrik, pipa dan cable tray, ducting hood, kipas dinding, APAR, gundukan pasir, bin, silo. Letaknya di `gedung(D)`. Dinding dan atap hanya terlihat dari dalam; rangka atap, tiang depan, dan ducting tampil hanya saat kamera ada di dalam gedung, jadi sudut Semua tetap terbuka.
- **Material**: semua tekstur dilukis ke canvas saat menu dibuka ([src/pabrik-suasana.mjs](../src/pabrik-suasana.mjs)): kotoran dan karat, lantai beton dengan sambungan cor, tumpahan pasir, checker plate, garis kuning, dinding seng, jaring pagar, muka pasir cetakan. Bagian dekat lantai lebih gelap. Pantulan lampu di logam dan butiran lantai hanya bila ada GPU.
- **Partikel**: satu `Points` tanpa keadaan (`butir(t, …)`), paling banyak 420 butir: asap dan percikan ladle, uap dan pijar di pouring cup yang masih panas, debu Mould M/C dan Barashi, pasir jatuh di mesin yang memotong. Separuhnya bila tanpa GPU. Logam cair menerangi benda di dekatnya.
- **Plat nomor** di atas flask mengecil di pojok saat kamera dekat, supaya cetakan pasirnya terlihat.
- **Simulasi**: tanpa Shikake pabrik berjalan sendiri dari posisi dashboard, satu slot per takt, HUD menulis "Simulasi". Data dashboard tidak disentuh. Bila Shikake tersambung atau mode Disconnect aktif, pabrik mengikuti itu, jadi berhenti saat line berhenti. Diam bila sistem meminta gerak dikurangi.
- **Pouring cup di kiri bawah** dilihat operator, satu sisi dengan bush (pengguna 2027-01-01): `CUP_X` = +0,4 m, kebalikan popup karena pabrik dilihat dari sisi -z. Berlaku untuk semua flask (flask tidak pernah diputar di jalur), ladle, dan kepala mesin Pouring cup dan Drill beserta duct dan bin-nya.
- **Sisi depan** (pengguna 2026-12-26, dengan gambar): pabrik dilihat dari sisi line atas dan Line A; Barashi di kiri, Transfer car di kanan, Cooling dan Out line di belakang. Koordinat denah tidak berubah. Nomor flask diputar 180°, mesin dicerminkan terhadap line-nya sendiri (`mz` di `machines()`), dinding berisi pipa, kipas, dan panel pindah ke belakang Out line. Barashi dan Transfer car tetap karena geraknya mengikuti denah. Denah 2D dan popup tidak ikut dibalik.
- **Ladle** (permintaan 2026-12-26, acuan foto pouring 2026-12-12): setir dan gearbox di lengan sebaliknya (+X), tutup setengah di belakang, menjauhi spout. Sebelumnya tutup menutupi sisi spout karena tanda sumbu terbalik di Sculta. Bentuk: badan pelat dengan sabuk dan rusuk, lapisan refraktori, spout beralur, tutup dengan dua gagang, bail pelat berbaut bernomor 15, hook, gearbox berbaut, setir berjari-jari lima, kabel dan pendant hoist. Material sendiri (`ladleMat`): baja hangus dan lelehan terak, refraktori yang membara dekat logam, logam cair berkerak yang mukanya tetap datar saat ladle miring. Popup Pouring tidak diubah.
- **Tanpa operator** (permintaan 2026-12-26): model orang dihapus dari gedung dan dari samping ladle.
- **Panel kiri bawah** diringkas (2026-12-26): satu baris berisi line, sisa takt, tombol tur, dan ikon legenda, dengan garis takt di tepi bawah. Tombol maju/mundur dan kartu stasiun (satu kalimat) hanya muncul selama tur; legenda membuka kartu kecil di atas panel.
- **Tes** menangkap satu kesalahan letak: railing menembus tiang hood. Cek halaman menangkap satu: pabrik tertinggal di tengah gerakan saat simulasi berhenti.
- **Fps** halaman nyata: 60 disentuh, 30 ditinggal, dengan Intel UHD (skala 1,5) maupun tanpa GPU (skala 1). Tanpa GPU skala 1: 12,4 ms per frame di sudut Semua, 16,7 ms dari dekat; paling banyak 88 draw call dan 62 ribu segitiga. `index.html` 4,32 → 4,42 MB (4,41 MB tanpa operator).

## Blueprint (2026-12-27)

Permintaan: cantumkan blueprint di menu Pabrik 3D. Pengguna memilih gambar denah yang lalu terbangun menjadi pabrik, langsung di scene, bukan film Blender.

- **Tombol Blueprint** di panel kiri bawah. Urutan 23 detik: pabrik turun ke kertas biru, denah tergambar, lalu jalur, mesin, flask, dan gedung naik bergantian; terakhir gelombang material menyebar dari ladle. Bisa dijeda dan digeser maju mundur. Kamera turun dari tampak atas ke sudut Semua, kecuali diputar tangan.
- **Satu jam**: semua keadaan dihitung dari `t` oleh `bangunAt(t)` dan `tumbuh(x, t)` (murni, diuji). Flask memakai posisi dashboard saat itu.
- **Denah** dilukis `lukisDenah` dari data scene yang sama (`denahMeter`, `tracks`, `gedung`, dan kotak pembatas model mesin), jadi garis dan bangunannya berimpit.
- **Tanpa beban saat tidak dipakai**: potongan shader hanya dikompilasi dengan define `BANGUN` selama blueprint terbuka. Sesudah ditutup pikselnya sama persis dengan sebelum dibuka.
- Selama blueprint, label stasiun disembunyikan dan klik mesin/flask mati. Bila sistem meminta gerak dikurangi, blueprint berhenti di denah jadi dan digeser sendiri.
- Cek: `node tools/pabrik.mjs biru` (gambar `cek/k-biru-*.png`).

## Yang diperkirakan (perlu dicek orang lapangan)

- Tukar manual (tahap 7): flask digambar melayang 2,4 m di atas line tanpa alat angkat; alat sebenarnya (hoist atau forklift) belum diketahui.

- Gerak (tahap 6): F/Closing dan pembalik cope bekerja di awal takt; gantry Barashi yang sama memisahkan cope di T11 dan mengangkat flask dari K05; pasir jatuh ke grating lalu hilang.

- Mesin (tahap 5): puller di Line A dan B serta pusher di Cooling memakai bentuk yang sama; popup Barashi memakai letak dan urutan yang sama (2027-01-01). Tidak digambar: selang V/Check.

- Urutan gerak dalam satu takt (siapa maju dulu), flask diangkat 0,25 m dari Barashi ke line atas, dan flask kembali dari Barashi ke T11 masih tertumpuk lalu terpisah di T10.
- Celah satu posisi di kolom Barashi antara K02 (84) dan K03 (39) di Excel: dipertahankan, isinya belum diketahui (mungkin tempat mesin Barashi). Barashi sementara diletakkan di posisi 43 (K05).
- Letak mesin di dalam stasiun line atas: di tengah pasangan cope/drag.

- Jarak antar baris (line atas, Line B, Cooling) dalam meter: dari denah Excel, belum diukur di lapangan. Line A → Line B **7,06 m**, bukan 5,06 m seperti di Excel: terlalu rapat menurut pengguna (2027-01-01), jadi Line A digeser 2 m ke arah operator (`LEBAR_AB` di `src/pabrik3d.mjs`; angkanya perkiraan). Line lain tetap. Rel kedua transfer car, rel silang ladle (`silang` di `pabrik-mesin.sculta`, ikut diubah bila angkanya berubah), dinding depan, dan atap menyesuaikan.
- Footprint tiap mesin di lantai: dari model Blender, yang sendiri sebagian diperkirakan.
- Tinggi line 0,7 m, kecuali pouring Line A dan B: dasar flask **0,2 m**, muka atas 0,8 m (terlalu tinggi menurut pengguna dan fotonya, 2027-01-01; `TURUN_AB` di `src/pabrik3d.mjs`, 0,5 m paling rendah dengan rel di atas lantai). Smoke collector, monorail, ladle, cage, dan puller ikut turun; kaki modulnya di sculta dipotong untuk angka itu. Karena line atas tetap 0,7 m, kereta tengah berjalan di kolong 0,5 m dan deck-nya naik-turun.
- Penutup samping flask pouring (modul `samping`, satu per flask): dari lantai sampai 4,5 cm di bawah muka atas flask, bercelah di depan nomor cope dan drag. Ada di foto, tetapi ukuran celah dan pintu kecilnya perkiraan.
- Jenis kereta tengah (lift di kolong dangkal) dan st70 (carriage di rel lantai) dan kolom Barashi (rantai melintang).
- Ladle: ukuran sabuk, rusuk, baut, tebal refraktori, serta jalur kabel dari foto, belum diukur. Pendant hoist duduk di dudukan di sebelah kanan setir, tidak menggantung (pengguna 2027-01-01); bentuk dudukannya perkiraan.
- Jalur ladle antar line di depan (ujung Cooling) dari pengguna; bentuk rel silang di atas transfer car kiri perkiraan. Monorail dan rel silang tidak bertiang (pengguna 2026-12-31); bracket gantungnya ke header smoke collector perkiraan. Ladle sampai di mould pertama sekitar 9 detik sesudah line berganti (takt 48 detik).
- Gedung: ukuran, jarak tiang, tinggi atap, jendela, serta letak pagar, railing, silo, panel listrik (sejak dibalik: di sisi Out line), dan gundukan pasir. Bentuk dan warnanya dari foto lapangan, letaknya tidak ada di denah.
- Smoke collector, cover cooling, dan cage (2026-12-31): bentuk, warna, nomor, dan isi papan suhu dari foto; semua ukuran dan letaknya belum diukur. Puncak header sengaja dibatasi 4,2 m dari lantai (di lapangan lebih tinggi) supaya tidak menutupi flask line di belakangnya. Cerobong ditaruh di ujung sisi F/Closing, satu per line; jumlah aslinya belum diketahui. Line B dianggap sama dengan Line A. Lebar panel cover = setengah jarak flask, jadi nomornya sampai 62.

## Pertanyaan terbuka

- Line mana yang dituang ladle: **terjawab (pengguna 2026-12-26)**, line yang flasknya diam. Arah, satu mould per takt dari ujung Cooling, tetap seperti koreksi 2026-12-14.

## Soft shadow (2026-12-28)

- **Peta bayangan tampak atas** (`teduhan` di `src/pabrik3d.mjs`): tiap titik digeser searah lampu `SUN` sampai ke lantai, kedalamannya = tinggi benda, jadi petanya (lebar 4096) pas selebar gedung. Digambar ulang hanya bila ada benda bergerak; memutar kamera tidak.
- **Tepi lembut** (`terang`): tinggi penghalang rata-rata dari mipmap menentukan lebar tepi (2,5–42 cm), lalu 16 sampel. Tajam di kaki benda, melebar makin jauh.
- **Arah lampu** dipindah ke samping agak belakang, (24, 30, 10). Dengan arah lama (dari sisi kamera) semua bayangan jatuh di belakang benda dan tidak terlihat.
- Bercak lantai lama tinggal pelengkap (0,4 → 0,14). **Tanpa GPU** peta bayangan tidak dipakai, bercak tetap 0,4.
- Beban, Intel UHD 1440 × 810 skala 1,5, tanpa batas layar: sudut Semua 137 → 76 fps, dekat 130 → 74. Di layar 60 Hz tetap 60 (disentuh) dan 30 (ditinggal).
- Bundel three.js dibuat ulang (0.187.0) dengan `WebGLRenderTarget` dan `DepthTexture`.

## Smoke collector, cover cooling, dan cage transfer car (2026-12-31)

Dari foto lapangan `cooling-area`, `coling-area-samping`, `pouring-line-a`, `pouring-line-a2`, `pouring-line-a belakang`, `atas-transfecar-a` (foto tidak ikut di repo karena memuat orang).

- **Smoke collector** (`pbay`, `ujung`, `cerobong`): skirt bernomor 01–10, screen miring dan sekat di belakang flask, neck berflens, header berusuk, kotak oranye, platform dengan railing, dinding belakang bergaris merah dengan vent box, dan cerobong menembus atap. Asap cerobong menebal saat line itu dituang.
- **Belakang operator Line A** (`vent`, `blower`): plenum udara segar berkisi, dua blower oranye, railing kuning.
- **Cover cooling** (`cover`, `tutup`): satu modul per flask, 62 panel bernomor kapur, hatch kuning di tiap panel kedua. Lid menampilkan nomor flask di bawahnya dan merah bila NG. Klik menembus cover ke flask. Lid dibuka dengan tombol di panel kiri bawah, dan terbuka sendiri di sudut Cooling serta saat flask cooling ditukar.
- **Mulut cooling** (`tunnel`) dan **cage di atas transfer car** (`cage`): lengan pengarah, duct, panel pusher; jaring kuning, tray thermocouple, pyrometer, papan suhu. Atap cage juga berjaring (2027-01-01), hanya di cage tempat thermo holder: permintaan pengguna, bukan sepanjang kolong transfer car. Di jalur ladle menyeberang, bagian cage paling tinggi = bingkai jaring atap, 16 mm di atas puncak flask.
- **Cover pusher** (`ram`, `kaki`; 2027-01-01): ketiga pusher transfer car (Line A, Line B, Cooling) tertutup plat kuning bersisi miring dengan jendela berjaring, mulai di belakang tiang kontrol. Bentuk dari foto `atas-transfecar-a`; panjang, ujung luar, dan cover Cooling diperkirakan karena tidak terlihat utuh di foto. Celah antara cage dan cover ditutup terowongan jaring berangka, muka cage di sekeliling pusher juga berjaring, dan di Cooling ada layar jaring di kiri kanan pusher di tepi kolong: permintaan pengguna untuk safety, tidak ada di foto.
- Kamera Semua 46° → 54° dan Pouring 34° → 52°, supaya flask di belakang header tetap terlihat.
- Beban: mesin 15,5 → 51,3 ribu segitiga (batas tes 60). Layar 60 Hz, Intel UHD skala 1,5: disentuh 58 fps (sebelumnya 60); tanpa GPU skala 1: 57 (60); ditinggal tetap 30.
