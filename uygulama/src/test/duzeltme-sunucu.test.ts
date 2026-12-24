// Sunucuya giden / sunucudan gelen biçim: konum notu kaybolmasın, numara iki kez alınmasın,
// hat listesi okunamadan hat yazılmasın, muhtar kendi işlevlerini kullansın.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc: (ad: string, arg: unknown) => ({ abortSignal: () => rpc(ad, arg) }) }) }));
vi.mock('@/lib/kip', async o => ({ ...(await o<typeof import('@/lib/kip')>()), yazmaAcik: () => true, kipOku: () => 'canli' }));

import * as S from '@/lib/sunucu';
import { canliKaynak, hatGuncelle } from '@/data/kaynak';
import { onbellekSahibi } from '@/data/sorgular';
import type { Ariza, Tesis } from '@/lib/tipler';

const depo = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: async (k: string) => depo.get(k), set: async (k: string, v: unknown) => void depo.set(k, v),
  del: async (k: string) => void depo.delete(k), keys: async () => [...depo.keys()]
}));

const satir = (d: Record<string, unknown>, kolon: boolean) => ({ id: 1, tur: 'kuyu', kod: 'K-1', konum_yaklasik: kolon, kaynak: 'Program girişi', veri: { d } });
beforeEach(() => { rpc.mockReset(); rpc.mockResolvedValue({ data: 1, error: null }); });

describe('konum yaklaşık ve kaynak bilgisi', () => {
  it('tesis kaydıyla birlikte saklanır', async () => {
    await S.tesisKaydet({ dbId: null, kod: 'K-1', tur: 'baca', durum: 'aktif', ilce: 'Merkez', koy: 'A', lat: 39, lon: 34, yil: '', barkod: '', foto: 0, surum: null, d: { ad: 'B1' }, konumYaklasik: true, kaynak: 'Şebeke projesi aktarımı' } as unknown as Tesis);
    expect(rpc.mock.calls[0][1].p_veri.d).toMatchObject({ ad: 'B1', _konumYaklasik: true, _kaynak: 'Şebeke projesi aktarımı' });
  });
  it('okunurken geri gelir', () => {
    expect(S.tesisSuret(satir({ _konumYaklasik: true, _kaynak: 'Haritadan' }, false))).toMatchObject({ konumYaklasik: true, kaynak: 'Haritadan' });
  });
  it('sonradan ölçülen konum, eski "yaklaşık" işaretini kaldırır', () => {
    expect(S.tesisSuret(satir({ _konumYaklasik: false }, true)).konumYaklasik).toBe(false);
    expect(S.tesisSuret(satir({}, true)).konumYaklasik).toBe(true);
  });
});

describe('arıza numarası', () => {
  it('bağlantı kopsa da aynı numara korunur (ikinci kayıt açılmaz)', async () => {
    rpc.mockImplementation(async (ad: string) => (ad === 'numara_al' ? { data: 'ARZ-2026-007', error: null } : { data: null, error: { message: 'Failed to fetch' } }));
    const a = { dbId: null, no: '', malzeme: [] } as unknown as Ariza;
    await canliKaynak.arizaKaydet(a);
    expect(a.no).toBe('ARZ-2026-007');
  });
});

describe('hat yazma', () => {
  it('güncel hat listesi okunamazsa hiçbir şey yazılmaz', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'Failed to fetch' } });
    const r = await hatGuncelle(1, () => []);
    expect(r.ok).toBe(false);
    expect(rpc.mock.calls.map(c => c[0])).toEqual(['hat_listesi']);
  });
  it('liste sunucudan taze okunur, yalnız o tesisin hatları işlenir', async () => {
    rpc.mockImplementation(async (ad: string) => ({ error: null, data: ad === 'hat_listesi' ? [{ id: 5, tesis_id: 1, tur: 'isale', noktalar: [[39, 34], [39.1, 34.1]] }, { id: 6, tesis_id: 2, tur: 'isale', noktalar: [] }] : 1 }));
    await hatGuncelle(1, mevcut => mevcut.map(h => ({ tur: h.tur, noktalar: h.noktalar, aciklama: 'x', grup: null })));
    expect(rpc.mock.calls[1][0]).toBe('hat_kaydet');
    expect(rpc.mock.calls[1][1].p_hatlar).toHaveLength(1);
  });
});

describe('muhtar hesabı', () => {
  it('yalnız muhtar işlevleriyle okur ve yazar', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await canliKaynak.muhtarTalepleri();
    await canliKaynak.muhtarTalepEkle({ konu: 'Su kesintisi', aciklama: 'İki gündür su yok', oncelik: 'Normal', tip: 'ariza' } as never, 'Ali');
    expect(rpc.mock.calls.map(c => c[0])).toEqual(['muhtar_talepleri', 'muhtar_talep_ekle']);
  });
});

describe('cihazdaki kopya', () => {
  it('başka kullanıcı girince önceki kullanıcının canlı kopyası silinir', async () => {
    depo.clear(); localStorage.clear();
    await onbellekSahibi('ali'); depo.set('ks2:canli:kurum', { veri: 1 });
    await onbellekSahibi('ali'); expect(depo.has('ks2:canli:kurum')).toBe(true);
    await onbellekSahibi('veli'); expect(depo.has('ks2:canli:kurum')).toBe(false);
  });
});
