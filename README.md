# What's Cooking

A home recipe app for charcoal and gas barbecue, the oven and everything else. It scales recipes, plans a cook backwards from when you want to eat, and keeps working without internet.

- `www/` is the app: plain HTML, CSS and JavaScript.
- `android/` wraps it as an Android app. Each push to `main` builds a new version and puts it in Releases.
- `site/` and `web/` make the shared recipe website, a Cloudflare Worker that should redeploy on each push to `main`. To check that it has, POST `{"text":"short"}` to `/api/change`: `bad` means it is up to date enough to work out recipe changes, `not found` means it is an old version.
- `tests/` holds the tests. Run one with `node tests/<name>.test.js`.

The logo is the oven mitt by [Delapouite](https://delapouite.com) from [game-icons.net](https://game-icons.net), used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), with a W added and the colours changed.
