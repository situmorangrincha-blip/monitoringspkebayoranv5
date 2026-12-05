// Tiga kartu pastel ringkasan tim: omset, target, dan kebutuhan per hari.
const jt = (n) => (Math.abs(n) >= 1e9 ? [(n / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }), 'M'] : [(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }), 'jt']);
export const greeting = () => { const h = new Date().getHours(); return 'Selamat ' + (h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 19 ? 'sore' : 'malam'); };

export function Ring({ v, color = 'currentColor' }) {
  const p = Math.max(0, Math.min(1, v || 0)), r = 18, c = 2 * Math.PI * r;
  return (
    <svg className="rg" viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r={r} fill="none" stroke={color} strokeOpacity=".22" strokeWidth="5" />
      <circle cx="22" cy="22" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 22 22)" />
    </svg>
  );
}

export default function Hero3({ D, time }) {
  const t = D.total;
  const [a, au] = jt(t.act), [g, gu] = jt(t.tgt), [n, nu] = jt(t.need);
  const ahead = t.acv >= time.tg;
  return (
    <div className="hero3">
      <div className="hc"><Ring v={t.acv} /><span className="l">Omset tim</span><span className="v">{a}<small>{au}</small></span><span className="s">{Math.round((t.acv || 0) * 100)}% dari target · timegone {Math.round(time.tg * 100)}%</span></div>
      <div className="hc"><Ring v={time.tg} /><span className="l">Target</span><span className="v">{g}<small>{gu}</small></span><span className="s">{ahead ? 'Di atas' : 'Di bawah'} timegone · gap {t.gap >= 0 ? '+' : '-'}{jt(Math.abs(t.gap)).join(' ')}</span></div>
      <div className="hc"><span className="l">Perlu per hari</span><span className="v">{n}<small>{nu}</small></span><span className="s">sisa {time.sisa} hari kerja</span></div>
    </div>
  );
}
