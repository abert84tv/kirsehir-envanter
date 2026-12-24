// Uydurma örnek veri programdan kaldırıldı: deneme kipi yalnız otomatik testlerde açılabilir.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { denemeVar, kipOku } from '@/lib/kip';

afterEach(() => { vi.unstubAllEnvs(); localStorage.clear(); });
describe('deneme kipi', () => {
  it('programda kapalıdır: tarayıcıda eski seçim kalmış olsa da gerçek kip çalışır', () => {
    localStorage.setItem('ks2-kip', 'deneme');
    vi.stubEnv('MODE', 'production');
    expect(denemeVar()).toBe(false);
    expect(kipOku()).toBe('canli');
  });
});
