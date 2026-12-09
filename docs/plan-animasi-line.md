# Planning: Popup Animasi Proses per Line (mulai Mould M/C)

Dibuat 2026-12-09. Melanjutkan [spec.md](spec.md).

## Tujuan

Nama stasiun/line di peta (contoh **Mould M/C**) bisa diklik dan membuka popup berisi animasi 3D yang memperlihatkan proses di stasiun itu. Satu line dikerjakan dulu, yaitu **Mould M/C**. Line lain mengikuti pola yang sama.

## Review aset (`asset/`)

| File | Isi | Dipakai untuk |
|---|---|---|
| `IMG_20261104_134839.jpg` | Setengah cetakan (cope/drag) di dalam flask, masih di area Mould M/C, sesudah pola dicabut. Rongga pasir berupa grid blok persegi dengan lubang baut (±4×4 blok + baris bawah), rongga persegi untuk pouring cup/runner di kiri bawah. Rangka flask baja dengan pinggiran dalam rounded, bushing pin pemandu di keempat sudut, rel di kedua sisi, dan guard berengsel di depan. | Model flask, rongga pola, dan warna pasir/baja **Mould M/C** |
| `IMG_20261201_075242.jpg` | Pouring line: flask tertutup berderet, beban (weight) di atas cope, logam cair menyala oranye di pouring cup, hood/exhaust di atas. | **Bukan Mould M/C.** Disimpan untuk animasi Pouring Line A/B nanti |

**Belum ada di aset:** video sama sekali, foto utuh mesin Mould M/C (squeeze head, hopper pasir, pattern plate, meja pengangkat), ukuran flask, urutan dan waktu tiap langkah, serta merek/tipe mesin. Bagian yang belum ada itu diisi dari pengetahuan umum mesin cetak pasir basah (green sand) jenis flask, dan **ditandai sebagai asumsi** di bawah supaya bisa dikoreksi.

## Proses Mould M/C (yang dianimasikan)

Konteks dari spec: flask kosong kembali dari Barashi ke Mould M/C (T11). Cope dan drag dicetak terpisah, lalu bergerak ke kiri lewat Pouring cup → Drill → S/Cutter → V/Check → C/S Jig → F/Closing.

**Dikonfirmasi lapangan (2026-12-09):** flask berjalan di atas roda dan rel, dan **pola ada di atas**. Pola menghadap ke bawah dan terpasang di squeeze head, jadi pola sekaligus menjadi pelat squeeze. Rongga terbentuk di sisi atas pasir dan menghadap ke atas seperti foto 1, tanpa flask perlu dibalik.

Urutan satu siklus (posisi rumah tiap part dan rentang geraknya ada di kepala [mould-mc.sculta](../asset/3d/mould-mc.sculta)):

| # | Langkah | Gerakan di animasi | Durasi animasi |
|---|---|---|---|
| 1 | Flask kosong masuk | Flask (setengah) berjalan di atas roda sepanjang rel dari kanan ke tengah mesin, berhenti di stopper. Squeeze head + pola di atas, filling frame naik | 2 s |
| 2 | Filling frame turun | Rangka pengisi turun dan menempel di atas flask | 1 s |
| 3 | Semprot parting agent | Partikel tipis menyembur ke muka pola yang masih di atas (opsional, bisa dilewati) | 1 s |
| 4 | Isi pasir | Hopper meluncur dari bunker di belakang ke atas flask, shutter terbuka, pasir (partikel abu tua) turun mengisi flask + frame sampai munjung, isi hopper berkurang, lalu hopper kembali ke bunker | 3 s |
| 5 | Squeeze dengan pola | Squeeze head + pola turun; 2 pin pemandu masuk bushing kiri-kanan flask, pola masuk frame dan menekan pasir dari 0.50 m menjadi 0.30 m | 2 s |
| 6 | Strip (angkat pola) | Pola naik pelan; rongga blok + lubang baut + runner terlihat menghadap ke atas seperti di foto 1 | 2.5 s |
| 7 | Frame naik | Filling frame kembali ke atas | 1 s |
| 8 | Keluar | Flask yang sudah tercetak berjalan ke kiri menuju Pouring cup | 2 s |
| 9 | Ulang untuk pasangan | Siklus kedua: tulisan **COPE** lalu **DRAG** (1 nomor = 2 kotak) | — |

Total ±15 s per setengah flask, diulang otomatis (loop). Takt nyata 48 s. Animasi ini dipercepat, dan popup mencantumkan "animasi dipercepat; takt aktual 48 s".

**Asumsi yang masih perlu dicek operator:** jenis pengisian (gravitasi dari hopper/aerasi/blow), ada-tidaknya semprot parting agent, apakah flask ditopang meja saat squeeze (di model hanya menumpu di rel), dan posisi pouring cup (di pola atau dibuat di stasiun Pouring cup). Karena di line atas ada stasiun "Pouring cup" sendiri, di animasi pola hanya membuat rongga runner. Cup dibuat di stasiun berikutnya.

## Pembagian kerja Sculta dan Three.js

- **Sculta** membuat model statis (CAD, Z-up, meter) lalu export **satu file `.glb`** dengan bagian bernama:
  `machine_frame`, `rail_track`, `flask`, `pattern_plate`, `filling_frame`, `squeeze_head`, `hopper`, `hopper_sand`, `hopper_shutter`, `sand_fill` (blok pasir penuh), `sand_mould` (pasir dengan rongga = `sand_fill` − pola, hasil `cut`).
  Sumber model: [asset/3d/mould-mc.sculta](../asset/3d/mould-mc.sculta). Kepalanya berisi tabel gerak tiap part (sumbu + rentang), dan di bagian akhir ada cek jarak bebas di posisi ekstrem.
- **Tata letak mesin:**
  - **Flask (dikonfirmasi, foto flask kosong 2026-12-09):** pelat dasar dengan rusuk sejajar, 4 roda bergelang langsung di bawah dasar flask, berjalan di dua rel. Pelat atas 1.56 × 1.00 m: bibir di sekeliling lubang, lalu strip samping kiri-kanan yang 15 mm lebih rendah. Bushing cincin dan lubang ada di tengah kedalaman flask (diukur dari foto): kiri bushing di bibir + lubang di strip, kanan lubang di bibir + bushing di strip.
  - **Squeeze head (pola di atas dikonfirmasi):** carrier, blok spacer yang memegang pola, dan 2 lengan dengan pin pemandu ke bushing flask. Filling frame (1.05 × 0.96) duduk di bibir flask di dalam bushing kiri; batang pengangkatnya di y = −0.30 supaya tidak segaris bushing. Seluruhnya digerakkan satu silinder di crown dengan langkah 1.15 m.
  - **Hopper (asumsi):** menumpu di rel dan bolak-balik dari bunker pasir di belakang mesin ke atas flask.
  Rongga pasir dibuat dengan `cut` geometri pola, jadi bentuk rongga sama persis dengan pola dan tidak digambar dua kali.
- **Three.js** memuat `.glb`, mengambil tiap bagian dengan `getObjectByName`, dan menggerakkan posisinya dengan timeline sederhana (tabel keyframe di atas → interpolasi linear/ease di loop `requestAnimationFrame`). Tidak memakai animasi bawaan glTF, supaya durasi bisa disetel tanpa membuat model ulang.
- Partikel pasir dan semprot memakai `THREE.Points` (±300 titik) dan tidak dimodelkan di Sculta.
- Pergantian pasir: `sand_fill` tampil sampai langkah 5, lalu diganti `sand_mould` saat pola mulai naik di langkah 6.

Ukuran model (asumsi, skala dari peta flask 50×42 dan foto): flask dalam ±1.0 × 0.8 m, tinggi setengah flask 0.30 m, 16 blok rongga 0.20 × 0.16 m dengan 4 lubang Ø30 mm.

Warna disamakan dengan foto: rangka flask baja abu-abu kusam (metallic 0.6, roughness 0.7), pasir abu-biru gelap (#4a525a, roughness 1), mesin hijau tua/abu (cat industri). Kamera isometrik miring 35°, sama dengan mode 3D isometrik yang sudah ada, dan bisa diputar dengan OrbitControls (dibatasi).

### Hasil export `mould-mc.glb` (diuji dengan Three.js 0.187 `GLTFLoader.parseAsync`)

- 478 KB (±640 KB setelah base64), 11 node, satu mesh dan satu `MeshStandardMaterial` per node. Nama node dan material sama dengan nama part di Sculta.
- Exporter mengubah sumbu ke Y-up glTF: Sculta (x, y, z) → Three.js (x, z, −y). Origin semua node di (0,0,0), jadi posisi rumah = `position` nol.
- Tabel gerak untuk `anim3d.mjs`, dalam sumbu Three.js:

| Gerak | Node | Properti | Rentang |
|---|---|---|---|
| Flask masuk / keluar | `flask`, `sand_fill`, `sand_mould` | `position.x` | +2.0 → 0 → −2.0 |
| Pola + head naik | `squeeze_head`, `pattern_plate` | `position.y` | 0 → +1.15 |
| Filling frame naik | `filling_frame` | `position.y` | 0 → +0.10 |
| Hopper maju | `hopper`, `hopper_sand`, `hopper_shutter` | `position.z` | 0 → +1.54 |
| Shutter buka | `hopper_shutter` | `position.z` | (relatif hopper) 0 → −0.85 |
| Pasir munjung → padat | `sand_fill` | `scale.y` (dasar di y=0) | 1.667 → 1.0 |
| Isi hopper berkurang | `hopper_sand` | `scale.y` | 1.0 → 0.4; dasarnya di y=0.66, jadi geser geometri `translate(0,−0.66,0)` lalu `position.y = 0.66` sebelum diskalakan |

## Integrasi di aplikasi

1. **Pemicu:** label stasiun `<text class="station">` di `build.mjs` mendapat `data-anim="mould"` (sementara hanya Mould M/C), `role="button"`, `tabindex="0"`, dan kursor pointer. Klik atau Enter membuka popup.
2. **Popup:** `<dialog id="dlg-anim">` mengikuti pola dialog yang sudah ada (`dlg-flask`), berisi header, canvas (OrbitControls: drag putar, scroll zoom), badge DRAG/COPE yang bergantian tiap siklus, daftar 8 langkah di samping (klik = lompat ke langkah itu; langkah 1 = ulang), caption langkah (`aria-live`), tombol Jeda/Jalan, dan pilihan kecepatan 0,5× / 1× / 2×.
3. **Lazy load:** Three.js dan model **tidak dimuat saat halaman dibuka**, hanya saat popup pertama kali dibuka. Dashboard utama tetap ringan.
4. **Offline (spec: satu `index.html` tanpa server):**
   - `vendor/three/three-anim.min.js`: bundel esbuild three 0.187 (hanya class yang dipakai + `GLTFLoader` + `OrbitControls`), sumbernya `vendor/three/entry.mjs`. Di-inline oleh `build.mjs` sebagai `<script type="text/plain" id="src-three">`. Script ini baru dijalankan lewat `import()` dari Blob URL saat popup dibuka.
   - `asset/3d/mould-mc.glb` di-inline sebagai base64. Di browser: base64 → `ArrayBuffer` → `GLTFLoader.parse(buffer, "", onLoad)`.
   - Ukuran nyata: three 628 KB + model 478 KB (±640 KB base64). `index.html` naik dari 335 KB menjadi 1,59 MB. Bila perlu lebih kecil: kuantisasi glb (meshopt/draco) atau kurangi segmen pin pola.
5. **Hemat sumber daya:** render loop berhenti saat dialog ditutup (dan otomatis saat tab tersembunyi, sifat `requestAnimationFrame`), `pixelRatio` maksimal 2. Scene disimpan setelah dimuat pertama kali supaya popup berikutnya langsung tampil.
6. **Aksesibilitas:** label bisa difokus dan dibuka dengan Enter/Spasi, `prefers-reduced-motion` membuat popup mulai dalam keadaan jeda, dialog punya `aria-labelledby`, canvas punya `role="img"` + label, dan semua langkah tertulis sebagai teks.

File yang berubah: `build.mjs` (label klik, dialog, inline three + glb), `src/app.js` (handler klik dan Enter), file baru `src/anim3d.mjs` (timeline murni `mouldPose` + scene/kontrol) dan `test/anim3d.test.mjs` (timeline tidak membuat part bertabrakan), `src/style.css` (dialog + label klik), `vendor/three/*`, `asset/3d/mould-mc.glb`, serta sumber model Sculta `asset/3d/mould-mc.sculta` supaya bisa dibuat ulang.

## Langkah kerja

1. **Model di Sculta:** flask + pola + pasir (rongga lewat `cut`), cek render iso dan bandingkan dengan foto 1.
2. **Model mesin:** rangka, rel flask, filling frame, squeeze head, hopper + shutter (cukup low-poly, fokus pada bagian yang bergerak).
3. **Export `mould-mc.glb`:** cek nama bagian dan ukurannya. ✅ (lihat "Hasil export")
4. **`src/anim3d.mjs`:** muat glb, susun timeline 8 langkah, partikel pasir dan semprot, caption langkah, kontrol jeda/lompat/kecepatan. ✅
5. **Integrasi:** label Mould M/C bisa diklik, dialog, lazy load, inline di `build.mjs`. ✅
6. **Verifikasi:** buka `index.html` di preview, klik Mould M/C, animasi jalan di top view dan mode 3D, cek console bersih, cek ukuran file, lalu screenshot. ✅ (2026-12-09: klik dan Enter membuka popup di kedua mode; console hanya 404 `/api/state` dari server statis lokal)
7. **Review dengan orang lapangan:** koreksi asumsi di tabel proses, lalu setel durasi.

Sesudah Mould M/C disetujui, `anim3d.mjs` dipakai ulang untuk line lain. Tiap line cukup punya satu `.glb` dan satu tabel keyframe. Urutan usulan berikutnya: Pouring Line (foto 2 sudah ada) → F/Closing → Barashi → Transfer car.

## Aset yang diminta dari lapangan (agar lebih akurat)

- Video 1 siklus penuh Mould M/C, dari samping, ±1 menit.
- Foto utuh mesin dari depan dan samping: squeeze head, hopper, pattern plate.
- Ukuran flask (panjang × lebar × tinggi cope dan drag).
- Merek/tipe mesin dan waktu tiap langkah (bila ada di panel HMI).
- Untuk line berikutnya: video/foto tiap stasiun line atas, Barashi, dan transfer car.
