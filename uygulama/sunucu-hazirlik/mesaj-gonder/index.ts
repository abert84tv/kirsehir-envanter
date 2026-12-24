// UYGULANMADI / YAYINLANMADI. Kırşehir Envanter — "mesaj-gonder" sunucu işlevi (Supabase Edge Function).
// Talep kayıtlarındaki "kuyrukta" mesajları sağlayıcıyla gönderir, sonucu kayda yazar (gonderildi / hata).
// Sağlayıcı ayarı gizli değişkenlerden okunur (depoya yazılmaz):
//   SMS (Netgsm):           NETGSM_KULLANICI, NETGSM_SIFRE, NETGSM_BASLIK
//   WhatsApp Business API:  WA_TOKEN, WA_TELEFON_ID   (onaylı şablon adı: WA_SABLON, tek değişkenli metin)
//   Telegram:               kişinin sohbet kimliği gerekir; şimdilik SMS'e düşer.
// Sağlayıcı tanımlı değilse hiçbir şey göndermez, mesaj "kuyrukta" kalır.
Deno.serve(async () => {
  const url = Deno.env.get('SUPABASE_URL')!, servis = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const rest = (yol: string, init: RequestInit = {}) => fetch(`${url}/rest/v1/${yol}`, { ...init, headers: { apikey: servis, Authorization: `Bearer ${servis}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
  const r = await rest('kurum_veri?anahtar=eq.talep&select=veri,surum'); const [satir] = await r.json();
  const liste: any[] = Array.isArray(satir?.veri) ? satir.veri : [];
  const tel = (t: string) => '90' + String(t || '').replace(/\D/g, '').slice(-10);
  const sms = async (no: string, metin: string) => {
    const k = Deno.env.get('NETGSM_KULLANICI'), s = Deno.env.get('NETGSM_SIFRE'), b = Deno.env.get('NETGSM_BASLIK'); if (!k || !s || !b) return null;
    const y = await fetch('https://api.netgsm.com.tr/sms/send/get', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ usercode: k, password: s, gsmno: no, message: metin, msgheader: b, dil: 'TR' }) });
    const m = await y.text(); return /^(00|01|02)/.test(m.trim()) ? true : `Netgsm: ${m.slice(0, 60)}`;
  };
  const wa = async (no: string, metin: string) => {
    const tk = Deno.env.get('WA_TOKEN'), id = Deno.env.get('WA_TELEFON_ID'), sb = Deno.env.get('WA_SABLON'); if (!tk || !id || !sb) return null;
    const y = await fetch(`https://graph.facebook.com/v21.0/${id}/messages`, { method: 'POST', headers: { Authorization: `Bearer ${tk}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: no, type: 'template', template: { name: sb, language: { code: 'tr' }, components: [{ type: 'body', parameters: [{ type: 'text', text: metin }] }] } }) });
    return y.ok ? true : `WhatsApp: ${y.status}`;
  };
  let degisti = 0;
  for (const t of liste) for (const m of (t.mesajlar || [])) {
    if (m.durum !== 'kuyrukta') continue;
    const no = tel(m.tel || t.tel); let s = m.kanal === 'whatsapp' ? await wa(no, m.metin) : null;
    if (s === null) s = await sms(no, m.metin);
    if (s === null) continue; // sağlayıcı yok: kuyrukta kalır
    m.durum = s === true ? 'gonderildi' : 'hata'; if (s !== true) m.hata = s; m.gonderim = new Date().toISOString(); degisti++;
  }
  if (degisti) await rest(`kurum_veri?anahtar=eq.talep&surum=eq.${satir.surum}`, { method: 'PATCH', body: JSON.stringify({ veri: liste, surum: (satir.surum || 0) + 1 }) });
  return new Response(JSON.stringify({ ok: true, gonderilen: degisti }), { headers: { 'content-type': 'application/json' } });
});
