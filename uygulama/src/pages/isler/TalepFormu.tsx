// Yeni talep: telefonla, dilekçeyle ya da şahsen gelen istek. Kişisel bilgi KVKK onayıyla kaydedilir.
import { useMemo, useState } from 'react';
import { Inbox, ShieldCheck } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Alan, Cip, Dugme, Giris, Metin, Secim, Serit, Bolumlu } from '@/ui/temel';
import { useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { ILCELER } from '@/ortak/tesis';
import { bosTalep, talepKontrol, type TalepFormu } from '@/ortak/talep';
import { kvkkMetni, kvkkOku } from '@/ortak/ayarlar';
import { ONCELIK, TALEP_KANAL, TALEP_KONU, TALEP_SIFAT, type Oncelik } from '@/lib/sabitler';
import { DISTRICTS, VILLAGES } from '@kok/kirsehir-data.js';

export function TalepPenceresi({ kapat }: { kapat: () => void }) {
  const [g, setG] = useState<TalepFormu>(bosTalep());
  const [hata, setHata] = useState('');
  const kvkk = useMemo(kvkkOku, []);
  const { kullanici } = useOturum();
  const kb = useKayitBildir();
  const d = (y: Partial<TalepFormu>) => { setG(x => ({ ...x, ...y })); setHata(''); };
  const koyler = useMemo(() => { const il = DISTRICTS.find(x => x.name === g.ilce); return il ? VILLAGES[il.id] || [] : []; }, [g.ilce]);
  const yaz = useYaz((x: TalepFormu) => kaynak().talepEkle(x, kullanici?.ad || ''), ['kurum']);
  const kaydet = async () => {
    const h = talepKontrol(g, kvkk.onayZorunlu); if (h) return setHata(h);
    try { const t = await yaz.mutateAsync(g) as { no?: string }; kb.basari(`${t?.no || 'Talep'} kaydedildi: ${g.konu} · ${g.koy}.`); kapat(); } catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik kapat={kapat} baslik="Yeni talep" ikon={<Inbox size={18} />} genis
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yaz.isPending} onClick={kaydet}>Talebi kaydet</Dugme></>}>
      <form onSubmit={e => { e.preventDefault(); kaydet(); }} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <div className="alan"><span className="alan__etiket"><span className="adim-no">1</span>Kim bildirdi?</span>
          <div className="cip-izgara">{Object.entries(TALEP_SIFAT).map(([k, v]) => <Cip key={k} basili={g.sifat === k} degis={() => d({ sifat: k })}>{v}</Cip>)}</div></div>
        <div className="izgara izgara--2">
          <Alan etiket="Ad soyad">{id => <Giris id={id} autoFocus value={g.ad} onChange={e => d({ ad: e.target.value })} autoComplete="off" />}</Alan>
          <Alan etiket="Telefon" ipucu="İsteğe bağlı; geri dönüş için.">{id => <Giris id={id} type="tel" inputMode="tel" value={g.tel} onChange={e => d({ tel: e.target.value })} autoComplete="off" />}</Alan>
          <Alan etiket="Nasıl geldi?">{id => <Secim id={id} value={g.kanal} onChange={e => d({ kanal: e.target.value })}>{Object.entries(TALEP_KANAL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Secim>}</Alan>
        </div>
        <div className="izgara izgara--2">
          <Alan etiket={<><span className="adim-no">2</span>İlçe</>}>{id => <Secim id={id} value={g.ilce} onChange={e => d({ ilce: e.target.value, koy: '' })}>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>}</Alan>
          <Alan etiket="Köy / yerleşim" ipucu="Yazmaya başlayın, listeden seçin.">{id => <><Giris id={id} list="talep-koyler" value={g.koy} onChange={e => d({ koy: e.target.value })} autoComplete="off" /><datalist id="talep-koyler">{koyler.map(k => <option key={k} value={k} />)}</datalist></>}</Alan>
        </div>
        <div className="alan"><span className="alan__etiket"><span className="adim-no">3</span>Konu</span>
          <div className="cip-izgara">{TALEP_KONU.map(k => <Cip key={k} basili={g.konu === k} degis={() => d({ konu: k })}>{k}</Cip>)}</div></div>
        <Alan etiket="Ne istiyor?" ipucu="Bir iki cümle yeterli.">{id => <Metin id={id} rows={3} value={g.aciklama} onChange={e => d({ aciklama: e.target.value })} placeholder="ör. Üç gündür su gelmiyor, depo boş olabilir" />}</Alan>
        <Alan etiket="Ne kadar acil?">{() => <Bolumlu etiket="Öncelik" deger={g.oncelik as Oncelik} degis={(v: Oncelik) => d({ oncelik: v })} secenek={(Object.keys(ONCELIK) as Oncelik[]).map(k => ({ id: k, ad: k }))} />}</Alan>
        <label className="onay-kutu" data-hata={!!hata && !g.kvkkOnay || undefined}>
          <input type="checkbox" checked={g.kvkkOnay} onChange={e => d({ kvkkOnay: e.target.checked })} />
          <span><b><ShieldCheck size={15} aria-hidden /> KVKK bilgilendirmesi yapıldı{!kvkk.onayZorunlu && ' (isteğe bağlı)'}</b><small>Bildiren kişiye şu söylendi: “{kvkkMetni(kvkk)}”</small></span>
        </label>
        {hata && <Serit ton="tehlike">{hata}</Serit>}
        <button type="submit" hidden />
      </form>
    </Pencere>
  );
}
