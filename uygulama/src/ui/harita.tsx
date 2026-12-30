// Uygulama içi harita (Leaflet) — eski programdaki ayrı pencereli (iframe) haritaların yerine tek bileşen.
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { Tesis, Ariza, Hat } from '@/lib/tipler';
import { HAT_TURU, TUR, KAPALI_DURUM, type TesisTuru } from '@/lib/sabitler';
import { kacis, tarih } from '@/lib/bicim';
import { useTema } from '@/layout/tema';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { AlertTriangle, LocateFixed, X } from 'lucide-react';
import { TUR_IKON } from './temel';
import { hatGorunumleri, uzunluk, uzunlukYaz } from '@/ortak/hat';

// Leaflet 1.9.4 hatası: Canvas._updatePaths doğrudan _redraw() çağırır ve bekleyen karenin numarasını iptal etmeden siler.
// Harita o sırada kapanırsa eski kare, silinmiş tuvale çizmeye çalışıp "reading 'clearRect'" hatası verir.
const tuval = L.Canvas.prototype as unknown as { _redraw(): void; _ctx?: CanvasRenderingContext2D };
const cizEski = tuval._redraw;
tuval._redraw = function () { if (this._ctx) cizEski.call(this); };

// Haritadaki simgeler, listedeki tür simgeleriyle aynıdır (kuyu damla, depo tank, AG şimşek, GES güneş, baca halka, vana disk, cazibeli kaynak dalga).
// Her tür bir kez çizilip metin olarak saklanır; yüzlerce işarette React çalışmaz.
// Simgeler modül yüklenirken (React çizimi dışında) bir kez üretilir; çizim sırasında flushSync çalışmadığı için.
const SVG: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  const uret = (ad: string, B: typeof AlertTriangle) => { const d = document.createElement('div'); const r = createRoot(d); flushSync(() => r.render(createElement(B, { size: 15, strokeWidth: 2.4, 'aria-hidden': true }))); out[ad] = d.innerHTML; r.unmount(); };
  for (const [k, B] of Object.entries(TUR_IKON)) uret(k, B); uret('ariza', AlertTriangle);
  return out;
})();
const simge = (ad: string, _B?: unknown) => SVG[ad] || '';

// Her tür kendi biçiminde ve renginde: uzaktan da birbirine karışmasın (kuyu daire, depo kare, AG panosu dik dikdörtgen,
// GES altıgen, baca baklava, vana sekizgen). Renkler programın tür renkleriyle aynıdır (tokens.css --t-*).
export const TUR_RENK: Record<TesisTuru, string> = { kuyu: '#1366d6', depo: '#0d9488', ag: '#ea580c', ges: '#eab308', baca: '#7c3aed', vana: '#db2777', memba: '#92400e' };
const SEKIL: Record<TesisTuru, string> = {
  kuyu: '<circle cx="14" cy="14" r="12"/>',
  depo: '<rect x="2.5" y="2.5" width="23" height="23" rx="5"/>',
  ag: '<rect x="5" y="1.5" width="18" height="25" rx="3"/>',
  ges: '<polygon points="14,1.5 25,7.75 25,20.25 14,26.5 3,20.25 3,7.75"/>',
  baca: '<polygon points="14,1 27,14 14,27 1,14"/>',
  vana: '<polygon points="9,2 19,2 26,9 26,19 19,26 9,26 2,19 2,9"/>',
  memba: '<polygon points="14,1 27,11 22,26 6,26 1,11"/>'
};
/** Haritadaki tesis simgesi (biçim + tür simgesi). Açıklama kutusunda da aynısı kullanılır. */
export const simgeHtml = (tur: TesisTuru) =>
  `<span class="ti__ic ti__ic--${tur}" style="--tc:${TUR_RENK[tur]}"><svg class="ti__sekil" viewBox="0 0 28 28" aria-hidden="true">${SEKIL[tur]}</svg>${simge(tur)}</span>`;

export const MERKEZ: [number, number] = [39.2, 34.12];
export type Zemin = 'sokak' | 'uydu';
const ZEMIN: Record<Zemin, { url: string; atif: string; max: number }> = {
  // max: karo sağlayıcının gerçekten görüntü verdiği en yakın düzey. Daha fazla yaklaşınca bu düzeyin görüntüsü büyütülür,
  // harita boş kalmaz (uydu görüntüsü kırsalda 18'den sonra yok).
  sokak: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', atif: '© OpenStreetMap katkıcıları', max: 19 },
  uydu: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', atif: 'Görüntü © Esri', max: 18 }
};
/** Yazısız sokak zemini (yer adları ve yol adları yok; açık ve koyu tema) */
const YAZISIZ = {
  acik: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', atif: 'Zemin © Esri', max: 16 },
  koyu: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', atif: 'Zemin © Esri', max: 16 }
};
export const EN_YAKIN = 20;

export interface HaritaOz {
  tesisler?: Tesis[]; arizalar?: Ariza[]; hatlar?: Hat[]; secili?: string | null; sec?: (id: string) => void;
  /** Sahada "Konumuma git" düğmesi: konumu mavi noktayla gösterir, haritayı oraya ortalar */ konumDugmesi?: boolean;
  zemin?: Zemin; /** Zemindeki yer ve yol adlarını gizle (sokak zemininde yazısız karo) */ yazisiz?: boolean; odak?: { lat: number; lon: number; z?: number; etiket?: string } | null; kucuk?: boolean; sinirla?: boolean; etiket: string;
  /** Tesislerin çevresine renkli halka (ör. su izleme: köyde su durumu) */ halkalar?: { lat: number; lon: number; renk: string; ipucu: string }[];
  /** Akan su gösterilen güzergâh (hareket: pompa çalışıyor) */ akis?: { noktalar: [number, number][]; hareket: boolean } | null;
  /** Bu noktaların hepsi görünecek biçimde yakınlaştır */ sigdir?: [number, number][] | null;
  /** Haritada basılı tutulunca (masaüstünde sağ tık) */ uzunBas?: (lat: number, lon: number) => void;
  /** Kapanan arızalar (yeri bilinenler ayrı simgeyle) */ kapananlar?: Ariza[]; arizaSec?: (f: Ariza) => void;
  /** Su ağı bağlantıları (kuyu/kaynak → depo); kesik: henüz kaydedilmemiş */ baglar?: { a: [number, number]; b: [number, number]; renk: string; ipucu: string; kesik?: boolean }[];
  /** Haritaya dokunulunca (ölçüm/kesit kipi) */ tikla?: (lat: number, lon: number) => void; cizim?: [number, number][]; /** Kesit profilinde gezinilen yer */ imlec?: [number, number] | null; /** Görünen alan değişince */ alan?: (b: { s: number; w: number; n: number; e: number }) => void;
}
export function Harita({ tesisler = [], arizalar = [], hatlar = [], secili, sec, zemin = 'sokak', odak, kucuk, sinirla = true, etiket, tikla, cizim, alan, halkalar, imlec, uzunBas, kapananlar, arizaSec, akis, sigdir, baglar, yazisiz, konumDugmesi }: HaritaOz) {
  const tiklaRef = useRef(tikla); tiklaRef.current = tikla;
  const uzunRef = useRef(uzunBas); uzunRef.current = uzunBas;
  const arizaSecRef = useRef(arizaSec); arizaSecRef.current = arizaSec;
  const alanRef = useRef(alan); alanRef.current = alan;
  const kap = useRef<HTMLDivElement>(null);
  const harita = useRef<L.Map | null>(null);
  const zeminK = useRef<L.TileLayer | null>(null);
  const katman = useRef<{ t: L.LayerGroup; a: L.LayerGroup; h: L.LayerGroup; o: L.LayerGroup; c: L.LayerGroup; s: L.LayerGroup; b: L.LayerGroup } | null>(null);
  const isaretler = useRef(new Map<string, L.Marker>());
  const secRef = useRef(sec); secRef.current = sec;
  const sonSinir = useRef<L.LatLngBounds | null>(null);
  const ucusYapildi = useRef<string | null>(null);
  /** Programın ortaladığı nokta (köy ya da seçili tesis); kullanıcı haritayı kaydırana kadar ortada tutulur */
  const merkezTut = useRef<L.LatLng | null>(null);
  /** Süren uçuşun hedef yakınlığı (uçarken boyut değişirse uçuş yeni boyutla yeniden başlar) */
  const ucus = useRef<number | null>(null);
  const sonKume = useRef('');
  const { koyu } = useTema();

  useEffect(() => {
    if (!kap.current) return;
    const m = L.map(kap.current, { zoomControl: !kucuk, attributionControl: true, preferCanvas: true, zoomSnap: .5, maxZoom: EN_YAKIN }).setView(MERKEZ, kucuk ? 13 : 9);
    m.attributionControl.setPrefix('');
    // Uzaktan bakınca simgeler küçük noktaya döner (il geneli okunur kalsın); yaklaşınca tür simgesi görünür
    const olcek = () => { const k = kap.current; if (!k) return; k.classList.toggle('harita-uzak', m.getZoom() < 11); k.dataset.yakinlik = String(m.getZoom()); };
    m.on('zoomend moveend viewreset', olcek); olcek();
    m.on('click', (e: L.LeafletMouseEvent) => tiklaRef.current?.(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)));
    // Dokunmatik ekranda basılı tutma, bilgisayarda sağ tık (Leaflet ikisini de 'contextmenu' olarak bildirir)
    m.on('contextmenu', (e: L.LeafletMouseEvent) => uzunRef.current?.(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)));
    const alanBildir = () => { const b = m.getBounds(); alanRef.current?.({ s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() }); };
    m.on('moveend', alanBildir); const ilkAlan = setTimeout(alanBildir, 0);
    katman.current = { h: L.layerGroup().addTo(m), b: L.layerGroup().addTo(m), s: L.layerGroup().addTo(m), t: L.layerGroup().addTo(m), a: L.layerGroup().addTo(m), o: L.layerGroup().addTo(m), c: L.layerGroup().addTo(m) };
    harita.current = m;
    // Kullanıcı haritayı oynatana kadar boyut değişince kayıtlara yeniden sığdırılır
    let oynatti = false;
    const dokundu = () => { oynatti = true; merkezTut.current = null; };
    m.on('dragstart', dokundu); kap.current.addEventListener('wheel', dokundu, { passive: true }); kap.current.addEventListener('touchmove', dokundu, { passive: true });
    // Boyut değişince (kart açılıp kapanınca, telefonda klavye kapanınca) seçilen köy / tesis görünen alanın tam ortasında kalır
    const ro = new ResizeObserver(() => {
      m.invalidateSize({ pan: false });
      if (merkezTut.current && ucus.current) m.flyTo(merkezTut.current, ucus.current, { duration: .4 });
      else if (merkezTut.current) m.setView(merkezTut.current, m.getZoom(), { animate: false });
      else if (sonSinir.current && !oynatti) m.fitBounds(sonSinir.current, { padding: [30, 30], maxZoom: 13, animate: false });
    }); ro.observe(kap.current);
    return () => { clearTimeout(ilkAlan); ro.disconnect(); m.remove(); harita.current = null; };
  }, [kucuk]);

  useEffect(() => {
    const m = harita.current; if (!m) return;
    zeminK.current?.remove();
    const sade = yazisiz && zemin === 'sokak';
    const z = sade ? YAZISIZ[koyu ? 'koyu' : 'acik'] : ZEMIN[zemin];
    zeminK.current = L.tileLayer(z.url, { attribution: z.atif, maxZoom: EN_YAKIN, maxNativeZoom: z.max, className: koyu && zemin === 'sokak' && !sade ? 'karo-koyu' : '' }).addTo(m);
    kap.current?.classList.toggle('harita-yazisiz', !!yazisiz);
  }, [zemin, koyu, yazisiz]);

  useEffect(() => {
    const k = katman.current; if (!k) return;
    k.t.clearLayers(); isaretler.current.clear();
    // Açık arızası olan tesis kırmızı halkayla işaretlenir; tesise bağlı olmayan şebeke arızası ayrı üçgen simgeyle çizilir
    const arizaliTesis = new Map<number, number>();
    for (const f of arizalar) if (!KAPALI_DURUM.includes(f.durum) && f.tesisDbId != null && !f.nokta) arizaliTesis.set(f.tesisDbId, (arizaliTesis.get(f.tesisDbId) || 0) + 1);
    for (const t of tesisler) {
      if (t.lat == null || t.lon == null) continue;
      const ar = t.dbId != null ? arizaliTesis.get(t.dbId) || 0 : 0;
      const sinif = ['ti', `ti--${t.tur}`, t.durum === 'pasif' && 'ti--pasif', (ar || t.durum === 'ariza') && 'ti--ariza', t.konumYaklasik && 'ti--yaklasik', kucuk && 'ti--buyuk'].filter(Boolean).join(' ');
      const mk = L.marker([t.lat, t.lon], { icon: L.divIcon({ className: sinif, html: `${simgeHtml(t.tur)}${ar ? `<b class="ti__rozet">${ar}</b>` : ''}`, iconSize: [28, 28], iconAnchor: [14, 14] }), keyboard: false, riseOnHover: true });
      mk.bindTooltip(`<b>${kacis(t.kod)}</b><br>${kacis(TUR[t.tur].ad)} · ${kacis(t.koy || t.ilce)}${ar ? `<br><span style="color:#d92d20">${ar} açık arıza</span>` : t.durum === 'pasif' ? '<br>Pasif' : ''}`, { direction: 'top', offset: [0, -12] });
      mk.on('click', () => secRef.current?.(t.id));
      mk.addTo(k.t); mk.getElement()?.setAttribute('data-kod', t.kod); isaretler.current.set(t.id, mk);
    }
    k.a.clearLayers();
    for (const f of arizalar) {
      if (KAPALI_DURUM.includes(f.durum)) continue;
      const t = f.nokta || (f.tesisDbId != null ? tesisler.find(x => x.dbId === f.tesisDbId) : null);
      if (!f.nokta && t) continue; // tesisin üzerinde zaten kırmızı halka var
      const lat = (t as { lat?: number | null })?.lat, lon = (t as { lon?: number | null })?.lon;
      if (lat == null || lon == null) continue;
      L.marker([lat, lon], { icon: L.divIcon({ className: 'ariza-isaret', html: `<span>${simge('ariza', AlertTriangle)}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }), keyboard: false, zIndexOffset: 500 })
        .bindTooltip(`<b>${kacis(f.no)}</b><br>${kacis(f.tur)}`, { direction: 'top', offset: [0, -12] }).on('click', () => arizaSecRef.current?.(f)).addTo(k.a);
    }
    // Kapananlar: ekibin sahada aldığı nokta, yoksa bağlı tesisin yeri (tesis simgesini örtmesin diye köşesine)
    for (const f of kapananlar || []) {
      const t = f.nokta ? null : tesisler.find(x => x.dbId === f.tesisDbId && f.tesisDbId != null);
      const lat = f.nokta?.lat ?? t?.lat, lon = f.nokta?.lon ?? t?.lon;
      if (lat == null || lon == null) continue;
      L.marker([lat, lon], { icon: L.divIcon({ className: 'ariza-isaret ariza-isaret--kapali', html: `<span>${simge('ariza', AlertTriangle)}</span>`, iconSize: [22, 22], iconAnchor: f.nokta ? [11, 11] : [-4, 24] }), keyboard: false, zIndexOffset: 400 })
        .bindTooltip(`<b>${kacis(f.no)}</b><br>${kacis(f.tur)}<br>${kacis(f.koy || f.tesisKoy || f.ilce)}${f.kapandi ? ` · kapandı ${kacis(tarih(f.kapandi))}` : ''}`, { direction: 'top', offset: [0, -12] })
        .on('click', () => arizaSecRef.current?.(f)).addTo(k.a);
    }
    k.h.clearLayers();
    // Her hat kendi grubunun renginde (Hat 1 mavi, Hat 2 kırmızı …); altında beyaz kenar, zeminde okunur kalsın
    const gor = hatGorunumleri(hatlar);
    for (const h of hatlar) if (h.noktalar.length > 1) {
      const g = gor.get(h.id); const renk = g?.renk || HAT_TURU[h.tur]?.renk || '#1366d6';
      L.polyline(h.noktalar, { color: '#fff', weight: 7, opacity: .7, interactive: false }).addTo(k.h);
      L.polyline(h.noktalar, { color: renk, weight: 4, opacity: .95, dashArray: h.tur === 'og' ? '8 6' : undefined })
        .bindTooltip(`<b>${kacis(g?.ad || HAT_TURU[h.tur]?.ad || h.tur)}</b>${g && g.ad !== g.tur ? ` · ${kacis(g.tur)}` : ''} · ${kacis(uzunlukYaz(uzunluk(h.noktalar)))}${h.aciklama ? `<br>${kacis(h.aciklama)}` : ''}`, { sticky: true }).addTo(k.h);
    }
    // İl geneline sığdırma yalnız gösterilen tesis kümesi değişince yapılır (arıza listesi yenilenince harita zıplamasın)
    const kume = `${tesisler.length}:${tesisler[0]?.id}:${tesisler[tesisler.length - 1]?.id}`;
    if (sinirla && !odak && tesisler.length > 0 && !kucuk && kume !== sonKume.current && !(secili && tesisler.some(x => x.id === secili))) {
      sonKume.current = kume;
      const b = L.latLngBounds(tesisler.filter(t => t.lat != null).map(t => [t.lat!, t.lon!] as [number, number]));
      if (b.isValid()) { sonSinir.current = b; harita.current?.fitBounds(b, { padding: [30, 30], maxZoom: 13, animate: false }); }
    }
    if (secili) {
      isaretler.current.get(secili)?.getElement()?.classList.add('ti--secili');
      // Adresle açılan seçili tesise, kayıtlar yüklenince bir kez gidilir
      const t = tesisler.find(x => x.id === secili);
      if (t?.lat != null && ucusYapildi.current !== secili && harita.current && !kucuk) { ucusYapildi.current = secili; sonSinir.current = null; merkezTut.current = L.latLng(t.lat, t.lon!); harita.current.setView([t.lat, t.lon!], Math.max(harita.current.getZoom(), 14), { animate: false }); }
    }
  }, [tesisler, arizalar, kapananlar, hatlar, kucuk, sinirla]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    for (const [id, mk] of isaretler.current) {
      const s = id === secili;
      mk.getElement()?.classList.toggle('ti--secili', s);
      mk.setZIndexOffset(s ? 1000 : 0);
    }
    const t = secili ? tesisler.find(x => x.id === secili) : null;
    if (t) { ucusYapildi.current = secili!; sonSinir.current = null; } // seçilen tesise gidildikten sonra boyut değişince il geneline geri dönülmez
    if (t?.lat != null && harita.current && !kucuk) {
      // Kart açılınca harita daralır; önce boyut güncellenir, sonra tesis görünen alanın ortasına getirilir
      merkezTut.current = L.latLng(t.lat, t.lon!);
      const m = harita.current; requestAnimationFrame(() => { m.invalidateSize({ pan: false }); if (merkezTut.current) { ucus.current = Math.max(m.getZoom(), 14); m.flyTo(merkezTut.current, ucus.current, { duration: .6 }); m.once('moveend', () => { ucus.current = null; }); } });
    }
  }, [secili]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = harita.current, k = katman.current; if (!m || !k || !odak) return;
    k.o.clearLayers();
    sonSinir.current = null;
    merkezTut.current = L.latLng(odak.lat, odak.lon);
    m.invalidateSize({ pan: false });
    m.setView(merkezTut.current, odak.z || 14, { animate: false });
    if (odak.etiket) L.marker([odak.lat, odak.lon], { icon: L.divIcon({ className: 'odak-isaret', html: '<span></span>', iconSize: [26, 26] }), keyboard: false, zIndexOffset: 600 }).bindTooltip(kacis(odak.etiket), { permanent: true, direction: 'top', offset: [0, -14] }).addTo(k.o);
  }, [odak?.lat, odak?.lon, odak?.etiket]); // eslint-disable-line react-hooks/exhaustive-deps

  // Su durumu halkaları (tesis simgesinin altında, renkli halka)
  useEffect(() => {
    const k = katman.current; if (!k) return; k.s.clearLayers();
    for (const h of halkalar || []) L.circleMarker([h.lat, h.lon], { radius: 17, color: h.renk, weight: 4, fillColor: h.renk, fillOpacity: .18, interactive: true }).bindTooltip(kacis(h.ipucu), { direction: 'top', offset: [0, -16] }).addTo(k.s);
  }, [halkalar]);
  // Akan su: hat her zaman dolu (mavi), pompa çalışırken üstünde kesik çizgi yürür. Hareket için SVG çizici gerekir (harita tuval çizicili).
  const akisK = useRef<{ g: L.LayerGroup; svg: L.SVG } | null>(null);
  const akisAnahtar = akis ? `${akis.hareket}:${akis.noktalar.map(p => p.join(',')).join(';')}` : '';
  useEffect(() => {
    const m = harita.current; if (!m || !akis) return;
    const svg = akisK.current?.svg ?? L.svg(), g = L.layerGroup().addTo(m); akisK.current = { g, svg };
    L.polyline(akis.noktalar, { renderer: svg, color: '#2e86de', weight: 7, opacity: .9, interactive: false }).addTo(g);
    if (akis.hareket) L.polyline(akis.noktalar, { renderer: svg, color: '#fff', weight: 3, opacity: .95, interactive: false, className: 'harita-akis' }).addTo(g);
    return () => { g.remove(); };
  }, [akisAnahtar]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { akisK.current = null; }, [kucuk]);
  const sigdirAnahtar = sigdir ? sigdir.map(p => p.join(',')).join(';') : '';
  useEffect(() => {
    const m = harita.current; if (!m || !sigdir?.length) return;
    const b = L.latLngBounds(sigdir); sonSinir.current = null; merkezTut.current = b.getCenter();
    m.invalidateSize({ pan: false }); m.fitBounds(b, { padding: [40, 40], maxZoom: 17, animate: false });
  }, [sigdirAnahtar]); // eslint-disable-line react-hooks/exhaustive-deps
  // Su ağı bağlantıları: tesisten depoya düz çizgi (tuvale çizilir, yüzlercesi hafif). Akış yönü oku ayrı katmanda ve yalnız
  // yakınlaştırınca (≥ 13) ekranda görünen bağlantılara konur: 900 bağlantıda bile telefonda kaydırma ağırlaşmaz.
  const bagAnahtar = baglar ? baglar.map(x => `${x.a}|${x.b}|${x.renk}|${x.kesik ? 1 : 0}`).join(';') : '';
  const baglarRef = useRef(baglar); baglarRef.current = baglar;
  const okK = useRef<L.LayerGroup | null>(null);
  useEffect(() => {
    const k = katman.current; if (!k) return; k.b.clearLayers();
    for (const x of baglar || []) {
      L.polyline([x.a, x.b], { color: '#fff', weight: 6, opacity: .75, interactive: false }).addTo(k.b);
      L.polyline([x.a, x.b], { color: x.renk, weight: 3, opacity: .95, dashArray: x.kesik ? '6 6' : undefined }).bindTooltip(kacis(x.ipucu), { sticky: true }).addTo(k.b);
    }
  }, [bagAnahtar]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = harita.current; if (!m) return;
    okK.current ??= L.layerGroup().addTo(m);
    const ciz = () => {
      const g = okK.current!; g.clearLayers();
      if (m.getZoom() < 13) return;
      const b = m.getBounds().pad(.1);
      let n = 0;
      for (const x of baglarRef.current || []) {
        const orta: [number, number] = [(x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2];
        if (!b.contains(orta) || ++n > 150) continue;
        const aci = Math.atan2(x.b[0] - x.a[0], x.b[1] - x.a[1]) * -180 / Math.PI;
        L.marker(orta, { icon: L.divIcon({ className: 'bag-ok', html: `<span style="transform:rotate(${aci.toFixed(0)}deg);color:${x.renk}">➤</span>`, iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false, keyboard: false }).addTo(g);
      }
    };
    ciz(); m.on('moveend zoomend', ciz);
    return () => { m.off('moveend zoomend', ciz); };
  }, [bagAnahtar, kucuk]);
  useEffect(() => () => { okK.current = null; }, [kucuk]);
  // Ölçüm / kesit çizgisi
  useEffect(() => {
    const k = katman.current; if (!k) return; k.c.clearLayers();
    if (!cizim?.length) return;
    if (cizim.length > 1) L.polyline(cizim, { color: '#f97316', weight: 4, dashArray: '8 6' }).addTo(k.c);
    cizim.forEach((p, i) => L.circleMarker(p, { radius: i === 0 || i === cizim.length - 1 ? 7 : 5, color: '#fff', weight: 2, fillColor: '#f97316', fillOpacity: 1, interactive: false }).bindTooltip(String(i + 1), { permanent: cizim.length < 12, direction: 'right', className: 'cizim-etiket', offset: [6, 0] }).addTo(k.c));
  }, [cizim]);
  // Kesit profilinde gezinilen yer
  const imlecK = useRef<L.CircleMarker | null>(null);
  useEffect(() => {
    const m = harita.current; if (!m) return;
    if (!imlec) { imlecK.current?.remove(); imlecK.current = null; return; }
    if (!imlecK.current) imlecK.current = L.circleMarker(imlec, { radius: 8, color: '#fff', weight: 3, fillColor: '#1366d6', fillOpacity: 1, interactive: false }).addTo(m);
    else imlecK.current.setLatLng(imlec);
  }, [imlec]);
  useEffect(() => { kap.current?.classList.toggle('harita-cizim', !!tikla); }, [tikla]);

  // ── Konumuma git: ilk basışta izin istenir; konum mavi nokta (çevresinde doğruluk halkası) olarak izlenir, her basışta harita oraya ortalanır
  const [konumDurum, setKonumDurum] = useState<'' | 'bekliyor' | 'var'>('');
  const [konumHata, setKonumHata] = useState('');
  const benK = useRef<{ nokta: L.CircleMarker; halka: L.Circle } | null>(null);
  const izle = useRef<number | null>(null);
  const ortala = useRef(false);
  useEffect(() => () => { if (izle.current != null) navigator.geolocation?.clearWatch(izle.current); benK.current?.nokta.remove(); benK.current?.halka.remove(); }, []);
  const konumumaGit = () => {
    setKonumHata('');
    const m = harita.current; if (!m) return;
    if (!window.isSecureContext || !navigator.geolocation) { setKonumHata('Bu cihaz ya da tarayıcı konum vermiyor.'); return; }
    if (benK.current && konumDurum === 'var') { const ll = benK.current.nokta.getLatLng(); merkezTut.current = ll; m.setView(ll, Math.max(m.getZoom(), 16)); }
    ortala.current = true;
    if (izle.current != null) return;
    setKonumDurum('bekliyor');
    izle.current = navigator.geolocation.watchPosition(p => {
      const mm = harita.current; if (!mm) return;
      const ll = L.latLng(p.coords.latitude, p.coords.longitude);
      // Harita tuval (canvas) ile çiziyor; mavi nokta tesislerin üstünde kalsın diye ayrı SVG katmanında çizilir
      if (!benK.current) { const r = L.svg({ pane: 'markerPane' }); benK.current = {
        halka: L.circle(ll, { radius: p.coords.accuracy, color: '#1366d6', weight: 1, fillColor: '#1366d6', fillOpacity: .12, interactive: false, renderer: r }).addTo(mm),
        nokta: L.circleMarker(ll, { radius: 8, color: '#fff', weight: 3, fillColor: '#1366d6', fillOpacity: 1, interactive: false, className: 'harita-ben', renderer: r }).addTo(mm)
      }; }
      else { benK.current.nokta.setLatLng(ll); benK.current.halka.setLatLng(ll).setRadius(p.coords.accuracy); }
      benK.current.nokta.bringToFront();
      setKonumDurum('var');
      if (ortala.current) { ortala.current = false; merkezTut.current = ll; mm.setView(ll, Math.max(mm.getZoom(), 16)); }
    }, e => {
      if (izle.current != null) navigator.geolocation.clearWatch(izle.current); izle.current = null; ortala.current = false;
      setKonumDurum(benK.current ? 'var' : '');
      setKonumHata(e.code === 1 ? 'Konum izni verilmedi. Adres çubuğundaki kilit simgesine dokunup bu siteye konum izni verin, sonra yeniden deneyin.' : 'Konumunuz bulunamadı. Telefonda konum (GPS) açık mı bakın, açık alanda yeniden deneyin.');
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 });
  };

  return <>
    <div ref={kap} className="harita-kap" role="application" aria-label={etiket} />
    {konumDugmesi && <button type="button" className="harita-konum" data-durum={konumDurum || undefined} aria-label="Konumuma git" title="Konumuma git" onClick={konumumaGit} aria-busy={konumDurum === 'bekliyor'}><LocateFixed aria-hidden /></button>}
    {konumDugmesi && konumHata && <div className="harita-ipucu harita-ipucu--eylem harita-konum-hata" role="alert">{konumHata}<button type="button" className="harita-konum-kapat" aria-label="Uyarıyı kapat" onClick={() => setKonumHata('')}><X size={16} aria-hidden /></button></div>}
  </>;
}
