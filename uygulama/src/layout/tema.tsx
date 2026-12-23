import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
export type Tema = 'sistem' | 'acik' | 'koyu';
const Bag = createContext<{ tema: Tema; setTema: (t: Tema) => void; koyu: boolean }>({ tema: 'sistem', setTema: () => {}, koyu: false });
export const useTema = () => useContext(Bag);
export function TemaSaglayici({ children }: { children: ReactNode }) {
  const [tema, setTemaS] = useState<Tema>(() => (localStorage.getItem('ks2-tema') as Tema) || 'sistem');
  const [sistemKoyu, setSK] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => { const m = matchMedia('(prefers-color-scheme: dark)'); const f = () => setSK(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const koyu = tema === 'koyu' || (tema === 'sistem' && sistemKoyu);
  useEffect(() => {
    document.documentElement.dataset.theme = koyu ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', koyu ? '#121924' : '#ffffff');
  }, [koyu]);
  const setTema = (t: Tema) => { localStorage.setItem('ks2-tema', t); setTemaS(t); };
  return <Bag.Provider value={{ tema, setTema, koyu }}>{children}</Bag.Provider>;
}
