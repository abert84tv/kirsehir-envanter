import { describe, expect, it } from 'vitest';
import { donustur } from '@/ortak/koordinat';
import { dxfOku, kmlOku, noktaListesiOku, kmlYaz } from '@/ortak/netcad';
const itrf = (lat: number, lon: number, cm: 33 | 36 = 33) => { const r = donustur('derece', String(lat), String(lon), cm); if (typeof r === 'string') throw new Error(r); const s = r.satirlar.find(x => x.id === 'ITRF96')!.deger.split(',').map(x => parseFloat(x)); return s as [number, number]; };
const P = [[39.1452, 34.1601], [39.4519967, 33.910566], [39.30, 33.80]] as const;
describe('NetCAD dosyaları', () => {
  it('NCN (Ad Y X Z) ITRF96 3° noktaları doğru yere düşer, dilim kendiliğinden bulunur', () => {
    const satir = P.map(([la, lo], i) => { const [y, x] = itrf(la, lo, lo < 34.5 ? 33 : 36); return `P${i + 1} ${y.toFixed(3)} ${x.toFixed(3)} 1180.5`; }).join('\n');
    const r = noktaListesiOku(satir);
    expect(r.sistem).toBe('ITRF96'); expect(r.noktalar).toHaveLength(3);
    r.noktalar.forEach((n, i) => { expect(n.ad).toBe(`P${i + 1}`); expect(n.lat).toBeCloseTo(P[i][0], 5); expect(n.lon).toBeCloseTo(P[i][1], 5); expect(n.z).toBe(1180.5); });
  });
  it('Yukarı önce yazılmış (X Y) satırları düzeltilir; başlıklı CSV okunur', () => {
    const [y, x] = itrf(P[0][0], P[0][1]);
    const r = noktaListesiOku(`ad;x;y\nK1;${x.toFixed(2)};${y.toFixed(2)}`);
    expect(r.noktalar[0].lat).toBeCloseTo(P[0][0], 4);
    const d = noktaListesiOku('nokta,enlem,boylam\nA,39.1452,34.1601');
    expect(d.sistem).toBe('derece'); expect(d.noktalar[0].lon).toBeCloseTo(34.1601, 6);
  });
  it('DXF: LWPOLYLINE hat, POINT nokta ve TEXT yazı katmanlarıyla okunur', () => {
    const [y1, x1] = itrf(P[1][0], P[1][1]), [y2, x2] = itrf(39.4530, 33.9110);
    const dxf = ['0', 'SECTION', '2', 'ENTITIES', '0', 'LWPOLYLINE', '8', 'HAT1', '90', '2', '10', y1, '20', x1, '10', y2, '20', x2, '0', 'POINT', '8', 'BACA', '10', y2, '20', x2, '30', '1170', '0', 'TEXT', '8', 'YAZI', '10', y1, '20', x1, '1', 'P1', '0', 'ENDSEC', '0', 'EOF'].join('\n');
    const r = dxfOku(dxf);
    expect(r.cizgiler).toHaveLength(1); expect(r.cizgiler[0].katman).toBe('HAT1'); expect(r.cizgiler[0].noktalar[0][0]).toBeCloseTo(P[1][0], 5);
    expect(r.noktalar[0].katman).toBe('BACA'); expect(r.noktalar[0].z).toBe(1170); expect(r.yazilar[0].metin).toBe('P1');
  });
  it('KML: klasör adı katman olur; yazılan KML geri okunur', () => {
    const k = kmlYaz('Deneme', [{ ad: 'V1', lat: 39.45, lon: 33.91 }], [{ ad: 'Hat 1 · 1-2', noktalar: [[39.45, 33.91], [39.46, 33.92]] }]);
    const r = kmlOku(k); expect(r.noktalar[0].ad).toBe('V1'); expect(r.cizgiler[0].noktalar).toHaveLength(2);
    const f = kmlOku('<kml><Document><Folder><name>HAT 2</name><Placemark><name>a</name><LineString><coordinates>33.9,39.4,0 33.91,39.41,0</coordinates></LineString></Placemark></Folder></Document></kml>');
    expect(f.cizgiler[0].katman).toBe('HAT 2');
  });
});
