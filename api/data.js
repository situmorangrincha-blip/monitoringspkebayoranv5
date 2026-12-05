import crypto from 'node:crypto';
// Vercel Function: simpan/ambil data per depo x tim x slot di Supabase (tabel public.slots). Tanpa password di web.
// Env (Vercel > Settings > Environment Variables): SUPABASE_URL, SUPABASE_SERVICE_KEY  (kunci rahasia, hanya dipakai di server ini)
const TEAMS = ['arjuna', 'bima'];
const DEPOTS = ['kebayoran'];
const SLOTS = ['main', 'sku', 'val', 'prog', 'promo', 'rules', 'progcat', 'itg', 'sodo', 'ctarget', 'itgcfg', 'market', 'itgscup', 'scuphist', 'itgbk'];
const ALL = [...SLOTS, 'skudb'];

// PIN masuk (opsional): isi env APP_PIN di Vercel. Kalau diisi, semua permintaan data wajib membawa header x-pin yang benar.
const PIN = () => String(process.env.APP_PIN || '').trim();
const pinOk = (req) => {
  const want = PIN();
  if (!want) return true;
  const got = String(req.headers['x-pin'] || '');
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

export const config = { api: { bodyParser: { sizeLimit: '4.4mb' } } };

const base = () => {
  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = String(process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_KEY belum diisi di Environment Variables Vercel');
  const h = { apikey: key, 'content-type': 'application/json' };
  if (key.startsWith('eyJ')) h.authorization = `Bearer ${key}`; // kunci lama (JWT) butuh header ini, kunci sb_secret_ tidak
  return { rest: `${url}/rest/v1/slots`, h };
};
const fail = async (r, what) => { const t = await r.text().catch(() => ''); throw new Error(`${what} (${r.status}) ${t.slice(0, 200)}`); };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.query || {};
  try {
    if (q.action === 'ping') {
      const { rest, h } = base();
      const r = await fetch(`${rest}?select=slot&limit=1`, { headers: h });
      if (!r.ok) await fail(r, 'Supabase tidak bisa diakses');
      return res.status(200).json({ ok: true, store: 'supabase', pin: !!PIN() });
    }
    if (q.action === 'checkpin') {
      if (pinOk(req)) return res.status(200).json({ ok: true });
      await new Promise((r) => setTimeout(r, 700)); // memperlambat tebak-tebakan PIN
      return res.status(401).json({ error: 'PIN salah' });
    }
    if (!pinOk(req)) return res.status(401).json({ error: 'PIN diperlukan', pin: true });
    const team = String(req.headers['x-team'] || q.team || '');
    const depot = String(q.depot || '');
    if (!TEAMS.includes(team)) return res.status(400).json({ error: 'Tim tidak valid' });
    if (!DEPOTS.includes(depot)) return res.status(400).json({ error: 'Depo tidak valid' });
    const { rest, h } = base();

    if (req.method === 'GET') {
      const out = { main: null, sku: null, val: null, prog: null, promo: null, rules: null, progcat: null, itg: null, sodo: null, ctarget: null, itgcfg: null, market: null, itgscup: null, scuphist: null, itgbk: null, skudb: null };
      // slot per tim + database SKU (milik depo, team = '*') diambil terpisah supaya filternya sederhana
      const [a, b] = await Promise.all([
        fetch(`${rest}?select=slot,payload&depot=eq.${depot}&team=eq.${team}`, { headers: h }),
        fetch(`${rest}?select=slot,payload&depot=eq.${depot}&team=eq.*&slot=eq.skudb`, { headers: h }),
      ]);
      if (!a.ok) await fail(a, 'Gagal memuat data');
      if (!b.ok) await fail(b, 'Gagal memuat database SKU');
      for (const row of [...(await a.json()), ...(await b.json())]) if (ALL.includes(row.slot)) out[row.slot] = row.payload;
      return res.status(200).json(out);
    }

    if (req.method === 'PUT' || req.method === 'POST' || req.method === 'DELETE') {
      const slot = String(q.slot || '');
      if (!ALL.includes(slot)) return res.status(400).json({ error: 'Slot tidak valid' });
      const owner = slot === 'skudb' ? '*' : team;
      if (req.method === 'DELETE') {
        const r = await fetch(`${rest}?depot=eq.${depot}&team=eq.${owner}&slot=eq.${slot}`, { method: 'DELETE', headers: h });
        if (!r.ok) await fail(r, 'Gagal hapus');
        return res.status(200).json({ ok: true });
      }
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const bytes = JSON.stringify(payload ?? null).length;
      if (payload == null || bytes < 20) return res.status(400).json({ error: 'Data kosong' });
      const r = await fetch(`${rest}?on_conflict=depot,team,slot`, {
        method: 'POST',
        headers: { ...h, prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ depot, team: owner, slot, payload, updated_at: new Date().toISOString() }),
      });
      if (!r.ok) await fail(r, 'Gagal simpan');
      return res.status(200).json({ ok: true, bytes });
    }
    return res.status(405).json({ error: 'Method tidak didukung' });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
