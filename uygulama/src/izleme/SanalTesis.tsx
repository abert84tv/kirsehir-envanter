// SANAL DENEME TESİSİ ekranı: canlı benzetimle çalışan bir DENEME köyü (kuyu → terfi hattı → depo → köy).
// Hiçbir şey sunucuya gitmez; ayarlar yalnız bu tarayıcıda saklanır. Uyarılar ve kaçak hesabı gerçek tesislerdekiyle aynı koddan gelir.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Droplets, Cylinder, Home, ArrowRight, FlaskConical, RotateCcw, Settings2, Pause, Play } from 'lucide-react';
import { Bolum } from '@/layout/Sayfa';
import { Alan, Anahtar, Dugme, Giris, Rozet, Secim, Serit } from '@/ui/temel';
import { Pencere } from '@/ui/katman';
import { sayi } from '@/lib/bicim';
import { aralikta, hatHacmiM3, istasyonOzeti, KOY_DURUM, saatMetni, son, toplamHacim } from './hesap';
import { alarmlar, alarmSirala } from './alarm';
import { ZamanGrafik } from './grafik';
import { SAHA_PROFILI } from './profil';
import { DisaAktarDugmesi } from '@/ui/rapor';
import type { Rapor } from '@/lib/rapor';
import { ADIM_DK, OLAY_YOK, ROL_AD, SANAL_VARSAYILAN, sanalAdim, sanalBaslat, sanalGeometri, sanalIstasyon, sanalVana, type SanalAyar, type SanalDurum, type SanalOlaylar } from './sanal';
import type { Nokta, VanaRol } from './tipler';
import { envanterAyari } from './sanalEnvanter';
import { SanalHarita, useBaglanti } from './SanalBaglanti';
import { SanalSema } from './SanalSema';
import { useEkran } from '@/ui/ekran';

const AYAR_KEY = 'ks2-sanal-tesis-ayar';
const ayarOku = (): SanalAyar => { try { return { ...SANAL_VARSAYILAN, ...JSON.parse(localStorage.getItem(AYAR_KEY) || '{}') }; } catch { return SANAL_VARSAYILAN; } };
type Hiz = 0 | 1 | 6 | 12;
const HIZ_AD: Record<Hiz, string> = { 0: 'Durduruldu', 1: '1 sn = 5 dk', 6: '1 sn = 30 dk', 12: '1 sn = 1 saat' };
const saatYaz = (t: number) => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function SanalTesis() {
  const [taban, setTaban] = useState<SanalAyar>(ayarOku);
  const { telefon } = useEkran();
  // Envanterden bir kuyu ve depo seçiliyse kod, köy, hat uzunluğu ve yazılı ölçüler onlardan gelir
  const bag = useBaglanti();
  const ayar = useMemo(() => (bag.cift ? envanterAyari(taban, bag.cift.kuyu, bag.cift.depo, bag.uzunlukM) : taban), [taban, bag.cift, bag.uzunlukM]);
  const ref = useRef<SanalDurum | null>(null);
  // tesis değişince benzetim yeni ölçülerle baştan başlar
  const ayarAnahtar = JSON.stringify(ayar), sonAnahtar = useRef(ayarAnahtar);
  if (!ref.current || sonAnahtar.current !== ayarAnahtar) { sonAnahtar.current = ayarAnahtar; ref.current = sanalBaslat(ayar, Date.now()); }
  const [olay, setOlay] = useState<SanalOlaylar>(OLAY_YOK);
  const [hiz, setHiz] = useState<Hiz>(1);
  const [, setTik] = useState(0);
  const [tanim, setTanim] = useState(false);
  const olayRef = useRef(olay); olayRef.current = olay;
  useEffect(() => {
    if (!hiz) return;
    const id = setInterval(() => { for (let k = 0; k < hiz; k++) sanalAdim(ref.current!, ayar, olayRef.current); setTik(x => x + 1); }, 1000);
    return () => clearInterval(id);
  }, [hiz, ayar]);
  const d = ref.current;
  const ist = useMemo(() => sanalIstasyon(ayar), [ayar]);
  const oz = istasyonOzeti(ist, d.seriler, { kuyu: ayar.dogrulukKuyu, depo: ayar.dogrulukDepo }, d.t);
  const uyari = alarmSirala(alarmlar(ist, oz, d.seriler, d.t));
  const s = d.seriler, v = (k: string) => son(s[k])?.[1] ?? null;
  const p = (k: string): Nokta[] => aralikta(s[k], d.t - 48 * 3_600_000, d.t);
  const g = sanalGeometri(ayar), hatM3 = hatHacmiM3(ayar.hatUzunlukM, ayar.hatIcCapMm);
  const dk = KOY_DURUM[oz.durum];
  const sifirla = (a = ayar) => { ref.current = sanalBaslat(a, Date.now()); setOlay(OLAY_YOK); setTik(x => x + 1); };
  const vana = (rol: VanaRol, h: 'acik' | 'kapali') => { sanalVana(d, rol, h); setTik(x => x + 1); };
  const o = <K extends keyof SanalOlaylar>(k: K, deger: SanalOlaylar[K]) => {
    setOlay(x => ({ ...x, [k]: deger }));
    d.gunluk.unshift({ t: d.t, metin: `Deneme olayı: ${OLAY_AD[k]} ${typeof deger === 'boolean' ? (deger ? 'başladı' : 'bitti') : `→ ${deger}`}.`, ton: 'uyari' }); setTik(x => x + 1);
  };
  const kutu = { padding: 'var(--s-3)', display: 'grid', gap: 4, alignContent: 'start' } as const;
  const kucuk = { fontSize: 'var(--fs-sm)' } as const;
  return (
    <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-4)', minWidth: 0, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <Serit ton="uyari" ikon={<FlaskConical size={16} />}><b>Tamamen sanal deneme tesisi.</b> Kuyu, hat, depo ve köy bu tarayıcıda benzetimle çalışır; gerçek tesislere, sunucuya ve veritabanına hiçbir şey gitmez. Ölçüler örnektir, istediğiniz gibi değiştirebilirsiniz. Uyarı ve kaçak hesabı gerçek tesislerdeki kodun aynısıdır.</Serit>
      <div style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', alignItems: 'center' }}>
        <Dugme ikon={hiz ? <Pause size={16} /> : <Play size={16} />} onClick={() => setHiz(hiz ? 0 : 1)}>{hiz ? 'Durdur' : 'Başlat'}</Dugme>
        <Secim style={{ width: 'auto' }} value={hiz} onChange={e => setHiz(Number(e.target.value) as Hiz)} aria-label="Benzetim hızı">{([0, 1, 6, 12] as Hiz[]).map(h => <option key={h} value={h}>{HIZ_AD[h]}</option>)}</Secim>
        <Dugme tur="sade" ikon={<RotateCcw size={16} />} onClick={() => sifirla()}>Baştan başlat</Dugme>
        <Dugme tur="sade" ikon={<Settings2 size={16} />} onClick={() => setTanim(true)}>Tesis tanımı</Dugme>
        <span style={{ marginLeft: 'auto', color: 'var(--fg-3)' }}>Sanal saat <b className="sayi" data-test="sanal-saat">{saatYaz(d.t)}</b></span>
      </div>

      <Bolum baslik="Haritada kuyu–depo hattı" sag={<Rozet ton={v('pompa_calisiyor') ? 'ok' : 'notr'}>{v('pompa_calisiyor') ? 'Su depoya basılıyor' : 'Pompa duruyor, hat dolu'}</Rozet>}>
        <SanalHarita b={bag} pompa={!!v('pompa_calisiyor') && hiz > 0} />
      </Bolum>

      <Bolum baslik="Saha benzetimi (yandan görünüş)">
        <div>
          <SanalSema dar={telefon} ayar={ayar} profil={bag.profil} durdu={!hiz} pompa={!!v('pompa_calisiyor')} debiKuyu={v('debi_kuyu') ?? 0} debiGiris={v('debi_depo_giris') ?? 0} debiCikis={v('debi_depo_cikis') ?? 0}
            derinlik={v('seviye_kuyu') ?? ayar.statikSeviye} doluluk={oz.doluluk ?? 0} elektrik={!!v('sebeke_var')} rf={!!v('rf_dolu')} kacak={olay.hatPatladi || olay.terfiKacakYuzde > 0} klorBitti={olay.klorTankBos}
            girisAcik={d.vana.giris.konum === 'acik'} cikisAcik={d.vana.cikis.konum === 'acik'} />
        </div>
      </Bolum>

      <Bolum baslik="Tesis ve ilişkileri">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(170px, 100%), 1fr))', gap: 8 }}>
          <div className="kart" style={kutu}><b style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Droplets size={16} />Kuyu {ayar.kuyuKod}</b>
            <Rozet ton={v('pompa_ariza') ? 'tehlike' : v('pompa_calisiyor') ? 'ok' : 'notr'}>{v('pompa_ariza') ? 'Sürücü arızada' : v('pompa_calisiyor') ? 'Pompa çalışıyor' : 'Pompa duruyor'}</Rozet>
            <span style={kucuk}>{sayi(v('debi_kuyu') ?? 0, 1)} m³/h · {sayi(v('basinc_cikis') ?? 0, 1)} bar<br />Su {sayi(v('seviye_kuyu') ?? 0, 1)} m derinde<br />Elektrik {v('sebeke_var') ? 'var' : 'yok'} · {sayi(v('enerji_kwh') ?? 0)} kWh</span></div>
          <div className="kart" style={kutu}><b style={{ display: 'flex', gap: 6, alignItems: 'center' }}><ArrowRight size={16} />Terfi hattı</b>
            <Rozet ton={oz.kacak.durum === 'kacak' ? 'tehlike' : oz.kacak.durum === 'suphe' ? 'uyari' : 'notr'}>{oz.kacak.durum === 'kacak' ? 'Kaçak' : oz.kacak.durum === 'suphe' ? 'Kaçak şüphesi' : oz.kacak.durum === 'yok' ? 'Kaçak yok' : 'Hesaplanamadı'}</Rozet>
            <span style={kucuk}>{sayi(ayar.hatUzunlukM)} m · iç çap {ayar.hatIcCapMm} mm<br />Hat hacmi {sayi(hatM3, 1)} m³ · çek valf ile hep dolu<br />Fark {oz.kacak.farkM3h == null ? '—' : `${sayi(Math.abs(oz.kacak.farkM3h) < 0.005 ? 0 : oz.kacak.farkM3h, 2)} m³/h`}</span></div>
          <div className="kart" style={kutu}><b style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Cylinder size={16} />Depo {ayar.depoKod}</b>
            <Rozet ton={dk.ton}>{dk.ad}</Rozet>
            <div className="ilerleme"><span style={{ width: `${Math.min(100, oz.doluluk ?? 0)}%`, background: (oz.doluluk ?? 0) < 15 ? 'var(--danger)' : 'var(--accent)' }} /></div>
            <span style={kucuk}>%{Math.round(oz.doluluk ?? 0)} · {sayi(oz.kullanilabilirM3 ?? 0)} / {sayi(toplamHacim(g))} m³<br />Giriş {sayi(v('debi_depo_giris') ?? 0, 1)} · çıkış {sayi(v('debi_depo_cikis') ?? 0, 1)} m³/h<br />RF {v('rf_dolu') ? '"dolu"' : '"dolu değil"'} · klor {sayi(v('klor') ?? 0, 2)} mg/L</span></div>
          <div className="kart" style={kutu}><b style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Home size={16} />{ayar.koy}</b>
            <span style={kucuk}>{sayi(ayar.nufus)} kişi<br />Bugün köye {sayi(oz.bugunCikisM3)} m³<br />Kalan su: {oz.durum === 'bos' ? 'yok' : oz.kalanSaat == null && v('pompa_calisiyor') ? 'depo doluyor' : saatMetni(oz.kalanSaat)}<br />Şebeke basıncı {sayi(v('basinc_sebeke') ?? 0, 1)} bar</span></div>
        </div>
        <div style={{ overflowX: 'auto', marginTop: 'var(--s-3)' }}><table className="tablo" style={{ width: '100%', fontSize: 'var(--fs-sm)' }} data-test="iliski-tablosu">
          <thead><tr><th style={{ textAlign: 'left' }}>Nereden</th><th style={{ textAlign: 'left' }}>Nereye</th><th style={{ textAlign: 'left' }}>Bağlantı</th><th style={{ textAlign: 'left' }}>Ne taşır</th></tr></thead>
          <tbody>{ILISKI.map(r => <tr key={r.join()}>{r.map(h => <td key={h}>{h}</td>)}</tr>)}</tbody>
        </table></div>
      </Bolum>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 'var(--s-4)' }}>
        <Bolum baslik="Deneme olayları">
          <div style={{ display: 'grid', gap: 8 }}>
            <Anahtar acik={olay.enerjiKesik} degis={x => o('enerjiKesik', x)} etiket="Elektrik kesintisi" aciklama="Kuyuda şebeke gider, pompa durur" />
            <Anahtar acik={olay.surucuAriza} degis={x => o('surucuAriza', x)} etiket="Sürücü arızası" aciklama="Pompa durur, köy depodan yer" />
            <Anahtar acik={olay.rfAriza} degis={x => o('rfAriza', x)} etiket="RF sinyali gelmiyor" aciklama="Depo dolunca depo PLC'si 4G ile durdurur" />
            <Anahtar acik={olay.hatPatladi} degis={x => o('hatPatladi', x)} etiket="Terfi hattı patladı" aciklama="Basınç düşer, depoya az su gelir" />
            <Anahtar acik={olay.klorTankBos} degis={x => o('klorTankBos', x)} etiket="Klor tankı bitti" />
            <Anahtar acik={olay.haberlesmeYok} degis={x => o('haberlesmeYok', x)} etiket="GSM bağlantısı yok" aciklama="Tesis çalışır, programa veri gelmez" />
            <Anahtar acik={olay.kapiAcik} degis={x => o('kapiAcik', x)} etiket="Depo kapısı açık" />
            <label style={kucuk}>Terfi hattında kaçak <Secim value={olay.terfiKacakYuzde} onChange={e => o('terfiKacakYuzde', Number(e.target.value))} aria-label="Terfi hattında kaçak">{[0, 3, 10, 20].map(x => <option key={x} value={x}>{x ? `%${x}` : 'yok'}</option>)}</Secim></label>
            <label style={kucuk}>Köy şebekesinde kaçak <Secim value={olay.sebekeKacakM3h} onChange={e => o('sebekeKacakM3h', Number(e.target.value))} aria-label="Köy şebekesinde kaçak">{[0, 1, 3, 6].map(x => <option key={x} value={x}>{x ? `${x} m³/h` : 'yok'}</option>)}</Secim></label>
            <label style={kucuk}>Köy tüketimi <Secim value={olay.tuketimCarpani} onChange={e => o('tuketimCarpani', Number(e.target.value))} aria-label="Köy tüketimi">{[0.5, 1, 1.5, 2].map(x => <option key={x} value={x}>{x === 1 ? 'olağan' : `${x} katı`}</option>)}</Secim></label>
          </div>
        </Bolum>
        <Bolum baslik="Vanalar">
          <div style={{ display: 'grid', gap: 8 }}>
            {(['giris', 'cikis', 'tahliye'] as VanaRol[]).map(rol => { const x = d.vana[rol]; return (
              <div key={rol} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }} data-test={`vana-${rol}`}>
                <span style={{ flex: 1 }}><b>{ROL_AD[rol]}</b><br /><small style={{ color: 'var(--fg-3)' }}>{x.konum === 'arada' ? 'Hareket ediyor…' : x.konum === 'acik' ? 'Açık' : 'Kapalı'}{rol === 'tahliye' && x.konum === 'acik' ? ` · en çok ${ayar.tahliyeEnCokDk} dk açık kalır` : ''}</small></span>
                <Dugme boy="kucuk" disabled={x.konum !== 'kapali'} onClick={() => vana(rol, 'acik')}>Aç</Dugme>
                <Dugme boy="kucuk" tur={rol === 'tahliye' ? 'varsayilan' : 'tehlike-cizgi'} disabled={x.konum !== 'acik'} onClick={() => vana(rol, 'kapali')}>Kapat</Dugme>
              </div>); })}
            <small style={{ color: 'var(--fg-3)' }}>Sanal tesiste herkes deneyebilir. Gerçek tesislerde vana komutunu yalnız operatör rolü verir.</small>
          </div>
        </Bolum>
        <Bolum baslik="Program ne diyor" say={uyari.length}>
          {uyari.length ? <div className="liste-sade" data-test="sanal-uyarilar">{uyari.map(a => <div key={a.anahtar} className="liste-sade__oge"><span style={{ flex: 1 }}><b>{a.baslik}</b><small>{a.ayrinti}</small></span><Rozet ton={a.onem === 'kritik' ? 'tehlike' : 'uyari'}>{a.onem === 'kritik' ? 'Kritik' : 'Uyarı'}</Rozet></div>)}</div>
            : <p style={{ color: 'var(--fg-3)' }} data-test="sanal-uyarilar">Açık uyarı yok. Bir deneme olayı açıp hızı artırın.</p>}
          {oz.neden.length > 0 && <p style={{ ...kucuk, marginTop: 8 }}><b>Muhtemel neden:</b> {oz.neden.join(' · ')}</p>}
        </Bolum>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 'var(--s-4)' }}>
        <Bolum baslik="Depo su yüksekliği (son 48 saat)"><ZamanGrafik etiket="Sanal depo su yüksekliği" birim="m" enAz={0} enCok={ayar.depoYukseklik} seriler={[{ ad: 'Su yüksekliği', renk: 'var(--accent)', noktalar: p('seviye_depo') }]} /></Bolum>
        <Bolum baslik="Kuyu çıkışı, depo girişi ve köye giden su"><ZamanGrafik etiket="Sanal debiler" birim="m³/h" seriler={[{ ad: 'Kuyu çıkışı', renk: '#257de0', noktalar: p('debi_kuyu') }, { ad: 'Depo girişi', renk: '#f47230', noktalar: p('debi_depo_giris'), kesik: true }, { ad: 'Köye giden', renk: '#00b894', noktalar: p('debi_depo_cikis') }]} /></Bolum>
        <Bolum baslik="Pompa ve RF"><ZamanGrafik etiket="Sanal pompa ve RF" enAz={0} enCok={1.1} seriler={[{ ad: 'Pompa çalışıyor', renk: '#6a4ce2', noktalar: p('pompa_calisiyor'), basamak: true }, { ad: 'RF depo dolu', renk: '#ee7fac', noktalar: p('rf_dolu'), basamak: true, kesik: true }]} /></Bolum>
        <Bolum baslik="Serbest klor"><ZamanGrafik etiket="Sanal serbest klor" birim="mg/L" enAz={0} bant={[0.2, 0.5]} seriler={[{ ad: 'Depo çıkışı', renk: '#f2a600', noktalar: p('klor') }]} /></Bolum>
      </div>

      <Bolum baslik="Kuyudan ve depodan gelen veriler" sag={<DisaAktarDugmesi rapor={() => sanalVeriRaporu(d, ayar)} />}>
        <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)', marginTop: 0 }}>Sahadaki PLC'lerin programa gönderdiği ölçümlerin son değerleri. Her {ADIM_DK} dakikada bir yenilenir. Son 48 saatin bütün ölçümlerini Dışa aktar ile Excel olarak alabilirsiniz.</p>
        <div style={{ overflowX: 'auto' }}><table className="tablo" style={{ width: '100%', fontSize: 'var(--fs-sm)' }} data-test="sanal-veri-tablosu">
          <thead><tr><th style={{ textAlign: 'left' }}>Yer</th><th style={{ textAlign: 'left' }}>Ölçüm</th><th style={{ textAlign: 'right' }}>Son değer</th><th style={{ textAlign: 'left' }}>Birim</th><th style={{ textAlign: 'left' }}>Kanal</th></tr></thead>
          <tbody>{SAHA_PROFILI.filter(k => s[k.kanal]).map(k => { const x = v(k.kanal); return (
            <tr key={k.kanal}><td>{k.yer === 'depo' ? 'Depo' : 'Kuyu'}</td><td>{k.ad}</td><td style={{ textAlign: 'right' }} className="sayi">{x == null ? '—' : k.ikili ? (x >= 0.5 ? 'Evet' : 'Hayır') : sayi(x, Math.abs(x) >= 100 ? 0 : 2)}</td><td>{k.birim}</td><td className="mono" style={{ color: 'var(--fg-3)' }}>{k.kanal}</td></tr>); })}</tbody>
        </table></div>
      </Bolum>

      <Bolum baslik="Olay günlüğü" sag={<small style={{ color: 'var(--fg-3)' }}>Terfi hattında kaybolan {sayi(d.kayipM3, 1)} m³ · taşan {sayi(d.tasmaM3, 1)} m³</small>}>
        <div className="liste-sade" data-test="olay-gunlugu">{d.gunluk.slice(0, 25).map((x, k) => <div key={`${x.t}-${k}`} className="liste-sade__oge"><span style={{ flex: 1 }}>{x.metin}</span><small className="sayi" style={{ color: x.ton === 'tehlike' ? 'var(--danger)' : 'var(--fg-3)' }}>{saatYaz(x.t)}</small></div>)}</div>
      </Bolum>

      <TanimPenceresi acik={tanim} kapat={() => setTanim(false)} ayar={taban} envanterli={!!bag.cift} kaydet={a => { setTaban(a); localStorage.setItem(AYAR_KEY, JSON.stringify(a)); setOlay(OLAY_YOK); ref.current = null; setTik(x => x + 1); setTanim(false); }} />
    </div>
  );
}

const OLAY_AD: Record<keyof SanalOlaylar, string> = { enerjiKesik: 'elektrik kesintisi', surucuAriza: 'sürücü arızası', rfAriza: 'RF sinyali gelmiyor', hatPatladi: 'terfi hattı patladı', terfiKacakYuzde: 'terfi hattında kaçak (%)', sebekeKacakM3h: 'köy şebekesinde kaçak (m³/h)', tuketimCarpani: 'köy tüketimi (kat)', klorTankBos: 'klor tankı bitti', haberlesmeYok: 'GSM bağlantısı yok', kapiAcik: 'depo kapısı açık' };
const ILISKI: string[][] = [
  ['Kuyu pompası', 'Terfi hattı → depo', 'Boru (iç çap tanımda)', 'Su; kuyu çıkış debimetresi ve basınç ölçer'],
  ['Depo şamandırası', 'Kuyu PLC', 'RF verici-alıcı (mevcut)', '"Depo dolu" sinyali, pompayı durdurur'],
  ['Depo PLC', 'Kuyu PLC', '4G üzerinden program (yedek)', 'RF gelmezse dolu depoda pompayı durdurur'],
  ['Kuyu PLC', 'Program', '4G (çift SIM)', 'Pompa, debi, kuyu suyu, elektrik, enerji, sürücü arızası'],
  ['Depo PLC', 'Program', '4G (çift SIM)', 'Seviye, giriş ve çıkış debisi, klor, vanalar, kapı, taşma'],
  ['Program', 'Depo PLC', '4G, yalnız operatör komutu', 'Vana aç ve kapat'],
  ['Depo', 'Köy şebekesi', 'Çıkış vanası', 'Köye giden su; çıkış debimetresi ve şebeke basıncı'],
  ['Klor ölçer', 'Dozaj pompası', 'Depo PLC içinde', 'Debiye oranlı dozaj + ölçüme göre ince ayar']
];

function TanimPenceresi({ acik, kapat, ayar, kaydet, envanterli }: { acik: boolean; kapat: () => void; ayar: SanalAyar; kaydet: (a: SanalAyar) => void; envanterli: boolean }) {
  const [f, setF] = useState(ayar);
  useEffect(() => { if (acik) setF(ayar); }, [acik, ayar]);
  const sayiAlan = (k: keyof SanalAyar, etiket: string, birim?: string, carpan = 1) => (
    <Alan key={k} etiket={etiket} birim={birim}>{id => <Giris id={id} inputMode="decimal" value={f[k] == null ? '' : String(+((f[k] as number) * carpan).toFixed(4))}
      onChange={e => { const n = Number(e.target.value.replace(',', '.')); setF(x => ({ ...x, [k]: e.target.value === '' ? null : Number.isFinite(n) ? n / carpan : x[k] })); }} />}</Alan>);
  const hata = !(f.depoEn > 0 && f.depoBoy > 0 && f.depoYukseklik > f.oluSeviye && f.goz >= 1 && f.hatUzunlukM > 0 && f.hatIcCapMm > 0 && f.pompaDebi > 0 && f.nufus >= 0 && f.pompaBaslatYuzde < f.rfDoluYuzde);
  return (
    <Pencere acik={acik} kapat={kapat} baslik="Sanal tesis tanımı" genis
      alt={<><Dugme tur="sade" onClick={() => setF(SANAL_VARSAYILAN)}>Örnek değerlere dön</Dugme><Dugme tur="ana" disabled={hata} onClick={() => kaydet(f)}>Kaydet ve baştan başlat</Dugme></>}>
      <p style={{ color: 'var(--fg-3)', marginTop: 0 }}>Bu değerler yalnız sanal tesis içindir ve bu tarayıcıda saklanır. Varsayılanlar örnektir, katalog değeri değildir.{envanterli ? ' Envanterden kuyu ve depo seçili: envanterde yazılı olan ölçüler ve hat uzunluğu buradakilerin yerine kullanılır.' : ''}</p>
      {hata && <Serit ton="tehlike">Ölçüleri kontrol edin: hepsi sıfırdan büyük olmalı, depo yüksekliği ölü seviyeden büyük, pompa kalkış yüzdesi RF dolu yüzdesinden küçük olmalı.</Serit>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 'var(--s-3)' }}>
        {sayiAlan('depoEn', 'Depo eni', 'm')}{sayiAlan('depoBoy', 'Depo boyu', 'm')}{sayiAlan('depoYukseklik', 'Su yüksekliği (taşma)', 'm')}{sayiAlan('oluSeviye', 'Ölü seviye', 'm')}{sayiAlan('goz', 'Göz sayısı')}
        {sayiAlan('hatUzunlukM', 'Terfi hattı uzunluğu', 'm')}{sayiAlan('hatIcCapMm', 'Hat iç çapı', 'mm')}
        {sayiAlan('pompaDebi', 'Pompa debisi', 'm³/h')}{sayiAlan('statikSeviye', 'Kuyu statik su seviyesi', 'm')}{sayiAlan('dusum', 'Düşüm', 'm / (m³/h)')}
        {sayiAlan('nufus', 'Köy nüfusu', 'kişi')}{sayiAlan('kisiBasi', 'Kişi başı tüketim', 'L/gün')}
        {sayiAlan('pompaBaslatYuzde', 'Pompa kalkış doluluğu', '%')}{sayiAlan('rfDoluYuzde', 'RF "dolu" doluluğu', '%')}{sayiAlan('yedekDurdurDk', 'RF yoksa yedek durdurma', 'dk')}
        {sayiAlan('klorHedef', 'Klor hedefi', 'mg/L')}{sayiAlan('klorTankL', 'Klor tankı', 'L')}
        {sayiAlan('tahliyeDebi', 'Tahliye debisi', 'm³/h')}{sayiAlan('tahliyeEnCokDk', 'Tahliye en çok açık', 'dk')}
        {sayiAlan('dogrulukKuyu', 'Kuyu debimetresi doğruluğu', '%', 100)}{sayiAlan('dogrulukDepo', 'Depo debimetresi doğruluğu', '%', 100)}
      </div>
      <small style={{ color: 'var(--fg-3)' }}>Benzetim adımı {ADIM_DK} dakikadır; tesis yüklenirken önceki 3 gün benzetimle doldurulur.</small>
    </Pencere>
  );
}

/** Sanal tesisin son 48 saatlik bütün ölçümleri: her satır bir an, her sütun bir kanal (Excel, Word, PDF) */
function sanalVeriRaporu(d: SanalDurum, a: SanalAyar): Rapor {
  const kanallar = SAHA_PROFILI.filter(k => d.seriler[k.kanal]);
  const bas = d.t - 48 * 3_600_000;
  const zamanlar = [...new Set(kanallar.flatMap(k => d.seriler[k.kanal].filter(n => n[0] >= bas).map(n => n[0])))].sort((x, y) => x - y);
  const harita = new Map(kanallar.map(k => [k.kanal, new Map(d.seriler[k.kanal].map(n => [n[0], n[1]]))]));
  const deger = (k: string, t: number) => harita.get(k)?.get(t) ?? null;
  return { baslik: `${a.koy}: kuyu ve depo ölçümleri (sanal tesis)`, altBaslik: 'Kırşehir İl Özel İdaresi · Su izleme · SANAL DENEME TESİSİ', aralik: `${new Date(bas).toLocaleString('tr-TR')} – ${new Date(d.t).toLocaleString('tr-TR')} (sanal saat)`, dosya: 'sanal-tesis-olcumler',
    dipnot: 'SANAL VERİ: bu tablo tarayıcıdaki benzetimden üretildi, gerçek ölçüm değildir.',
    tablolar: [{ baslik: 'Ölçümler', sutunlar: [{ ad: 'Zaman' }, ...kanallar.map(k => ({ ad: `${k.ad}${k.birim ? ` (${k.birim})` : ''}`, tur: 'sayi' as const, kesir: 2 }))],
      satirlar: zamanlar.map(t => [new Date(t).toLocaleString('tr-TR'), ...kanallar.map(k => deger(k.kanal, t))]) }] };
}
