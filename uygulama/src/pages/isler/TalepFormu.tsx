// Yeni talep: telefonla (çağrı), SMS, WhatsApp, Telegram, dilekçe ya da şahsen gelen istek; ya da bildirim formundan gelen başvurunun talebe alınması.
// Kimden, hangi kanaldan, hangi tipte geldiği kaydedilir. Kişisel bilgi KVKK onayıyla tutulur; isterse kişiye bilgi mesajı gider.
import { useMemo, useState } from 'react';
import { Inbox, ShieldCheck, MessageSquareText } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Alan, Cip, Dugme, Giris, Metin, Secim, Serit, Bolumlu } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { ILCELER } from '@/ortak/tesis';
import { bosTalep, mesajAyarOku, talepKontrol, telNormal, type TalepFormu } from '@/ortak/talep';
import { kvkkMetni, kvkkOku } from '@/ortak/ayarlar';
import { MESAJ_KANAL, ONCELIK, TALEP_KANAL, TALEP_KONU, TALEP_SIFAT, TALEP_TIP, type Oncelik } from '@/lib/sabitler';
import type { Basvuru } from '@/lib/tipler';
import { DISTRICTS, VILLAGES } from '@kok/kirsehir-data.js';

const MESAJLASMA = ['whatsapp', 'telegram', 'sms'];
export function TalepPenceresi({ kapat, basvuru }: { kapat: () => void; basvuru?: Basvuru }) {
  const kurum = useVeri('kurum');
  const [g, setG] = useState<TalepFormu>(() => basvuru ? {
    ...bosTalep(), ad: basvuru.ad, tel: basvuru.tel || '', sifat: basvuru.sifat === 'muhtar' ? 'muhtar' : 'vatandas', kanal: basvuru.kanal || (/telegram/i.test(basvuru.konu) ? 'telegram' : 'web'),
    ilce: ILCELER.includes(basvuru.ilce) ? basvuru.ilce : 'Merkez', koy: basvuru.koy, konu: TALEP_KONU.includes(basvuru.konu) ? basvuru.konu : 'Diğer',
    aciklama: basvuru.aciklama + (basvuru.konu && !TALEP_KONU.includes(basvuru.konu) ? ` (${basvuru.konu})` : ''), kvkkOnay: true, takip: basvuru.takip,
    nokta: basvuru.lat != null && basvuru.lon != null ? { lat: basvuru.lat, lon: basvuru.lon } : null, mesajIzni: !!basvuru.tel
  } : bosTalep());
  const [hata, setHata] = useState('');
  const kvkk = useMemo(kvkkOku, []);
  const ayar = mesajAyarOku(kurum.data?.modul as Record<string, unknown> | undefined);
  const mesajVar = ayar.alindi || ayar.basladi || ayar.bitti;
  const { kullanici } = useOturum();
  const kb = useKayitBildir();
  const d = (y: Partial<TalepFormu>) => { setG(x => ({ ...x, ...y })); setHata(''); };
  const koyler = useMemo(() => { const il = DISTRICTS.find(x => x.name === g.ilce); return il ? VILLAGES[il.id] || [] : []; }, [g.ilce]);
  // Muhtar rehberinde kayıtlı numara yazılınca köy ve ad kendiliğinden dolar
  const muhtar = useMemo(() => { const n = telNormal(g.tel); return n.length === 10 ? (kurum.data?.muhtar || []).find(m => telNormal(m.tel) === n) : undefined; }, [g.tel, kurum.data]);
  const telDegis = (tel: string) => {
    const n = telNormal(tel); const m = n.length === 10 ? (kurum.data?.muhtar || []).find(x => telNormal(x.tel) === n) : undefined;
    d(m ? { tel, sifat: 'muhtar', ad: g.ad || m.ad, koy: m.koy, ilce: ILCELER.includes(m.ilce) ? m.ilce : g.ilce } : { tel });
  };
  const kanalDegis = (k: string) => d({ kanal: k, ...(MESAJLASMA.includes(k) ? { mesajKanal: k } : {}) });
  const yaz = useYaz((x: TalepFormu) => kaynak().talepEkle(x, kullanici?.ad || '', ayar), ['kurum']);
  const bsvYaz = useYaz((a: { id: number; no: string }) => kaynak().basvuruGuncelle(a.id, 'incelendi', '', a.no), ['basvurular']);
  const kaydet = async () => {
    const h = talepKontrol(g, kvkk.onayZorunlu); if (h) return setHata(h);
    try {
      const t = await yaz.mutateAsync(g) as { no?: string; mesajlar?: unknown[] };
      if (basvuru && t?.no) await bsvYaz.mutateAsync({ id: basvuru.id, no: t.no }).catch(() => {});
      kb.basari(`${t?.no || 'Talep'} kaydedildi: ${g.konu} · ${g.koy}.${t?.mesajlar?.length ? ' Talep sahibine “alındı” mesajı hazırlandı.' : ''}`); kapat();
    } catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik kapat={kapat} baslik={basvuru ? `Başvuruyu talebe al · ${basvuru.takip}` : 'Yeni talep'} ikon={<Inbox size={18} />} genis
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yaz.isPending} onClick={kaydet}>Talebi kaydet</Dugme></>}>
      <form onSubmit={e => { e.preventDefault(); kaydet(); }} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <div className="izgara izgara--2">
          <Alan etiket={<><span className="adim-no">1</span>Nereden geldi?</>}>{id => <Secim id={id} value={g.kanal} onChange={e => kanalDegis(e.target.value)}>{Object.entries(TALEP_KANAL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Secim>}</Alan>
          <Alan etiket="Talep tipi">{id => <Secim id={id} value={g.tip} onChange={e => d({ tip: e.target.value })}>{Object.entries(TALEP_TIP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Secim>}</Alan>
        </div>
        <div className="alan"><span className="alan__etiket"><span className="adim-no">2</span>Kim bildirdi?</span>
          <div className="cip-izgara">{Object.entries(TALEP_SIFAT).map(([k, v]) => <Cip key={k} basili={g.sifat === k} degis={() => d({ sifat: k })}>{v}</Cip>)}</div></div>
        <div className="izgara izgara--2">
          <Alan etiket="Telefon" ipucu={muhtar ? `Rehberde: ${muhtar.ad}, ${muhtar.koy} muhtarı` : 'Geri dönüş ve bilgi mesajı için.'}>{id => <Giris id={id} type="tel" inputMode="tel" value={g.tel} onChange={e => telDegis(e.target.value)} autoComplete="off" placeholder="0532 123 45 67" />}</Alan>
          <Alan etiket="Ad soyad">{id => <Giris id={id} autoFocus={!basvuru} value={g.ad} onChange={e => d({ ad: e.target.value })} autoComplete="off" />}</Alan>
        </div>
        <div className="izgara izgara--2">
          <Alan etiket={<><span className="adim-no">3</span>İlçe</>}>{id => <Secim id={id} value={g.ilce} onChange={e => d({ ilce: e.target.value, koy: '' })}>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>}</Alan>
          <Alan etiket="Köy / yerleşim" ipucu="Yazmaya başlayın, listeden seçin.">{id => <><Giris id={id} list="talep-koyler" value={g.koy} onChange={e => d({ koy: e.target.value })} autoComplete="off" /><datalist id="talep-koyler">{koyler.map(k => <option key={k[0]} value={k[0]} />)}</datalist></>}</Alan>
        </div>
        <div className="alan"><span className="alan__etiket"><span className="adim-no">4</span>Konu</span>
          <div className="cip-izgara">{TALEP_KONU.map(k => <Cip key={k} basili={g.konu === k} degis={() => d({ konu: k })}>{k}</Cip>)}</div></div>
        <Alan etiket="Ne istiyor?" ipucu="Bir iki cümle yeterli.">{id => <Metin id={id} rows={3} value={g.aciklama} onChange={e => d({ aciklama: e.target.value })} placeholder="ör. Üç gündür su gelmiyor, depo boş olabilir" />}</Alan>
        <Alan etiket="Ne kadar acil?">{() => <Bolumlu etiket="Öncelik" deger={g.oncelik as Oncelik} degis={(v: Oncelik) => d({ oncelik: v })} secenek={(Object.keys(ONCELIK) as Oncelik[]).map(k => ({ id: k, ad: k }))} />}</Alan>
        {mesajVar && <div className="talep-mesaj-izni">
          <label className="onay-kutu">
            <input type="checkbox" checked={g.mesajIzni && !!telNormal(g.tel)} onChange={e => d({ mesajIzni: e.target.checked })} disabled={!telNormal(g.tel)} />
            <span><b><MessageSquareText size={15} aria-hidden /> Talep sahibine bilgi mesajı gitsin</b>
              <small>{telNormal(g.tel) ? [ayar.alindi && 'talep alınınca', ayar.basladi && 'işe başlanınca', ayar.bitti && 'iş bitince'].filter(Boolean).join(', ') + ' mesaj gider.' : 'Önce telefonu yazın.'}</small></span>
          </label>
          {g.mesajIzni && !!telNormal(g.tel) && <Bolumlu etiket="Mesaj kanalı" deger={g.mesajKanal} degis={v => d({ mesajKanal: v })} secenek={Object.entries(MESAJ_KANAL).map(([k, a]) => ({ id: k, ad: a }))} />}
        </div>}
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
