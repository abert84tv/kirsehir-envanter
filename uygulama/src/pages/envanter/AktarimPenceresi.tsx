// Toplu tesis aktarımı: dosya seç ya da yapıştır → önizle → yalnız yeni kayıtları ekle
import { useMemo, useRef, useState } from 'react';
import { Upload, FileDown, CheckCircle2, XCircle } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Dugme, Metin, Rozet, Serit, TurIsaret } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { ORNEK_CSV, aktarimHazirla, csvCoz } from '@/ortak/aktarim';
import type { Tesis } from '@/lib/tipler';

export function AktarimPenceresi({ kapat }: { kapat: () => void }) {
  const tesisler = useVeri('tesisler');
  const [metin, setMetin] = useState('');
  const [ilerleme, setIlerleme] = useState<{ tamam: number; hata: string[] } | null>(null);
  const dosya = useRef<HTMLInputElement>(null);
  const kb = useKayitBildir();
  const hazir = useMemo(() => aktarimHazirla(csvCoz(metin), tesisler.data || []), [metin, tesisler.data]);
  const gecerli = hazir.satirlar.filter(s => s.tesis);
  const hatali = hazir.satirlar.filter(s => s.hata);
  const yaz = useYaz(async (l: Tesis[]) => {
    const hata: string[] = []; let tamam = 0;
    for (const t of l) { const r = await kaynak().tesisKaydet(t); if (r.ok) tamam++; else hata.push(`${t.kod}: ${r.err}`); setIlerleme({ tamam, hata: [...hata] }); }
    return { ok: true as const, data: { tamam, hata } };
  }, ['tesisler']);
  const aktar = async () => {
    setIlerleme({ tamam: 0, hata: [] });
    try { const r = await yaz.mutateAsync(gecerli.map(s => s.tesis!)) as { tamam: number; hata: string[] }; if (!r.hata.length) { kb.basari(`${r.tamam} tesis eklendi.`); kapat(); } } catch (e) { kb.hata(e); }
  };
  const oku = (f: File) => { const r = new FileReader(); r.onload = () => setMetin(String(r.result || '')); r.readAsText(f, 'utf-8'); };
  const ornek = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + ORNEK_CSV], { type: 'text/csv;charset=utf-8' })); a.download = 'tesis-aktarim-ornegi.csv'; a.click(); };
  return (
    <Pencere acik kapat={kapat} baslik="Toplu tesis aktarımı" ikon={<Upload size={18} />} genis
      alt={<><Dugme onClick={kapat}>{ilerleme && !yaz.isPending ? 'Kapat' : 'Vazgeç'}</Dugme><Dugme tur="ana" disabled={!gecerli.length || !!ilerleme} yukleniyor={yaz.isPending} onClick={aktar}>{gecerli.length ? `${gecerli.length} tesisi ekle` : 'Tesis ekle'}</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <Serit ton="bilgi">Excel’de sütun başlıkları <b>tur, kod, ilce, koy, enlem, boylam, yil, not</b> olsun. Kod boşsa sıradaki kod verilir. Var olan kayıtlar <b>değiştirilmez</b>, yalnız yeni tesisler eklenir.</Serit>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Dugme ikon={<Upload />} onClick={() => dosya.current?.click()}>CSV dosyası seç</Dugme>
          <Dugme tur="sade" ikon={<FileDown />} onClick={ornek}>Örnek dosyayı indir</Dugme>
          <input ref={dosya} type="file" accept=".csv,.txt,text/csv" hidden onChange={e => { const f = e.target.files?.[0]; if (f) oku(f); e.target.value = ''; }} />
        </div>
        <Metin rows={5} value={metin} onChange={e => { setMetin(e.target.value); setIlerleme(null); }} aria-label="Aktarılacak satırlar" placeholder={'Ya da Excel’den satırları kopyalayıp buraya yapıştırın (başlık satırıyla birlikte).\n' + ORNEK_CSV} className="mono" style={{ fontSize: 12 }} />
        {metin.trim() && hazir.eksikBaslik.length > 0 && <Serit ton="tehlike">İlk satırda şu başlıklar bulunamadı: {hazir.eksikBaslik.join(', ')}.</Serit>}
        {hazir.satirlar.length > 0 && <>
          <div style={{ display: 'flex', gap: 8 }}><Rozet ton="ok">{gecerli.length} eklenecek</Rozet>{hatali.length > 0 && <Rozet ton="tehlike">{hatali.length} satır atlanacak</Rozet>}</div>
          <div className="liste-sade" style={{ maxHeight: 260, overflow: 'auto' }}>{hazir.satirlar.slice(0, 200).map(s => (
            <div key={s.sira} className="liste-sade__oge">
              {s.tesis ? <TurIsaret tur={s.tesis.tur} /> : <XCircle size={18} color="var(--danger)" aria-hidden />}
              <span style={{ flex: 1 }}><b>{s.tesis ? `${s.tesis.kod} · ${s.tesis.koy} · ${s.tesis.ilce}` : `Satır ${s.sira}`}</b><small>{s.hata || s.uyari || (s.tesis?.lat != null ? 'Konumlu' : 'Konumsuz; sonra haritadan eklenebilir')}</small></span>
            </div>))}</div>
        </>}
        {ilerleme && <Serit ton={ilerleme.hata.length ? 'uyari' : 'ok'} ikon={<CheckCircle2 size={16} />}>{ilerleme.tamam} / {gecerli.length} tesis eklendi.{ilerleme.hata.length ? ` Eklenemeyen: ${ilerleme.hata.join('; ')}` : ''}</Serit>}
      </div>
    </Pencere>
  );
}
