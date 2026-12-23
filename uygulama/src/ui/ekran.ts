import { useSyncExternalStore } from 'react';
const mq = typeof window !== 'undefined' ? window.matchMedia('(max-width: 899px)') : null;
const abone = (f: () => void) => { mq?.addEventListener('change', f); return () => mq?.removeEventListener('change', f); };
// Telefon/bilgisayar ayrımı tek yerden: düzen CSS'te, davranış farkı (kart listesi, tam ekran ayrıntı) buradan.
export function useEkran() { const telefon = useSyncExternalStore(abone, () => !!mq?.matches, () => false); return { telefon }; }
