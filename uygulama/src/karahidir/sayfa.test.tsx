// Karahıdır sayfası: saha görünümü, grafikler ve raporlar
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BildirimSaglayici } from '@/ui/katman';
import { KarahidirIcerik } from './KarahidirSayfasi';
import { sahaBul } from './saha';
import { SAYFALAR } from '@/layout/menu';
import type { Tesis } from '@/lib/tipler';

vi.mock('@/ui/harita', () => ({ Harita: () => <div data-test="harita" /> }));
vi.mock('@/ortak/kesit', () => ({ rakimGetir: async () => { throw new Error('ağ yok'); } }));
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as typeof ResizeObserver;
afterEach(() => { cleanup(); localStorage.clear(); });

const t = (kod: string, lat: number, lon: number, dbId: number) => ({ id: 't' + dbId, dbId, kod, tur: dbId === 1 ? 'kuyu' : 'depo', durum: 'aktif', lat, lon, koy: 'Karahıdır', ilce: 'Merkez', d: {} }) as unknown as Tesis;
const saha = sahaBul([t('KS-KUY-0042', 39.38, 34.12, 1), t('KS-DEP-0002', 39.366, 34.092, 2), t('KS-DEP-0001', 39.367, 34.089, 3), t('KS-DEP-0003', 39.363, 34.09, 4)], [])!;
const ac = () => render(<MemoryRouter><BildirimSaglayici><KarahidirIcerik saha={saha} /></BildirimSaglayici></MemoryRouter>);

describe('Karahıdır sayfası', () => {
  it('menüde yalnız kendi 3B anahtarına bağlıdır (ayar yokken açık)', () => {
    const s = SAYFALAR.find(x => x.yol === '/karahidir')!;
    expect(s).toBeTruthy();
    expect(s.modul).toBe('karahidir');
  });
  it('saha: biriktirme deposu, pompa ve üç depo kesitte görünür; benzetim olduğu söylenir', () => {
    ac();
    const sema = screen.getByRole('img', { name: /Karahıdır kesiti/ });
    for (const ad of ['Biriktirme deposu', 'DEP-0002', 'DEP-0001', 'DEP-0003']) expect(sema.textContent).toContain(ad);
    // su kuyuya cazibeyle gelir: giriş borusu çizilir ve debisi yazılır
    expect(sema.querySelector('[data-hat="kaynak"]')).toBeTruthy();
    expect(sema.textContent).toContain('cazibeyle');
    expect(screen.getAllByText(/benzetim/i).length).toBeGreaterThan(0);
  });
  it('arıza denemesi açılınca uyarı çıkar', () => {
    ac();
    fireEvent.click(screen.getByRole('switch', { name: /Elektrik kesintisi/ }));
    expect(screen.getByTestId('kh-uyarilar').textContent).toContain('Elektrik yok');
  });
  it('grafikler: dönem seçici, göstergeler ve dört deponun seviyesi', () => {
    ac();
    fireEvent.click(screen.getByRole('tab', { name: 'Grafikler' }));
    expect(screen.getByRole('group', { name: 'Dönem' })).toBeTruthy();
    expect(screen.getByTestId('kh-gostergeler').textContent).toContain('Pompalanan su');
    expect(screen.getAllByRole('img', { name: /doluluğu/ })).toHaveLength(4);
    expect(screen.getByRole('img', { name: /Pompa hangi saatlerde/ })).toBeTruthy();
  });
  it('raporlar: tür seçilir, tablo ve dışa aktarma gelir', () => {
    ac();
    fireEvent.click(screen.getByRole('tab', { name: 'Raporlar' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Rapor' }), { target: { value: 'su' } });
    expect(screen.getByRole('button', { name: /Dışa aktar/ })).toBeTruthy();
    expect(screen.getAllByText('Verilemeyen').length).toBeGreaterThan(0);
  });
});
