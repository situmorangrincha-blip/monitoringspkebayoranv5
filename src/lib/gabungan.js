// Template gabungan (satu Excel untuk Arjuna + Bima): dipecah per tim, lalu setiap bagian diubah ke slot data yang sudah ada.
// Sheet: PENGATURAN, SALESMAN, TOKO, JKS, SKU, OMSET PER SKU, QTY PER SKU, OMSET SALESMAN, TARGET, DAP, ITG,
// "ITG BIMA, KEJU, SUPERCUP", MP_SALESMAN, MP_TOKO, SO, STK. Program tidak ikut (file terpisah).
import * as XLSX from 'xlsx';
import { parseMain, parseSku, parseVal, parseSkuDb, PARSERS } from './ingest.js';
import { packBlocks, parseSkuBlocks } from './skuBlocks.js';
import { grid, key, str, toNum } from './table.js';
import { parseScup } from './scup.js';
import { srcOf } from './sodo.js';

const nrm = (x) => String(x ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const MON3 = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MEI: 5, MAY: 5, JUN: 6, JUL: 7, AGU: 8, AGS: 8, AUG: 8, SEP: 9, OKT: 10, OCT: 10, NOV: 11, DES: 12, DEC: 12 };
const MON_LABEL = ['', 'JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
const MON_TITLE = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAYS = [['SENIN', '[1]SENIN', 'Senin'], ['SELASA', '[2]SELASA', 'Selasa'], ['RABU', '[3]RABU', 'Rabu'], ['KAMIS', '[4]KAMIS', 'Kamis'], ['JUMAT', '[5]JUMAT', 'Jumat'], ['SABTU', '[6]SABTU', 'Sabtu']];
export const TEAM_IDS = ['arjuna', 'bima'];
const ex = (row) => (row || []).some((v) => typeof v === 'string' && /contoh,?\s*hapus/i.test(v)); // baris contoh di template
const pad = (n) => String(n).padStart(2, '0');

// ---------- util sheet ----------
const sheetOf = (wb, name) => { const k = key(name); const n = wb.SheetNames.find((x) => key(x) === k); return n ? wb.Sheets[n] : null; };
export function isGabungan(wb) {
  const k = new Set(wb.SheetNames.map(key));
  return k.has('SALESMAN') && k.has('TOKO') && k.has('JKS') && (k.has('PENGATURAN') || k.has('PETUNJUK'));
}
// tabel: cari baris header yang memuat semua kunci wajib; kolom diakses lewat nama ternormalisasi (key)
function table(wb, name, must, from = 0, keepEx = false) {
  const ws = sheetOf(wb, name);
  if (!ws) return { rows: [], heads: [], found: false };
  const g = grid(ws, 80000);
  for (let r = from; r < Math.min(g.length, 40); r++) {
    const H = (g[r] || []).map((v) => key(v));
    if (!must.every((m) => H.includes(key(m)))) continue;
    const rows = [];
    for (let q = r + 1; q < g.length; q++) {
      const row = g[q] || [];
      if (!row.some((v) => v != null && v !== '') || (!keepEx && ex(row))) continue;
      const o = {};
      H.forEach((h, i) => { if (h && !(h in o)) o[h] = row[i] ?? null; });
      rows.push(o);
    }
    return { rows, heads: (g[r] || []).map((v) => str(v)), found: true, hr: r, g };
  }
  return { rows: [], heads: [], found: false };
}
const val = (o, ...ks) => { for (const k of ks) { const v = o[key(k)]; if (v != null && v !== '') return v; } return null; };
const pick = (o, re) => { for (const [k, v] of Object.entries(o)) if (re.test(k) && v != null && v !== '') return v; return null; };

// ---------- pengaturan & roster ----------
function readSettings(wb) {
  const t = table(wb, 'PENGATURAN', ['Pengaturan', 'Nilai']);
  const m = {};
  for (const r of t.rows) m[key(r.PENGATURAN)] = r.NILAI;
  const g = (k) => m[key(k)];
  const ym = (v) => { const s = str(v); const x = /^(\d{4})-(\d{1,2})/.exec(s); return x ? { year: +x[1], month: +x[2] } : null; };
  return {
    depo: str(g('Depo')),
    period: ym(g('Periode berjalan (YYYY-MM)')),
    ng1: ym(g('ITG Bulan 1 (YYYY-MM)')), ng2: ym(g('ITG Bulan 2 (YYYY-MM)')),
    minWs: toNum(g('Minimum CA Produktif Wholesaler (Rp)')) || 1000000,
    minRt: toNum(g('Minimum CA Produktif Retail (Rp)')) || 200000,
    sak: { arjuna: str(g('SAK Arjuna')), bima: str(g('SAK Bima')) },
  };
}
function readRoster(wb) {
  const t = table(wb, 'SALESMAN', ['Nama Salesman']);
  const teamCol = Object.keys(t.rows[0] || {}).find((k) => k.startsWith('TIM')) || 'TIM';
  const stCol = Object.keys(t.rows[0] || {}).find((k) => k.startsWith('STATUS')) || 'STATUS';
  const out = [];
  for (const r of t.rows) {
    const name = str(r.NAMASALESMAN);
    const team = key(r[teamCol]).toLowerCase();
    if (!name || !TEAM_IDS.includes(team)) continue; // YUDISTIRA dan lainnya belum punya halaman sendiri
    const st = key(r[stCol]);
    out.push({ name, team, active: st !== 'RESIGN' && st !== 'NONAKTIF' });
  }
  return out;
}
function makeResolver(roster) {
  const list = roster.map((r) => ({ ...r, n: nrm(r.name), t: nrm(r.name).split(' ') }));
  return (raw) => {
    const n = nrm(raw);
    if (!n) return null;
    const exact = list.find((x) => x.n === n);
    if (exact) return exact;
    const tk = n.split(' ');
    const c = list.filter((x) => tk.every((w) => x.t.includes(w)) || x.t.every((w) => tk.includes(w)) || x.n.startsWith(n) || n.startsWith(x.n));
    if (c.length === 1) return c[0];
    const f = list.filter((x) => x.t[0] === tk[0]);
    return f.length === 1 ? f[0] : null;
  };
}

// ---------- OLAP tiga blok yang ditumpuk (Arjuna lalu Bima, atau berdampingan) ----------
function blockGroups(wb, sheetName) {
  const ws = sheetOf(wb, sheetName);
  if (!ws) return [];
  const g = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
  const isHdr = (r) => (r || []).some((c) => str(c) === 'szName') && (r || []).some((c) => str(c) === 'SzCustId');
  const hrs = []; g.forEach((r, i) => { if (isHdr(r)) hrs.push(i); });
  const out = [];
  hrs.forEach((hr, i) => {
    const hasNum = (r) => (r || []).some((c) => typeof c === 'number');
    let start = hr;
    while (start > 0 && hr - start < 14 && !hasNum(g[start - 1])) start--;
    const end = hrs[i + 1] != null ? hrs[i + 1] : g.length;
    const sub = g.slice(start, end);
    const w = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(w, XLSX.utils.aoa_to_sheet(sub), 'G');
    const r = parseSkuBlocks(w);
    if (r && r.rows.length) out.push(r);
  });
  return out;
}
const mergeBlocks = (groups) => {
  if (!groups.length) return null;
  const m = new Map();
  for (const gp of groups) for (const r of gp.rows) {
    const k = r.id + '|' + r.sku + '|' + r.sales;
    const e = m.get(k) || { ...r, cur: 0, lm: 0, l3: 0 };
    if (m.has(k)) { e.cur += r.cur; e.lm += r.lm; e.l3 += r.l3; }
    m.set(k, e);
  }
  return { kind: groups[0].kind, periods: groups[0].periods, rows: [...m.values()] };
};

// ---------- pivot OMSET SALESMAN (boleh beberapa pivot berdampingan: bulan ini, bulan lalu, L3M) ----------
function readPivots(wb) {
  const ws = sheetOf(wb, 'OMSET SALESMAN');
  if (!ws) return [];
  const g = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
  const out = [];
  g.forEach((row, r) => {
    (row || []).forEach((c, ci) => {
      if (str(c) !== 'szName') return;
      // judul kolom principal sampai Grand Total
      const cols = [];
      for (let k = ci + 1; k < row.length; k++) { const t = str(row[k]); if (!t) break; if (/^GRAND TOTAL$/i.test(t)) break; cols.push([k, t.toUpperCase()]); }
      if (!cols.length) return;
      let period = '';
      for (let q = r - 1; q >= Math.max(0, r - 14); q--) { if (/^PERIOD/i.test(str((g[q] || [])[ci]))) { period = str((g[q] || [])[ci + 1]); break; } }
      const rows = [];
      for (let q = r + 1; q < g.length; q++) {
        const rr = g[q] || [];
        const nm = str(rr[ci]);
        if (!nm) break;
        if (/^GRAND TOTAL$/i.test(nm)) break;
        const o = {};
        for (const [k, p] of cols) { const v = rr[k]; if (typeof v === 'number') o[p] = (o[p] || 0) + v; }
        rows.push({ name: nm, v: o });
      }
      out.push({ ci, r, period, cols: cols.map((x) => x[1]), rows });
    });
  });
  // peran: bulan tunggal terbaru = bulan ini, bulan tunggal sebelumnya = bulan lalu, sisanya (Multiple / banyak bulan) = L3M
  const mk = (p) => { const m = /([A-Za-z]{3})[a-z]*\s*(\d{4})/.exec(p); return m && MON3[m[1].toUpperCase()] ? +m[2] * 12 + MON3[m[1].toUpperCase()] : null; };
  const single = out.filter((p) => mk(p.period) != null).sort((a, b) => mk(b.period) - mk(a.period));
  const multi = out.filter((p) => mk(p.period) == null);
  return { cur: single[0] || (out.length === 1 ? out[0] : null), lm: single[1] || null, l3m: multi[0] || null };
}

// ---------- pivot TARGET (blok BTI dan MILESTONE) ----------
const basePrin = (p) => String(p).toUpperCase().replace(/\s+/g, '').replace(/-(A|B)$/, ''); // GPPJ-A + GPPJ-B = GPPJ, MBR-A + MBR = MBR
function readTargets(wb) {
  const ws = sheetOf(wb, 'TARGET');
  if (!ws) return { bti: [], milestone: [] };
  const g = grid(ws, 5000);
  const res = { bti: [], milestone: [] };
  g.forEach((row, r) => {
    const a = key((row || [])[0]);
    if (a !== 'BTI' && a !== 'MILESTONE') return;
    // header: baris berikutnya yang kolom A-nya "Nama Salesman"
    let h = -1;
    for (let q = r + 1; q < Math.min(g.length, r + 4); q++) if (key((g[q] || [])[0]).startsWith('NAMA')) { h = q; break; }
    if (h < 0) return;
    const cols = [];
    (g[h] || []).forEach((c, i) => { const t = str(c); if (i > 0 && t && !/^TOTAL$/i.test(t)) cols.push([i, basePrin(t)]); });
    for (let q = h + 1; q < g.length; q++) {
      const rr = g[q] || [];
      const nm = str(rr[0]);
      if (!nm || /^TOTAL$/i.test(nm)) break;
      const o = {};
      for (const [i, p] of cols) { const v = rr[i]; if (typeof v === 'number') o[p] = (o[p] || 0) + v; }
      res[a === 'BTI' ? 'bti' : 'milestone'].push({ name: nm, v: o });
    }
  });
  return res;
}

// ---------- pembangun slot per tim ----------
const aoaWb = (sheets) => { const w = XLSX.utils.book_new(); for (const [n, a] of sheets) XLSX.utils.book_append_sheet(w, XLSX.utils.aoa_to_sheet(a), n); return w; };
const jsRoute = (list) => {
  // list: [{day, pk}] untuk satu salesman x toko. Hari sama + 1&3 dan 2&4 = mingguan.
  const d0 = list[0].day;
  const same = list.filter((x) => x.day === d0);
  const pks = new Set(same.map((x) => x.pk));
  const pk = pks.has('MINGGUAN') || (pks.has('1&3') && pks.has('2&4')) ? 'MINGGUAN' : [...pks][0];
  const d = DAYS.find((x) => x[0] === d0);
  if (!d) return { route: d0 || '', multi: list.length > same.length };
  return { route: pk === 'MINGGUAN' ? d[1] : `Rute Hari ${d[2]} Minggu ${pk}`, multi: list.length > same.length };
};

export function parseGabungan(wb, opts = {}) {
  const warn = [];
  const S = readSettings(wb);
  const roster = readRoster(wb).filter((r) => r.active);
  if (!roster.length) throw new Error('Sheet SALESMAN kosong atau kolom Tim tidak terbaca (ARJUNA / BIMA).');
  const resolve = makeResolver(roster);
  const period = S.period ? { year: S.period.year, month: S.period.month, label: `${MON_LABEL[S.period.month]} ${S.period.year}` } : null;
  if (!period) warn.push('Periode berjalan di PENGATURAN tidak terbaca (format 2026-12). Periode data diisi otomatis dari tanggal hari ini.');
  const per = period || (() => { const d = new Date(); return { year: d.getFullYear(), month: d.getMonth() + 1, label: `${MON_LABEL[d.getMonth() + 1]} ${d.getFullYear()}` }; })();

  // master toko dan JKS
  const toko = new Map();
  for (const r of table(wb, 'TOKO', ['ID Pelanggan']).rows) { const id = str(r.IDPELANGGAN); if (id) toko.set(id, r); }
  const jksT = table(wb, 'JKS', ['Salesman', 'ID Pelanggan']);
  if (!jksT.rows.length) throw new Error('Sheet JKS kosong: butuh kolom Salesman, ID Pelanggan, Hari Kunjungan.');
  const jksBy = { arjuna: new Map(), bima: new Map() }; // id|salesman -> list jadwal
  const jksMeta = {};
  let unknownJks = new Set();
  for (const r of jksT.rows) {
    const ro = resolve(r.SALESMAN);
    const id = str(r.IDPELANGGAN);
    if (!id) continue;
    if (!ro) { unknownJks.add(str(r.SALESMAN)); continue; }
    const day = (DAYS.find((d) => nrm(r.HARIKUNJUNGAN || '').includes(d[0])) || [])[0] || '';
    const pkRaw = (str(pick(r, /^PEKAN/)) + ' ' + str(r.HARIKUNJUNGAN)).toUpperCase(); // pekan bisa tertulis di kolom Hari ("Rute Hari Rabu Minggu 1&3")
    const pk = /1&3/.test(pkRaw) ? '1&3' : /2&4/.test(pkRaw) ? '2&4' : 'MINGGUAN';
    const k = id + '|' + ro.name;
    const m = jksBy[ro.team];
    if (!m.has(k)) m.set(k, { id, sales: ro.name, name: str(r.NAMATOKO) || str(toko.get(id)?.NAMATOKO) || id, list: [], pj: false, ps: false });
    const e = m.get(k);
    e.list.push({ day, pk });
    if (str(pick(r, /^PARETOJKS/)).toUpperCase() === 'Y') e.pj = true;
    if (str(pick(r, /^PARETOSAK/)).toUpperCase() === 'Y') e.ps = true;
    jksMeta[k] = true;
  }
  if (unknownJks.size) warn.push(`Nama di JKS yang tidak ada di sheet SALESMAN (dilewati): ${[...unknownJks].slice(0, 6).join(', ')}${unknownJks.size > 6 ? '...' : ''}`);

  // OLAP per SKU
  const omG = blockGroups(wb, 'OMSET PER SKU'), qtG = blockGroups(wb, 'QTY PER SKU');
  const om = mergeBlocks(omG), qt = mergeBlocks(qtG);
  if (!om) warn.push('OMSET PER SKU kosong atau format OLAP tidak terbaca: omset toko, Bulan Lalu, dan L3M per toko jadi 0.');
  if (!qt) warn.push('QTY PER SKU kosong atau format OLAP tidak terbaca: qty per SKU tidak tersedia.');

  // pivot omset salesman dan target
  const pv = readPivots(wb);
  const tg = readTargets(wb);
  if (!pv?.cur) warn.push('Pivot OMSET SALESMAN tidak ditemukan (butuh header szName diikuti kolom principal): omset per salesman jadi 0.');
  const pivNames = (pv && pv.cur ? pv.cur.rows : []).map((x) => x.name);

  // DAP (baris dengan penanda "contoh, hapus" tetap dibaca bila ID-nya ada di JKS)
  const dapT = table(wb, 'DAP', ['ID Pelanggan'], 0, true);
  const dapBy = new Map();
  const dapAct = new Map(), dapActId = new Map(); // actual per toko dari kolom Actual sheet DAP
  const jksIds = new Set(); // ID toko yang ada di JKS (semua tim)
  for (const t of TEAM_IDS) for (const e of jksBy[t].values()) jksIds.add(e.id);
  let dapMiss = 0, dapNoJks = 0, dapSample = [];
  const missBy = {};
  for (const r of dapT.rows) {
    const id = str(r.IDPELANGGAN);
    if (!id) continue;
    const marked = Object.values(r).some((v) => typeof v === 'string' && /contoh,?\s*hapus/i.test(v));
    if (marked && !jksIds.has(id)) continue;
    const ro = resolve(r.SALESMAN);
    if (!ro) { dapNoJks++; if (dapSample.length < 3) dapSample.push(str(r.SALESMAN)); continue; }
    dapBy.set(id + '|' + ro.name, r);
    const tg = pick(r, /^TARGET/);
    if (typeof tg === 'string' && tg.trim() && !/\d/.test(tg)) { dapMiss++; missBy[ro.name] = (missBy[ro.name] || 0) + 1; }
    const a = toNum(pick(r, /^ACTUAL/));
    if (Number.isFinite(a) && a !== 0) { dapAct.set(id + '|' + ro.name, a); dapActId.set(id, (dapActId.get(id) || 0) + a); }
  }
  if (dapAct.size) { const i = warn.findIndex((w) => w.startsWith('OMSET PER SKU kosong')); if (i >= 0) warn.splice(i, 1); }
  if (!dapBy.size) warn.push('Sheet DAP kosong: target per toko tidak ada, halaman DAP kosong.');
  if (dapNoJks) warn.push(`Sheet DAP: ${dapNoJks} baris dilewati karena nama salesman tidak ada di sheet SALESMAN (contoh: ${dapSample.join(', ')}).`);
  if (dapMiss) warn.push(`Sheet DAP: ${dapMiss} toko kolom Target berisi teks (mis. "Tidak ketemu") sehingga dibaca 0: ${Object.entries(missBy).map(([n, c]) => `${n.split(' ')[0]} ${c}`).join(', ')}. Cek lookup ke TARGET FIX.`);
  const dapKeys = [...dapBy.keys()];
  const noDap = [];
  for (const t of TEAM_IDS) for (const e of jksBy[t].values()) if (dapBy.size && !dapBy.has(e.id + '|' + e.sales)) noDap.push(e.sales);
  if (noDap.length) warn.push(`Sheet DAP: ${noDap.length} toko di JKS belum ada di sheet DAP (salesman + ID harus sama).`);
  // periode pivot OLAP yang ditempel di sheet DAP (bila ada)
  {
    const ws = sheetOf(wb, 'DAP');
    const g = ws ? grid(ws, 40) : [];
    for (const row of g) {
      const i = (row || []).findIndex((v) => typeof v === 'string' && /^period\s*ymwd/i.test(v.trim()));
      if (i < 0) continue;
      const m = String(row[i + 1] || '').match(/([A-Za-z]{3})[a-z]*\.?\s*(\d{4})/);
      const EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      if (m) { const mo = EN.indexOf(m[1].toLowerCase()) + 1; if (mo && (mo !== per.month || +m[2] !== per.year)) warn.push(`Pivot omset di sheet DAP periode ${String(row[i + 1]).trim()}, sedangkan periode data ${per.label}. Actual toko mengikuti pivot itu.`); }
      break;
    }
  }

  const out = { teams: {}, shared: {}, warnings: warn, summary: {}, settings: S, period: per };

  // database SKU (dipakai bersama)
  const skuT = table(wb, 'SKU', ['Kode SKU']);
  if (skuT.rows.length) {
    const aoa = [['Kode SKU', 'Nama SKU', 'Brand', 'Kategori', 'Principal', 'Harga per Dus (Rp)'], ...skuT.rows.map((r) => [r.KODESKU, r.NAMASKU, r.BRAND, r.KATEGORI, r.PRINCIPAL, pick(r, /^HARGAPERDUS/)])];
    try { out.shared.skudb = parseSkuDb(aoaWb([['SKU', aoa]]), { fileName: 'Template gabungan' }).data; } catch (e) { warn.push('Database SKU: ' + (e.message || e)); }
  }

  const nameOfId = new Map(); // untuk STK: nama toko -> id (per salesman bila perlu)
  for (const t of TEAM_IDS) for (const e of jksBy[t].values()) { const k = nrm(e.name); const a = nameOfId.get(k) || []; a.push({ id: e.id, sales: e.sales, team: t }); nameOfId.set(k, a); }
  for (const [id, r] of toko) { const k = nrm(r.NAMATOKO); const a = nameOfId.get(k) || []; if (!a.some((x) => x.id === id)) a.push({ id, sales: '', team: '' }); nameOfId.set(k, a); }

  for (const team of TEAM_IDS) {
    const members = roster.filter((r) => r.team === team);
    if (!members.length) continue;
    const slots = {};
    const info = [];
    const tw = [];
    const names = new Set(members.map((m) => m.name));
    const entries = [...jksBy[team].values()];

    // omset per toko x salesman (dari OMSET PER SKU)
    const agg = new Map(), aggId = new Map();
    for (const r of om?.rows || []) {
      const ro = resolve(r.sales);
      if (!ro || ro.team !== team) continue;
      const k = r.id + '|' + ro.name;
      const a = agg.get(k) || { act: 0, lm: 0, l3: 0 };
      a.act += r.cur; a.lm += r.lm; a.l3 += r.l3; agg.set(k, a);
      const b = aggId.get(r.id) || { act: 0, lm: 0, l3: 0, used: false };
      b.act += r.cur; b.lm += r.lm; b.l3 += r.l3; aggId.set(r.id, b);
    }

    // tanpa OMSET PER SKU: actual toko diambil dari kolom Actual sheet DAP
    let fromDap = 0;
    if (!om?.rows?.length) {
      for (const [k, a] of dapAct) {
        const [id, sales] = [k.slice(0, k.indexOf('|')), k.slice(k.indexOf('|') + 1)];
        if (!names.has(sales)) continue;
        agg.set(k, { act: a, lm: 0, l3: 0 }); fromDap++;
        const b = aggId.get(id) || { act: 0, lm: 0, l3: 0, used: false }; b.act += a; aggId.set(id, b);
      }
      if (fromDap) tw.push(`Info: omset per toko (${fromDap} toko) dibaca dari kolom Actual sheet DAP karena OMSET PER SKU kosong; bulan lalu dan L3M per toko belum ada.`);
    }

    // ---- DATA UTAMA (JKS + omset toko + target DAP) ----
    if (entries.length) {
      const hdr = ['Salesman', 'ID Pelanggan', 'Nama Pelanggan', 'Hari Kunjungan', 'Category Channel', 'CC5', 'Pareto JKS', 'Pareto SAK', 'Actual', 'Target', 'LM', 'L3M', 'Min CA'];
      const rows = [hdr];
      let multi = 0;
      const fallbackUsed = new Set();
      for (const e of entries) {
        const t = toko.get(e.id) || {};
        const r = jsRoute(e.list); if (r.multi) multi++;
        let a = agg.get(e.id + '|' + e.sales);
        if (!a && aggId.has(e.id) && !fallbackUsed.has(e.id) && !entries.some((x) => x.id === e.id && agg.has(x.id + '|' + x.sales))) { a = aggId.get(e.id); fallbackUsed.add(e.id); }
        const ch = str(t.CHANNELCC1) || str(t.CC1) || str(pick(t, /^CHANNEL/));
        const min = toNum(pick(t, /^MINCA/)) || (/WHOLESALER/i.test(ch) ? S.minWs : S.minRt);
        const dp = dapBy.get(e.id + '|' + e.sales);
        rows.push([e.sales, e.id, e.name, r.route, ch || '-', str(pick(t, /^KODEUKURAN|^CC5/)) || '-', e.pj ? 'Y' : '', e.ps ? 'Y' : '', Math.round(a?.act || 0), dp ? Math.round(toNum(pick(dp, /^TARGET/))) : 0, Math.round(a?.lm || 0), Math.round(a?.l3 || 0), min]);
      }
      if (multi) tw.push(`${multi} toko punya jadwal di hari berbeda untuk salesman yang sama; yang dipakai hanya hari pertama.`);
      const dapSheet = [['SALESMAN', 'JKS', 'ID PELANGGAN', 'NAMA PELANGGAN', 'Category Channel', 'TARGET', 'ACTUAL']];
      for (const e of entries) { const dp = dapBy.get(e.id + '|' + e.sales); if (!dp) continue; dapSheet.push([e.sales, jsRoute(e.list).route, e.id, e.name, str(pick(dp, /^CATEGORY|^CHANNEL/)), Math.round(toNum(pick(dp, /^TARGET/))), 0]); }
      const sheets = [['DATA', rows]];
      if (dapSheet.length > 1) sheets.push(['DAP TGT PER TOKO', dapSheet]);
      let d;
      try {
        d = parseMain(aoaWb(sheets), { team, fileName: 'Template gabungan', override: {}, period: per, roster: null }).data;
      } catch (e) { tw.push('Data utama: ' + (e.message || e)); }
      if (d) {
        d.depot = opts.depot || 'kebayoran';
        for (const m of members) if (!d.salesmen.includes(m.name) && (pivNames.some((x) => resolve(x)?.name === m.name) || tg.milestone.some((x) => resolve(x.name)?.name === m.name))) d.salesmen.push(m.name);
        // principal + omset per salesman dari pivot OMSET SALESMAN
        const prin = [];
        const addP = (p) => { if (p && !prin.includes(p)) prin.push(p); };
        for (const x of [...tg.milestone, ...tg.bti]) if (resolve(x.name)?.team === team) Object.keys(x.v).forEach(addP);
        const pAct = {}, extraP = {};
        for (const x of pv?.cur?.rows || []) {
          const ro = resolve(x.name);
          if (ro && ro.team !== team) continue;
          const tgt = ro ? (pAct[ro.name] ||= { total: 0 }) : (extraP[x.name] ||= { total: 0 });
          for (const [p0, v] of Object.entries(x.v)) { const p = basePrin(p0); addP(p); tgt[p] = (tgt[p] || 0) + v; tgt.total += v; }
        }
        for (const m of d.salesmen) pAct[m] ||= { total: 0 };
        // target (BTI dan milestone): baris SAK / total diabaikan, dihitung ulang
        const mkT = (list) => {
          const o = {}, extra = {};
          for (const x of list) {
            const ro = resolve(x.name);
            if (ro && ro.team !== team) continue;
            const sak = S.sak[team] && nrm(x.name).split(' ').includes(nrm(S.sak[team]).split(' ')[0]) && !ro;
            if (sak) continue; // subtotal SAK
            const t = { total: 0 };
            for (const [p, v] of Object.entries(x.v)) { t[p] = (t[p] || 0) + v; t.total += v; }
            if (ro) o[ro.name] = t; else extra[x.name] = t;
          }
          return [o, extra];
        };
        const [tm, tmE] = mkT(tg.milestone);
        const [tb, tbE] = mkT(tg.bti);
        if (!tg.milestone.length && !tg.bti.length) tw.push('Sheet TARGET tidak terbaca (butuh blok BTI / MILESTONE dengan kolom Nama Salesman).');
        d.principals = prin;
        d.pAct = pAct;
        if (Object.keys(tm).length || Object.keys(tb).length) d.targets = { milestone: Object.keys(tm).length ? tm : (d.targets?.milestone || {}), bti: Object.keys(tb).length ? tb : null };
        d.meta = { ...d.meta, hasBti: !!d.targets.bti, fromTemplate: true, pivotPeriod: pv?.cur?.period || '' };
        d.extra = { pAct: extraP, tgt: { milestone: tmE, bti: tbE } };
        if (pv?.lm || pv?.l3m) d.pActHist = { lm: pv.lm ? Object.fromEntries(pv.lm.rows.map((x) => [x.name, x.v])) : null, l3m: pv.l3m ? Object.fromEntries(pv.l3m.rows.map((x) => [x.name, x.v])) : null };
        if (pv?.cur?.period && per) { const m = /([A-Za-z]{3})[a-z]*\s*(\d{4})/.exec(pv.cur.period); if (m && MON3[m[1].toUpperCase()] && (MON3[m[1].toUpperCase()] !== per.month || +m[2] !== per.year)) tw.push(`Pivot OMSET SALESMAN membaca ${pv.cur.period}, padahal periode berjalan di PENGATURAN ${per.label}. Refresh pivot atau ubah PENGATURAN.`); }
        slots.main = d;
        info.push(['Data utama', `${d.stores.length.toLocaleString('id-ID')} toko · ${d.salesmen.length} salesman · ${prin.length} principal`]);
        const noAct = d.stores.filter((s) => s.act > 0).length;
        if (!noAct) tw.push('Belum ada omset per toko (OMSET PER SKU kosong atau salesman tidak cocok dengan JKS).');
      }
    } else tw.push('JKS tim ini kosong: data utama tidak dibuat.');

    // ---- OMSET / QTY PER SKU (blok, dipangkas ke salesman tim ini) ----
    const buildSku = (blk, kind) => {
      if (!blk) return;
      const rows = blk.rows.filter((r) => { const ro = resolve(r.sales); return ro && ro.team === team; });
      if (!rows.length) return;
      const cur = rows.filter((r) => r.cur);
      const hdr = kind === 'val' ? ['ID Pelanggan', 'Kode SKU', 'Nama SKU', 'BRAND', 'SUB BRAND', 'PRINCIPAL', 'OMSET'] : ['ID Pelanggan', 'Kode SKU', 'Nama SKU', 'BRAND', 'SUB BRAND', 'PRINCIPAL', 'QTY'];
      const aoa = [hdr, ...(cur.length ? cur : rows.slice(0, 1).map((r) => ({ ...r, cur: 0 }))).map((r) => [r.id, r.sku, r.sku, r.sub || r.prin, r.sub || '', r.prin || '', kind === 'val' ? Math.round(r.cur) : Math.round(r.cur * 100) / 100])];
      try {
        const res = (kind === 'val' ? parseVal : parseSku)(aoaWb([[kind === 'val' ? 'OMSET PER SKU' : 'QTY PER SKU', aoa]]), { fileName: 'Template gabungan' });
        res.data.blocks = packBlocks({ kind: blk.kind, periods: blk.periods, rows });
        slots[kind] = res.data;
        info.push([kind === 'val' ? 'Omset per SKU' : 'Qty per SKU', `${res.data.rows.toLocaleString('id-ID')} baris · ${res.data.subs.length} SKU · 3 blok`]);
      } catch (e) { tw.push((kind === 'val' ? 'Omset per SKU: ' : 'Qty per SKU: ') + (e.message || e)); }
    };
    buildSku(om, 'val'); buildSku(qt, 'sku');

    // ---- ITG (Arjuna: sheet ITG, tim lain: baris salesman tim itu) ----
    const itgT = table(wb, 'ITG', ['ID Pelanggan']);
    if (itgT.rows.length && S.ng1 && S.ng2) {
      const mine = itgT.rows.filter((r) => { const ro = resolve(r.SALESMAN); return ro ? ro.team === team : false; });
      if (mine.length) {
        const m1 = MON_TITLE[S.ng1.month], m2 = MON_TITLE[S.ng2.month], y1 = String(S.ng1.year).slice(2), y2 = String(S.ng2.year).slice(2);
        const aoa = [['NAMA SALESMAN', 'ID Pelanggan', 'Nama Pelanggan', 'Class', 'Target 2 Bulan', `Target ${m1} ${y1}`, `Target ${m2} ${y2}`, 'Hari Kunjungan', `Actual ${m1} ${y1}`, `Actual ${m2} ${y2}`, 'Reward Total 2 Bulan', 'Reward Sebulan']];
        for (const r of mine) {
          const ro = resolve(r.SALESMAN);
          const e = jksBy[team].get(str(r.IDPELANGGAN) + '|' + ro.name);
          const t1 = pick(r, /^TARGETBULAN1/) ?? 0, t2 = pick(r, /^TARGETBULAN2/) ?? 0;
          aoa.push([ro.name, str(r.IDPELANGGAN), str(r.NAMAPELANGGAN), str(r.CLASS), pick(r, /^TARGET2BULAN/) ?? (toNum(t1) + toNum(t2)), t1, t2, str(r.HARIKUNJUNGAN) || (e ? jsRoute(e.list).route : ''), pick(r, /^ACTUALBULAN1/), pick(r, /^ACTUALBULAN2/), pick(r, /^REWARD2BULAN|^REWARDTOTAL/), pick(r, /^REWARDSEBULAN/)]);
        }
        try { const p = PARSERS.itg(aoaWb([['ITG', aoa]]), { fileName: 'Template gabungan', override: {} }); slots.itg = p.data; info.push(['ITG', p.info.sheets[0].cols]); } catch (e) { tw.push('ITG: ' + (e.message || e)); }
      }
    }

    // ---- ITG Supercup (dari sheet "ITG BIMA, KEJU, SUPERCUP") ----
    const sc = readItgMulti(wb);
    if (sc.found) {
      const rows = sc.rows.filter((r) => /SUPERCUP|SCUP/.test(nrm(r.itg).replace(/ /g, '')));
      const mine = rows.filter((r) => { const ro = resolve(r.sales); return ro ? ro.team === team : team === 'bima'; });
      if (mine.length && S.ng1 && S.ng2) {
        try {
          const p = buildScup(mine, sc.months, S);
          slots.itgscup = p;
          info.push(['ITG Supercup', `${p.items.length} outlet · target ${p.months.map((m) => m.label).join(' + ')} (ctn)`]);
        } catch (e) { tw.push('ITG Supercup: ' + (e.message || e)); }
      }
    }

    // ---- ITG Bima / Keju (GPPJ, KEJU): dua tim melihat daftar yang sama ----
    if (sc.found) {
      const other = sc.rows.filter((r) => !/SUPERCUP|SCUP/.test(nrm(r.itg).replace(/ /g, '')));
      if (other.length) {
        const ms = [...new Set([...sc.months.t, ...sc.months.a])].sort((a, b) => a - b);
        const yr = (S.ng1 || per).year;
        slots.itgbk = {
          fileName: 'Template gabungan', uploadedAt: new Date().toISOString(), year: yr, cur: per.month,
          months: ms.map((m) => ({ m, label: MON_TITLE[m] })),
          items: other.map((r) => { const ro = resolve(r.sales); return { prog: /KEJU/.test(nrm(r.itg)) ? 'KEJU' : 'GPPJ', sales: ro ? ro.name : r.sales, jks: r.jks, id: r.id, name: r.name, q: r.q, t: r.t, a: r.a, so: r.so, ket: r.ket }; }),
        };
        info.push(['ITG Bima / Keju', `${other.length} toko (GPPJ ${other.filter((r) => !/KEJU/.test(nrm(r.itg))).length}, Keju ${other.filter((r) => /KEJU/.test(nrm(r.itg))).length})`]);
      }
    }

    // ---- Market Productivity ----
    const mk = buildMarket(wb, resolve, team, jksBy[team]);
    if (mk) { slots.market = mk; info.push(['Market Productivity', `EC/AC ${mk.salesman.length} salesman · GreenStore ${mk.gs.stores.length} toko · MSS ${mk.mss.stores.length} toko`]); }

    // ---- SO-DO ----
    const sd = buildSodo(wb, resolve, team, nameOfId);
    if (sd) { slots.sodo = sd; info.push(['SO-DO', `${sd.so.length} baris SO · ${sd.stk.length} baris STK`]); }

    out.teams[team] = { slots, info, warnings: tw, members: [...names] };
  }
  return out;
}

// ---------- ITG BIMA, KEJU, SUPERCUP ----------
function readItgMulti(wb) {
  const n = wb.SheetNames.find((x) => /ITG/.test(key(x)) && /(BIMA|KEJU|SUPERCUP)/.test(key(x)));
  if (!n) return { found: false };
  const g = grid(wb.Sheets[n], 20000);
  const hr = g.findIndex((r, i) => i < 15 && (r || []).some((v) => key(v) === 'IDPELANGGAN') && (r || []).some((v) => key(v) === 'ITG'));
  if (hr < 0) return { found: false };
  const H = g[hr].map((v) => str(v));
  const I = (...ks) => H.findIndex((h) => ks.includes(key(h)));
  const iItg = I('ITG'), iS = I('SALESMAN'), iId = I('IDPELANGGAN'), iNm = I('NAMAPELANGGAN'), iQ = I('TARGETQ4', 'TARGETQUARTAL'), iJ = I('JKS'), iSo = I('SO2HK'), iKet = I('KET');
  const tc = {}, ac = {};
  H.forEach((h, i) => {
    let m = /^TARGET\s+([A-Za-z]{3})/i.exec(h); if (m && MON3[m[1].toUpperCase()]) tc[MON3[m[1].toUpperCase()]] = i;
    m = /^ACT(?:UAL)?\s+([A-Za-z]{3})/i.exec(h); if (m && MON3[m[1].toUpperCase()]) ac[MON3[m[1].toUpperCase()]] = i;
  });
  const rows = [];
  for (let r = hr + 1; r < g.length; r++) {
    const row = g[r] || [];
    const id = str(row[iId]);
    if (!id || !/\d/.test(id) || ex(row)) continue;
    const t = {}, a = {};
    for (const [m, i] of Object.entries(tc)) t[m] = toNum(row[i]);
    for (const [m, i] of Object.entries(ac)) a[m] = toNum(row[i]);
    rows.push({ itg: str(row[iItg]), sales: str(row[iS]), jks: iJ >= 0 ? str(row[iJ]) : '', id, name: str(row[iNm]), q: iQ >= 0 ? toNum(row[iQ]) : 0, t, a, so: iSo >= 0 ? toNum(row[iSo]) : 0, ket: iKet >= 0 ? str(row[iKet]) : '' });
  }
  return { found: true, rows, months: { t: Object.keys(tc).map(Number), a: Object.keys(ac).map(Number) } };
}
function buildScup(rows, months, S) {
  const k1 = S.ng1.month, k2 = S.ng2.month;
  const histM = months.a.filter((m) => m < k1).sort((a, b) => a - b); // riwayat = actual bulan sebelum kontrak
  const y = S.ng1.year;
  const head = ['Id Pelanggan', 'Nama Pelanggan', ...histM.map((m) => `${y}-${pad(m)}-01`), 'Total', MON_TITLE[k1], MON_TITLE[k2]];
  const grp = ['INFORMASI OUTLET', '', ...histM.map((m, i) => (i === 0 ? 'ACTUAL' : '')), 'TARGET', '', ''];
  const aoa = [grp, head, ...rows.map((r) => [r.id, r.name, ...histM.map((m) => r.a[m] || 0), r.q || (r.t[k1] || 0) + (r.t[k2] || 0), r.t[k1] || 0, r.t[k2] || 0])];
  return { ...parseScup(aoaWb([['SCUP', aoa]]), { fileName: 'Template gabungan', year: y }), uploadedAt: new Date().toISOString() };
}

// ---------- Market Productivity ----------
function buildMarket(wb, resolve, team, jks) {
  const ms = table(wb, 'MP_SALESMAN', ['Salesman']);
  const mt = table(wb, 'MP_TOKO', ['ID Pelanggan']);
  const mine = ms.rows.filter((r) => resolve(r.SALESMAN)?.team === team);
  if (!mine.length && !mt.rows.length) return null;
  const out = { period: '', salesman: [], ecDaily: null, acDaily: null, gs: { sales: [], stores: [] }, mss: { sales: [], stores: [] }, picos: [], warnings: ['Dari template gabungan: EC/AC harian tidak tersedia.'], periods: [] };
  for (const r of mine) {
    const nm = resolve(r.SALESMAN).name;
    out.salesman.push({ name: nm, ecT: toNum(r.ECTARGET), ecA: toNum(r.ECACTUAL), acT: toNum(r.ACTARGET), acA: toNum(r.ACACTUAL) });
    out.gs.sales.push({ name: nm, gs: toNum(r.GREENSTOREACTUAL) });
    out.mss.sales.push({ name: nm, act: toNum(r.MSSACTUAL), tgt: toNum(r.MSSTARGET) });
    if (r.PICOSACTUAL != null && r.PICOSACTUAL !== '') out.picos.push({ name: nm, avg: toNum(r.PICOSACTUAL) });
  }
  const saleOf = new Map(); for (const e of jks.values()) if (!saleOf.has(e.id)) saleOf.set(e.id, { sales: e.sales, name: e.name });
  for (const r of mt.rows) {
    const id = str(r.IDPELANGGAN); const s = saleOf.get(id);
    if (!s) continue;
    out.gs.stores.push({ sales: s.sales, id, name: s.name, gs: toNum(pick(r, /^GREENSTORE/)) });
    out.mss.stores.push({ sales: s.sales, id, name: s.name, act: toNum(pick(r, /^MSS/)), tgt: 1 });
  }
  return { ...out, uploadedAt: new Date().toISOString(), fileName: 'Template gabungan' };
}

// ---------- SO / STK ----------
const dateOf = (v) => {
  if (v instanceof Date) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  if (typeof v === 'number' && v > 30000) { const d = new Date(Math.round((v - 25569) * 86400000) + 12 * 3600000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
  const m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? '')); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const m2 = /(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/.exec(String(v ?? '')); return m2 ? `${m2[3]}-${pad(m2[2])}-${pad(m2[1])}` : '';
};
function buildSodo(wb, resolve, team, nameOfId) {
  const so = table(wb, 'SO', ['No. Sales Order']);
  const stk = table(wb, 'STK', ['NAMA PELANGGAN']);
  const outSo = [], outStk = [];
  for (const r of so.rows) {
    const ro = resolve(r.NAMASALESMAN);
    if (!ro || ro.team !== team) continue;
    const no = str(r.NOSALESORDER); if (!no) continue;
    outSo.push({ no, date: dateOf(r.TGLPESAN), sales: ro.name, id: str(r.IDPELANGGAN), name: str(r.NAMAPELANGGAN), amt: Math.round(toNum(r.JUMLAHSISA)), qty: toNum(r.KUANTITISISA), src: srcOf(no) });
  }
  for (const r of stk.rows) {
    const ro = resolve(r.SALES);
    if (ro && ro.team !== team) continue;
    const nm = str(r.NAMAPELANGGAN); if (!nm) continue;
    const c = nameOfId.get(nrm(nm)) || [];
    const hit = (ro && c.find((x) => x.sales === ro.name)) || (c.length === 1 ? c[0] : null) || c.find((x) => x.team === team);
    if (!hit && !ro) continue;
    const idHit = hit?.id || '';
    outStk.push({ id: idHit, name: nm, sales: ro?.name || str(r.SALES), faktur: '', nilai: Math.round(toNum(pick(r, /^SUMOFNILAIFAKTUR|^NILAIFAKTUR/))), status: '', date: dateOf(r.TANGGALSTKYYYYMMDD) || dateOf(pick(r, /^TANGGAL/)) });
  }
  if (!outSo.length && !outStk.length) return null;
  return { so: outSo, stk: outStk.filter((x) => x.date), reasons: {}, targets: {} };
}
