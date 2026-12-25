// Pabrik 3D: matriks 176 setengah flask dan pemilahan yang terlihat, dihitung tiap frame. Dipakai src/pabrik3d.mjs lewat asset/pabrik.wasm.
// Sesudah mengubah berkas ini (butuh Rust; node build.mjs sendiri tidak):
//   rustup target add wasm32-unknown-unknown
//   rustc --edition 2021 --crate-type cdylib --target wasm32-unknown-unknown -C opt-level=3 -C panic=abort -C lto=fat -C strip=symbols -o asset/pabrik.wasm src/pabrik.rs
// Semua larik ada di memori modul dan dibagikan dari JS (take() di pabrik3d.mjs), sekali saat pabrik dibuka.
#![no_std]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { loop {} }
extern "C" { fn cos(a: f64) -> f64; fn sin(a: f64) -> f64; }

const HALF: f64 = 0.15; // HALF_H / 2 di pabrik3d.mjs

// geser + putar f × 180° pada sumbu menyeberang line (z), lewat tengah badan setengah flask: sumbu clamp pembalik. k = 0: disembunyikan
unsafe fn put(m: *mut f32, [x, y, z]: [f64; 3], f: f64, k: f64, dy: f64) {
    let (c, s) = if f == 0.0 { (1.0, 0.0) } else { let a = -f * core::f64::consts::PI; (cos(a), sin(a)) };
    for (i, v) in [(0, c * k), (1, s * k), (4, -s * k), (5, c * k), (10, k), (12, x + s * HALF), (13, y + HALF - c * HALF + dy), (14, z), (15, 1.0)] { *m.add(i) = v as f32; }
}

/// n setengah flask. p: 8 angka per setengah [x, y, z, f, pasir 0/1, turunnya pasir, plat atas 0/1, lebar bayangan]; sisanya larik matriks 4 × 4.
#[no_mangle]
pub unsafe extern "C" fn lay(p: *const [f64; 8], n: usize, half: *mut f32, sand: *mut f32, top: *mut f32, side: *mut f32, shadow: *mut f32) {
    for i in 0..n {
        let [x, y, z, f, on, dy, lid, w] = *p.add(i);
        let (o, at, g) = (i * 16, [x, y, z], if f > 0.5 { f - 1.0 } else { f }); // plat nomor selalu di muka yang sedang di atas, supaya terbaca
        put(half.add(o), at, f, 1.0, 0.0);
        put(sand.add(o), at, f, on, dy);
        put(top.add(o), at, g, lid, 0.0);
        put(side.add(o), at, g, 1.0, 0.0);
        for (k, v) in [(0, w), (5, 1.0), (10, 1.35), (12, x), (14, z), (15, 1.0)] { *shadow.add(o + k) = v as f32; }
    }
}

/// Salin hanya instance yang terlihat dari s ke near, atau ke far bila lebih jauh dari `limit` (far null: satu geometri saja).
/// view: matriks proyeksi × pandangan; r: jari-jari bola pembungkus; attrs: na × [asal, angka per instance, near, far]. Hasil: jumlah near | jumlah far << 16.
#[no_mangle]
pub unsafe extern "C" fn cull(s: *const f32, n: usize, near: *mut f32, far: *mut f32, attrs: *const [usize; 4], na: usize, view: *const [f64; 16], r: f64, mx: f64, my: f64, limit: f64) -> u32 {
    let (v, mut count) = (*view, [0usize; 2]);
    for i in 0..n {
        let t = s.add(i * 16);
        if *t.add(5) == 0.0 && *t.add(10) == 0.0 { continue; } // disembunyikan (skala 0)
        let (x, y, z) = (*t.add(12) as f64, *t.add(13) as f64, *t.add(14) as f64);
        let dot = |k: usize| v[k] * x + v[k + 4] * y + v[k + 8] * z + v[k + 12];
        let (w, a, b) = (dot(3), dot(0), dot(1));
        if w < -r || a.max(-a) > w + r * mx || b.max(-b) > w + r * my { continue; }
        let k = (!far.is_null() && w > limit) as usize;
        let c = count[k];
        count[k] += 1;
        core::ptr::copy_nonoverlapping(t, [near, far][k].add(c * 16), 16);
        for j in 0..na {
            let a = *attrs.add(j);
            core::ptr::copy_nonoverlapping((a[0] as *const f32).add(i * a[1]), (a[2 + k] as *mut f32).add(c * a[1]), a[1]);
        }
    }
    (count[0] | count[1] << 16) as u32
}
