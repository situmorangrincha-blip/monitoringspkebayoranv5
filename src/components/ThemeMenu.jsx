import { useEffect, useRef, useState } from 'react';
import { PRESETS } from '../lib/theme.js';
import ViewPrefs from './ViewPrefs.jsx';

// Menu tampilan: mode terang/gelap, warna (palet bawaan atau bebas), font, ukuran huruf, satuan angka
export default function ThemeMenu({ look, setLook }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const f = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', f); document.addEventListener('touchstart', f);
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('touchstart', f); };
  }, [open]);
  const dark = look.mode === 'dark';
  return (
    <div className="tm" ref={ref}>
      <button className="btn sm" onClick={() => setOpen(!open)}>🎨 Tampilan</button>
      {open && (
        <div className="tm-pop">
          <div>
            <h4>Mode</h4>
            <div className="seg"><button className={!dark ? 'on' : ''} onClick={() => setLook({ mode: 'light' })}>☀ Terang</button><button className={dark ? 'on' : ''} onClick={() => setLook({ mode: 'dark' })}>☾ Gelap</button></div>
          </div>
          <div>
            <h4>Warna</h4>
            <div className="tm-sw">
              {PRESETS.map((p) => (
                <button key={p.id} className={look.color === p.hex || (!look.color && p.id === 'projector') ? 'on' : ''} title={p.name} aria-label={p.name}
                  style={{ background: `conic-gradient(${p.hex} 0 25%, ${p.p[0]} 0 50%, ${p.p[1]} 0 75%, ${p.p[2]} 0)` }}
                  onClick={() => setLook({ color: p.id === 'projector' ? null : p.hex })} />
              ))}
              <label title="Warna bebas">+<input type="color" value={look.color || '#7c6bd6'} onChange={(e) => setLook({ color: e.target.value })} /></label>
            </div>
          </div>
          <div>
            <h4>Font, ukuran, satuan</h4>
            <ViewPrefs />
          </div>
        </div>
      )}
    </div>
  );
}
