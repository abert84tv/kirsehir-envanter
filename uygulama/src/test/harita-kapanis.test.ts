// Harita kapanırken bekleyen tuval karesi silinmiş tuvale çizmeye çalışmamalı
// ("Cannot read properties of undefined (reading 'clearRect')").
import L from 'leaflet';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '@/ui/harita';

const eski = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  const sahte = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : () => {}) });
  HTMLCanvasElement.prototype.getContext = (() => sahte) as unknown as typeof eski;
});
afterAll(() => { HTMLCanvasElement.prototype.getContext = eski; });

describe('harita kapanışı', () => {
  it('yeniden çizim beklerken kapatılınca hata vermez', async () => {
    const hatalar: string[] = [];
    const yakala = (e: ErrorEvent) => { hatalar.push(e.message); e.preventDefault(); };
    window.addEventListener('error', yakala);
    const kap = document.createElement('div');
    Object.defineProperties(kap, { clientWidth: { value: 400 }, clientHeight: { value: 300 } });
    document.body.appendChild(kap);
    const m = L.map(kap, { preferCanvas: true, center: [39.1, 34.1], zoom: 10 });
    const nokta = L.circleMarker([39.1, 34.1]).addTo(m);
    nokta.setStyle({ color: '#000' });            // bir sonraki karede çizim istenir
    m.setView([39.11, 34.11], 11, { animate: false }); // taşınınca hemen çizilir, bekleyen kare unutulur
    m.remove();
    await new Promise(r => setTimeout(r, 80));
    window.removeEventListener('error', yakala);
    kap.remove();
    expect(hatalar).toEqual([]);
  });
});
