// "Nasıl yapılır?" rehberi: hiç bilmeyen kişi için, rolüne göre kısa adım listeleri.
// Her rehberin "Bana göster" düğmesi doğru sayfayı açar. Bilgi metinleri burada, uygulamanın kendi sözleri.
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Users, CheckCircle2, Database, Smartphone, Search, ChevronDown, ArrowRight, Package, LifeBuoy } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Dugme } from '@/ui/temel';
import { useOturum } from '@/data/oturum';

export interface Rehber { id: string; ikon: ReactNode; baslik: string; kim: string; yetki?: string; adimlar: string[]; git?: string; ipucu?: string }
export const REHBERLER: Rehber[] = [
  { id: 'ariza', ikon: <AlertTriangle />, baslik: 'Arıza bildirmek', kim: 'Herkes (izleyici hariç)', yetki: 'arizaAc', git: '/isler?yeni=1',
    adimlar: ['Üstteki mavi “Arıza bildir” düğmesine basın.', 'Ne arızalandığını seçin: kuyu, depo, elektrik…', 'Tesisin kodunu ya da köy adını yazın, listeden seçin.', '“Sorun ne?” bölümünden en yakın seçeneği seçin.', '“Arızayı aç” deyin. Kayıt numarası kendiliğinden verilir.'],
    ipucu: 'Tesis sayfasındaki “Arıza aç” düğmesi tesisi kendiliğinden seçer.' },
  { id: 'ata', ikon: <Users />, baslik: 'Arızaya ekip atamak', kim: 'Operatör', yetki: 'assign', git: '/isler',
    adimlar: ['“İşler” sayfasını açın; yeni arızalar “Yeni” sütunundadır.', 'Arızaya dokunun, sağda ayrıntısı açılır.', '“Ekip ata” deyin, ekibi seçip “Ata”ya basın.', 'Ekip işi kendi telefonunda “İşler” ekranında görür.'] },
  { id: 'saha', ikon: <Smartphone />, baslik: 'Sahada işi yürütmek', kim: 'Ekip şefi', yetki: 'write', git: '/isler',
    adimlar: ['Telefonda alttaki “İşler”e dokunun.', 'Size atanan arızayı açın.', 'Yola çıkınca “Sahaya çıkıldı” deyin.', 'İş bitince “İş bitti, onaya gönder” deyin.', 'Parça bekliyorsanız “Beklemeye al” deyin; iş kaybolmaz.'] },
  { id: 'onay', ikon: <CheckCircle2 />, baslik: 'İşi onaylayıp kapatmak', kim: 'Operatör ve müdür', git: '/isler',
    adimlar: ['Ekip işi bitirince arıza “Kontrolde” sütununa geçer.', 'Operatör kontrol edip “Ön onay ver” der.', 'Müdür “Onayla ve kapat” der; arıza kapanır.', 'Eksik varsa “Sahaya iade et” ya da “Geri gönder” ile geri yollanır.'],
    ipucu: 'Her arızanın ayrıntısında “Sıradaki adım” satırı işin kimde olduğunu yazar.' },
  { id: 'tesis', ikon: <Database />, baslik: 'Tesis eklemek ya da düzeltmek', kim: 'Müdür, mühendis', yetki: 'create', git: '/envanter',
    adimlar: ['“Envanter” sayfasında “Yeni tesis”e basın.', 'Türünü, ilçesini ve köyünü seçin. Kod kendiliğinden verilir.', 'Sahadaysanız “Konumumu al” ile yerini işaretleyin.', 'Bilmediğiniz alanları boş bırakın, sonra doldurulabilir.', 'Var olan tesisi düzeltmek için tesise dokunup “Düzenle” deyin.'] },
  { id: 'ekip', ikon: <Users />, baslik: 'Ekip ve personel tanımlamak', kim: 'Müdür, mühendis', yetki: 'ekipYonet', git: '/ekipler?sekme=personel',
    adimlar: ['“Ekipler” sayfasında “Personel” sekmesine geçin.', '“Personel ekle” ile kişiyi adı, mesleği ve telefonuyla ekleyin.', '“Ekipler” sekmesinde “Ekip ekle” deyin.', 'Ekibe ad verin, üyeleri işaretleyin, birini “Şef yap”ın.', 'Ekip artık arızaya ekip atarken listede çıkar.'] },
  { id: 'ambar', ikon: <Package />, baslik: 'Stoku ve kritik malzemeyi görmek', kim: 'Herkes', git: '/ambar',
    adimlar: ['“Ambar” sayfasını açın.', '“Kritik” düğmesi azalan malzemeleri gösterir.', 'Malzemeye dokunun; hangi ambarda ve hangi ekipte ne kadar olduğu görünür.'] },
  { id: 'ara', ikon: <Search />, baslik: 'Bir şeyi hızlı bulmak', kim: 'Herkes',
    adimlar: ['En üstteki arama kutusuna dokunun (bilgisayarda Ctrl + K).', 'Tesis kodu, köy adı, arıza numarası ya da sayfa adı yazın.', 'Sonuca dokunun; doğrudan açılır.'] }
];

export function YardimPenceresi({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const { yetki, kip } = useOturum();
  const git = useNavigate();
  const [ac, setAc] = useState<string | null>(null);
  const liste = REHBERLER.filter(r => !r.yetki || yetki(r.yetki));
  return (
    <Pencere acik={acik} kapat={kapat} baslik="Nasıl yapılır?" ikon={<LifeBuoy size={18} />}>
      <p style={{ color: 'var(--fg-2)', fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-3)' }}>Yapmak istediğiniz işe dokunun. Adımlar ve “Bana göster” düğmesi açılır.{kip === 'deneme' ? ' Deneme kipinde her şeyi gönül rahatlığıyla deneyebilirsiniz; gerçek kayıtlara dokunulmaz.' : ''}</p>
      <div className="rehber-liste">
        {liste.map(r => {
          const acikMi = ac === r.id;
          return (
            <section key={r.id} className="rehber" data-acik={acikMi || undefined}>
              <button type="button" className="rehber__baslik" aria-expanded={acikMi} onClick={() => setAc(acikMi ? null : r.id)}>
                <span className="rehber__ikon" aria-hidden>{r.ikon}</span><span><b>{r.baslik}</b><small>{r.kim}</small></span><ChevronDown className="ok" aria-hidden />
              </button>
              {acikMi && <div className="rehber__govde">
                <ol>{r.adimlar.map((a, i) => <li key={i}>{a}</li>)}</ol>
                {r.ipucu && <p className="rehber__ipucu">{r.ipucu}</p>}
                {r.git && <Dugme tur="ana" boy="kucuk" ikon={<ArrowRight />} onClick={() => { kapat(); git(r.git!); }}>Bana göster</Dugme>}
              </div>}
            </section>);
        })}
      </div>
    </Pencere>
  );
}
