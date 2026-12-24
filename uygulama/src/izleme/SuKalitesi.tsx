// Su kalitesi ve klor: köylerde klor, pH, iletkenlik ve bulanıklık; köy bazında klor hedefi (sahadaki klor PLC'sine gönderilir) ve uyarı sınırları.
// Yetki: sayfa "suKalite" (tam / görür / kapalı) ve işlem "klorAyar". İkisi de Yönetim › Kullanıcılar › Kişiye özel yetkiler'den açılıp kapatılır.
import { useMemo, useState } from 'react';
import { FlaskConical, Lock, Database, Pencil } from 'lucide-react';
import { Sayfa, Bolum } from '@/layout/Sayfa';
import { Alan, BosDurum, Dugme, Giris, Iskelet, Metin, Rozet, Secim, Sekmeler, Serit } from '@/ui/temel';
import { Pencere, useBildir } from '@/ui/katman';
import { VeriTablosu } from '@/ui/tablo';
import { DisaAktarDugmesi, RaporGorunumu, TarihAraligi } from '@/ui/rapor';
import { sonGunler, type Aralik } from '@/lib/rapor';
import { goreli, sayi } from '@/lib/bicim';
import { useOturum } from '@/data/oturum';
import { HazirDegil, useIzleme } from './veri';
import { aralikta, son } from './hesap';
import { ZamanGrafik } from './grafik';
import { kaliteRaporu } from './raporlar';
import { KLOR_KIP_AD, useAyarDegistir, useIzlemeAyar, useIzlemeYetki, YONETMELIK_SINIR, type KaliteSinir, type KlorAyar, type KlorKip } from './ayar';
import type { Istasyon } from './tipler';

type Sekme = 'koy' | 'klor' | 'sinir' | 'grafik' | 'rapor';
type Ton = 'ok' | 'uyari' | 'tehlike' | 'notr';
export default function SuKalitesi() {
  const y = useIzlemeYetki();
  const q = useIzleme();
  const ayarQ = useIzlemeAyar();
  const [sekme, setSekme] = useState<Sekme>('koy');
  const [koy, setKoy] = useState<number | null>(null);
  const [duzenle, setDuzenle] = useState<Istasyon | null>(null);
  const [aralik, setAralik] = useState<Aralik>(() => sonGunler(7));
  const sinir = ayarQ.data?.ayar.sinir || YONETMELIK_SINIR;
  const klor = ayarQ.data?.ayar.klor || {};
  const v = q.data;
  const simdi = useMemo(() => Date.now(), [q.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const deger = (i: Istasyon, k: string) => son(v?.seriler[i.id]?.[k])?.[1] ?? null;
  const ton = (k: string, x: number | null): Ton => {
    if (x == null) return 'notr';
    if (k === 'klor') return x < sinir.klorAlt ? 'tehlike' : x > sinir.klorUst ? 'uyari' : 'ok';
    if (k === 'ph') return x < sinir.phAlt || x > sinir.phUst ? 'uyari' : 'ok';
    if (k === 'iletkenlik') return x > sinir.iletkenlikUst ? 'uyari' : 'ok';
    if (k === 'bulaniklik') return sinir.bulaniklikUst != null && x > sinir.bulaniklikUst ? 'uyari' : 'ok';
    return 'notr';
  };
  if (y.suKalite === 'yok') return <Sayfa baslik="Su kalitesi ve klor" dolgulu><BosDurum ikon={<Lock />} baslik="Bu sayfa için yetkiniz yok" aciklama="Su kalitesi sayfası rolünüzde kapalı. Yönetici, Yönetim › Kullanıcılar › Kişiye özel yetkiler'den açabilir." /></Sayfa>;
  if (q.isLoading) return <Sayfa baslik="Su kalitesi ve klor" dolgulu><Iskelet y={200} r={14} /></Sayfa>;
  if (q.error instanceof HazirDegil) return <Sayfa baslik="Su kalitesi ve klor" dolgulu><BosDurum ikon={<Database />} baslik="Uzaktan izleme henüz kurulmadı" aciklama={<>Ölçümler kuyu ve depo cihazları bağlanınca gelir. Ekranı denemek için <b>Örnek veriyle dene</b> kipine geçin.</>} /></Sayfa>;
  if (!v) return <Sayfa baslik="Su kalitesi ve klor" dolgulu><BosDurum ikon={<FlaskConical />} baslik="Veri alınamadı" aciklama={q.error?.message} /></Sayfa>;
  const disari = v.istasyonlar.filter(i => ['klor', 'ph', 'iletkenlik', 'bulaniklik'].some(k => { const t = ton(k, deger(i, k)); return t === 'uyari' || t === 'tehlike'; })).length;
  const secili = v.istasyonlar.find(i => i.id === koy) || v.istasyonlar[0];
  const p = (k: string) => aralikta(v.seriler[secili?.id ?? -1]?.[k], simdi - 7 * 86_400_000, simdi);
  const hucre = (i: Istasyon, k: string, kesir: number) => { const x = deger(i, k); return x == null ? <span style={{ color: 'var(--fg-4)' }}>—</span> : <Rozet ton={ton(k, x)} noktasiz>{sayi(x, kesir)}</Rozet>; };
  return (
    <Sayfa baslik="Su kalitesi ve klor" say={v.istasyonlar.length} dolgulu
      altBaslik={`${disari} köyde sınır dışında ölçüm · sınırlar: klor ${sinir.klorAlt}–${sinir.klorUst} mg/L, pH ${sinir.phAlt}–${sinir.phUst}, iletkenlik ≤ ${sinir.iletkenlikUst} µS/cm`}
      arac={<Sekmeler etiket="Su kalitesi" secili={sekme} degis={setSekme} sekmeler={[{ id: 'koy', ad: 'Köyler', say: disari || undefined }, { id: 'klor', ad: 'Klor ayarı' }, { id: 'sinir', ad: 'Uyarı sınırları' }, { id: 'grafik', ad: 'Grafikler' }, { id: 'rapor', ad: 'Rapor' }]} />}
      eylem={<DisaAktarDugmesi rapor={() => kaliteRaporu(v, aralik, sinir)} />}>
      {v.ornek && <Serit ton="uyari" ikon={<FlaskConical size={16} />}><b>Örnek veri.</b> Ölçümler benzetimdir. Bir köyde klor düşük, birinde iletkenlik, birinde pH sınır dışında.</Serit>}
      {sekme === 'koy' && <div style={{ marginTop: 'var(--s-3)' }}><VeriTablosu<Istasyon> etiket="Köylerde su kalitesi" satirlar={v.istasyonlar} anahtar={i => String(i.id)} sec={i => { setKoy(i.id); setSekme('grafik'); }}
        sutunlar={[
          { id: 'koy', ad: 'Köy', deger: i => i.koy, hucre: i => <span><b>{i.koy}</b><br /><small style={{ color: 'var(--fg-3)' }}>{i.ilce}</small></span> },
          { id: 'klor', ad: 'Serbest klor mg/L', sag: true, deger: i => deger(i, 'klor'), hucre: i => hucre(i, 'klor', 2) },
          { id: 'ph', ad: 'pH', sag: true, deger: i => deger(i, 'ph'), hucre: i => hucre(i, 'ph', 2) },
          { id: 'iletkenlik', ad: 'İletkenlik µS/cm', sag: true, deger: i => deger(i, 'iletkenlik'), hucre: i => hucre(i, 'iletkenlik', 0) },
          { id: 'bulaniklik', ad: 'Bulanıklık NTU', sag: true, deger: i => deger(i, 'bulaniklik'), hucre: i => hucre(i, 'bulaniklik', 2), ikincil: true },
          { id: 'hedef', ad: 'Klor hedefi', deger: i => klor[i.id]?.hedef ?? null, hucre: i => klor[i.id] ? <span>{sayi(klor[i.id].hedef, 2)} mg/L <small style={{ color: 'var(--fg-3)' }}>{klor[i.id].durum === 'uygulandi' ? 'sahada' : 'gönderildi'}</small></span> : <small style={{ color: 'var(--fg-4)' }}>Tanımlı değil</small>, ikincil: true }
        ]}
        kart={i => ({ ust: <b>{i.koy}</b>, alt: <>Klor {deger(i, 'klor') == null ? '—' : sayi(deger(i, 'klor')!, 2)} · pH {deger(i, 'ph') == null ? '—' : sayi(deger(i, 'ph')!, 2)} · {deger(i, 'iletkenlik') == null ? '—' : sayi(deger(i, 'iletkenlik')!, 0)} µS/cm</>, sag: <Rozet ton={(['klor', 'ph', 'iletkenlik'].map(k => ton(k, deger(i, k))).find(t => t === 'tehlike' || t === 'uyari') || 'ok') as Ton}>{['klor', 'ph', 'iletkenlik'].some(k => ['tehlike', 'uyari'].includes(ton(k, deger(i, k)))) ? 'Sınır dışı' : 'Uygun'}</Rozet> })}
        bos={<BosDurum ikon={<FlaskConical />} baslik="İzlenen tesis yok" />} /></div>}

      {sekme === 'klor' && <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-3)' }}>
        {!y.klorAyar && <Serit ikon={<Lock size={16} />}>Klor hedefini değiştirme yetkiniz yok. Varsayılan olarak mühendis, müdür ve yönetici değiştirir; yetki Yönetim › Kullanıcılar › Kişiye özel yetkiler'den verilir.</Serit>}
        <Serit>Klor hedefi sahadaki klor PLC'sine gönderilir. PLC dozajı debiye göre ayarlar ve klor ölçer değerine göre ince düzeltme yapar. Hedef, uyarı sınırları içinde olmalıdır.</Serit>
        <div className="liste-sade" data-test="klor-listesi">{v.istasyonlar.map(i => { const k = klor[i.id]; return (
          <div key={i.id} className="liste-sade__oge" style={{ flexWrap: 'wrap' }}>
            <span style={{ flex: 1, minWidth: 200 }}><b>{i.koy}</b><small>{k ? `Hedef ${sayi(k.hedef, 2)} mg/L · ${KLOR_KIP_AD[k.kip]} · ${k.durum === 'uygulandi' ? 'sahada uygulandı' : k.durum === 'gonderildi' ? 'sahaya gönderildi, onay bekleniyor' : 'kaydedildi'} · ${k.kim}, ${goreli(k.zaman)}` : 'Programda hedef tanımlı değil; sahadaki PLC kendi ayarıyla çalışıyor'}</small></span>
            <span className="sayi" style={{ minWidth: 90, textAlign: 'right' }}>Ölçülen {deger(i, 'klor') == null ? '—' : sayi(deger(i, 'klor')!, 2)}</span>
            {y.klorAyar && <Dugme boy="kucuk" ikon={<Pencil size={14} />} onClick={() => setDuzenle(i)}>Hedefi değiştir</Dugme>}
          </div>); })}</div>
      </div>}

      {sekme === 'sinir' && <SinirBolumu sinir={sinir} yetkili={y.klorAyar} />}

      {sekme === 'grafik' && secili && <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-4)' }}>
        <Secim style={{ width: 'auto', justifySelf: 'start' }} value={secili.id} onChange={e => setKoy(Number(e.target.value))} aria-label="Köy">{v.istasyonlar.map(i => <option key={i.id} value={i.id}>{i.koy}</option>)}</Secim>
        <Bolum baslik="Serbest klor (son 7 gün)"><ZamanGrafik etiket="Serbest klor" birim="mg/L" enAz={0} bant={[sinir.klorAlt, sinir.klorUst]} seriler={[{ ad: 'Depo çıkışı', renk: '#f2a600', noktalar: p('klor') }]} /></Bolum>
        <Bolum baslik="pH"><ZamanGrafik etiket="pH" bant={[sinir.phAlt, sinir.phUst]} seriler={[{ ad: 'pH', renk: '#6a4ce2', noktalar: p('ph') }]} /></Bolum>
        <Bolum baslik="İletkenlik"><ZamanGrafik etiket="İletkenlik" birim="µS/cm" enAz={0} bant={[0, sinir.iletkenlikUst]} seriler={[{ ad: 'İletkenlik', renk: '#257de0', noktalar: p('iletkenlik') }]} /></Bolum>
        {p('bulaniklik').length > 0 && <Bolum baslik="Bulanıklık"><ZamanGrafik etiket="Bulanıklık" birim="NTU" enAz={0} seriler={[{ ad: 'Bulanıklık', renk: '#00b894', noktalar: p('bulaniklik') }]} /></Bolum>}
      </div>}

      {sekme === 'rapor' && <div style={{ marginTop: 'var(--s-3)' }}>
        <div className="kart" style={{ padding: 'var(--s-3)', marginBottom: 'var(--s-3)' }}><TarihAraligi deger={aralik} degis={setAralik} /></div>
        <RaporGorunumu rapor={kaliteRaporu(v, aralik, sinir)} />
      </div>}
      {duzenle && <KlorPenceresi i={duzenle} mevcut={klor[duzenle.id]} sinir={sinir} kapat={() => setDuzenle(null)} />}
    </Sayfa>
  );
}

function KlorPenceresi({ i, mevcut, sinir, kapat }: { i: Istasyon; mevcut?: KlorAyar; sinir: KaliteSinir; kapat: () => void }) {
  const { kullanici } = useOturum(); const degistir = useAyarDegistir(); const bildir = useBildir();
  const [hedef, setHedef] = useState(String(mevcut?.hedef ?? ''));
  const [kip, setKip] = useState<KlorKip>(mevcut?.kip || 'oransal_olcum');
  const [gerekce, setGerekce] = useState('');
  const h = Number(hedef.replace(',', '.'));
  const hata = !hedef ? 'Hedef girin.' : !Number.isFinite(h) ? 'Sayı girin.' : h < sinir.klorAlt || h > sinir.klorUst ? `Hedef ${sinir.klorAlt}–${sinir.klorUst} mg/L arasında olmalı.` : gerekce.trim().length < 5 ? 'Gerekçe en az 5 harf olmalı.' : '';
  const kaydet = async () => {
    const k: KlorAyar = { hedef: h, kip, durum: 'gonderildi', kim: kullanici?.ad || '', zaman: new Date().toISOString(), gerekce: gerekce.trim() };
    const r = await degistir('klor', a => ({ ...a, klor: { ...a.klor, [i.id]: k } }));
    if (!r.ok) { bildir({ ton: 'uyari', metin: r.err }); return; }
    bildir({ ton: 'ok', metin: `${i.koy} klor hedefi sahaya gönderildi.` });
    // Deneme kipinde sahadaki PLC birkaç saniye sonra onaylar
    setTimeout(() => { void degistir('klor', a => (a.klor[i.id]?.zaman === k.zaman ? { ...a, klor: { ...a.klor, [i.id]: { ...k, durum: 'uygulandi' } } } : a)); }, 4000);
    kapat();
  };
  return (
    <Pencere acik kapat={kapat} baslik={`${i.koy} · klor hedefi`} ikon={<FlaskConical size={18} />}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!!hata} onClick={kaydet}>Sahaya gönder</Dugme></>}>
      <div style={{ display: 'grid', gap: 'var(--s-3)' }}>
        <Alan etiket="Serbest klor hedefi" birim="mg/L" ipucu={`Uyarı sınırları ${sinir.klorAlt}–${sinir.klorUst} mg/L. Depo çıkışında hedef, köyün uç noktasında sınırın içinde kalacak şekilde seçilir.`}>{id => <Giris id={id} inputMode="decimal" value={hedef} onChange={e => setHedef(e.target.value)} />}</Alan>
        <Alan etiket="Dozaj yöntemi">{id => <Secim id={id} value={kip} onChange={e => setKip(e.target.value as KlorKip)}>{Object.entries(KLOR_KIP_AD).map(([k, a]) => <option key={k} value={k}>{a}</option>)}</Secim>}</Alan>
        <Alan etiket="Gerekçe">{id => <Metin id={id} rows={2} value={gerekce} onChange={e => setGerekce(e.target.value)} placeholder="Örn. uç noktada klor düşük ölçüldü" />}</Alan>
        {hata && <small style={{ color: 'var(--fg-3)' }}>{hata}</small>}
      </div>
    </Pencere>
  );
}

function SinirBolumu({ sinir, yetkili }: { sinir: KaliteSinir; yetkili: boolean }) {
  const degistir = useAyarDegistir(); const bildir = useBildir();
  const [f, setF] = useState<Record<keyof KaliteSinir, string>>(() => Object.fromEntries(Object.entries(sinir).map(([k, x]) => [k, x == null ? '' : String(x)])) as Record<keyof KaliteSinir, string>);
  const n = (k: keyof KaliteSinir) => (f[k] === '' ? null : Number(f[k].replace(',', '.')));
  const yeni: KaliteSinir = { klorAlt: n('klorAlt') ?? NaN, klorUst: n('klorUst') ?? NaN, phAlt: n('phAlt') ?? NaN, phUst: n('phUst') ?? NaN, iletkenlikUst: n('iletkenlikUst') ?? NaN, bulaniklikUst: n('bulaniklikUst') };
  const gecerli = [yeni.klorAlt, yeni.klorUst, yeni.phAlt, yeni.phUst, yeni.iletkenlikUst].every(Number.isFinite) && yeni.klorAlt < yeni.klorUst && yeni.phAlt < yeni.phUst && (yeni.bulaniklikUst == null || Number.isFinite(yeni.bulaniklikUst));
  const yumusak = yeni.klorAlt < YONETMELIK_SINIR.klorAlt || yeni.klorUst > YONETMELIK_SINIR.klorUst || yeni.phAlt < YONETMELIK_SINIR.phAlt || yeni.phUst > YONETMELIK_SINIR.phUst || yeni.iletkenlikUst > YONETMELIK_SINIR.iletkenlikUst;
  const alan = (k: keyof KaliteSinir, etiket: string, birim: string) => <Alan key={k} etiket={etiket} birim={birim}>{id => <Giris id={id} inputMode="decimal" disabled={!yetkili} value={f[k]} onChange={e => setF(x => ({ ...x, [k]: e.target.value }))} />}</Alan>;
  const kaydet = async () => { const r = await degistir('sinir', a => ({ ...a, sinir: yeni })); bildir(r.ok ? { ton: 'ok', metin: 'Uyarı sınırları kaydedildi.' } : { ton: 'uyari', metin: r.err }); };
  return (
    <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-3)', maxWidth: 720 }}>
      <Serit>Başlangıç değerleri İnsani Tüketim Amaçlı Sular Hakkında Yönetmelik'tendir: serbest klor uç noktada 0,2–0,5 mg/L, pH 6,5–9,5, iletkenlik 2500 µS/cm. Bulanıklık için yönetmelik sayı vermez; kurum belirler.</Serit>
      {!yetkili && <Serit ikon={<Lock size={16} />}>Sınırları değiştirme yetkiniz yok.</Serit>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 'var(--s-3)' }}>
        {alan('klorAlt', 'Serbest klor en az', 'mg/L')}{alan('klorUst', 'Serbest klor en çok', 'mg/L')}{alan('phAlt', 'pH en az', '')}{alan('phUst', 'pH en çok', '')}{alan('iletkenlikUst', 'İletkenlik en çok', 'µS/cm')}{alan('bulaniklikUst', 'Bulanıklık en çok (boş: uyarı yok)', 'NTU')}
      </div>
      {gecerli && yumusak && <Serit ton="uyari">Bu sınırlar yönetmelikten geniş. Uyarılar yönetmeliğe aykırı ölçümleri kaçırabilir.</Serit>}
      {yetkili && <div style={{ display: 'flex', gap: 8 }}><Dugme tur="ana" disabled={!gecerli} onClick={kaydet}>Sınırları kaydet</Dugme><Dugme tur="sade" onClick={() => setF(Object.fromEntries(Object.entries(YONETMELIK_SINIR).map(([k, x]) => [k, x == null ? '' : String(x)])) as Record<keyof KaliteSinir, string>)}>Yönetmelik değerlerine dön</Dugme></div>}
    </div>
  );
}
