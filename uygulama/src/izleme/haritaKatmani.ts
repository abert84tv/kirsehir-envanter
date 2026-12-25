// Haritada "Köylerde su durumu" katmanı: her izlenen deponun çevresine köyün su durumuna göre renkli halka.
// Yetki: Su izleme sayfası kapalı olan kullanıcıya katman gösterilmez.
import { modulEtkin } from '@/ortak/ayarlar';
import { useMemo } from 'react';
import { useOturum } from '@/data/oturum';
import { useVeri } from '@/data/sorgular';
import type { Tesis } from '@/lib/tipler';
import { useIzleme } from './veri';
import { useIzlemeAyar } from './ayar';
import { tumOzetler } from './alarm';
import { KOY_DURUM, saatMetni, type KoyDurum } from './hesap';

const RENK: Record<KoyDurum, string> = { bos: '#d92d20', kritik: '#ef4444', azaliyor: '#f59e0b', veri_yok: '#64748b', normal: '#16a34a' };
export const SU_HALKA_LEJANT: [string, string][] = (['bos', 'kritik', 'azaliyor', 'normal', 'veri_yok'] as KoyDurum[]).map(d => [`Su: ${KOY_DURUM[d].ad}`, RENK[d]]);
export function useSuDurumuHalkalari(tesisler: Tesis[], acik: boolean) {
  const { sayfa } = useOturum();
  const kurum = useVeri('kurum');
  const izinli = sayfa('izleme') !== 'yok' && modulEtkin(kurum.data?.modul, 'izleme');
  const q = useIzleme(24 * 7, { enabled: acik && izinli });
  const ayar = useIzlemeAyar();
  return useMemo(() => {
    if (!acik || !izinli || !q.data) return { izinli, halkalar: [], sorunlu: 0 };
    const { oz } = tumOzetler(q.data, Date.now(), ayar.data?.ayar.sinir);
    const halkalar: { lat: number; lon: number; renk: string; ipucu: string }[] = []; let sorunlu = 0;
    for (const i of q.data.istasyonlar) {
      const t = tesisler.find(x => x.dbId != null && x.dbId === i.depoTesisDbId); const o = oz.get(i.id);
      if (!t || t.lat == null || t.lon == null || !o) continue;
      if (o.durum !== 'normal') sorunlu++;
      halkalar.push({ lat: t.lat, lon: t.lon, renk: RENK[o.durum], ipucu: `${i.koy}: ${KOY_DURUM[o.durum].ad} · depo %${Math.round(o.doluluk ?? 0)} · kalan ${saatMetni(o.kalanSaat)}` });
    }
    return { izinli, halkalar, sorunlu };
  }, [acik, izinli, q.data, tesisler, ayar.data]);
}
