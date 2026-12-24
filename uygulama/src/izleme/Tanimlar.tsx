// Yönetim bölümleri: Su izleme tanımları (kuyu–depo eşleşmesi, depo ölçüleri, terfi hattı, uyarı eşikleri) ve Su izleme bildirimleri (SMS).
// Yetki: "izlemeTanim" ve "izlemeBildirim" işlem yetkileri; Yönetim › Kullanıcılar › Kişiye özel yetkiler'den açılıp kapatılır.
import { useMemo, useState } from 'react';
import { Plus, Pencil, Lock, MessageSquare, Database } from 'lucide-react';
import { Alan, Anahtar, BosDurum, Cip, Dugme, Giris, Iskelet, Rozet, Secim, Serit } from '@/ui/temel';
import { Pencere, useBildir } from '@/ui/katman';
import { VeriTablosu } from '@/ui/tablo';
import { useVeri } from '@/data/sorgular';
import { sayi } from '@/lib/bicim';
import { cagir, tokenOku } from '@/lib/sunucu';
import { kipOku, yazmaAcik } from '@/lib/kip';
import { useQueryClient } from '@tanstack/react-query';
import { HazirDegil, useIzleme } from './veri';
import { hatHacmiM3, toplamHacim } from './hesap';
import { tumOzetler } from './alarm';
import { ALICI_AD, UYARI_TUR, useAyarDegistir, useIzlemeAyar, useIzlemeYetki, YONETMELIK_SINIR, type BildirimAyar } from './ayar';
import type { DepoGeometri, Istasyon } from './tipler';
import type { Tesis } from '@/lib/tipler';

const FATURALAYAN: Record<string, string> = { '': 'Belirlenmedi', muhtarlik: 'Köy muhtarlığı', kaymakamlik: 'Kaymakamlık', ioi: 'İl Özel İdaresi', khgb: 'Köylere Hizmet Götürme Birliği' };
const yetkiYok = (ne: string) => <BosDurum ikon={<Lock />} baslik="Bu bölüm için yetkiniz yok" aciklama={`${ne} yetkisi rolünüzde kapalı. Yönetici, Kullanıcılar › Kişiye özel yetkiler'den açabilir.`} />;

export function IzlemeTanimlari() {
  const y = useIzlemeYetki(); const q = useIzleme(); const [form, setForm] = useState<Istasyon | 'yeni' | null>(null);
  if (!y.tanim) return yetkiYok('Su izleme tanımları');
  if (q.isLoading) return <Iskelet y={200} />;
  if (q.error instanceof HazirDegil) return <BosDurum ikon={<Database />} baslik="Uzaktan izleme henüz kurulmadı" aciklama="Tanımlar, veritabanı hazırlığı uygulanınca burada yapılır. Ekranı denemek için Örnek veriyle dene kipine geçin." />;
  const v = q.data; if (!v) return <BosDurum ikon={<Database />} baslik="Veri alınamadı" aciklama={q.error?.message} />;
  return (
    <div style={{ display: 'grid', gap: 'var(--s-3)' }}>
      <Serit>Her izlenen köy bir kuyu–terfi hattı–depo zinciridir. Depo ölçüleri doluluk ve kalan süreyi, hat ölçüleri dolum süresini, eşikler uyarıları belirler. Ölçüm noktaları ve cihazlar Su izleme › Ölçüm noktaları'ndadır.</Serit>
      <div><Dugme tur="ana" ikon={<Plus size={16} />} onClick={() => setForm('yeni')}>Yeni tesis tanımla</Dugme></div>
      <VeriTablosu<Istasyon> etiket="İzlenen tesisler" satirlar={v.istasyonlar} anahtar={i => String(i.id)} sec={i => setForm(i)}
        sutunlar={[
          { id: 'koy', ad: 'Köy', deger: i => i.koy, hucre: i => <span><b>{i.koy}</b><br /><small style={{ color: 'var(--fg-3)' }}>{i.ilce}</small></span> },
          { id: 'zincir', ad: 'Kuyu → depo', hucre: i => <small>{i.kuyuKod || '—'} → {i.depoKod || '—'}</small> },
          { id: 'hacim', ad: 'Depo hacmi', sag: true, deger: i => toplamHacim(i.geometri), hucre: i => `${sayi(toplamHacim(i.geometri))} m³` },
          { id: 'hat', ad: 'Terfi hattı', hucre: i => i.hatUzunlukM ? <small>{sayi(i.hatUzunlukM)} m · Ø{i.hatIcCapMm} mm</small> : <small style={{ color: 'var(--fg-4)' }}>Girilmedi</small>, ikincil: true },
          { id: 'sinyal', ad: 'Dolu sinyali', hucre: i => <small>{i.doluSinyali === 'rf' ? 'RF + şamandıra' : i.doluSinyali === '4g' ? '4G (iki PLC)' : 'Yok'}</small>, ikincil: true },
          { id: 'fatura', ad: 'Faturayı kesen', hucre: i => <small>{FATURALAYAN[i.faturalayan || '']}</small>, ikincil: true }
        ]}
        kart={i => ({ ust: <b>{i.koy}</b>, alt: <>{i.kuyuKod} → {i.depoKod} · {sayi(toplamHacim(i.geometri))} m³</>, sag: <Pencil size={16} /> })}
        bos={<BosDurum ikon={<Database />} baslik="Tanımlı tesis yok" />} />
      {form && <TanimPenceresi i={form === 'yeni' ? null : form} sonId={Math.min(0, ...v.istasyonlar.map(x => x.id)) - 1} kapat={() => setForm(null)} />}
    </div>
  );
}

function TanimPenceresi({ i, sonId, kapat }: { i: Istasyon | null; sonId: number; kapat: () => void }) {
  const tesisler = useVeri('tesisler'); const degistir = useAyarDegistir(); const bildir = useBildir(); const qc = useQueryClient();
  const T = tesisler.data || [];
  const [f, setF] = useState<Istasyon>(() => i || { id: sonId, ad: '', ilce: '', koy: '', kuyuKod: '', depoKod: '', kuyuTesisDbId: null, depoTesisDbId: null,
    geometri: { tip: 'dikdortgen', en: 0, boy: 0, yukseklik: 0, oluSeviye: 0, goz: 1 }, hatUzunlukM: null, hatIcCapMm: null, kacakK: 2, enKucukFarkM3h: 0.5, beklemeDk: 30,
    azalanYuzde: 40, kritikSaat: 6, doluSinyali: 'rf', devreyeAlmaBitis: null, beklenenDk: 15, nufus: null, faturalayan: null } as Istasyon);
  const g = f.geometri;
  const s = <K extends keyof Istasyon>(k: K, x: Istasyon[K]) => setF(o => ({ ...o, [k]: x }));
  const sg = <K extends keyof DepoGeometri>(k: K, x: DepoGeometri[K]) => setF(o => ({ ...o, geometri: { ...o.geometri, [k]: x } }));
  const say = (x: string) => (x === '' ? null : Number(x.replace(',', '.')));
  const depolar = useMemo(() => T.filter(t => t.tur === 'depo').sort((a, b) => (a.koy || '').localeCompare(b.koy || '', 'tr')), [T]);
  const kuyular = useMemo(() => T.filter(t => t.tur === 'kuyu' && (!f.koy || t.koy === f.koy || t.ilce === f.ilce)), [T, f.koy, f.ilce]);
  const depoSec = (t?: Tesis) => t && setF(o => ({ ...o, depoTesisDbId: t.dbId, depoKod: t.kod, koy: t.koy || '', ilce: t.ilce, ad: `${t.koy || t.kod} içme suyu` }));
  const kuyuSec = (t?: Tesis) => t && setF(o => ({ ...o, kuyuTesisDbId: t.dbId, kuyuKod: t.kod }));
  const n = (etiket: string, x: number | null | undefined, d: (v: number | null) => void, birim?: string, ipucu?: string) => <Alan etiket={etiket} birim={birim} ipucu={ipucu}>{id => <Giris id={id} inputMode="decimal" value={x == null ? '' : String(x)} onChange={e => d(say(e.target.value))} />}</Alan>;
  const hata = !f.depoKod ? 'Depoyu seçin.' : !(g.yukseklik > 0) ? 'Depo su yüksekliğini girin.' : g.tip === 'dikdortgen' && !((g.en || 0) > 0 && (g.boy || 0) > 0) ? 'Depo enini ve boyunu girin.' : g.tip === 'silindir' && !((g.cap || 0) > 0) ? 'Depo çapını girin.' : g.oluSeviye >= g.yukseklik ? 'Ölü seviye su yüksekliğinden küçük olmalı.' : '';
  const kaydet = async () => {
    let r;
    if (kipOku() === 'deneme') r = i ? await degistir('tanim', a => ({ ...a, tanim: { ...a.tanim, [f.id]: f } })) : await degistir('yeniIstasyon', a => ({ ...a, yeniIstasyon: [...a.yeniIstasyon, f] }));
    else if (!yazmaAcik()) r = { ok: false as const, err: 'Önizleme salt okunur: tanım kaydedilmedi.' };
    else { r = await cagir('izleme_istasyon_kaydet', { p_token: tokenOku(), p_istasyon: f }); if (r.ok) await qc.invalidateQueries({ queryKey: [kipOku(), 'izleme'] }); }
    if (!r.ok) { bildir({ ton: 'uyari', metin: r.err }); return; }
    bildir({ ton: 'ok', metin: `${f.koy} tanımı kaydedildi.` }); kapat();
  };
  return (
    <Pencere acik kapat={kapat} baslik={i ? `${i.koy} · tesis tanımı` : 'Yeni izlenen tesis'} genis
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!!hata} onClick={kaydet}>Kaydet</Dugme></>}>
      <div style={{ display: 'grid', gap: 'var(--s-4)' }}>
        <div className="form-bolum"><h3>Kuyu ve depo</h3><div style={izgara}>
          <Alan etiket="Depo (envanterden)">{id => <Secim id={id} value={f.depoTesisDbId ?? ''} onChange={e => depoSec(depolar.find(t => String(t.dbId) === e.target.value))}><option value="">Seçin</option>{depolar.map(t => <option key={t.id} value={t.dbId ?? ''}>{t.koy || '—'} · {t.kod}</option>)}</Secim>}</Alan>
          <Alan etiket="Kuyu (envanterden)">{id => <Secim id={id} value={f.kuyuTesisDbId ?? ''} onChange={e => kuyuSec(kuyular.find(t => String(t.dbId) === e.target.value))}><option value="">Seçin</option>{kuyular.map(t => <option key={t.id} value={t.dbId ?? ''}>{t.koy || '—'} · {t.kod}</option>)}</Secim>}</Alan>
          <Alan etiket="Depo dolu sinyali">{id => <Secim id={id} value={f.doluSinyali} onChange={e => s('doluSinyali', e.target.value as Istasyon['doluSinyali'])}><option value="rf">RF + şamandıra (mevcut)</option><option value="4g">4G, iki PLC arası</option><option value="yok">Yok</option></Secim>}</Alan>
          {n('Köy nüfusu', f.nufus, x => s('nufus', x), 'kişi')}
          <Alan etiket="Faturayı kesen">{id => <Secim id={id} value={f.faturalayan || ''} onChange={e => s('faturalayan', (e.target.value || null) as Istasyon['faturalayan'])}>{Object.entries(FATURALAYAN).map(([k, a]) => <option key={k} value={k}>{a}</option>)}</Secim>}</Alan>
          <Alan etiket="Devreye alma bitişi" ipucu="Bu tarihe kadar uyarılar yalnız mühendise gider.">{id => <Giris id={id} type="date" value={(f.devreyeAlmaBitis || '').slice(0, 10)} onChange={e => s('devreyeAlmaBitis', e.target.value || null)} />}</Alan>
        </div></div>
        <div className="form-bolum"><h3>Depo ölçüleri</h3><div style={izgara}>
          <Alan etiket="Biçim">{id => <Secim id={id} value={g.tip} onChange={e => sg('tip', e.target.value as DepoGeometri['tip'])}><option value="dikdortgen">Dikdörtgen</option><option value="silindir">Silindir</option></Secim>}</Alan>
          {g.tip === 'dikdortgen' ? <>{n('İç en', g.en, x => sg('en', x ?? 0), 'm')}{n('İç boy', g.boy, x => sg('boy', x ?? 0), 'm')}</> : n('İç çap', g.cap, x => sg('cap', x ?? 0), 'm')}
          {n('Su yüksekliği (taşma)', g.yukseklik, x => sg('yukseklik', x ?? 0), 'm')}{n('Ölü seviye', g.oluSeviye, x => sg('oluSeviye', x ?? 0), 'm', 'Çıkış borusunun altında kalan su.')}{n('Göz sayısı', g.goz, x => sg('goz', Math.max(1, x ?? 1)))}
        </div><small style={{ color: 'var(--fg-3)' }}>Toplam hacim {sayi(toplamHacim(g))} m³. Ölçüleri projeden ya da yerinde ölçerek girin.</small></div>
        <div className="form-bolum"><h3>Terfi hattı</h3><div style={izgara}>
          {n('Uzunluk', f.hatUzunlukM, x => s('hatUzunlukM', x), 'm')}{n('İç çap', f.hatIcCapMm, x => s('hatIcCapMm', x), 'mm', 'Borunun dış çapı değil iç çapı (katalogdan).')}
        </div>{f.hatUzunlukM && f.hatIcCapMm ? <small style={{ color: 'var(--fg-3)' }}>Hat hacmi {sayi(hatHacmiM3(f.hatUzunlukM, f.hatIcCapMm), 1)} m³: pompa kalkınca bu kadar su hattı doldurur, o sürede kaçak hesabı yapılmaz.</small> : null}</div>
        <div className="form-bolum"><h3>Uyarı eşikleri</h3><div style={izgara}>
          {n('Kaçak katsayısı k', f.kacakK, x => s('kacakK', x ?? 2), '', 'Fark, debimetre hatalarının birleşiminin k katını geçerse kaçak sayılır.')}
          {n('En küçük kaçak farkı', f.enKucukFarkM3h, x => s('enKucukFarkM3h', x ?? 0.5), 'm³/h')}{n('Kaçak için süre', f.beklemeDk, x => s('beklemeDk', x ?? 30), 'dk')}
          {n('Azalıyor uyarısı (doluluk altı)', f.azalanYuzde, x => s('azalanYuzde', x ?? 40), '%')}{n('Bitmek üzere (kalan süre)', f.kritikSaat, x => s('kritikSaat', x ?? 6), 'saat')}{n('Beklenen veri aralığı', f.beklenenDk, x => s('beklenenDk', x ?? 15), 'dk')}
        </div></div>
        {hata && <small style={{ color: 'var(--fg-3)' }}>{hata}</small>}
      </div>
    </Pencere>
  );
}
const izgara = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 'var(--s-3)' } as const;

export function IzlemeBildirimleri() {
  const y = useIzlemeYetki(); const ayarQ = useIzlemeAyar(); const degistir = useAyarDegistir(); const bildir = useBildir(); const q = useIzleme();
  const [d, setD] = useState<BildirimAyar | null>(null);
  const kayitli = ayarQ.data?.ayar.bildirim; const b = d || kayitli;
  const simdi = useMemo(() => Date.now(), [q.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const onizleme = useMemo(() => { if (!q.data || !b) return [];
    const { alarm } = tumOzetler(q.data, simdi, ayarQ.data?.ayar.sinir || YONETMELIK_SINIR);
    return alarm.filter(a => b.kurallar[a.tur]?.sms).map(a => { const i = q.data!.istasyonlar.find(x => x.id === a.istasyonId)!; return { a, i, alicilar: b.kurallar[a.tur].alicilar, metin: `KIRSEHIR IOI SU: ${i.koy} - ${a.baslik}. ${a.ayrinti}`.slice(0, 160) }; }); }, [q.data, b, simdi, ayarQ.data]);
  if (!y.bildirim) return yetkiYok('Su izleme bildirimleri');
  if (!b) return <Iskelet y={200} />;
  const kural = (tur: string, x: Partial<BildirimAyar['kurallar'][string]>) => setD({ ...b, kurallar: { ...b.kurallar, [tur]: { ...b.kurallar[tur], ...x } } });
  const kaydet = async () => { const r = await degistir('bildirim', a => ({ ...a, bildirim: b })); bildir(r.ok ? { ton: 'ok', metin: 'Bildirim ayarı kaydedildi.' } : { ton: 'uyari', metin: r.err }); if (r.ok) setD(null); };
  return (
    <div style={{ display: 'grid', gap: 'var(--s-4)' }}>
      <Serit ikon={<MessageSquare size={16} />}>Programa bir SMS sağlayıcısı bağlı değil. Ayar kaydedilir ama <b>hiçbir SMS gönderilmez</b>. Kurum bir sağlayıcıyla (operatörün kurumsal SMS hizmeti gibi) anlaşınca bağlanır. Uyarılar program içinde her zaman görünür.</Serit>
      <Anahtar acik={b.acik} degis={x => setD({ ...b, acik: x })} etiket="Su izleme uyarılarını SMS ile gönder" aciklama="Kapalıyken yalnız program içinde görünür." />
      <div style={izgara}>
        <Anahtar acik={b.yalnizKritikGece} degis={x => setD({ ...b, yalnizKritikGece: x })} etiket="Gece yalnız kritik uyarılar" aciklama={`${b.geceBas}–${b.geceSon} arası`} />
        <Alan etiket="Gece başlangıcı">{id => <Giris id={id} type="time" value={b.geceBas} onChange={e => setD({ ...b, geceBas: e.target.value })} />}</Alan>
        <Alan etiket="Gece bitişi">{id => <Giris id={id} type="time" value={b.geceSon} onChange={e => setD({ ...b, geceSon: e.target.value })} />}</Alan>
        <Alan etiket="Aynı uyarı en erken tekrar" birim="dk">{id => <Giris id={id} inputMode="numeric" value={String(b.tekrarDk)} onChange={e => setD({ ...b, tekrarDk: Math.max(15, Number(e.target.value) || 0) })} />}</Alan>
      </div>
      <div className="liste-sade" data-test="bildirim-kurallari">{Object.entries(UYARI_TUR).map(([tur, t]) => { const k = b.kurallar[tur]; return (
        <div key={tur} className="liste-sade__oge" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span style={{ flex: 1, minWidth: 180 }}><b>{t.ad}</b></span>
          <Anahtar acik={k.sms} degis={x => kural(tur, { sms: x })} etiket="SMS" />
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>{Object.entries(ALICI_AD).map(([r, ad]) => <Cip key={r} basili={k.alicilar.includes(r)} degis={() => kural(tur, { alicilar: k.alicilar.includes(r) ? k.alicilar.filter(x => x !== r) : [...k.alicilar, r] })}>{ad}</Cip>)}</div>
        </div>); })}</div>
      <div style={{ display: 'flex', gap: 8 }}><Dugme tur="ana" disabled={!d} onClick={kaydet}>Kaydet</Dugme>{d && <Dugme tur="sade" onClick={() => setD(null)}>Vazgeç</Dugme>}</div>
      <section><h3 style={{ margin: '0 0 8px' }}>Şu anki uyarılarla gidecek mesajlar (önizleme, gönderilmez)</h3>
        {!b.acik && <p style={{ color: 'var(--fg-3)' }}>SMS kapalı olduğu için şu an hiçbir mesaj gitmez. Aşağıdaki liste açılırsa ne gideceğini gösterir.</p>}
        {onizleme.length ? <div className="liste-sade">{onizleme.map(x => <div key={x.a.anahtar} className="liste-sade__oge" style={{ flexWrap: 'wrap' }}><span style={{ flex: 1, minWidth: 220 }}><small className="mono">{x.metin}</small></span><small>{x.alicilar.map(r => ALICI_AD[r]).join(', ') || 'Alıcı yok'}</small>{x.a.onem === 'kritik' && <Rozet ton="tehlike">Kritik</Rozet>}</div>)}</div>
          : <p style={{ color: 'var(--fg-3)' }}>SMS'i açık olan türde şu an uyarı yok.</p>}
      </section>
    </div>
  );
}
