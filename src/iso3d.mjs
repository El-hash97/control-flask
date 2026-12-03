// Proyeksi 3D isometrik untuk sudut kamera mana pun (dipakai build.mjs dan di browser saat kamera diputar).
// k = kit anatomy (iso-kit). az = azimuth (derajat), el = elevasi (derajat).
export function makeIso(k, W, H, az, el) {
  const corners = [[0, 0], [W, 0], [0, H], [W, H]].flatMap(([x, y]) => [[x, y, 0], [x, y, 40]]);
  const P = k.fitProjection(corners, W, H, { pad: 16, azimuth: az, elevation: el });
  const { sinA, cosA, sinE, cosE, k: K } = k.cameraOf(P);
  const P0 = { ...P, origin: [0, 0] }, h = 16;
  return {
    az, el, h,
    // matriks afine lantai (x,y,0) → layar; zk = layar px per satuan tinggi; v = arah ke penonton untuk urutan gambar
    m: [sinA * K, cosA * sinE * K, -cosA * K, sinA * sinE * K, ...P.origin].map((n) => +n.toFixed(5)),
    zk: +(cosE * K).toFixed(5),
    v: [+cosA.toFixed(5), +sinA.toFixed(5)],
    flask: isoFlaskSprite(k, P0, h),
    car: isoCarSprite(k, P0),
  };
}

// satu setengah flask (cope atau drag), 50 × 42 × 16, pusat di (0,0,0)
function isoFlaskSprite(k, P, h) {
  const S = (paths, o) => k.solidSvg(paths, o);
  const ears = [-25, 21].sort((a, b) => k.depthOf([0, a + 2, 0], P) - k.depthOf([0, b + 2, 0], P)); // telinga belakang dulu
  const ear = (y) => S(k.slabOf({ x: -8, y, w: 16, d: 4, r: 1 }, 5, 6, P, 2, 0.3), { tone: "mid", className: "frame3d" });
  return [
    ear(ears[0]),
    S(k.slabOf({ x: -25, y: -21, w: 50, d: 42, r: 3 }, 0, h, P, 3, 0.6), { tone: "mid", className: "frame3d" }),
    S(k.slabOf({ x: -21, y: -17, w: 42, d: 34, r: 2 }, h, 0.4, P, 3), { tone: "lo", className: "sand3d", crease: "none" }),
    S(k.slabOf({ x: -15, y: -10, w: 30, d: 20, r: 1.5 }, h + 0.4, 0.8, P, 2, 0.2), { tone: "hi", className: "plate3d" }),
    k.dotsSvg([[-23, -19], [23, -19], [-23, 19], [23, 19]].map(([x, y]) => k.iso([x, y, h], P)), { size: 0.5, tone: "mid" }),
    k.faceTextSvg(numberMatrix(k, P, h + 1.2), "00", { size: 15, tone: "hi", anchor: "middle" }).replace("<text ", '<text data-no="1" '),
    ear(ears[1]),
  ].join("");
}

// nomor di atas pelat selalu terbaca dari sudut kamera mana pun: pilih sumbu lantai yang paling mendatar
// di layar, lalu putar 180° bila arahnya ke kiri (supaya tidak terbalik)
function numberMatrix(k, P, z) {
  const { sinA, cosA } = k.cameraOf(P);
  const alongX = Math.abs(sinA) >= Math.abs(cosA), dx = alongX ? sinA : cosA;
  return k.topMatrix([0, 0], z, P, alongX ? "x" : "y") + (dx < 0 ? " rotate(180)" : "");
}

function isoCarSprite(k, P) {
  const S = (paths, o) => k.solidSvg(paths, o);
  const deck = { x: -29, y: -27, w: 58, d: 54, r: 3 };
  return [
    S(k.slabOf({ x: -11, y: -35, w: 22, d: 8, r: 1.5 }, 0, 10, P, 2, 0.3), { tone: "mid" }),
    S(k.slabOf(deck, 0, 7, P, 3, 0.6), { tone: "mid" }),
    k.lineSvg([-18, -9, 0, 9, 18].map((x) => k.lineOnTop([x, -22], [x, 22], 7, P)).join(""), { tone: "faint" }),
    k.dotsSvg(k.corners(deck, 3.5).map(([x, y]) => k.iso([x, y, 7], P)), { size: 0.55, tone: "mid" }),
  ].join("");
}
