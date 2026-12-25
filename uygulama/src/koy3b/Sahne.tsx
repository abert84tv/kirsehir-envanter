// Köy 3B maketinin React kabuğu: arazi kotunu ve uydu görüntüsünü getirir, benzetim durumunu sahneye aktarır.
import { useEffect, useRef, useState } from 'react';
import { rakimGetir } from '@/ortak/kesit';
import { izgara, karoDuzeni, mercator, type Cerceve } from '@/karahidir/yerel';
import { koyCercevesi, kurKoyMaketi, type KoyMaketi, type MaketDurum } from './maket';
import type { KoyAgi, LL } from './ag';

const NX = 16, NZ = 11;
const kare = (u: string) => new Promise<HTMLImageElement>((tamam, hata) => { const r = new Image(); r.crossOrigin = 'anonymous'; r.onload = () => tamam(r); r.onerror = hata; r.src = u; });
async function uyduResmi(c: Cerceve) {
  const kose = izgara(c, 2, 2).map(p => [p.lat, p.lon] as LL);
  const k = karoDuzeni(kose, 2048), nx = k.x1 - k.x0 + 1, ny = k.y1 - k.y0 + 1;
  const tuval = document.createElement('canvas'); tuval.width = nx * 256; tuval.height = ny * 256;
  const g = tuval.getContext('2d')!;
  await Promise.all(Array.from({ length: nx * ny }, async (_, i) => {
    const x = k.x0 + (i % nx), y = k.y0 + Math.floor(i / nx);
    g.drawImage(await kare(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${k.z}/${y}/${x}`), (i % nx) * 256, Math.floor(i / nx) * 256);
  }));
  const uv = (lat: number, lon: number): [number, number] => { const [px, py] = mercator(lat, lon, k.z); return [(px - k.x0 * 256) / tuval.width, 1 - (py - k.y0 * 256) / tuval.height]; };
  return { tuval, uv };
}

// Parça seçeneği değişince sahne yeniden kurulur; arazi ve uydu görüntüsü aynı çerçeve için yeniden indirilmez.
// Uydu görüntüsü büyük olduğu için yalnız son bakılan birkaç köyünki tutulur; alınamayan veri önbellekte kalmaz.
const UYDU_SINIR = 3;
const kotOnbellek = new Map<string, Promise<number[] | null>>(), uyduOnbellek = new Map<string, ReturnType<typeof uyduResmi>>();
function uyduGetir(ck: string, c: Cerceve) {
  let r = uyduOnbellek.get(ck);
  if (r) uyduOnbellek.delete(ck); // en son bakılan sona alınır
  else { r = uyduResmi(c); r.catch(() => uyduOnbellek.delete(ck)); }
  uyduOnbellek.set(ck, r);
  for (const eski of [...uyduOnbellek.keys()].slice(0, -UYDU_SINIR)) uyduOnbellek.delete(eski);
  return r;
}

export default function Koy3BSahne({ ag, koyKonum, durum, bakislar, secili, sec }: { ag: KoyAgi; koyKonum: LL; durum: MaketDurum; bakislar: [string, string][]; secili?: string | null; sec?: (kod: string) => void }) {
  const secRef = useRef(sec); secRef.current = sec;
  const seciliRef = useRef(secili); seciliRef.current = secili;
  const kap = useRef<HTMLDivElement>(null), sahne = useRef<KoyMaketi | null>(null);
  const [bakis, setBakis] = useState('genel');
  const [not, setNot] = useState('Arazi ve uydu görüntüsü yükleniyor…');
  const [hata, setHata] = useState(false);
  const [kurulu, setKurulu] = useState(0);
  const anahtar = JSON.stringify([ag.dugumler.map(d => [d.kod, d.depoTip, d.gozSayisi, d.gozHacim, d.hacimM3, d.maket, d.konum]), ag.kenarlar.map(k => [k.kaynak, k.hedef, k.yol.length]), ag.sebekeler.length, ag.sebekeBag.map(b => b.depo), koyKonum]);
  useEffect(() => {
    const el = kap.current; if (!el) return;
    let gecerli = true;
    const cer = koyCercevesi([...ag.dugumler.map(d => d.konum), ...ag.kenarlar.flatMap(k => k.yol), ...ag.sebekeler.flatMap(x => x.yol), koyKonum]);
    const kur = (kot: number[] | null) => {
      if (!gecerli) return;
      try { sahne.current = kurKoyMaketi(el, ag, cer, kot, NX, NZ, koyKonum, k => secRef.current?.(k)); } catch { setHata(true); return; }
      const s0 = seciliRef.current; if (s0 && ag.dugumler.some(d => d.kod === s0)) { sahne.current.odakla(s0); sahne.current.isaretle(s0); setBakis(s0); } else setBakis('genel');
      setKurulu(x => x + 1);
      const ck = JSON.stringify([cer.lat0, cer.lon0, cer.en, cer.derinlik]);
      uyduGetir(ck, cer).then(r => { if (gecerli) { sahne.current?.doku(r.tuval, r.uv); setNot(`${kot ? '' : 'Arazi kotu alınamadı, taslak arazi. '}Uydu görüntüsü © Esri. Yerler ve hatlar ölçekli; yapılar ve yükseklik farkı büyütülmüştür.`); } })
        .catch(() => { if (gecerli) setNot('Uydu görüntüsü alınamadı; arazi düz renkle gösteriliyor.'); });
    };
    const ck = JSON.stringify([cer.lat0, cer.lon0, cer.en, cer.derinlik]);
    if (!kotOnbellek.has(ck)) kotOnbellek.set(ck, rakimGetir(izgara(cer, NX, NZ).map(p => ({ d: 0, lat: p.lat, lon: p.lon, h: null }))).then(o => (o.every(x => x.h != null) ? o.map(x => x.h!) : null)).catch(() => { kotOnbellek.delete(ck); return null; }));
    kotOnbellek.get(ck)!.then(kur);
    return () => { gecerli = false; sahne.current?.kapat(); sahne.current = null; };
  }, [anahtar]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sahne.current?.guncelle(durum); }, [durum, kurulu]);
  useEffect(() => { sahne.current?.isaretle(secili ?? null); if (secili) { setBakis(secili); sahne.current?.odakla(secili); } }, [secili, kurulu]);
  if (hata) return <p style={{ color: 'var(--fg-3)' }}>Bu cihazda 3B görünüm açılamıyor.</p>;
  return (
    <div>
      <div className="sahne3d sahne3d--genis" data-testid="koy3b-sahne">
        <div ref={kap} className="sahne3d__kap" role="img" aria-label={`${ag.koy} köyünün su tesislerinin 3B maketi. Sürükleyerek döndürün.`} />
        <div className="sahne3d__bakis" role="group" aria-label="Bakış">
          {bakislar.map(([b, ad]) => <button key={b} type="button" aria-pressed={bakis === b} onClick={() => { setBakis(b); sahne.current?.odakla(b); if (b !== 'genel' && b !== 'koy') secRef.current?.(b); }}>{ad}</button>)}
        </div>
      </div>
      <p style={{ margin: '6px 0 0', fontSize: 'var(--fs-sm)', color: 'var(--fg-3)' }}>Tek parmakla döndürün, iki parmakla yaklaşın ya da kaydırın; bir yapıya dokununca seçilir. {not}</p>
    </div>);
}
