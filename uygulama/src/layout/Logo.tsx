// Özgün işaret: su damlası içinde şimşek (su + elektrik tesisleri)
import { useId } from 'react';
export function Logo({ boy = 32 }: { boy?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={boy} height={boy} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2f86f6" /><stop offset="1" stopColor="#0d9488" /></linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${id})`} />
      <path d="M20 7.5c4.6 6 8.5 10.8 8.5 15.4A8.5 8.5 0 0 1 20 31.4a8.5 8.5 0 0 1-8.5-8.5C11.5 18.3 15.4 13.5 20 7.5Z" fill="#fff" fillOpacity=".95" />
      <path d="M21.4 15.6 16.9 23h3.3l-1.5 6 4.9-8.1h-3.4l1.2-5.3Z" fill="#1366d6" />
    </svg>
  );
}
