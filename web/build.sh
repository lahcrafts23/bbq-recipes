#!/bin/sh
# Makes the browser version in the folder given: the app's own files, plus recipes.json (a list of recipes) next to them.
set -e
cd "$(dirname "$0")/.."
mkdir -p "$1" && cp -r www/. "$1"/ && cp web/web.css "$1"/
sed -i -e 's/<html lang="en-NZ">/<html lang="en-NZ" data-edition="web">/' \
  -e 's|<link rel="stylesheet" href="app.css">|&\n<link rel="stylesheet" href="web.css">|' \
  -e 's|<title>What.s Cooking</title>|&\n<meta name="claude:search" content="A home recipe book in sections: charcoal and gas barbecue, oven, everyday dinners, slow cooker, baking, drinks. Find a recipe, scale it by people or meat weight, fill a rub container by its size in ml, and plan a cook backwards from when you want to eat. Red and mustard, made for phones.">|' "$1"/index.html
