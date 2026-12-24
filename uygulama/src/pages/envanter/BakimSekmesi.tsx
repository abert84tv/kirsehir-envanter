// Tesis kartındaki bakım geçmişi ve yeni bakım kaydı. Kayıt saha notu olarak tutulur, son bakım tarihi tesise yazılır.
import { useState } from 'react';
import { Wrench } from 'lucide-react';
import type { Tesis } from '@/lib/tipler';
import { Alan, BosDurum, Dugme, Giris } from '@/ui/temel';
import { useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { iyimserNot, iyimserTesis } from '@/data/kuyruk';
import { useOturum } from '@/data/oturum';
import { useKayitBildir } from '@/ortak/kaydet';
import { bakimNotu, type bakimKayitlari } from '@/ortak/bakim';
import { isoTarih, tarih } from '@/lib/bicim';

const bugun = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

export function BakimSekmesi({ tesis: t, kayitlar, yazabilir }: { tesis: Tesis; kayitlar: ReturnType<typeof bakimKayitlari>; yazabilir: boolean }) {
  const { kullanici } = useOturum();
  const kb = useKayitBildir();
  const [gun, setGun] = useState(bugun);
  const [is, setIs] = useState('');
  const [malzeme, setMalzeme] = useState('');
  const notYaz = useYaz((m: string) => kaynak().notEkle(t.dbId!, m, kullanici?.ad || ''), ['notlar'], m => { const a = { tesisDbId: t.dbId!, metin: m, yazan: kullanici?.ad || '' }; return { is: { tur: 'not', arg: a }, aciklama: `${t.kod} bakım kaydı`, iyimser: iyimserNot(a) }; });
  const tesisYaz = useYaz((x: Tesis) => kaynak().tesisKaydet(x), ['tesisler'], x => ({ is: { tur: 'tesis', arg: x }, aciklama: `${x.kod} son bakım`, iyimser: iyimserTesis(x) }));
  const kaydet = async () => {
    if (!gun || !is.trim()) return;
    try {
      const d = await notYaz.mutateAsync(bakimNotu(gun, is, malzeme));
      // Geçmiş tarihli bir bakım sonradan girilirse “son bakım” geriye gitmez
      const son = isoTarih(t.d?.bakim)?.slice(0, 10);
      if (!son || gun >= son) await tesisYaz.mutateAsync({ ...t, d: { ...t.d, bakim: gun.split('-').reverse().join('.') } });
      setIs(''); setMalzeme(''); kb.basari('Bakım kaydedildi.', d);
    } catch (e) { kb.hata(e); }
  };
  return <>
    {yazabilir && <div className="not-yaz bakim-yaz">
      <Alan etiket="Bakım tarihi">{k => <Giris id={k} type="date" value={gun} max={bugun()} onChange={e => setGun(e.target.value)} />}</Alan>
      <Alan etiket="Yapılan iş">{k => <Giris id={k} value={is} onChange={e => setIs(e.target.value)} placeholder="ör. klor cihazı temizlendi" />}</Alan>
      <Alan etiket="Kullanılan malzeme (varsa)">{k => <Giris id={k} value={malzeme} onChange={e => setMalzeme(e.target.value)} />}</Alan>
      <Dugme tur="ana" boy="kucuk" ikon={<Wrench />} onClick={kaydet} disabled={!is.trim() || !gun} yukleniyor={notYaz.isPending || tesisYaz.isPending}>Bakımı kaydet</Dugme>
    </div>}
    {kayitlar.length ? <ol className="zaman-cizgisi">{kayitlar.map(k => <li key={k.id}><b>{k.is}</b><span>{tarih(k.tarih)}</span><p>{[k.ek, k.yazan].filter(Boolean).join(' · ')}</p></li>)}</ol>
      : <BosDurum ikon={<Wrench />} baslik="Bakım kaydı yok" aciklama="Bu tesiste yapılan bakımlar burada tarih sırasıyla görünür." />}
  </>;
}
