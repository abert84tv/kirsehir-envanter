// Tesise bağlı boru / kablo hattını haritada çizme. Her nokta bir dokunuş.
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Route, Undo2, Trash2, Satellite, Map as MapIcon } from 'lucide-react';
import { Pencere, useOnay } from '@/ui/katman';
import { Alan, Bolumlu, Dugme, Giris, IkonDugme, Secim, Serit } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { hatGuncelle } from '@/data/kaynak';
import { kacis } from '@/lib/bicim';
import { useKayitBildir } from '@/ortak/kaydet';
import { HAT_TURU, TUR } from '@/lib/sabitler';
import { HAT_MALZEME, hatAciklama, hatKontrol, hattanGirdi, uzunluk, uzunlukYaz, hatGorunumleri, grupRenk, sonrakiGrup } from '@/ortak/hat';
import type { Hat, Tesis } from '@/lib/tipler';
import type { HatGirdi } from '@/lib/sunucu';

const ZEMIN = { sokak: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', uydu: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' };
const varsayilanTur = (t: Tesis) => (t.tur === 'ag' ? 'ag' : t.tur === 'ges' ? 'dc' : t.tur === 'kuyu' ? 'terfi' : t.tur === 'depo' || t.tur === 'memba' ? 'isale' : 'sebeke');

export function HatCizimi({ tesis, kapat }: { tesis: Tesis; kapat: () => void }) {
  const tum = useVeri('hatlar');
  const mevcut: Hat[] = useMemo(() => (tum.data || []).filter(h => h.tesisDbId === tesis.dbId), [tum.data, tesis.dbId]);
  const [noktalar, setNoktalar] = useState<[number, number][]>([]);
  const [tur, setTur] = useState(varsayilanTur(tesis));
  const [cap, setCap] = useState('');
  const [malz, setMalz] = useState(tesis.tur === 'ag' || tesis.tur === 'ges' ? 'AG kablo' : 'PE100');
  const [not, setNot] = useState('');
  const [grup, setGrup] = useState('');
  const gor = useMemo(() => hatGorunumleri(mevcut), [mevcut]);
  const oneri = useMemo(() => sonrakiGrup(mevcut), [mevcut]);
  const grupAd = grup.trim() || oneri;
  const cizRenk = grupRenk(grupAd) || HAT_TURU[tur]?.renk || '#1366d6';
  const [zemin, setZemin] = useState<'sokak' | 'uydu'>('uydu');
  const [hata, setHata] = useState('');
  const kap = useRef<HTMLDivElement>(null);
  const harita = useRef<L.Map | null>(null);
  const katman = useRef<L.LayerGroup | null>(null);
  const zeminK = useRef<L.TileLayer | null>(null);
  const kb = useKayitBildir();
  const onay = useOnay();
  const yaz = useYaz((f: (mevcut: Hat[]) => HatGirdi[] | string) => hatGuncelle(tesis.dbId!, f), ['hatlar']);

  useEffect(() => {
    if (!kap.current) return;
    const m = L.map(kap.current, { zoomSnap: .5, maxZoom: 20 }).setView([tesis.lat ?? 39.2, tesis.lon ?? 34.12], tesis.lat != null ? 16 : 10);
    m.attributionControl.setPrefix('');
    katman.current = L.layerGroup().addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => { setNoktalar(n => [...n, [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)]]); setHata(''); });
    harita.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize()); ro.observe(kap.current);
    return () => { ro.disconnect(); m.remove(); };
  }, [tesis.lat, tesis.lon]);
  useEffect(() => { const m = harita.current; if (!m) return; zeminK.current?.remove(); zeminK.current = L.tileLayer(ZEMIN[zemin], { maxZoom: 20, maxNativeZoom: zemin === 'uydu' ? 18 : 19, attribution: zemin === 'uydu' ? 'Görüntü © Esri' : '© OpenStreetMap' }).addTo(m); }, [zemin]);
  useEffect(() => {
    const k = katman.current; if (!k) return; k.clearLayers();
    for (const h of mevcut) if (h.noktalar.length > 1) { const g = gor.get(h.id); L.polyline(h.noktalar, { color: g?.renk || HAT_TURU[h.tur]?.renk || '#64748b', weight: 4, opacity: .9 }).bindTooltip(kacis(`${g?.ad || HAT_TURU[h.tur]?.ad || h.tur} · ${uzunlukYaz(uzunluk(h.noktalar))}`)).addTo(k); }
    if (tesis.lat != null) L.circleMarker([tesis.lat, tesis.lon!], { radius: 8, color: '#fff', weight: 2, fillColor: '#1366d6', fillOpacity: 1 }).bindTooltip(kacis(tesis.kod)).addTo(k);
    if (noktalar.length) {
      L.polyline(noktalar, { color: cizRenk, weight: 5, dashArray: '8 6' }).addTo(k);
      noktalar.forEach((p, i) => L.circleMarker(p, { radius: i === noktalar.length - 1 ? 7 : 5, color: '#fff', weight: 2, fillColor: cizRenk, fillOpacity: 1 }).addTo(k));
    }
  }, [mevcut, noktalar, cizRenk, gor, tesis]);

  // Kayıtta numaralar sabitlensin: grubu boş olan hatlar ekrandaki adlarıyla (Hat 1, Hat 2) saklanır, silince renkler kaymaz
  const girdiler = (l: Hat[]): HatGirdi[] => { const g = hatGorunumleri(l); return l.map(h => { const ad = g.get(h.id)?.ad; return { ...hattanGirdi(h), grup: h.grup || (ad && /^Hat \d+$/.test(ad) ? ad : null) }; }); };
  const kaydet = async () => {
    const h = hatKontrol(noktalar, cap); if (h) return setHata(h);
    const yeni: HatGirdi = { tur, noktalar, aciklama: hatAciklama(cap, malz, not), grup: grupAd.slice(0, 30) };
    try { await yaz.mutateAsync(guncel => [...girdiler(guncel), yeni]); kb.basari(`${grupAd} · ${HAT_TURU[tur].ad} kaydedildi (${uzunlukYaz(uzunluk(noktalar))}).`); setNoktalar([]); setNot(''); setGrup(''); } catch (e) { kb.hata(e); }
  };
  const sil = async (h: Hat) => {
    if (!(await onay({ baslik: 'Hat silinsin mi?', metin: `${HAT_TURU[h.tur]?.ad || h.tur} · ${uzunlukYaz(uzunluk(h.noktalar))} haritadan kaldırılır.`, evet: 'Hattı sil', tehlike: true }))) return;
    try { await yaz.mutateAsync(guncel => (guncel.some(x => x.id === h.id) ? girdiler(guncel).filter((_, i) => guncel[i].id !== h.id) : 'Hat listesi bu arada değişmiş; pencereyi kapatıp yeniden açın.')); kb.basari('Hat silindi.'); } catch (e) { kb.hata(e); }
  };
  const boy = uzunluk(noktalar);
  return (
    <Pencere acik kapat={kapat} baslik={`${tesis.kod} hatları`} ikon={<Route size={18} />} genis
      alt={<><Dugme onClick={kapat}>{noktalar.length ? 'Vazgeç' : 'Bitti'}</Dugme><Dugme tur="ana" yukleniyor={yaz.isPending} disabled={noktalar.length < 2} onClick={kaydet}>Hattı kaydet</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
        <Serit ton="bilgi">Haritada hattın geçtiği yerlere sırayla dokunun. Yanlış noktayı “Son noktayı geri al” ile silin. {TUR[tesis.tur].ad} konumu mavi noktadır.</Serit>
        <div style={{ position: 'relative' }}>
          <div ref={kap} className="hat-cizim-harita" role="application" aria-label={`${tesis.kod} hat çizim haritası`} />
          <div className="hat-cizim-ust">
            <Bolumlu etiket="Zemin" deger={zemin} degis={setZemin} secenek={[{ id: 'uydu', ad: 'Uydu', ikon: <Satellite /> }, { id: 'sokak', ad: 'Sokak', ikon: <MapIcon /> }]} />
          </div>
          <div className="hat-cizim-alt">
            <span><b>{noktalar.length}</b> nokta · <b>{uzunlukYaz(boy)}</b></span>
            <Dugme boy="kucuk" ikon={<Undo2 />} disabled={!noktalar.length} onClick={() => setNoktalar(n => n.slice(0, -1))}>Son noktayı geri al</Dugme>
            {noktalar.length > 1 && <Dugme boy="kucuk" tur="sade" onClick={() => setNoktalar([])}>Baştan çiz</Dugme>}
          </div>
        </div>
        <div className="izgara izgara--2">
          <Alan etiket="Hat adı" ipucu="Her hat haritada kendi renginde çıkar (Hat 1 mavi, Hat 2 kırmızı …).">{id => <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="renk-nokta" style={{ background: cizRenk, width: 14, height: 14 }} aria-hidden /><Giris id={id} value={grup} onChange={e => setGrup(e.target.value)} placeholder={oneri} maxLength={30} /></div>}</Alan>
          <Alan etiket="Hat türü">{id => <Secim id={id} value={tur} onChange={e => setTur(e.target.value)}>{Object.entries(HAT_TURU).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}</Secim>}</Alan>
          <Alan etiket="Malzeme">{id => <Secim id={id} value={malz} onChange={e => setMalz(e.target.value)}>{HAT_MALZEME.map(m => <option key={m}>{m}</option>)}</Secim>}</Alan>
          <Alan etiket="Çap" birim="mm" ipucu="İsteğe bağlı.">{id => <Giris id={id} inputMode="numeric" value={cap} onChange={e => { setCap(e.target.value); setHata(''); }} placeholder="ör. 110" />}</Alan>
          <Alan etiket="Not" ipucu="İsteğe bağlı.">{id => <Giris id={id} value={not} onChange={e => setNot(e.target.value)} placeholder="ör. yol kenarından" />}</Alan>
        </div>
        {hata && <Serit ton="tehlike">{hata}</Serit>}
        {mevcut.length > 0 && <div className="liste-sade">{mevcut.map(h => (
          <div key={h.id} className="liste-sade__oge"><span className="renk-nokta" style={{ background: gor.get(h.id)?.renk || HAT_TURU[h.tur]?.renk }} />
            <span style={{ flex: 1 }}><b>{gor.get(h.id)?.ad !== (HAT_TURU[h.tur]?.ad || h.tur) ? `${gor.get(h.id)?.ad} · ` : ''}{HAT_TURU[h.tur]?.ad || h.tur} · {uzunlukYaz(uzunluk(h.noktalar))}</b><small>{h.aciklama || 'Açıklama yok'}</small></span>
            <IkonDugme etiket="Hattı sil" kucuk onClick={() => sil(h)}><Trash2 /></IkonDugme></div>))}</div>}
      </div>
    </Pencere>
  );
}
