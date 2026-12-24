// Muhtar paneli: muhtar hesabıyla giren kişi yalnız kendi köyü için talep açar, taleplerinin hangi aşamada olduğunu ve kendisine giden mesajları görür.
import { useMemo, useState } from 'react';
import { Megaphone, Plus, MessageSquareText } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { Pencere } from '@/ui/katman';
import { Alan, BosDurum, Cip, Dugme, Metin, Rozet, Serit, Bolumlu, ListeIskeleti } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { bosTalep, MESAJ_TUR_AD } from '@/ortak/talep';
import { ONCELIK, TALEP_KONU, MESAJ_KANAL, type Oncelik } from '@/lib/sabitler';
import { goreli, tarih } from '@/lib/bicim';
import type { Talep } from '@/lib/tipler';

const ASAMALAR = ['Alındı', 'İnceleniyor', 'Ekip görevlendirildi', 'Ekip sahada', 'Tamamlandı'];
function asamaNo(t: Talep) {
  if (t.durum === 'cozuldu' || t.arizaDurum === 'cozuldu') return 4;
  if (t.arizaDurum && ['sahada', 'kontrol', 'mudur_onayi'].includes(t.arizaDurum)) return 3;
  if (t.durum === 'arizaya' || t.arizaDurum) return 2;
  if (t.durum === 'incelemede') return 1;
  return 0;
}
export default function MuhtarPaneli() {
  const { kullanici } = useOturum();
  const talepler = useVeri('muhtarTalepleri');
  const [koy, ilce] = (kullanici?.bolge || '').split('/').map(x => x.trim());
  const [yeni, setYeni] = useState(false);
  const benim = useMemo(() => [...(talepler.data || [])].sort((a, b) => String(b.acilis || b.tarih).localeCompare(String(a.acilis || a.tarih))), [talepler.data]);
  return (
    <Sayfa baslik="Taleplerim" altBaslik={`${koy || ''}${ilce ? ` · ${ilce}` : ''} muhtarlığı · ${kullanici?.ad || ''}`} dolgulu
      eylem={<Dugme tur="ana" ikon={<Plus />} onClick={() => setYeni(true)}>Yeni talep</Dugme>}>
      <div className="muhtar-panel">
        <Serit ton="bilgi">Köyünüzle ilgili arıza ya da isteği buradan bildirin. Talep alınınca, ekip işe başlayınca ve iş bitince telefonunuza bilgi gelir.</Serit>
        {talepler.isError ? <Serit ton="tehlike">Talepleriniz okunamadı: {talepler.error.message}</Serit> : talepler.isLoading ? <ListeIskeleti /> : benim.length ? benim.map(t => {
          const n = asamaNo(t);
          return (
            <article key={t.id} className="kart muhtar-talep">
              <header><b>{t.konu}</b><Rozet ton={n === 4 ? 'ok' : t.durum === 'red' ? 'notr' : n >= 2 ? 'vurgu' : 'uyari'}>{t.durum === 'red' ? 'Karşılanamıyor' : ASAMALAR[n]}</Rozet></header>
              <small>{t.no} · {goreli(t.acilis || t.tarih)}{t.arizaEkip && t.arizaEkip !== 'Atanmadı' ? ` · ${t.arizaEkip}` : ''}</small>
              <p>{t.aciklama}</p>
              {t.durum !== 'red' && <ol className="muhtar-asama" aria-label="Aşama">{ASAMALAR.map((a, i) => <li key={a} data-durum={i < n ? 'bitti' : i === n ? 'simdi' : 'bekliyor'}>{a}</li>)}</ol>}
              {t.sonuc && <Serit ton="ok">{t.sonuc}</Serit>}
              {(t.mesajlar || []).length > 0 && <details><summary><MessageSquareText size={14} aria-hidden /> Size giden {t.mesajlar!.length} mesaj</summary>
                <ul className="muhtar-mesaj">{t.mesajlar!.map((m, i) => <li key={i}><b>{MESAJ_TUR_AD[m.tur]} · {MESAJ_KANAL[m.kanal] || m.kanal} · {tarih(m.zaman, true)}</b><span>{m.metin}</span></li>)}</ul></details>}
            </article>);
        }) : <BosDurum ikon={<Megaphone />} baslik="Henüz talebiniz yok" aciklama="Köyünüzde su kesintisi, arıza ya da bir ihtiyaç varsa “Yeni talep” ile bildirin." eylem={<Dugme tur="ana" ikon={<Plus />} onClick={() => setYeni(true)}>Yeni talep</Dugme>} />}
      </div>
      {yeni && <MuhtarTalepPenceresi kapat={() => setYeni(false)} koy={koy || ''} ilce={ilce || 'Merkez'} />}
    </Sayfa>
  );
}

function MuhtarTalepPenceresi({ kapat, koy, ilce }: { kapat: () => void; koy: string; ilce: string }) {
  const { kullanici } = useOturum();
  const kb = useKayitBildir();
  const [konu, setKonu] = useState(TALEP_KONU[0]); const [aciklama, setAciklama] = useState(''); const [oncelik, setOncelik] = useState<Oncelik>('Normal');
  const [hata, setHata] = useState('');
  const yaz = useYaz(() => kaynak().muhtarTalepEkle({ ...bosTalep(), ad: kullanici?.ad || '', tel: kullanici?.tel || '', sifat: 'muhtar', kanal: 'muhtar', tip: /istek|genişletme/i.test(konu) ? 'istek' : /şikâyet/i.test(konu) ? 'sikayet' : 'ariza', ilce, koy, konu, oncelik, aciklama: aciklama.trim(), kvkkOnay: true, mesajIzni: true, mesajKanal: 'sms' }, kullanici?.ad || ''), ['muhtarTalepleri']);
  const gonder = async () => {
    if (aciklama.trim().length < 10) return setHata('Sorunu bir iki cümleyle anlatın.');
    try { const t = await yaz.mutateAsync(undefined) as { no?: string }; kb.basari(`${t?.no || 'Talep'} alındı. Gelişmeleri size bildireceğiz.`); kapat(); } catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik kapat={kapat} baslik={`${koy} için yeni talep`} ikon={<Megaphone size={18} />} alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yaz.isPending} onClick={gonder}>Talebi gönder</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <div className="alan"><span className="alan__etiket">Konu</span><div className="cip-izgara">{TALEP_KONU.map(k => <Cip key={k} basili={konu === k} degis={() => setKonu(k)}>{k}</Cip>)}</div></div>
        <Alan etiket="Ne oldu?" ipucu="Nerede, ne zamandan beri?">{id => <Metin id={id} rows={4} value={aciklama} onChange={e => { setAciklama(e.target.value); setHata(''); }} placeholder="ör. Yukarı mahallede iki gündür su yok" />}</Alan>
        <Alan etiket="Ne kadar acil?">{() => <Bolumlu etiket="Öncelik" deger={oncelik} degis={setOncelik} secenek={(Object.keys(ONCELIK) as Oncelik[]).map(k => ({ id: k, ad: k }))} />}</Alan>
        {hata && <Serit ton="tehlike">{hata}</Serit>}
      </div>
    </Pencere>
  );
}
