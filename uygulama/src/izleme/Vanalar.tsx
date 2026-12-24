// Uzaktan vana kontrolü. Kullanıcının kararı: komutu varsayılan olarak yalnız OPERATÖR verir; sahadaki ekiplere verilmez.
// Yetki "vanaKomut" işlem yetkisidir: Yönetim › Kullanıcılar › Kişiye özel yetkiler'den kişiye açılıp kapatılabilir.
import { useState } from 'react';
import { DoorOpen, DoorClosed, Lock } from 'lucide-react';
import { Pencere, useBildir } from '@/ui/katman';
import { Alan, Dugme, Metin, Rozet, Serit } from '@/ui/temel';
import { useOturum } from '@/data/oturum';
import { goreli } from '@/lib/bicim';
import { useKomut } from './veri';
import { useIzlemeYetki } from './ayar';
import type { UzakKomut, Vana } from './tipler';

const KONUM = { acik: ['Açık', 'ok'], kapali: ['Kapalı', 'notr'], arada: ['Hareket ediyor', 'uyari'], bilinmiyor: ['Bilinmiyor', 'notr'] } as const;
const KOMUT_DURUM: Record<UzakKomut['durum'], [string, 'ok' | 'uyari' | 'tehlike' | 'notr']> = { bekliyor: ['Bekliyor', 'notr'], gonderildi: ['Gönderildi', 'uyari'], uygulandi: ['Uygulandı', 'ok'], reddedildi: ['Reddedildi', 'tehlike'], zaman_asimi: ['Zaman aşımı', 'tehlike'] };
const UYARI: Record<Vana['rol'], Record<'ac' | 'kapat', string>> = {
  giris: { ac: 'Depoya kuyudan su girer.', kapat: 'Kuyu pompası çalışıyorsa önce pompa durdurulmalı (su darbesi). Depo kuyudan beslenmez.' },
  cikis: { ac: 'Köye su verilir.', kapat: 'KÖY SUSUZ KALIR. Gerekçe kayda geçer.' },
  tahliye: { ac: 'Depo boşaltılır; süre dolunca veya depo alt seviyesinde PLC vanayı kendisi kapatır.', kapat: 'Tahliye durur.' }
};

export function VanaListesi({ vanalar, komutlar }: { vanalar: Vana[]; komutlar: UzakKomut[] }) {
  const yetkili = useIzlemeYetki().vanaKomut;
  const [form, setForm] = useState<{ v: Vana; k: 'ac' | 'kapat' } | null>(null);
  return (
    <>
      {!yetkili && <Serit ikon={<Lock size={16} />}>Vana komutu yetkiniz yok. Varsayılan olarak yalnız <b>Operatör</b> verir; sahadaki ekipler vanaları buradan açıp kapatamaz. Yetki, Yönetim › Kullanıcılar › Kişiye özel yetkiler'den verilir.</Serit>}
      <div className="liste-sade" style={{ marginTop: 'var(--s-3)' }}>
        {vanalar.map(v => { const son = komutlar.find(k => k.vanaId === v.id); return (
          <div key={v.id} className="liste-sade__oge">
            <span style={{ flex: 1 }}><b>{v.ad}</b><small>{v.uzaktan ? 'Motorlu, uzaktan kumandalı' : 'Elle (motor yok)'}{son ? ` · son komut ${son.komut === 'ac' ? 'aç' : 'kapat'}, ${goreli(son.istendi)}, ${son.isteyen}` : ''}</small></span>
            <Rozet ton={KONUM[v.konum][1]}>{KONUM[v.konum][0]}</Rozet>
            {son && son.durum !== 'uygulandi' && <Rozet ton={KOMUT_DURUM[son.durum][1]}>{KOMUT_DURUM[son.durum][0]}</Rozet>}
            {yetkili && v.uzaktan && <>
              <Dugme boy="kucuk" ikon={<DoorOpen />} disabled={v.konum === 'acik' || v.konum === 'arada'} onClick={() => setForm({ v, k: 'ac' })}>Aç</Dugme>
              <Dugme boy="kucuk" tur={v.rol === 'cikis' ? 'tehlike' : 'varsayilan'} ikon={<DoorClosed />} disabled={v.konum === 'kapali' || v.konum === 'arada'} onClick={() => setForm({ v, k: 'kapat' })}>Kapat</Dugme>
            </>}
          </div>); })}
      </div>
      {form && <KomutPenceresi vana={form.v} komut={form.k} kapat={() => setForm(null)} />}
    </>
  );
}
function KomutPenceresi({ vana, komut, kapat }: { vana: Vana; komut: 'ac' | 'kapat'; kapat: () => void }) {
  const { kullanici } = useOturum();
  const gonder = useKomut(); const bildir = useBildir();
  const [gerekce, setGerekce] = useState(''); const [calisiyor, setCalisiyor] = useState(false);
  const tehlikeli = vana.rol === 'cikis' && komut === 'kapat' || vana.rol === 'tahliye' && komut === 'ac';
  const yap = async () => {
    setCalisiyor(true);
    const r = await gonder(vana, komut, gerekce.trim(), kullanici?.ad || '');
    setCalisiyor(false);
    if (r.ok) { bildir({ ton: 'ok', metin: `${vana.ad}: komut gönderildi. Sonuç vananın konum şalterinden okununca listede görünür.` }); kapat(); }
    else bildir({ ton: r.salt ? 'uyari' : 'tehlike', baslik: 'Komut gönderilmedi', metin: r.err });
  };
  return (
    <Pencere acik kapat={kapat} baslik={`${vana.ad}: ${komut === 'ac' ? 'aç' : 'kapat'}`} alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur={tehlikeli ? 'tehlike' : 'ana'} yukleniyor={calisiyor} disabled={gerekce.trim().length < 5} onClick={yap}>{komut === 'ac' ? 'Vanayı aç' : 'Vanayı kapat'}</Dugme></>}>
      <Serit ton={tehlikeli ? 'tehlike' : 'bilgi'}>{UYARI[vana.rol][komut]}</Serit>
      <Alan etiket="Gerekçe" ipucu="Kayda geçer; en az 5 harf.">{id => <Metin id={id} value={gerekce} onChange={e => setGerekce(e.target.value)} rows={3} placeholder="Örn. hat onarımı için" />}</Alan>
      <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>Komut 2 dakika içinde uygulanmazsa geçersiz olur ve yeniden verilmesi gerekir. Sahadaki PLC güvenlik kurallarını (depo alt seviyesi, tahliye süresi) her durumda kendisi uygular.</p>
    </Pencere>
  );
}
