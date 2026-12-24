// Ölçüm noktaları ve saha profili. Program cihazı değil noktayı tanır: cihaz değişince geçmiş kopmaz.
import { useState } from 'react';
import { Replace, ListChecks } from 'lucide-react';
import { Pencere, useBildir } from '@/ui/katman';
import { Alan, Dugme, Giris, Rozet, Secim, Serit } from '@/ui/temel';
import { useOturum } from '@/data/oturum';
import { tarih } from '@/lib/bicim';
import { DisaAktarDugmesi } from '@/ui/rapor';
import { PROFIL, SAHA_PROFILI, SAHA_PROFILI_SURUM } from './profil';
import { useNoktaKaydet } from './veri';
import type { IzlemeVeri, OlcumNoktasi } from './tipler';

const yetkili = (rol?: string) => ['yonetici', 'mudur', 'muhendis', 'operator'].includes(rol || '');
export function NoktaBolumu({ v }: { v: IzlemeVeri }) {
  const [ist, setIst] = useState<number>(v.istasyonlar[0]?.id ?? 0);
  const [degis, setDegis] = useState<OlcumNoktasi | null>(null);
  const [profil, setProfil] = useState(false);
  const { kullanici } = useOturum();
  const N = v.noktalar.filter(n => n.istasyonId === ist);
  return (
    <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-4)' }}>
      <Serit>Her ölçüm noktası (ör. "kuyu çıkış debisi") cihazdan bağımsız kayıtlıdır. Sensör, PLC veya router değişince yalnız cihaz bilgisi güncellenir; geçmiş veri aynı noktada sürer. Kaçak hesabı, buraya girilen <b>katalog doğruluğunu</b> kullanır; boşsa kaçak hesaplanmaz.</Serit>
      <div style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap' }}>
        <Secim value={ist} onChange={e => setIst(Number(e.target.value))} aria-label="Tesis">{v.istasyonlar.map(i => <option key={i.id} value={i.id}>{i.koy} · {i.kuyuKod} / {i.depoKod}</option>)}</Secim>
        <Dugme ikon={<ListChecks />} onClick={() => setProfil(true)}>Saha profili (PLC kanal listesi)</Dugme>
      </div>
      <div className="liste-sade">{N.map(n => (
        <div key={n.id} className="liste-sade__oge">
          <span style={{ flex: 1 }}><b>{PROFIL[n.kanal]?.ad || n.kanal}</b> <small className="mono">{n.kanal}</small>
            <small>{n.markaModel}{n.seriNo ? ` · seri ${n.seriNo}` : ''} · doğruluk {n.dogruluk == null ? 'girilmedi' : `%${(n.dogruluk * 100).toLocaleString('tr-TR')}`} · aralık {n.olcumAlt ?? '?'}–{n.olcumUst ?? '?'} {PROFIL[n.kanal]?.birim || ''}{n.kalibrasyon ? ` · kalibrasyon ${tarih(n.kalibrasyon)}` : ''}{n.gecmis.length ? ` · ${n.gecmis.length} değişim` : ''}</small></span>
          {n.dogruluk == null && PROFIL[n.kanal]?.buyukluk === 'debi' && <Rozet ton="uyari">Doğruluk eksik</Rozet>}
          {yetkili(kullanici?.rol) && <Dugme boy="kucuk" ikon={<Replace />} onClick={() => setDegis(n)}>Cihazı değiştir</Dugme>}
        </div>))}</div>
      {degis && <CihazDegistir n={degis} kapat={() => setDegis(null)} />}
      <Pencere acik={profil} kapat={() => setProfil(false)} baslik={`Saha profili (${SAHA_PROFILI_SURUM})`} genis alt={<DisaAktarDugmesi rapor={() => ({ baslik: 'Saha profili: standart kanal listesi', altBaslik: SAHA_PROFILI_SURUM, dosya: 'saha-profili', tablolar: [{ sutunlar: [{ ad: 'Kanal' }, { ad: 'Ad' }, { ad: 'Birim' }, { ad: 'Yer' }, { ad: 'Açıklama' }], satirlar: SAHA_PROFILI.map(k => [k.kanal, k.ad, k.birim, k.yer, k.aciklama]) }] })} />}>
        <p style={{ fontSize: 'var(--fs-sm)' }}>Hangi marka PLC kullanılırsa kullanılsın, ölçümler bu adlarla ve birimlerle gönderilir. PLC'yi programlayan firmaya bu liste verilir.</p>
        <div style={{ overflowX: 'auto' }}><table className="tablo"><thead><tr><th>Kanal</th><th>Ad</th><th>Birim</th><th>Yer</th></tr></thead><tbody>{SAHA_PROFILI.map(k => <tr key={k.kanal} title={k.aciklama}><td className="mono">{k.kanal}</td><td>{k.ad}</td><td>{k.birim || (k.ikili ? '0 / 1' : '')}</td><td>{k.yer}</td></tr>)}</tbody></table></div>
      </Pencere>
    </div>
  );
}
function CihazDegistir({ n, kapat }: { n: OlcumNoktasi; kapat: () => void }) {
  const kaydet = useNoktaKaydet(); const bildir = useBildir(); const { kullanici } = useOturum();
  const [f, setF] = useState({ markaModel: '', seriNo: '', dogruluk: '', alt: String(n.olcumAlt ?? ''), ust: String(n.olcumUst ?? ''), kalibrasyon: '', gelenKanal: n.gelenKanal || '', not: '' });
  const [calisiyor, setCalisiyor] = useState(false);
  const sayiOku = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));
  const yap = async () => {
    setCalisiyor(true);
    const d = sayiOku(f.dogruluk);
    const r = await kaydet(n, { markaModel: f.markaModel.trim(), seriNo: f.seriNo.trim(), dogruluk: d == null ? null : d / 100, olcumAlt: sayiOku(f.alt), olcumUst: sayiOku(f.ust), kalibrasyon: f.kalibrasyon || null, gelenKanal: f.gelenKanal.trim() || undefined }, kullanici?.ad || '', f.not.trim());
    setCalisiyor(false);
    if (r.ok) { bildir({ ton: 'ok', metin: 'Cihaz değişimi kaydedildi; geçmiş veri aynı noktada sürüyor.' }); kapat(); } else bildir({ ton: r.salt ? 'uyari' : 'tehlike', baslik: 'Kaydedilmedi', metin: r.err });
  };
  const s = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Pencere acik kapat={kapat} baslik={`${PROFIL[n.kanal]?.ad || n.kanal}: cihazı değiştir`} alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={calisiyor} disabled={!f.markaModel.trim()} onClick={yap}>Kaydet</Dugme></>}>
      <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--fg-3)' }}>Şu anki: {n.markaModel}{n.seriNo ? `, seri ${n.seriNo}` : ''}. Değerleri yeni cihazın kataloğundan girin; tahmin girmeyin.</p>
      <Alan etiket="Marka ve model">{id => <Giris id={id} value={f.markaModel} onChange={s('markaModel')} />}</Alan>
      <Alan etiket="Seri numarası">{id => <Giris id={id} value={f.seriNo} onChange={s('seriNo')} />}</Alan>
      <Alan etiket="Katalog doğruluğu" birim="% (okunan değerin)" ipucu="Debimetrelerde kaçak hesabı bunu kullanır. Katalogda yoksa boş bırakın.">{id => <Giris id={id} inputMode="decimal" value={f.dogruluk} onChange={s('dogruluk')} />}</Alan>
      <div style={{ display: 'flex', gap: 'var(--s-3)' }}><Alan etiket="Ölçüm alt sınırı" birim={PROFIL[n.kanal]?.birim}>{id => <Giris id={id} inputMode="decimal" value={f.alt} onChange={s('alt')} />}</Alan><Alan etiket="Ölçüm üst sınırı" birim={PROFIL[n.kanal]?.birim}>{id => <Giris id={id} inputMode="decimal" value={f.ust} onChange={s('ust')} />}</Alan></div>
      <Alan etiket="Kalibrasyon tarihi">{id => <Giris id={id} type="date" value={f.kalibrasyon} onChange={s('kalibrasyon')} />}</Alan>
      <Alan etiket="Cihazın gönderdiği kanal adı" ipucu={`Yeni PLC "${n.kanal}" yerine başka bir ad gönderiyorsa yazın; program onu bu noktaya eşler.`}>{id => <Giris id={id} value={f.gelenKanal} onChange={s('gelenKanal')} placeholder={n.kanal} />}</Alan>
      <Alan etiket="Not">{id => <Giris id={id} value={f.not} onChange={s('not')} placeholder="Örn. eski konverter yıldırımdan arızalandı" />}</Alan>
    </Pencere>
  );
}
