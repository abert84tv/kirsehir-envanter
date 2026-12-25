// Raporlar: soldaki listeden rapor seçilir, dönem ve süzgeç verilir; aynı rapor ekranda grafik ve tabloyla görünür, Excel/Word/PDF/resim olarak alınır.
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, Boxes, ClipboardList, Database, MessageSquareText, Network, Wrench, Waves } from 'lucide-react';
import { useOturum } from '@/data/oturum';
import { useIzleme } from '@/izleme/veri';
import { useIzlemeAyar } from '@/izleme/ayar';
import { kaynak } from '@/data/kaynak';
import { kipOku } from '@/lib/kip';
import { modulEtkin } from '@/ortak/ayarlar';
import type { TeleVeri } from '@/izleme/teleRaporlar';
import { Sayfa } from '@/layout/Sayfa';
import { useVeri } from '@/data/sorgular';
import { Giris, Iskelet, Secim as SecimKutusu, Serit } from '@/ui/temel';
import { DisaAktarDugmesi, RaporGorunumu, TarihAraligi, varsayilanAralik } from '@/ui/rapor';
import { useEkran } from '@/ui/ekran';
import { useParam } from '@/ortak/param';
import { RAPORLAR, RAPOR_GRUPLARI, bosSecim, type Secim, type SuzgecId } from '@/ortak/raporlar';
import { ILCELER } from '@/ortak/tesis';
import { HAREKET_AD, MALZEME_KAT } from '@/ortak/ambar';
import { TALEP_KANAL, TESIS_TURLERI, TUR } from '@/lib/sabitler';

const GRUP_IKON: Record<string, React.ReactNode> = { Genel: <BarChart3 />, Envanter: <Database />, İşler: <ClipboardList />, Talepler: <MessageSquareText />, Ambar: <Boxes />, Bakım: <Wrench />, Şebeke: <Network />, 'Su izleme': <Waves />, Telemetri: <Activity /> };

/** Telemetri raporlarının verisi; geçmiş yalnız ölçüm özetinde, seçilen dönemin başından bugüne (en çok 30 gün) çekilir */
async function teleVeri(rapor: string, bas: string): Promise<TeleVeri> {
  const k = kaynak();
  const [c, a] = await Promise.all([k.telemetriCihaz(), k.telemetriAlarm()]);
  if (!c.ok) throw new Error(c.err);
  if (!a.ok) throw new Error(a.err);
  const gecmis: TeleVeri['gecmis'] = {};
  if (rapor === 'tele-olcum') {
    const saat = Math.min(720, Math.max(1, Math.ceil((Date.now() - new Date(`${bas}T00:00:00`).getTime()) / 3600_000)));
    for (const x of c.data) await Promise.all(Object.keys(x.degerler).map(async kanal => {
      const r = await k.telemetriGecmis(x.id, kanal, saat);
      if (!r.ok) throw new Error(r.err);
      gecmis[`${x.id}:${kanal}`] = r.data;
    }));
  }
  return { cihaz: c.data, alarm: a.data, gecmis, ornek: kipOku() === 'deneme' };
}

export default function Raporlar() {
  const { telefon } = useEkran();
  const tesis = useVeri('tesisler'), ariza = useVeri('arizalar'), kurum = useVeri('kurum'), hat = useVeri('hatlar'), isEmri = useVeri('isEmirleri'), cop = useVeri('cop');
  const [rid, setRid] = useParam('r', RAPORLAR[0].id);
  const v0 = varsayilanAralik();
  const [bas, setBas] = useParam('bas', v0.bas), [son, setSon] = useParam('son', v0.son);
  const p: Record<SuzgecId, [string, (s: string) => void]> = {
    ilce: useParam('ilce'), tur: useParam('tur'), durum: useParam('durum'), ekip: useParam('ekip'), kanal: useParam('kanal'),
    kat: useParam('kat'), hareket: useParam('hareket'), grupla: useParam('grupla'), koy: useParam('koy')
  };
  const { sayfa } = useOturum();
  const teleAcik = modulEtkin(kurum.data?.modul, 'teleRapor');
  const gruplar = RAPOR_GRUPLARI.filter(g => (g === 'Su izleme' ? teleAcik && modulEtkin(kurum.data?.modul, 'izleme') && sayfa('izleme') !== 'yok' : g === 'Telemetri' ? teleAcik && sayfa('telemetri') !== 'yok' : true));
  const tanim = RAPORLAR.find(r => r.id === rid && gruplar.includes(r.grup)) || RAPORLAR[0];
  const izleme = useIzleme(24 * 7, { enabled: tanim.grup === 'Su izleme' }); const izAyar = useIzlemeAyar();
  const tele = useQuery<TeleVeri, Error>({ queryKey: [kipOku(), 'teleRapor', tanim.id, tanim.id === 'tele-olcum' ? bas : ''], enabled: tanim.grup === 'Telemetri', staleTime: 60_000, queryFn: () => teleVeri(tanim.id, bas) });
  const secim: Secim = { ...bosSecim({ bas, son }), ...Object.fromEntries(Object.entries(p).map(([k, [d]]) => [k, d])) } as Secim;
  const anahtar = JSON.stringify(secim);
  const yuk = tesis.isLoading || ariza.isLoading || kurum.isLoading || (tanim.grup === 'Su izleme' && izleme.isLoading) || (tanim.grup === 'Telemetri' && tele.isLoading);
  const rapor = useMemo(() => tanim.kur({ tesisler: tesis.data || [], arizalar: ariza.data || [], kurum: kurum.data || null, hatlar: hat.data || [], isEmirleri: isEmri.data || [], cop: cop.data || [], izleme: izleme.data || null, izlemeSinir: izAyar.data?.ayar.sinir, telemetri: tele.data || null }, JSON.parse(anahtar) as Secim),
    [tanim, tesis.data, ariza.data, kurum.data, hat.data, isEmri.data, cop.data, anahtar, izleme.data, izAyar.data, tele.data]);
  const ekipler = (kurum.data?.ekip || []).map(e => e.ad);
  const sec = (id: string) => { setRid(id); const yeni = RAPORLAR.find(r => r.id === id); for (const k of Object.keys(p) as SuzgecId[]) if (!yeni?.suzgec.includes(k)) p[k][1](''); };
  const kutu = (id: SuzgecId, ad: string, secenek: [string, string][], hepsi = 'Hepsi') => (
    <label key={id} className="raporlar__suzgec-oge"><span>{ad}</span>
      <SecimKutusu value={p[id][0]} onChange={e => p[id][1](e.target.value)} aria-label={ad}><option value="">{hepsi}</option>{secenek.map(([k, a]) => <option key={k} value={k}>{a}</option>)}</SecimKutusu></label>);
  const suzgec: Record<SuzgecId, () => React.ReactNode> = {
    ilce: () => kutu('ilce', 'İlçe', ILCELER.map(i => [i, i]), 'Bütün ilçeler'),
    tur: () => kutu('tur', 'Tesis türü', TESIS_TURLERI.map(k => [k, TUR[k].ad]), 'Bütün türler'),
    durum: () => kutu('durum', 'Durum', tanim.durumlar || []),
    ekip: () => kutu('ekip', 'Ekip', ekipler.map(e => [e, e]), 'Bütün ekipler'),
    kanal: () => kutu('kanal', 'Kanal', Object.entries(TALEP_KANAL), 'Bütün kanallar'),
    kat: () => kutu('kat', 'Kategori', Object.entries(MALZEME_KAT).filter(([k]) => k !== 'hizmet'), 'Bütün kategoriler'),
    hareket: () => kutu('hareket', 'Hareket', Object.entries(HAREKET_AD), 'Bütün hareketler'),
    grupla: () => kutu('grupla', 'Kırılım', (tanim.gruplar || []).filter(g => g[0] !== 'ilce'), 'İlçe'),
    koy: () => <label key="koy" className="raporlar__suzgec-oge"><span>Köy</span><Giris value={p.koy[0]} onChange={e => p.koy[1](e.target.value)} placeholder="Köy adı" aria-label="Köy" /></label>
  };
  const etkin = tanim.suzgec.filter(k => k !== 'grupla' && p[k][0]).length;
  return (
    <Sayfa baslik="Raporlar" altBaslik="Rapor seçin, dönemi ve süzgeçleri verin; Excel, Word, PDF ya da resim olarak alın" dolgulu
      eylem={<DisaAktarDugmesi rapor={() => rapor} devreDisi={yuk} />}>
      <div className="raporlar">
        {!telefon && (
          <nav className="raporlar__liste" aria-label="Rapor listesi">
            {gruplar.map(g => (
              <div key={g} className="raporlar__grup">
                <span className="raporlar__grup-ad">{GRUP_IKON[g]}{g}</span>
                {RAPORLAR.filter(r => r.grup === g).map(r => <button key={r.id} type="button" className="raporlar__oge" aria-current={r.id === tanim.id ? 'page' : undefined} onClick={() => sec(r.id)}>{r.ad}</button>)}
              </div>))}
          </nav>)}
        <div className="raporlar__icerik">
          {telefon && (
            <label className="raporlar__suzgec-oge raporlar__secici"><span>Rapor</span>
              <SecimKutusu value={tanim.id} onChange={e => sec(e.target.value)} aria-label="Rapor">{gruplar.map(g => <optgroup key={g} label={g}>{RAPORLAR.filter(r => r.grup === g).map(r => <option key={r.id} value={r.id}>{r.ad}</option>)}</optgroup>)}</SecimKutusu></label>)}
          <header className="raporlar__baslik"><h2>{tanim.ad}</h2><p>{tanim.aciklama}</p></header>
          <section className="kart raporlar__suzgec" aria-label="Dönem ve süzgeçler">
            {tanim.tarihli ? <TarihAraligi deger={{ bas, son }} degis={a => { setBas(a.bas); setSon(a.son); }} /> : <p className="raporlar__anlik">Bu rapor bugünkü durumu gösterir; dönem seçilmez.</p>}
            {tanim.suzgec.length > 0 && <div className="raporlar__suzgecler">{tanim.suzgec.map(k => suzgec[k]())}
              {etkin > 0 && <button type="button" className="baglanti-dugme" onClick={() => tanim.suzgec.forEach(k => p[k][1](''))}>Süzgeçleri temizle ({etkin})</button>}</div>}
          </section>
          {tanim.grup === 'Telemetri' && tele.error && <Serit ton="tehlike">Telemetri verisi alınamadı: {tele.error.message}</Serit>}
          {yuk ? <div className="kart" style={{ padding: 'var(--s-5)' }}><Iskelet y={160} /></div> : <RaporGorunumu rapor={rapor} />}
        </div>
      </div>
    </Sayfa>
  );
}
