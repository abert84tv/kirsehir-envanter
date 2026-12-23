// İş emri: açma, düzenleme, durum ve kapatma
import { useState } from 'react';
import { ClipboardCheck, Pencil, CheckCircle2 } from 'lucide-react';
import { Pencere, useOnay } from '@/ui/katman';
import { AyrintiPanel, Bolum } from '@/layout/Sayfa';
import { Alan, Cip, Dugme, Giris, Metin, Rozet, Secim, Serit, Bolumlu } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { TesisSecici } from '@/ortak/TesisSecici';
import { ACIK_DURUMLAR, IS_EMRI_DURUM, IS_EMRI_TUR, bosIsEmri, isEmrindenForm, isEmriKaydi, isEmriKontrol, type IsEmriFormu } from '@/ortak/isemri';
import { ONCELIK, type Oncelik } from '@/lib/sabitler';
import type { IsEmri } from '@/lib/tipler';
import { goreli, tarih } from '@/lib/bicim';

export function IsEmriPenceresi({ kapat, mevcut }: { kapat: () => void; mevcut?: IsEmri | null }) {
  const [g, setG] = useState<IsEmriFormu>(mevcut ? isEmrindenForm(mevcut) : bosIsEmri());
  const [hata, setHata] = useState('');
  const d = (y: Partial<IsEmriFormu>) => { setG(x => ({ ...x, ...y })); setHata(''); };
  const kurum = useVeri('kurum');
  const ekipler = (kurum.data?.ekip || []).map(e => e.ad);
  const araclar = (kurum.data?.arac?.list || []).filter(a => a.durum !== 'disi');
  const kb = useKayitBildir();
  const yaz = useYaz((x: IsEmriFormu) => kaynak().isEmriKaydet(isEmriKaydi(x, mevcut || null)), ['isEmirleri']);
  const kaydet = async () => {
    const h = isEmriKontrol(g); if (h) return setHata(h);
    try { await yaz.mutateAsync(g); kb.basari(mevcut ? `${mevcut.no} güncellendi.` : `İş emri açıldı: ${g.tesisKod} · ${g.aciklama.trim()}.`); kapat(); } catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik kapat={kapat} baslik={mevcut ? `${mevcut.no} düzenle` : 'Yeni iş emri'} ikon={<ClipboardCheck size={18} />} genis
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yaz.isPending} onClick={kaydet}>{mevcut ? 'Kaydet' : 'İş emrini aç'}</Dugme></>}>
      <form onSubmit={e => { e.preventDefault(); kaydet(); }} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <div className="alan"><span className="alan__etiket"><span className="adim-no">1</span>İşin türü</span>
          <div className="cip-izgara">{Object.entries(IS_EMRI_TUR).map(([k, v]) => <Cip key={k} basili={g.tur === k} degis={() => d({ tur: k })}>{v}</Cip>)}</div></div>
        <Alan etiket={<><span className="adim-no">2</span>Hangi tesiste?</>} ipucu={g.tesisDbId ? undefined : 'Tesis kodunu ya da köy adını yazıp listeden seçin.'}>{id =>
          <TesisSecici id={id} dbId={g.tesisDbId} hatali={!!hata && !g.tesisDbId} sec={t => d(t ? { tesisDbId: t.dbId, tesisKod: t.kod, ilce: t.ilce, koy: t.koy } : { tesisDbId: null, tesisKod: null })} />}</Alan>
        <Alan etiket={<><span className="adim-no">3</span>Ne yapılacak?</>}>{id => <Metin id={id} rows={3} value={g.aciklama} onChange={e => d({ aciklama: e.target.value })} placeholder="ör. Dalgıç pompa çekilip kademe değişimi yapılacak" />}</Alan>
        <Alan etiket="Öncelik">{() => <Bolumlu etiket="Öncelik" deger={g.oncelik as Oncelik} degis={(v: Oncelik) => d({ oncelik: v })} secenek={(Object.keys(ONCELIK) as Oncelik[]).map(k => ({ id: k, ad: k }))} />}</Alan>
        <div className="izgara izgara--2">
          <Alan etiket="Ekip" ipucu="Ekip seçilince iş “Atandı” olur.">{id => <Secim id={id} value={g.ekip} onChange={e => d({ ekip: e.target.value })}><option value="">Henüz atanmadı</option>{ekipler.map(e => <option key={e}>{e}</option>)}</Secim>}</Alan>
          {mevcut && <Alan etiket="Durum">{id => <Secim id={id} value={g.durum} onChange={e => d({ durum: e.target.value })}>{Object.entries(IS_EMRI_DURUM).filter(([k]) => k !== 'kapatildi').map(([k, [ad]]) => <option key={k} value={k}>{ad}</option>)}</Secim>}</Alan>}
        </div>
        {araclar.length > 0 && <div className="alan"><span className="alan__etiket">Araç ve ekipman</span>
          <div className="cip-izgara">{araclar.map(a => { const ad = a.plaka ? `${a.ad} (${a.plaka})` : a.ad; const var_ = g.araclar.includes(ad); return <Cip key={a.id} basili={var_} degis={() => d({ araclar: var_ ? g.araclar.filter(x => x !== ad) : [...g.araclar, ad] })}>{ad}</Cip>; })}</div></div>}
        {hata && <Serit ton="tehlike">{hata}</Serit>}
        <button type="submit" hidden />
      </form>
    </Pencere>
  );
}

export function IsEmriAyrinti({ ie, kapat }: { ie: IsEmri; kapat: () => void }) {
  const { yetki } = useOturum();
  const [duzenle, setDuzenle] = useState(false);
  const [kapatForm, setKapatForm] = useState(false);
  const [durumY, ton] = IS_EMRI_DURUM[ie.durum] || [ie.durum, 'notr'];
  const acik = ACIK_DURUMLAR.includes(ie.durum);
  const kb = useKayitBildir();
  const yaz = useYaz((durum: string) => kaynak().isEmriKaydet({ ...ie, durum }), ['isEmirleri']);
  const ileri = ie.durum === 'acik' ? null : ie.durum === 'atandi' ? ['sahada', 'Ekip sahaya çıktı'] as const : ie.durum === 'sahada' ? ['tamamlandi', 'İş tamamlandı'] as const : null;
  return (
    <AyrintiPanel etiket={`${ie.no} iş emri ayrıntısı`} kapat={kapat} ikon={<span className="tur-isaret tur-isaret--buyuk" style={{ ['--tc' as string]: 'var(--accent)' }}><ClipboardCheck /></span>}
      baslik={ie.aciklama || ie.tur} alt={`${ie.no} · ${[ie.koy, ie.ilce].filter(Boolean).join(' · ')}`} rozetler={<><Rozet ton={ton}>{durumY}</Rozet><Rozet noktasiz ton={ONCELIK[ie.oncelik as Oncelik]?.ton}>{ie.oncelik}</Rozet></>}>
      {acik && <div className="siradaki"><b>Sıradaki adım</b><span>{!ie.ekip ? 'Ekip atayın.' : ie.durum === 'atandi' ? 'Ekip sahaya çıkınca işaretleyin.' : ie.durum === 'sahada' ? 'İş bitince “İş tamamlandı” deyin.' : 'Şef ya da müdür kontrol edip iş emrini kapatır.'}</span></div>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {acik && ileri && yetki('isEmri') && <Dugme tur="ana" yukleniyor={yaz.isPending} onClick={async () => { try { await yaz.mutateAsync(ileri[0]); kb.basari(`${ie.no}: ${IS_EMRI_DURUM[ileri[0]][0]}.`); } catch (e) { kb.hata(e); } }}>{ileri[1]}</Dugme>}
        {acik && yetki('isEmriKapat') && (ie.durum === 'tamamlandi' || ie.durum === 'sahada') && <Dugme tur={ie.durum === 'tamamlandi' ? 'ana' : 'varsayilan'} ikon={<CheckCircle2 />} onClick={() => setKapatForm(true)}>İş emrini kapat</Dugme>}
        {acik && yetki('isEmri') && <Dugme ikon={<Pencil />} onClick={() => setDuzenle(true)}>{ie.ekip ? 'Düzenle' : 'Ekip ata'}</Dugme>}
      </div>
      <Bolum baslik="Bilgiler"><dl className="ozellik-liste">
        <dt>Tür</dt><dd>{IS_EMRI_TUR[ie.tur] || ie.tur}</dd>
        <dt>Tesis</dt><dd className="mono">{ie.tesisKod || '—'}</dd>
        <dt>Ekip</dt><dd>{ie.ekip || <span className="bos">Atanmadı</span>}</dd>
        <dt>Araçlar</dt><dd>{ie.araclar?.length ? ie.araclar.join(', ') : '—'}</dd>
        <dt>Açan</dt><dd>{ie.acan || '—'} · {goreli(ie.acildi)}</dd>
        {ie.kapandi && <><dt>Kapatan</dt><dd>{ie.kapatan} · {tarih(ie.kapandi, true)}</dd></>}
      </dl></Bolum>
      {duzenle && <IsEmriPenceresi mevcut={ie} kapat={() => setDuzenle(false)} />}
      {kapatForm && <KapatPenceresi ie={ie} kapat={() => setKapatForm(false)} />}
    </AyrintiPanel>
  );
}

function KapatPenceresi({ ie, kapat }: { ie: IsEmri; kapat: () => void }) {
  const [saat, setSaat] = useState('');
  const [not, setNot] = useState('');
  const [hata, setHata] = useState('');
  const kb = useKayitBildir();
  const onay = useOnay();
  const yaz = useYaz((a: { saat: number | null; not: string }) => kaynak().isEmriKapat(ie, a.saat, a.not), ['isEmirleri']);
  const git = async () => {
    const s = saat.trim() ? Number(saat.replace(',', '.')) : null;
    if (s != null && (!Number.isFinite(s) || s < 0 || s > 2000)) return setHata('Toplam saat 0 ile 2000 arasında bir sayı olmalı.');
    if (ie.durum !== 'tamamlandi' && !(await onay({ baslik: 'İş tamamlanmadan kapatılsın mı?', metin: `${ie.no} henüz “Tamamlandı” işaretlenmedi.`, evet: 'Yine de kapat' }))) return;
    try { await yaz.mutateAsync({ saat: s, not }); kb.basari(`${ie.no} kapatıldı.`); kapat(); } catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik kapat={kapat} baslik={`${ie.no} kapat`} ikon={<CheckCircle2 size={18} />}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yaz.isPending} onClick={git}>İş emrini kapat</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <Alan etiket="Toplam işçilik" birim="saat" ipucu="İsteğe bağlı.">{id => <Giris id={id} inputMode="decimal" value={saat} onChange={e => { setSaat(e.target.value); setHata(''); }} />}</Alan>
        <Alan etiket="Kapanış notu" ipucu="Ne yapıldı, ne değişti? İsteğe bağlı.">{id => <Metin id={id} rows={3} value={not} onChange={e => setNot(e.target.value)} />}</Alan>
        {hata && <Serit ton="tehlike">{hata}</Serit>}
      </div>
    </Pencere>
  );
}
