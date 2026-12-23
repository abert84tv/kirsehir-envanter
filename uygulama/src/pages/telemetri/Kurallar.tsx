// Telemetri alarm kuralları: "Depo seviyesi %20'nin altına inerse uyar"
import { useState } from 'react';
import { BellPlus, Trash2, Pencil, SlidersHorizontal } from 'lucide-react';
import { Pencere, useOnay } from '@/ui/katman';
import { Alan, Bolumlu, BosDurum, Dugme, Giris, IkonDugme, Metin, Rozet, Secim, Serit, Anahtar } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import type { TelemetriKural } from '@/lib/sunucu';
import type { TelemetriCihaz } from '@/lib/tipler';
import { sayi } from '@/lib/bicim';

export const KANAL: Record<string, [string, string]> = { seviye: ['Seviye', '%'], klor: ['Klor', 'mg/L'], debi: ['Debi', 'L/s'], basinc: ['Basınç', 'bar'], akim: ['Akım', 'A'], gerilim: ['Gerilim', 'V'] };
const OP: Record<string, string> = { '<': 'altına inerse', '<=': 'altına inerse ya da eşitse', '>': 'üstüne çıkarsa', '>=': 'üstüne çıkarsa ya da eşitse' };
export const kuralYazi = (k: TelemetriKural) => `${(KANAL[k.kanal] || [k.kanal])[0]} ${sayi(k.esik, 2)} ${(KANAL[k.kanal] || ['', ''])[1]} ${OP[k.op] || k.op}`;
/** Telemetri ayarını sunucu yalnız yönetici, müdür ve mühendise açar */
export const kuralYetkisi = (rol?: string) => ['yonetici', 'mudur', 'muhendis'].includes(rol || '');

export function KuralBolumu({ cihazlar }: { cihazlar: TelemetriCihaz[] }) {
  const k = useVeri('telemetriKurallar');
  const { kullanici } = useOturum();
  const yonetir = kuralYetkisi(kullanici?.rol);
  const [form, setForm] = useState<TelemetriKural | null>(null);
  const kb = useKayitBildir(); const onay = useOnay();
  const sil = useYaz((id: number) => kaynak().telemetriKuralSil(id), ['telemetriKurallar']);
  const L = k.data || [];
  const yeni = (): TelemetriKural => ({ id: null, cihazId: cihazlar[0]?.id ?? 0, kanal: Object.keys(cihazlar[0]?.degerler || { seviye: 0 })[0] || 'seviye', op: '<', esik: 20, onem: 'uyari', aciklama: '', aktif: true });
  return (
    <section className="kart" style={{ marginTop: 'var(--s-5)' }}>
      <div className="kart__ust"><SlidersHorizontal size={18} aria-hidden /><h2 className="kart__baslik">Alarm kuralları</h2><Rozet>{L.length}</Rozet>
        {yonetir && cihazlar.length > 0 && <Dugme boy="kucuk" tur="ana" ikon={<BellPlus />} style={{ marginLeft: 'auto' }} onClick={() => setForm(yeni())}>Kural ekle</Dugme>}</div>
      <div className="kart__govde">
        {L.length ? <div className="liste-sade">{L.map(r => { const c = cihazlar.find(x => x.id === r.cihazId); return (
          <div key={r.id} className="liste-sade__oge" style={{ opacity: r.aktif ? 1 : .55 }}>
            <span style={{ flex: 1 }}><b>{kuralYazi(r)}</b><small>{r.cihazAd || c?.ad || 'Cihaz'}{c?.tesisKod ? ` · ${c.tesisKod}` : ''}{r.aciklama ? ` · ${r.aciklama}` : ''}{!r.aktif ? ' · kapalı' : ''}</small></span>
            <Rozet ton={r.onem === 'kritik' ? 'tehlike' : 'uyari'}>{r.onem === 'kritik' ? 'Kritik' : 'Uyarı'}</Rozet>
            {yonetir && <><IkonDugme etiket="Kuralı düzenle" kucuk onClick={() => setForm(r)}><Pencil /></IkonDugme>
              <IkonDugme etiket="Kuralı sil" kucuk onClick={async () => { if (!(await onay({ baslik: 'Kural silinsin mi?', metin: kuralYazi(r), evet: 'Kuralı sil', tehlike: true }))) return; try { await sil.mutateAsync(r.id!); kb.basari('Kural silindi.'); } catch (e) { kb.hata(e); } }}><Trash2 /></IkonDugme></>}
          </div>); })}</div>
          : <BosDurum ikon={<BellPlus />} baslik="Kural yok" aciklama={yonetir ? 'Bir ölçüm belli bir değeri geçince alarm açılması için kural ekleyin. Ör. depo seviyesi %20’nin altına inerse.' : 'Kuralları yönetici, müdür ya da mühendis tanımlar.'} />}
      </div>
      {form && <KuralPenceresi k={form} cihazlar={cihazlar} kapat={() => setForm(null)} />}
    </section>
  );
}

function KuralPenceresi({ k, cihazlar, kapat }: { k: TelemetriKural; cihazlar: TelemetriCihaz[]; kapat: () => void }) {
  const [g, setG] = useState({ ...k, esikY: String(k.esik) });
  const [hata, setHata] = useState('');
  const d = (y: Partial<typeof g>) => { setG(x => ({ ...x, ...y })); setHata(''); };
  const c = cihazlar.find(x => x.id === g.cihazId);
  const kanallar = [...new Set([...Object.keys(c?.degerler || {}), ...Object.keys(KANAL)])];
  const kb = useKayitBildir();
  const yaz = useYaz((x: TelemetriKural) => kaynak().telemetriKuralKaydet(x), ['telemetriKurallar']);
  const kaydet = async () => {
    const esik = Number(g.esikY.replace(',', '.'));
    if (!g.cihazId) return setHata('Cihazı seçin.');
    if (!g.esikY.trim() || !Number.isFinite(esik)) return setHata('Eşik değerini sayı olarak yazın.');
    const { esikY: _, ...kural } = g; void _;
    try { await yaz.mutateAsync({ ...kural, esik }); kb.basari(`Kural kaydedildi: ${kuralYazi({ ...kural, esik })}.`); kapat(); } catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik kapat={kapat} baslik={k.id ? 'Kuralı düzenle' : 'Yeni alarm kuralı'} ikon={<BellPlus size={18} />}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yaz.isPending} onClick={kaydet}>Kaydet</Dugme></>}>
      <form onSubmit={e => { e.preventDefault(); kaydet(); }} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <Alan etiket="Cihaz">{id => <Secim id={id} value={g.cihazId} onChange={e => d({ cihazId: Number(e.target.value) })}>{cihazlar.map(x => <option key={x.id} value={x.id}>{x.ad}{x.tesisKod ? ` · ${x.tesisKod}` : ''}</option>)}</Secim>}</Alan>
        <div className="izgara izgara--2">
          <Alan etiket="Ölçüm">{id => <Secim id={id} value={g.kanal} onChange={e => d({ kanal: e.target.value })}>{kanallar.map(x => <option key={x} value={x}>{(KANAL[x] || [x])[0]}</option>)}</Secim>}</Alan>
          <Alan etiket="Ne olursa?">{id => <Secim id={id} value={g.op} onChange={e => d({ op: e.target.value })}>{Object.entries(OP).map(([o, a]) => <option key={o} value={o}>{a}</option>)}</Secim>}</Alan>
          <Alan etiket="Eşik" birim={(KANAL[g.kanal] || ['', ''])[1]}>{id => <Giris id={id} inputMode="decimal" value={g.esikY} onChange={e => d({ esikY: e.target.value })} />}</Alan>
          <Alan etiket="Önem">{() => <Bolumlu etiket="Önem" deger={g.onem as 'uyari' | 'kritik'} degis={v => d({ onem: v })} secenek={[{ id: 'uyari', ad: 'Uyarı' }, { id: 'kritik', ad: 'Kritik' }]} />}</Alan>
        </div>
        <Alan etiket="Açıklama" ipucu="İsteğe bağlı.">{id => <Metin id={id} rows={2} value={g.aciklama} onChange={e => d({ aciklama: e.target.value })} placeholder="ör. Depo boşalmak üzere, pompayı kontrol edin" />}</Alan>
        <Anahtar acik={g.aktif} degis={v => d({ aktif: v })} etiket="Kural açık" />
        <Serit ton="bilgi">Önizleme: {c?.ad || 'Cihaz'} · {kuralYazi({ ...g, esik: Number(g.esikY.replace(',', '.')) || 0 })} → {g.onem === 'kritik' ? 'kritik' : 'uyarı'} alarmı açılır.</Serit>
        {hata && <Serit ton="tehlike">{hata}</Serit>}
        <button type="submit" hidden />
      </form>
    </Pencere>
  );
}
