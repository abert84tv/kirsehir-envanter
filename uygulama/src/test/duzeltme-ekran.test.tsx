// Ekran hataları: koordinat yazılabilsin, kayıt metni haritada / yazdırmada kod olarak çalışmasın,
// hizmet çalışanı hata sayfasını saklamasın.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import L from 'leaflet';
import { OturumSaglayici } from '@/data/oturum';
import { BildirimSaglayici, OnaySaglayici } from '@/ui/katman';
import { TesisFormu } from '@/pages/envanter/TesisFormu';
import { HatCizimi } from '@/pages/envanter/HatCizimi';
import { BildirimQrPenceresi } from '@/ui/BildirimQr';
import { canliKaynak } from '@/data/kaynak';
import type { Tesis } from '@/lib/tipler';

const sar = (qc: QueryClient, c: ReactNode) => <QueryClientProvider client={qc}><BildirimSaglayici><OnaySaglayici><OturumSaglayici>{c}</OturumSaglayici></OnaySaglayici></BildirimSaglayici></QueryClientProvider>;
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const yazHarf = (el: HTMLInputElement, metin: string) => { for (const h of metin) fireEvent.change(el, { target: { value: el.value + h } }); };

describe('elle koordinat', () => {
  it('ondalıklı sayı harf harf yazılabilir ve sayı olarak kaydedilir', async () => {
    const kaydet = vi.spyOn(canliKaynak, 'tesisKaydet').mockResolvedValue({ ok: true, data: 1 });
    const qc = new QueryClient(); qc.setQueryData(['canli', 'tesisler'], []);
    render(sar(qc, <TesisFormu acik kapat={() => {}} />));
    const enlem = screen.getByLabelText('Enlem') as HTMLInputElement, boylam = screen.getByLabelText('Boylam') as HTMLInputElement;
    yazHarf(enlem, '39.15'); yazHarf(boylam, '34,16');
    expect(enlem.value).toBe('39.15');
    expect(boylam.value).toBe('34,16');
    fireEvent.change(screen.getByLabelText('Köy / yerleşim'), { target: { value: 'Deneme' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
    await waitFor(() => expect(kaydet).toHaveBeenCalled());
    expect(kaydet.mock.calls[0][0]).toMatchObject({ lat: 39.15, lon: 34.16 });
  });
});

const KOTU = '<img src=x onerror=alert(1)>';
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as typeof ResizeObserver; // jsdom'da yok
describe('kayıt metni kod olarak çalışmaz', () => {
  it('hat çizim haritasındaki balonlarda', () => {
    const balon = vi.spyOn(L.Layer.prototype, 'bindTooltip');
    const qc = new QueryClient();
    qc.setQueryData(['canli', 'hatlar'], [{ id: 1, tesisDbId: 7, tur: 'isale', noktalar: [[39.1, 34.1], [39.2, 34.2]], aciklama: '', grup: KOTU }]);
    render(sar(qc, <HatCizimi tesis={{ id: 't7', dbId: 7, tur: 'depo', kod: KOTU, lat: 39.1, lon: 34.1 } as unknown as Tesis} kapat={() => {}} />));
    const metinler = balon.mock.calls.map(c => String(c[0]));
    expect(metinler.length).toBeGreaterThan(1);
    for (const m of metinler) expect(m).not.toContain('<img');
  });
  it('yazdırılan QR etiketinde', () => {
    let belge = '';
    vi.spyOn(window, 'open').mockReturnValue({ document: { write: (s: string) => { belge += s; }, close: () => {} } } as unknown as Window);
    render(sar(new QueryClient(), <BildirimQrPenceresi adres="https://ornek/yeni/bildir" baslik={KOTU} alt={KOTU} kapat={() => {}} />));
    fireEvent.click(screen.getByRole('button', { name: /Etiketi yazdır/ }));
    expect(belge).toContain('&lt;img');
    expect(belge).not.toContain('<img');
  });
});

describe('hizmet çalışanı', () => {
  it('hata sayfasını uygulama kabuğu olarak saklamaz', async () => {
    const put = vi.fn();
    let dinle: (e: unknown) => void = () => {};
    const self = { addEventListener: (ad: string, f: (e: unknown) => void) => { if (ad === 'fetch') dinle = f; }, skipWaiting() {}, clients: { claim() {} } };
    const caches = { open: async () => ({ put, addAll: async () => {} }), match: async () => undefined, keys: async () => [], delete: async () => true };
    const fetch = async () => ({ ok: false, status: 404, clone() { return this; } });
    new Function('self', 'caches', 'fetch', 'location', readFileSync('public/sw.js', 'utf8'))(self, caches, fetch, { origin: 'https://o' });
    let yanit: Promise<unknown> = Promise.resolve();
    dinle({ request: { method: 'GET', url: 'https://o/yeni/x', mode: 'navigate' }, respondWith: (p: Promise<unknown>) => { yanit = p; } });
    await yanit; await new Promise(r => setTimeout(r, 0));
    expect(put).not.toHaveBeenCalled();
  });
});
