// Herkese açık bildirim formu: vatandaş ya da muhtar giriş yapmadan arıza/talep bildirir, takip kodu alır, durumu sorgular.
// Adres muhtarlığa asılabilir ya da tesise QR kod olarak yapıştırılabilir: /yeni/bildir?koy=Eşrefli&ilce=Akpınar&t=KS-DEP-0013
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, LocateFixed, Search, ShieldCheck } from 'lucide-react';
import { Logo } from '@/layout/Logo';
import { Alan, Cip, Dugme, Giris, Metin, Secim, Serit } from '@/ui/temel';
import { kaynak } from '@/data/kaynak';
import { ILCELER } from '@/ortak/tesis';
import { telNormal } from '@/ortak/talep';
import { kvkkMetni, kvkkOku } from '@/ortak/ayarlar';
import { TALEP_KONU } from '@/lib/sabitler';
import { DISTRICTS, VILLAGES } from '@kok/kirsehir-data.js';

const DURUM: Record<string, string> = { yeni: 'Alındı, inceleme bekliyor', incelendi: 'İnceleniyor', incelemede: 'İnceleniyor', arizaya: 'Ekip görevlendirildi', cozuldu: 'Çözüldü', kapandi: 'Kapandı', red: 'Karşılanamıyor' };
const KONULAR = TALEP_KONU.filter(k => !['Sayaç / abonelik'].includes(k));

export default function Bildir() {
  const [p] = useSearchParams();
  const tesis = p.get('t') || '';
  const [sifat, setSifat] = useState<'vatandas' | 'muhtar'>(p.get('muhtar') ? 'muhtar' : 'vatandas');
  const [ad, setAd] = useState(''); const [tel, setTel] = useState('');
  const [ilce, setIlce] = useState(ILCELER.includes(p.get('ilce') || '') ? p.get('ilce')! : 'Merkez');
  const [koy, setKoy] = useState(p.get('koy') || '');
  const [konu, setKonu] = useState(KONULAR[0]); const [aciklama, setAciklama] = useState(tesis ? `${tesis} kodlu tesis: ` : '');
  const [konum, setKonum] = useState<{ lat: number; lon: number } | null>(null);
  const [konumDurum, setKonumDurum] = useState('');
  const [kvkk, setKvkk] = useState(false);
  const [hata, setHata] = useState(''); const [gonderiyor, setGonderiyor] = useState(false);
  const [takip, setTakip] = useState('');
  const [sorgu, setSorgu] = useState(''); const [sonuc, setSonuc] = useState<string | null>(null);
  const kv = useMemo(kvkkOku, []);
  const koyler = useMemo(() => { const il = DISTRICTS.find(x => x.name === ilce); return il ? VILLAGES[il.id] || [] : []; }, [ilce]);
  const konumAl = () => {
    if (!navigator.geolocation) return setKonumDurum('Bu cihaz konum vermiyor.');
    setKonumDurum('Konum alınıyor…');
    navigator.geolocation.getCurrentPosition(k => { setKonum({ lat: +k.coords.latitude.toFixed(6), lon: +k.coords.longitude.toFixed(6) }); setKonumDurum(`Konum eklendi (±${Math.round(k.coords.accuracy)} m).`); },
      () => setKonumDurum('Konum alınamadı; izin vermediyseniz sorun değil, köy adı yeterli.'), { enableHighAccuracy: true, timeout: 15000 });
  };
  const gonder = async () => {
    setHata('');
    if (ad.trim().length < 3) return setHata('Adınızı ve soyadınızı yazın.');
    if (tel && telNormal(tel).length < 10) return setHata('Telefonu 10 haneli yazın; size bilgi verebilmemiz için.');
    if (koy.trim().length < 2) return setHata('Köy ya da mahalle adını yazın.');
    if (aciklama.trim().length < 10) return setHata('Sorunu bir iki cümleyle anlatın.');
    if (!kvkk) return setHata('Aydınlatma metnini okuyup kutuyu işaretleyin.');
    setGonderiyor(true);
    const r = await kaynak().basvuruEkle({ ad: ad.trim(), tel, sifat, ilce, koy: koy.trim(), konu, aciklama: aciklama.trim(), lat: konum?.lat ?? null, lon: konum?.lon ?? null, kvkk });
    setGonderiyor(false);
    if (!r.ok) return setHata(r.salt ? 'Bu önizleme deneme amaçlıdır; bildirim kaydedilmedi. Gerçek bildirim için kurumun bildirim adresini kullanın.' : r.err);
    setTakip(r.data); setSorgu(r.data);
  };
  const sorgula = async () => {
    setSonuc(null); if (!sorgu.trim()) return;
    const r = await kaynak().basvuruDurum(sorgu.trim().toUpperCase());
    if (!r.ok) return setSonuc(r.err);
    const b = r.data[0]; setSonuc(b ? `${b.takip} · ${b.konu} · ${b.koy}: ${DURUM[b.durum] || b.durum}${b.sonuc ? ` — ${b.sonuc}` : ''}` : 'Bu takip koduyla bildirim bulunamadı. Kodu kontrol edin.');
  };
  return (
    <div className="bildir">
      <header className="bildir__ust"><Logo boy={36} /><div><b>{kv.kurum || 'Kırşehir İl Özel İdaresi'}</b><span>İçme suyu ve elektrik arıza bildirimi</span></div></header>
      {takip ? (
        <section className="kart bildir__kart">
          <div className="bildir__tamam"><CheckCircle2 aria-hidden /><h1>Bildiriminiz alındı</h1><p>Takip kodunuz</p><b className="mono">{takip}</b>
            <p>Bu kodu saklayın; aşağıdan durumunu sorgulayabilirsiniz.{tel ? ' Gelişmeleri telefonunuza da bildireceğiz.' : ''}</p>
            <Dugme onClick={() => { setTakip(''); setAciklama(''); setKvkk(false); }}>Yeni bildirim</Dugme></div>
        </section>
      ) : (
        <section className="kart bildir__kart">
          <h1>Arıza ya da istek bildirin</h1>
          {tesis && <Serit ton="bilgi">Bu form <b>{tesis}</b> kodlu tesisin etiketinden açıldı.</Serit>}
          <div className="cip-izgara" role="group" aria-label="Kimsiniz">
            <Cip basili={sifat === 'vatandas'} degis={() => setSifat('vatandas')}>Vatandaşım</Cip>
            <Cip basili={sifat === 'muhtar'} degis={() => setSifat('muhtar')}>Muhtarım</Cip>
          </div>
          <div className="izgara izgara--2">
            <Alan etiket="Adınız soyadınız">{id => <Giris id={id} value={ad} onChange={e => setAd(e.target.value)} autoComplete="name" />}</Alan>
            <Alan etiket="Telefonunuz" ipucu="İsteğe bağlı; size bilgi verebilmemiz için.">{id => <Giris id={id} type="tel" inputMode="tel" value={tel} onChange={e => setTel(e.target.value)} autoComplete="tel" placeholder="0532 123 45 67" />}</Alan>
          </div>
          <div className="izgara izgara--2">
            <Alan etiket="İlçe">{id => <Secim id={id} value={ilce} onChange={e => { setIlce(e.target.value); setKoy(''); }}>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>}</Alan>
            <Alan etiket="Köy / mahalle">{id => <><Giris id={id} list="bildir-koy" value={koy} onChange={e => setKoy(e.target.value)} autoComplete="off" /><datalist id="bildir-koy">{koyler.map(k => <option key={k[0]} value={k[0]} />)}</datalist></>}</Alan>
          </div>
          <div className="alan"><span className="alan__etiket">Konu</span><div className="cip-izgara">{KONULAR.map(k => <Cip key={k} basili={konu === k} degis={() => setKonu(k)}>{k}</Cip>)}</div></div>
          <Alan etiket="Ne oldu?" ipucu="Nerede, ne zamandan beri? Bir iki cümle yeterli.">{id => <Metin id={id} rows={4} value={aciklama} onChange={e => setAciklama(e.target.value)} placeholder="ör. Dünden beri çeşmelerden su akmıyor" />}</Alan>
          <div className="bildir__konum"><Dugme ikon={<LocateFixed />} onClick={konumAl}>{konum ? 'Konumu yenile' : 'Bulunduğum yeri ekle'}</Dugme><span>{konumDurum}</span></div>
          <label className="onay-kutu"><input type="checkbox" checked={kvkk} onChange={e => setKvkk(e.target.checked)} />
            <span><b><ShieldCheck size={15} aria-hidden /> Aydınlatma metnini okudum</b><small>{kvkkMetni(kv)}</small></span></label>
          {hata && <Serit ton="tehlike">{hata}</Serit>}
          <Dugme tur="ana" boy="buyuk" tam yukleniyor={gonderiyor} onClick={gonder}>Bildirimi gönder</Dugme>
        </section>
      )}
      <section className="kart bildir__kart">
        <h2>Bildirimin durumunu sorgulayın</h2>
        <div className="bildir__sorgu"><Giris value={sorgu} onChange={e => setSorgu(e.target.value)} placeholder="BSV-XXXXXX" aria-label="Takip kodu" /><Dugme ikon={<Search />} onClick={sorgula}>Sorgula</Dugme></div>
        {sonuc && <Serit ton="bilgi">{sonuc}</Serit>}
      </section>
    </div>
  );
}
