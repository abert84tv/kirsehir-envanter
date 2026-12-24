// Uyarı listesi: her uyarıdan tek dokunuşla arıza kaydı açılır (İşler bölümüne düşer). Arızaya çevrilen uyarıda arıza numarası görünür.
// Yetki: "Arıza kaydı açma" işlem yetkisi ve İşler sayfası kapalı değilse.
import { useState } from 'react';
import { Wrench } from 'lucide-react';
import { Dugme, Rozet } from '@/ui/temel';
import { goreli } from '@/lib/bicim';
import { useVeri } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { useBildir } from '@/ui/katman';
import { ArizaFormu } from '@/pages/isler/ArizaFormu';
import type { Ariza } from '@/lib/tipler';
import type { Oncelik } from '@/lib/sabitler';
import { useAyarDegistir, useIzlemeAyar, useIzlemeYetki } from './ayar';
import type { IzlemeAlarm } from './alarm';
import type { Istasyon } from './tipler';

/** Uyarı türüne göre arıza grubu ve türü (İşler'deki arıza listesiyle aynı adlar) */
const ESLE: Record<string, [string, string]> = {
  surucu: ['kuyu', 'Pompa çalışmıyor'], sebeke: ['kuyu', 'Diğer'], kacak: ['su', 'Boru kaçağı / sızıntı'], patlama: ['su', 'Boru patlağı'], gece: ['su', 'Boru kaçağı / sızıntı'],
  bos: ['su', 'Su yok / kesinti'], kritik: ['su', 'Su yok / kesinti'], azaliyor: ['depo', 'Diğer'], rf: ['depo', 'RF modülü arızası'], tasma: ['depo', 'Taşma'],
  klor: ['depo', 'Klor yetersiz / fazla'], ph: ['depo', 'Diğer'], iletkenlik: ['depo', 'Diğer'], bulaniklik: ['su', 'Bulanık / kirli su'], kapi: ['depo', 'Kapak / güvenlik'], veri: ['depo', 'Diğer']
};
const grupOf = (tur: string) => ESLE[tur]?.[0] || 'depo';
export function arizaBaslangic(a: IzlemeAlarm, i: Istasyon, acan: string): Partial<Ariza> {
  const [grup, tur] = ESLE[a.tur] || ['depo', 'Diğer'];
  return { grup, tur, ilce: i.ilce, koy: i.koy, oncelik: (a.onem === 'kritik' ? 'Acil' : 'Yüksek') as Oncelik, aciklama: `Su izleme uyarısı: ${a.baslik}. ${a.ayrinti}`, acan };
}
export function UyariListesi({ alarmlar, istasyonlar, sec }: { alarmlar: IzlemeAlarm[]; istasyonlar: Istasyon[]; sec?: (id: number) => void }) {
  const y = useIzlemeYetki();
  const { kullanici } = useOturum();
  const ayar = useIzlemeAyar();
  const degistir = useAyarDegistir();
  const tesisler = useVeri('tesisler', { enabled: y.arizaAc });
  const bildir = useBildir();
  const [form, setForm] = useState<IzlemeAlarm | null>(null);
  const bag = ayar.data?.ayar.arizaBag || {};
  const ist = form ? istasyonlar.find(x => x.id === form.istasyonId) : null;
  const tesisId = form && ist ? (grupOf(form.tur) === 'kuyu' ? ist.kuyuTesisDbId : grupOf(form.tur) === 'depo' ? ist.depoTesisDbId : null) : null;
  const tesis = tesisId != null ? (tesisler.data || []).find(t => t.dbId === tesisId) || null : null;
  return (
    <div className="liste-sade" data-test="uyari-listesi">
      {alarmlar.map(a => { const i = istasyonlar.find(x => x.id === a.istasyonId); const b = bag[a.anahtar]; return (
        <div key={a.anahtar} className="liste-sade__oge" style={{ flexWrap: 'wrap' }}>
          {sec && i ? <button type="button" onClick={() => sec(i.id)} style={{ flex: 1, minWidth: 200, textAlign: 'left', background: 'none', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }}>
            <b>{i.koy}: {a.baslik}</b><small style={{ display: 'block' }}>{a.ayrinti}{a.zaman ? ` · ${goreli(new Date(a.zaman).toISOString())}` : ''}{a.devreyeAlma ? ' · devreye alma döneminde, yalnız mühendise' : ''}</small></button>
            : <span style={{ flex: 1, minWidth: 200 }}><b>{a.baslik}</b><small>{a.ayrinti}</small></span>}
          <Rozet ton={a.onem === 'kritik' ? 'tehlike' : 'uyari'}>{a.onem === 'kritik' ? 'Kritik' : 'Uyarı'}</Rozet>
          {b ? <Rozet ton="bilgi">Arıza {b.no}</Rozet> : y.arizaAc && i && <Dugme boy="kucuk" ikon={<Wrench size={14} />} onClick={() => setForm(a)}>Arıza kaydı aç</Dugme>}
        </div>); })}
      {form && ist && <ArizaFormu acik kapat={() => setForm(null)} tesis={tesis} baslangic={arizaBaslangic(form, ist, kullanici?.ad || '')}
        kaydedildi={async no => { const r = await degistir('arizaBag', x => ({ ...x, arizaBag: { ...x.arizaBag, [form.anahtar]: { no: no || 'açıldı', zaman: new Date().toISOString(), kim: kullanici?.ad || '' } } }));
          if (!r.ok) bildir({ ton: 'uyari', metin: `Arıza açıldı; uyarıyla bağı kaydedilemedi: ${r.err}` }); setForm(null); }} />}
    </div>
  );
}
