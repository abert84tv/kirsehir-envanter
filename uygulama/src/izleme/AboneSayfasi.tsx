// Abone ve fatura: aboneler ve sayaçları, sayaç okuma ve uyarıları, köy su dengesi (depodan çıkan − abonelerin tükettiği), faturalar ve tarifeler.
// Yetki: sayfa "abone" ve işlemler "aboneYonet" (kayıt, okuma), "faturaKes" (tarife, fatura dönemi), "tahsilat" (ödeme işleme).
import { useMemo, useState } from 'react';
import { Receipt, Lock, Database, Plus, Pencil, AlertTriangle, Gauge } from 'lucide-react';
import { Sayfa, Bolum } from '@/layout/Sayfa';
import { Alan, AramaKutusu, BosDurum, Dugme, Giris, Iskelet, Rozet, Secim, Sekmeler, Serit } from '@/ui/temel';
import { Pencere, useBildir, useOnay } from '@/ui/katman';
import { VeriTablosu } from '@/ui/tablo';
import { DisaAktarDugmesi, RaporGorunumu, TarihAraligi } from '@/ui/rapor';
import { aralikMetni, sonGunler, type Aralik, type Rapor } from '@/lib/rapor';
import { norm, sayi } from '@/lib/bicim';
import { useOturum } from '@/data/oturum';
import { HazirDegil, useIzleme } from './veri';
import { useAbone, useAboneIslem } from './aboneVeri';
import { ABONE_TIP, ANOMALI_AD, anomaliler, donemAd, donemAraligi, endeksAn, koyDengesi, SAYAC_TUR, tarifeBul, tuketim, tutarHesapla, type Abone, type AboneTip, type Fatura, type Kademe, type Okuma, type SayacTur, type Tarife } from './abone';
import { aralikMs } from './raporlar';
import { ZamanGrafik } from './grafik';
import { useIzlemeYetki } from './ayar';
import type { Nokta } from './tipler';

const GUN = 86_400_000;
const FATURALAYAN: Record<string, string> = { muhtarlik: 'Köy muhtarlığı', kaymakamlik: 'Kaymakamlık', ioi: 'İl Özel İdaresi', khgb: 'Köylere Hizmet Götürme Birliği' };
const TL = (x: number) => x.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
type Sekme = 'abone' | 'okuma' | 'denge' | 'fatura' | 'tarife';
const oncekiAy = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

export default function AboneSayfasi() {
  const y = useIzlemeYetki();
  const iz = useIzleme(24 * 7, { enabled: y.abone !== 'yok' });
  const q = useAbone(iz.data);
  const [sekme, setSekme] = useState<Sekme>('abone');
  const [ara, setAra] = useState('');
  const [koy, setKoy] = useState('');
  const [secili, setSecili] = useState<Abone | null>(null);
  const [form, setForm] = useState<Abone | 'yeni' | null>(null);
  const [aralik, setAralik] = useState<Aralik>(() => sonGunler(7));
  const [donem, setDonem] = useState(oncekiAy);
  const [tarifeForm, setTarifeForm] = useState<Tarife | 'yeni' | null>(null);
  const simdi = useMemo(() => Date.now(), [q.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = q.data, v = iz.data;
  const okumaMap = useMemo(() => { const m = new Map<number, Okuma[]>(); for (const o of d?.okumalar || []) { const l = m.get(o.aboneId) || []; l.push(o); m.set(o.aboneId, l); } return m; }, [d]);
  const uyarilar = useMemo(() => (d?.aboneler || []).flatMap(a => anomaliler(a, okumaMap.get(a.id) || [], simdi).map(x => ({ a, ...x }))), [d, okumaMap, simdi]);
  const koyler = useMemo(() => [...new Set((d?.aboneler || []).map(a => a.koy))].sort((a, b) => a.localeCompare(b, 'tr')), [d]);
  const liste = useMemo(() => (d?.aboneler || []).filter(a => (!koy || a.koy === koy) && (!ara || norm(`${a.aboneNo} ${a.ad} ${a.sayacNo} ${a.koy}`).includes(norm(ara)))), [d, koy, ara]);
  const ayBas = new Date(simdi); ayBas.setDate(1); ayBas.setHours(0, 0, 0, 0);

  if (y.abone === 'yok') return <Sayfa baslik="Abone ve fatura" dolgulu><BosDurum ikon={<Lock />} baslik="Bu sayfa için yetkiniz yok" aciklama="Abone ve fatura sayfası rolünüzde kapalı. Yönetici, Yönetim › Kullanıcılar › Kişiye özel yetkiler'den açabilir." /></Sayfa>;
  if (q.isLoading || iz.isLoading) return <Sayfa baslik="Abone ve fatura" dolgulu><Iskelet y={200} r={14} /></Sayfa>;
  if (q.error instanceof HazirDegil || iz.error instanceof HazirDegil) return <Sayfa baslik="Abone ve fatura" dolgulu><BosDurum ikon={<Database />} baslik="Abone sistemi henüz kurulmadı" aciklama={<>Aboneler, sayaçlar ve faturalar için veritabanı hazırlığı yazıldı ama onayınız olmadan uygulanmadı. Ekranı denemek için <b>Örnek veriyle dene</b> kipine geçin.</>} /></Sayfa>;
  if (!d || !v) return <Sayfa baslik="Abone ve fatura" dolgulu><BosDurum ikon={<Receipt />} baslik="Veri alınamadı" aciklama={(q.error || iz.error)?.message} /></Sayfa>;

  const [ab, ae] = aralikMs(aralik);
  const dengeler = v.istasyonlar.filter(i => d.aboneler.some(a => a.istasyonId === i.id)).map(i => ({ i, ...koyDengesi(i, v, d, ab, ae) }));
  const dengeRapor: Rapor = { baslik: 'Köy su dengesi: depodan çıkan ve abonelerin tükettiği', altBaslik: 'Kırşehir İl Özel İdaresi · Abone ve fatura', aralik: aralikMetni(aralik), dosya: 'koy-su-dengesi-abone',
    dipnot: [d.ornek ? 'ÖRNEK VERİ: gerçek abone ve ölçüm değildir.' : '', 'Kayıp; şebekedeki kaçağı, kaçak kullanımı ve sayaç ölçüm hatasını birlikte gösterir. Elle okunan sayaçlarda dönem başı ve sonu okuması yoksa tüketim hesaplanmaz ve "okunan abone" sayısı düşer.'].filter(Boolean).join(' '),
    grafikler: [{ baslik: 'Kayıp oranı (%)', tur: 'yatay', etiketler: dengeler.map(x => x.i.koy), seriler: [{ ad: 'Kayıp %', degerler: dengeler.map(x => Math.round(x.kayipYuzde ?? 0)) }], birim: '%' }],
    tablolar: [{ baslik: 'Köyler', sutunlar: [{ ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Depodan köye m³', tur: 'sayi' }, { ad: 'Abonelerin tükettiği m³', tur: 'sayi' }, { ad: 'Kayıp m³', tur: 'sayi' }, { ad: 'Kayıp %', tur: 'sayi', kesir: 1 }, { ad: 'Abone', tur: 'sayi' }, { ad: 'Okunan abone', tur: 'sayi' }],
      satirlar: dengeler.map(x => [x.i.ilce, x.i.koy, Math.round(x.cikis), Math.round(x.tuketim), Math.round(x.kayip), x.kayipYuzde == null ? null : Math.round(x.kayipYuzde * 10) / 10, x.abone, x.okunan]) }] };
  const donemFatura = d.faturalar.filter(f => f.donem === donem);
  return (
    <Sayfa baslik="Abone ve fatura" say={d.aboneler.length} dolgulu
      altBaslik={`${d.aboneler.filter(a => a.durum === 'aktif').length} aktif abone · ${koyler.length} köy · ${uyarilar.length} sayaç uyarısı`}
      arac={<Sekmeler etiket="Abone ve fatura" secili={sekme} degis={setSekme} sekmeler={[{ id: 'abone', ad: 'Aboneler' }, { id: 'okuma', ad: 'Sayaç okuma', say: uyarilar.length || undefined }, { id: 'denge', ad: 'Köy su dengesi' }, { id: 'fatura', ad: 'Faturalar' }, { id: 'tarife', ad: 'Tarifeler' }]} />}
      eylem={y.aboneYonet ? <Dugme tur="ana" ikon={<Plus size={16} />} onClick={() => setForm('yeni')}>Yeni abone</Dugme> : undefined}>
      {d.ornek && <Serit ton="uyari" ikon={<Receipt size={16} />}><b>Örnek veri.</b> Aboneler, okumalar ve tarife benzetimdir; tutarlar gerçek değildir. Bir abonede sayaç geri gitmiş, birinde tüketim yok, birinde tüketim birden artmış; bir köyde şebeke kaybı büyük.</Serit>}
      <Serit>Faturayı kimin keseceği mevzuatta henüz netleşmedi (tasarım dokümanındaki "Faturayı kim kesebilir" bölümü). Her köy için faturayı kesen, Yönetim › Su izleme tanımları'ndan seçilir; seçilmeyen köyde fatura dönemi oluşturulmaz.</Serit>

      {sekme === 'abone' && <div style={{ marginTop: 'var(--s-3)' }}>
        <div style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', marginBottom: 'var(--s-3)' }}>
          <AramaKutusu deger={ara} degis={setAra} yer="Abone no, ad, sayaç no ara…" />
          <Secim style={{ width: 'auto' }} value={koy} onChange={e => setKoy(e.target.value)} aria-label="Köy"><option value="">Bütün köyler</option>{koyler.map(k => <option key={k}>{k}</option>)}</Secim>
        </div>
        <VeriTablosu<Abone> etiket="Aboneler" satirlar={liste} anahtar={a => String(a.id)} sec={a => setSecili(a)}
          sutunlar={[
            { id: 'no', ad: 'Abone no', deger: a => a.aboneNo, hucre: a => <span className="mono">{a.aboneNo}</span> },
            { id: 'ad', ad: 'Ad', deger: a => a.ad, hucre: a => <span><b>{a.ad}</b><br /><small style={{ color: 'var(--fg-3)' }}>{a.koy} · {ABONE_TIP[a.tip]}</small></span> },
            { id: 'sayac', ad: 'Sayaç', hucre: a => <small>{a.sayacNo}<br />{a.sayacTur === 'mekanik' ? 'Elle okunur' : 'Uzaktan okumalı'}</small>, ikincil: true },
            { id: 'ay', ad: 'Bu ay m³', sag: true, deger: a => tuketim(okumaMap.get(a.id) || [], ayBas.getTime(), simdi) ?? -1, hucre: a => { const t = tuketim(okumaMap.get(a.id) || [], ayBas.getTime(), simdi); return t == null ? '—' : sayi(t, 1); } },
            { id: 'durum', ad: 'Durum', hucre: a => { const u = uyarilar.filter(x => x.a.id === a.id); return a.durum === 'kapali' ? <Rozet ton="notr">Kapalı</Rozet> : u.length ? <Rozet ton="uyari">{ANOMALI_AD[u[0].tur]}</Rozet> : <Rozet ton="ok">Aktif</Rozet>; } }
          ]}
          kart={a => ({ ust: <b>{a.ad}</b>, alt: <>{a.aboneNo} · {a.koy} · bu ay {(() => { const t = tuketim(okumaMap.get(a.id) || [], ayBas.getTime(), simdi); return t == null ? '—' : `${sayi(t, 1)} m³`; })()}</>, sag: uyarilar.some(x => x.a.id === a.id) ? <Rozet ton="uyari">Uyarı</Rozet> : undefined })}
          bos={<BosDurum ikon={<Receipt />} baslik="Abone yok" />} />
      </div>}

      {sekme === 'okuma' && <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-4)' }}>
        <Bolum baslik="Sayaç uyarıları" say={uyarilar.length}>{uyarilar.length ? <div className="liste-sade" data-test="sayac-uyarilari">{uyarilar.map(x => (
          <button type="button" key={`${x.a.id}-${x.tur}`} className="liste-sade__oge liste-sade__oge--dugme" onClick={() => setSecili(x.a)} style={{ textAlign: 'left' }}>
            <AlertTriangle size={16} aria-hidden /><span style={{ flex: 1 }}><b>{x.a.ad} · {ANOMALI_AD[x.tur]}</b><small>{x.a.koy} · {x.a.aboneNo} · {x.ayrinti}</small></span></button>))}</div>
          : <p style={{ color: 'var(--fg-3)' }}>Sayaç uyarısı yok.</p>}</Bolum>
        <Bolum baslik="Okuma durumu">
          <div className="ozet-kutular">
            <div className="ozet-kutu"><span>Uzaktan okumalı</span><b className="sayi">{d.aboneler.filter(a => a.sayacTur !== 'mekanik').length}</b></div>
            <div className="ozet-kutu"><span>Elle okunan</span><b className="sayi">{d.aboneler.filter(a => a.sayacTur === 'mekanik').length}</b></div>
            <div className="ozet-kutu"><span>Bugün okunan</span><b className="sayi">{d.aboneler.filter(a => { const o = endeksAn(okumaMap.get(a.id) || [], simdi); return o && simdi - Date.parse(o.zaman) < GUN; }).length}</b></div>
          </div>
          <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Uzaktan okumalı sayaçlar günde bir endeks gönderir. Elle okunan sayacın okuması, abonenin kartından "Okuma gir" ile eklenir.</p>
        </Bolum>
      </div>}

      {sekme === 'denge' && <div style={{ marginTop: 'var(--s-3)' }}>
        <div className="kart" style={{ padding: 'var(--s-3)', marginBottom: 'var(--s-3)', display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', alignItems: 'center' }}><TarihAraligi deger={aralik} degis={setAralik} /><DisaAktarDugmesi rapor={() => dengeRapor} /></div>
        <RaporGorunumu rapor={dengeRapor} />
      </div>}

      {sekme === 'fatura' && <FaturaBolumu donem={donem} setDonem={setDonem} faturalar={donemFatura} d={d} v={v} okumaMap={okumaMap} />}

      {sekme === 'tarife' && <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-3)' }}>
        <Serit>Tarife, yetkili kurulun kararıyla girilir (köy ihtiyar heyeti, il genel meclisi ya da birlik). Kademeli fiyat: her kademedeki m³ kendi fiyatıyla hesaplanır.</Serit>
        {y.faturaKes && <div><Dugme ikon={<Plus size={16} />} onClick={() => setTarifeForm('yeni')}>Tarife ekle</Dugme></div>}
        {d.tarifeler.map(t => <div key={t.id} className="kart" style={{ padding: 'var(--s-3)' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ flex: 1 }}>{t.ad}</b>{t.deneme && <Rozet ton="uyari">Deneme</Rozet>}<Rozet ton="notr">{t.tip === 'hepsi' ? 'Bütün aboneler' : ABONE_TIP[t.tip]}</Rozet>{y.faturaKes && <Dugme boy="kucuk" ikon={<Pencil size={14} />} onClick={() => setTarifeForm(t)}>Düzenle</Dugme>}</div>
          <small style={{ color: 'var(--fg-3)' }}>{t.kademeler.map((k, n) => `${n === 0 ? 0 : t.kademeler[n - 1].ustM3}–${k.ustM3 ?? '∞'} m³: ${TL(k.birimFiyat)}`).join(' · ')}{t.sabitBedel ? ` · sabit ${TL(t.sabitBedel)}` : ''} · KDV {t.kdvYuzde == null ? 'girilmedi' : `%${t.kdvYuzde}`} · karar: {t.karar || '—'} · {t.gecerlilik} tarihinden</small>
        </div>)}
      </div>}

      {secili && <AbonePenceresi a={secili} okumalar={okumaMap.get(secili.id) || []} uyarilar={uyarilar.filter(x => x.a.id === secili.id)} kapat={() => setSecili(null)} duzenle={() => { setForm(secili); setSecili(null); }} />}
      {form && <AboneFormu a={form === 'yeni' ? null : form} istasyonlar={v.istasyonlar.map(i => ({ id: i.id, koy: i.koy, ilce: i.ilce }))} sonId={Math.max(0, ...d.aboneler.map(a => a.id)) + 1} kapat={() => setForm(null)} />}
      {tarifeForm && <TarifeFormu t={tarifeForm === 'yeni' ? null : tarifeForm} tarifeler={d.tarifeler} kapat={() => setTarifeForm(null)} />}
    </Sayfa>
  );
}

function FaturaBolumu({ donem, setDonem, faturalar, d, v, okumaMap }: { donem: string; setDonem: (s: string) => void; faturalar: Fatura[]; d: NonNullable<ReturnType<typeof useAbone>['data']>; v: NonNullable<ReturnType<typeof useIzleme>['data']>; okumaMap: Map<number, Okuma[]> }) {
  const y = useIzlemeYetki(); const islem = useAboneIslem(); const bildir = useBildir(); const onay = useOnay(); const { kullanici } = useOturum();
  const [b, s] = donemAraligi(donem);
  const taslak = useMemo(() => d.aboneler.filter(a => a.durum === 'aktif').map(a => {
    const i = v.istasyonlar.find(x => x.id === a.istasyonId); const t = tarifeBul(d.tarifeler, a.tip); const l = okumaMap.get(a.id) || [];
    const ilk = endeksAn(l, b), son = endeksAn(l, s); const m3 = tuketim(l, b, s);
    return { a, faturalayan: i?.faturalayan || null, t, ilk, son, m3, tutar: m3 != null && t ? tutarHesapla(m3, t) : null };
  }), [d, v, okumaMap, b, s]);
  const kesilebilir = taslak.filter(x => x.m3 != null && x.t && x.faturalayan && !faturalar.some(f => f.aboneId === x.a.id && f.durum !== 'iptal'));
  const sorunlu = taslak.filter(x => x.m3 == null || !x.t || !x.faturalayan);
  const kes = async () => {
    if (!(await onay({ baslik: `${donemAd(donem)} faturaları kesilsin mi?`, metin: `${kesilebilir.length} abone için toplam ${TL(kesilebilir.reduce((x, k) => x + (k.tutar || 0), 0))} tahakkuk oluşur. ${d.ornek ? 'Bu örnek veridir, gerçek fatura oluşmaz.' : ''}`, evet: 'Faturaları kes' }))) return;
    const zaman = new Date().toISOString();
    const yeni: Fatura[] = kesilebilir.map((x, n) => ({ id: Date.now() + n, aboneId: x.a.id, donem, ilkEndeks: x.ilk?.endeks ?? 0, sonEndeks: x.son?.endeks ?? 0, tuketim: Math.round(x.m3! * 1000) / 1000, tutar: x.tutar!, tarifeId: x.t!.id, durum: 'kesildi', kesen: kullanici?.ad || '', faturalayan: x.faturalayan!, kesildi: zaman, odendi: null }));
    const r = await islem('fatura', g => ({ ...g, faturalar: [...g.faturalar, ...yeni] }), { donem, faturalar: yeni });
    bildir(r.ok ? { ton: 'ok', metin: `${yeni.length} fatura kesildi.` } : { ton: 'uyari', metin: r.err });
  };
  const durum = async (f: Fatura, x: Fatura['durum']) => { const r = await islem('fatura', g => ({ ...g, faturalar: g.faturalar.map(k => (k.id === f.id ? { ...k, durum: x, odendi: x === 'odendi' ? new Date().toISOString() : null } : k)) }), { id: f.id, durum: x }); if (!r.ok) bildir({ ton: 'uyari', metin: r.err }); };
  const rapor: Rapor = { baslik: `Faturalar: ${donemAd(donem)}`, altBaslik: 'Kırşehir İl Özel İdaresi · Abone ve fatura', dosya: `faturalar-${donem}`, dipnot: d.ornek ? 'ÖRNEK VERİ: gerçek fatura değildir.' : undefined,
    ozet: [{ ad: 'Fatura', deger: faturalar.length }, { ad: 'Toplam', deger: Math.round(faturalar.reduce((x, f) => x + f.tutar, 0)), birim: '₺' }, { ad: 'Ödenen', deger: Math.round(faturalar.filter(f => f.durum === 'odendi').reduce((x, f) => x + f.tutar, 0)), birim: '₺' }],
    tablolar: [{ sutunlar: [{ ad: 'Abone no' }, { ad: 'Ad' }, { ad: 'Köy' }, { ad: 'İlk endeks', tur: 'sayi' }, { ad: 'Son endeks', tur: 'sayi' }, { ad: 'Tüketim m³', tur: 'sayi', kesir: 1 }, { ad: 'Tutar', tur: 'para' }, { ad: 'Durum' }, { ad: 'Kesen kurum' }],
      satirlar: faturalar.map(f => { const a = d.aboneler.find(x => x.id === f.aboneId); return [a?.aboneNo, a?.ad, a?.koy, f.ilkEndeks, f.sonEndeks, f.tuketim, f.tutar, f.durum === 'odendi' ? 'Ödendi' : f.durum === 'iptal' ? 'İptal' : 'Kesildi', FATURALAYAN[f.faturalayan] || f.faturalayan]; }) }] };
  return (
    <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-3)' }}>
      <div style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', alignItems: 'center' }}>
        <Alan etiket="Dönem">{id => <Giris id={id} type="month" value={donem} onChange={e => e.target.value && setDonem(e.target.value)} style={{ width: 'auto' }} />}</Alan>
        {y.faturaKes && <Dugme tur="ana" disabled={!kesilebilir.length} onClick={kes}>{kesilebilir.length ? `${kesilebilir.length} faturayı kes` : 'Kesilecek fatura yok'}</Dugme>}
        <DisaAktarDugmesi rapor={() => rapor} />
      </div>
      {!y.faturaKes && <Serit ikon={<Lock size={16} />}>Fatura kesme yetkiniz yok. Varsayılan olarak yönetici ve müdür keser.</Serit>}
      {sorunlu.length > 0 && <Serit ton="uyari">{sorunlu.length} abonede fatura hesaplanamıyor: {[...new Set(sorunlu.map(x => (!x.faturalayan ? 'faturayı kesen seçilmemiş' : !x.t ? 'tarife yok' : 'dönem başı ya da sonu okuması yok')))].join(', ')}.</Serit>}
      {faturalar.length ? <RaporGorunumu rapor={rapor} /> : <p style={{ color: 'var(--fg-3)' }}>{donemAd(donem)} için kesilmiş fatura yok. {kesilebilir.length ? `${kesilebilir.length} abone için kesilebilir; toplam ${TL(kesilebilir.reduce((x, k) => x + (k.tutar || 0), 0))}.` : ''}</p>}
      {y.tahsilat && faturalar.some(f => f.durum === 'kesildi') && <Bolum baslik="Ödeme işle"><div className="liste-sade">{faturalar.filter(f => f.durum === 'kesildi').slice(0, 50).map(f => { const a = d.aboneler.find(x => x.id === f.aboneId); return (
        <div key={f.id} className="liste-sade__oge"><span style={{ flex: 1 }}><b>{a?.ad}</b><small>{a?.aboneNo} · {sayi(f.tuketim, 1)} m³ · {TL(f.tutar)}</small></span><Dugme boy="kucuk" onClick={() => durum(f, 'odendi')}>Ödendi</Dugme></div>); })}</div></Bolum>}
    </div>
  );
}

function AbonePenceresi({ a, okumalar, uyarilar, kapat, duzenle }: { a: Abone; okumalar: Okuma[]; uyarilar: { tur: keyof typeof ANOMALI_AD; ayrinti: string }[]; kapat: () => void; duzenle: () => void }) {
  const y = useIzlemeYetki(); const islem = useAboneIslem(); const bildir = useBildir(); const { kullanici } = useOturum();
  const [endeks, setEndeks] = useState('');
  const l = [...okumalar].sort((x, z) => Date.parse(x.zaman) - Date.parse(z.zaman));
  const gunluk: Nokta[] = l.slice(1).map((o, k) => [Date.parse(o.zaman), Math.max(0, o.endeks - l[k].endeks) / Math.max(1, (Date.parse(o.zaman) - Date.parse(l[k].zaman)) / GUN)]);
  const ekle = async () => { const e = Number(endeks.replace(',', '.')); if (!Number.isFinite(e)) return;
    const o: Okuma = { id: Date.now(), aboneId: a.id, zaman: new Date().toISOString(), endeks: e, kaynak: 'el', okuyan: kullanici?.ad || '' };
    const r = await islem('okuma', g => ({ ...g, okumalar: [...g.okumalar, o] }), o); bildir(r.ok ? { ton: 'ok', metin: 'Okuma eklendi.' } : { ton: 'uyari', metin: r.err }); if (r.ok) setEndeks(''); };
  return (
    <Pencere acik kapat={kapat} baslik={`${a.ad} · ${a.aboneNo}`} ikon={<Gauge size={18} />} genis alt={<>{y.aboneYonet && <Dugme ikon={<Pencil size={16} />} onClick={duzenle}>Aboneyi düzenle</Dugme>}<Dugme onClick={kapat}>Kapat</Dugme></>}>
      <div style={{ display: 'grid', gap: 'var(--s-3)' }}>
        <small style={{ color: 'var(--fg-3)' }}>{a.koy} · {a.ilce} · {ABONE_TIP[a.tip]} · sayaç {a.sayacNo} ({SAYAC_TUR[a.sayacTur]}) · {a.durum === 'aktif' ? 'aktif' : 'kapalı'}</small>
        {uyarilar.map(u => <Serit key={u.tur} ton="uyari"><b>{ANOMALI_AD[u.tur]}.</b> {u.ayrinti}</Serit>)}
        <Bolum baslik="Günlük tüketim"><ZamanGrafik etiket="Günlük tüketim" birim="m³/gün" enAz={0} seriler={[{ ad: 'Tüketim', renk: '#257de0', noktalar: gunluk, basamak: true }]} /></Bolum>
        <Bolum baslik="Son okumalar" say={l.length}><div className="liste-sade">{l.slice(-8).reverse().map(o => <div key={o.id} className="liste-sade__oge"><span style={{ flex: 1 }}>{new Date(o.zaman).toLocaleString('tr-TR')}</span><small>{o.kaynak === 'el' ? `Elle · ${o.okuyan}` : 'Uzaktan'}</small><b className="sayi">{sayi(o.endeks, 3)}</b></div>)}</div></Bolum>
        {y.aboneYonet && <div style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}><Alan etiket="Okuma gir (endeks)" birim="m³">{id => <Giris id={id} inputMode="decimal" value={endeks} onChange={e => setEndeks(e.target.value)} />}</Alan><Dugme disabled={!endeks} onClick={ekle}>Okumayı kaydet</Dugme></div>}
      </div>
    </Pencere>
  );
}

function AboneFormu({ a, istasyonlar, sonId, kapat }: { a: Abone | null; istasyonlar: { id: number; koy: string; ilce: string }[]; sonId: number; kapat: () => void }) {
  const islem = useAboneIslem(); const bildir = useBildir();
  const [f, setF] = useState<Abone>(() => a || { id: sonId, aboneNo: '', ad: '', ilce: istasyonlar[0]?.ilce || '', koy: istasyonlar[0]?.koy || '', istasyonId: istasyonlar[0]?.id ?? null, tip: 'konut', sayacNo: '', sayacTur: 'lorawan', durum: 'aktif', acilis: new Date().toISOString().slice(0, 10) });
  const s = <K extends keyof Abone>(k: K, x: Abone[K]) => setF(o => ({ ...o, [k]: x }));
  const hata = !f.aboneNo.trim() ? 'Abone numarasını girin.' : !f.ad.trim() ? 'Adı girin.' : !f.sayacNo.trim() ? 'Sayaç numarasını girin.' : '';
  const kaydet = async () => { const r = await islem('abone', g => ({ ...g, aboneler: [...g.aboneler.filter(x => x.id !== f.id), f] }), f); bildir(r.ok ? { ton: 'ok', metin: `${f.ad} kaydedildi.` } : { ton: 'uyari', metin: r.err }); if (r.ok) kapat(); };
  return (
    <Pencere acik kapat={kapat} baslik={a ? `${a.ad} · düzenle` : 'Yeni abone'} genis alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!!hata} onClick={kaydet}>Kaydet</Dugme></>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 'var(--s-3)' }}>
        <Alan etiket="Abone no">{id => <Giris id={id} value={f.aboneNo} onChange={e => s('aboneNo', e.target.value)} />}</Alan>
        <Alan etiket="Ad soyad / kurum">{id => <Giris id={id} value={f.ad} onChange={e => s('ad', e.target.value)} />}</Alan>
        <Alan etiket="Köy (izlenen tesis)">{id => <Secim id={id} value={f.istasyonId ?? ''} onChange={e => { const i = istasyonlar.find(x => x.id === Number(e.target.value)); if (i) setF(o => ({ ...o, istasyonId: i.id, koy: i.koy, ilce: i.ilce })); }}>{istasyonlar.map(i => <option key={i.id} value={i.id}>{i.koy} · {i.ilce}</option>)}</Secim>}</Alan>
        <Alan etiket="Abone türü">{id => <Secim id={id} value={f.tip} onChange={e => s('tip', e.target.value as AboneTip)}>{Object.entries(ABONE_TIP).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</Secim>}</Alan>
        <Alan etiket="Sayaç no">{id => <Giris id={id} value={f.sayacNo} onChange={e => s('sayacNo', e.target.value)} />}</Alan>
        <Alan etiket="Sayaç türü">{id => <Secim id={id} value={f.sayacTur} onChange={e => s('sayacTur', e.target.value as SayacTur)}>{Object.entries(SAYAC_TUR).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</Secim>}</Alan>
        <Alan etiket="Durum">{id => <Secim id={id} value={f.durum} onChange={e => s('durum', e.target.value as Abone['durum'])}><option value="aktif">Aktif</option><option value="kapali">Kapalı</option></Secim>}</Alan>
      </div>
      {hata && <small style={{ color: 'var(--fg-3)' }}>{hata}</small>}
    </Pencere>
  );
}

function TarifeFormu({ t, tarifeler, kapat }: { t: Tarife | null; tarifeler: Tarife[]; kapat: () => void }) {
  const islem = useAboneIslem(); const bildir = useBildir();
  const [f, setF] = useState<Tarife>(() => t ? { ...t, deneme: false } : { id: Math.max(0, ...tarifeler.map(x => x.id)) + 1, ad: '', tip: 'hepsi', kademeler: [{ ustM3: null, birimFiyat: 0 }], sabitBedel: 0, kdvYuzde: null, karar: '', gecerlilik: new Date().toISOString().slice(0, 10), deneme: false });
  const kd = (n: number, x: Partial<Kademe>) => setF(o => ({ ...o, kademeler: o.kademeler.map((k, j) => (j === n ? { ...k, ...x } : k)) }));
  const say = (x: string) => (x === '' ? null : Number(x.replace(',', '.')));
  const hata = !f.ad.trim() ? 'Tarife adını girin.' : !f.karar.trim() ? 'Karar sayısını ve tarihini girin.' : f.kademeler.some(k => !(k.birimFiyat >= 0)) ? 'Birim fiyatları girin.' : f.kademeler.slice(0, -1).some((k, n) => k.ustM3 == null || (n > 0 && k.ustM3 <= (f.kademeler[n - 1].ustM3 ?? 0))) ? 'Kademe üst sınırları artarak girilmeli; son kademe sınırsızdır.' : '';
  const kaydet = async () => { const yeni = [...tarifeler.filter(x => x.id !== f.id), f]; const r = await islem('tarifeler', g => ({ ...g, tarifeler: yeni }), f); bildir(r.ok ? { ton: 'ok', metin: 'Tarife kaydedildi.' } : { ton: 'uyari', metin: r.err }); if (r.ok) kapat(); };
  return (
    <Pencere acik kapat={kapat} baslik={t ? `${t.ad} · düzenle` : 'Yeni tarife'} genis alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" disabled={!!hata} onClick={kaydet}>Kaydet</Dugme></>}>
      <div style={{ display: 'grid', gap: 'var(--s-3)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 'var(--s-3)' }}>
          <Alan etiket="Tarife adı">{id => <Giris id={id} value={f.ad} onChange={e => setF(o => ({ ...o, ad: e.target.value }))} />}</Alan>
          <Alan etiket="Abone türü">{id => <Secim id={id} value={f.tip} onChange={e => setF(o => ({ ...o, tip: e.target.value as Tarife['tip'] }))}><option value="hepsi">Bütün aboneler</option>{Object.entries(ABONE_TIP).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</Secim>}</Alan>
          <Alan etiket="Karar (kurul, sayı, tarih)">{id => <Giris id={id} value={f.karar} onChange={e => setF(o => ({ ...o, karar: e.target.value }))} placeholder="Örn. Köy ihtiyar heyeti 2027/1, 05.01.2027" />}</Alan>
          <Alan etiket="Geçerlilik başlangıcı">{id => <Giris id={id} type="date" value={f.gecerlilik} onChange={e => setF(o => ({ ...o, gecerlilik: e.target.value }))} />}</Alan>
          <Alan etiket="Sabit bedel" birim="₺ / ay">{id => <Giris id={id} inputMode="decimal" value={String(f.sabitBedel)} onChange={e => setF(o => ({ ...o, sabitBedel: say(e.target.value) ?? 0 }))} />}</Alan>
          <Alan etiket="KDV" birim="% (boş: eklenmez)">{id => <Giris id={id} inputMode="decimal" value={f.kdvYuzde == null ? '' : String(f.kdvYuzde)} onChange={e => setF(o => ({ ...o, kdvYuzde: say(e.target.value) }))} />}</Alan>
        </div>
        <b>Kademeler</b>
        {f.kademeler.map((k, n) => <div key={n} style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
          <Alan etiket={`${n + 1}. kademe üst sınırı`} birim="m³ (boş: sınırsız)">{id => <Giris id={id} inputMode="decimal" value={k.ustM3 == null ? '' : String(k.ustM3)} onChange={e => kd(n, { ustM3: say(e.target.value) })} />}</Alan>
          <Alan etiket="Birim fiyat" birim="₺/m³">{id => <Giris id={id} inputMode="decimal" value={String(k.birimFiyat)} onChange={e => kd(n, { birimFiyat: say(e.target.value) ?? 0 })} />}</Alan>
          {f.kademeler.length > 1 && <Dugme boy="kucuk" tur="sade" onClick={() => setF(o => ({ ...o, kademeler: o.kademeler.filter((_, j) => j !== n) }))}>Sil</Dugme>}
        </div>)}
        <div><Dugme boy="kucuk" ikon={<Plus size={14} />} onClick={() => setF(o => ({ ...o, kademeler: [...o.kademeler.slice(0, -1).length ? o.kademeler.slice(0, -1) : [], { ...o.kademeler[o.kademeler.length - 1], ustM3: (o.kademeler[o.kademeler.length - 2]?.ustM3 ?? 0) + 10 }, { ustM3: null, birimFiyat: o.kademeler[o.kademeler.length - 1].birimFiyat }] }))}>Kademe ekle</Dugme></div>
        {hata && <small style={{ color: 'var(--fg-3)' }}>{hata}</small>}
      </div>
    </Pencere>
  );
}
