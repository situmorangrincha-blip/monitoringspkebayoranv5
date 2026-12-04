import { useRef, useState } from 'react';
import { loadAll, saveSlot } from '../lib/store.js';

const LBL = { arjuna: 'Arjuna', bima: 'Bima' };

// Satu Excel gabungan (Arjuna + Bima) -> semua slot kedua tim sekaligus.
export default function GabunganUpload({ depot, team, storeMode, onBatch }) {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [res, setRes] = useState(null);
  const [over, setOver] = useState(false);
  const input = useRef(null);

  async function read(file) {
    if (!file) return;
    setErr(''); setRes(null); setBusy('Membaca template gabungan...');
    try {
      await new Promise((r) => setTimeout(r, 40));
      const [{ parseGabungan, isGabungan }, XLSX] = await Promise.all([import('../lib/gabungan.js'), import('xlsx')]);
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellFormula: false, cellStyles: false, sheetRows: 60000 });
      if (!isGabungan(wb)) throw new Error('Ini bukan template gabungan (butuh sheet SALESMAN, TOKO, JKS, PENGATURAN).');
      setRes({ ...parseGabungan(wb, { depot }), fileName: file.name });
    } catch (e) { setErr(e.message || String(e)); }
    setBusy('');
  }

  async function save() {
    if (!res) return;
    setBusy('Menyimpan...'); setErr('');
    try {
      const now = new Date().toISOString();
      const mine = {};
      const jobs = [];
      for (const [t, v] of Object.entries(res.teams)) {
        const s = { ...v.slots };
        if (s.main) { s.main.team = t; s.main.depot = depot; s.main.meta = { ...s.main.meta, uploadedAt: now }; }
        // rules: buang seed bawaan (target Vini) karena JKS/TARGET sudah dari template; aturan "menggantikan" tetap
        const ex = await loadAll(storeMode, depot, t).catch(() => ({}));
        const old = ex.rules;
        if (s.main && (!old || old.seed)) s.rules = { seed: false, items: [], sak: res.settings.sak[t] || '', replace: old?.replace || [] };
        if (s.sodo && ex.sodo) s.sodo = { ...s.sodo, reasons: ex.sodo.reasons || {}, targets: ex.sodo.targets || {} };
        for (const [k, d] of Object.entries(s)) { jobs.push(saveSlot(storeMode, depot, t, k, d)); if (t === team) mine[k] = d; }
      }
      if (res.shared.skudb) { jobs.push(saveSlot(storeMode, depot, 'arjuna', 'skudb', res.shared.skudb)); mine.skudb = res.shared.skudb; }
      await Promise.all(jobs);
      onBatch(mine, res);
    } catch (e) { setErr(e.message || String(e)); }
    setBusy('');
  }

  return (
    <div>
      <div className="mut" style={{ marginBottom: 8 }}>Satu file Template_Sales_Monitor_Gabungan untuk Arjuna dan Bima. Program (GreenStore/MSS) dan Daftar Peserta tetap file terpisah.</div>
      <div className={'drop' + (over ? ' over' : '')} style={{ padding: 18, textAlign: 'center', border: '1.5px dashed var(--bd)', borderRadius: 10, cursor: 'pointer' }}
        onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files?.[0]); }}>
        <div>Tarik file ke sini atau klik untuk pilih</div>
        <input ref={input} type="file" accept=".xlsx,.xlsm" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {busy && <div className="mut" style={{ marginTop: 8 }}>{busy}</div>}
      {err && <div className="warn err" style={{ marginTop: 8 }}>{err}</div>}
      {res && (
        <div style={{ marginTop: 10 }}>
          <div className="mut" style={{ marginBottom: 6 }}>{res.fileName} · periode {res.period.label} · {res.settings.depo || depot}</div>
          {Object.entries(res.teams).map(([t, v]) => (
            <div key={t} className="it" style={{ marginBottom: 8 }}>
              <div className="h"><span>Tim {LBL[t]}</span><span className="mut">{v.members.length} salesman</span></div>
              {v.info.map(([a, b]) => <div key={a} className="sub">✓ {a}: {b}</div>)}
              {!v.info.length && <div className="sub">Belum ada data untuk tim ini.</div>}
              {v.warnings.map((w, i) => <div key={i} className="warn" style={{ margin: '3px 0' }}>{w}</div>)}
            </div>
          ))}
          {res.shared.skudb && <div className="sub">✓ Database SKU: {res.shared.skudb.items.length} SKU (dipakai kedua tim)</div>}
          {res.warnings.map((w, i) => <div key={i} className="warn" style={{ margin: '3px 0' }}>{w}</div>)}
          <div style={{ marginTop: 10 }}><button className="btn" disabled={!!busy} onClick={save}>Simpan Arjuna + Bima</button></div>
        </div>
      )}
    </div>
  );
}
