// Ortak rapor bileşenleri: tarih aralığı seçici, dışa aktarma menüsü, raporun ekrandaki görünümü (gösterge, grafik, tablo).
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, CalendarRange, Download, FileSpreadsheet, FileText, FileType2, Image as ResimIkon, Printer, Share2, Sheet } from 'lucide-react';
import { AcilirMenu, useBildir } from './katman';
import { Dugme, Giris, sinif } from './temel';
import { useEkran } from './ekran';
import { hucreMetni, sonGunler, gunStr, aralikMetni, type Aralik, type Rapor, type RaporGrafik, type RaporTablo } from '@/lib/rapor';
import type { Bicim } from '@/lib/disaAktar';

// ── Tarih aralığı: hazır seçenekler, serbest gün sayısı ve başlangıç–bitiş tarihi
const HAZIR: { id: string; ad: string; f: () => Aralik }[] = [
  { id: 'bugun', ad: 'Bugün', f: () => sonGunler(1) },
  { id: '7', ad: 'Son 7 gün', f: () => sonGunler(7) },
  { id: '30', ad: 'Son 30 gün', f: () => sonGunler(30) },
  { id: 'buay', ad: 'Bu ay', f: () => { const d = new Date(); return { bas: gunStr(new Date(d.getFullYear(), d.getMonth(), 1)), son: gunStr(d) }; } },
  { id: 'gecenay', ad: 'Geçen ay', f: () => { const d = new Date(); return { bas: gunStr(new Date(d.getFullYear(), d.getMonth() - 1, 1)), son: gunStr(new Date(d.getFullYear(), d.getMonth(), 0)) }; } },
  { id: '90', ad: 'Son 3 ay', f: () => sonGunler(90) },
  { id: 'buyil', ad: 'Bu yıl', f: () => { const d = new Date(); return { bas: `${d.getFullYear()}-01-01`, son: gunStr(d) }; } },
  { id: 'gecenyil', ad: 'Geçen yıl', f: () => { const y = new Date().getFullYear() - 1; return { bas: `${y}-01-01`, son: `${y}-12-31` }; } }
];
export const varsayilanAralik = () => sonGunler(30);
export function TarihAraligi({ deger, degis, etiket = 'Dönem' }: { deger: Aralik; degis: (a: Aralik) => void; etiket?: string }) {
  const [gun, setGun] = useState('');
  const secili = HAZIR.find(h => { const a = h.f(); return a.bas === deger.bas && a.son === deger.son; })?.id;
  return (
    <div className="tarih-araligi" role="group" aria-label={etiket}>
      <span className="tarih-araligi__ad"><CalendarRange aria-hidden />{etiket}</span>
      <div className="tarih-araligi__hazir">
        {HAZIR.map(h => <button key={h.id} type="button" className="cip" aria-pressed={secili === h.id} onClick={() => degis(h.f())}>{h.ad}</button>)}
      </div>
      <div className="tarih-araligi__ozel">
        <label className="tarih-araligi__gun">Son<Giris type="number" min={1} max={3650} inputMode="numeric" value={gun} placeholder="45" aria-label="Son kaç gün"
          onChange={e => { setGun(e.target.value); const n = parseInt(e.target.value, 10); if (n > 0 && n <= 3650) degis(sonGunler(n)); }} />gün</label>
        <label>Başlangıç<Giris type="date" value={deger.bas} max={deger.son} aria-label="Başlangıç tarihi" onChange={e => e.target.value && degis({ ...deger, bas: e.target.value })} /></label>
        <label>Bitiş<Giris type="date" value={deger.son} min={deger.bas} aria-label="Bitiş tarihi" onChange={e => e.target.value && degis({ ...deger, son: e.target.value })} /></label>
      </div>
      <span className="tarih-araligi__ozet">{aralikMetni(deger)}</span>
    </div>
  );
}

// ── Dışa aktarma menüsü: bütün ekranlarda aynı
export function DisaAktarDugmesi({ rapor, boy, etiket = 'Dışa aktar', devreDisi, ayrinti }: { rapor: () => Rapor; boy?: 'kucuk'; etiket?: string; devreDisi?: boolean; /** Raporlar sayfasındaki ilgili rapora giden adres */ ayrinti?: string }) {
  const bildir = useBildir();
  const git = useNavigate();
  const { telefon } = useEkran();
  const [calisiyor, setCalisiyor] = useState(false);
  const yap = async (b: Bicim, paylasim = false) => {
    setCalisiyor(true);
    try {
      const r = rapor();
      const m = await import('@/lib/disaAktar');
      if (paylasim) await m.paylas(r, b as Exclude<Bicim, 'yazdir'>);
      else if (!(await m.disaAktar(r, b))) bildir({ ton: 'uyari', metin: 'Tarayıcı yeni pencereyi engelledi. Açılır pencerelere izin verip yeniden deneyin.' });
      else if (b !== 'yazdir') bildir({ ton: 'ok', metin: `${r.baslik}: ${({ xlsx: 'Excel', docx: 'Word', pdf: 'PDF', jpeg: 'resim', csv: 'CSV' } as Record<string, string>)[b]} dosyası indirildi.` });
    } catch (e) { bildir({ ton: 'tehlike', metin: `Dosya hazırlanamadı: ${e instanceof Error ? e.message : String(e)}` }); }
    finally { setCalisiyor(false); }
  };
  const paylasVar = typeof navigator !== 'undefined' && 'share' in navigator;
  return (
    <AcilirMenu sag ogeler={[
      { baslik: 'Dosya olarak indir' },
      { ad: 'Excel (.xlsx)', ikon: <FileSpreadsheet />, tik: () => yap('xlsx') },
      { ad: 'Word (.docx)', ikon: <FileText />, tik: () => yap('docx') },
      { ad: 'PDF', ikon: <FileType2 />, tik: () => yap('pdf') },
      { ad: 'Resim (JPEG)', ikon: <ResimIkon />, tik: () => yap('jpeg') },
      { ad: 'CSV (düz tablo)', ikon: <Sheet />, tik: () => yap('csv') },
      'ayrac',
      { ad: 'Yazdır', ikon: <Printer />, tik: () => yap('yazdir') },
      ...(paylasVar && telefon ? [{ ad: 'PDF olarak paylaş', ikon: <Share2 />, tik: () => yap('pdf', true) }] : []),
      ...(ayrinti ? ['ayrac' as const, { ad: 'Grafikli ayrıntılı rapor', ikon: <BarChart3 />, tik: () => git(ayrinti) }] : [])
    ]} tetik={(ac, acik) => <Dugme boy={boy} ikon={<Download />} onClick={ac} aria-expanded={acik} aria-haspopup="menu" yukleniyor={calisiyor} disabled={devreDisi}>{etiket}</Dugme>} />
  );
}

// ── Ekranda grafik (SVG, imleçle değer gösterir; ekran okuyucu için tablo karşılığı)
const SR = (i: number) => `var(--s${(i % 8) + 1})`;
const sy = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: Number.isInteger(v) ? 0 : 1 });
function guzelUst(m: number) { if (m <= 0) return 1; const us = Math.pow(10, Math.floor(Math.log10(m))); const k = m / us; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 5 ? 5 : 10) * us; }
function useGenislik(varsayilan = 640) {
  const [en, setEn] = useState(varsayilan);
  const ref = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ol = () => setEn(Math.max(280, Math.round(el.clientWidth)));
    ol(); const ro = new ResizeObserver(ol); ro.observe(el); return () => ro.disconnect();
  }, []);
  return [ref, en] as const;
}
export function RaporGrafikGorunum({ g }: { g: RaporGrafik }) {
  const [ust, setUst] = useState<number | null>(null);
  const [kapRef, en] = useGenislik();
  const bos = !g.etiketler.length || g.seriler.every(s => s.degerler.every(v => !v));
  const erisim = <table className="gizli-erisim"><caption>{g.baslik}</caption><thead><tr><th />{g.seriler.map(s => <th key={s.ad}>{s.ad}</th>)}</tr></thead><tbody>{g.etiketler.map((e, i) => <tr key={i}><th>{e}</th>{g.seriler.map(s => <td key={s.ad}>{s.degerler[i]}</td>)}</tr>)}</tbody></table>;
  let govde: ReactNode;
  if (bos) govde = <p className="rapor-grafik__bos">Bu dönemde kayıt yok.</p>;
  else if (g.tur === 'halka' || g.tur === 'yatay') {
    const d = g.etiketler.map((e, i) => ({ e, v: g.seriler[0].degerler[i] || 0 }));
    const top = d.reduce((a, x) => a + x.v, 0) || 1, max = Math.max(...d.map(x => x.v)) || 1;
    if (g.tur === 'yatay') govde = (
      <div className="rapor-yatay">{d.map((x, i) => (
        <div key={i} className="rapor-yatay__satir" onMouseEnter={() => setUst(i)} onMouseLeave={() => setUst(null)}>
          <span className="ad" title={x.e}>{x.e}</span><span className="ray"><span style={{ width: `${(x.v / max) * 100}%`, background: SR(0) }} /></span><span className="sayi">{sy(x.v)}{g.birim || ''}</span>
        </div>))}</div>);
    else {
      const r = 15.9155, c = 2 * Math.PI * r; let bas = 0;
      govde = (
        <div className="rapor-halka">
          <div className="rapor-halka__cember">
            <svg viewBox="0 0 42 42" role="img" aria-label={g.baslik}>
              <circle cx="21" cy="21" r={r} fill="none" stroke="var(--bg-sunken)" strokeWidth="6" />
              {d.map((x, i) => { const uz = (x.v / top) * c; const el = <circle key={i} cx="21" cy="21" r={r} fill="none" stroke={SR(i)} strokeWidth={ust === i ? 7.2 : 6} strokeDasharray={`${Math.max(0, uz - .35)} ${c - Math.max(0, uz - .35)}`} strokeDashoffset={-bas + c / 4} onMouseEnter={() => setUst(i)} onMouseLeave={() => setUst(null)} />; bas += uz; return el; })}
            </svg>
            <div className="rapor-halka__merkez"><b className="sayi">{sy(ust != null ? d[ust].v : top)}</b><span>{ust != null ? d[ust].e : 'toplam'}</span></div>
          </div>
          <ul className="lejant">{d.map((x, i) => <li key={i} onMouseEnter={() => setUst(i)} onMouseLeave={() => setUst(null)}><span className="renk" style={{ background: SR(i) }} />{x.e}<span className="sayi">{sy(x.v)}{g.birim || ''}</span><span className="oran">%{Math.round((x.v / top) * 100)}</span></li>)}</ul>
        </div>);
    }
  } else {
    const G = en, Y = 230, p = { l: 40, r: 8, t: 10, b: 26 }, n = g.etiketler.length;
    const yigin = g.tur === 'yigin';
    const enB = yigin ? Math.max(...g.etiketler.map((_, i) => g.seriler.reduce((a, s) => a + (s.degerler[i] || 0), 0))) : Math.max(...g.seriler.flatMap(s => s.degerler));
    const lo = g.tur === 'cizgi' && g.taban != null ? g.taban : 0, max = lo ? lo + guzelUst(enB - lo) : guzelUst(enB), W = G - p.l - p.r, H = Y - p.t - p.b, grup = W / n;
    const yX = (v: number) => p.t + H - (H * (v - lo)) / (max - lo), xX = (i: number) => p.l + grup * (i + .5);
    const adim = Math.max(1, Math.ceil(n / Math.max(3, Math.floor(G / 70))));
    govde = (
      <div className="rapor-eksenli" onMouseLeave={() => setUst(null)}>
        <svg viewBox={`0 0 ${G} ${Y}`} width={G} height={Y} role="img" aria-label={g.baslik}>
          {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1={p.l} x2={G - p.r} y1={yX((lo + (max - lo) * f))} y2={yX((lo + (max - lo) * f))} stroke="var(--border)" strokeWidth="1" /><text x={p.l - 6} y={yX((lo + (max - lo) * f)) + 4} textAnchor="end" className="eksen-yazi">{sy((lo + (max - lo) * f))}</text></g>)}
          {g.etiketler.map((e, i) => i % adim ? null : <text key={i} x={xX(i)} y={Y - 8} textAnchor="middle" className="eksen-yazi">{e.length > 10 ? e.slice(0, 9) + '…' : e}</text>)}
          {ust != null && <line x1={xX(ust)} x2={xX(ust)} y1={p.t} y2={p.t + H} stroke="var(--fg-4)" strokeDasharray="3 3" />}
          {g.tur === 'cizgi' ? g.seriler.map((s, si) => (
            <g key={si}><path d={s.degerler.map((v, i) => `${i ? 'L' : 'M'}${xX(i)},${yX(v)}`).join(' ')} fill="none" stroke={SR(si)} strokeWidth="2" strokeLinejoin="round" />
              {s.degerler.map((v, i) => (n <= 40 || ust === i) && <circle key={i} cx={xX(i)} cy={yX(v)} r={ust === i ? 4.5 : 3} fill="var(--surface)" stroke={SR(si)} strokeWidth="2" />)}</g>))
            : g.etiketler.map((_, i) => {
              const ic = Math.min(grup * .72, 44), x0 = p.l + grup * i + (grup - ic) / 2;
              if (yigin) { let t = 0; return <g key={i}>{g.seriler.map((s, si) => { const v = s.degerler[i] || 0; if (!v) return null; const y1 = yX(t + v), y0 = yX(t); t += v; return <rect key={si} x={x0} y={y1 + 1} width={ic} height={Math.max(0, y0 - y1 - 2)} fill={SR(si)} opacity={ust == null || ust === i ? 1 : .55} />; })}</g>; }
              const k = g.seriler.length, cw = ic / k;
              return <g key={i}>{g.seriler.map((s, si) => { const v = s.degerler[i] || 0; return v ? <rect key={si} x={x0 + si * cw + (k > 1 ? 1 : 0)} y={yX(v)} width={Math.max(1, cw - (k > 1 ? 2 : 0))} height={p.t + H - yX(v)} rx="3" fill={SR(si)} opacity={ust == null || ust === i ? 1 : .55} /> : null; })}</g>;
            })}
          {g.etiketler.map((_, i) => <rect key={i} x={p.l + grup * i} y={0} width={grup} height={Y} fill="transparent" onMouseEnter={() => setUst(i)} onClick={() => setUst(i)} />)}
        </svg>
        {ust != null && <div className="grafik-ipucu" style={{ left: `${(xX(ust) / G) * 100}%` }}><span>{g.etiketler[ust]}</span>{g.seriler.map((s, si) => <b key={si}>{g.seriler.length > 1 && <i style={{ background: SR(si) }} />}{g.seriler.length > 1 ? `${s.ad}: ` : ''}{sy(s.degerler[ust] || 0)}{g.birim || ''}</b>)}</div>}
      </div>);
  }
  return (
    <figure className="kart rapor-grafik">
      <figcaption className="rapor-grafik__ust"><b>{g.baslik}</b>
        {g.seriler.length > 1 && g.tur !== 'halka' && <span className="rapor-grafik__lejant">{g.seriler.map((s, i) => <span key={s.ad}><i style={{ background: SR(i) }} />{s.ad}</span>)}</span>}</figcaption>
      <div ref={kapRef} className="rapor-grafik__govde">{govde}</div>{!bos && erisim}
    </figure>
  );
}

const SINIR = 300;
export function RaporTabloGorunum({ t }: { t: RaporTablo }) {
  const [hepsi, setHepsi] = useState(false);
  const sag = (i: number) => !!t.sutunlar[i].tur && t.sutunlar[i].tur !== 'metin' && t.sutunlar[i].tur !== 'tarih';
  const satir = hepsi ? t.satirlar : t.satirlar.slice(0, SINIR);
  return (
    <section className="kart rapor-tablo-kart">
      {t.baslik && <div className="kart__ust"><h3 className="kart__baslik">{t.baslik}</h3><span className="kart__alt">{t.satirlar.length.toLocaleString('tr-TR')} satır</span></div>}
      {t.satirlar.length ? <div className="rapor-tablo-kap">
        <table className="tablo rapor-tablo"><thead><tr>{t.sutunlar.map((s, i) => <th key={i} className={sag(i) ? 'sag' : undefined}>{s.ad}</th>)}</tr></thead>
          <tbody>{satir.map((r, ri) => <tr key={ri}>{t.sutunlar.map((s, i) => <td key={i} className={sinif(typeof r[i] === 'number' && sag(i) && 'sag sayi')}>{hucreMetni(r[i], s)}</td>)}</tr>)}
            {t.toplam && <tr className="toplam">{t.sutunlar.map((s, i) => <td key={i} className={sinif(typeof t.toplam![i] === 'number' && 'sag sayi')}>{hucreMetni(t.toplam![i], s)}</td>)}</tr>}</tbody></table>
        {t.satirlar.length > SINIR && !hepsi && <div style={{ padding: 'var(--s-3)' }}><Dugme boy="kucuk" onClick={() => setHepsi(true)}>Kalan {(t.satirlar.length - SINIR).toLocaleString('tr-TR')} satırı göster</Dugme></div>}
      </div> : <p className="rapor-grafik__bos" style={{ padding: 'var(--s-4)' }}>Bu süzgeçlerle kayıt yok.</p>}
    </section>
  );
}

export function RaporGorunumu({ rapor }: { rapor: Rapor }) {
  const genisGrafik = useMemo(() => (rapor.grafikler || []).map(g => g.tur !== 'halka' && g.tur !== 'yatay' && g.etiketler.length > 14), [rapor.grafikler]);
  return (
    <div className="rapor-gorunum">
      {rapor.ozet?.length ? <div className="rapor-ozet">{rapor.ozet.map(o => <div key={o.ad} className="kart gosterge"><span className="gosterge__ust">{o.ad}</span><span className="gosterge__deger sayi">{typeof o.deger === 'number' ? o.deger.toLocaleString('tr-TR', { maximumFractionDigits: 1 }) : o.deger}{o.birim && <small> {o.birim}</small>}</span></div>)}</div> : null}
      {rapor.grafikler?.length ? <div className="rapor-grafikler">{rapor.grafikler.map((g, i) => <div key={g.baslik + i} className={genisGrafik[i] ? 'tam' : undefined}><RaporGrafikGorunum g={g} /></div>)}</div> : null}
      {rapor.tablolar.map((t, i) => <RaporTabloGorunum key={(t.baslik || '') + i} t={t} />)}
      {rapor.dipnot && <p className="rapor-dipnot">{rapor.dipnot}</p>}
    </div>
  );
}
