      bakimKayit: (() => {
        const f = s.bakimForm;
        const liste = (sel ? (s.bakimlar[sel.id] || []) : []);
        const yaz = (k, v) => this.setState({ bakimForm: { ...this.state.bakimForm, [k]: v } });
        return {
          on: !!f,
          yazabilir: !!sel && canWrite && this.yazabilir(sel),
          bos: liste.length === 0,
          periyot: sel ? this.bakimPeriyot(sel.type) + ' ayda bir' : '',
          durum: sel ? this.bakimDurum(sel).label : '',
          note: 'Yap\u0131lan bak\u0131m\u0131 buraya yaz\u0131n: tarih, ne yap\u0131ld\u0131\u011f\u0131, kullan\u0131lan malzeme. Kaydetti\u011finizde tesisin son bak\u0131m tarihi bu tarihe \u00e7ekilir ve Bak\u0131m takvimi yeniden hesaplan\u0131r. Foto\u011fraf\u0131 Foto sekmesinden eklersiniz.',
          liste: liste.map((b, i) => ({
            tarih: b.tarih, kim: b.kim, is: b.is,
            malzeme: b.malzeme || '\u2014', hasMalzeme: !!b.malzeme, silVar: !b.sunucu,
            sil: () => {
              this.setState(st => ({ bakimlar: { ...st.bakimlar, [sel.id]: (st.bakimlar[sel.id] || []).filter((_, k) => k !== i) } }));
              this.duyur(b.tarih + ' tarihli bak\u0131m kayd\u0131 silindi.', 4000);
            }
          })),
          tarih: f ? f.tarih : '', is: f ? f.is : '', malzeme: f ? f.malzeme : '', notu: f ? f.notu : '',
          onTarih: e => yaz('tarih', e.target.value),
          onIs: e => yaz('is', e.target.value),
          onMalzeme: e => yaz('malzeme', e.target.value),
          onNotu: e => yaz('notu', e.target.value),
          ac: () => {
            if (!sel) return;
            if (!this.yazabilir(sel)) return this.kilitUyar(sel);
            const d = new Date();
            const p = n => String(n).padStart(2, '0');
            this.setState({ bakimForm: { tarih: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, is: '', malzeme: '', notu: '' } });
          },
          iptal: () => this.setState({ bakimForm: null }),
          foto: () => this.fotoSec(true),
          kaydet: () => {
            const g = this.state.bakimForm;
            if (!sel || !g) return;
            if (!g.is.trim()) return this.say('Yap\u0131lan i\u015fi yaz\u0131n.');
            const p = String(g.tarih || '').split('-');
            const trTarih = p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : this.damga().slice(0, 10);
            const kayit = { tarih: trTarih, kim: me ? me.name : '\u2014', is: g.is.trim(), malzeme: (g.malzeme || '').trim(), notu: (g.notu || '').trim(), sunucu: !!sel.dbId };
            // Son bakım tarihi 'bekliyor' işaretlenip kuyruktan gider: çevrimdışıyken de kaybolmaz
            const yeni = { ...sel, d: { ...sel.d, bakim: trTarih }, ...(sel.dbId ? { sync: sel.sync === 'cakisma' ? 'cakisma' : 'pending' } : {}) };
            this.setState(st => ({
              bakimForm: null,
              bakimlar: { ...st.bakimlar, [sel.id]: [kayit, ...(st.bakimlar[sel.id] || [])] },
              assets: st.assets.map(x => x.id === sel.id ? yeni : x)
            }));
            this.iz(sel.id, 'Bak\u0131m yap\u0131ld\u0131', `${trTarih} \u00b7 ${kayit.is}${kayit.malzeme ? ' \u00b7 ' + kayit.malzeme : ''}`);
            if (sel.dbId && this._sb && this._sb.tokenOku()) {
              const metin = `BAKIM ${trTarih} \u2014 ${kayit.is}${kayit.malzeme ? ' \u00b7 Malzeme: ' + kayit.malzeme : ''}${kayit.notu ? ' \u00b7 ' + kayit.notu : ''}`;
              const beklet = () => this.notKuyrukYaz([...this.notKuyrukOku(), { dbId: sel.dbId, kod: sel.code, metin, t: Date.now() }]);
              setTimeout(() => this.kuyrukGonder(true), 0);
              if (this.state.offline) beklet();
              else this._sb.notEkle(sel.dbId, metin).then(r => {
                if (r && r.ok) this.veriYenile(true);
                else if (r && r.cevrimdisi) beklet();
                else this.say((r && r.err) || 'Bak\u0131m kayd\u0131 sunucuya yaz\u0131lamad\u0131.', true);
              });
            }
            this.duyur(`${sel.code} bak\u0131m\u0131 i\u015flendi \u00b7 ${trTarih}. Sonraki bak\u0131m ${this.bakimPeriyot(sel.type)} ay sonra.`, 6000, 'iyi');
          }
        };
      })(),