  baslatOturumKaydi() {
    try {
      const raw = localStorage.getItem(SES_KEY);
      if (raw) {
        const sv = JSON.parse(raw);
        if (sv && sv.user) {
          // Eski sürümlerin sakladığı şifre silinir; yalnız kullanıcı adı kalır
          if (sv.pw) localStorage.setItem(SES_KEY, JSON.stringify({ user: sv.user }));
          this.setState({ loginUser: sv.user, loginPw: '', remember: true });
        }
      }
      // Eski sürümün kullanıcı listesinde kalmış şifreler temizlenir
      const ul = localStorage.getItem('ks-users');
      if (ul && /"pw"/.test(ul)) {
        const temiz = (JSON.parse(ul) || []).map(({ pw, ...u }) => u);
        localStorage.setItem('ks-users', JSON.stringify(temiz));
      }
    } catch (e) { /* depolama kapalı veya bozuk kayıt */ }
  }