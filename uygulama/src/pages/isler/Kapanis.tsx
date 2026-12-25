// Saha kapanışı: öncesi/sonrası fotoğraf, ekip zimmetinden kullanılan malzeme, sökülen hurda, not.
// Eski programdaki telefon "Bana atanan" akışının yeni düzendeki karşılığı.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, Minus, Plus, Trash2, PackageX, PauseCircle } from 'lucide-react';
import type { Ariza, Tesis } from '@/lib/tipler';
import { Alan, Dugme, Giris, IkonDugme, Secim, Serit } from '@/ui/temel';
import { Pencere } from '@/ui/katman';
import { kaynak } from '@/data/kaynak';
import { kipOku } from '@/lib/kip';
import { useArizaFotolar, useFotoKuyruk, useVeri, VeriHatasi } from '@/data/sorgular';
import { arizaninBekleyenleri, FOTO_BELLEKTE, fotoKuyrugaEkle } from '@/data/fotoKuyruk';
import { kucult } from '@/lib/sunucu';
import { useKayitBildir } from '@/ortak/kaydet';
import { MALZEME_BASLANGIC } from '@/ortak/ambar';
import { ASAMA_AD, BEKLEME_NEDEN, fotoAsama, kapanisUygula, zimmetListesi, type Asama, type HurdaSatir } from '@/ortak/saha';

/** Arızanın öncesi/sonrası fotoğraf sayıları */
export function useAsamaSay(f: Ariza) {
  const fotolar = useArizaFotolar(f.dbId);
  const l = fotolar.data || [];
  // İnternetsiz çekilip bu cihazda gönderilmeyi bekleyen fotoğraflar da kanıt sayılır (bağlantı gelince gider)
  const bekleyen = arizaninBekleyenleri(useFotoKuyruk(), f);
  const say = (a: string) => l.filter(x => fotoAsama(x.aciklama) === a).length + bekleyen.filter(x => fotoAsama(x.aciklama) === a).length;
  return { once: say('once'), sonra: say('sonra'), bekleyen: bekleyen.length, fotolar };
}

/** Öncesi / sonrası fotoğraf çekme düğmesi (telefonda kamera açılır) */
export function AsamaFotoDugme({ f, tesis, asama, say, tam }: { f: Ariza; tesis: Tesis | null; asama: Asama; say: number; tam?: boolean }) {
  const [bekle, setBekle] = useState(0);
  const kb = useKayitBildir();
  const qc = useQueryClient();
  return (
    <label className={`btn ${say ? 'btn--basarili' : 'btn--varsayilan'}${tam ? ' btn--tam' : ''}`} aria-disabled={bekle > 0 || (!f.dbId && kipOku() !== 'canli') || undefined}>
      {say ? <CheckCircle2 size={16} aria-hidden /> : <Camera size={16} aria-hidden />}
      <span>{bekle ? 'Yükleniyor…' : say ? `${ASAMA_AD[asama]} fotoğrafı · ${say}` : `${ASAMA_AD[asama]} fotoğrafı çek`}</span>
      <input type="file" accept="image/*" capture="environment" multiple hidden disabled={bekle > 0 || (!f.dbId && kipOku() !== 'canli')} aria-label={`${ASAMA_AD[asama]} fotoğrafı`} onChange={async e => {
        const d = [...(e.target.files || [])]; e.target.value = '';
        if (!d.length) return;
        const aciklama = `Arıza kaydı · ${ASAMA_AD[asama]}`, hedef = { dbId: tesis?.dbId ?? null, kod: tesis?.kod || f.no };
        // İnternet yoksa ya da arıza henüz sunucuya gitmediyse fotoğraf bu cihazda bekler; bağlantı gelince gider.
        let bellekte = false;
        const sirala = async (x: Blob) => { const k = await kucult(x); if (!(await fotoKuyrugaEkle(k.blob, hedef, aciklama, f)).kalici) bellekte = true; };
        setBekle(d.length); let tamam = 0, sirada = 0;
        for (const x of d) {
          try {
            if (kipOku() === 'canli' && (navigator.onLine === false || !f.dbId)) { await sirala(x); sirada++; }
            else {
              const r = await kaynak().fotoYukle(x, hedef, aciklama, f.dbId);
              if (r.ok) tamam++;
              else if (r.cevrimdisi && kipOku() === 'canli') { await sirala(x); sirada++; }
              else { kb.hata(new VeriHatasi(r.err, !!r.cevrimdisi, !!r.salt)); break; }
            }
          } catch { kb.hata(new VeriHatasi('Fotoğraf okunamadı; başka bir kare deneyin.', false, false)); break; }
          setBekle(n => n - 1);
        }
        setBekle(0);
        if (bellekte) kb.hata(new VeriHatasi(FOTO_BELLEKTE, false, false));
        else if (sirada) kb.basari(`${sirada} ${ASAMA_AD[asama].toLocaleLowerCase('tr')} fotoğrafı bu cihazda saklandı; internet gelince ${f.no || 'arıza'} kaydına gönderilecek.`);
        if (tamam) { kb.basari(`${ASAMA_AD[asama]} fotoğrafı ${f.no} kaydına eklendi.`); qc.invalidateQueries({ queryKey: [kipOku(), 'arizaFoto', f.dbId] }); if (tesis?.dbId) qc.invalidateQueries({ queryKey: [kipOku(), 'foto', tesis.dbId] }); }
      }} />
    </label>
  );
}

/** İş bitti: kanıt, zimmetten malzeme, sökülen hurda, not → onaya gönder */
export function KapanisPenceresi({ f, tesis, kanit, acik, kapat, gonder, yukleniyor }: { f: Ariza; tesis: Tesis | null; kanit: boolean; acik: boolean; kapat: () => void; gonder: (yeni: Ariza) => void; yukleniyor: boolean }) {
  const kurum = useVeri('kurum');
  const git = useNavigate();
  const say = useAsamaSay(f);
  const [mz, setMz] = useState<Record<string, number>>({});
  const [hurda, setHurda] = useState<HurdaSatir[]>([]);
  const [not, setNot] = useState('');
  const [hata, setHata] = useState('');
  const katalog = kurum.data?.malzeme?.length ? kurum.data.malzeme : MALZEME_BASLANGIC;
  const birimBul = (ad: string) => katalog.find(m => m.ad === ad)?.birim || 'adet';
  const zim = zimmetListesi(kurum.data, f.ekip);
  const kanitEksik = kanit && (!say.once || !say.sonra);
  const secilen = Object.values(mz).filter(n => n > 0).length;
  const tamam = () => {
    if (kanitEksik) return setHata(`Kanıt zorunlu: ${!say.once ? 'öncesi' : 'sonrası'} fotoğrafını çekin.`);
    const r = kapanisUygula(f, kurum.data, { malzeme: mz, hurda, not }, birimBul);
    if (typeof r === 'string') return setHata(r);
    gonder({ ...r, durum: 'kontrol' });
  };
  return (
    <Pencere acik={acik} kapat={kapat} baslik={`${f.no}: İş bitti`} ikon={<CheckCircle2 size={18} />} genis
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yukleniyor} disabled={kanitEksik} onClick={tamam}>{secilen ? `Onaya gönder · ${secilen} malzeme` : 'Onaya gönder'}</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <section className="kapanis-bolum">
          <h3><span className="adim-no">1</span>Kanıt fotoğrafları{kanit ? ' (zorunlu)' : ''}</h3>
          <div className="kapanis-fotolar">
            <AsamaFotoDugme f={f} tesis={tesis} asama="once" say={say.once} tam />
            <AsamaFotoDugme f={f} tesis={tesis} asama="sonra" say={say.sonra} tam />
          </div>
          {say.bekleyen > 0 && <p className="kapanis-not" role="status" style={{ color: 'var(--fg-2)', fontSize: 'var(--fs-sm)', marginTop: 'var(--s-2)' }}>{say.bekleyen} fotoğraf bu cihazda bekliyor; internet gelince kendiliğinden gönderilecek.</p>}
        </section>
        <section className="kapanis-bolum">
          <h3><span className="adim-no">2</span>Kullanılan malzeme <small>{f.ekip} zimmetinden düşülür</small></h3>
          {zim.length ? <div className="liste-sade">{zim.map(z => {
            const n = mz[z.ad] || 0; const b = birimBul(z.ad); const adim = b === 'metre' && z.elde >= 10 ? 5 : 1;
            const yaz = (v: number) => { setMz(x => ({ ...x, [z.ad]: Math.max(0, Math.min(z.elde, v)) })); setHata(''); };
            return (
              <div key={z.ad} className="liste-sade__oge sayac-satir">
                <span style={{ flex: 1, minWidth: 0 }}><b>{z.ad}</b><small>zimmette {z.elde} {b}</small></span>
                <IkonDugme etiket={`${z.ad} azalt`} kucuk disabled={!n} onClick={() => yaz(n - adim)}><Minus /></IkonDugme>
                <input className="giris sayac-giris" inputMode="decimal" aria-label={`${z.ad} kullanılan miktar`} value={n || ''} placeholder="0" onChange={e => yaz(Number(e.target.value.replace(',', '.')) || 0)} />
                <IkonDugme etiket={`${z.ad} artır`} kucuk disabled={n >= z.elde} onClick={() => yaz(n + adim)}><Plus /></IkonDugme>
              </div>);
          })}</div>
            : <Serit ton="uyari" ikon={<PackageX size={18} />}>{f.ekip ? `${f.ekip} zimmetinde malzeme yok.` : 'İş bir ekibe atanmamış; zimmet düşülemez.'} Malzeme kullanıldıysa önce ambardan ekibe zimmet verilmeli. <button type="button" className="baglanti-dugme" onClick={() => git('/ambar?gorunum=istek')}>Malzeme isteğine git</button></Serit>}
        </section>
        <section className="kapanis-bolum">
          <h3><span className="adim-no">3</span>Sahadan sökülen malzeme <small>merkeze hurda olarak getirilir</small></h3>
          {hurda.map((h, i) => (
            <div key={i} className="hurda-satir">
              <Giris aria-label="Sökülen malzeme" placeholder="ör. Yanık dalgıç pompa motoru" value={h.ad} onChange={e => { const v = e.target.value; setHurda(l => l.map((x, j) => (j === i ? { ...x, ad: v } : x))); setHata(''); }} />
              <Giris aria-label="Adet" inputMode="decimal" style={{ width: 80 }} value={h.adet || ''} placeholder="1" onChange={e => { const v = Number(e.target.value.replace(',', '.')) || 0; setHurda(l => l.map((x, j) => (j === i ? { ...x, adet: v } : x))); }} />
              <Secim aria-label="Birim" style={{ width: 96 }} value={h.birim} onChange={e => { const v = e.target.value; setHurda(l => l.map((x, j) => (j === i ? { ...x, birim: v } : x))); }}>{['adet', 'metre', 'kg', 'takım'].map(b => <option key={b}>{b}</option>)}</Secim>
              <IkonDugme etiket="Satırı sil" kucuk onClick={() => setHurda(l => l.filter((_, j) => j !== i))}><Trash2 /></IkonDugme>
            </div>))}
          <Dugme boy="kucuk" tur="sade" ikon={<Plus />} onClick={() => setHurda(l => [...l, { ad: '', adet: 1, birim: 'adet' }])}>Sökülen malzeme ekle</Dugme>
        </section>
        <Alan etiket="Not (isteğe bağlı)">{id => <Giris id={id} value={not} onChange={e => setNot(e.target.value)} placeholder="ör. Pompa değiştirildi, devreye alındı" />}</Alan>
        {hata && <Serit ton="tehlike">{hata}</Serit>}
        <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>İş onaya gider. Müdür kapatınca seçilen malzeme ekip zimmetinden kendiliğinden düşülür; sökülen malzeme ekibin tutanağına yazılır.</p>
      </div>
    </Pencere>
  );
}

/** Yarım kalan iş: neden seçilerek beklemeye alınır */
export function BeklemePenceresi({ f, acik, kapat, sec, yukleniyor }: { f: Ariza; acik: boolean; kapat: () => void; sec: (neden: string) => void; yukleniyor: boolean }) {
  const [neden, setNeden] = useState(BEKLEME_NEDEN[0]);
  const [diger, setDiger] = useState('');
  return (
    <Pencere acik={acik} kapat={kapat} baslik={`${f.no}: Beklemeye al`} ikon={<PauseCircle size={18} />}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yukleniyor} disabled={neden === 'Diğer' && !diger.trim()} onClick={() => sec(neden === 'Diğer' ? diger.trim() : neden)}>Beklemeye al</Dugme></>}>
      <div role="radiogroup" aria-label="Bekleme nedeni" className="liste-sade">
        {BEKLEME_NEDEN.map(n => <label key={n} className="liste-sade__oge" style={{ cursor: 'pointer' }}><input type="radio" name="bekleme" checked={neden === n} onChange={() => setNeden(n)} /><span>{n}</span></label>)}
      </div>
      {neden === 'Diğer' && <div style={{ marginTop: 'var(--s-3)' }}><Alan etiket="Neden">{id => <Giris id={id} value={diger} onChange={e => setDiger(e.target.value)} placeholder="Kısaca yazın" />}</Alan></div>}
      <p style={{ marginTop: 'var(--s-3)', fontSize: 'var(--fs-sm)', color: 'var(--fg-3)' }}>İş ekipte kalır; neden giderilince “Çalışmaya devam” denir. Başka ekibe vermek için “Başka ekibe devret” kullanın.</p>
    </Pencere>
  );
}
