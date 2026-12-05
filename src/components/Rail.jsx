import { byRouteDay } from '../lib/calc.js';
import { Ring } from './Hero3.jsx';

const jt = (n) => (Math.abs(n) >= 1e9 ? [(n / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }), 'M'] : [(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }), 'jt']);

// panel kanan: kartu pastel progres + grafik batang per hari kunjungan
export default function Rail({ D, data, time }) {
  const t = D.total;
  const [a, au] = jt(t.act), [g, gu] = jt(t.tgt), [n, nu] = jt(t.need);
  const days = byRouteDay(data.stores);
  const max = Math.max(1, ...days.map((x) => x.act));
  const cols = ['var(--p1)', 'var(--p2)', 'var(--p3)'];
  return (
    <aside className="rail">
      <div className="hc"><Ring v={t.acv} /><span className="l">Omset tim</span><span className="v">{a}<small>{au}</small></span><span className="s">{Math.round((t.acv || 0) * 100)}% dari target {g} {gu}</span></div>
      <div className="hc"><Ring v={time.tg} /><span className="l">Timegone</span><span className="v">{Math.round(time.tg * 100)}<small>%</small></span><span className="s">hari kerja {time.hk}/{time.total} · sisa {time.sisa}</span></div>
      <div className="hc"><span className="l">Perlu per hari</span><span className="v">{n}<small>{nu}</small></span><span className="s">untuk mengejar target</span></div>
      <div className="hc rbars"><span className="l">Act per hari kunjungan</span>
        <div className="rb">{days.map((d, i) => <div key={d.day}><i style={{ height: Math.max(6, (d.act / max) * 100) + '%', background: cols[i % 3] }} /><b>{d.day.slice(0, 3)}</b></div>)}</div>
      </div>
    </aside>
  );
}
