import { useMemo, useState } from 'react';
import { Kpi, Panel, Seg } from '../components/ui.jsx';

const jt = (n) => (n == null || !Number.isFinite(n) ? '-' : (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }));
const pf = (v) => (v == null || !Number.isFinite(v) ? '-' : Math.round(v * 100) + '%');
const tone = (v) => (v == null ? '' : v >= 1 ? 'ok' : v >= 0.8 ? 'warn' : 'neg');

// ITG Bima (GPPJ) dan ITG Keju: target vs actual per toko per bulan, dari sheet "ITG BIMA, KEJU, SUPERCUP" (Rp)
export default function ItgBK({ data }) {
  const d = data.itgbk;
  const months = (d?.months || []).filter((m) => d.items.some((x) => x.t[m.m]));
  const [prog, setProg] = useState('ALL');
  const [mo, setMo] = useState(null);
  const [sal, setSal] = useState('');
  const m = mo ?? (months.find((x) => x.m === d?.cur) ? d.cur : months[months.length - 1]?.m);
  const isCur = m === d?.cur;

  const rows = useMemo(() => {
    if (!d) return [];
    return d.items.filter((x) => (prog === 'ALL' || x.prog === prog) && (!sal || x.sales === sal)).map((x) => {
      const T = x.t[m] || 0, A = Math.max(x.a[m] || 0, 0);
      const so = isCur ? Math.max(x.so || 0, 0) : 0;
      return { ...x, T, A, so, p: T ? A / T : null, gap: Math.max(T - A, 0), est: T ? (A + so) / T : null };
    }).sort((a, b) => (a.p ?? 9) - (b.p ?? 9));
  }, [d, prog, sal, m, isCur]);

  if (!d || !d.items?.length) return <Panel title="ITG Bima & Keju"><div className="mut">Belum ada data. Upload Template gabungan (sheet "ITG BIMA, KEJU, SUPERCUP", baris ITG = GPPJ atau KEJU).</div></Panel>;

  const sum = (l) => l.reduce((a, r) => ({ T: a.T + r.T, A: a.A + r.A, so: a.so + r.so, ok: a.ok + (r.T && r.A >= r.T ? 1 : 0), n: a.n + (r.T ? 1 : 0) }), { T: 0, A: 0, so: 0, ok: 0, n: 0 });
  const tot = sum(rows);
  const by = [...new Set(rows.map((r) => r.sales))].map((s) => ({ s, ...sum(rows.filter((r) => r.sales === s)) })).sort((a, b) => b.T - a.T);
  const salesAll = [...new Set(d.items.map((x) => x.sales))];
  const lbl = months.find((x) => x.m === m)?.label || '';

  return (
    <div>
      <Panel title="ITG BIMA & KEJU" right={<span className="mut">{lbl} {d.year} · Rp juta</span>}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <Seg value={prog} options={[{ v: 'ALL', label: 'Semua' }, { v: 'GPPJ', label: 'ITG Bima' }, { v: 'KEJU', label: 'ITG Keju' }]} onChange={setProg} />
          <Seg value={m} options={months.map((x) => ({ v: x.m, label: x.label }))} onChange={setMo} />
          <select className="input" style={{ minWidth: 0 }} value={sal} onChange={(e) => setSal(e.target.value)}><option value="">Semua salesman</option>{salesAll.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))' }}>
          <Kpi label="Target" value={jt(tot.T)} sub={`${tot.n} toko`} />
          <Kpi label="Actual" value={jt(tot.A)} sub={tot.T ? pf(tot.A / tot.T) + ' dari target' : '-'} cls={tone(tot.T ? tot.A / tot.T : null)} hero />
          <Kpi label="Tercapai" value={`${tot.ok}/${tot.n}`} sub="toko ≥ 100%" />
          <Kpi label="Gap" value={jt(Math.max(tot.T - tot.A, 0))} sub={isCur ? `SO 2HK ${jt(tot.so)}` : 'ke target'} />
        </div>
      </Panel>
      <Panel title="PER SALESMAN">
        <div className="scroll"><table className="t"><thead><tr><th>Salesman</th><th>Toko</th><th>Target</th><th>Actual</th><th>%</th><th>Tercapai</th></tr></thead>
          <tbody>{by.map((r) => <tr key={r.s}><td className="l">{r.s}</td><td>{r.n}</td><td>{jt(r.T)}</td><td>{jt(r.A)}</td><td className={tone(r.T ? r.A / r.T : null)}>{pf(r.T ? r.A / r.T : null)}</td><td>{r.ok}/{r.n}</td></tr>)}</tbody></table></div>
      </Panel>
      <Panel title="PER TOKO" right={<span className="mut">terendah di atas</span>}>
        <div className="scroll"><table className="t"><thead><tr><th>Program</th><th className="l">Toko</th><th>Salesman</th><th>Hari</th><th>Target</th><th>Actual</th><th>%</th><th>Gap</th>{isCur && <><th>SO 2HK</th><th>Est %</th></>}<th>Ket</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.prog + r.id}><td>{r.prog === 'KEJU' ? 'Keju' : 'Bima'}</td><td className="l">{r.name}<div className="mut" style={{ fontSize: 10 }}>{r.id}</div></td><td>{r.sales}</td><td>{String(r.jks).replace('Rute Hari ', '')}</td><td>{jt(r.T)}</td><td>{jt(r.A)}</td><td className={tone(r.p)}>{pf(r.p)}</td><td>{jt(r.gap)}</td>{isCur && <><td>{jt(r.so)}</td><td className={tone(r.est)}>{pf(r.est)}</td></>}<td className="l">{r.ket}</td></tr>)}</tbody></table></div>
      </Panel>
    </div>
  );
}
