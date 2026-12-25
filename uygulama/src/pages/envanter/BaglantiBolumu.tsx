// Tesis kartında "Su ağı ve 3B": bu kuyu, kaynak ya da deponun suyu hangi depoya verdiği (bağlantı) ve deponun yapı tipi.
// Bağlantılar tesis kaydında tutulur; bağlı tesise 3B harita sayfasında dokununca o su ağının 3B maketi kurulur.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, MousePointerClick, Plus, X } from 'lucide-react';
import type { Tesis } from '@/lib/tipler';
import { Bolum } from '@/layout/Sayfa';
import { Alan, Dugme, Giris, IkonDugme, Secim } from '@/ui/temel';
import { useOturum } from '@/data/oturum';
import { modulEtkin } from '@/ortak/ayarlar';
import { useVeri, useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { iyimserTesis } from '@/data/kuyruk';
import { useKayitBildir } from '@/ortak/kaydet';
import { uzunluk, uzunlukYaz } from '@/ortak/hat';
import { TUR } from '@/lib/sabitler';
import { agTuru, BAG_TUR, baglantilar, baglantiYaz, DEPO_TIP, donguOlur, varsayilanTur, type BagTur, type DepoTip } from '@/koy3b/ag';

const UZAK_M = 25_000;

/** Bağlantı kaydı (tesis kartı ve haritadan bağlama aynı yolu kullanır; internetsizken kuyruğa girer) */
export function useBaglantiYaz() {
  const kb = useKayitBildir();
  const yaz = useYaz((x: Tesis) => kaynak().tesisKaydet(x), ['tesisler'], x => ({ is: { tur: 'tesis', arg: x }, aciklama: `${x.kod} su ağı bağlantısı`, iyimser: iyimserTesis(x) }));
  const kaydet = async (x: Tesis, metin: string) => { try { const d = await yaz.mutateAsync(x); kb.basari(metin, d); return true; } catch (e) { kb.hata(e); return false; } };
  return { kaydet, bekliyor: yaz.isPending };
}

export function BaglantiBolumu({ t, yazabilir, haritadaBagla }: { t: Tesis; yazabilir: boolean; haritadaBagla?: () => void }) {
  const tesisler = useVeri('tesisler'), kurum = useVeri('kurum');
  const { sayfa } = useOturum();
  const { kaydet, bekliyor } = useBaglantiYaz();
  const yaz = { isPending: bekliyor };
  const [hedef, setHedef] = useState('');
  const [tur, setTur] = useState<BagTur>(varsayilanTur(t));
  const [tip, setTip] = useState<string>(String(t.d?.yapiTip || ''));
  const [goz, setGoz] = useState(String(t.d?.gozSayisi ?? ''));
  const [gozH, setGozH] = useState(String(t.d?.gozHacim ?? ''));
  const l = tesisler.data || [];
  const cikan = baglantilar(t);
  const gelen = useMemo(() => l.filter(x => baglantilar(x).some(b => b.hedef === t.kod)), [l, t.kod]);
  const mesafe = (x: Tesis) => (t.lat != null && x.lat != null ? uzunluk([[t.lat, t.lon!], [x.lat, x.lon!]]) : Infinity);
  // aday depolar: önce aynı köy, sonra yakın olanlar (25 km içinde)
  const adaylar = useMemo(() => l.filter(x => x.tur === 'depo' && x.kod !== t.kod && !cikan.some(b => b.hedef === x.kod) && !(t.tur === 'depo' && donguOlur(l, t.kod, x.kod)) && (x.koy === t.koy || mesafe(x) < UZAK_M))
    .sort((a, b) => Number(b.koy === t.koy) - Number(a.koy === t.koy) || mesafe(a) - mesafe(b)).slice(0, 40), [l, t.kod, t.koy, cikan.length]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!agTuru(t)) return null;
  const ucBoyut = modulEtkin(kurum.data?.modul, 'koy3b') && sayfa('koy3b') !== 'yok';
  const ekle = () => { if (!hedef) return; void kaydet(baglantiYaz(t, [...cikan, { hedef, tur }]), `${t.kod} → ${hedef} bağlantısı eklendi.`); setHedef(''); };
  const kaldir = (kod: string) => void kaydet(baglantiYaz(t, cikan.filter(b => b.hedef !== kod)), `${t.kod} → ${kod} bağlantısı kaldırıldı.`);
  const depoKaydet = () => void kaydet({ ...t, d: { ...t.d, yapiTip: tip || null, gozSayisi: goz ? Number(goz) : null, gozHacim: gozH ? Number(gozH.replace(',', '.')) : null } }, `${t.kod} depo yapısı kaydedildi.`);
  const ad = (kod: string) => { const x = l.find(y => y.kod === kod); return x ? `${kod} · ${TUR[x.tur].ad}${x.koy && x.koy !== t.koy ? ` · ${x.koy}` : ''}` : `${kod} (bulunamadı)`; };
  return (
    <Bolum baslik="Su ağı ve 3B" say={cikan.length + gelen.length}>
      <div style={{ display: 'grid', gap: 'var(--s-3)' }} data-testid="baglanti-bolumu">
        <p style={{ margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--fg-2)' }}>
          {t.tur === 'depo' ? 'Bu depo suyu nereden alıyor, nereye veriyor?' : `Bu ${TUR[t.tur].ad.toLocaleLowerCase('tr')} suyu hangi depoya veriyor?`} Bağlantı kurulunca bu su ağının 3B maketi 3B harita sayfasında kendiliğinden oluşur.
        </p>
        {gelen.length > 0 && <div style={{ fontSize: 'var(--fs-sm)' }}><b>Suyu aldığı:</b> {gelen.map(x => `${x.kod} (${BAG_TUR[baglantilar(x).find(b => b.hedef === t.kod)!.tur].ad.split(' ')[0].toLocaleLowerCase('tr')})`).join(', ')}</div>}
        {cikan.length > 0
          ? <div className="liste-sade" style={{ border: 0 }}>{cikan.map(b => (
            <div key={b.hedef} className="liste-sade__oge">
              <span style={{ flex: 1 }}><b>→ {ad(b.hedef)}</b><small>{BAG_TUR[b.tur].ad}{(() => { const x = l.find(y => y.kod === b.hedef); return x ? ` · kuş uçuşu ${uzunlukYaz(mesafe(x))}` : ''; })()}</small></span>
              {yazabilir && <IkonDugme etiket={`${b.hedef} bağlantısını kaldır`} kucuk onClick={() => kaldir(b.hedef)}><X /></IkonDugme>}
            </div>))}</div>
          : <p style={{ margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--fg-3)' }}>Henüz suyu verdiği bir depo bağlanmamış.</p>}
        {yazabilir && (adaylar.length
          ? <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <Alan etiket="Suyu verdiği depo">{id => <Secim id={id} value={hedef} onChange={e => setHedef(e.target.value)} style={{ minWidth: 220 }}>
              <option value="">Depo seçin…</option>
              {adaylar.map(x => <option key={x.kod} value={x.kod}>{x.kod}{x.koy !== t.koy ? ` · ${x.koy}` : ''} · {uzunlukYaz(mesafe(x))}</option>)}
            </Secim>}</Alan>
            <Alan etiket="Nasıl gider">{id => <Secim id={id} value={tur} onChange={e => setTur(e.target.value as BagTur)}>{(Object.keys(BAG_TUR) as BagTur[]).map(k => <option key={k} value={k}>{BAG_TUR[k].ad}</option>)}</Secim>}</Alan>
            <Dugme boy="kucuk" ikon={<Plus />} disabled={!hedef || yaz.isPending} onClick={ekle}>Bağla</Dugme>
          </div>
          : <p style={{ margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--fg-3)' }}>25 km içinde bağlanabilecek depo yok.</p>)}
        {haritadaBagla && <Dugme boy="kucuk" tur="sade" ikon={<MousePointerClick />} onClick={haritadaBagla} style={{ justifySelf: 'start' }}>Haritada depoya dokunarak bağla</Dugme>}
        {t.tur === 'depo' && <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Alan etiket="Yapı tipi">{id => <Secim id={id} value={tip} disabled={!yazabilir} onChange={e => setTip(e.target.value)}><option value="">Seçilmedi (prefabrik sayılır)</option>{(Object.keys(DEPO_TIP) as DepoTip[]).map(k => <option key={k} value={k}>{DEPO_TIP[k]}</option>)}</Secim>}</Alan>
          <Alan etiket="Göz sayısı">{id => <Giris id={id} inputMode="numeric" value={goz} disabled={!yazabilir} onChange={e => setGoz(e.target.value.replace(/\D/g, ''))} style={{ width: 90 }} />}</Alan>
          <Alan etiket="Bir göz hacmi" birim="m³">{id => <Giris id={id} inputMode="decimal" value={gozH} disabled={!yazabilir} onChange={e => setGozH(e.target.value)} style={{ width: 100 }} />}</Alan>
          {yazabilir && <Dugme boy="kucuk" disabled={yaz.isPending || (tip === String(t.d?.yapiTip || '') && goz === String(t.d?.gozSayisi ?? '') && gozH === String(t.d?.gozHacim ?? ''))} onClick={depoKaydet}>Yapıyı kaydet</Dugme>}
        </div>}
        {ucBoyut && (cikan.length > 0 || gelen.length > 0) && <Link to={`/koy-3b?tesis=${encodeURIComponent(t.kod)}`} className="btn btn--sade btn--kucuk" style={{ justifySelf: 'start' }}><Boxes size={14} aria-hidden /> Bu su ağını 3B haritada aç</Link>}
      </div>
    </Bolum>);
}
