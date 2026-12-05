// Tema warna: satu warna utama + tiga warna pastel kartu (p1, p2, p3). Mode terang/gelap lewat atribut data-mode.
const hex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (a) => `rgb(${a.join(',')})`;
// bawaan = palet referensi (hitam, lime, pink-lilac, oranye)
export const DEFAULT_PAL = { primary: '#14141c', p: ['#cbd85a', '#ebb1e8', '#ff6a22'] };
export const PRESETS = [
  { id: 'projector', name: 'Lime, lilac, oranye', hex: '#14141c', p: ['#cbd85a', '#ebb1e8', '#ff6a22'] },
  { id: 'lilac', name: 'Ungu pastel', hex: '#7c6bd6', p: ['#d9d0f7', '#f3c6e8', '#ffb98a'] },
  { id: 'blue', name: 'Biru', hex: '#3b82d6', p: ['#cfe3fa', '#d6f0e6', '#ffe0a8'] },
  { id: 'sage', name: 'Hijau sage', hex: '#4f9a7f', p: ['#cfe8da', '#f6e7b6', '#f4c6b5'] },
  { id: 'rose', name: 'Mawar', hex: '#d0638b', p: ['#f6cfdd', '#e6d7f6', '#ffd6a5'] },
  { id: 'amber', name: 'Amber', hex: '#d9852a', p: ['#fde2b3', '#d8ecd0', '#e6d4f4'] },
  { id: 'slate', name: 'Slate', hex: '#4b5b7a', p: ['#d5dcec', '#e9e2f5', '#f7e3c2'] },
];
// c = warna utama (hex), pal = tiga warna pastel (opsional; kalau kosong diturunkan dari warna utama)
export function themeVars(h, pal) {
  const c = hex(h);
  if (!c) return undefined;
  const p = (pal && pal.length === 3 ? pal : [css(mix(c, [255, 255, 255], 0.7)), css(mix(c, [235, 177, 232], 0.55)), css(mix(c, [255, 140, 70], 0.55))]);
  return {
    '--ac': css(c), '--ac-d': css(mix(c, [20, 20, 40], 0.3)),
    '--ac-soft': css(mix(c, [255, 255, 255], 0.9)), '--ac-line': css(mix(c, [255, 255, 255], 0.72)),
    '--p1': p[0], '--p2': p[1], '--p3': p[2],
    '--on-ac': (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 > 0.62 ? '#14141c' : '#ffffff',
  };
}
export const palOf = (h) => PRESETS.find((x) => x.hex === h)?.p;
