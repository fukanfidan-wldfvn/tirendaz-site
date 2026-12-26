# Tirendâz – Sunucuya Kurulum Rehberi

Yalnızca Node + SQLite + Caddy kullanılır. Docker, MySQL, PostgreSQL, Redis ya da PHP gerekmez.
Bu rehber sunucuyu kuracak kişi içindir. Komutlar Ubuntu 24.04 içindir ve sırayla çalıştırılır.

**Gereken:** 1 CPU, 1 GB RAM, 20 GB disk, root (sudo) yetkisi, Node 22.5 ya da üstü (önerilen 24).
Paylaşımlı WordPress/cPanel hostinglerin çoğunda çalışmaz.

**Eski site etkilenmez.** Yeni site önce `yeni.tirendaz.com` adresinde açılır, kontrol edilir; `tirendaz.com` ancak onaydan sonra yönlendirilir.

> **Eski site aynı sunucudaysa** 80 ve 443 numaralı kapıları Apache ya da Nginx kullanıyordur ve Caddy açılmaz. En kolayı yeni siteye ayrı bir sunucu açmaktır. Aynı sunucu kullanılacaksa Caddy kurulmaz; mevcut web sunucusunda HTTPS'li bir vekil (reverse proxy) ile `127.0.0.1:4321` adresine yönlendirilir (`Host` ve `X-Forwarded-Proto` başlıkları geçirilmeli).

## 0. Size gönderilen
Her şey tek bir GitHub deposundadır: kod, fotoğraflar (`public/uploads/`) ve yazılar (`kurulum/tirendaz.sqlite`).

Depoda şifre, anahtar ya da yönetici hesabı yoktur; onları sunucuda siz oluşturursunuz.

## 1. Sunucu hazırlığı
```bash
sudo apt update && sudo apt install -y curl git
# Node 24
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo bash -
sudo apt install -y nodejs caddy
node -v    # v24... yazmalı
# Uygulamanın kendi kullanıcısı
sudo useradd -r -m -d /srv/tirendaz -s /usr/sbin/nologin tirendaz
# 1 GB RAM'de derleme yarıda kalmasın diye 2 GB takas alanı
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 2. Kodu indir
```bash
cd /srv/tirendaz
sudo -u tirendaz git init -b main
sudo -u tirendaz git remote add origin https://github.com/fukanfidan-wldfvn/tirendaz-site.git
sudo -u tirendaz git pull origin main
sudo -u tirendaz git branch -u origin/main
sudo -u tirendaz mkdir -p data public/uploads backups
```

## 3. Veritabanını koy
Yalnızca **ilk kurulumda** yapılır. Site yayındayken tekrarlanırsa panelden eklenen yazılar kaybolur.
```bash
sudo install -o tirendaz -g tirendaz -m 600 /srv/tirendaz/kurulum/tirendaz.sqlite /srv/tirendaz/data/tirendaz.sqlite
```

## 4. Ayar dosyası ve ilk çalıştırma
```bash
openssl rand -hex 32          # çıkan yazı SESSION_SECRET olacak
sudo -u tirendaz nano /srv/tirendaz/.env
```
İçine şunları yazın (her satır ayrı):
```
SITE_URL=https://yeni.tirendaz.com
DB_PATH=/srv/tirendaz/data/tirendaz.sqlite
SESSION_SECRET=buraya-openssl-ciktisi
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM="Tirendaz <no-reply@tirendaz.com>"
```
SMTP bilgileri yalnızca "Şifremi unuttum" e-postası içindir; boş kalırsa site yine çalışır. **Bu dosyayı kimseyle paylaşmayın.**
```bash
sudo chmod 600 /srv/tirendaz/.env
cd /srv/tirendaz
sudo -u tirendaz npm ci
sudo -u tirendaz npm run build
sudo cp deploy/tirendaz.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now tirendaz
sudo systemctl status tirendaz              # active (running) görmeli
curl -I http://127.0.0.1:4321/tr/           # 200 görmeli
```
Açılmazsa hatayı görmek için: `sudo journalctl -u tirendaz -n 50`

**Yönetici hesabı açın** (kullanıcı adını ve e-postayı değiştirin). Ekrana bir kez yazılan geçici şifre, hesabın sahibine özel olarak iletilir:
```bash
cd /srv/tirendaz
sudo -u tirendaz node --env-file=.env src/db/yonetici-ekle.mjs KULLANICI_ADI E_POSTA
```
Diğer yöneticiler panelde Hesap sayfasından eklenebilir.

## 5. Deneme adresinde aç
1. Alan adı ayarlarında **yalnızca yeni bir A kaydı** ekleyin: `yeni` → sunucunun IP adresi. Var olan kayıtlara dokunmayın.
2. Sonra:
```bash
sudo mkdir -p /var/log/caddy && sudo chown caddy:caddy /var/log/caddy
sudo cp deploy/Caddyfile.deneme /etc/caddy/Caddyfile
sudo systemctl reload caddy
```
`https://yeni.tirendaz.com/tr/` açılmalı (güvenlik sertifikasını Caddy kendisi alır, birkaç dakika sürebilir). Bu adres arama motorlarına kapalıdır.

**Birlikte kontrol:**
- [ ] Ana sayfa, bir makale, bir haber, bir albüm ve bir video; bilgisayarda ve telefonda
- [ ] İngilizce sayfalar
- [ ] `/yonetim/login` ile giriş; deneme taslağı ve fotoğraf yükleme
- [ ] SMTP yazıldıysa "Şifremi unuttum" e-postası

## 6. Asıl adrese geç (onaydan sonra)
1. `.env` içinde `SITE_URL=https://www.tirendaz.com` yapın.
2. Alan adı ayarlarında `tirendaz.com` ve `www` **A kayıtlarını** sunucunun IP adresine çevirin (eski AAAA kaydı varsa silin). E-posta için kullanılan **MX ve TXT kayıtlarına dokunmayın.** Eski IP'yi not edin; geri dönmek gerekirse eski değeri yazmak yeterlidir.
3. Kayıtlar yayılınca:
```bash
cd /srv/tirendaz
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl restart tirendaz && sudo systemctl reload caddy
```
4. Eski siteyi birkaç hafta silmeyin, yedek olarak dursun.

**Yayın kontrolü:**
- [ ] `https://www.tirendaz.com/tr/` açılıyor; `http` ve `www`'suz adres buraya yönleniyor
- [ ] Eski adresler (`?p=...`, `?page_id=...`) yeni yazıya gidiyor
- [ ] `https://www.tirendaz.com/robots.txt` ve `/sitemap.xml` açılıyor → sitemap Google Search Console'a gönderilir
- [ ] Geçici yönetici şifresi değiştirildi

## 7. Günlük yedek
```bash
sudo chmod +x /srv/tirendaz/deploy/backup.sh
echo '30 3 * * * /srv/tirendaz/deploy/backup.sh >> /srv/tirendaz/backups/yedek.log 2>&1' | sudo crontab -u tirendaz -
sudo -u tirendaz /srv/tirendaz/deploy/backup.sh     # bir kez elle deneyin
```
Veritabanının son 14 günü ve fotoğrafların bir kopyası `backups/` içinde tutulur. Ara sıra sunucu dışına da kopyalayın.

## 8. Fotoğraflar
Yazı ve albüm fotoğrafları indirilmiş hâlde depoyla gelir, sunucuda ayrıca indirme yapılmaz. Yalnızca iki eski video Flickr'dan oynar.

## 9. Güncelleme (tasarım ya da kod değişince)
```bash
cd /srv/tirendaz
sudo -u tirendaz git pull && sudo -u tirendaz npm ci && sudo -u tirendaz npm run build && sudo systemctl restart tirendaz
```
Yazılar ve panelden yüklenen fotoğraflar bundan etkilenmez.

**Dikkat:** Yayından sonra yazılar canlı sitenin panelinden eklenir. Bilgisayardaki eski veritabanını canlının üzerine kopyalamayın. `npm audit fix --force` çalıştırmayın.
