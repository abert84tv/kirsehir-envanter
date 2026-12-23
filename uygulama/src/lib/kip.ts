// Çalışma kipi: 'canli' gerçek sunucu, 'deneme' yalnız bu tarayıcıda örnek veri.
// Yazma: bu sürüm önizlemede SALT OKUNUR derlenir (VITE_YAZMA=1 verilmedikçe). Canlıya alma kararı kullanıcınındır.
export type Kip = 'canli' | 'deneme';
const KIP_KEY = 'ks2-kip';
export const YAZMA_DERLEME: boolean = import.meta.env.VITE_YAZMA === '1';

export function kipOku(): Kip {
  try { return localStorage.getItem(KIP_KEY) === 'deneme' ? 'deneme' : 'canli'; } catch { return 'canli'; }
}
export function kipYaz(k: Kip) { try { localStorage.setItem(KIP_KEY, k); } catch { /* depolama kapalı */ } }
// Gerçek sunucuya yazma yalnız canlı derlemede açıktır; deneme kipi zaten sunucuya hiç gitmez.
export const yazmaAcik = () => YAZMA_DERLEME;
