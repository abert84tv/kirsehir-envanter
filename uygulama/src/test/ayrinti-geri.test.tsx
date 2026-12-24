// Telefon düzeninde kart açılır açılmaz (ya da başka karta geçince) kendiliğinden kapanmamalı;
// geri tuşu ise kartı kapatmaya devam etmeli.
import { StrictMode } from 'react';
import { render, cleanup, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});
import { AyrintiPanel } from '@/layout/Sayfa';

const bekle = () => act(() => new Promise<void>(r => setTimeout(r, 60)));
const panel = (kapat: () => void, ad: string) => <AyrintiPanel key={ad} etiket={ad} baslik={ad} kapat={kapat}>x</AyrintiPanel>;
// Tarayıcıda back() sonradan gelen bir popstate üretir; araya pushState girse de olay yine gelir (Chrome'da ölçüldü).
// jsdom bunu yapmadığı için taklit edilir.
beforeEach(() => { vi.spyOn(history, 'back').mockImplementation(() => { setTimeout(() => dispatchEvent(new PopStateEvent('popstate')), 5); }); });
afterEach(async () => { cleanup(); await new Promise(r => setTimeout(r, 60)); vi.restoreAllMocks(); history.replaceState(null, ''); });

describe('telefonda ayrıntı kartı', () => {
  it('açılınca açık kalır (geliştirme kipinin çift etkisiyle de)', async () => {
    const kapat = vi.fn();
    render(<StrictMode>{panel(kapat, 'a')}</StrictMode>);
    await bekle();
    expect(kapat).not.toHaveBeenCalled();
  });
  it('bir karttan diğerine geçince yeni kart açık kalır', async () => {
    const ilk = vi.fn(), ikinci = vi.fn();
    const { rerender } = render(panel(ilk, 'liste'));
    await bekle();
    rerender(panel(ikinci, 'tesis'));
    await bekle();
    expect(ikinci).not.toHaveBeenCalled();
  });
  it('geri tuşu kartı kapatır', async () => {
    const kapat = vi.fn();
    render(<StrictMode>{panel(kapat, 'a')}</StrictMode>);
    await bekle();
    history.back();
    await bekle();
    expect(kapat).toHaveBeenCalledTimes(1);
  });
  it('kart kapanınca eklediği geçmiş kaydı geri alınır', async () => {
    history.pushState({ sayfa: 1 }, '');
    const { unmount } = render(panel(vi.fn(), 'a'));
    await bekle();
    expect(history.state).toEqual({ ayrinti: 1 });
    unmount();
    await bekle();
    expect(history.back).toHaveBeenCalledTimes(1);
  });
});
