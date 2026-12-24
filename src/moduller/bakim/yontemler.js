  bakimPeriyot(t) { return t === 'kuyu' ? 6 : 12; }
  bakimDurum(a) {
    // Yeni arayüz 'yyyy-aa-gg', bu program 'gg.aa.yyyy' yazar: ikisi de okunur
    const ham = String(a.d.bakim || ''), iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(ham);
    const p = iso ? [iso[3], iso[2], iso[1]] : ham.split('.');
    const per = this.bakimPeriyot(a.type);
    if (p.length !== 3) return { gecikme: null, gun: null, label: 'Bakım kaydı yok', sev: 2, sort: -1 };
    const son = new Date(+p[2], +p[1] - 1, +p[0]);
    const hedef = new Date(son.getFullYear(), son.getMonth() + per, son.getDate());
    const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
    const gun = Math.round((hedef - bugun) / 86400000);
    return {
      gun,
      label: gun < 0 ? `${-gun} gün gecikti` : (gun <= 30 ? `${gun} gün kaldı` : `${gun} gün kaldı`),
      sev: gun < 0 ? 2 : (gun <= 30 ? 1 : 0),
      son: p.join('.'), hedef: `${String(hedef.getDate()).padStart(2, '0')}.${String(hedef.getMonth() + 1).padStart(2, '0')}.${hedef.getFullYear()}`,
      sort: gun
    };
  }
  // Yapılan bakımlar tesisin saha notlarında 'BAKIM gg.aa.yyyy — iş · …' biçiminde durur. Liste her yenilemede
  // sunucudaki notlardan (ve gönderilmeyi bekleyenlerden) kurulur: bakım hangi cihazda girilirse girilsin
  // tesisin kartında görünür. kimlik: { tesisDbId: programdaki kayıt kimliği }
  bakimGecmisi(notlar, bekleyen, kimlik) {
    const hepsi = [
      ...(bekleyen || []).map(x => ({ tesis_id: x.dbId, metin: x.metin, yazildi: new Date(x.t || Date.now()).toISOString(), yazan: 'gönderilecek' })),
      ...(notlar || [])
    ];
    const cikti = {};
    for (const r of hepsi) {
      const metin = String(r.metin || ''), id = kimlik[r.tesis_id];
      if (!id || !metin.startsWith('BAKIM ')) continue;
      const [ilk, ...ek] = metin.slice(6).split(' · ');
      const [gun, ...is] = ilk.split(' — ');
      const mal = ek[0] && ek[0].startsWith('Malzeme: ') ? ek.shift().slice(9) : '';
      (cikti[id] = cikti[id] || []).push({ tarih: gun.trim(), is: is.join(' — '), malzeme: mal, notu: ek.join(' · '), kim: r.yazan || '—', sunucu: true });
    }
    const sira = t => String(t).split('.').reverse().join('');
    for (const id in cikti) cikti[id].sort((a, b) => sira(b.tarih).localeCompare(sira(a.tarih)));
    return cikti;
  }
