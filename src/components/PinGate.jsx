import { useEffect, useState } from 'react';
import { checkPin } from '../lib/store.js';

// PIN masuk (dicek di server). Muncul sebelum beranda; tersimpan selama tab terbuka.
export default function PinGate({ onOk }) {
  const [v, setV] = useState('');
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const MAX = 8;

  async function submit(pin) {
    if (busy || pin.length < 4) return;
    setBusy(true); setMsg('');
    const r = await checkPin(pin);
    setBusy(false);
    if (r === true) { onOk(); return; }
    setBad(true); setMsg(r === false ? 'PIN salah' : String(r));
    setTimeout(() => { setBad(false); setV(''); }, 450);
  }
  const press = (d) => { if (busy) return; const n = (v + d).slice(0, MAX); setV(n); setMsg(''); };
  useEffect(() => {
    const k = (e) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') setV((x) => x.slice(0, -1));
      else if (e.key === 'Enter') submit(v);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return (
    <div className="pin phase">
      <div className="logo3">KB</div>
      <h1>Sales Monitor</h1>
      <p>Masukkan PIN untuk masuk</p>
      <div className={'dots' + (bad ? ' bad' : '')}>{Array.from({ length: Math.max(4, v.length) }).map((_, i) => <i key={i} className={i < v.length ? 'on' : ''} />)}</div>
      <div className="pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} onClick={() => press(d)}>{d}</button>)}
        <button className="fn" onClick={() => setV('')}>Hapus</button>
        <button onClick={() => press('0')}>0</button>
        <button className="fn" onClick={() => submit(v)} disabled={v.length < 4 || busy}>{busy ? '...' : 'Masuk'}</button>
      </div>
      <div className="mut" style={{ marginTop: 14, minHeight: 18, color: bad ? '#d9534f' : undefined }}>{msg || 'Tekan Masuk, atau Enter di keyboard'}</div>
    </div>
  );
}
