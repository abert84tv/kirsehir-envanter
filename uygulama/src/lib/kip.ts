// Çalışma kipi: 'canli' gerçek sunucu. 'deneme' (uydurma örnek veri) programdan kaldırıldı; yalnız otomatik testlerde açılır.
// Yazma: VITE_YAZMA=1 verilmedikçe SALT OKUNUR (geliştirme önizlemesi öyledir). Canlı derlemede .env.production açar (2026-12-24, kullanıcı kararıyla canlıya alındı).
export type Kip = 'canli' | 'deneme';
const KIP_KEY = 'ks2-kip';
export const YAZMA_DERLEME: boolean = import.meta.env.VITE_YAZMA === '1';
export const denemeVar = (): boolean => import.meta.env.MODE === 'test';

export function kipOku(): Kip {
  try { return denemeVar() && localStorage.getItem(KIP_KEY) === 'deneme' ? 'deneme' : 'canli'; } catch { return 'canli'; }
}
export function kipYaz(k: Kip) { try { localStorage.setItem(KIP_KEY, k); } catch { /* depolama kapalı */ } }
// Gerçek sunucuya yazma yalnız canlı derlemede açıktır; deneme kipi zaten sunucuya hiç gitmez.
export const yazmaAcik = () => YAZMA_DERLEME;
