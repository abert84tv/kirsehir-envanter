// Oturum: giriş, çıkış, internetsiz açılış, kip (canlı/deneme), yetki denetimi.
// Şifre hiçbir yere yazılmaz. Oturum sunucunun verdiği anahtarla sürer (eski programla ortak).
import { createContext, useRef, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as S from '@/lib/sunucu';
import { kipOku, kipYaz, type Kip } from '@/lib/kip';
import type { Kullanici } from '@/lib/tipler';
import { ESKI_SAYFA_ANAHTARI, ISTISNA_DISI, ROL_SAYFA, YETKI, type Rol, type SayfaYetki } from '@/lib/sabitler';
import { istemci, onbellekSahibi, onbellekTemizle, onbellekYukle } from './sorgular';
import { kuyrukSahibiAyarla } from './kuyruk';
import { fotoKuyrukYenile } from './fotoKuyruk';
import { denemeTemizle } from './kaynak';

const PROFIL_KEY = 'ks2-profil'; // yalnız ad/rol — internetsiz açılış için; şifre YOK
const KULLANICI_KEY = 'ks2-son-kullanici';
type Durum = 'yukleniyor' | 'giris' | 'acik';
interface OturumDeger {
  durum: Durum; kullanici: Kullanici | null; kip: Kip; cevrimdisiAcildi: boolean; sonKullanici: string;
  girisYap(ad: string, sifre: string, hatirla: boolean): Promise<string | null>;
  denemeyeGir(rol?: Rol): Promise<void>;
  cikisYap(): Promise<void>;
  yetki(k: keyof typeof YETKI | string): boolean;
  sayfa(id: string): SayfaYetki;
  ilkSifre(yeni: string): Promise<string | null>;
}
const Bag = createContext<OturumDeger | null>(null);
export const useOturum = () => { const v = useContext(Bag); if (!v) throw new Error('Oturum yok'); return v; };

const DENEME_KULLANICI = (rol: Rol): Kullanici => (rol === 'muhtar'
  ? { dbId: 0, kullaniciAd: 'deneme-muhtar', ad: 'DENEME Muhtar Ali Kaya', rol, unvan: 'Eşrefli muhtarı', tel: '0532 000 00 01', bolge: 'Eşrefli / Akpınar', ekip: null, ilkGiris: false }
  : { dbId: 0, kullaniciAd: 'deneme', ad: 'Deneme Kullanıcısı', rol, unvan: 'Deneme kipi', tel: '', bolge: '', ekip: rol === 'sef' ? 'Merkez Ekibi' : null, ilkGiris: false });

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [durum, setDurum] = useState<Durum>('yukleniyor');
  const [kullanici, setKullanici] = useState<Kullanici | null>(null);
  const [kip, setKip] = useState<Kip>(kipOku());
  const [cevrimdisiAcildi, setCevrimdisi] = useState(false);
  // Bekleyen kayıtlar kişiye özel (bkz. kuyruk.ts)
  kuyrukSahibiAyarla(kullanici?.kullaniciAd); fotoKuyrukYenile();
  const sonKullanici = (() => { try { return localStorage.getItem(KULLANICI_KEY) || ''; } catch { return ''; } })();

  useEffect(() => {
    let iptal = false;
    (async () => {
      await onbellekYukle();
      if (kipOku() === 'deneme') {
        const rol = (localStorage.getItem('ks2-deneme-rol') as Rol) || 'mudur';
        if (!iptal) { setKullanici(DENEME_KULLANICI(rol)); setDurum('acik'); }
        return;
      }
      if (!S.tokenOku()) { if (!iptal) setDurum('giris'); return; }
      const r = await Promise.race([S.oturumAc(), new Promise<{ ok: false; cevrimdisi: true; err: string }>(res => setTimeout(() => res({ ok: false, cevrimdisi: true, err: '' }), 7000))]);
      if (iptal) return;
      if (r.ok) { await onbellekSahibi(r.data.kullaniciAd); setKullanici(r.data); localStorage.setItem(PROFIL_KEY, JSON.stringify(r.data)); setDurum('acik'); return; }
      if (r.cevrimdisi) {
        try { const p = JSON.parse(localStorage.getItem(PROFIL_KEY) || 'null'); if (p) { setKullanici(p); setCevrimdisi(true); setDurum('acik'); return; } } catch { /* bozuk */ }
      }
      setDurum('giris');
    })();
    return () => { iptal = true; };
  }, []);

  const girisYap = useCallback(async (ad: string, sifre: string, hatirla: boolean) => {
    const cihaz = matchMedia('(max-width: 899px)').matches ? 'Telefon (yeni arayüz)' : 'Bilgisayar (yeni arayüz)';
    const r = await S.giris(ad.trim().toLowerCase(), sifre, cihaz);
    if (!r.ok) return r.cevrimdisi ? 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.' : r.err;
    if (r.data.ilkGiris) { bekleyenRef.current = { k: r.data, hatirla }; return 'ILK_GIRIS'; }
    try { hatirla ? localStorage.setItem(KULLANICI_KEY, r.data.kullaniciAd) : localStorage.removeItem(KULLANICI_KEY); localStorage.setItem(PROFIL_KEY, JSON.stringify(r.data)); } catch { /* yok */ }
    kipYaz('canli'); setKip('canli');
    await onbellekSahibi(r.data.kullaniciAd);
    setKullanici(r.data); setCevrimdisi(false); setDurum('acik');
    return null;
  }, []);
  // İlk girişte kişi kendi şifresini belirler; ardından oturum açılır.
  const bekleyenRef = useRef<{ k: Kullanici; hatirla: boolean } | null>(null);
  const ilkSifre = useCallback(async (yeni: string) => {
    const b = bekleyenRef.current; if (!b) return 'Oturum süresi doldu; yeniden giriş yapın.';
    if (yeni.length < 6) return 'Yeni şifre en az 6 karakter olmalı.';
    const r = await S.sifreDegistir(yeni);
    if (!r.ok) return r.salt ? 'Bu önizleme salt okunur; ilk şifrenizi eski ekrandan belirleyin.' : r.err;
    const k = { ...b.k, ilkGiris: false };
    try { b.hatirla ? localStorage.setItem(KULLANICI_KEY, k.kullaniciAd) : localStorage.removeItem(KULLANICI_KEY); localStorage.setItem(PROFIL_KEY, JSON.stringify(k)); } catch { /* yok */ }
    kipYaz('canli'); setKip('canli'); await onbellekSahibi(k.kullaniciAd); setKullanici(k); setCevrimdisi(false); setDurum('acik'); bekleyenRef.current = null;
    return null;
  }, []);
  const denemeyeGir = useCallback(async (rol: Rol = 'mudur') => {
    // Örnek veri yoksa (ilk kez ya da temizlendiyse) baştan üretilecek: eski örnek önbelleği gösterilmesin
    const yeniBaslangic = !localStorage.getItem('ks2-deneme-veri');
    kipYaz('deneme'); setKip('deneme'); localStorage.setItem('ks2-deneme-rol', rol);
    if (yeniBaslangic) await onbellekTemizle('deneme');
    // Rol değişince önbellekteki liste hemen gösterilir ama örnek verinin son hâli yeniden okunur
    // (önceki rolde yapılan son işlem önbelleğe yazılmadan rol değiştiyse eski durum görünmesin)
    istemci.clear(); await onbellekYukle(); void istemci.invalidateQueries();
    setKullanici(DENEME_KULLANICI(rol)); setDurum('acik');
  }, []);
  const cikisYap = useCallback(async () => {
    if (kipOku() === 'deneme') { kipYaz('canli'); setKip('canli'); denemeTemizle(); }
    else { await S.cikis(); localStorage.removeItem(PROFIL_KEY); }
    await onbellekTemizle();
    setKullanici(null); setDurum('giris');
  }, []);
  const yetki = useCallback((k: string) => {
    const u = kullanici; if (!u) return false;
    const rolVar = (YETKI[k]?.roller || []).includes(u.rol);
    if (ISTISNA_DISI.includes(k)) return rolVar;
    const ist = u.istisna?.[k];
    if (u.rol === 'yonetici') return rolVar || ist === true;
    return ist == null ? rolVar : !!ist;
  }, [kullanici]);
  const sayfa = useCallback((id: string): SayfaYetki => {
    const u = kullanici; if (!u) return 'yok';
    const kisi = (u.sayfalar?.[id] ?? (ESKI_SAYFA_ANAHTARI[id] ? u.sayfalar?.[ESKI_SAYFA_ANAHTARI[id]] : undefined)) as SayfaYetki | undefined;
    return kisi || ROL_SAYFA[u.rol]?.[id] || 'tam';
  }, [kullanici]);
  const deger = useMemo(() => ({ durum, kullanici, kip, cevrimdisiAcildi, sonKullanici, girisYap, ilkSifre, denemeyeGir, cikisYap, yetki, sayfa }),
    [durum, kullanici, kip, cevrimdisiAcildi, sonKullanici, girisYap, ilkSifre, denemeyeGir, cikisYap, yetki, sayfa]);
  return <Bag.Provider value={deger}>{children}</Bag.Provider>;
}
