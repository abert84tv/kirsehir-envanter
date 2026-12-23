// Arıza ayrıntısı: iş akışı düğmeleri (rol ve duruma göre), bilgi, yer, geçmiş.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, MapPin, Navigation, Clock, Users, CheckCircle2, ArrowRightCircle } from 'lucide-react';
import type { Ariza } from '@/lib/tipler';
import { ARIZA_DURUM, ARIZA_GRUP, IS_ASAMA, ONCELIK, TUR } from '@/lib/sabitler';
import { AyrintiPanel, Bolum } from '@/layout/Sayfa';
import { Alan, Dugme, Rozet, Secim, Sekmeler, TurIsaret } from '@/ui/temel';
import { Pencere, useOnay } from '@/ui/katman';
import { Harita } from '@/ui/harita';
import { useVeri, useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { iyimserAriza } from '@/data/kuyruk';
import { useOturum } from '@/data/oturum';
import { useKayitBildir } from '@/ortak/kaydet';
import { SIRADAKI, GECISLER, asama, slaDurum, yer, type Gecis } from '@/ortak/ariza';
import { goreli, koordinat, sayi, tarih } from '@/lib/bicim';
import { ArizaFormu } from './ArizaFormu';
import { AlertTriangle } from 'lucide-react';

export function ArizaAyrinti({ ariza: f, kapat }: { ariza: Ariza; kapat: () => void }) {
  const [sekme, setSekme] = useState<'bilgi' | 'gecmis'>('bilgi');
  const [duzenle, setDuzenle] = useState(false);
  const [ekipSor, setEkipSor] = useState<Gecis | null>(null);
  const [ekip, setEkip] = useState(f.ekip);
  const { yetki, kullanici } = useOturum();
  const onay = useOnay();
  const kb = useKayitBildir();
  const git = useNavigate();
  const tesisler = useVeri('tesisler');
  const kurum = useVeri('kurum');
  const yaz = useYaz((x: Ariza) => kaynak().arizaKaydet(x), ['arizalar'], x => ({ is: { tur: 'ariza', arg: x }, aciklama: `${x.no} · ${ARIZA_DURUM[x.durum].ad}`, iyimser: iyimserAriza(x) }));
  const t = tesisler.data?.find(x => x.dbId === f.tesisDbId) || null;
  const konum = f.nokta || (t?.lat != null ? { lat: t.lat, lon: t.lon! } : null);
  const sla = slaDurum(f);
  const gecisler = (GECISLER[f.durum] || []).filter(g => yetki(g.yetki) && f.yazilabilir);
  const asamaNo = f.durum === 'cozuldu' ? IS_ASAMA.length : IS_ASAMA.findIndex(a => a.id === asama(f));

  const uygula = async (g: Gecis, yeniEkip?: string) => {
    if (g.tehlike && !(await onay({ baslik: `${f.no}: ${g.ad}`, metin: 'Bu arıza kaydı iptal edilecek. İsterseniz sonra “Yeniden aç” ile geri açabilirsiniz.', evet: g.ad, tehlike: true }))) return;
    const simdi = new Date().toISOString();
    const yeni: Ariza = { ...f, durum: g.hedef, ekip: yeniEkip ?? f.ekip, ...(g.hedef === 'cozuldu' || g.hedef === 'iptal' ? { kapatan: kullanici?.ad || '', kapandi: simdi } : {}), ...(g.hedef === 'yeniden' ? { kapatan: null, kapandi: null } : {}) };
    try { const d = await yaz.mutateAsync(yeni); kb.basari(`${f.no}: ${ARIZA_DURUM[g.hedef].ad}`, d); setEkipSor(null); }
    catch (e) { kb.hata(e); }
  };
  return (
    <AyrintiPanel etiket={`${f.no} ayrıntısı`} kapat={kapat}
      ikon={t ? <TurIsaret tur={t.tur} buyuk /> : <span className="tur-isaret tur-isaret--buyuk" style={{ ['--tc' as string]: 'var(--danger)' }}><AlertTriangle /></span>}
      baslik={f.tur} alt={`${f.no} · ${yer(f)}`}
      rozetler={<><Rozet ton={ARIZA_DURUM[f.durum].ton}>{ARIZA_DURUM[f.durum].ad}</Rozet><Rozet ton={ONCELIK[f.oncelik]?.ton || 'notr'} noktasiz>{f.oncelik}</Rozet>{sla.gecikti && <Rozet ton="tehlike">Hedef süre aşıldı</Rozet>}</>}
      eylemler={<>
        {gecisler.map(g => <Dugme key={g.hedef + g.ad} boy="kucuk" tur={g.ana ? 'ana' : g.tehlike ? 'tehlike-cizgi' : 'varsayilan'} yukleniyor={yaz.isPending && yaz.variables?.durum === g.hedef}
          onClick={() => (g.ekipIster ? (setEkip(f.ekip), setEkipSor(g)) : uygula(g))}>{g.ad}</Dugme>)}
        {yetki('write') && f.yazilabilir && <Dugme boy="kucuk" tur="sade" ikon={<Pencil />} onClick={() => setDuzenle(true)}>Düzenle</Dugme>}
      </>}
      sekmeler={<Sekmeler etiket="Arıza bölümleri" secili={sekme} degis={setSekme} sekmeler={[{ id: 'bilgi', ad: 'Bilgi' }, { id: 'gecmis', ad: 'Geçmiş' }]} />}>
      {sekme === 'bilgi' && <>
        <ol className="asama-cizgisi" aria-label="İş aşaması">
          {IS_ASAMA.map((a, i) => <li key={a.id} data-durum={f.durum === 'iptal' ? 'iptal' : i < asamaNo ? 'gecti' : i === asamaNo ? 'simdi' : 'gelecek'}><span className="nokta">{i < asamaNo ? <CheckCircle2 size={14} /> : i + 1}</span><span>{a.ad}</span></li>)}
        </ol>
        {SIRADAKI[f.durum] && <p className="siradaki" role="status"><ArrowRightCircle size={16} aria-hidden /><span><b>{gecisler.some(g => g.ana) ? 'Sıra sizde: ' : 'Sıradaki adım: '}</b>{gecisler.some(g => g.ana) ? `yukarıdaki “${gecisler.find(g => g.ana)!.ad}” düğmesine basın.` : SIRADAKI[f.durum]}</span></p>}
        {f.aciklama && <p className="alinti">{f.aciklama}</p>}
        <dl className="ozellik-liste">
          <dt>Grup</dt><dd>{ARIZA_GRUP[f.grup || '']?.ad || '—'}</dd>
          <dt>Tesis</dt><dd>{t ? <button className="baglanti-dugme" onClick={() => git(`/envanter?sec=${t.id}`)}>{t.kod} · {TUR[t.tur].ad}</button> : f.tesisKod || 'Şebeke (tesis yok)'}</dd>
          <dt>Yer</dt><dd>{yer(f) || '—'}</dd>
          <dt>Ekip</dt><dd className={f.ekip ? undefined : 'bos'}>{f.ekip || 'Atanmadı'}</dd>
          <dt>Açan</dt><dd>{f.acan || '—'} · {tarih(f.acildi, true)}</dd>
          {f.ek?.slaGun != null && <><dt>Hedef süre</dt><dd>{f.ek.slaGun} gün {sla.kalanGun != null && (sla.gecikti ? <Rozet ton="tehlike">{-sla.kalanGun} gün gecikti</Rozet> : <Rozet ton="ok">{sla.kalanGun} gün kaldı</Rozet>)}</dd></>}
          {f.ek?.beklemeNeden && <><dt>Bekleme nedeni</dt><dd>{f.ek.beklemeNeden}</dd></>}
          {f.kapandi && <><dt>Kapatan</dt><dd>{f.kapatan} · {tarih(f.kapandi, true)}</dd></>}
          {f.maliyet != null && <><dt>Maliyet</dt><dd className="sayi">{sayi(f.maliyet)} ₺</dd></>}
        </dl>
        {f.malzeme.length > 0 && <Bolum baslik="Kullanılan malzeme" say={f.malzeme.length}><dl className="ozellik-liste">{f.malzeme.map((m, i) => <div key={i} style={{ display: 'contents' }}><dt>{m.ad}</dt><dd className="sayi">{m.adet} {m.birim || ''}</dd></div>)}</dl></Bolum>}
        {konum && <Bolum baslik="Yer" sag={<a className="btn btn--kucuk btn--sade" href={`https://www.google.com/maps/dir/?api=1&destination=${konum.lat},${konum.lon}`} target="_blank" rel="noopener"><Navigation size={14} /> Yol tarifi</a>}>
          <div className="mini-harita"><Harita kucuk tesisler={t ? [t] : []} arizalar={[f]} odak={{ lat: konum.lat, lon: konum.lon, z: 15 }} etiket="Arıza yeri" /></div>
          <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)', marginTop: 6 }}><MapPin size={12} /> {koordinat(konum.lat, konum.lon)} {f.nokta ? '· sahada işaretlenen nokta' : '· tesis konumu'}</p>
        </Bolum>}
      </>}
      {sekme === 'gecmis' && (
        <ol className="zaman-cizgisi">
          {f.kapandi && <li><b>{f.durum === 'iptal' ? 'İptal edildi' : 'Kapatıldı'}</b><span>{tarih(f.kapandi, true)}</span><p>{f.kapatan}</p></li>}
          {!['acik', 'cozuldu', 'iptal'].includes(f.durum) && <li><b>Şu an: {ARIZA_DURUM[f.durum].ad}</b><span>{f.ekip}</span></li>}
          <li><b>Arıza açıldı</b><span>{tarih(f.acildi, true)} · {goreli(f.acildi)}</span><p>{f.acan}</p></li>
        </ol>)}
      <ArizaFormu acik={duzenle} kapat={() => setDuzenle(false)} ariza={f} />
      <Pencere acik={!!ekipSor} kapat={() => setEkipSor(null)} baslik={`${f.no}: ${ekipSor?.ad || ''}`} ikon={<Users size={18} />}
        alt={<><Dugme onClick={() => setEkipSor(null)}>Vazgeç</Dugme><Dugme tur="ana" disabled={!ekip} yukleniyor={yaz.isPending} onClick={() => ekipSor && uygula(ekipSor, ekip)}>Ata</Dugme></>}>
        <Alan etiket="Ekip">{id => <Secim id={id} value={ekip} onChange={e => setEkip(e.target.value)}><option value="">Seçin…</option>{(kurum.data?.ekip || []).map(e => <option key={e.ad}>{e.ad}</option>)}</Secim>}</Alan>
        <p style={{ marginTop: 'var(--s-3)', fontSize: 'var(--fs-sm)', color: 'var(--fg-3)', display: 'flex', gap: 6 }}><Clock size={16} /> Ekip işi telefondaki “İşler” ekranında görür.</p>
      </Pencere>
    </AyrintiPanel>
  );
}
