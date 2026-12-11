# Planning: Popup Animasi Proses per Line (mulai Mould M/C)

Dibuat 2026-12-09, diperbarui 2026-12-10 (model Blender, format poster, skema 2D, video). Melanjutkan [spec.md](spec.md).

## Tujuan

Nama stasiun/line di peta (contoh **Mould M/C**) bisa diklik dan membuka popup berisi animasi 3D yang memperlihatkan proses di stasiun itu. Satu line dikerjakan dulu, yaitu **Mould M/C**. Line lain mengikuti pola yang sama.

## Review aset (`asset/`)

| File | Isi | Dipakai untuk |
|---|---|---|
| `IMG_20261104_134839.jpg` | Setengah cetakan (cope/drag) di dalam flask, masih di area Mould M/C, sesudah pola dicabut. Rongga pasir berupa grid blok persegi dengan lubang baut (±4×4 blok + baris bawah), rongga persegi untuk pouring cup/runner di kiri bawah. Rangka flask baja dengan pinggiran dalam rounded, bushing pin pemandu di keempat sudut, rel di kedua sisi, dan guard berengsel di depan. | Model flask, rongga pola, dan warna pasir/baja **Mould M/C** |
| `IMG_20261201_075242.jpg` | Pouring line: flask tertutup berderet, beban (weight) di atas cope, logam cair menyala oranye di pouring cup, hood/exhaust di atas. | **Bukan Mould M/C.** Disimpan untuk animasi Pouring Line A/B nanti |

Ditambahkan 2026-12-10 (ada di folder `asset/` komputer lokal, tidak di-commit):

| File | Isi | Dipakai untuk |
|---|---|---|
| `VID_20261203_131020.mp4` | Mould M/C berjalan: hopper di atas flask, kereta bergeser, kepala berisi banyak kaki masuk, flask dan frame naik dari bawah | Urutan gerak |
| `moulding mc.jpg`, `flask isi.jpg` | Mesin dari depan; pasir dengan petak-petak bekas kaki dan empat lubang baut | Bentuk mesin dan bekas kaki squeeze |
| `IMG_20261203_131515.jpg` | Rongga produk berbentuk blok mesin | Bentuk pola |
| `referensi-blend.mp4` | Poster teknik bergerak: 3D per bagian, angka hidup, diagram, penampang 2D | Format popup dan video |

**Belum ada:** ukuran flask dan mesin, waktu tiap langkah, merek/tipe mesin. Semua ukuran di model adalah perkiraan dari foto.

## Proses Mould M/C (yang dianimasikan)

Konteks dari spec: flask kosong kembali dari Barashi ke Mould M/C (T11). Cope dan drag dicetak terpisah, lalu bergerak ke kiri lewat Pouring cup → Drill → S/Cutter → V/Check → C/S Jig → F/Closing.

**Dikonfirmasi lapangan (2026-12-09):** flask berjalan di atas roda dan rel; bushing di tengah kedalaman flask; "pola ada di atas".

**Perlu dikonfirmasi ulang: letak pola.** Di video, yang turun dari atas adalah 24 kaki squeeze, dan petak-petak di `flask isi.jpg` cocok dengan bekas kaki itu. Model sekarang membaca "pola di atas" sebagai petak kaki tersebut, sedangkan pola produk (blok mesin) ditaruh **di meja bawah**. Pola di bawah ini disimpulkan dari foto dan video, belum pernah terlihat langsung.

Urutan satu siklus (16 s per setengah flask, takt nyata 48 s):

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Flask beroda | 0–2 | Barisan flask maju satu jarak (1,75 m): kosong masuk dari kanan, tercetak keluar ke kiri |
| 2 | Meja tekan | 2,1–3,5 | Meja naik −260 → +60 mm; pola masuk dari bawah, flask terjepit ke filling frame |
| 3 | Hopper louvre | 3,7–6,6 | 8 bilah terbuka, pasir mengisi sampai bibir frame (500 mm) |
| 4 | Kereta geser | 6,8–8,2 | Hopper ke bawah bunker, squeeze head ke atas flask |
| 5 | Kaki squeeze | 8,4–10,9 | Meja naik ke +300 mm, pasir dipadatkan 500 → 300 mm |
| 6 | Filling frame | 10,9–12,1 | Meja turun, frame tertahan, roda flask kembali ke rel |
| 7 | Pola blok mesin | 12,1–14 | Pola dicabut pelan ke bawah; kereta kembali |
| 8 | Cetakan jadi | 14–16 | Setengah cetakan siap ke Pouring cup |

Loop 38 s, susunannya mengikuti `referensi-blend.mp4`:

- **0–3,4 s:** kanvas kosong, lantai muncul, lalu bagian mesin datang satu per satu. Semuanya masih putih. Urutan dan arah datangnya ada di panggilan `part(urutan, dari)` di `src/anim3d.mjs`.
- **3,6–4,7 s:** warna menyapu mesin dari kanan ke kiri.
- **4,8–36,8 s:** dua siklus kerja (lihat di bawah).
- **36,8–38 s:** bagian terangkat dan lenyap, kembali kosong. Bila kamera sedang diputar dengan tangan, pembuka dan penutup dilewati.

Siklus pertama (DRAG) kamera berkeliling per bagian dan memotong mesin di adegan 3, 5, 7; siklus kedua (COPE) memperlihatkan mesin utuh.

## Model Blender

Sumber: [asset/3d/mould_mc.py](../asset/3d/mould_mc.py), Blender 5.2 LTS tanpa antarmuka. Menggantikan model Sculta (masih ada di riwayat git).

```
blender --background --factory-startup --python-exit-code 1 --python asset/3d/mould_mc.py -- --out asset/3d
```

- Semua ukuran adalah konstanta bernama dalam mm di bagian atas skrip. Koreksi ukuran = ubah konstanta lalu jalankan ulang; `test/anim3d.test.mjs` gagal bila `DIM` di `src/anim3d.mjs` belum ikut diubah.
- Skrip berhenti dengan error bila ada solid yang tidak tertutup, terbalik, punya sisa titik atau muka nol, atau bila bagian bergerak bertabrakan di sepanjang lintasannya.
- Rongga pasir dibuat dengan memotong pasir memakai pola dan kaki yang sama, jadi bentuknya pasti cocok. Profil pola untuk skema 2D juga diambil dari model (`extras` node `pattern`).
- Bagian diam dipecah jadi kelompok `s_*` supaya bisa dirakit satu per satu di pembuka.
- `--sheet` membuat enam tampak untuk menilai proporsi ([preview-mesin.png](../asset/3d/preview-mesin.png)).
- Sumbu: Blender (x, y, z) → Three.js (x, z, −y).

## Video

```
node build.mjs
node tools/rekam-anim.mjs bisu.mp4
node tools/timeline-anim.mjs
python ~/.claude/skills/teardown/run_sfx.py tools/suara-anim.py --out suara.wav
ffmpeg -i bisu.mp4 -i suara.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart asset/3d/mould-mc.mp4
```

Perekam membuka popup di Chrome tanpa jendela dan mengambil gambar satu per satu, jadi video selalu sama dengan popup. Hasilnya 1080×1530, 60 fps.

Suara mengikuti gaya `referensi-blend.mp4`: musik lo-fi pelan (A minor, 96 bpm) dengan aksen kecil pada tiap gerak mesin, sekitar 10 dB di bawah musik. `timeline-anim.mjs` mengambil detik kejadian dari `mouldPose`/`shotAt`, jadi suara tidak bisa meleset dari gambar. Kenop keseimbangannya `FX` di `suara-anim.py`. Popup di dashboard tetap tanpa suara.

## Integrasi di aplikasi

1. **Pemicu:** label stasiun `<text class="station">` di `build.mjs` mendapat `data-anim="mould"` (sementara hanya Mould M/C), `role="button"`, `tabindex="0"`, dan kursor pointer. Klik atau Enter membuka popup.
2. **Popup:** `<dialog id="dlg-anim">` berformat poster: 3D dengan pin bernomor, enam angka hidup, diagram waktu, skema penampang 2D, dan daftar 8 bagian (klik = lompat). Tombol Tur kamera, Penampang 3D, kecepatan, dan Jeda. Begitu 3D diputar dengan tangan, tur berhenti. 3D, angka, diagram, dan skema memakai satu fungsi pose (`mouldPose`).
3. **Lazy load:** Three.js dan model **tidak dimuat saat halaman dibuka**, hanya saat popup pertama kali dibuka. Dashboard utama tetap ringan.
4. **Offline (spec: satu `index.html` tanpa server):**
   - `vendor/three/three-anim.min.js`: bundel esbuild three 0.187 (hanya class yang dipakai + `GLTFLoader` + `OrbitControls`), sumbernya `vendor/three/entry.mjs`. Di-inline oleh `build.mjs` sebagai `<script type="text/plain" id="src-three">`. Script ini baru dijalankan lewat `import()` dari Blob URL saat popup dibuka.
   - Three.js dan `asset/3d/mould-mc.glb` di-inline sebagai gzip + base64 dan dibuka dengan `DecompressionStream`. `index.html` 1,44 MB (sebelumnya 1,62 MB) walau modelnya jauh lebih rinci.
5. **Hemat sumber daya:** render loop berhenti saat dialog ditutup (dan otomatis saat tab tersembunyi, sifat `requestAnimationFrame`), `pixelRatio` maksimal 2. Bagian buram satu node digabung jadi satu draw call (warna dan bahan per vertex), peta bayangan dihitung ulang hanya bila ada yang bergerak, dan animasi kedip di peta dijeda lewat kelas `anim-open`. Jangan ganti kelas itu dengan `body:has(...)` atau membaca `clientWidth` di render loop: keduanya memaksa gaya dan tata letak seluruh dashboard dihitung ulang tiap frame (±27 ms). Scene disimpan setelah dimuat pertama kali supaya popup berikutnya langsung tampil.
6. **Aksesibilitas:** label bisa difokus dan dibuka dengan Enter/Spasi, `prefers-reduced-motion` membuat popup mulai dalam keadaan jeda, dialog punya `aria-labelledby`, canvas punya `role="img"` + label, dan semua langkah tertulis sebagai teks.

## Langkah berikutnya

Review dengan orang lapangan: letak pola, ukuran, dan durasi tiap langkah.

Sesudah Mould M/C disetujui, `anim3d.mjs` dipakai ulang untuk line lain. Tiap line cukup punya satu `.glb` dan satu tabel keyframe. Urutan usulan berikutnya: Pouring Line (foto 2 sudah ada) → F/Closing → Barashi → Transfer car.

## Aset yang diminta dari lapangan (agar lebih akurat)

- Foto pelat pola dan meja di bawah flask (memastikan letak pola).
- Ukuran flask (panjang × lebar × tinggi cope dan drag).
- Merek/tipe mesin dan waktu tiap langkah (bila ada di panel HMI).
- Untuk line berikutnya: video/foto tiap stasiun line atas, Barashi, dan transfer car.
