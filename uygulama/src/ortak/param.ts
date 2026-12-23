import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
// Sayfa durumu adreste durur: süzgeçler ve seçili kayıt paylaşılabilir, geri tuşu doğru çalışır.
export function useParam(ad: string, varsayilan = ''): [string, (v: string) => void] {
  const [p, setP] = useSearchParams();
  const deger = p.get(ad) ?? varsayilan;
  const yaz = useCallback((v: string) => setP(x => { const y = new URLSearchParams(x); if (!v || v === varsayilan) y.delete(ad); else y.set(ad, v); return y; }, { replace: ad !== 'sec' }), [ad, varsayilan, setP]);
  return [deger, yaz];
}
