// Ekip merkeze dönünce: aralıktaki işlerde kullanılan malzeme ve sahadan sökülen hurda tutanağı (yazdırılır, imzalanır).
import { useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Alan, Dugme, Giris, Secim, Serit } from '@/ui/temel';
import { useVeri } from '@/data/sorgular';
import { tutanakHazirla, tutanakHtml, zimmetListesi } from '@/ortak/saha';
import { yer } from '@/ortak/ariza';

const bugun = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export function TutanakPenceresi({ acik, kapat, ekipIlk }: { acik: boolean; kapat: () => void; ekipIlk?: string }) {
  const kurum = useVeri('kurum', { enabled: acik });
  const arizalar = useVeri('arizalar', { enabled: acik });
  const ekipler = kurum.data?.ekip || [];
  const [ekip, setEkip] = useState(ekipIlk || '');
  const [bas, setBas] = useState(bugun());
  const [son, setSon] = useState(bugun());
  const e = ekip || ekipler[0]?.ad || '';
  const t = useMemo(() => tutanakHazirla(arizalar.data || [], kurum.data, e, bas, son, f => [yer(f), f.tesisKod].filter(Boolean).join(' · ')), [arizalar.data, kurum.data, e, bas, son]);
  const kalan = zimmetListesi(kurum.data, e);
  const ac = () => { const w = window.open('', '_blank'); if (!w) return; w.document.write(tutanakHtml(t)); w.document.close(); };
  return (
    <Pencere acik={acik} kapat={kapat} baslik="Malzeme ve hurda tutanağı" ikon={<FileText size={18} />}
      alt={<><Dugme onClick={kapat}>Kapat</Dugme><Dugme tur="ana" ikon={<FileText />} disabled={!e} onClick={ac}>Tutanağı aç</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
        <Alan etiket="Ekip">{id => <Secim id={id} value={e} onChange={x => setEkip(x.target.value)}>{ekipler.map(x => <option key={x.ad}>{x.ad}</option>)}</Secim>}</Alan>
        <div className="alan-izgara">
          <Alan etiket="Başlangıç">{id => <Giris id={id} type="date" value={bas} max={son} onChange={x => setBas(x.target.value)} />}</Alan>
          <Alan etiket="Bitiş">{id => <Giris id={id} type="date" value={son} min={bas} onChange={x => setSon(x.target.value)} />}</Alan>
        </div>
        <Serit>{e}: bu aralıkta <b>{t.kullanilan.length}</b> kalem kullanılan malzeme, <b>{t.hurda.length}</b> kalem sökülen hurda{t.zimmetHurda.length ? `, ${t.zimmetHurda.length} kalem zimmetten hurdaya ayrılan` : ''}.</Serit>
        {kalan.length > 0 && <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--fg-3)' }}>Ekibin üzerinde hâlâ {kalan.length} kalem zimmetli malzeme var. Kullanılmayanı ambara geri almak için “Hareket gir › Zimmet iadesi” kullanın.</p>}
        <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>Tutanak yeni sekmede açılır; yazdırıp ekip şefi ve ambar sorumlusu imzalar.</p>
      </div>
    </Pencere>
  );
}
