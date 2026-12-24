// Ekranda gösterilen anlık durum (2B kesit ve 3B maket aynı veriyi kullanır) ve ondan çıkan uyarılar.
import { VANALAR, vanaAcik, yuzde, type Akis, type Ayar, type Durum, type Olaylar, type VanaId } from './model';

export interface Canli {
  t: number; durdu: boolean; pompa: boolean; elektrik: boolean; pompaAriza: boolean; rfAriza: boolean; rf: boolean; patlak: boolean; kacak: boolean;
  /** doluluk % */ top: number; d2: number; d1: number; d3: number;
  /** m³/h */ qKaynak: number; qPompa: number; qD2: number; q21: number; q23: number; koy1: number; koy3: number; tahliye: number;
  /** vana açık mı */ vana: Record<VanaId, boolean>;
}
export function canliDurum(d: Durum, x: Akis, a: Ayar, o: Olaylar, durdu: boolean): Canli {
  const d2 = yuzde(d.d2, a.depoM3);
  return { t: d.t, durdu, pompa: d.pompa, elektrik: !o.enerjiKesik, pompaAriza: o.pompaAriza, rfAriza: o.rfAriza, rf: !o.rfAriza && d2 >= a.pompaDurYuzde, patlak: o.terfiPatlak, kacak: o.sebekeKacak,
    top: yuzde(d.top, a.toplamaM3), d2, d1: yuzde(d.d1, a.depoM3), d3: yuzde(d.d3, a.depoM3), qKaynak: x.qKaynak, qPompa: x.qPompa, qD2: x.qD2, q21: x.q21, q23: x.q23, koy1: x.koy1, koy3: x.koy3, tahliye: x.tahliye ?? 0,
    vana: Object.fromEntries(VANALAR.map(v => [v.id, vanaAcik(o, v.id)])) as Record<VanaId, boolean> };
}
export interface Uyari { ton: 'tehlike' | 'uyari'; metin: string }
export function uyarilar(c: Canli, a: Ayar): Uyari[] {
  const u: Uyari[] = [];
  if (!c.elektrik) u.push({ ton: 'tehlike', metin: 'Elektrik yok: pompa duruyor, köy depodaki suyu kullanıyor.' });
  if (c.pompaAriza) u.push({ ton: 'tehlike', metin: 'Pompa arızada: su basılamıyor.' });
  if (c.patlak) u.push({ ton: 'tehlike', metin: 'Terfi hattı patladı: basılan suyun çoğu DEP-0002’ye ulaşmıyor.' });
  if (c.kacak) u.push({ ton: 'uyari', metin: 'DEP-0001 şebekesinde kaçak var.' });
  if (c.rfAriza) u.push({ ton: 'uyari', metin: `RF sinyali yok: depo dolarsa pompayı ${a.yedekDurdurDk} dk sonra depo PLC’si durdurur.` });
  if (c.vana && !c.vana.pompaCikis) u.push({ ton: 'tehlike', metin: 'Pompa çıkış vanası kapalı: pompa çalışamaz, depolara su basılmıyor.' });
  if (c.vana && !c.vana.d2Giris) u.push({ ton: 'tehlike', metin: 'DEP-0002 giriş vanası kapalı: pompa çalışamaz, depolara su basılmıyor.' });
  for (const [k, ad] of [['d1', 'DEP-0001'], ['d3', 'DEP-0003']] as const) {
    if (c.vana && !c.vana[k === 'd1' ? 'd2Cikis1' : 'd2Cikis3']) u.push({ ton: 'uyari', metin: `DEP-0002’nin ${ad} çıkış vanası kapalı: ${ad} su almıyor.` });
    if (c.vana && !c.vana[`${k}Giris`]) u.push({ ton: 'uyari', metin: `${ad} giriş vanası kapalı: depo DEP-0002’den su almıyor.` });
    if (c.vana && !c.vana[`${k}Cikis`]) u.push({ ton: 'tehlike', metin: `${ad} köy çıkış vanası kapalı: bu depodan köye su gitmiyor.` });
  }
  for (const [k, ad] of [['d2', 'DEP-0002'], ['d1', 'DEP-0001'], ['d3', 'DEP-0003']] as const) if (c.vana?.[`${k}Tahliye`]) u.push({ ton: 'uyari', metin: `${ad} dip tahliye vanası açık: depo boşaltılıyor.` });
  if (c.top <= a.toplamaDurYuzde + 10) u.push({ ton: 'uyari', metin: `Biriktirme deposunda su az (%${Math.round(c.top)}): pompa kuru çalışmaya karşı durdurulur.` });
  for (const [ad, v] of [['DEP-0002', c.d2], ['DEP-0001', c.d1], ['DEP-0003', c.d3]] as const) {
    if (v < 7) u.push({ ton: 'tehlike', metin: `${ad} boş: köye su gitmiyor olabilir.` });
    else if (v < 25) u.push({ ton: 'uyari', metin: `${ad} azaldı (%${Math.round(v)}).` });
  }
  return u;
}
