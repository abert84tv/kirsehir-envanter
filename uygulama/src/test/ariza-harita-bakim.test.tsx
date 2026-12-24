// Arıza noktası ve haritadaki yeri, basılı tutup tesis ekleme, tesis kartında bakım geçmişi.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { OturumSaglayici } from '@/data/oturum';
import { BildirimSaglayici, OnaySaglayici } from '@/ui/katman';
import { Harita } from '@/ui/harita';
import { TesisAyrinti } from '@/pages/envanter/TesisAyrinti';
import { denemeKaynak } from '@/data/kaynak';
import { isoTarih } from '@/lib/bicim';
import { sonBakim } from '@/ortak/tesis';
import { bakimKayitlari, bakimNotu } from '@/ortak/bakim';
import { konumAlinsinMi, noktaAl } from '@/ortak/konum';
import type { Ariza, Tesis } from '@/lib/tipler';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as typeof ResizeObserver; // jsdom'da yok
vi.mock('idb-keyval', () => ({ get: async () => undefined, set: async () => {}, del: async () => {}, clear: async () => {}, keys: async () => [] })); // jsdom'da IndexedDB yok
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const ariza = (x: Partial<Ariza>) => ({ id: 'f1', dbId: 1, no: 'ARZ-2026-009', tesisDbId: null, tur: 'Boru patlağı', durum: 'atandi', nokta: null, koy: 'Güzler', ilce: 'Merkez', ...x }) as Ariza;
const depo = { id: 't7', dbId: 7, tur: 'depo', kod: 'KS-DEP-0007', durum: 'aktif', ilce: 'Merkez', koy: 'Güzler', lat: 39.1, lon: 34.1, d: {}, yil: '', foto: 0, barkod: '', kaynak: '', surum: 1, konumYaklasik: false, yazilabilir: true } as unknown as Tesis;

describe('bakım tarihi', () => {
  it('eski programın gg.aa.yyyy yazdığı tarih doğru okunur', () => {
    expect(isoTarih('05.12.2026')).toBe('2026-12-05');
    expect(isoTarih('2026-12-05')).toBe('2026-12-05');
    expect(isoTarih('')).toBeNull();
    expect(sonBakim({ ...depo, d: { bakim: '25.12.2026' } })).toBe('2026-12-25');
  });
  it('bakım kaydı iki programda da aynı notla tutulur', () => {
    expect(bakimNotu('2026-12-05', 'Klor cihazı temizlendi', 'Tuz 2 kg')).toBe('BAKIM 05.12.2026 — Klor cihazı temizlendi · Malzeme: Tuz 2 kg');
    const liste = bakimKayitlari([
      { id: 1, tesisDbId: 7, metin: 'BAKIM 01.03.2026 — Kapak boyandı', yazan: 'Ali', yazildi: '2026-03-01T10:00:00Z' },
      { id: 2, tesisDbId: 7, metin: 'Kapak paslanmış', yazan: 'Ali', yazildi: '2026-03-02T10:00:00Z' },
      { id: 3, tesisDbId: 7, metin: 'BAKIM 05.12.2026 — Klor cihazı temizlendi · Malzeme: Tuz 2 kg · cihaz eski', yazan: 'Veli', yazildi: '2026-12-05T10:00:00Z' }
    ]);
    expect(liste).toEqual([
      { id: 3, tarih: '2026-12-05', is: 'Klor cihazı temizlendi', ek: 'Malzeme: Tuz 2 kg · cihaz eski', yazan: 'Veli' },
      { id: 1, tarih: '2026-03-01', is: 'Kapak boyandı', ek: '', yazan: 'Ali' }
    ]);
  });
});

describe('arıza noktası', () => {
  it('yalnız ekibin sahadaki adımlarında ve nokta yokken alınır', () => {
    expect(konumAlinsinMi(ariza({ durum: 'atandi' }), 'sahada')).toBe(true);
    expect(konumAlinsinMi(ariza({ durum: 'bekleme' }), 'sahada')).toBe(true);
    expect(konumAlinsinMi(ariza({ durum: 'sahada' }), 'kontrol')).toBe(true);
    expect(konumAlinsinMi(ariza({ durum: 'kontrol' }), 'sahada')).toBe(false); // operatörün geri göndermesi
    expect(konumAlinsinMi(ariza({ durum: 'mudur_onayi' }), 'cozuldu')).toBe(false); // ofisteki onay
    expect(konumAlinsinMi(ariza({ durum: 'sahada', nokta: { lat: 39, lon: 34 } }), 'kontrol')).toBe(false);
  });
  const konumVer = (latitude: number, longitude: number) => vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude, longitude, accuracy: 12.4 } } as GeolocationPosition) } });
  it('cihaz konumu yuvarlanır; il dışındaki konum yazılmaz', async () => {
    konumVer(39.1234567, 34.1234567);
    await expect(noktaAl()).resolves.toEqual({ nokta: { lat: 39.123457, lon: 34.123457 }, noktaDogruluk: 12 });
    konumVer(41, 29);
    await expect(noktaAl()).resolves.toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('harita', () => {
  it('basılı tutulan (sağ tıklanan) nokta bildirilir', () => {
    const uzunBas = vi.fn();
    render(<Harita etiket="Harita" uzunBas={uzunBas} />);
    fireEvent.contextMenu(screen.getByRole('application', { name: 'Harita' }));
    expect(uzunBas).toHaveBeenCalledOnce();
  });
  it('kapanan arızalar ayrı simgeyle çizilir; tesise bağlıysa tesisin yerinde', () => {
    render(<Harita etiket="Harita" tesisler={[depo]} kapananlar={[
      ariza({ id: 'f1', durum: 'cozuldu', nokta: { lat: 39.2, lon: 34.2 } }),
      ariza({ id: 'f2', durum: 'cozuldu', tesisDbId: 7 }),
      ariza({ id: 'f3', durum: 'cozuldu' }) // yeri bilinmiyor
    ]} />);
    expect(document.querySelectorAll('.ariza-isaret--kapali')).toHaveLength(2);
  });
});

describe('tesis kartında bakım', () => {
  const kur = () => {
    localStorage.clear(); localStorage.setItem('ks2-kip', 'deneme'); // oturum: deneme kipindeki müdür
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    qc.setQueryData(['deneme', 'notlar'], [{ id: 1, tesisDbId: 7, metin: 'BAKIM 01.03.2026 — Kapak boyandı', yazan: 'Ali', yazildi: '2026-03-01T10:00:00Z' }]);
    qc.setQueryData(['deneme', 'arizalar'], []); qc.setQueryData(['deneme', 'hatlar'], []); qc.setQueryData(['deneme', 'tesisler'], [depo]);
    render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/envanter?sekme=bakim']}><BildirimSaglayici><OnaySaglayici><OturumSaglayici><TesisAyrinti tesis={depo} kapat={() => {}} /></OturumSaglayici></OnaySaglayici></BildirimSaglayici></MemoryRouter></QueryClientProvider>);
  };
  it('eski bakımlar listelenir ve yeni bakım tesise yazılır', async () => {
    const notEkle = vi.spyOn(denemeKaynak, 'notEkle').mockResolvedValue({ ok: true, data: 1 });
    const tesisKaydet = vi.spyOn(denemeKaynak, 'tesisKaydet').mockResolvedValue({ ok: true, data: 7 });
    kur();
    fireEvent.click(screen.getByRole('tab', { name: /Bakım/ }));
    expect(screen.getByText('Kapak boyandı')).toBeTruthy();
    fireEvent.change(await screen.findByLabelText('Bakım tarihi'), { target: { value: '2026-12-05' } });
    fireEvent.change(screen.getByLabelText('Yapılan iş'), { target: { value: 'Klor cihazı temizlendi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bakımı kaydet' }));
    await waitFor(() => expect(tesisKaydet).toHaveBeenCalled());
    expect(notEkle.mock.calls[0].slice(0, 2)).toEqual([7, 'BAKIM 05.12.2026 — Klor cihazı temizlendi']);
    expect(tesisKaydet.mock.calls[0][0].d.bakim).toBe('05.12.2026');
  });
});
