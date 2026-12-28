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
  printf '/*\n  X-Robots-Tag: noindex\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n' > "$1"/_headers
fi
