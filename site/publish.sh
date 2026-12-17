#!/bin/sh
# Publishes rageprompt.si. Uploads from a clean folder, so Netlify can't pick up megacook's settings and redirects.
set -e
cd "$(dirname "$0")"; SITE=$(pwd); node build.mjs; ID=$(cat netlify-site-id.txt)
D=$(mktemp -d); cp -R dist "$D/dist"; mkdir -p "$D/netlify"; cp -R netlify/functions "$D/netlify/functions"
printf '[build]\n  publish = "dist"\n  command = ""\n[functions]\n  directory = "netlify/functions"\n' > "$D/netlify.toml"
cd "$D" && NETLIFY_TELEMETRY_DISABLED=1 npx netlify-cli deploy --prod --no-build --dir="$D/dist" --functions="$D/netlify/functions" --site="$ID"
# Tell Bing, Yandex and others (IndexNow) that every page in the sitemap may have changed.
K=$(cat "$SITE/src/indexnow-key.txt")
URLS=$(grep -o '<loc>[^<]*</loc>' "$D/dist/sitemap.xml" | sed 's/<[^>]*>//g' | awk '{printf "%s\"%s\"", (NR>1?",":""), $0}')
curl -s -o /dev/null -w 'IndexNow: HTTP %{http_code}\n' -H 'Content-Type: application/json; charset=utf-8' \
  -d "{\"host\":\"rageprompt.si\",\"key\":\"$K\",\"keyLocation\":\"https://rageprompt.si/$K.txt\",\"urlList\":[$URLS]}" \
  https://api.indexnow.org/indexnow || echo 'IndexNow ping failed (site is still live)'
