// Playwright, with the shared recipe website answered here (empty), so that no test talks to the real one.
const {chromium} = require('playwright'), calm = c => c.route('https://whats-cooking.*/**', r => r.fulfill({json: {recipes: [], rev: 0, more: false, claimed: true}}));
exports.chromium = {async launch(o) {
  const b = await chromium.launch(o), make = b.newContext.bind(b); b.newContext = async x => { const c = await make(x); await calm(c); return c; };
  b.newPage = async x => (await b.newContext(x)).newPage(); return b;
}};
// Opens everything that is folded up, the way a person would by tapping it.
exports.unfold = p => p.evaluate(() => document.querySelectorAll('#view details').forEach(d => { d.open = true; }));
