// Talepler: hangi kanaldan, kimden, hangi tipte geldiği kayıtlı talepler; dışarıdan gelen başvurular (web, QR, Telegram, muhtar);
// muhtar rehberi ve talep sahiplerine giden bilgi mesajları.
import { useEffect, useMemo, useState } from 'react';
import { Inbox, Plus, MessageSquareText, Phone, Send, UserRound, MapPin, Check, X, ArrowRightLeft, BookUser, Trash2, QrCode } from 'lucide-react';
import { BildirimQrPenceresi, bildirimAdresi } from '@/ui/BildirimQr';
import { Pencere, AcilirMenu, useOnay } from '@/ui/katman';
import { Alan, AramaKutusu, BosDurum, Dugme, Giris, IkonDugme, ListeIskeleti, Metin, Rozet, Secim, Serit, Sekmeler } from '@/ui/temel';
import { VeriTablosu, type Sutun } from '@/ui/tablo';
import { DisaAktarDugmesi, TarihAraligi, varsayilanAralik } from '@/ui/rapor';
import { useVeri, useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { useOturum } from '@/data/oturum';
import { useKayitBildir } from '@/ortak/kaydet';
import { useParam } from '@/ortak/param';
import { ara } from '@/ortak/arama';
import { kipOku } from '@/lib/kip';
import { goreli, tarih } from '@/lib/bicim';
import { aralikta, listeRaporu, dilimle } from '@/lib/rapor';
import { MESAJ_KANAL, TALEP_KANAL, TALEP_SIFAT, TALEP_TIP } from '@/lib/sabitler';
import type { Basvuru, Muhtar, Talep, TalepMesaj } from '@/lib/tipler';
import { MESAJ_DURUM, MESAJ_TUR_AD, mesajAyarOku, mesajKaydi, mesajKanali, telNormal } from '@/ortak/talep';
import { kanalAd, TALEP_DURUM } from '@/ortak/raporlar';
import { ILCELER } from '@/ortak/tesis';
import { TalepPenceresi } from './TalepFormu';
import { ArizaFormu } from './ArizaFormu';

const DURUM_TON: Record<string, 'tehlike' | 'uyari' | 'vurgu' | 'ok' | 'notr'> = { yeni: 'tehlike', incelemede: 'uyari', arizaya: 'vurgu', cozuldu: 'ok', red: 'notr' };
const BASVURU_DURUM: Record<string, [string, 'tehlike' | 'vurgu' | 'ok' | 'notr' | 'uyari']> = { yeni: ['Yeni', 'tehlike'], incelendi: ['Talebe alındı', 'vurgu'], incelemede: ['Talebe alındı', 'vurgu'], arizaya: ['Arızaya çevrildi', 'vurgu'], kapandi: ['Kapandı', 'ok'], cozuldu: ['Çözüldü', 'ok'] };
const tarihi = (t: Talep) => t.acilis || t.tarih || null;

export function Talepler() {
  const kurum = useVeri('kurum');
  const bas = useVeri('basvurular');
  const { yetki, kullanici } = useOturum();
  const kb = useKayitBildir();
  const yonetir = yetki('talepYonet');
  // Dışarıdan (form, QR, muhtar) gelen yeni başvurular bölüm açılınca hemen görünsün; önbellekteki liste beklenmez
  useEffect(() => { void bas.refetch(); void kurum.refetch(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [sekme, setSekme] = useParam('tsekme', 'talep');
  const [q, setQ] = useParam('tq');
  const [kanal, setKanal] = useParam('tkanal');
  const [durumS, setDurumS] = useParam('tdurum');
  const v0 = varsayilanAralik();
  const [tbas, setTbas] = useParam('tbas', ''), [tson, setTson] = useParam('tson', v0.son);
  const aralik = { bas: tbas || '2000-01-01', son: tson };
  const [secId, setSecId] = useParam('talep');
  const [yeniTalep, setYeniTalep] = useState(false);
  const [cevir, setCevir] = useState<Talep | null>(null);
  const [aktar, setAktar] = useState<Basvuru | null>(null);
  const talepler: Talep[] = useMemo(() => [...(kurum.data?.talep || [])].sort((a, b) => String(tarihi(b)).localeCompare(String(tarihi(a)))), [kurum.data]);
  const basvurular: Basvuru[] = bas.data || [];
  const liste = talepler.filter(t => (!tbas || aralikta(tarihi(t), aralik)) && (!kanal || kanalAd(t.kanal) === kanalAd(kanal)) && (!durumS || (durumS === 'acik' ? ['yeni', 'incelemede'].includes(t.durum) : t.durum === durumS))
    && ara(q, t.no, t.ad, t.koy, t.ilce, t.konu, t.aciklama, t.tel, t.arizaNo));
  const secili = secId ? talepler.find(t => t.id === secId) : null;
  const acik = talepler.filter(t => ['yeni', 'incelemede'].includes(t.durum));
  const giden = talepler.flatMap(t => (t.mesajlar || []).map(m => ({ t, m }))).sort((a, b) => b.m.zaman.localeCompare(a.m.zaman));
  const yaz = useYaz((a: { t: Talep; durum: string; sonuc?: string; arizaNo?: string }) => kaynak().kurumDegistir<Talep>('talep', l => l.map(x => (x.id === a.t.id ? { ...x, durum: a.durum, sonuc: a.sonuc ?? x.sonuc, ...(a.arizaNo ? { arizaNo: a.arizaNo } : {}), guncelleme: new Date().toISOString() } : x)),
    { ne: 'Talep durumu değişti', detay: `${TALEP_DURUM[a.durum] || a.durum}${a.sonuc ? ' · ' + a.sonuc : ''}`, kapsam: a.t.no }), ['kurum']);
  const durum = async (t: Talep, d: string, sonuc?: string, arizaNo?: string) => { try { await yaz.mutateAsync({ t, durum: d, sonuc, arizaNo }); kb.basari(`${t.no}: ${TALEP_DURUM[d]}${arizaNo ? ` (${arizaNo})` : ''}.`); } catch (e) { kb.hata(e); } };
  const sutunlar: Sutun<Talep>[] = [
    { id: 'no', ad: 'No', deger: t => t.no, hucre: t => <span className="mono" style={{ fontWeight: 600 }}>{t.no}</span> },
    { id: 'konu', ad: 'Konu', deger: t => t.konu, hucre: t => <>{t.konu}<small style={{ display: 'block', color: 'var(--fg-3)' }}>{TALEP_TIP[t.tip || ''] || ''}</small></> },
    { id: 'yer', ad: 'Yer', deger: t => t.koy, hucre: t => `${t.koy} · ${t.ilce}`, ikincil: true },
    { id: 'kim', ad: 'Bildiren', deger: t => t.ad, hucre: t => <>{t.ad}<small style={{ display: 'block', color: 'var(--fg-3)' }}>{TALEP_SIFAT[t.sifat || ''] || ''}</small></> },
    { id: 'kanal', ad: 'Kanal', deger: t => kanalAd(t.kanal), hucre: t => kanalAd(t.kanal), ikincil: true },
    { id: 'durum', ad: 'Durum', deger: t => t.durum, hucre: t => <Rozet ton={DURUM_TON[t.durum] || 'notr'}>{TALEP_DURUM[t.durum] || t.durum}</Rozet> },
    { id: 'tarih', ad: 'Geldi', deger: t => tarihi(t) || '', hucre: t => goreli(tarihi(t)), ikincil: true }
  ];
  const kanalDag = dilimle([...new Set(liste.map(t => kanalAd(t.kanal)))].map(k => [k, liste.filter(t => kanalAd(t.kanal) === k).length] as [string, number]));
  const sekmeler = [{ id: 'talep', ad: 'Talepler', say: acik.length }, { id: 'basvuru', ad: 'Gelen başvurular', say: basvurular.filter(b => b.durum === 'yeni').length }, { id: 'mesaj', ad: 'Giden mesajlar', say: giden.length }, { id: 'muhtar', ad: 'Muhtar rehberi', say: (kurum.data?.muhtar || []).length }];
  return (
    <div className="talepler">
      <div className="talepler__ust">
        <Sekmeler etiket="Talep bölümleri" sekmeler={sekmeler} secili={sekme} degis={setSekme} />
        <div className="talepler__eylem">
          {sekme === 'talep' && <DisaAktarDugmesi boy="kucuk" ayrinti="/raporlar?r=talep" devreDisi={!liste.length} rapor={() => listeRaporu('Talepler', [{ ad: 'No' }, { ad: 'Tarih', tur: 'tarih' }, { ad: 'Kanal' }, { ad: 'Tip' }, { ad: 'Bildiren' }, { ad: 'Sıfat' }, { ad: 'Telefon' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Konu' }, { ad: 'Durum' }, { ad: 'Arıza no' }, { ad: 'Giden mesaj', tur: 'sayi' }],
            liste.map(t => [t.no, tarih(tarihi(t)), kanalAd(t.kanal), TALEP_TIP[t.tip || ''] || '', t.ad, TALEP_SIFAT[t.sifat || ''] || '', t.tel || '', t.ilce, t.koy, t.konu, TALEP_DURUM[t.durum] || t.durum, t.arizaNo || '', (t.mesajlar || []).length]),
            { aralik: tbas ? aralik : undefined, filtre: [kanal && `Kanal: ${kanalAd(kanal)}`, durumS && `Durum: ${durumS === 'acik' ? 'Açık' : TALEP_DURUM[durumS]}`, q && `Arama: ${q}`], grafik: { baslik: 'Kanallara göre', tur: 'halka', etiketler: kanalDag.map(x => x[0]), seriler: [{ ad: 'Talep', degerler: kanalDag.map(x => x[1]) }] } })} />}
          {yonetir && <Dugme boy="kucuk" tur="ana" ikon={<Plus />} onClick={() => setYeniTalep(true)}>Yeni talep</Dugme>}
        </div>
      </div>
      {sekme === 'talep' && <>
        <div className="talepler__suzgec">
          <TarihAraligi deger={{ bas: tbas || aralik.bas, son: tson }} degis={a => { setTbas(a.bas); setTson(a.son); }} etiket="Geliş tarihi" />
          <div className="raporlar__suzgecler">
            <AramaKutusu deger={q} degis={setQ} yer="No, kişi, köy, telefon ara" />
            <Secim value={kanal} onChange={e => setKanal(e.target.value)} aria-label="Kanal" style={{ width: 'auto' }}><option value="">Bütün kanallar</option>{Object.entries(TALEP_KANAL).map(([k, a]) => <option key={k} value={k}>{a}</option>)}</Secim>
            <Secim value={durumS} onChange={e => setDurumS(e.target.value)} aria-label="Durum" style={{ width: 'auto' }}><option value="">Her durum</option><option value="acik">Açık (yeni ya da incelemede)</option>{Object.entries(TALEP_DURUM).map(([k, a]) => <option key={k} value={k}>{a}</option>)}</Secim>
            {tbas && <button type="button" className="baglanti-dugme" onClick={() => setTbas('')}>Bütün tarihler</button>}
          </div>
        </div>
        <div className="icerik-kart">
          {kurum.isLoading ? <ListeIskeleti /> : <VeriTablosu etiket="Talepler" satirlar={liste} sutunlar={sutunlar} anahtar={t => t.id} secili={secId} sec={t => setSecId(t.id)} varsayilanSira={{ id: 'tarih', yon: -1 }}
            kart={t => ({ sol: <span className="tur-isaret" style={{ ['--tc' as string]: 'var(--info)' }}><Inbox /></span>, ust: <>{t.konu} · {t.koy}</>, alt: `${t.no} · ${kanalAd(t.kanal)} · ${t.ad} · ${goreli(tarihi(t))}`, sag: <Rozet ton={DURUM_TON[t.durum] || 'notr'}>{TALEP_DURUM[t.durum] || t.durum}</Rozet> })}
            bos={<BosDurum ikon={<Inbox />} baslik="Bu süzgeçlerle talep yok" aciklama={yonetir ? 'Telefon, WhatsApp, SMS ya da şahsen gelen istekleri “Yeni talep” ile kaydedin.' : undefined} />} />}
        </div>
      </>}
      {sekme === 'basvuru' && <Basvurular liste={basvurular} yukleniyor={bas.isLoading} yonetir={yonetir} aktar={setAktar} />}
      {sekme === 'mesaj' && <GidenMesajlar liste={giden} ac={t => { setSekme('talep'); setSecId(t.id); }} />}
      {sekme === 'muhtar' && <MuhtarRehberi liste={kurum.data?.muhtar || []} yonetir={yetki('talepYonet') || yetki('ekipYonet')} />}
      {secili && <TalepAyrinti t={secili} kapat={() => setSecId('')} yonetir={yonetir} durum={durum} cevir={() => { setCevir(secili); setSecId(''); }} />}
      {yeniTalep && <TalepPenceresi kapat={() => setYeniTalep(false)} />}
      {aktar && <TalepPenceresi kapat={() => setAktar(null)} basvuru={aktar} />}
      {cevir && <ArizaFormu acik kapat={() => setCevir(null)} baslangic={{ grup: 'su', ilce: cevir.ilce || 'Merkez', koy: cevir.koy, aciklama: `${cevir.no} · ${cevir.ad} · ${cevir.aciklama || cevir.konu}`, acan: kullanici?.ad || '' }}
        kaydedildi={no => durum(cevir, 'arizaya', undefined, no)} />}
    </div>
  );
}

function TalepAyrinti({ t, kapat, yonetir, durum, cevir }: { t: Talep; kapat: () => void; yonetir: boolean; durum: (t: Talep, d: string, sonuc?: string) => Promise<void>; cevir: () => void }) {
  const kurum = useVeri('kurum');
  const ariza = useVeri('arizalar');
  const { kullanici } = useOturum();
  const kb = useKayitBildir();
  const [sonuc, setSonuc] = useState('');
  const [elle, setElle] = useState('');
  const bagli = t.arizaNo ? (ariza.data || []).find(f => f.no === t.arizaNo) : null;
  const ayar = mesajAyarOku(kurum.data?.modul as Record<string, unknown> | undefined);
  const mesajYaz = useYaz((m: TalepMesaj) => kaynak().kurumDegistir<Talep>('talep', l => l.map(x => (x.id === t.id ? { ...x, mesajlar: [...(x.mesajlar || []), m] } : x)), { ne: 'Talep sahibine mesaj', detay: m.metin.slice(0, 80), kapsam: t.no }), ['kurum']);
  const elleGonder = async () => {
    if (!elle.trim()) return;
    try { await mesajYaz.mutateAsync(mesajKaydi(t, 'elle', `${elle.trim()} ${ayar.imza}`.trim(), kipOku() === 'deneme', kullanici?.ad || '')); setElle(''); kb.basari(kipOku() === 'deneme' ? 'Mesaj kaydedildi. Örnek veride hiçbir mesaj gönderilmez.' : 'Mesaj gönderim sırasına alındı.'); } catch (e) { kb.hata(e); }
  };
  const telVar = telNormal(t.tel || '').length === 10;
  const kapali = ['cozuldu', 'red', 'arizaya'].includes(t.durum);
  return (
    <Pencere acik kapat={kapat} baslik={`${t.no} · ${t.konu}`} ikon={<Inbox size={18} />} genis
      alt={yonetir && !kapali ? <>
        <AcilirMenu tetik={ac => <Dugme onClick={ac}>Diğer</Dugme>} ogeler={[{ ad: 'Çözüldü olarak kapat', ikon: <Check />, tik: () => durum(t, 'cozuldu', sonuc || undefined) }, { ad: 'Karşılanamaz', ikon: <X />, tik: () => durum(t, 'red', sonuc || undefined) }]} />
        {t.durum === 'yeni' && <Dugme onClick={() => durum(t, 'incelemede')}>İncelemeye al</Dugme>}
        <Dugme tur="ana" ikon={<ArrowRightLeft />} onClick={cevir}>Arızaya çevir</Dugme>
      </> : <Dugme onClick={kapat}>Kapat</Dugme>}>
      <div className="talep-ayrinti">
        <div className="ozet-kutular">
          <div className="ozet-kutu"><span>Durum</span><b><Rozet ton={DURUM_TON[t.durum] || 'notr'}>{TALEP_DURUM[t.durum] || t.durum}</Rozet></b></div>
          <div className="ozet-kutu"><span>Kanal</span><b>{kanalAd(t.kanal)}</b></div>
          <div className="ozet-kutu"><span>Tip</span><b>{TALEP_TIP[t.tip || ''] || '—'}</b></div>
          <div className="ozet-kutu"><span>Geldi</span><b>{tarih(tarihi(t), true)}</b></div>
        </div>
        <dl className="ozellik-liste">
          <dt><UserRound size={15} aria-hidden /> Bildiren</dt><dd>{t.ad}{t.sifat ? ` · ${TALEP_SIFAT[t.sifat] || t.sifat}` : ''}</dd>
          <dt><Phone size={15} aria-hidden /> Telefon</dt><dd>{t.tel ? <a href={`tel:${telNormal(t.tel)}`}>{t.tel}</a> : <span className="bos">Yok</span>}</dd>
          <dt><MapPin size={15} aria-hidden /> Yer</dt><dd>{t.koy} · {t.ilce}{t.tesisKod ? ` · ${t.tesisKod}` : ''}{t.nokta ? ` · ${t.nokta.lat.toFixed(5)}, ${t.nokta.lon.toFixed(5)}` : ''}</dd>
          <dt>Öncelik</dt><dd>{t.oncelik || 'Normal'}</dd>
          {t.takip && <><dt>Başvuru takip kodu</dt><dd className="mono">{t.takip}</dd></>}
          <dt>Kaydeden</dt><dd>{t.alan || '—'}</dd>
        </dl>
        <p className="talep-ayrinti__metin">{t.aciklama}</p>
        {bagli && <Serit ton="bilgi">Bağlı arıza <b>{bagli.no}</b>: {bagli.tur} · {bagli.ekip || 'ekip atanmadı'} · durum: <b>{bagli.durum === 'cozuldu' ? 'Çözüldü' : bagli.durum === 'sahada' ? 'Sahada' : 'Sürüyor'}</b>. İşe başlanınca ve iş bitince talep sahibine mesaj {t.mesajIzni ? 'gider' : 'gitmez (izin yok)'}.</Serit>}
        {t.sonuc && <Serit ton="ok">Sonuç: {t.sonuc}</Serit>}
        {yonetir && !kapali && <Alan etiket="Sonuç notu" ipucu="Kapatırken talep sahibine de bildirilir.">{id => <Giris id={id} value={sonuc} onChange={e => setSonuc(e.target.value)} placeholder="ör. Vana değiştirildi, su verildi" />}</Alan>}
        <section className="talep-ayrinti__mesaj">
          <h3><MessageSquareText size={16} aria-hidden /> Talep sahibine giden mesajlar</h3>
          {!t.mesajIzni && <p className="kucuk-not">Talep sahibi bilgi mesajı istemedi ya da telefonu yok; otomatik mesaj gitmez.</p>}
          {(t.mesajlar || []).length ? <ol className="zaman-cizgisi">{(t.mesajlar || []).map((m, i) => (
            <li key={i}><b>{MESAJ_TUR_AD[m.tur]} · {MESAJ_KANAL[m.kanal] || m.kanal}</b><span>{tarih(m.zaman, true)} · <Rozet ton={MESAJ_DURUM[m.durum][1]}>{MESAJ_DURUM[m.durum][0]}</Rozet></span><p>{m.metin}</p></li>))}</ol>
            : <p className="kucuk-not">Henüz mesaj yok.</p>}
          {yonetir && telVar && <div className="talep-ayrinti__elle">
            <Metin rows={2} value={elle} onChange={e => setElle(e.target.value)} aria-label="Elle mesaj" placeholder={`${MESAJ_KANAL[mesajKanali(t)]} ile ${t.ad} kişisine yazın`} />
            <Dugme ikon={<Send />} onClick={elleGonder} yukleniyor={mesajYaz.isPending} disabled={!elle.trim()}>Gönder</Dugme>
          </div>}
        </section>
      </div>
    </Pencere>
  );
}

function Basvurular({ liste, yukleniyor, yonetir, aktar }: { liste: Basvuru[]; yukleniyor: boolean; yonetir: boolean; aktar: (b: Basvuru) => void }) {
  if (yukleniyor) return <div className="icerik-kart"><ListeIskeleti /></div>;
  return (
    <div className="talepler__govde">
      <Serit ton="bilgi">Vatandaş ve muhtarlar giriş yapmadan bildirim formunu doldurabilir; formun adresini köy muhtarlığına asabilir ya da tesislere QR kod olarak yapıştırabilirsiniz. Gelen başvuru burada görünür; “Talebe al” ile kanalı ve kişisiyle talep olur.</Serit>
      {liste.length ? <div className="liste-sade">{liste.map(b => (
        <div key={b.id} className="liste-sade__oge" style={{ flexWrap: 'wrap' }}>
          <span style={{ flex: 1, minWidth: 220 }}><b>{b.konu} · {b.koy}</b><small>{b.sifat === 'muhtar' ? 'Muhtar ' : ''}{b.ad}{b.tel ? ' · ' + b.tel : ''} · {b.ilce} · {goreli(b.olusma)} · takip {b.takip}{b.lat != null ? ' · konumlu' : ''}{b.aciklama ? ' · ' + b.aciklama.slice(0, 120) : ''}</small></span>
          <Rozet ton={(BASVURU_DURUM[b.durum] || ['', 'notr'])[1]}>{(BASVURU_DURUM[b.durum] || [b.durum])[0]}{b.talepNo ? ` · ${b.talepNo}` : ''}</Rozet>
          {yonetir && b.durum === 'yeni' && <Dugme boy="kucuk" tur="ana" onClick={() => aktar(b)}>Talebe al</Dugme>}
        </div>))}</div>
        : <BosDurum ikon={<Inbox />} baslik="Başvuru yok" aciklama="Bildirim formundan gelen başvurular burada görünür." />}
    </div>
  );
}

function GidenMesajlar({ liste, ac }: { liste: { t: Talep; m: TalepMesaj }[]; ac: (t: Talep) => void }) {
  return (
    <div className="talepler__govde">
      <Serit ton={kipOku() === 'deneme' ? 'uyari' : 'bilgi'}>{kipOku() === 'deneme' ? 'Örnek veride hiçbir mesaj gönderilmez; burada yalnız gidecek mesajlar görünür.' : 'Mesajlar SMS ya da WhatsApp sağlayıcısı bağlanınca sırayla gönderilir. Ayarlar › Bilgi mesajları bölümünden hangi mesajların gideceğini seçebilirsiniz.'}</Serit>
      {liste.length ? <div className="liste-sade">{liste.map(({ t, m }, i) => (
        <button key={i} type="button" className="liste-sade__oge liste-sade__oge--tik" onClick={() => ac(t)}>
          <span style={{ flex: 1, minWidth: 220, textAlign: 'left' }}><b>{MESAJ_TUR_AD[m.tur]} → {t.ad} ({m.tel}) · {MESAJ_KANAL[m.kanal] || m.kanal}</b><small>{t.no} · {tarih(m.zaman, true)} · {m.metin}</small></span>
          <Rozet ton={MESAJ_DURUM[m.durum][1]}>{MESAJ_DURUM[m.durum][0]}</Rozet>
        </button>))}</div>
        : <BosDurum ikon={<MessageSquareText />} baslik="Giden mesaj yok" aciklama="Talep alınınca, işe başlanınca ve iş bitince talep sahibine mesaj hazırlanır (ayarlarda açıksa ve kişi izin verdiyse)." />}
    </div>
  );
}

function MuhtarRehberi({ liste, yonetir }: { liste: Muhtar[]; yonetir: boolean }) {
  const [g, setG] = useState<Muhtar | null>(null);
  const [qr, setQr] = useState<Muhtar | null>(null);
  const [hata, setHata] = useState('');
  const kb = useKayitBildir();
  const onay = useOnay();
  const yaz = useYaz((a: { f: (l: Muhtar[]) => Muhtar[] | string; ne: string; detay: string }) => kaynak().kurumDegistir<Muhtar>('muhtar', a.f, { ne: a.ne, detay: a.detay, kapsam: 'Muhtar rehberi' }), ['kurum']);
  const kaydet = async () => {
    if (!g) return;
    if (!g.ad.trim() || !g.koy.trim()) return setHata('Muhtarın adını ve köyünü yazın.');
    if (g.tel && telNormal(g.tel).length < 10) return setHata('Telefonu 10 haneli yazın.');
    const cakisan = g.tel ? liste.find(m => m.id !== g.id && telNormal(m.tel) === telNormal(g.tel)) : null;
    if (cakisan) return setHata(`${g.tel} numarası ${cakisan.ad} (${cakisan.koy}) adına kayıtlı.`);
    try { await yaz.mutateAsync({ ne: g.id ? 'Muhtar güncellendi' : 'Muhtar eklendi', detay: `${g.ad} · ${g.koy}`, f: l => (l.some(m => m.id === g.id) ? l.map(m => (m.id === g.id ? g : m)) : [...l, { ...g, id: 'mh' + Date.now().toString(36) }]) }); kb.basari(`${g.ad} kaydedildi.`); setG(null); } catch (e) { kb.hata(e); }
  };
  const sil = async (m: Muhtar) => { if (!(await onay({ baslik: `${m.ad} rehberden silinsin mi?`, metin: 'Yalnız rehber kaydı silinir; açtığı talepler kalır.', evet: 'Sil', tehlike: true }))) return; try { await yaz.mutateAsync({ ne: 'Muhtar silindi', detay: m.ad, f: l => l.filter(x => x.id !== m.id) }); kb.basari('Silindi.'); } catch (e) { kb.hata(e); } };
  return (
    <div className="talepler__govde">
      <Serit ton="bilgi">Muhtarın telefonu kayıtlıysa, talep girerken numara yazılınca köyü ve adı kendiliğinden dolar. Her muhtarlığın QR kodunu ve bildirim adresini buradan alıp muhtara gönderebilirsiniz.</Serit>
      {yonetir && <div><Dugme ikon={<Plus />} onClick={() => { setHata(''); setG({ id: '', ad: '', koy: '', ilce: 'Merkez', tel: '' }); }}>Muhtar ekle</Dugme></div>}
      {liste.length ? <div className="liste-sade">{liste.map(m => (
        <div key={m.id} className="liste-sade__oge">
          <span style={{ flex: 1 }}><b><BookUser size={15} aria-hidden /> {m.ad}</b><small>{m.koy} · {m.ilce}{m.tel ? ` · ${m.tel}` : ''}</small></span>
          <IkonDugme etiket={`${m.koy} bildirim QR kodu`} kucuk onClick={() => setQr(m)}><QrCode /></IkonDugme>
          {yonetir && <><Dugme boy="kucuk" onClick={() => { setHata(''); setG(m); }}>Düzenle</Dugme><IkonDugme etiket={`${m.ad} sil`} kucuk onClick={() => sil(m)}><Trash2 /></IkonDugme></>}
        </div>))}</div> : <BosDurum ikon={<BookUser />} baslik="Rehber boş" />}
      {qr && <BildirimQrPenceresi adres={bildirimAdresi({ koy: qr.koy, ilce: qr.ilce, muhtar: true })} baslik={`${qr.koy} muhtarlığı`} alt={`${qr.ilce} · arıza ve istek bildirimi`} kapat={() => setQr(null)} />}
      {g && <Pencere acik kapat={() => setG(null)} baslik={g.id ? 'Muhtarı düzenle' : 'Muhtar ekle'} alt={<><Dugme onClick={() => setG(null)}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yaz.isPending} onClick={kaydet}>Kaydet</Dugme></>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
          <Alan etiket="Ad soyad">{id => <Giris id={id} autoFocus value={g.ad} onChange={e => setG({ ...g, ad: e.target.value })} />}</Alan>
          <div className="izgara izgara--2">
            <Alan etiket="İlçe">{id => <Secim id={id} value={g.ilce} onChange={e => setG({ ...g, ilce: e.target.value })}>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>}</Alan>
            <Alan etiket="Köy">{id => <Giris id={id} value={g.koy} onChange={e => setG({ ...g, koy: e.target.value })} />}</Alan>
          </div>
          <Alan etiket="Telefon">{id => <Giris id={id} type="tel" inputMode="tel" value={g.tel} onChange={e => setG({ ...g, tel: e.target.value })} placeholder="0532 123 45 67" />}</Alan>
          {hata && <Serit ton="tehlike">{hata}</Serit>}
        </div>
      </Pencere>}
    </div>
  );
}
