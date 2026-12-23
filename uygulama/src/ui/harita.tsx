// Uygulama içi harita (Leaflet) — eski programdaki ayrı pencereli (iframe) haritaların yerine tek bileşen.
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Tesis, Ariza, Hat } from '@/lib/tipler';
import { HAT_TURU, TUR, KAPALI_DURUM, type TesisTuru } from '@/lib/sabitler';
import { useTema } from '@/layout/tema';

export const MERKEZ: [number, number] = [39.2, 34.12];
export type Zemin = 'sokak' | 'uydu';
const ZEMIN: Record<Zemin, { url: string; atif: string; max: number }> = {
  sokak: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', atif: '© OpenStreetMap katkıcıları', max: 19 },
  uydu: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', atif: 'Görüntü © Esri', max: 19 }
};
const RENK: Record<TesisTuru, string> = { kuyu: '#1366d6', depo: '#0d9488', ag: '#d97706', ges: '#ca8a04', baca: '#7c3aed', vana: '#475569' };
const kacis = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export interface HaritaOz {
  tesisler?: Tesis[]; arizalar?: Ariza[]; hatlar?: Hat[]; secili?: string | null; sec?: (id: string) => void;
  zemin?: Zemin; odak?: { lat: number; lon: number; z?: number; etiket?: string } | null; kucuk?: boolean; sinirla?: boolean; etiket: string;
}
export function Harita({ tesisler = [], arizalar = [], hatlar = [], secili, sec, zemin = 'sokak', odak, kucuk, sinirla = true, etiket }: HaritaOz) {
  const kap = useRef<HTMLDivElement>(null);
  const harita = useRef<L.Map | null>(null);
  const zeminK = useRef<L.TileLayer | null>(null);
  const katman = useRef<{ t: L.LayerGroup; a: L.LayerGroup; h: L.LayerGroup; o: L.LayerGroup } | null>(null);
  const isaretler = useRef(new Map<string, L.CircleMarker>());
  const secRef = useRef(sec); secRef.current = sec;
  const sonSinir = useRef<L.LatLngBounds | null>(null);
  const { koyu } = useTema();

  useEffect(() => {
    if (!kap.current) return;
    const m = L.map(kap.current, { zoomControl: !kucuk, attributionControl: true, preferCanvas: true, zoomSnap: .5 }).setView(MERKEZ, kucuk ? 13 : 9);
    m.attributionControl.setPrefix('');
    katman.current = { h: L.layerGroup().addTo(m), t: L.layerGroup().addTo(m), a: L.layerGroup().addTo(m), o: L.layerGroup().addTo(m) };
    harita.current = m;
    // Kullanıcı haritayı oynatana kadar boyut değişince kayıtlara yeniden sığdırılır
    let oynatti = false;
    const dokundu = () => { oynatti = true; };
    m.on('dragstart', dokundu); kap.current.addEventListener('wheel', dokundu, { passive: true }); kap.current.addEventListener('touchstart', dokundu, { passive: true });
    const ro = new ResizeObserver(() => { m.invalidateSize(); if (sonSinir.current && !oynatti) m.fitBounds(sonSinir.current, { padding: [30, 30], maxZoom: 13, animate: false }); }); ro.observe(kap.current);
    return () => { ro.disconnect(); m.remove(); harita.current = null; };
  }, [kucuk]);

  useEffect(() => {
    const m = harita.current; if (!m) return;
    zeminK.current?.remove();
    const z = ZEMIN[zemin];
    zeminK.current = L.tileLayer(z.url, { attribution: z.atif, maxZoom: z.max, className: koyu && zemin === 'sokak' ? 'karo-koyu' : '' }).addTo(m);
  }, [zemin, koyu]);

  useEffect(() => {
    const k = katman.current; if (!k) return;
    k.t.clearLayers(); isaretler.current.clear();
    for (const t of tesisler) {
      if (t.lat == null || t.lon == null) continue;
      const mk = L.circleMarker([t.lat, t.lon], { radius: kucuk ? 8 : 6, color: '#fff', weight: 1.5, fillColor: t.durum === 'ariza' ? '#d92d20' : RENK[t.tur], fillOpacity: t.durum === 'pasif' ? .45 : .95 });
      mk.bindTooltip(`<b>${kacis(t.kod)}</b><br>${kacis(TUR[t.tur].ad)} · ${kacis(t.koy || t.ilce)}`, { direction: 'top', offset: [0, -6] });
      mk.on('click', () => secRef.current?.(t.id));
      mk.addTo(k.t); isaretler.current.set(t.id, mk);
    }
    k.a.clearLayers();
    for (const f of arizalar) {
      if (KAPALI_DURUM.includes(f.durum)) continue;
      const t = f.nokta || (f.tesisDbId != null ? tesisler.find(x => x.dbId === f.tesisDbId) : null);
      const lat = (t as { lat?: number | null })?.lat, lon = (t as { lon?: number | null })?.lon;
      if (lat == null || lon == null) continue;
      L.marker([lat, lon], { icon: L.divIcon({ className: 'ariza-isaret', html: '<span></span>', iconSize: [22, 22] }), keyboard: false, zIndexOffset: 500 })
        .bindTooltip(`<b>${kacis(f.no)}</b><br>${kacis(f.tur)}`, { direction: 'top', offset: [0, -10] }).addTo(k.a);
    }
    k.h.clearLayers();
    for (const h of hatlar) if (h.noktalar.length > 1) L.polyline(h.noktalar, { color: HAT_TURU[h.tur]?.renk || '#1366d6', weight: 3, opacity: .8, dashArray: h.tur === 'og' ? '6 6' : undefined }).bindTooltip(kacis(HAT_TURU[h.tur]?.ad || h.tur)).addTo(k.h);
    if (sinirla && !odak && tesisler.length > 0 && !kucuk) {
      const b = L.latLngBounds(tesisler.filter(t => t.lat != null).map(t => [t.lat!, t.lon!] as [number, number]));
      if (b.isValid()) { sonSinir.current = b; harita.current?.fitBounds(b, { padding: [30, 30], maxZoom: 13, animate: false }); }
    }
  }, [tesisler, arizalar, hatlar, kucuk, sinirla]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    for (const [id, mk] of isaretler.current) {
      const s = id === secili;
      mk.setStyle({ radius: s ? 11 : kucuk ? 8 : 6, weight: s ? 3 : 1.5, color: s ? '#0f172a' : '#fff' });
      if (s) mk.bringToFront();
    }
    const t = secili ? tesisler.find(x => x.id === secili) : null;
    if (t?.lat != null && harita.current && !kucuk) harita.current.flyTo([t.lat, t.lon!], Math.max(harita.current.getZoom(), 14), { duration: .6 });
  }, [secili]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = harita.current, k = katman.current; if (!m || !k || !odak) return;
    k.o.clearLayers();
    m.setView([odak.lat, odak.lon], odak.z || 14, { animate: !kucuk });
    if (odak.etiket) L.marker([odak.lat, odak.lon], { icon: L.divIcon({ className: 'odak-isaret', html: '<span></span>', iconSize: [26, 26] }), keyboard: false, zIndexOffset: 600 }).bindTooltip(kacis(odak.etiket), { permanent: true, direction: 'top', offset: [0, -14] }).addTo(k.o);
  }, [odak?.lat, odak?.lon, odak?.etiket]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={kap} className="harita-kap" role="application" aria-label={etiket} />;
}
