// Playwright, with the shared recipe website answered here (empty), so that no test talks to the real one.
const {chromium} = require('playwright'), calm = async c => { await c.route('https://api.tavily.com/**', r => r.abort()); await c.route('https://whats-cooking.*/**', r => r.fulfill({json: {recipes: [], rev: 0, more: false, claimed: true}})); };
// Most tests are about what is inside a folded row, so those are opened as they appear. ease.test.js sets folded, and checks that they start closed.
const tapOpen = exports.tapOpen = () => new MutationObserver(() => document.querySelectorAll('.opts>details:not([data-seen]), .slip:not([data-seen]), #menumore:not([data-seen]), #filterbox:not([data-seen]), #otherway:not([data-seen])').forEach(d => { d.dataset.seen = 1; d.open = true; })).observe(document, {childList: true, subtree: true});
exports.chromium = {async launch(o) {
  const b = await chromium.launch(o), make = b.newContext.bind(b); b.newContext = async x => { const c = await make(x); await calm(c); await c.addInitScript(exports.publish); if (!exports.folded) await c.addInitScript(tapOpen); return c; };
  b.newPage = async x => (await b.newContext(x)).newPage(); return b;
}};
// A new recipe is checked before it is saved. Most tests are not about that, so it is published as soon as it shows. share.test.js turns this off to look.
exports.publish = () => new MutationObserver(() => { const b = document.getElementById('publish'); if (b && !window.holdReview && !b.dataset.seen) { b.dataset.seen = 1; b.click(); if (!window.askName) b.click(); } }).observe(document, {childList: true, subtree: true});
// Opens everything that is folded up, the way a person would by tapping it.
exports.unfold = p => p.evaluate(() => document.querySelectorAll('#view details').forEach(d => { d.open = true; }));
