// Ambar hareketi: önce ne yapılacağı (karo), sonra malzeme, yer ve miktar. Ekibe verme müdür onaylı istekle yürür.
import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Undo2, Wrench, Trash2, LogOut, Package } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Alan, Dugme, Giris, Metin, Secim, Serit } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { HAREKET_ACIKLAMA, HAREKET_AD, HAREKET_YETKI, hareketKontrol, stokOzeti, type AmbarIslem, type HareketFormu, type HareketTur, type Siparis } from '@/ortak/ambar';

const TURLER: { id: HareketTur; ad: string; ikon: typeof Package }[] = [
  { id: 'giris', ad: 'Ambara mal girdi', ikon: ArrowDownLeft }, { id: 'zimmet', ad: 'Ekibe malzeme ver', ikon: ArrowUpRight },
  { id: 'sarf', ad: 'Sahada kullanıldı', ikon: Wrench }, { id: 'iade', ad: 'Ekip geri getirdi', ikon: Undo2 },
  { id: 'hurda', ad: 'Hurdaya ayır', ikon: Trash2 }, { id: 'cikis', ad: 'Ambardan çıkış', ikon: LogOut }
];
export const izinliTurler = (yetki: (k: string) => boolean) => TURLER.filter(t => (t.id === 'zimmet' ? yetki('stokSiparis') || yetki('stokZimmet') : yetki(HAREKET_YETKI[t.id]))).map(t => t.id);

export function HareketPenceresi({ kapat, baslangic }: { kapat: () => void; baslangic?: Partial<HareketFormu> }) {
  const kurum = useVeri('kurum');
  const { yetki, kullanici } = useOturum();
  const kb = useKayitBildir();
  const izinli = izinliTurler(yetki);
  const [g, setG] = useState<HareketFormu>({ tur: (baslangic?.tur && izinli.includes(baslangic.tur) ? baslangic.tur : izinli[0]) || 'giris', malzeme: '', ambar: '', ekip: kullanici?.ekip || '', adet: '', not: '', ...baslangic });
  const [hata, setHata] = useState('');
  const d = (y: Partial<HareketFormu>) => { setG(x => ({ ...x, ...y })); setHata(''); };
  const stok = useMemo(() => stokOzeti(kurum.data), [kurum.data]);
  const ambarlar = useMemo(() => [...new Set([...Object.keys(kurum.data?.ambar?.stok || {}), ...stok.flatMap(s => Object.keys(s.ambarlar))])], [kurum.data, stok]);
  const ekipler = (kurum.data?.ekip || []).map(e => e.ad);
  const m = stok.find(s => s.ad === g.malzeme);
  const zim = (kurum.data?.ambar?.zimmet || {}) as Record<string, Record<string, number>>;
  const ambarGerek = !['sarf', 'hurda'].includes(g.tur), ekipGerek = g.tur !== 'giris' && g.tur !== 'cikis';
  const istekMi = g.tur === 'zimmet' && !g.istekId;
  const hareket = useYaz((i: AmbarIslem[]) => kaynak().ambarHareket(i), ['kurum'], i => ({ is: { tur: 'ambar', arg: i }, aciklama: `${HAREKET_AD[i[0].tur]} · ${i[0].malzeme} × ${i[0].adet}` }));
  const istek = useYaz((s: Siparis) => kaynak().kurumDegistir<Siparis>('siparis', l => [...l, s], { ne: 'Malzeme çıkış isteği açıldı', detay: `${s.malzeme} × ${s.adet} → ${s.ekip}`, kapsam: s.ekip || '' }), ['kurum']);
  const kaydet = async () => {
    const r = hareketKontrol(kurum.data, g);
    if (typeof r === 'string') return setHata(r);
    try {
      if (istekMi) {
        const onayli = yetki('stokSiparisOnay'); const simdi = new Date().toISOString();
        await istek.mutateAsync({ id: 's' + Date.now().toString(36), tur: 'zimmet', malzeme: r.malzeme, adet: r.adet, birim: r.birim, ekip: r.ekip, ambar: r.ambar, not: r.not, ekleyen: kullanici?.ad || '', damga: simdi, durum: onayli ? 'onayli' : 'istek', ...(onayli ? { onaylayan: kullanici?.ad || '', onayDamga: simdi } : {}) });
        kb.basari(onayli ? `${r.malzeme} isteği onaylı açıldı. “İstekler”den ekibe teslim edebilirsiniz.` : `${r.malzeme} için istek açıldı; müdür onaylayınca ekibe teslim edilebilir.`);
      } else {
        const sonuc = await hareket.mutateAsync([r]);
        kb.basari(`${HAREKET_AD[r.tur]}: ${r.malzeme} × ${r.adet} ${r.birim}`, sonuc);
      }
      kapat();
    } catch (e) { kb.hata(e); }
  };
  const bilgi = !m ? '' : g.tur === 'giris' ? `${g.ambar || 'Seçili ambar'}da şu an ${m.ambarlar[g.ambar] || 0} ${m.birim} var.`
    : ['iade', 'sarf', 'hurda'].includes(g.tur) ? (g.ekip ? `${g.ekip} zimmetinde ${Number(zim[g.ekip]?.[m.ad]) || 0} ${m.birim} var.` : '')
    : g.ambar ? `${g.ambar}da ${m.ambarlar[g.ambar] || 0} ${m.birim} var.` : '';
  return (
    <Pencere acik kapat={kapat} baslik={g.istekId ? 'Ekibe teslim et' : 'Ambar hareketi'} ikon={<Package size={18} />}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={hareket.isPending || istek.isPending} onClick={kaydet}>{istekMi ? 'İstek aç' : 'Kaydet'}</Dugme></>}>
      <form onSubmit={e => { e.preventDefault(); kaydet(); }} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        {!g.istekId && <div className="alan"><span className="alan__etiket"><span className="adim-no">1</span>Ne oldu?</span>
          <div className="secim-karolar" role="radiogroup" aria-label="Hareket türü">{TURLER.filter(t => izinli.includes(t.id)).map(t => (
            <button key={t.id} type="button" role="radio" aria-checked={g.tur === t.id} className="secim-karo" onClick={() => d({ tur: t.id })}><t.ikon aria-hidden /><span>{t.ad}</span></button>))}</div>
          <span className="alan__ipucu">{HAREKET_ACIKLAMA[g.tur]}</span>
        </div>}
        <Alan etiket={<><span className="adim-no">2</span>Malzeme</>}>{id => <Secim id={id} value={g.malzeme} disabled={!!g.istekId} onChange={e => d({ malzeme: e.target.value })}><option value="">Seçin…</option>{stok.map(s => <option key={s.ad} value={s.ad}>{s.ad} ({s.toplam} {s.birim} ambarda)</option>)}</Secim>}</Alan>
        <div className="izgara izgara--2">
          {ambarGerek && <Alan etiket="Ambar">{id => <Secim id={id} value={g.ambar} disabled={!!g.istekId} onChange={e => d({ ambar: e.target.value })}><option value="">Seçin…</option>{ambarlar.map(a => <option key={a}>{a}</option>)}</Secim>}</Alan>}
          {ekipGerek && <Alan etiket="Ekip">{id => <Secim id={id} value={g.ekip} disabled={!!g.istekId} onChange={e => d({ ekip: e.target.value })}><option value="">Seçin…</option>{ekipler.map(a => <option key={a}>{a}</option>)}</Secim>}</Alan>}
        </div>
        <Alan etiket={<><span className="adim-no">3</span>Miktar</>} birim={m?.birim} ipucu={bilgi || undefined}>{id => <Giris id={id} inputMode="decimal" value={g.adet} disabled={!!g.istekId} onChange={e => d({ adet: e.target.value })} placeholder="0" />}</Alan>
        <Alan etiket="Not" ipucu="İsteğe bağlı. Örneğin fatura no ya da hangi iş için.">{id => <Metin id={id} rows={2} value={g.not} onChange={e => d({ not: e.target.value })} />}</Alan>
        {istekMi && <Serit>Ekibe malzeme vermek için önce istek açılır. {yetki('stokSiparisOnay') ? 'Siz onay yetkilisi olduğunuz için istek onaylı açılır.' : 'Müdür onaylayınca “İstekler”den ekibe teslim edilir.'}</Serit>}
        {hata && <Serit ton="tehlike">{hata}</Serit>}
        <button type="submit" hidden />
      </form>
    </Pencere>
  );
}
