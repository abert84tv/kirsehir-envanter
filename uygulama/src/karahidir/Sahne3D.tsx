// 3B maketin React kabuğu: arazi kotunu ve uydu görüntüsünü getirir, benzetimin durumunu sahneye aktarır.
import { useEffect, useRef, useState } from 'react';
import { rakimGetir } from '@/ortak/kesit';
import { norm, sayi } from '@/lib/bicim';
import { YERLESIM } from '@kok/koyler.js';
import { cerceve, izgara, karoDuzeni, mercator, yerele, type Cerceve, type LL } from './yerel';
import { kurSahne, type Bakis, type Etiketler, type Sahne } from './maket';
import type { Canli } from './canli';
import type { VanaId } from './model';
import type { Saha } from './saha';

// yükseklik servisinin dakikalık sınırı olduğu için ızgara küçük tutulur (176 nokta, 2 istek)
const NX = 16, NZ = 11;
const BAKIS: [Bakis, string][] = [['genel', 'Genel'], ['kaynak', 'Kaynak'], ['pompa', 'Pompa'], ['d2', 'DEP-0002'], ['d1', 'DEP-0001'], ['d3', 'DEP-0003'], ['koy', 'Köy']];
const kare = (u: string) => new Promise<HTMLImageElement>((tamam, hata) => { const r = new Image(); r.crossOrigin = 'anonymous'; r.onload = () => tamam(r); r.onerror = hata; r.src = u; });

/** Maketin altına düşen uydu karolarını tek resimde birleştirir (haritadaki görüntüyle aynı kaynak) */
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
/** Köy merkezi; listede yoksa DEP-0001'in batısı */
function koyKonumu(yakin: LL): LL {
  const en = (YERLESIM as unknown as [string, number, number, string][]).filter(y => norm(y[0].replace(/_.*$/, '')) === norm('Karahıdır'))
    .sort((p, q) => Math.hypot(p[1] - yakin[0], p[2] - yakin[1]) - Math.hypot(q[1] - yakin[0], q[2] - yakin[1]))[0];
  return en && Math.hypot(en[1] - yakin[0], en[2] - yakin[1]) < 0.08 ? [en[1], en[2]] : [yakin[0] - 0.003, yakin[1] - 0.007];
}
function etiketler(c: Canli, terfiM: number): Etiketler {
  const yz = (v: number) => `%${Math.round(v)} dolu`;
  return {
    toplama: ['Biriktirme deposu + pompa', !c.elektrik ? 'Elektrik yok' : c.pompaAriza ? 'Pompa arızada' : `${yz(c.top)} · ${c.pompa ? `${sayi(c.qPompa / 3.6, 1)} L/s basıyor` : 'pompa duruyor'}`],
    d2: ['DEP-0002', `${yz(c.d2)}${c.rf ? ' · RF: dolu' : ''}`], d1: ['DEP-0001', yz(c.d1)], d3: ['DEP-0003', yz(c.d3)],
    koy: ['Karahıdır', `${sayi(c.koy1 + c.koy3, 1)} m³/h kullanıyor`],
    kaynak: ['Cazibeli kaynak', c.qKaynak > .05 ? `${sayi(c.qKaynak / 3.6, 1)} L/s geliyor` : 'biriktirme deposu dolu'],
    terfi: [c.patlak ? 'Hat patladı' : `Terfi ${sayi(terfiM)} m`, c.pompa ? 'Su yukarı çıkıyor' : 'Hat dolu (çek valf)']
  };
}

export default function Sahne3D({ c, saha, vanaTikla }: { c: Canli; saha: Saha; vanaTikla?: (id: VanaId) => void }) {
  const tikRef = useRef(vanaTikla); tikRef.current = vanaTikla;
  const kap = useRef<HTMLDivElement>(null), sahne = useRef<Sahne | null>(null);
  const [bakis, setBakis] = useState<Bakis>('genel');
  const [not, setNot] = useState('Arazi ve uydu görüntüsü yükleniyor…');
  const [hata, setHata] = useState(false);
  const [kurulu, setKurulu] = useState(0);
  // arazi kotu alınamazsa bir dakika sonra yeniden denenir
  const [tekrar, setTekrar] = useState(0);
  const anahtar = [saha.terfi, saha.isale1, saha.isale3].map(y => y.map(p => p.join(',')).join(';')).join('|');

  useEffect(() => {
    const el = kap.current; if (!el) return;
    let gecerli = true, bekle = 0;
    const ll = (t: { lat: number | null; lon: number | null }): LL => [t.lat!, t.lon!];
    const koy = koyKonumu(ll(saha.d1));
    // eksen biriktirme deposundan köye doğru (soldan sağa)
    const cer = cerceve([ll(saha.toplama), ...saha.terfi, ...saha.isale1, ...saha.isale3, koy], 1.22);
    const y = (p: LL) => yerele(cer, p[0], p[1]);
    const kur = (kot: number[] | null) => {
      if (!gecerli) return;
      try {
        sahne.current = kurSahne(el, { c: cer, kot, nx: NX, nz: NZ, toplama: y(ll(saha.toplama)), d2: y(ll(saha.d2)), d1: y(ll(saha.d1)), d3: y(ll(saha.d3)), koy: y(koy),
          terfi: saha.terfi.map(y), isale1: saha.isale1.map(y), isale3: saha.isale3.map(y), vanaTikla: id => tikRef.current?.(id) });
      } catch { setHata(true); return; }
      setBakis('genel'); setKurulu(x => x + 1);
      const yineDene = !kot && tekrar < 2;
      if (yineDene) bekle = window.setTimeout(() => setTekrar(x => x + 1), 65_000);
      uyduResmi(cer).then(r => { if (gecerli) { sahne.current?.doku(r.tuval, r.uv); setNot(`${kot ? '' : yineDene ? 'Yükseklik servisi yoğun: şimdilik taslak arazi, bir dakika sonra yeniden denenecek. ' : 'Arazi kotu alınamadı, taslak arazi. '}Uydu görüntüsü © Esri. Arazi, yerler ve hatlar ölçekli; yapılar ve yükseklik farkı büyütülmüştür.`); } })
        .catch(() => { if (gecerli) setNot('Uydu görüntüsü alınamadı; arazi çizim dokusuyla gösteriliyor.'); });
    };
    setNot('Arazi ve uydu görüntüsü yükleniyor…');
    rakimGetir(izgara(cer, NX, NZ).map(p => ({ d: 0, lat: p.lat, lon: p.lon, h: null }))).then(o => kur(o.every(x => x.h != null) ? o.map(x => x.h!) : null)).catch(() => kur(null));
    return () => { gecerli = false; window.clearTimeout(bekle); sahne.current?.kapat(); sahne.current = null; };
  }, [anahtar, tekrar]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { sahne.current?.guncelle(c, etiketler(c, saha.terfiM)); }, [c, kurulu, saha.terfiM]);

  if (hata) return <p style={{ color: 'var(--fg-3)' }}>Bu cihazda 3B görünüm açılamıyor. Kesit (2B) görünümünü kullanın.</p>;
  return (
    <div>
      <div className="sahne3d sahne3d--genis" data-testid="kh-sahne">
        <div ref={kap} className="sahne3d__kap" role="img" aria-label="Biriktirme deposu ve pompa, terfi hattı, üç depo ve köyün 3B maketi. Sürükleyerek döndürün." />
        <div className="sahne3d__bakis" role="group" aria-label="Bakış">
          {BAKIS.map(([b, ad]) => <button key={b} type="button" aria-pressed={bakis === b} onClick={() => { setBakis(b); sahne.current?.odakla(b); }}>{ad}</button>)}
        </div>
      </div>
      <p style={{ margin: '6px 0 0', fontSize: 'var(--fs-sm)', color: 'var(--fg-3)' }}>Sürükleyerek döndürün, iki parmakla ya da tekerlekle yaklaşın. Vana çarkına dokununca vana açılır ya da kapanır (yeşil açık, kırmızı kapalı). {not}</p>
    </div>);
}
