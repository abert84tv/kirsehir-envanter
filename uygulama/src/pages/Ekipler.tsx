// Ekipler ve personel: aynı sayfada iki sekme. Ekleme/düzenleme pencereyle, kurallar ortak/ekip.ts'de.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Phone, Wrench, MapPin, Plus, Pencil, Trash2, UserPlus, UserRound, Info } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { Alan, AramaKutusu, BosDurum, Cip, Dugme, Giris, Iskelet, ListeIskeleti, Metin, Rozet, Secim, Sekmeler, Serit } from '@/ui/temel';
import { Pencere, useOnay } from '@/ui/katman';
import { VeriTablosu } from '@/ui/tablo';
import { useVeri, useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { useParam } from '@/ortak/param';
import { acikMi, asama } from '@/ortak/ariza';
import { ILCELER } from '@/ortak/tesis';
import { bosEkip, bosPersonel, ekipBagli, ekipKaydet, ekipSil, ekiptenForm, gorevde, personelKaydet, personelSil, personeldenForm, yeniKimlik, type EkipFormu, type PersonelFormu } from '@/ortak/ekip';
import { MESLEKLER, PERSONEL_DURUM, VARDIYALAR } from '@/lib/sabitler';
import { basHarfler, norm } from '@/lib/bicim';
import type { Ariza, Ekip, Personel } from '@/lib/tipler';

interface Yaz { anahtar: 'ekip' | 'personel'; f: (eski: never[]) => unknown[] | string; ne: string; detay: string; kapsam: string }

export default function Ekipler() {
  const kurum = useVeri('kurum');
  const ariza = useVeri('arizalar');
  const { yetki } = useOturum();
  const [sekme, setSekme] = useParam('sekme', 'ekipler');
  const yonetir = yetki('ekipYonet');
  const ekipler = kurum.data?.ekip || [];
  const personel = kurum.data?.personel || [];
  const acik = useMemo(() => (ariza.data || []).filter(acikMi), [ariza.data]);
  const [ekipForm, setEkipForm] = useState<{ g: EkipFormu; eski: string | null } | null>(null);
  const [kisiForm, setKisiForm] = useState<PersonelFormu | null>(null);
  const kb = useKayitBildir();
  const onay = useOnay();
  const yaz = useYaz((y: Yaz) => kaynak().kurumDegistir(y.anahtar, y.f as never, { ne: y.ne, detay: y.detay, kapsam: y.kapsam }), ['kurum', 'denetim']);
  const calistir = async (y: Yaz, basari: string, sonra?: () => void) => {
    try { await yaz.mutateAsync(y); kb.basari(basari); sonra?.(); } catch (e) { kb.hata(e); }
  };
  const bagli = (ad: string) => ekipBagli(ad, ariza.data || [], kurum.data);

  const ekipSilSor = async (e: Ekip) => {
    const b = bagli(e.ad);
    const s = ekipSil(ekipler, e.ad, b);
    if (typeof s === 'string') return kb.hata(new Error(s));
    if (await onay({ baslik: `${e.ad} silinsin mi?`, metin: b.tum ? `Geçmiş ${b.tum} arıza kaydında ekip adı olduğu gibi kalır, istatistik bozulmaz.` : 'Ekip listeden kalkar. Üyeler personel listesinde kalır.', evet: 'Ekibi sil', tehlike: true }))
      calistir({ anahtar: 'ekip', f: (l: Ekip[]) => ekipSil(l, e.ad, b), ne: 'Ekip listeden kaldırıldı', detay: '', kapsam: e.ad } as Yaz, `${e.ad} listeden kaldırıldı.`);
  };
  const kisiSilSor = async (p: Personel) => {
    const s = personelSil(personel, ekipler, p.id);
    if (typeof s === 'string') return kb.hata(new Error(s));
    if (await onay({ baslik: `${p.ad} silinsin mi?`, metin: 'Kişi personel listesinden çıkar. Geçmiş kayıtlar etkilenmez.', evet: 'Kişiyi sil', tehlike: true }))
      calistir({ anahtar: 'personel', f: (l: Personel[]) => personelSil(l, ekipler, p.id), ne: 'Personel silindi', detay: p.meslek || '', kapsam: p.ad } as Yaz, `${p.ad} listeden çıkarıldı.`);
  };
  const ekipKaydetSor = (g: EkipFormu) => {
    const eski = ekipForm?.eski ?? null;
    const s = ekipKaydet(ekipler, personel, g, eski);
    if (typeof s === 'string') return s;
    calistir({ anahtar: 'ekip', f: (l: Ekip[]) => ekipKaydet(l, personel, g, eski), ne: eski ? 'Ekip güncellendi' : 'Ekip eklendi', detay: `${g.vardiya} · ${g.uyeIdler.length} kişi`, kapsam: g.ad.trim() } as Yaz,
      eski ? `${g.ad.trim()} güncellendi.` : `${g.ad.trim()} eklendi. Artık arızaya ekip atarken listede çıkıyor.`, () => setEkipForm(null));
    return null;
  };
  const kisiKaydetSor = (g: PersonelFormu) => {
    const g2 = { ...g, id: g.id || yeniKimlik() };
    const s = personelKaydet(personel, g2);
    if (typeof s === 'string') return s;
    calistir({ anahtar: 'personel', f: (l: Personel[]) => personelKaydet(l, g2), ne: g.id ? 'Personel güncellendi' : 'Personel eklendi', detay: g.meslek, kapsam: g.ad.trim() } as Yaz,
      g.id ? `${g.ad.trim()} güncellendi.` : `${g.ad.trim()} eklendi. Şimdi bir ekibe üye yapabilirsiniz.`, () => setKisiForm(null));
    return null;
  };

  const eylem = yonetir ? (sekme === 'personel'
    ? <Dugme tur="ana" ikon={<UserPlus />} onClick={() => setKisiForm(bosPersonel())}>Personel ekle</Dugme>
    : <Dugme tur="ana" ikon={<Plus />} onClick={() => setEkipForm({ g: bosEkip(), eski: null })}>Ekip ekle</Dugme>) : undefined;
  const kilitli = (ad: string | null) => { if (!ad) return false; const b = bagli(ad); return b.tum + b.zimmet + b.arac > 0; };

  return (
    <Sayfa baslik="Ekipler" say={sekme === 'personel' ? personel.length : ekipler.length} altBaslik={`${personel.length} personel · ${acik.filter(f => f.ekip).length} atanmış açık iş`} eylem={eylem}
      arac={<Sekmeler etiket="Ekipler ve personel" secili={sekme as 'ekipler' | 'personel'} degis={setSekme} sekmeler={[{ id: 'ekipler', ad: 'Ekipler', say: ekipler.length }, { id: 'personel', ad: 'Personel', say: personel.length }]} />}
      dolgulu>
      {sekme === 'personel'
        ? <PersonelListesi personel={personel} ekipler={ekipler} yukleniyor={kurum.isLoading} yonetir={yonetir} duzenle={p => setKisiForm(personeldenForm(p))} sil={kisiSilSor} ekle={() => setKisiForm(bosPersonel())} />
        : <EkipKartlari ekipler={ekipler} personel={personel} acik={acik} yukleniyor={kurum.isLoading} yonetir={yonetir} duzenle={e => setEkipForm({ g: ekiptenForm(e), eski: e.ad })} sil={ekipSilSor} ekle={() => setEkipForm({ g: bosEkip(), eski: null })} />}
      {ekipForm && <EkipPenceresi form={ekipForm} personel={personel} adKilitli={kilitli(ekipForm.eski)} kapat={() => setEkipForm(null)} bekliyor={yaz.isPending} kaydet={ekipKaydetSor} sil={ekipForm.eski ? () => { const e = ekipler.find(x => x.ad === ekipForm.eski); setEkipForm(null); if (e) ekipSilSor(e); } : undefined} />}
      {kisiForm && <KisiPenceresi form={kisiForm} kapat={() => setKisiForm(null)} bekliyor={yaz.isPending} kaydet={kisiKaydetSor} sil={kisiForm.id ? () => { const p = personel.find(x => x.id === kisiForm.id); setKisiForm(null); if (p) kisiSilSor(p); } : undefined} />}
    </Sayfa>
  );
}

function EkipKartlari({ ekipler, personel, acik, yukleniyor, yonetir, duzenle, sil, ekle }: { ekipler: Ekip[]; personel: Personel[]; acik: Ariza[]; yukleniyor: boolean; yonetir: boolean; duzenle: (e: Ekip) => void; sil: (e: Ekip) => void; ekle: () => void }) {
  const git = useNavigate();
  const enCok = Math.max(1, ...ekipler.map(e => acik.filter(f => f.ekip === e.ad).length));
  if (yukleniyor) return <div className="izgara izgara--3">{[1, 2, 3].map(i => <Iskelet key={i} y={220} r={14} />)}</div>;
  if (!ekipler.length) return <BosDurum ikon={<Users />} baslik="Henüz ekip yok" aciklama="Arızalara ekip atayabilmek için önce ekip ekleyin." eylem={yonetir ? <Dugme tur="ana" ikon={<Plus />} onClick={ekle}>İlk ekibi ekle</Dugme> : undefined} />;
  return (
    <div className="izgara izgara--3">
      {ekipler.map((e, i) => {
        const l = acik.filter(f => f.ekip === e.ad);
        const uyeler = personel.filter(p => (e.uyeIdler || []).includes(p.id));
        const sef = personel.find(p => p.id === e.sefId);
        const yok = uyeler.filter(p => !gorevde(p)).length;
        return (
          <section key={e.ad} className="kart" style={{ animation: `yukselBelir var(--d-slow) var(--ease) ${Math.min(i, 8) * 50}ms both` }}>
            <div className="kart__ust"><span className="tur-isaret" style={{ ['--tc' as string]: 'var(--accent)' }}><Users /></span><h2 className="kart__baslik">{e.ad}</h2>{e.vardiya && <Rozet noktasiz>{e.vardiya}</Rozet>}</div>
            <div className="kart__govde" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-xs)', color: 'var(--fg-3)', marginBottom: 6 }}><span>İş yükü</span><span className="sayi">{l.length} açık iş · {l.filter(f => asama(f) === 'sahada').length} sahada</span></div>
                <div className="ilerleme"><span style={{ width: `${(l.length / enCok) * 100}%`, background: l.length > 5 ? 'var(--warn)' : 'var(--accent)' }} /></div>
              </div>
              <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--fg-2)', display: 'flex', gap: 6, alignItems: 'center' }}><MapPin size={14} /> {(e.bolgeler || []).length ? (e.bolgeler || []).join(', ') : 'Bütün il'}</p>
              <div className="uye-liste">{uyeler.map(p => <span key={p.id} className="uye" title={`${p.ad}${p.meslek ? ' · ' + p.meslek : ''}`}><span className="avatar avatar--kucuk">{basHarfler(p.ad)}</span>{p.ad}{p.id === e.sefId && <Rozet noktasiz ton="vurgu">Şef</Rozet>}{!gorevde(p) && <Rozet ton="uyari">{PERSONEL_DURUM[p.durum || ''] || p.durum}</Rozet>}</span>)}{!uyeler.length && <span style={{ color: 'var(--fg-4)', fontSize: 'var(--fs-sm)' }}>Üye eklenmemiş</span>}</div>
              {yok > 0 && <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--warn-fg)' }}>{yok} kişi bugün görevde değil.</p>}
              <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' }}>
                <button className="btn btn--kucuk" onClick={() => git(`/isler?gorunum=liste&ekip=${encodeURIComponent(e.ad)}`)}><Wrench size={14} /> İşlerini gör</button>
                {(e.tel || sef?.tel) && <a className="btn btn--kucuk" href={`tel:${e.tel || sef?.tel}`}><Phone size={14} /> Ara</a>}
                {yonetir && <button className="btn btn--kucuk" onClick={() => duzenle(e)}><Pencil size={14} /> Düzenle</button>}
                {yonetir && <button className="btn btn--kucuk btn--sade" aria-label={`${e.ad} ekibini sil`} title="Ekibi sil" onClick={() => sil(e)}><Trash2 size={14} /></button>}
              </div>
            </div>
          </section>);
      })}
    </div>
  );
}

function PersonelListesi({ personel, ekipler, yukleniyor, yonetir, duzenle, sil, ekle }: { personel: Personel[]; ekipler: Ekip[]; yukleniyor: boolean; yonetir: boolean; duzenle: (p: Personel) => void; sil: (p: Personel) => void; ekle: () => void }) {
  const [q, setQ] = useState('');
  const ekipAdi = (id: string) => ekipler.filter(e => (e.uyeIdler || []).includes(id)).map(e => e.ad).join(', ');
  const l = personel.filter(p => !q || norm(`${p.ad} ${p.meslek} ${p.tel} ${ekipAdi(p.id)}`).includes(norm(q)));
  if (yukleniyor) return <ListeIskeleti />;
  if (!personel.length) return <BosDurum ikon={<UserRound />} baslik="Henüz personel yok" aciklama="Kişileri buraya ekleyin, sonra ekiplere üye yapın." eylem={yonetir ? <Dugme tur="ana" ikon={<UserPlus />} onClick={ekle}>İlk kişiyi ekle</Dugme> : undefined} />;
  const durum = (p: Personel) => gorevde(p) ? <Rozet ton="ok">{PERSONEL_DURUM[p.durum || 'aktif'] || 'Görevde'}</Rozet> : <Rozet ton="uyari">{PERSONEL_DURUM[p.durum || ''] || p.durum}</Rozet>;
  return (
    <div className="kart" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 400 }}>
      <div style={{ padding: 'var(--s-4)', display: 'flex', gap: 'var(--s-3)', alignItems: 'center', flexWrap: 'wrap' }}><AramaKutusu deger={q} degis={setQ} yer="Ad, meslek veya ekip ara" className="arac-cubugu__arama" />{yonetir && <span className="personel-ipucu" style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Düzenlemek için kişinin üstüne tıklayın.</span>}</div>
      <VeriTablosu etiket="Personel" satirlar={l} anahtar={p => p.id} varsayilanSira={{ id: 'ad', yon: 1 }} sec={yonetir ? duzenle : undefined}
        sutunlar={[
          { id: 'ad', ad: 'Ad soyad', deger: p => p.ad, hucre: p => <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center', fontWeight: 550 }}><span className="avatar avatar--kucuk">{basHarfler(p.ad)}</span>{p.ad}</span> },
          { id: 'meslek', ad: 'Meslek', deger: p => p.meslek || '', hucre: p => p.meslek || '—' },
          { id: 'ekip', ad: 'Ekip', deger: p => ekipAdi(p.id), hucre: p => ekipAdi(p.id) || <span style={{ color: 'var(--fg-4)' }}>Ekipte değil</span> },
          { id: 'tel', ad: 'Telefon', deger: p => p.tel || '', hucre: p => p.tel ? <a href={`tel:${p.tel}`} onClick={e => e.stopPropagation()}>{p.tel}</a> : '—', ikincil: true },
          { id: 'durum', ad: 'Durum', deger: p => p.durum || 'aktif', hucre: durum },
          ...(yonetir ? [{ id: 'sil', ad: '', hucre: (p: Personel) => <button className="btn btn--kucuk btn--sade" aria-label={`${p.ad} kişisini sil`} title="Kişiyi sil" onClick={e => { e.stopPropagation(); sil(p); }}><Trash2 size={14} /></button> }] : [])
        ]}
        kart={p => ({ sol: <span className="avatar">{basHarfler(p.ad)}</span>, ust: p.ad, alt: [p.meslek, ekipAdi(p.id) || 'Ekipte değil'].filter(Boolean).join(' · '), sag: gorevde(p) ? undefined : durum(p) })}
        bos={<BosDurum ikon={<UserRound />} baslik="Aramaya uyan kişi yok" />} />
    </div>
  );
}

function EkipPenceresi({ form, personel, adKilitli, kapat, kaydet, bekliyor, sil }: { form: { g: EkipFormu; eski: string | null }; personel: Personel[]; adKilitli: boolean; kapat: () => void; kaydet: (g: EkipFormu) => string | null; bekliyor: boolean; sil?: () => void }) {
  const [g, setG] = useState(form.g);
  const [hata, setHata] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const d = (y: Partial<EkipFormu>) => { setG(x => ({ ...x, ...y })); setHata(null); };
  const uyeDegis = (id: string) => setG(x => { const var_ = x.uyeIdler.includes(id); return { ...x, uyeIdler: var_ ? x.uyeIdler.filter(i => i !== id) : [...x.uyeIdler, id], sefId: var_ && x.sefId === id ? '' : x.sefId }; });
  const adaylar = personel.filter(p => !q || norm(p.ad).includes(norm(q)));
  const gonder = () => setHata(kaydet(g));
  return (
    <Pencere acik kapat={kapat} baslik={form.eski ? `${form.eski} ekibini düzenle` : 'Yeni ekip'} ikon={<Users size={18} />} genis
      alt={<>{sil && <Dugme tur="tehlike-cizgi" ikon={<Trash2 />} onClick={sil} style={{ marginRight: 'auto' }}>Ekibi sil</Dugme>}<Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={bekliyor} onClick={gonder}>{form.eski ? 'Kaydet' : 'Ekibi ekle'}</Dugme></>}>
      <form onSubmit={e => { e.preventDefault(); gonder(); }} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <Alan etiket="Ekip adı" hata={hata || undefined} ipucu={adKilitli ? 'Bu ekibin geçmiş kayıtları olduğu için adı buradan değiştirilemez.' : 'Örnek: Ekip 5 — Akpınar'}>{id => <Giris id={id} autoFocus={!form.eski} value={g.ad} disabled={adKilitli} onChange={e => d({ ad: e.target.value })} placeholder="Ekip adı" />}</Alan>
        <div className="izgara izgara--2">
          <Alan etiket="Çalışma düzeni">{id => <Secim id={id} value={g.vardiya} onChange={e => d({ vardiya: e.target.value })}>{VARDIYALAR.map(v => <option key={v}>{v}</option>)}</Secim>}</Alan>
          <Alan etiket="Ekip telefonu" ipucu="Boş bırakılırsa şefin telefonu kullanılır.">{id => <Giris id={id} type="tel" inputMode="tel" value={g.tel} onChange={e => d({ tel: e.target.value })} placeholder="0555 …" />}</Alan>
        </div>
        <div className="alan"><span className="alan__etiket">Sorumlu olduğu ilçeler</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2)' }}>{ILCELER.map(il => <Cip key={il} basili={g.bolgeler.includes(il)} degis={() => d({ bolgeler: g.bolgeler.includes(il) ? g.bolgeler.filter(x => x !== il) : [...g.bolgeler, il] })}>{il}</Cip>)}</div>
          <span className="alan__ipucu">Hiçbiri seçilmezse ekip bütün ilde çalışır.</span>
        </div>
        <div className="alan"><span className="alan__etiket">Üyeler <span className="birim">{g.uyeIdler.length} kişi seçili</span></span>
          {personel.length ? <>
            {personel.length > 8 && <AramaKutusu deger={q} degis={setQ} yer="Kişi ara" />}
            <div className="secim-liste">{adaylar.map(p => {
              const secili = g.uyeIdler.includes(p.id);
              return <div key={p.id} className="secim-liste__oge" data-secili={secili || undefined}>
                <label><input type="checkbox" checked={secili} onChange={() => uyeDegis(p.id)} /><span className="avatar avatar--kucuk">{basHarfler(p.ad)}</span><span><b>{p.ad}</b><small>{p.meslek || 'Meslek girilmemiş'}{!gorevde(p) ? ` · ${PERSONEL_DURUM[p.durum || '']}` : ''}</small></span></label>
                {secili && <button type="button" className="cip" aria-pressed={g.sefId === p.id} onClick={() => d({ sefId: g.sefId === p.id ? '' : p.id })}>{g.sefId === p.id ? 'Şef' : 'Şef yap'}</button>}
              </div>; })}</div>
          </> : <Serit ikon={<Info />}>Personel listesi boş. Önce “Personel” sekmesinden kişileri ekleyin, sonra buradan ekibe alın.</Serit>}
        </div>
        <Alan etiket="Not">{id => <Metin id={id} rows={2} value={g.not} onChange={e => d({ not: e.target.value })} placeholder="İsteğe bağlı" />}</Alan>
        <button type="submit" hidden />
      </form>
    </Pencere>
  );
}

function KisiPenceresi({ form, kapat, kaydet, bekliyor, sil }: { form: PersonelFormu; kapat: () => void; kaydet: (g: PersonelFormu) => string | null; bekliyor: boolean; sil?: () => void }) {
  const [g, setG] = useState(form);
  const [hata, setHata] = useState<string | null>(null);
  const d = (y: Partial<PersonelFormu>) => { setG(x => ({ ...x, ...y })); setHata(null); };
  const gonder = () => setHata(kaydet(g));
  return (
    <Pencere acik kapat={kapat} baslik={form.id ? `${form.ad} bilgileri` : 'Yeni personel'} ikon={<UserRound size={18} />}
      alt={<>{sil && <Dugme tur="tehlike-cizgi" ikon={<Trash2 />} onClick={sil} style={{ marginRight: 'auto' }}>Sil</Dugme>}<Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={bekliyor} onClick={gonder}>{form.id ? 'Kaydet' : 'Kişiyi ekle'}</Dugme></>}>
      <form onSubmit={e => { e.preventDefault(); gonder(); }} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <Alan etiket="Ad soyad" hata={hata || undefined}>{id => <Giris id={id} autoFocus={!form.id} value={g.ad} onChange={e => d({ ad: e.target.value })} autoComplete="off" />}</Alan>
        <Alan etiket="Meslek" ipucu="Listeden seçin ya da yazın. Meslek, ekibin yetkinliğini belirler.">{id => <><Giris id={id} list="meslekler" value={g.meslek} onChange={e => d({ meslek: e.target.value })} placeholder="Örnek: Elektrik teknisyeni" /><datalist id="meslekler">{MESLEKLER.map(m => <option key={m} value={m} />)}</datalist></>}</Alan>
        <div className="izgara izgara--2">
          <Alan etiket="Telefon">{id => <Giris id={id} type="tel" inputMode="tel" value={g.tel} onChange={e => d({ tel: e.target.value })} placeholder="0555 …" />}</Alan>
          <Alan etiket="Durum" ipucu="İzinli ya da raporlu kişi ekip kartında uyarı olarak görünür.">{id => <Secim id={id} value={g.durum} onChange={e => d({ durum: e.target.value })}>{Object.entries(PERSONEL_DURUM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Secim>}</Alan>
        </div>
        <Alan etiket="Not">{id => <Metin id={id} rows={2} value={g.not} onChange={e => d({ not: e.target.value })} placeholder="İsteğe bağlı" />}</Alan>
        <button type="submit" hidden />
      </form>
    </Pencere>
  );
}
