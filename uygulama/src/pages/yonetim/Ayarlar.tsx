// Yönetim › Kurum ayarları (modüller, KVKK) ve kişiye özel yetkiler
import { useState } from 'react';
import { ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Alan, Anahtar, Bolumlu, Dugme, Giris, Serit } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { MODULLER, modulAcik, modulDegistir, kvkkMetni, kvkkOku, kvkkYaz, type KvkkAyar } from '@/ortak/ayarlar';
import { ISTISNA_DISI, ROL_AD, ROL_SAYFA, YETKI, type SayfaYetki } from '@/lib/sabitler';
import { SAYFALAR } from '@/layout/menu';
import type { Kullanici } from '@/lib/tipler';

export function KurumAyarlari() {
  const kurum = useVeri('kurum');
  const { yetki } = useOturum();
  const yonetici = yetki('admin');
  const kb = useKayitBildir();
  const modul = kurum.data?.modul || {};
  const yaz = useYaz((a: { id: string; ac: boolean }) => kaynak().kurumDegistir<never>('modul', m => modulDegistir(m as unknown as Record<string, boolean>, a.id, a.ac) as never, { ne: a.ac ? 'Modül açıldı' : 'Modül kapatıldı', detay: MODULLER.find(x => x.id === a.id)?.ad || a.id, kapsam: 'Modüller' }), ['kurum']);
  const [bekleyen, setBekleyen] = useState<Record<string, boolean>>({});
  const [kv, setKv] = useState<KvkkAyar>(kvkkOku);
  const [kvDegisti, setKvDegisti] = useState(false);
  const kd = (y: Partial<KvkkAyar>) => { setKv(x => ({ ...x, ...y })); setKvDegisti(true); };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-5)' }}>
      <section className="kart">
        <div className="kart__ust"><SlidersHorizontal size={18} aria-hidden /><h2 className="kart__baslik">Modüller</h2></div>
        <div className="kart__govde" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
          <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Kurumun kullanmadığı bölümü kapatın; menüden kalkar. Girilmiş kayıtlar silinmez, açınca yerinde bulunur. Ayar bütün cihazlarda geçerlidir.</p>
          {!yonetici && <Serit ton="bilgi">Modülleri yalnız yönetici açıp kapatır.</Serit>}
          {MODULLER.map(m => (
            <div key={m.id} style={{ paddingLeft: m.bagli ? 'var(--s-5)' : 0, opacity: m.bagli && !modulAcik(modul, m.bagli) ? .6 : 1 }}>
              <Anahtar acik={bekleyen[m.id] ?? modulAcik(modul, m.id)} etiket={m.ad} aciklama={m.aciklama} degis={async v => {
                if (!yonetici) return;
                setBekleyen(b => ({ ...b, [m.id]: v })); // anahtar hemen döner; sunucu reddederse geri alınır
                try { await yaz.mutateAsync({ id: m.id, ac: v }); kb.basari(`${m.ad} ${v ? 'açıldı' : 'kapatıldı'}.${v ? '' : ' Kayıtlar silinmedi.'}`); } catch (e) { kb.hata(e); }
                finally { setBekleyen(b => { const y = { ...b }; delete y[m.id]; return y; }); }
              }} />
            </div>))}
        </div>
      </section>
      <section className="kart">
        <div className="kart__ust"><ShieldCheck size={18} aria-hidden /><h2 className="kart__baslik">KVKK bilgilendirmesi</h2></div>
        <div className="kart__govde" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
          <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Talep alınırken bildiren kişiye söylenecek metin. Bu ayar bu cihazda saklanır (eski programdaki gibi).</p>
          <div className="izgara izgara--2">
            <Alan etiket="Kurum adı">{id => <Giris id={id} value={kv.kurum} onChange={e => kd({ kurum: e.target.value })} />}</Alan>
            <Alan etiket="Başvuru için irtibat" ipucu="Telefon ya da e-posta. İsteğe bağlı.">{id => <Giris id={id} value={kv.irtibat} onChange={e => kd({ irtibat: e.target.value })} />}</Alan>
          </div>
          <Anahtar acik={kv.onayZorunlu} degis={v => kd({ onayZorunlu: v })} etiket="Talep alırken bilgilendirme kutusu zorunlu" aciklama="Açıkken kutu işaretlenmeden talep kaydedilmez." />
          <div className="onay-kutu" style={{ cursor: 'default' }}><span><b>Söylenecek metin</b><small>{kvkkMetni(kv)}</small></span></div>
          <div><Dugme tur="ana" disabled={!kvDegisti} onClick={() => { kvkkYaz(kv); setKvDegisti(false); kb.basari('KVKK ayarı kaydedildi.'); }}>Kaydet</Dugme></div>
        </div>
      </section>
    </div>
  );
}

// Sayfa yetki kimlikleri (eski programla aynı) ve görünen adları
const SAYFA_KIMLIK = [...new Map(SAYFALAR.map(s => [s.yetki, s])).values()].map(s => ({ id: s.yetki, ad: SAYFALAR.filter(x => x.yetki === s.yetki).map(x => x.ad).join(', ') }));
const SAYFA_LISTE = [...SAYFA_KIMLIK, ...[{ id: 'talep', ad: 'Talepler' }].filter(x => !SAYFA_KIMLIK.some(y => y.id === x.id))];
type Uc = 'rol' | 'acik' | 'kapali';

export function YetkiPenceresi({ u, kapat }: { u: Kullanici; kapat: () => void }) {
  const [sayfa, setSayfa] = useState<Record<string, string>>({ ...(u.sayfalar || {}) });
  const [ist, setIst] = useState<Record<string, boolean>>(() => Object.fromEntries(Object.entries(u.istisna || {}).filter(([, v]) => typeof v === 'boolean')) as Record<string, boolean>);
  const kb = useKayitBildir();
  const yaz = useYaz((_: null) => kaynak().yetkiKaydet(u.dbId, sayfa, ist), ['kullanicilar']);
  const rolSayfa = (id: string): SayfaYetki => ROL_SAYFA[u.rol]?.[id] || 'tam';
  const durum = (k: string): Uc => (ist[k] === undefined ? 'rol' : ist[k] ? 'acik' : 'kapali');
  const setDurum = (k: string, v: Uc) => setIst(x => { const y = { ...x }; if (v === 'rol') delete y[k]; else y[k] = v === 'acik'; return y; });
  const yetkiler = Object.entries(YETKI).filter(([k]) => !ISTISNA_DISI.includes(k));
  const kaydet = async () => { try { await yaz.mutateAsync(null); kb.basari(`${u.ad} için yetkiler kaydedildi. Bir sonraki girişinde geçerli olur.`); kapat(); } catch (e) { kb.hata(e); } };
  return (
    <Pencere acik kapat={kapat} baslik={`${u.ad} · kişiye özel yetkiler`} ikon={<ShieldCheck size={18} />} genis
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme>{u.rol !== 'yonetici' && <Dugme tur="ana" yukleniyor={yaz.isPending} onClick={kaydet}>Yetkileri kaydet</Dugme>}</>}>
      {u.rol === 'yonetici' ? <Serit ton="bilgi">Yönetici rolünün yetkileri kısıtlanamaz.</Serit> : <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-5)' }}>
        <Serit ton="bilgi">Varsayılan, {ROL_AD[u.rol]} rolünün yetkileridir. Yalnız farklı olmasını istediğiniz satırı değiştirin.</Serit>
        <div className="form-bolum"><h3>Sayfalar</h3>
          <div className="yetki-izgara">{SAYFA_LISTE.map(s => (
            <div key={s.id} className="yetki-satir"><span><b>{s.ad}</b>{!sayfa[s.id] && <small>Rolüne göre: {({ tam: 'tam', gor: 'yalnız görür', yok: 'kapalı' } as const)[rolSayfa(s.id)]}</small>}</span>
              <Bolumlu etiket={`${s.ad} sayfası`} deger={(sayfa[s.id] || 'rol') as 'rol' | SayfaYetki} degis={v => setSayfa(x => { const y = { ...x }; if (v === 'rol') delete y[s.id]; else y[s.id] = v; return y; })}
                secenek={[{ id: 'rol', ad: 'Rolüne göre' }, { id: 'tam', ad: 'Tam' }, { id: 'gor', ad: 'Görür' }, { id: 'yok', ad: 'Kapalı' }]} /></div>))}</div>
        </div>
        <div className="form-bolum"><h3>İşlemler</h3>
          <div className="yetki-izgara">{yetkiler.map(([k, y]) => (
            <div key={k} className="yetki-satir"><span><b>{y.ad}</b>{durum(k) === 'rol' && <small>Rolüne göre: {y.roller.includes(u.rol) ? 'açık' : 'kapalı'}</small>}</span>
              <Bolumlu etiket={y.ad} deger={durum(k)} degis={v => setDurum(k, v)} secenek={[{ id: 'rol', ad: 'Rolüne göre' }, { id: 'acik', ad: 'Açık' }, { id: 'kapali', ad: 'Kapalı' }]} /></div>))}</div>
        </div>
      </div>}
    </Pencere>
  );
}
