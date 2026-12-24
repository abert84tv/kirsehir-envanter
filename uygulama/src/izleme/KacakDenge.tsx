// Kaçak ve su dengesi: terfi hattı başına kuyu çıkışı ile depo girişi, günlük denge ve gece minimumu.
import { useMemo, useState } from 'react';
import { Rozet, Secim, Serit } from '@/ui/temel';
import { sayi } from '@/lib/bicim';
import { aralikta, gunBasi, gunlukDenge, hatHacmiM3, dolumDk, type IstasyonOzet } from './hesap';
import { ZamanGrafik } from './grafik';
import type { IzlemeVeri } from './tipler';

const gunAd = (t: number) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
export function KacakDenge({ v, oz, simdi }: { v: IzlemeVeri; oz: Map<number, IstasyonOzet>; simdi: number }) {
  const sirali = useMemo(() => [...v.istasyonlar].sort((a, b) => { const r = (x: number) => ({ kacak: 0, suphe: 1, yok: 2, hesaplanamaz: 3 })[oz.get(x)!.kacak.durum]; return r(a.id) - r(b.id); }), [v, oz]);
  const [id, setId] = useState<number>(sirali[0]?.id ?? 0);
  const i = v.istasyonlar.find(x => x.id === id); if (!i) return null;
  const s = v.seriler[i.id] || {}; const o = oz.get(i.id)!;
  const bas = simdi - 48 * 3_600_000;
  const gunler = Array.from({ length: 7 }, (_, k) => gunBasi(simdi) - (6 - k) * 86_400_000).map(g => gunlukDenge(s, g, i.beklenenDk));
  const hatM3 = i.hatUzunlukM && i.hatIcCapMm ? hatHacmiM3(i.hatUzunlukM, i.hatIcCapMm) : null;
  const K = { kacak: ['Kaçak', 'tehlike'], suphe: ['Şüphe', 'uyari'], yok: ['Kaçak yok', 'ok'], hesaplanamaz: ['Hesaplanamıyor', 'notr'] } as const;
  return (
    <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-4)' }}>
      <div style={{ display: 'flex', gap: 'var(--s-3)', alignItems: 'center', flexWrap: 'wrap' }}>
        <Secim value={id} onChange={e => setId(Number(e.target.value))} aria-label="Terfi hattı">{sirali.map(x => <option key={x.id} value={x.id}>{x.koy} ({K[oz.get(x.id)!.kacak.durum][0]})</option>)}</Secim>
        <Rozet ton={K[o.kacak.durum][1]}>{K[o.kacak.durum][0]}</Rozet>
      </div>
      <section className="kart"><div className="kart__ust"><h2 className="kart__baslik">Kuyu çıkışı ve depo girişi (son 48 saat)</h2></div><div className="kart__govde">
        <ZamanGrafik etiket="Kuyu çıkışı ve depo girişi debisi" birim="m³/h" seriler={[{ ad: 'Kuyu çıkışı', renk: '#257de0', noktalar: aralikta(s.debi_kuyu, bas, simdi) }, { ad: 'Depo girişi', renk: '#f47230', noktalar: aralikta(s.debi_depo_giris, bas, simdi), kesik: true }]} />
        <p style={{ fontSize: 'var(--fs-sm)', marginTop: 'var(--s-2)' }}>{o.kacak.durum === 'hesaplanamaz' ? o.kacak.neden : <>Son fark <b>{sayi(o.kacak.farkM3h ?? 0, 2)} m³/h</b>{o.kacak.farkYuzde != null ? ` (%${sayi(o.kacak.farkYuzde, 1)})` : ''}; iki debimetrenin katalog doğruluğundan gelen sınır {sayi(o.kacak.esikM3h ?? 0, 2)} m³/h (k = {i.kacakK}, en az {i.enKucukFarkM3h} m³/h, {i.beklemeDk} dk sürmeli).</>}</p>
        <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>{hatM3 != null ? `Terfi hattı ${sayi(i.hatUzunlukM!)} m, iç çap ${i.hatIcCapMm} mm, hacim ${sayi(hatM3, 1)} m³; pompa kalkınca ilk ${sayi(dolumDk(hatM3, Math.max(1, ...(s.debi_kuyu || []).slice(-500).map(n => n[1]))))} dakika hat dolarken karşılaştırma yapılmaz.` : 'Terfi hattı uzunluğu ve çapı girilmediği için dolum süresi hesaplanmıyor.'}</p>
      </div></section>
      <section className="kart"><div className="kart__ust"><h2 className="kart__baslik">Günlük su dengesi (son 7 gün)</h2></div><div className="kart__govde">
        <div className="tablo-kap" style={{ overflowX: 'auto' }}><table className="tablo"><thead><tr><th>Gün</th><th style={{ textAlign: 'right' }}>Kuyudan basılan</th><th style={{ textAlign: 'right' }}>Depoya giren</th><th style={{ textAlign: 'right' }}>Fark</th><th style={{ textAlign: 'right' }}>Köye giden</th><th style={{ textAlign: 'right' }}>Gece en düşük çıkış</th></tr></thead>
          <tbody>{gunler.map(g => <tr key={g.gun}><td>{gunAd(g.gun)}{g.tamlik < 0.9 ? <small style={{ color: 'var(--fg-4)' }}> (eksik veri)</small> : ''}</td><td className="sayi" style={{ textAlign: 'right' }}>{sayi(g.kuyuM3)} m³</td><td className="sayi" style={{ textAlign: 'right' }}>{sayi(g.girisM3)} m³</td>
            <td className="sayi" style={{ textAlign: 'right', color: (g.farkYuzde ?? 0) > 3 ? 'var(--danger-fg, var(--danger))' : undefined }}>{sayi(g.farkM3, 1)} m³{g.farkYuzde != null ? ` (%${sayi(g.farkYuzde, 1)})` : ''}</td>
            <td className="sayi" style={{ textAlign: 'right' }}>{sayi(g.cikisM3)} m³</td><td className="sayi" style={{ textAlign: 'right' }}>{g.geceMin == null ? '—' : `${sayi(g.geceMin, 2)} m³/h`}</td></tr>)}</tbody></table></div>
        <Serit>Gece 02.00–04.00 arasında köyde tüketim en azdır; bu saatlerdeki çıkış debisi günden güne artıyorsa şebekede yeni bir kaçak olabilir. Kaçağın hangi kolda olduğu abone sayaçları (3. faz) ve ara debimetrelerle bulunur.</Serit>
      </div></section>
    </div>
  );
}
