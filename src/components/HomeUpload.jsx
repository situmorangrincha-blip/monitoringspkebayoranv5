import { useState } from 'react';
import { Panel } from './ui.jsx';
import GabunganUpload from './GabunganUpload.jsx';

// Upload template gabungan dari beranda (sebelum pilih tim): Arjuna dan Bima tersimpan sekaligus.
export default function HomeUpload({ depot, storeMode, onClose }) {
  const [done, setDone] = useState(false);
  return (
    <div className="veil" onClick={onClose}>
      <div className="modal" style={{ width: 'min(1040px, 100%)' }} onClick={(e) => e.stopPropagation()}>
        <Panel title="UPLOAD TEMPLATE GABUNGAN" right={<button className="btn sm" onClick={onClose}>Tutup</button>}>
          {done && <div className="ok" style={{ marginBottom: 8 }}>Tersimpan. Pilih section dan tim untuk melihat datanya.</div>}
          <GabunganUpload depot={depot} team={null} storeMode={storeMode} onBatch={() => setDone(true)} />
        </Panel>
      </div>
    </div>
  );
}
