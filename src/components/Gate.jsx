import { useEffect, useState } from 'react';
import { DEPOTS, TEAMS, depotLabel } from '../lib/store.js';
import ThemeMenu from './ThemeMenu.jsx';

const Head = ({ title, sub }) => (
  <div className="home-head">
    <h1>{title}</h1>
    {sub && <p>{sub}</p>}
    <div className="ribbon"><i /><i /><i /></div>
  </div>
);

export function DepotPick({ onPick }) {
  return (
    <div className="home phase">
      <Head title={<>Sales <span>Monitor</span></>} sub="Pilih depo" />
      <div className="depots">
        {DEPOTS.map((d) => (
          <button key={d.id} className={'depot ' + d.id} onClick={() => onPick(d.id)}>
            <span className="disc">{d.id === 'kapuk' ? 'K' : 'KB'}</span>
            <b>{d.short}</b>
            <small>{d.id === 'kapuk' ? 'Depo Kapuk' : 'SP Kebayoran'}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

// kartu section: Monitoring Sales aktif; Rute dan Audit membuka project Vercel; sisanya menyusul
export const SECTIONS = [
  { id: 'monitor', n: '01', title: 'Monitoring Sales', desc: 'Jelajah, DAP, Rapot, Performa, dan Pareto per tim.', live: true },
  { id: 'itg', n: '02', title: 'ITG', desc: 'Target 2 bulan per toko, achievement, dan kontrak.', live: true },
  { id: 'program', n: '03', title: 'Program', desc: 'Katalog program, toko peserta, dan program per toko.', live: true },
  { id: 'sodo', n: '04', title: 'Monitoring SO-DO', desc: 'SO vs STK, alasan belum terkirim, dan rekap.', live: true },
  { id: 'market', n: '05', title: 'Market Productivity', desc: 'EC, AC, GreenStore, MSS, dan PICOS per salesman dan toko.', live: true },
  { id: 'skurank', n: '06', title: 'Ranking SKU', desc: 'Peringkat SKU per salesman, channel, atau outlet dari omset dan qty.', live: true },
  { id: 'gery', n: '07', title: 'Discuss with GERY', desc: 'Pemandu data 3D: GERY menjelaskan angka tim lu dan memberi saran.', live: true, badge: 'baru' },
  { id: 'rute', n: '08', title: 'Rute Kunjungan', desc: 'Peta dan penyusun rute kunjungan salesman.', url: 'https://mapsnyrinchamilenio.vercel.app/' },
  { id: 'audit', n: '09', title: 'Audit Rute', desc: 'Temuan kejanggalan dari Report Route Feedback.', url: 'https://rutefeedback.vercel.app/' },
];

const ICON = { monitor: '📊', itg: '🎯', program: '🏷️', sodo: '🚚', market: '🛒', skurank: '🏆', gery: '🤖', rute: '🗺️', audit: '🔎' };
function Clock() {
  const [t, setT] = useState(() => new Date());
  useEffect(() => { const i = setInterval(() => setT(new Date()), 1000); return () => clearInterval(i); }, []);
  const p = (n) => String(n).padStart(2, '0');
  return (
    <div className="hc"><span className="l">Sekarang</span><span className="v" style={{ fontSize: 34 }}>{p(t.getHours())}:{p(t.getMinutes())}<small>:{p(t.getSeconds())}</small></span><span className="s">{t.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
  );
}
const hello = () => { const h = new Date().getHours(); return 'Selamat ' + (h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 19 ? 'sore' : 'malam'); };

// beranda: dashboard (sidebar section, kartu section pastel, panel kanan jam dan akses cepat)
export function SectionPick({ depot, onPick, onUpload, onLogout, look, setLook }) {
  const live = SECTIONS;
  const open = (s) => (s.url ? window.open(s.url, '_blank', 'noopener') : onPick(s.id, s.title));
  return (
    <>
      <aside className="side">
        <div className="logo"><i>KB</i><div><b>Sales Monitor</b><small>{depotLabel(depot)}</small></div></div>
        <nav className="nav" aria-label="Section">
          <div className="navhead">Section</div>
          {live.map((s, i) => <button key={s.id} className={'btn' + (i === 0 ? ' on' : '')} disabled={!!s.soon} onClick={() => open(s)}>{ICON[s.id] || '•'} {s.title}{s.url ? ' ↗' : ''}</button>)}
        </nav>
        <div className="sidefoot">
          {setLook && <ThemeMenu look={look} setLook={setLook} />}
          {onLogout && <button className="btn sm" onClick={onLogout}>Keluar</button>}
        </div>
      </aside>
      <div className="main-col">
        <header className="top">
          <div className="greet"><h1>{hello()}</h1><p>{depotLabel(depot)} · pilih section untuk mulai</p></div>
          {onUpload && <button className="btn coin sm" onClick={onUpload}>⬆ Upload template gabungan</button>}
        </header>
        <div className="secgrid home3">
          {SECTIONS.map((s) => (
            <button key={s.id} className={'sec' + (s.id === 'gery' ? ' gery' : '')} disabled={!!s.soon} onClick={() => open(s)}>
              {s.url && <span className="secbadge ext">buka ↗</span>}
              {s.soon && <span className="secbadge">segera</span>}
              {s.badge && <span className="secbadge">{s.badge}</span>}
              <div className="secico">{ICON[s.id] || '•'}</div>
              <div className="sectitle">{s.title}</div>
              <div className="secdesc">{s.desc}</div>
            </button>
          ))}
        </div>
      </div>
      <aside className="rail">
        <Clock />
        <div className="hc"><span className="l">Akses cepat</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{onUpload && <button className="btn sm" onClick={onUpload}>Upload data</button>}<button className="btn sm" onClick={() => onPick('monitor')}>Monitoring</button><button className="btn sm" onClick={() => onPick('sodo')}>SO-DO</button></div>
        </div>
      </aside>
    </>
  );
}

export function TeamPick({ depot, onPick, onBack, section = 'Monitoring Sales' }) {
  return (
    <div className="home phase" data-depot={depot}>
      <Head title="Pilih tim" sub={depotLabel(depot) + ' · ' + section} />
      <div className="depots">
        {TEAMS.map((t) => (
          <button key={t.id} className={'depot ' + depot} onClick={() => onPick(t.id)}>
            <span className="disc">{t.label[0]}</span>
            <b>{t.label}</b>
            <small>{t.desc}</small>
          </button>
        ))}
      </div>
      <div className="back"><button className="btn ghost" onClick={onBack}>← Kembali</button></div>
    </div>
  );
}
