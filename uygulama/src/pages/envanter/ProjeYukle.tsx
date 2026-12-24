// Şebeke projesi yükle: çizim (DXF / KML / KMZ) + NetCAD hesap tablosu (PDF) → hat parçaları, bacalar, vanalar.
// Kullanıcı yalnız dosyaları seçer; eşleştirme kendiliğinden yapılır, önizlemede görülür, onaylanınca yeni kayıt olarak eklenir.
// Var olan hat ve tesisler değiştirilmez, silinmez; aynı parça ikinci kez eklenmez.
import { useEffect, useMemo, useRef, useState } from 'react';
import { FileUp, FileText, CheckCircle2, AlertTriangle, Route } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Alan, Dugme, Rozet, Secim, Serit } from '@/ui/temel';
import { Harita } from '@/ui/harita';
import { useVeri, useYaz } from '@/data/sorgular';
import { kaynak, hatGuncelle } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { TesisSecici } from '@/ortak/TesisSecici';
import { HAT_TURU } from '@/lib/sabitler';
import { hattanGirdi, uzunluk } from '@/ortak/hat';
import { siradakiKod } from '@/ortak/tesis';
import { dosyaOku, type DosyaIcerik, type SistemSecimi } from '@/ortak/netcad';
import { KALITE_AD, ROL_AD, bacaVanaBul, ortakBirlestir, deger, eslestir, hesapTablosuCoz, parcaAciklama, parcaVarMi, pdfSatirlari, type HesapTablosu, type ProjeParca, type Rol } from '@/ortak/sebeke';
import type { Hat, Tesis } from '@/lib/tipler';

const SISTEM_SEC: { id: SistemSecimi; ad: string }[] = [
  { id: 'otomatik', ad: 'Kendisi bulsun (ITRF96 3°)' }, { id: 'ITRF96', ad: 'ITRF96 3°' }, { id: 'ED50', ad: 'ED50 3°' }, { id: 'ED50_6', ad: 'ED50 6° (UTM)' }, { id: 'UTM6', ad: 'WGS84 UTM 6°' }
];
const KALITE_TON = { tam: 'ok', yakin: 'uyari', kesildi: 'bilgi', etiket: 'uyari', yok: 'tehlike' } as const;

export function ProjeYukle({ kapat, tesis: ilkTesis }: { kapat: () => void; tesis?: Tesis | null }) {
  const tesisler = useVeri('tesisler');
  const hatlar = useVeri('hatlar');
  const kb = useKayitBildir();
  const [tesis, setTesis] = useState<Tesis | null>(ilkTesis || null);
  const [cizimDosya, setCizimDosya] = useState<File | null>(null);
  const [pdfDosya, setPdfDosya] = useState<File | null>(null);
  const [sistem, setSistem] = useState<SistemSecimi>('otomatik');
  const [dilim, setDilim] = useState<'' | '33' | '36'>('');
  const [cizim, setCizim] = useState<DosyaIcerik | null>(null);
  const [tablo, setTablo] = useState<HesapTablosu | null>(null);
  const [hata, setHata] = useState('');
  const [okunuyor, setOkunuyor] = useState(false);
  const [elle, setElle] = useState<Record<number, number>>({}); // parça sırası → çizgi sırası (elle eşleştirme)
  const [grupTur, setGrupTur] = useState<Record<string, string>>({});
  const [sonuc, setSonuc] = useState<{ hat: number; tesis: number; atlanan: number; hata: string[] } | null>(null);
  const cRef = useRef<HTMLInputElement>(null), pRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!cizimDosya) { setCizim(null); return; }
    let iptal = false; setOkunuyor(true); setHata('');
    dosyaOku(cizimDosya, sistem, dilim ? (+dilim as 33 | 36) : undefined).then(r => { if (!iptal) { setCizim(r); setElle({}); } }, e => { if (!iptal) { setCizim(null); setHata(e instanceof Error ? e.message : String(e)); } }).finally(() => !iptal && setOkunuyor(false));
    return () => { iptal = true; };
  }, [cizimDosya, sistem, dilim]);
  useEffect(() => {
    if (!pdfDosya) { setTablo(null); return; }
    let iptal = false; setOkunuyor(true); setHata('');
    pdfSatirlari(pdfDosya).then(s => { if (iptal) return; const t = hesapTablosuCoz(s); if (!t.parcalar.length) setHata('PDF’te “1-2” biçiminde parça numarası olan tablo satırı bulunamadı. NetCAD hesap tablosunun PDF çıktısını seçin (taranmış resim olmamalı).'); setTablo(t); setElle({}); },
      e => { if (!iptal) setHata('PDF okunamadı: ' + (e instanceof Error ? e.message : String(e))); }).finally(() => !iptal && setOkunuyor(false));
    return () => { iptal = true; };
  }, [pdfDosya]);

  const cizgiler = useMemo(() => cizim?.cizgiler.map(c => c.noktalar) || [], [cizim]);
  const parcalar: ProjeParca[] = useMemo(() => {
    if (!cizim) return [];
    if (!tablo?.parcalar.length) // Hesap tablosu yoksa her çizgi bir parça; grup çizim katmanından
      return cizim.cizgiler.map((c, i) => ({ grup: c.katman || 'Hat 1', bas: c.ad || `Çizgi ${i + 1}`, son: '', uzunluk: null, cap: null, zemin: null, piyezo: null, basinc: null, noktalar: c.noktalar, kalite: 'tam' as const, fark: null, cizgi: i }));
    const kok: [number, number] | null = tesis?.lat != null ? [tesis.lat, tesis.lon!] : null;
    const etiketler = [...cizim.noktalar.map(n => ({ ad: n.ad, lat: n.lat, lon: n.lon })), ...cizim.yazilar.map(y => ({ ad: y.metin, lat: y.lat, lon: y.lon }))].filter(e => /^(P|N|K|NOKTA)?\s*\d+[A-Z]?$/i.test(e.ad.trim()));
    const tp = tablo.parcalar.map(p => ({ grup: p.grup, bas: p.bas, son: p.son, uzunluk: deger(p, tablo, 'uzunluk') }));
    const r = eslestir(cizgiler, tp, { kok, etiketler });
    return ortakBirlestir(r.map((p, i) => {
      const t = tablo.parcalar[i];
      const e = elle[i] != null ? { noktalar: cizgiler[elle[i]], kalite: 'tam' as const, cizgi: elle[i], fark: tp[i].uzunluk != null ? uzunluk(cizgiler[elle[i]]) - tp[i].uzunluk! : null } : {};
      return { ...p, ...e, sira: i, cap: deger(t, tablo, 'cap'), zemin: deger(t, tablo, 'zemin'), piyezo: deger(t, tablo, 'piyezo'), basinc: deger(t, tablo, 'basinc') };
    }));
  }, [cizim, tablo, cizgiler, tesis?.lat, tesis?.lon, elle]);
  const bacaVana = useMemo(() => (cizim ? bacaVanaBul(cizim, parcalar.filter(p => p.noktalar.length > 1)) : []), [cizim, parcalar]);
  const gruplar = useMemo(() => [...new Set(parcalar.map(p => p.grup))], [parcalar]);
  const turu = (g: string) => grupTur[g] || (/isale|ana boru/i.test(g) ? 'isale' : /terfi/i.test(g) ? 'terfi' : 'sebeke');
  const mevcut = useMemo(() => (hatlar.data || []).filter(h => tesis?.dbId != null && h.tesisDbId === tesis.dbId), [hatlar.data, tesis?.dbId]);
  const eklenecek = parcalar.filter(p => p.noktalar.length > 1 && !parcaVarMi(mevcut.map(h => h.aciklama), p));
  const zatenVar = parcalar.filter(p => p.noktalar.length > 1 && parcaVarMi(mevcut.map(h => h.aciklama), p)).length;
  const bulunamayan = parcalar.filter(p => p.noktalar.length < 2);
  const kullanilan = new Set(parcalar.map(p => p.cizgi).filter((x): x is number => x != null && x >= 0));
  const bosCizgi = cizgiler.map((c, i) => ({ i, boy: uzunluk(c) })).filter(c => !kullanilan.has(c.i));
  const TT = tesisler.data || [];
  const yeniTesis = bacaVana.filter(b => !TT.some(t => t.tur === b.tur && t.lat != null && uzunluk([[t.lat, t.lon!], [b.lat, b.lon]]) < 3));

  const onizHat: Hat[] = eklenecek.map((p, i) => ({ id: -1 - i, tesisDbId: null, tur: turu(p.grup), noktalar: p.noktalar, aciklama: parcaAciklama(p, tablo?.malzeme || ''), grup: p.grup }));
  const onizTesis: Tesis[] = yeniTesis.map((b, i) => ({ id: `oniz${i}`, dbId: null, surum: null, tur: b.tur, kod: b.ad, durum: 'aktif', ilce: tesis?.ilce || '', koy: tesis?.koy || '', lat: b.lat, lon: b.lon, konumYaklasik: b.yaklasik, kaynak: '', yil: '', barkod: '', foto: 0, d: {}, yazilabilir: false }));
  const merkez = (() => { const n = onizHat.flatMap(h => h.noktalar); if (!n.length) return null; const la = n.map(p => p[0]), lo = n.map(p => p[1]); return { lat: (Math.min(...la) + Math.max(...la)) / 2, lon: (Math.min(...lo) + Math.max(...lo)) / 2, z: 15 }; })();

  const yaz = useYaz(async () => {
    const hataL: string[] = []; let tesisSay = 0;
    const r = await hatGuncelle(tesis!.dbId!, guncel => [...guncel.map(hattanGirdi), ...eklenecek.filter(p => !parcaVarMi(guncel.map(h => h.aciklama), p)).map(p => ({ tur: turu(p.grup), noktalar: p.noktalar, aciklama: parcaAciklama(p, tablo?.malzeme || ''), grup: p.grup }))]);
    if (!r.ok) return r;
    const sanal = [...TT];
    for (const b of yeniTesis) {
      const kod = siradakiKod(b.tur, sanal); sanal.push({ ...onizTesis[0], kod });
      const t: Tesis = { id: 'yeni', dbId: null, surum: null, tur: b.tur, kod, durum: 'aktif', ilce: tesis!.ilce, koy: tesis!.koy, lat: b.lat, lon: b.lon, konumYaklasik: b.yaklasik,
        kaynak: `Şebeke projesi aktarımı (${cizimDosya?.name || 'çizim'})${b.yaklasik ? ' — konum yaklaşık' : ''}`, yil: '', barkod: '', foto: 0, yazilabilir: true,
        d: { ad: b.ad, hat: b.grup, parca: b.parca, ...(b.cap != null ? { cap: String(b.cap) } : {}), bagliTesis: tesis!.kod } };
      const s = await kaynak().tesisKaydet(t); if (s.ok) tesisSay++; else hataL.push(`${b.ad}: ${s.err}`);
    }
    return { ok: true as const, data: { hat: eklenecek.length, tesis: tesisSay, atlanan: zatenVar, hata: hataL } };
  }, ['hatlar', 'tesisler']);
  const kaydet = async () => { try { const r = await yaz.mutateAsync(undefined) as { hat: number; tesis: number; atlanan: number; hata: string[] }; setSonuc(r); if (!r.hata.length) kb.basari(`${r.hat} boru parçası ve ${r.tesis} baca / vana ${tesis!.kod} tesisine eklendi.`); } catch (e) { kb.hata(e); } };

  const hazir = !!tesis?.dbId && eklenecek.length > 0 && !sonuc;
  return (
    <Pencere acik kapat={kapat} baslik="Şebeke projesi yükle" ikon={<Route size={18} />} genis
      alt={<><Dugme onClick={kapat}>{sonuc ? 'Kapat' : 'Vazgeç'}</Dugme>{!sonuc && <Dugme tur="ana" disabled={!hazir} yukleniyor={yaz.isPending} onClick={kaydet}>{eklenecek.length ? `${eklenecek.length} parça${yeniTesis.length ? ` ve ${yeniTesis.length} baca / vana` : ''} ekle` : 'Ekle'}</Dugme>}</>}>
      <div className="proje-yukle">
        <ol className="proje-yukle__adim">
          <li><b>Projenin bağlanacağı tesis</b><span>Genellikle şebekeyi besleyen depo. Hatlar bu tesisin altında görünür.</span>
            <Alan etiket="Tesis">{id => <TesisSecici id={id} dbId={tesis?.dbId ?? null} sec={setTesis} />}</Alan></li>
          <li><b>Çizim dosyası</b><span>NetCAD’den <b>DXF</b> ya da <b>KML / KMZ</b> (Google Earth) olarak kaydedilmiş çizim. NCZ doğrudan okunamaz; NetCAD’de Dosya → Dışa Ver ile DXF ya da KML alın.</span>
            <div className="proje-yukle__dosya"><Dugme ikon={<FileUp />} onClick={() => cRef.current?.click()}>{cizimDosya ? 'Başka çizim seç' : 'Çizim dosyası seç'}</Dugme>{cizimDosya && <span className="mono">{cizimDosya.name}</span>}
              <input ref={cRef} type="file" hidden aria-label="Çizim dosyası" accept=".dxf,.kml,.kmz,.ncn,.txt,.csv,.ncz" onChange={e => { const f = e.target.files?.[0]; if (f) { setCizimDosya(f); setSonuc(null); } e.target.value = ''; }} /></div>
            {cizim && cizim.bicim !== 'KML' && <div className="izgara izgara--2">
              <Alan etiket="Çizimin koordinat sistemi">{id => <Secim id={id} value={sistem} onChange={e => setSistem(e.target.value as SistemSecimi)}>{SISTEM_SEC.map(s => <option key={s.id} value={s.id}>{s.ad}</option>)}</Secim>}</Alan>
              <Alan etiket="Dilim" ipucu={`Bulunan: dilim ${cizim.dilim === 33 ? '11 (33°)' : '12 (36°)'}`}>{id => <Secim id={id} value={dilim} onChange={e => setDilim(e.target.value as '' | '33' | '36')}><option value="">Kendisi bulsun</option><option value="33">Dilim 11 (33°)</option><option value="36">Dilim 12 (36°)</option></Secim>}</Alan>
            </div>}</li>
          <li><b>Hesap tablosu (isteğe bağlı)</b><span>NetCAD su şebekesi hesap tablosunun <b>PDF</b> çıktısı. Çap, uzunluk, kot ve basınç buradan alınır. Yoksa çizimdeki her çizgi bir parça olarak eklenir.</span>
            <div className="proje-yukle__dosya"><Dugme ikon={<FileText />} onClick={() => pRef.current?.click()}>{pdfDosya ? 'Başka PDF seç' : 'Hesap tablosu (PDF) seç'}</Dugme>{pdfDosya && <span className="mono">{pdfDosya.name}</span>}{pdfDosya && <Dugme boy="kucuk" tur="sade" onClick={() => setPdfDosya(null)}>Kaldır</Dugme>}
              <input ref={pRef} type="file" hidden aria-label="Hesap tablosu" accept=".pdf,application/pdf" onChange={e => { const f = e.target.files?.[0]; if (f) { setPdfDosya(f); setSonuc(null); } e.target.value = ''; }} /></div></li>
        </ol>
        {okunuyor && <Serit ton="bilgi">Dosya okunuyor…</Serit>}
        {hata && <Serit ton="tehlike">{hata}</Serit>}
        {cizim?.uyari.map(u => <Serit key={u} ton="uyari">{u}</Serit>)}
        {cizim && <>
          <div className="proje-yukle__ozet" aria-live="polite">
            <Rozet ton="ok">{eklenecek.length} parça eklenecek</Rozet>
            {bulunamayan.length > 0 && <Rozet ton="tehlike">{bulunamayan.length} parça çizimde bulunamadı</Rozet>}
            {zatenVar > 0 && <Rozet ton="notr">{zatenVar} parça zaten kayıtlı, atlanacak</Rozet>}
            <Rozet ton="bilgi">{yeniTesis.filter(b => b.tur === 'baca').length} baca · {yeniTesis.filter(b => b.tur === 'vana').length} vana</Rozet>
            {tablo && bosCizgi.length > 0 && <Rozet ton="notr">{bosCizgi.length} çizgi tabloyla eşleşmedi</Rozet>}
          </div>
          {!tesis?.dbId && <Serit ton="uyari">Kaydetmek için yukarıdan projenin bağlanacağı tesisi seçin.</Serit>}
          {merkez && <div className="proje-yukle__harita"><Harita key={`${merkez.lat}`} kucuk etiket="Proje önizlemesi" hatlar={onizHat} tesisler={onizTesis} odak={merkez} sinirla={false} /></div>}
          {gruplar.length > 0 && <div className="proje-yukle__gruplar">{gruplar.map(g => (
            <Alan key={g} etiket={`${g}: hat türü`}>{id => <Secim id={id} value={turu(g)} onChange={e => setGrupTur(x => ({ ...x, [g]: e.target.value }))}>{Object.entries(HAT_TURU).filter(([k]) => ['sebeke', 'isale', 'terfi'].includes(k)).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}</Secim>}</Alan>))}</div>}
          {tablo && <details className="proje-yukle__sutun"><summary>Tablo sütunları ({tablo.sutunlar.length} sütun bulundu{tablo.malzeme ? ` · boru: ${tablo.malzeme}` : ''})</summary>
            <p className="kucuk-not">Program sütunları başlıklarından tanır. Yanlış tanıdıysa buradan düzeltin.</p>
            <div className="izgara izgara--3">{(Object.keys(ROL_AD) as Rol[]).map(r => (
              <Alan key={r} etiket={ROL_AD[r]}>{id => <Secim id={id} value={tablo.roller[r] ?? ''} onChange={e => setTablo(t => t && ({ ...t, roller: { ...t.roller, [r]: e.target.value === '' ? undefined : +e.target.value } }))}>
                <option value="">Yok</option>{tablo.sutunlar.map((s, i) => <option key={i} value={i}>{s.ad} (ör. {s.ornek})</option>)}</Secim>}</Alan>))}</div>
          </details>}
          <div className="tablo-kap proje-yukle__tablo"><table className="tablo">
            <thead><tr><th>Hat</th><th>Parça</th><th className="sag">Tablo</th><th className="sag">Çizim</th><th className="sag">Çap</th><th>Eşleşme</th></tr></thead>
            <tbody>{parcalar.map((p, j) => { const i = p.sira ?? j; return (
              <tr key={j}>
                <td>{p.grup}</td><td className="mono">{p.son ? `${p.bas}-${p.son}` : p.bas}</td>
                <td className="sag sayi">{p.uzunluk != null ? `${p.uzunluk.toFixed(1)} m` : '–'}</td>
                <td className="sag sayi">{p.noktalar.length > 1 ? `${uzunluk(p.noktalar).toFixed(1)} m` : '–'}</td>
                <td className="sag sayi">{p.cap != null ? `Ø${p.cap}` : '–'}</td>
                <td>{parcaVarMi(mevcut.map(h => h.aciklama), p) && p.noktalar.length > 1 ? <Rozet ton="notr">Zaten kayıtlı</Rozet>
                  : p.kalite === 'yok' || elle[i] != null ? <Secim aria-label={`${p.grup} ${p.bas}-${p.son} için çizgi`} value={elle[i] ?? ''} onChange={e => setElle(x => { const y = { ...x }; if (e.target.value === '') delete y[i]; else y[i] = +e.target.value; return y; })} style={{ height: 30, width: 'auto' }}>
                    <option value="">Çizgi seçin…</option>{[...(elle[i] != null ? [{ i: elle[i], boy: uzunluk(cizgiler[elle[i]]) }] : []), ...bosCizgi].map(c => <option key={c.i} value={c.i}>Çizgi {c.i + 1} · {c.boy.toFixed(1)} m</option>)}</Secim>
                  : <Rozet ton={KALITE_TON[p.kalite]}>{p.kalite === 'tam' ? <CheckCircle2 size={13} aria-hidden /> : <AlertTriangle size={13} aria-hidden />} {KALITE_AD[p.kalite]}{p.fark != null && Math.abs(p.fark) >= 0.5 ? ` (${p.fark > 0 ? '+' : ''}${p.fark.toFixed(1)} m)` : ''}</Rozet>}</td>
              </tr>); })}</tbody></table></div>
          {bulunamayan.length > 0 && <Serit ton="uyari">Bulunamayan parçalar eklenmez. Yanlarındaki listeden çizimdeki doğru çizgiyi seçebilirsiniz.</Serit>}
          {yeniTesis.some(b => b.yaklasik) && <Serit ton="bilgi">Baca ve vanaların bir kısmı çizimdeki yazı noktasından alındı; “konum yaklaşık” olarak işaretlenir, sahada doğrulanınca düzeltilir.</Serit>}
        </>}
        {sonuc && <Serit ton={sonuc.hata.length ? 'uyari' : 'ok'} ikon={<CheckCircle2 size={16} />}>{sonuc.hat} boru parçası ve {sonuc.tesis} baca / vana eklendi.{sonuc.atlanan ? ` ${sonuc.atlanan} parça zaten kayıtlı olduğu için atlandı.` : ''}{sonuc.hata.length ? ` Eklenemeyen: ${sonuc.hata.join('; ')}` : ''}</Serit>}
      </div>
    </Pencere>
  );
}
