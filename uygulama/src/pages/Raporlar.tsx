import { useMemo } from 'react';
import { Printer, Download, Timer, AlertTriangle, Database, CheckCircle2 } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { useVeri } from '@/data/sorgular';
import { Dugme, Iskelet, SayanSayi } from '@/ui/temel';
import { CizgiGrafik, CubukGrafik, HalkaGrafik } from '@/ui/grafik';
import { TESIS_TURLERI, TUR } from '@/lib/sabitler';
import { ILCELER, csvIndir, doluluk } from '@/ortak/tesis';
import { acikMi } from '@/ortak/ariza';
import { sayi } from '@/lib/bicim';
import { useNavigate } from 'react-router-dom';

const RENK = ['var(--t-kuyu)', 'var(--t-depo)', 'var(--t-ag)', 'var(--t-ges)', 'var(--t-baca)', 'var(--t-vana)', 'var(--danger)', 'var(--info)'];
export default function Raporlar() {
  const tesis = useVeri('tesisler');
  const ariza = useVeri('arizalar');
  const git = useNavigate();
  const T = tesis.data || [], A = ariza.data || [];
  const kapanan = A.filter(f => f.kapandi && f.acildi && f.durum === 'cozuldu');
  const ortSure = kapanan.length ? kapanan.reduce((a, f) => a + (new Date(f.kapandi!).getTime() - new Date(f.acildi!).getTime()), 0) / kapanan.length / 86400000 : 0;
  const ortDoluluk = T.length ? T.reduce((a, t) => a + doluluk(t).oran, 0) / T.length : 0;
  const matris = useMemo(() => ILCELER.map(i => ({ ilce: i, ...Object.fromEntries(TESIS_TURLERI.map(k => [k, T.filter(t => t.ilce === i && t.tur === k).length])), toplam: T.filter(t => t.ilce === i).length, ariza: A.filter(f => f.ilce === i && acikMi(f)).length })), [T, A]);
  const turDagilim = useMemo(() => { const m = new Map<string, number>(); for (const f of A) m.set(f.tur, (m.get(f.tur) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 7); }, [A]);
  const enCok = useMemo(() => { const m = new Map<number, number>(); for (const f of A) if (f.tesisDbId) m.set(f.tesisDbId, (m.get(f.tesisDbId) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ t: T.find(x => x.dbId === id), n })).filter(x => x.t); }, [A, T]);
  const aylik = useMemo(() => Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); const k = d.toISOString().slice(0, 7); return { x: d.toLocaleDateString('tr-TR', { month: 'short' }), y: A.filter(f => f.acildi?.slice(0, 7) === k).length }; }), [A]);
  const yuk = tesis.isLoading || ariza.isLoading;
  const kpi = [
    { ad: 'Tesis', d: T.length, ikon: <Database />, renk: 'var(--accent)' },
    { ad: 'Bu yıl arıza', d: A.filter(f => f.acildi?.startsWith(String(new Date().getFullYear()))).length, ikon: <AlertTriangle />, renk: 'var(--danger)' },
    { ad: 'Ortalama onarım (gün)', d: +ortSure.toFixed(1), k: 1, ikon: <Timer />, renk: 'var(--warn)' },
    { ad: 'Bilgi doluluğu (%)', d: Math.round(ortDoluluk * 100), ikon: <CheckCircle2 />, renk: 'var(--ok)' }
  ];
  return (
    <Sayfa baslik="Raporlar" altBaslik="Envanter ve arıza göstergeleri; yazdırılabilir ve dışa aktarılabilir" dolgulu
      eylem={<><Dugme ikon={<Download />} onClick={() => csvIndir('ilce-ozeti.csv', ['İlçe', ...TESIS_TURLERI.map(k => TUR[k].cogul), 'Toplam', 'Açık arıza'], matris.map(m => [m.ilce, ...TESIS_TURLERI.map(k => (m as unknown as Record<string, number>)[k]), m.toplam, m.ariza]))}>İlçe özeti</Dugme><Dugme tur="ana" ikon={<Printer />} onClick={() => window.print()}>Yazdır / PDF</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-5)' }} className="rapor">
        <div className="izgara izgara--4">{kpi.map(k => (
          <div key={k.ad} className="kart gosterge"><span className="gosterge__ust"><span style={{ color: k.renk, display: 'grid' }}>{k.ikon}</span>{k.ad}</span><span className="gosterge__deger">{yuk ? <Iskelet g={60} y={30} /> : <SayanSayi deger={k.d} kesir={k.k || 0} />}</span></div>))}</div>
        <section className="kart">
          <div className="kart__ust"><h2 className="kart__baslik">İlçelere göre tesis ve açık arıza</h2></div>
          <div className="kart__govde" style={{ overflowX: 'auto' }}>
            <table className="tablo rapor-tablo"><thead><tr><th>İlçe</th>{TESIS_TURLERI.map(k => <th key={k} className="sag">{TUR[k].cogul}</th>)}<th className="sag">Toplam</th><th className="sag">Açık arıza</th></tr></thead>
              <tbody>{matris.map(m => <tr key={m.ilce} onClick={() => git(`/envanter?ilce=${encodeURIComponent(m.ilce)}`)}><td style={{ fontWeight: 550 }}>{m.ilce}</td>{TESIS_TURLERI.map(k => <td key={k} className="sag sayi">{(m as unknown as Record<string, number>)[k] || '—'}</td>)}<td className="sag sayi" style={{ fontWeight: 600 }}>{m.toplam}</td><td className="sag sayi" style={{ color: m.ariza ? 'var(--danger-fg)' : undefined }}>{m.ariza || '—'}</td></tr>)}
                <tr className="toplam"><td>Toplam</td>{TESIS_TURLERI.map(k => <td key={k} className="sag sayi">{T.filter(t => t.tur === k).length}</td>)}<td className="sag sayi">{T.length}</td><td className="sag sayi">{A.filter(acikMi).length}</td></tr></tbody></table>
          </div>
        </section>
        <div className="izgara izgara--2">
          <section className="kart"><div className="kart__ust"><h2 className="kart__baslik">Son 6 ayda açılan arıza</h2></div><div className="kart__govde"><CizgiGrafik noktalar={aylik} etiket="Aylara göre açılan arıza" /></div></section>
          <section className="kart"><div className="kart__ust"><h2 className="kart__baslik">En sık arıza türleri</h2></div><div className="kart__govde"><HalkaGrafik boy={150} etiket="Arıza türleri" merkez={String(A.length)} merkezAlt="arıza" veri={turDagilim.map(([ad, n], i) => ({ ad, deger: n, renk: RENK[i % RENK.length] }))} /></div></section>
        </div>
        <div className="izgara izgara--2">
          <section className="kart"><div className="kart__ust"><h2 className="kart__baslik">Türlere göre bilgi doluluğu</h2></div><div className="kart__govde"><CubukGrafik etiket="Türlere göre ortalama bilgi doluluğu" birim="%" veri={TESIS_TURLERI.filter(k => T.some(t => t.tur === k)).map(k => { const l = T.filter(t => t.tur === k); return { ad: TUR[k].cogul, deger: Math.round(l.reduce((a, t) => a + doluluk(t).oran, 0) / l.length * 100), renk: `var(--t-${k})`, tik: () => git(`/envanter?tur=${k}&eksik=1`) }; })} /></div></section>
          <section className="kart"><div className="kart__ust"><h2 className="kart__baslik">En çok arızalanan tesisler</h2></div><div className="kart__govde"><CubukGrafik etiket="En çok arızalanan tesisler" veri={enCok.map(x => ({ ad: `${x.t!.kod} · ${x.t!.koy}`, deger: x.n, renk: 'var(--danger)', tik: () => git(`/envanter?sec=${x.t!.id}`) }))} />{!enCok.length && <p style={{ color: 'var(--fg-3)' }}>Kayıt yok.</p>}</div></section>
        </div>
        <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>Ortalama onarım süresi çözülen {sayi(kapanan.length)} arızanın açılış ile kapanış arasındaki süresidir.</p>
      </div>
    </Sayfa>
  );
}
