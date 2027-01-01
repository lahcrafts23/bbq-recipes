#!/bin/sh
# Makes the browser version in the folder given: the app's own files, with recipes.json (a list of recipes) next to them.
# With "site" after it, makes the shared website instead, which gets its recipes from site/worker.js.
set -e
cd "$(dirname "$0")/.."
mkdir -p "$1" && cp -r www/. "$1"/ && cp web/web.css "$1"/
sed -i -e 's/<html lang="en-NZ">/<html lang="en-NZ" data-edition="web">/' \
  -e 's|<link rel="stylesheet" href="app.css">|&\n<link rel="stylesheet" href="web.css">|' \
  -e 's|<title>What.s Cooking</title>|&\n<meta name="claude:search" content="A home recipe book in sections: charcoal and gas barbecue, oven, everyday dinners, slow cooker, baking, drinks. Find a recipe, scale it by people or meat weight, fill a rub container by its size in ml, and plan a cook backwards from when you want to eat. Red and mustard, made for phones.">|' "$1"/index.html
if [ "$2" = site ]; then
  sed -i -e 's/ data-edition="web"/ data-edition="web" data-share/' -e '/claude:search/d' "$1"/index.html
  sed -i -e 's|<title>What.s Cooking</title>|&\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" type="image/png" href="icons/icon-192.png">\n<link rel="apple-touch-icon" href="icons/icon-180.png">\n<meta name="theme-color" content="#faf8f3" media="(prefers-color-scheme:light)">\n<meta name="theme-color" content="#1d1e1b" media="(prefers-color-scheme:dark)">\n<meta name="apple-mobile-web-app-title" content="What'"'"'s Cooking">|' "$1"/index.html
  cp -r web/icons web/manifest.webmanifest "$1"/
  files=$(cd "$1" && find . -type f ! -name _headers ! -name sw.js ! -name index.html ! -name recipes.json | sort | sed "s|^\.\(.*\)|'\1'|" | paste -sd, -)
  sed "s|/\*files\*/|'/',$files|" web/sw.js > "$1"/sw.js
  printf '/*\n  X-Robots-Tag: noindex\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n  Content-Security-Policy: default-src '\''self'\''; img-src '\''self'\'' blob: data:; media-src blob:; style-src '\''self'\'' '\''unsafe-inline'\''; connect-src '\''self'\'' https://api.tavily.com blob: data:; object-src '\''none'\''; base-uri '\''none'\''; form-action '\''none'\''; frame-ancestors '\''none'\''\n' > "$1"/_headers
fi
