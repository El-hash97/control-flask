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

**Jawaban pengguna (2026-12-12):** cope = flask atas, drag = flask bawah. Untuk drag, pola ada di squeeze head dan rongga terbentuk di muka atas. Untuk cope, pola tetap di meja bawah dan rongga ada di muka bawah.
Di model, siklus drag memakai pelat pola drag (perkiraan: tebal 20 mm, naik 150 mm saat diam) yang digantung di bawah kaki squeeze. Pelat itu turun bersama naiknya meja, sementara meja tidak berpola.
**Roda (jawaban pengguna 2026-12-12, revisi kedua):** hanya drag yang beroda, dan ini berlaku di semua stasiun. Roda drag berjalan di rel (|y| = 465 mm, kepala rel 120 mm di bawah dasar flask).
Cope tanpa roda. Ia berjalan di rol pendek di antara rel (|y| 306–412 mm, perkiraan). Di Mould M/C rol cope terputus di meja tekan: rol terdalam di x = ±605 mm menyangga flens dasar flask, 5 mm dari tepi meja.
Di F/Closing, transfer car juga punya rel dan rol pendek, sehingga flask tertutup duduk di atas roda drag.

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

Pada siklus pertama (COPE), kamera berkeliling per bagian dan memotong mesin di adegan 3, 5, dan 7. Siklus kedua (DRAG) memperlihatkan mesin utuh dengan pola di squeeze head; teks kejadian adegan 2, 5, 7, dan 8 menyesuaikan.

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

Suara hanya efek tiap gerak mesin, tanpa musik latar (permintaan user 2026-12-11), pada −18 LUFS. `timeline-anim.mjs` mengambil detik kejadian dari `mouldPose`/`shotAt`, jadi suara tidak bisa meleset dari gambar. Popup di dashboard tetap tanpa suara.

## Integrasi di aplikasi

1. **Pemicu:** label stasiun `<text class="station">` di `build.mjs` mendapat `data-anim="mould"` (sementara hanya Mould M/C), `role="button"`, `tabindex="0"`, dan kursor pointer. Klik atau Enter membuka popup.
2. **Popup:** `<dialog id="dlg-anim">` berformat poster: 3D dengan pin bernomor, enam angka hidup, diagram waktu, skema penampang 2D, dan daftar 8 bagian (klik = lompat). Tombol Tur kamera, Penampang 3D, kecepatan, dan Jeda. Begitu 3D diputar dengan tangan, tur berhenti. 3D, angka, diagram, dan skema memakai satu fungsi pose (`mouldPose`).
3. **Lazy load:** Three.js dan model **tidak dimuat saat halaman dibuka**, hanya saat popup pertama kali dibuka. Dashboard utama tetap ringan.
4. **Offline (spec: satu `index.html` tanpa server):**
   - `vendor/three/three-anim.min.js`: bundel esbuild three 0.187 (hanya class yang dipakai + `GLTFLoader` + `OrbitControls`), sumbernya `vendor/three/entry.mjs`. Di-inline oleh `build.mjs` sebagai `<script type="text/plain" id="src-three">`. Script ini baru dijalankan lewat `import()` dari Blob URL saat popup dibuka.
   - Three.js dan `asset/3d/mould-mc.glb` di-inline sebagai gzip + base64 dan dibuka dengan `DecompressionStream`. `index.html` 1,44 MB (sebelumnya 1,62 MB) walau modelnya jauh lebih rinci.
5. **Hemat sumber daya:** render loop berhenti saat dialog ditutup (dan otomatis saat tab tersembunyi, sifat `requestAnimationFrame`), `pixelRatio` maksimal 2. Bagian buram satu node digabung jadi satu draw call (warna dan bahan per vertex), peta bayangan dihitung ulang hanya bila ada yang bergerak, dan animasi kedip di peta dijeda lewat kelas `anim-open`. Jangan ganti kelas itu dengan `body:has(...)` atau membaca `clientWidth` di render loop: keduanya memaksa gaya dan tata letak seluruh dashboard dihitung ulang tiap frame (±27 ms). Scene disimpan setelah dimuat pertama kali supaya popup berikutnya langsung tampil.
6. **Aksesibilitas:** label bisa difokus dan dibuka dengan Enter/Spasi, `prefers-reduced-motion` membuat popup mulai dalam keadaan jeda, dialog punya `aria-labelledby`, canvas punya `role="img"` + label, dan semua langkah tertulis sebagai teks.

## F/Closing (ditambahkan 2026-12-11)

Bukti: `f closing.mp4` (14 s, di folder `asset/` lokal), ditambah foto `cs jig.jpg` (inti coklat di drag) dan `vc input.jpg` (rongga menghadap ke atas di line). Model: `asset/3d/f_closing.py` → `f-closing.glb`; gerak: `src/anim-fclosing.mjs`.

**Terlihat di video:**
- Flask tertutup terdiri atas dua setengah flask yang bentuknya sama.
- Di tengah dinding panjang tiap setengah flask ada bush bulat (bos berlubang dua).
- Muka atas flask tertutup berpetak bekas kaki squeeze.
- Flask tertutup bergerak keluar dari stasiun di atas rol.
- Stasiun berangka, dengan balok atas berwarna krem dan pagar pipa kuning di sisi operator.

**Dijawab pengguna (2026-12-11):**
- ~~Cope dijepit lewat bush, diangkat, lalu dibalik 180° pada sumbu bush.~~ Dikoreksi 2026-12-12, lihat di bawah.
- Cope datang lebih dulu, lalu drag masuk di bawahnya.

**Koreksi pengguna (2026-12-12):** cope dibalik di Drill dan di C/S Jig, sehingga sampai di F/Closing sudah dengan rongga di bawah. F/Closing hanya menutup: cope dijepit lewat bush, diangkat 450 mm (perkiraan), drag lewat di bawahnya, lalu cope diturunkan ke pin. Tabel di bawah ini masih urutan lama; langkah 4 kini "Lengan angkat", tanpa putaran.

**Disimpulkan:**
- Rongga di line menghadap ke atas (foto V/Check). Setelah dibalik, rongga cope menghadap ke bawah dan bekas kaki squeeze ada di atas.
- Drag sudah berisi inti dari C/S Jig.
- Empat pin pemandu dari drag masuk ke bush ujung cope. Di model hanya dua pin, di flens ujung.
- Flask tertutup dibawa transfer car ke pouring line.

**Diperkirakan:**
- Semua ukuran dan waktu.
- Arah transfer car: ke belakang mesin.
- Flask berjalan di atas rol line, tanpa roda sendiri. Di video tidak terlihat roda di atas cope yang sudah dibalik. Ini berbeda dengan model Mould M/C dan **perlu dicek**.

Urutan satu siklus (16 s per flask tertutup, dua kali maju line):

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Rol line | 0–2 | Line maju 1,75 m: flask tertutup naik ke transfer car, cope masuk ke stasiun |
| 2 | Transfer car | 2,1–4,3 | Kereta lintang membawa flask tertutup ke belakang (kembali kosong 12,8–15,2) |
| 3 | Penjepit bush | 3,9–5,8 | Pin penjepit masuk ke bush cope (80 mm), lalu lengan naik 700 mm |
| 4 | Lengan balik | 6,0–7,4 | Cope diputar 180° pada sumbu bush; rongga kini di bawah |
| 5 | Drag masuk | 7,6–9,6 | Line maju lagi: drag berinti berhenti di bawah cope |
| 6 | Pin pemandu | 9,8–11,2 | Cope turun 400 mm ke drag; pin masuk, dua rongga bertemu |
| 7 | Lepas | 11,7–13,8 | Penjepit mundur, lengan turun dan berputar kembali |
| 8 | Flask tertutup | 13,9–16 | Cetakan lengkap menunggu transfer car |

Hasil (2026-12-11):
- Model: `asset/3d/f_closing.py` menghasilkan `f-closing.glb`. Alat bentuk bersama ada di `asset/3d/bentuk.py`.
- Gerak dan popup: `src/anim-fclosing.mjs`, memakai kerangka di `src/anim3d.mjs`. Popup dibuka dengan klik label "F/Closing" di peta.
- Video: `MESIN=fclosing node tools/rekam-anim.mjs …`, dengan suara dari `asset/3d/f-closing-timeline.json`.

## Pouring cup (ditambahkan 2026-12-11)

Stasiun line atas sesudah Mould M/C, sebelum Drill. Belum ada foto atau video: seluruh bentuk, ukuran, dan waktu adalah perkiraan.
Jawaban pengguna: stasiun Pouring cup, pisau putar dari atas (revisi dari usulan awal "dari bawah"). Drag diasumsikan hanya lewat.

Flask datang langsung dari Mould M/C, jadi pasir masih seperti di sana. Cope: rongga produk di muka bawah, bekas kaki squeeze di muka atas. Drag (koreksi 2026-12-12): rongga sudah di muka atas.
Cawan tuang dikeruk di muka atas cope (muka belakangnya). Cope dibalik di Drill sesudah dibor. Flask berjalan di atas rol tanpa roda (2026-12-12), dan tabel memakai nama langkah lama "Flask beroda".

Koreksi pengguna 2026-12-12 (foto cope di Mould M/C): pouring cup berbentuk kotak, di pojok sisi operator, ujung depan (x = −430, y = −300 di cope sebelum dibalik). Pengguna memilih box cutter: pisau kotak berdinding tipis yang ditekan turun tanpa berputar, lalu naik membawa blok pasirnya; blok dihisap suction hood ke bin. Tabel di bawah masih urutan lama; urutan baru: ram turun 2,9–4,6; box cutter ditekan 4,6–7,2 (penampang lewat cup); cutter naik membawa blok 7,8–9,4; blok dihisap 9,4–11,1.
Perkiraan: cup 80 × 130 mm di mulut, 54 × 96 mm di dasar, dalam 60 mm; runner L di bidang pisah dari bawah sprue ke y = −150, lalu searah line masuk cavity. Penampang 3D stasiun ini dan Drill lewat sumbu cup (y = −300); skema 2D menggabungkan bidang cup dan bidang runner (y = −150).

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Flask beroda | 0–2 | Line maju 1,75 m, cope masuk |
| 2 | Sensor cope | 2,1 | Sensor membaca cope/drag |
| 3 | Spindel turun | 2,9–4,6 | Pisau mulai berputar (1400 rpm, perkiraan), turun cepat 185 mm sampai 15 mm di atas pasir |
| 4 | Pisau kerucut | 4,6–7,2 | Makan pelan 60 mm; cawan Ø100 → Ø48 mm, dalam 60 mm, di x = −430 mm |
| 5 | Hisap serpihan | 4,8–8,4 | Selubung di sekeliling pisau, pipa tegak di samping, jatuh ke bak di depan mesin |
| 6 | Cawan tuang | 7,8–9,4 | Spindel naik kembali |
| 7 | Spindel naik | 9,4–10 | Putaran berhenti |
| 8 | Drag dilewati | 11,6–13,6 | Line maju: cope ke Drill, drag lewat tanpa dikeruk |

Hasil (2026-12-11):
- Model: `asset/3d/pouring_cup.py` menghasilkan `pouring-cup.glb`.
- Gerak dan popup: `src/anim-pouringcup.mjs`. Popup dibuka dengan klik label "Pouring cup" di peta.
- Video: `MESIN=pouringcup node tools/rekam-anim.mjs …`, dengan suara dari `asset/3d/pouring-cup-timeline.json`.
- fps popup: cpu ≤ 0,6 ms, total ≤ 4 ms, ≤ 107 draw call.

## Drill (ditambahkan 2026-12-11)

Stasiun line atas sesudah Pouring cup, sebelum S/Cutter. Belum ada foto: bentuk, ukuran, dan waktu perkiraan.
Jawaban pengguna: bor membuat lubang sprue di cope; drag hanya lewat. Rangka, spindel, selubung hisap, dan bak memakai susunan Pouring cup.

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Flask beroda | 0–2 | Line maju 1,75 m, cope masuk |
| 2 | Sensor cope | 2,0 | Sensor membaca cope/drag |
| 3 | Spindel turun | 2,9–4,2 | Bor mulai berputar (900 rpm, perkiraan), turun cepat 265 mm sampai 15 mm di atas dasar cawan |
| 4 | Mata bor | 4,2–7,6 | Makan pelan 225 mm: sprue Ø48 mm dari dasar cawan (z 240) tembus ke saluran di muka bawah (z 40), x = −430 mm |
| 5 | Hisap serpihan | 4,4–8,6 | Selubung di atas mata bor, pipa tegak, bak di depan mesin |
| 6 | Lubang sprue | 7,9–9,6 | Bor naik kembali |
| 7 | Spindel naik | 9,6–10 | Putaran berhenti |
| 8 | Drag dilewati | 11,6–13,6 | Line maju: cope ke S/Cutter, drag lewat tanpa dibor |

Koreksi 2026-12-12 (jawaban pengguna "sesudah dibor"): cope dibalik 180° di stasiun Drill pada sumbu bush. Pembalik berada satu jarak di hilir bor (x = −1,75 m).
Urutannya: penjepit masuk ke bush (80 mm, 11,4–11,8 s), cope naik 700 mm, diputar 180° (12,6–13,7 s), turun ke rol dengan rongga di atas, lalu penjepit lepas (14,5–14,9 s).
Semua ukuran pembalik diperkirakan. Drag lewat tanpa dibalik dan tanpa roda, rongganya di atas.

Hasil (2026-12-11):
- Model: `asset/3d/drill.py` menghasilkan `drill.glb`. Tes memastikan sprue sejajar cawan Pouring cup; `f_closing.py` memastikan cawan dan sprue cope yang tertutup kembali di x = −430.
- Gerak dan popup: `src/anim-drill.mjs`. Popup dibuka dengan klik label "Drill" di peta.
- Video: `asset/3d/drill.mp4` (`MESIN=drill`), suara dari `asset/3d/drill-timeline.json`.
- fps popup: cpu ≤ 0,9 ms, total ≤ 4,1 ms, ≤ 107 draw call.

## S/Cutter (ditambahkan 2026-12-11)

Stasiun line atas sesudah Drill, sebelum V/Check. Belum ada foto: bentuk, ukuran, dan waktu perkiraan.
Jawaban pengguna: sand cutter; cope dan drag sama-sama dipotong.

Koreksi 2026-12-12: kedua setengah flask datang dengan rongga di atas (cope sudah dibalik di Drill), di atas rol tanpa roda. Pisau memotong muka atas keduanya.
Kulit yang dipotong kini berupa lapisan rata 18 mm (perkiraan) dengan rongga dan saluran yang tembus, tanpa bekas kaki. Kalimat di bawah ini masih versi lama.

Perkiraan lama: sesudah squeeze pasir menonjol 18 mm di atas bibir flask, dengan bekas kaki squeeze di lapisan itu. Di model stasiun sebelumnya pasir digambar rata dengan bibir; selisih ini belum diselaraskan.
Pisau datar 1040 mm digantung dua silinder pada kereta portal yang berjalan searah Y (belakang → depan), sehingga pasir lebih terdorong jatuh dari tepi depan flask ke talang dan bak. Cawan dan sprue cope ikut terpotong rata di bibir.

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Flask beroda | 0–2 | Line maju 1,75 m, cope masuk |
| 2 | Sensor flask | 1,9 | Sensor membaca flask |
| 3 | Pisau turun | 2,6–3,1 | Pisau turun 150 mm di belakang pasir, berhenti 1 mm di atas bibir flask |
| 4 | Pisau pasir | 3,1–5,5 | Kereta maju 930 mm; pasir lebih terpotong |
| 5 | Talang pasir | 4,3–6,0 | Pasir jatuh dari tepi depan ke talang, lalu ke bak |
| 6 | Kereta kembali | 5,5–7,3 | Pisau naik, kereta kembali ke belakang |
| 7 | Muka rata | 7,3–8 | Muka pasir rata, sisa 1 mm di atas bibir |
| 8 | Drag dipotong | 8–15,1 | Line maju: cope ke V/Check, drag masuk dan dipotong dengan gerak yang sama |

Hasil (2026-12-11):
- Model: `asset/3d/s_cutter.py` menghasilkan `s-cutter.glb`. Pasir lebih adalah node terpisah yang dipotong bidang klip yang ikut pisau.
- Gerak dan popup: `src/anim-scutter.mjs`. Popup dibuka dengan klik label "S/ Cutter" di peta.
- Video: `asset/3d/s-cutter.mp4` (`MESIN=scutter`), suara dari `asset/3d/s-cutter-timeline.json`.
- fps popup: cpu ≤ 0,7 ms, total ≤ 4,1 ms, ≤ 105 draw call.

## V/Check (ditambahkan 2026-12-11, dirombak 2026-12-12)

Stasiun line atas sesudah S/Cutter, sebelum C/S Jig. Hanya pemeriksaan: air gun dan alat, tanpa orang.

Koreksi pengguna 2026-12-12: cope = flask atas, drag = flask bawah. Drag tidak pernah dibalik; rongganya sudah di atas sejak Mould M/C.
Cope dibalik di Drill (sesudah dibor) dan di C/S Jig. Sesudah Mould M/C flask tanpa roda dan berjalan di atas rol.
Karena itu pembalik di V/Check dihapus: kedua flask datang dengan rongga di atas.

Terlihat di foto (`vc input.jpg`, `IMG_20261203_131515`, `IMG_20261203_131543`): rongga menghadap ke atas, kap gelap dengan lampu di belakang, air gun di selang anyaman, baki hijau berisi alat krom di depan, bibir flask berkarat.
Perkiraan: lintasan air gun dan semua waktu.

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Rol line | 0–2 | Line maju 1,75 m di atas rol: cope masuk ke kap |
| 2 | Sensor flask | 1,9 | Sensor membaca flask |
| 3 | Kap berlampu | 2,2 | Lampu kap menyala |
| 4 | Air gun | 2,4–5,75 | Air gun turun dari parkir, menyapu rongga dua lajur (3,0–4,1 dan 4,4–5,4), lalu kembali |
| 5 | Rongga terbuka | 5,6 | Penampang: rongga dan saluran bersih |
| 6 | Baki alat | 6,7 | Alat perapi siap di baki depan |
| 7 | Drag diperiksa | 8–15,95 | Line maju: drag masuk dan diperiksa dengan gerak yang sama |

Hasil (2026-12-12):
- Model: `asset/3d/v_check.py` + `asset/3d/line.py` (flask tanpa roda, rol, pasir berongga di atas, dipakai bersama stasiun line atas) menghasilkan `v-check.glb` (census ok, 146 solid, cek tabrakan lintasan lolos).
- Gerak dan popup: `src/anim-vcheck.mjs`. Popup dibuka dengan klik label "V/ Check" di peta.
- Video: `asset/3d/v-check.mp4` (`MESIN=vcheck`), suara dari `asset/3d/v-check-timeline.json`.

## C/S Jig (ditambahkan 2026-12-12)

Stasiun line atas sesudah V/Check, sebelum F/Closing. Inti dipasang di drag dan cope dibalik kedua kalinya. Tanpa orang.

Jawaban pengguna 2026-12-12: setter dari atas. Jig didatarkan, penjepit di rangka kuning mengangkat paket inti, membawanya ke atas drag di line, lalu menurunkannya ke rongga. Jig ada di samping line, di sisi operator.

Terlihat di foto (`cs jig.jpg`, `cs jig2.jpg`): paket inti blok mesin (inti badan cokelat, inti water jacket merah muda, bos silinder), jig baja yang bisa dimiringkan dengan tuas berkenop hitam, pagar pipa kuning di depan jig, rangka kuning berjaring di belakang dengan sensor dan kabel.
Disimpulkan: setter berupa kereta di balok rangka (searah Y) dengan penjepit dua jari yang menjepit ujung inti; pembalik cope sama dengan Drill, satu pitch sesudah setter.
Perkiraan: semua ukuran (jig di y −1150, engsel di tepi depan, miring 15°, angkat penjepit 350 mm, langkah jari 40 mm, rangka setinggi 2,15 m) dan semua waktu. Jaring rangka tidak digambar. Inti baru di jig "tumbuh" dari dasarnya selama dirakit, karena perakit tidak digambar. Bentuk inti sama dengan inti di F/Closing.

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Rol line | 0–2 | Line maju: cope masuk ke bawah setter tanpa inti, drag berinti keluar |
| 2 | Jig inti | 2,0–2,8 | Jig miring didatarkan |
| 3 | Setter | 1,2–3,8 | Kereta ke atas jig, penjepit terbuka turun |
| 4 | Penjepit | 3,9–5,3 | Jari menjepit ujung inti, inti diangkat 350 mm |
| 5 | Bawa ke line | 5,4–7,8 | Kereta kembali ke atas line; jig dimiringkan lagi |
| 6 | Line maju | 8–10 | Cope ke pembalik, drag ke bawah inti yang menunggu; inti baru dirakit di jig (8,0–9,4) |
| 7 | Inti ke rongga | 10,3–13,5 | Inti turun ke rongga drag, jari lepas (11,6–12,0), penjepit naik |
| 8 | Balik 180° | 12,2–14,3 | Cope dijepit di bos bush, naik 700 mm, berputar setengah putaran |
| 9 | Rongga ke bawah | 14,3–16 | Cope turun ke rol dengan rongga di bawah; penjepit lepas, piringan kembali |

Hasil (2026-12-12):
- Model: `asset/3d/c_s_jig.py` + `asset/3d/line.py` menghasilkan `c-s-jig.glb` (census ok, 296 solid, cek tabrakan lintasan lolos: flask dan roda drag lewat, jig miring, penjepit di jig dan di line, kereta, pembalik).
- Gerak dan popup: `src/anim-csjig.mjs`. Popup dibuka dengan klik label "C/S Jig" di peta.
- Video: `asset/3d/c-s-jig.mp4` (`MESIN=csjig`), suara dari `asset/3d/c-s-jig-timeline.json`.

## Pouring (ditambahkan 2026-12-12)

Stasiun sesudah F/Closing. Closed mould dituang molten iron dari ladle yang tergantung di hoist. Tanpa orang.

Terlihat di foto (`pouring1 (1..4).jpg`, `IMG_20261201_075242.jpg`): ladle bertutup dengan spout, bail bernomor "10" pada hook chain hoist, handwheel di gearbox untuk memiringkan ladle, deretan closed mould di bawah hood berjaring yang menyala jingga, pouring cup yang menyala sesudah dituang.
Disimpulkan: hoist berjalan di monorail di atas pouring line; trunnion ladle diputar oleh worm gear dari handwheel; ladle dimiringkan sebagian di atas, diturunkan, lalu dimiringkan penuh sampai spout tepat di atas pouring cup; logam turun lewat sprue dan runner dan mengisi cavity dari bawah.
Koreksi pengguna 2026-12-12 (foto operator menuang): ladle tergantung di samping flask (lorong operator), tidak di atasnya, dan sejajar tinggi mould; tutup ladle hanya setengah belakang; handwheel di belakang ladle. Koreksi berikutnya (foto cope): pouring cup kotak di pojok sisi operator (y = −300), jadi spout pendek (bibir 489 mm dari sumbu trunnion) sudah menjangkaunya. Koreksi ketiga: handwheel langsung di gearbox pada lengan bail yang menjulang di sisi belakang (−X, jauh dari kamera), tanpa lengan ke samping; ladle terbuka di atas dengan muka molten iron terlihat, tutup hanya setengah. Penampang 3D bertangga: lewat cup dan sprue (y = −300) di ujung depan, lalu lewat runner dan cavity (y = −150).
Perkiraan: semua ukuran (pitch 1,6 m, sumbu trunnion 848 mm di luar sumbu line dan 0,81 m di atas dasar mould saat menuang, turun 400 mm, miring 25° lalu 40°, rasio handwheel 12:1, bibir spout 100 mm di atas mould) dan semua waktu. Di lapangan ladle digeser di monorail dari mould ke mould; di animasi line yang maju satu pitch supaya loop menyambung. Video transfer car belum dipakai.

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Pouring line | 0–2,2 | Line maju satu pitch; mould berikutnya berhenti di bawah ladle |
| 2 | Chain hoist | 2,0–3,0 | Ladle tegak tergantung di hook |
| 3 | Handwheel | 3,0–4,2 | Ladle dimiringkan 25° di samping mould |
| 4 | Hoist down | 4,3–5,5 | Ladle turun 400 mm, sejajar mould |
| 5 | Molten iron | 5,6–6,3 | Ladle miring 40°; aliran mulai 6,15 |
| 6 | Sprue | 7,0 | Logam turun lewat sprue ke runner (penampang) |
| 7 | Cavity fill | 6,35–10,85 | Cavity terisi dari bawah sampai pouring cup penuh (penampang) |
| 8 | Ladle back | 10,9–12,8 | Ladle ditegakkan ke 25°, aliran putus, hoist naik |
| 9 | Poured mould | 12,9–16 | Ladle tegak kembali; pouring cup menyala |

Hasil (2026-12-12):
- Model: `asset/3d/pouring.py` + `asset/3d/line.py` menghasilkan `pouring.glb` (census ok, 276 solid; cek tabrakan: mould lewat di samping ladle tegak, jalur miring-turun-miring terhadap mould dan rangka, ladle terhadap bail; badan ladle tidak pernah di atas flask; bibir spout di atas pouring cup). Logam cair dirakit dari bentuk rongga yang sama dengan pasir (`pocket`, runner, sprue, cup) dikurangi core.
- Gerak dan popup: `src/anim-pouring.mjs`. Popup dibuka dengan klik label "Pouring Line A" atau "Pouring Line B" di peta.
- Disamakan dengan Pabrik 3D (pengguna 2027-01-01): dasar flask 0,2 m di atas lantai dengan rel langsung di lantai (`FLOOR`), samping flask sisi operator tertutup pelat bercelah nomor (`SLIT`, disembunyikan di adegan penampang), bail baja, dan pendant hoist duduk di dudukan di kanan handwheel dengan kabel lewat ujung palang. Kamera langkah 3 dan 4 pindah ke sisi handwheel supaya pendant terlihat. Bentuk pelat dan dudukan adalah perkiraan.
- Video: `asset/3d/pouring.mp4` (`MESIN=pouring`), suara dari `asset/3d/pouring-timeline.json` dengan bunyi baru `pour`.

## Transfer car Pouring → cooling tunnel (ditambahkan 2026-12-13)

Closed mould yang sudah dituang dipindah dari ujung pouring line ke cooling tunnel. Tanpa orang.

Terlihat di video (`transfercar pouring to cooling tunnel.mp4`): kolong panjang di bawah walkway grating, rail di dasar kolong; deck transfer car kuning dengan rail, empat locating post berkepala bulat, dan blok valve hidrolik; deck naik dari kolong membawa closed mould yang pouring cup-nya masih menyala; batang pusher hidrolik setinggi parting line mendorong flask dari deck, tegak lurus arah jalan kereta.
Jawaban pengguna: pusher pertama ada di hulu pouring line (mendorong deretan satu pitch, mould paling depan naik ke deck); cooling tunnel sejajar pouring line dengan arah aliran berlawanan (U-turn).
Disimpulkan: deck naik-turun dengan scissor lift di atas carriage beroda yang berjalan di rail kolong; cooling tunnel berupa hood baja dengan cerobong hisap.
Perkiraan: semua ukuran (jarak pouring line ke cooling line 2,6 m, turun 1450 mm sampai atas flask di bawah grating, lengan scissor 1,7 m, pitch 1,6 m, pusher setinggi 300 mm) dan semua waktu. Pouring line digerakkan puller di ujungnya (sejak 2027-01-01, sama dengan Pabrik 3D).

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Puller | 0–1,8 | Puller menarik mould paling depan ke deck di dalam cage; deretan maju satu pitch |
| 2 | Lift down | 2,0–3,4 | Scissor lift menurunkan deck 950 mm dari tinggi pouring line |
| 3 | Under walkway | 3,5–5,7 | Kereta menyeberang 2,6 m di rail kolong, di bawah grating (penampang) |
| 4 | Lift up | 5,8–7,2 | Deck naik 1450 mm, sejajar rail cooling line |
| 5 | Pusher | 7,4–9,2 | Pusher mendorong mould ke cooling line; deretan maju satu pitch |
| 6 | Cooling tunnel | 9,3–10,3 | Mould masuk hood cooling tunnel; pusher mundur |
| 7 | Car return | 9,4–12,9 | Deck kosong turun dan kereta kembali lewat kolong |
| 8 | Ready | 13,0–15,8 | Deck naik setinggi pouring line; puller menjulur ke mould berikutnya |

Hasil (2026-12-13):
- Model: `asset/3d/transfer_car.py` + `asset/3d/line.py` menghasilkan `transfer-car.glb` (census ok, 1178 solid; cek tabrakan: mould masuk deck, didorong ke cooling line, pelat pusher, deck turun-naik di kedua sisi dengan dan tanpa mould, kereta di kolong di bawah grating). Closed mould dan logam di cavity sama dengan `pouring.py`.
- Gerak dan popup: `src/anim-tcar.mjs`. Popup dibuka dengan klik label "Cooling Area" di peta.
- Video: `asset/3d/transfer-car.mp4` (`MESIN=tcar`).
- Disamakan dengan Pabrik 3D (pengguna 2027-01-01): pouring line 0,5 m lebih rendah (`TURUN` = `TURUN_AB`) dengan penutup samping bercelah nomor; cage berjaring dengan thermo holder, pyrometer, tiang kontrol, dan papan suhu; puller dan pusher tertutup plat kuning, celahnya ditutup jaring; pouring cup di kiri bawah dilihat operator. Cage disembunyikan di adegan penampang. Bentuk cover dan jaring, serta gerak puller, adalah perkiraan. Cooling tunnel (foto cooling-area dan coling-area-samping): portal dengan lengan pengarah beroller dan beacon, cover per flask dengan pintu bernomor, hatch kuning, dan lid, duct, serta panel; mulutnya 0,13 m lebih jauh dari kolong daripada di Pabrik 3D supaya tiang portal berdiri di lantai. Kamera langkah 6 melihat lewat mulut tunnel.

## Barashi (ditambahkan 2026-12-13)

Stasiun sesudah Cooling Area: pasir dan casting dikeluarkan dari closed mould, lalu cope dan drag dipisah dan kembali ke Mould M/C. Tanpa orang.

Belum ada foto atau video Barashi. Jawaban pengguna: punch-out dari atas (pelat hidrolik menekan blok pasir + casting turun keluar dari flask ke vibrating grid, flask tetap di rel); cope dipisah dari drag sesudah pasir keluar. Dari spec: pemisahan di posisi 43 (asumsi spec).
Disamakan dengan Pabrik 3D (pengguna 2027-01-01): letak = `barashi_*` di `pabrik-mesin.sculta` diputar 180°, jadi dari sisi operator tampak sama dengan Pabrik 3D dari depan. Flask datang dari kolom di belakang kanan, punch C-frame dua tiang di kiri, grid sempit di lantai keluar ke kiri, line atas di depan. Gantry yang sama mengangkat flask kosong dari bawah punch ke line atas, lalu memisahkan cope di sana. Cope return conveyor, kolong, dan cope lifter yang lama dibuang.
Disimpulkan: vibrating grid meloloskan pasir ke pan dan membawa casting ke kiri; lifter berbentuk U dengan kait di bawah flens; flask digeser di short roller ke samping punch, lalu cross chain turun-naik membawanya ke bawah punch (di Pabrik 3D flask hanya bergeser tanpa penopang di bagian itu).
Perkiraan: semua ukuran (stroke punch 1229 mm, pelat 960 × 760 mm, flask diangkat 250 mm, cope dipisah pada 450 mm, pitch line atas 1,75 m) dan semua waktu.

| # | Bagian | Detik | Gerak |
|---|---|---|---|
| 1 | Line index | 0–2,45 | Flask digeser di roller ke samping punch, cross chain membawanya ke bawah punch; kolom maju satu posisi |
| 2 | Punch-out | 2,5–4,3 | Pelat turun 1229 mm, blok pasir keluar lewat dasar drag sampai di grid (penampang); pelat naik 4,7–6,0 |
| 3 | Shakeout | 4,7–6,2 | Pasir dan core rontok lewat grid, casting turun ke grid |
| 4 | Casting out | 6,3–8,0 | Grid membawa casting ke kiri, di antara dua tiang punch |
| 5 | Gantry lifter | 6,2–10,4 | Lifter ke atas flask, turun, mengait, mengangkat cope + drag 250 mm, dan menaruhnya di line atas |
| 6 | Cope split | 10,6–13,1 | Kait pindah ke cope, cope diangkat dari pin, maju satu pitch bersama line atas, diturunkan di depan drag |
| 7 | Ready | 13,1–15,0 | Lifter kembali; line atas maju satu pitch lagi |

Di adegan penampang line atas, roller, gantry, dan lifter disembunyikan supaya blok pasir terlihat. Pabrik 3D ikut dibetulkan: batang dan silinder punch diperpanjang (batangnya dulu lepas dari silinder saat turun), bridge dipendekkan (dulu menembus tiang punch), dan hoist ikut bergerak dengan lifter.

Hasil (2027-01-01):
- Model: `asset/3d/barashi.py` + `asset/3d/line.py` menghasilkan `barashi.glb` (census ok, 407 solid; cek tabrakan 13 langkah per gerak: flask di roller dan cross chain, pelat dan blok pasir, casting di grid, lifter dengan flask dan dengan cope, line atas maju).
- Gerak dan popup: `src/anim-barashi.mjs`. Popup dibuka dengan klik label tegak "Barashi" di peta.
- Video: `asset/3d/barashi.mp4` (`MESIN=barashi`).

## Pemeriksaan alur Mould M/C → F/Closing (2026-12-12)

Bentuk pasir yang diikuti dari stasiun ke stasiun (x = arah line, cawan tuang dibuat di x = −430 mm; sejak koreksi cup kotak juga y = −300, tetap di semua stasiun karena cope selalu dibalik pada sumbu Y):

| Stasiun | Cope | Drag |
|---|---|---|
| Mould M/C | Rongga di bawah, bekas kaki di atas | Rongga di atas, dasar rata |
| Pouring cup | + cawan di muka atas, x = −430 | lewat |
| Drill | + sprue ke saluran, lalu dibalik: cawan dan bekas kaki di bawah, x = +430 | lewat |
| S/Cutter, V/Check | Rongga di atas dipotong / diperiksa | sama |
| C/S Jig | Dibalik lagi: rongga di bawah, cawan di atas, x = −430 | + inti |
| F/Closing | Cope duduk di drag: cawan di atas, siap dituang | Bawah |

Kesalahan yang ditemukan dan diperbaiki:
- Cope di F/Closing tanpa cawan tuang, dan sprue-nya di x = +430 sesudah dibalik (cermin dari Pouring cup dan Drill). Kini cope F/Closing memakai `cope_up()` dari `line.py`, jadi cawan, sprue, saluran, dan bekas kaki sama dengan stasiun sebelumnya.
- Drag di F/Closing punya bekas kaki di dasarnya. Drag dicetak dengan dasar di meja rata, jadi bekas kaki hanya ada di muka belakang cope.
- Cope sesudah Drill (S/Cutter, V/Check, C/S Jig) kehilangan bekas kaki di muka bawahnya. Kini `cope_up()` membawanya, dengan x dicerminkan karena dibalik.
- Bekas kaki ditulis empat kali di empat berkas. Kini satu sumber di `line.py`; `mould_mc.py` memastikan ukurannya sama.

Belum diselaraskan:
- Rongga cope di Mould M/C memakai pola blok mesin dari foto. Di stasiun berikutnya rongga itu disederhanakan menjadi kotak yang sama dengan drag, supaya cocok saat ditutup dan dengan inti.
- S/Cutter memotong lapisan pasir 18 mm di atas bibir flask, padahal di Mould M/C kedua muka rongga rata dengan bibir (muka rongga cope menempel di pelat pola). Asal lapisan ini belum jelas.

## Langkah berikutnya

Review dengan orang lapangan: letak pola, ukuran, dan durasi tiap langkah.

`anim3d.mjs` kini menjadi kerangka bersama. Tiap line baru cukup punya satu skrip model, satu `.glb`, dan satu modul mesin seperti `anim-fclosing.mjs`. Pouring sudah ada (2026-12-12), Transfer car ke cooling tunnel dan Barashi (2026-12-13). Semua stasiun di peta kini punya animasi; Barashi perlu dicek dengan foto stasiun aslinya. Pouring cup perlu dicek dengan foto stasiun aslinya.

## Aset yang diminta dari lapangan (agar lebih akurat)

- Foto pelat pola dan meja di bawah flask (memastikan letak pola).
- Ukuran flask (panjang × lebar × tinggi cope dan drag).
- Merek/tipe mesin dan waktu tiap langkah (bila ada di panel HMI).
- Untuk line berikutnya: video/foto tiap stasiun line atas, Barashi, dan transfer car.
