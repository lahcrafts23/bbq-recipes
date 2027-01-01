// The shared website opens without internet once it has been visited, and shows what other people have added since.
const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), a = require('assert'), {execSync} = require('child_process');
const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'site-')), 'dist'); execSync(`sh web/build.sh "${dir}" site`, {cwd: path.join(__dirname, '..')});
const T = {html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json'}, gone = [];
const s = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname; if (u.startsWith('/api/')) { r.writeHead(503); return r.end('{}'); } const f = path.join(dir, u === '/' ? 'index.html' : u); if (!fs.existsSync(f)) { gone.push(u); r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': T[f.split('.').pop()] || 'text/plain'}); r.end(fs.readFileSync(f)); });
s.listen(0, async () => {
  try {
    const url = `http://localhost:${s.address().port}/`, b = await chromium.launch(), c = await b.newContext({viewport: {width: 360, height: 780}}), p = await c.newPage(), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message));
    await p.goto(url); await p.waitForSelector('#coming'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
    const m = await p.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json()); a.equal(m.display, 'standalone'); for (const i of m.icons) a.ok(fs.existsSync(path.join(dir, i.src)));
    await p.click('#view button >> text=/^Type/'); await p.click('summary >> text=Type it in'); await p.waitForSelector('#add-name'); await p.fill('#add-name', 'Toast'); await p.fill('#add-steps', 'Toast it.'); await p.click('#add-save'); await p.click('#publish'); await p.waitForSelector('#msg >> text=Who is adding this'); await p.click('#publish'); await p.waitForSelector('h2 >> text=Toast');
    await new Promise(r => { s.close(r); s.closeAllConnections(); }); await p.goto('about:blank'); await p.goto(url); await p.waitForSelector('#tofilter'); await p.click('#lately >> text=Toast'); await p.waitForSelector('#startcook'); await p.click('#back'); await p.click('#menu'); if (!await p.evaluate(() => document.getElementById('menumore').open)) await p.click('#menumore > summary'); await p.click('#drawer >> text=How do I'); await p.waitForSelector('text=Put it on my home screen');
    a.ok(await p.evaluate(() => document.fonts.ready.then(() => document.fonts.check('18px "Source Sans 3"')))); a.deepEqual(errs, []); a.deepEqual(gone.filter(x => x !== '/favicon.ico'), []); console.log('offline ok'); process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
});
