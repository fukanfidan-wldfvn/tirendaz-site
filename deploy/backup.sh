#!/bin/bash
# Günlük yedek: SQLite (çalışırken güvenli kopya) + yüklenen görseller.
# Kurulum: chmod +x /srv/tirendaz/deploy/backup.sh
# Cron (tirendaz kullanıcısı için, her gece 03:30):  30 3 * * * /srv/tirendaz/deploy/backup.sh >> /srv/tirendaz/backups/yedek.log 2>&1
set -euo pipefail
APP=/srv/tirendaz
DEST=$APP/backups
KEEP_DAYS=14
STAMP=$(date +%Y-%m-%d)
mkdir -p "$DEST"

# Çalışan veritabanının tutarlı kopyası (siteyi durdurmadan)
node -e "
const {DatabaseSync}=require('node:sqlite');
const d=new DatabaseSync('$APP/data/tirendaz.sqlite');
d.exec('PRAGMA busy_timeout=5000');
d.exec(\"VACUUM INTO '$DEST/tirendaz-$STAMP.sqlite'\");
" 2>/dev/null
gzip -f "$DEST/tirendaz-$STAMP.sqlite"

# Yüklenen görseller: tek kopya tutulur, her gece yalnızca yeni ya da değişen dosyalar eklenir.
# (Klasör birkaç yüz MB; her gün ayrı arşiv alınsaydı küçük disk dolardı.) Silinenler kopyada kalır.
mkdir -p "$DEST/uploads"
cp -ru "$APP/public/uploads/." "$DEST/uploads/"

# Eski yedekleri sil
find "$DEST" -maxdepth 1 -type f -name 'tirendaz-*.sqlite.gz' -mtime +$KEEP_DAYS -delete
echo "$(date -Is) yedek tamam: $STAMP"
