// GET  /api/state → { doc, version, now, shikake }   dokumen bersama dari Neon (baris tunggal id = 1)
//      + papan produksi Shikake (jam induk gerakan flask), null bila Shikake tidak bisa dihubungi
// PUT  /api/state { doc, version } → { version, now }; 409 + dokumen terbaru bila version sudah berubah
import { neon } from "@neondatabase/serverless";
import { validDoc } from "../src/engine.mjs";

const sql = neon(process.env.DATABASE_URL);
const current = async () => (await sql`select doc, version from flask_doc where id = 1`)[0] ?? { doc: null, version: 0 };
const SHIKAKE_URL = process.env.SHIKAKE_URL || "https://kanban-produksi.vercel.app";

// Ambil dari server (bukan browser): Shikake tidak perlu CORS, dan hanya bagian yang dipakai flask yang dikirim.
async function shikake() {
  try {
    const r = await fetch(`${SHIKAKE_URL}/api/board`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const { data: d } = await r.json();
    if (!d?.shiftConfig || !Array.isArray(d.planLots) || !Array.isArray(d.lineStops)) return null;
    const products = (d.products ?? []).map((p) => ({ code: p.code, color: p.color })); // warna label lot di flask
    return { shiftConfig: d.shiftConfig, activeDay: d.activeDay ?? "DAY", planLots: d.planLots, lineStops: d.lineStops, products };
  } catch (err) {
    console.error("shikake:", err.message);
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const [{ doc, version }, board] = await Promise.all([current(), shikake()]);
      return res.status(200).json({ doc, version, now: Date.now(), shikake: board });
    }
    if (req.method === "PUT") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body ?? {};
      const { doc, version } = body;
      // batas kepercayaan: hanya dokumen yang lolos validasi engine (88 flask unik, slot lengkap, kondisi sah)
      if (!validDoc(doc) || !Number.isInteger(version)) return res.status(400).json({ error: "Data tidak valid" });
      const json = JSON.stringify(doc);
      const rows = version === 0
        ? await sql`insert into flask_doc (id, doc, version) values (1, ${json}::jsonb, 1) on conflict (id) do nothing returning version`
        : await sql`update flask_doc set doc = ${json}::jsonb, version = version + 1, updated_at = now() where id = 1 and version = ${version} returning version`;
      if (!rows.length) return res.status(409).json({ ...(await current()), now: Date.now() });
      return res.status(200).json({ version: rows[0].version, now: Date.now() });
    }
    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Method tidak didukung" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Database tidak bisa dihubungi" });
  }
}
