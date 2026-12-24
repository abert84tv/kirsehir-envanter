// Rapor grafiklerini dışa aktarım için resme çizer (Excel dışındaki çıktılarda ve JPEG'de kullanılır). Ekrandaki grafiklerle aynı renk sırası.
import { SERI_RENK, type RaporGrafik } from './rapor';

const YAZI = '#1f2328', IKINCIL = '#5b636e', IZGARA = '#e3e6ea', ZEMIN = '#ffffff';
const FONT = '"Inter Variable", "Segoe UI", Roboto, Arial, sans-serif';
const sayiYaz = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: Math.abs(v) < 10 && !Number.isInteger(v) ? 1 : 0 });
function guzelUst(m: number) { if (m <= 0) return 1; const us = Math.pow(10, Math.floor(Math.log10(m))); const k = m / us; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 5 ? 5 : 10) * us; }
function kisalt(ctx: CanvasRenderingContext2D, s: string, en: number) { if (ctx.measureText(s).width <= en) return s; let t = s; while (t.length > 1 && ctx.measureText(t + '…').width > en) t = t.slice(0, -1); return t + '…'; }
function yuvarlakDik(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
}

export function grafikCiz(g: RaporGrafik, en = 960, boy = 400, olcek = 2): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = en * olcek; c.height = boy * olcek;
  const ctx = c.getContext('2d')!; ctx.scale(olcek, olcek);
  ctx.fillStyle = ZEMIN; ctx.fillRect(0, 0, en, boy);
  ctx.fillStyle = YAZI; ctx.font = `600 16px ${FONT}`; ctx.textBaseline = 'alphabetic'; ctx.fillText(g.baslik, 16, 26);
  const seri = g.seriler.length > 1;
  // Açıklama (iki ya da daha çok dizi)
  let ustBos = 44;
  if (seri && g.tur !== 'halka') {
    let x = 16; ctx.font = `13px ${FONT}`;
    g.seriler.forEach((s, i) => { ctx.fillStyle = SERI_RENK[i % 8]; ctx.fillRect(x, 38, 12, 12); ctx.fillStyle = IKINCIL; ctx.fillText(s.ad, x + 17, 49); x += ctx.measureText(s.ad).width + 36; });
    ustBos = 64;
  }
  const bos = !g.etiketler.length || g.seriler.every(s => s.degerler.every(v => !v));
  if (bos) { ctx.fillStyle = IKINCIL; ctx.font = `14px ${FONT}`; ctx.fillText('Bu aralıkta kayıt yok.', 16, boy / 2); return c; }

  if (g.tur === 'halka') {
    const d = g.etiketler.map((e, i) => [e, g.seriler[0].degerler[i] || 0] as const).filter(x => x[1] > 0);
    const top = d.reduce((a, x) => a + x[1], 0);
    const cx = 170, cy = ustBos + (boy - ustBos) / 2 - 6, r = Math.min(130, (boy - ustBos) / 2 - 12), ic = r * 0.62;
    let a = -Math.PI / 2;
    d.forEach(([, v], i) => { const s = (v / top) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a, a + s); ctx.closePath(); ctx.fillStyle = SERI_RENK[i % 8]; ctx.fill(); ctx.strokeStyle = ZEMIN; ctx.lineWidth = 2; ctx.stroke(); a += s; });
    ctx.beginPath(); ctx.arc(cx, cy, ic, 0, Math.PI * 2); ctx.fillStyle = ZEMIN; ctx.fill();
    ctx.fillStyle = YAZI; ctx.textAlign = 'center'; ctx.font = `700 26px ${FONT}`; ctx.fillText(sayiYaz(top), cx, cy + 6); ctx.font = `12px ${FONT}`; ctx.fillStyle = IKINCIL; ctx.fillText('toplam', cx, cy + 24); ctx.textAlign = 'left';
    let y = ustBos + 14; ctx.font = `14px ${FONT}`;
    d.forEach(([e, v], i) => {
      if (y > boy - 10) return;
      ctx.fillStyle = SERI_RENK[i % 8]; ctx.fillRect(340, y - 11, 12, 12);
      ctx.fillStyle = YAZI; ctx.fillText(kisalt(ctx, e, en - 520), 360, y);
      ctx.textAlign = 'right'; ctx.fillText(sayiYaz(v) + (g.birim || ''), en - 90, y); ctx.fillStyle = IKINCIL; ctx.fillText(`%${Math.round((v / top) * 100)}`, en - 24, y); ctx.textAlign = 'left';
      y += 26;
    });
    return c;
  }

  if (g.tur === 'yatay') {
    const d = g.etiketler.map((e, i) => [e, g.seriler[0].degerler[i] || 0] as const);
    const max = guzelUst(Math.max(...d.map(x => x[1])));
    const solE = 230, sagE = 70, satir = Math.min(30, (boy - ustBos - 10) / d.length);
    ctx.font = `13px ${FONT}`;
    d.forEach(([e, v], i) => {
      const y = ustBos + i * satir; const w = ((en - solE - sagE - 16) * v) / max;
      ctx.fillStyle = YAZI; ctx.textAlign = 'right'; ctx.fillText(kisalt(ctx, e, solE - 24), solE - 10, y + satir * 0.62); ctx.textAlign = 'left';
      ctx.fillStyle = '#f0f2f4'; ctx.fillRect(solE, y + satir * 0.2, en - solE - sagE - 16, satir * 0.6);
      ctx.fillStyle = SERI_RENK[0]; ctx.fillRect(solE, y + satir * 0.2, Math.max(w, v ? 2 : 0), satir * 0.6);
      ctx.fillStyle = YAZI; ctx.fillText(sayiYaz(v) + (g.birim || ''), solE + Math.max(w, 0) + 8, y + satir * 0.62);
    });
    return c;
  }

  // Dikey eksenli grafikler: cubuk, yigin, cizgi
  const sol = 56, sag = 16, alt = 40, ust = ustBos + 6;
  const n = g.etiketler.length; const W = en - sol - sag, H = boy - ust - alt;
  const yigin = g.tur === 'yigin';
  const enBuyuk = yigin ? Math.max(...g.etiketler.map((_, i) => g.seriler.reduce((a, s) => a + (s.degerler[i] || 0), 0))) : Math.max(...g.seriler.flatMap(s => s.degerler));
  const lo = g.tur === 'cizgi' && g.taban != null ? g.taban : 0; const max = lo ? lo + guzelUst(enBuyuk - lo) : guzelUst(enBuyuk);
  ctx.font = `12px ${FONT}`; ctx.strokeStyle = IZGARA; ctx.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const v = lo + ((max - lo) * k) / 4, y = ust + H - (H * k) / 4; ctx.beginPath(); ctx.moveTo(sol, y + .5); ctx.lineTo(en - sag, y + .5); ctx.stroke(); ctx.fillStyle = IKINCIL; ctx.textAlign = 'right'; ctx.fillText(sayiYaz(v), sol - 8, y + 4); }
  ctx.textAlign = 'center';
  const adim = Math.max(1, Math.ceil(n / 14));
  g.etiketler.forEach((e, i) => { if (i % adim) return; const x = sol + (W * (i + .5)) / n; ctx.fillStyle = IKINCIL; ctx.fillText(kisalt(ctx, e, (W / n) * adim - 4), x, ust + H + 18); });
  ctx.textAlign = 'left';
  const yX = (v: number) => ust + H - (H * (v - lo)) / (max - lo);
  if (g.tur === 'cizgi') {
    g.seriler.forEach((s, si) => {
      ctx.strokeStyle = SERI_RENK[si % 8]; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath();
      s.degerler.forEach((v, i) => { const x = sol + (W * (i + .5)) / n; if (i) ctx.lineTo(x, yX(v)); else ctx.moveTo(x, yX(v)); }); ctx.stroke();
      if (n <= 40) s.degerler.forEach((v, i) => { const x = sol + (W * (i + .5)) / n; ctx.beginPath(); ctx.arc(x, yX(v), 3.5, 0, Math.PI * 2); ctx.fillStyle = ZEMIN; ctx.fill(); ctx.stroke(); });
    });
    return c;
  }
  const grup = W / n, ic = Math.min(grup * .72, 56);
  g.etiketler.forEach((_, i) => {
    const x0 = sol + grup * i + (grup - ic) / 2;
    if (yigin) {
      let taban = 0;
      g.seriler.forEach((s, si) => { const v = s.degerler[i] || 0; if (!v) return; const y1 = yX(taban + v), y0 = yX(taban); ctx.fillStyle = SERI_RENK[si % 8]; ctx.fillRect(x0, y1 + 1, ic, Math.max(0, y0 - y1 - 2)); taban += v; });
    } else {
      const k = g.seriler.length, cw = ic / k;
      g.seriler.forEach((s, si) => { const v = s.degerler[i] || 0; if (!v) return; ctx.fillStyle = SERI_RENK[si % 8]; yuvarlakDik(ctx, x0 + si * cw + (k > 1 ? 1 : 0), yX(v), cw - (k > 1 ? 2 : 0), ust + H - yX(v), 4); });
      if (!seri && n <= 16) { const v = g.seriler[0].degerler[i] || 0; if (v) { ctx.fillStyle = YAZI; ctx.textAlign = 'center'; ctx.fillText(sayiYaz(v), x0 + ic / 2, yX(v) - 6); ctx.textAlign = 'left'; } }
    }
  });
  return c;
}

export const grafikPng = (g: RaporGrafik, en?: number, boy?: number) => grafikCiz(g, en, boy).toDataURL('image/png');
