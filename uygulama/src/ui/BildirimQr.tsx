// Tesise ya da muhtarlığa yapıştırılacak bildirim QR kodu: okutan kişi giriş yapmadan bildirim formunu açar.
import { useMemo } from 'react';
import qrcode from 'qrcode-generator';
import { Copy, Printer, QrCode } from 'lucide-react';
import { Pencere, useBildir } from './katman';
import { Dugme, Serit } from './temel';
import { kacis } from '@/lib/bicim';

export const bildirimAdresi = (o: { koy?: string; ilce?: string; tesis?: string; muhtar?: boolean }) => {
  const p = new URLSearchParams(); if (o.koy) p.set('koy', o.koy); if (o.ilce) p.set('ilce', o.ilce); if (o.tesis) p.set('t', o.tesis); if (o.muhtar) p.set('muhtar', '1');
  return `${location.origin}/yeni/bildir${p.toString() ? '?' + p.toString() : ''}`;
};
export function qrSvg(metin: string, hucre = 6) { const q = qrcode(0, 'M'); q.addData(metin); q.make(); return q.createSvgTag({ cellSize: hucre, margin: 2, scalable: true }); }

export function BildirimQrPenceresi({ adres, baslik, alt, kapat }: { adres: string; baslik: string; alt: string; kapat: () => void }) {
  const bildir = useBildir();
  const svg = useMemo(() => qrSvg(adres), [adres]);
  const yazdir = () => {
    const w = window.open('', '_blank'); if (!w) return bildir({ ton: 'uyari', metin: 'Açılır pencereye izin verip yeniden deneyin.' });
    const b = kacis(baslik);
    w.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${b}</title><style>body{font:16px system-ui,sans-serif;display:flex;justify-content:center;padding:24px}.e{border:2px solid #1f2328;border-radius:16px;padding:24px;width:320px;text-align:center}.e svg{width:240px;height:240px}h1{font-size:20px;margin:0 0 4px}p{margin:4px 0;color:#444}b{font-size:18px}@media print{button{display:none}}</style></head><body><div class="e"><h1>Arıza mı var?</h1><p>Telefonunuzla okutun, bildirin.</p>${svg}<b>${b}</b><p>${kacis(alt)}</p><p style="font-size:12px">Kırşehir İl Özel İdaresi</p><button onclick="print()">Yazdır</button></div><script>setTimeout(function(){print()},500)<\/script></body></html>`);
    w.document.close();
  };
  return (
    <Pencere acik kapat={kapat} baslik="Bildirim QR kodu" ikon={<QrCode size={18} />}
      alt={<><Dugme ikon={<Copy />} onClick={() => { navigator.clipboard?.writeText(adres); bildir({ ton: 'ok', metin: 'Adres kopyalandı.' }); }}>Adresi kopyala</Dugme><Dugme tur="ana" ikon={<Printer />} onClick={yazdir}>Etiketi yazdır</Dugme></>}>
      <div className="qr-pencere">
        <div className="qr-pencere__kod" dangerouslySetInnerHTML={{ __html: svg }} aria-label={`${baslik} bildirim QR kodu`} role="img" />
        <b>{baslik}</b><span>{alt}</span>
        <Serit ton="bilgi">Etiketi tesise ya da muhtarlık panosuna yapıştırın. Okutan kişi giriş yapmadan bildirim formunu açar; köy ve tesis kendiliğinden dolar. Gelen bildirim İşler › Talepler › Gelen başvurular bölümüne düşer.</Serit>
        <code className="qr-pencere__adres">{adres}</code>
      </div>
    </Pencere>
  );
}
