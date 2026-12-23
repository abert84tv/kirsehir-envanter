import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
// Sayfa durumu adreste durur: süzgeçler ve seçili kayıt paylaşılabilir, geri tuşu doğru çalışır.
// Aynı tıklamada birden çok değer değişirse (ör. seçimi kaldır + paneli aç) hepsi tek adres değişikliğinde birleştirilir;
// art arda iki ayrı yönlendirme bazen sayfanın eski adresle kalmasına yol açıyordu.
let bekleyen: { p: URLSearchParams; gecmis: boolean; uygula: (p: URLSearchParams, o: { replace: boolean }) => void } | null = null;
export function useParam(ad: string, varsayilan = ''): [string, (v: string) => void] {
  const [p, setP] = useSearchParams();
  const deger = p.get(ad) ?? varsayilan;
  const yaz = useCallback((v: string) => {
    if (!bekleyen) {
      bekleyen = { p: new URLSearchParams(window.location.search), gecmis: false, uygula: setP };
      queueMicrotask(() => { const b = bekleyen!; bekleyen = null; b.uygula(b.p, { replace: !b.gecmis }); });
    }
    if (!v || v === varsayilan) bekleyen.p.delete(ad); else bekleyen.p.set(ad, v);
    if (ad === 'sec') bekleyen.gecmis = true; // kayıt açıp kapatmak geçmişe yazılır (önceki davranış)
  }, [ad, varsayilan, setP]);
  return [deger, yaz];
}
