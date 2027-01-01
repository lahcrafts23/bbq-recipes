// Things shared to the app from other apps, the weekly backup, reading out loud, and choosing the front screen's tools.
const {chromium, unfold} = require('./quiet.js'), path = require('path'), fs = require('fs'), a = require('assert/strict');
const www = path.join(__dirname, '../www'), shots = path.join(__dirname, 'shots'); fs.mkdirSync(shots, {recursive: true});
const caption = 'Smoky beef ribs 🔥 You need these!\n\nIngredients:\n2 kg beef short ribs\n2 tbsp brown sugar\n1 tbsp salt\n\nMethod:\n1. Rub the ribs with the salt and sugar.\n2. Smoke at 120°C for 6 hours.\n3. Rest for 30 minutes.\n\n#bbq #ribs';
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const ld = {'@context': 'https://schema.org', '@graph': [{'@type': 'WebPage'}, {'@type': ['Recipe'], name: 'Mum&#39;s Scones', recipeYield: ['12', '12 scones'], prepTime: 'PT10M', cookTime: 'PT1H5M', recipeIngredient: ['3 cups self-raising flour', '1 cup cream', '1 cup lemonade'], recipeInstructions: [{'@type': 'HowToStep', text: '<p>Mix everything in a big bowl.</p>'}, {'@type': 'HowToStep', text: 'Cut into 12 and bake at 220 &deg;C for 12 minutes.'}]}]};
const pages = {
  'https://www.instagram.com/reel/AbC123xyz/embed/captioned/': `<html><body><div class="Caption"><a class="CaptionUsername">chef</a><br>${esc(caption).replace(/\n/g, '<br>')}<div class="CaptionComments">View all comments</div></div><script>{"caption":{"text":${JSON.stringify('Someone else entirely\n\nIngredients:\n9 kg goat meat\n2 tbsp oil\n3 tsp salt\n4 cups water\n\nMethod:\nBoil the goat for 9 hours and serve it to a great many people.')}}}</script></body></html>`,
  'https://www.facebook.com/share/r/xyz/': `<html><head><meta property="og:title" content="Reel"><meta property="og:description" content="${esc(caption.slice(0, 90))}..."></head><body><script>{"message":{"ranges":[],"text":${JSON.stringify(caption)}}}</script></body></html>`,
  'https://food.test/scones?utm_source=x': `<html><head><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body>lots of words</body></html>`,
  'https://www.instagram.com/reel/Locked1/': '<html><head><title>Login</title></head></html>',
};
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 390, height: 844}, deviceScaleFactor: 1}), errs = []; p.on('pageerror', e => { console.log('ERR', e.stack.slice(0, 300)); errs.push(e.message); }); p.on('console', m => /error/.test(m.type()) && process.env.V && console.log(m.text().slice(0, 300))); p.setDefaultTimeout(5000); await unfold(p);
  await p.addInitScript(pages => {
    window.asked = []; window.said = []; window.saved = []; window.waiting = null; window.on = {};
    window.Capacitor = {isNativePlatform: () => true, convertFileSrc: x => x, Plugins: {Clipboard: {write: async o => { window.clip = o.string; }, read: async () => ({value: window.clip})}, Filesystem: {writeFile: async o => ({uri: 'file:///' + o.path})}, Share: {share: async o => { (window.sent ||= []).push(o); }}, ScreenOn: {set: async () => {}, build: async () => ({build: 0})}, Voice: {say: async o => { if (window.dumb) throw new Error('no voice'); said.push(o.text); }, stop: async () => { said.push('STOP'); }},
      ShareIn: {addListener: (n, f) => { on[n] = f; }, take: async () => { const w = waiting; waiting = null; return w || {}; }, page: async ({url}) => { asked.push(url); await new Promise(r => setTimeout(r, window.slow || 60)); if (window.offline) throw new Error('offline'); return pages[url] ? {status: 200, url: url.includes('share/r') ? 'https://www.facebook.com/reel/99/?mibextid=SECRET&rdid=1' : url, body: pages[url]} : {status: 404, url, body: ''}; }, backup: async o => { if (window.full) throw new Error('full'); saved.push(o); }}}};
  }, pages);
  await p.route('http://phone.test/**', r => { const f = path.join(www, new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html')); return fs.existsSync(f) ? r.fulfill({path: f}) : r.fulfill({status: 404}); });
  await p.route('**/api/**', r => r.abort());
  const share = x => p.evaluate(x => { window.waiting = {text: '', title: '', files: [], missed: 0, ...x}; on.shared(); }, x), save = async () => { await p.click('#add-save'); await p.waitForTimeout(150); if (await p.locator('#msg >> text=already have a recipe called').isVisible()) await p.click('#add-save'); await p.waitForFunction(() => /^#t/.test(location.hash)); };
  await p.goto('http://phone.test/'); await p.waitForSelector('text=Bring in your recipes');

  // an Instagram reel whose caption can be read, without the part that says who shared it
  await share({text: 'https://www.instagram.com/reel/AbC123xyz/?igsh=SECRET'}); await p.waitForSelector('#sorted'); a.match(await p.innerText('#sorted'), /3 ingredients and 3 steps/); a.match(await p.inputValue('#add-name'), /Smoky beef ribs/); await p.screenshot({path: path.join(shots, 'in1-sorted.png')});
  await save(); a.match(await p.innerText('#source'), /From instagram\.com/); a.equal(await p.getAttribute('#source a', 'href'), 'https://www.instagram.com/reel/AbC123xyz/'); a.match(await p.innerText('#view'), /beef short ribs/); a.ok(!/View all comments|#ribs/.test(await p.innerText('#view')));
  // Back goes to where they were, not to a page that is only for reading the link
  // a Facebook share link, which leads somewhere else
  await share({text: 'Look at this https://www.facebook.com/share/r/xyz/'}); await p.waitForSelector('#sorted'); a.match(await p.innerText('#sorted'), /3 ingredients/); await save(); a.equal(await p.getAttribute('#source a', 'href'), 'https://www.facebook.com/reel/99/');
  // a website with the recipe written out for search engines
  await share({text: 'https://food.test/scones?utm_source=x', title: 'Scones'}); await p.waitForSelector('#sorted'); a.equal(await p.inputValue('#add-name'), 'Mum\u2019s Scones'.replace('\u2019', "'")); a.equal(await p.inputValue('#add-cook'), '1 h 5 min'); a.equal(await p.inputValue('#add-serves'), '12'); a.match(await p.inputValue('#add-steps'), /Mix everything in a big bowl\.\nCut into 12 and bake at 220 °C/); await save(); a.match(await p.innerText('#source'), /food\.test/);
  // words on their own
  await share({text: caption}); await p.waitForSelector('#sorted'); a.match(await p.innerText('#sorted'), /3 ingredients/); await p.click('text=Clear it');

  // a reel that cannot be read says so, and says what to do
  await share({text: 'https://www.instagram.com/reel/Locked1/'}); await p.waitForSelector('#otherway'); a.match(await p.innerText('#view'), /The recipe was not in that link[^]*Instagram only lets/); await p.screenshot({path: path.join(shots, 'in2-locked.png'), fullPage: true});
  await p.click('#inuse'); a.match(await p.innerText('#msg'), /Paste the words/); await p.fill('#inwords', caption); await p.click('#inuse'); await p.waitForSelector('#sorted'); await save(); a.equal(await p.getAttribute('#source a', 'href'), 'https://www.instagram.com/reel/Locked1/');
  // a link pasted into Add a recipe is read just like a shared one
  await p.evaluate(() => { location.hash = 'add'; }); await p.fill('#add-whole', 'https://www.instagram.com/reel/Locked1/'); await p.click('#sortit'); await p.waitForSelector('#findit'); await p.click('text=Leave it');
  // tracking it down: Claude is sent the link and the words, and the answer comes back with the page it was found on
  { await share({text: 'https://www.instagram.com/reel/Locked1/'}); await p.waitForSelector('#findit'); await p.click('#trackit'); a.match(await p.innerText('#msg'), /Type what the dish is/); await p.fill('#inwords', 'Awesome brisket demo by Noel at Meatstock'); await p.screenshot({path: path.join(shots, 'in7-find.png'), fullPage: true}); await p.click('#trackit'); await p.waitForFunction(() => window.sent?.length === 1); await p.waitForSelector('#photopaste');
    const q = await p.evaluate(() => sent[0].text); a.match(q, /search the web and track it down[^]*reel\/Locked1[^]*Awesome brisket demo by Noel[^]*"link":"the page/); a.ok(!/undefined|These pictures|Below is everything/.test(q)); await p.screenshot({path: path.join(shots, 'in8-sent.png')});
    await p.evaluate(() => { clip = 'Found it on the cook\u2019s site.\n```json\n' + JSON.stringify({bbq: 1, recipes: [{name: 'Fast brisket', link: 'https://example.com/brisket', type: 'Beef', serves: 12, cookTempC: 177, ingredients: [{item: 'brisket', amount: 5, unit: 'kg', main: true}, {item: 'beef rub', amount: 4, unit: 'tbsp'}], steps: ['Rub the brisket.', 'Smoke it until it is done.'], minutes: [20, 300]}]}) + '\n```'; }); await p.click('#photopaste'); await p.waitForSelector('text=Found 1 recipe'); await p.click('#photosave'); await p.waitForSelector('#source a'); a.equal(await p.getAttribute('#source a', 'href'), 'https://example.com/brisket'); }
  // a whole transcript, with its times, is not a list of ingredients: it goes to Claude as words
  { const talk = Array.from({length: 60}, (_, n) => `${Math.floor(n / 6)}:${String(n % 6 * 10).padStart(2, '0')}\nso we take 2 tbsp of salt and rub the brisket all over`).join('\n');
    await share({text: 'https://www.instagram.com/reel/Locked1/'}); await p.waitForSelector('#otherway'); await p.click('#copylink'); await p.waitForFunction(() => /Link copied/.test(document.querySelector('#msg').textContent)); await p.fill('#inwords', talk); await p.click('#inuse'); await p.waitForSelector('text=Send the words to Claude'); const v = await p.inputValue('#photonotes'); a.match(v, /^Said in the video: so we take 2 tbsp of salt/); a.ok(!/\d:\d\d/.test(v)); await p.click('text=Start again');
    await share({text: talk}); await p.waitForSelector('text=Send the words to Claude'); await p.click('text=Start again');
    await p.evaluate(() => { location.hash = 'add'; }); await p.fill('#add-whole', talk); await p.click('#sortit'); await p.waitForSelector('text=Send the words to Claude'); await p.click('text=Start again'); }
  await p.evaluate(() => { window.offline = true; }); await share({text: 'https://food.test/scones?utm_source=x'}); await p.waitForSelector('text=That page would not open'); await p.evaluate(() => { window.offline = false; }); await p.click('text=Try the link again'); await p.waitForSelector('#sorted'); await p.click('text=Clear it');
  // stopping, or leaving while it reads, does not drag them back
  await p.evaluate(() => { window.slow = 1500; }); await share({text: 'https://food.test/scones?utm_source=x'}); await p.waitForSelector('#reading'); await p.click('text=Stop'); await p.waitForTimeout(1900); await p.evaluate(() => { window.slow = 0; }); a.equal(await p.evaluate(() => location.hash), '#recipes');

  // screenshots, and a file that is not one
  const png = 'data:image/png;base64,' + (await p.screenshot({clip: {x: 0, y: 0, width: 60, height: 60}})).toString('base64');
  await share({text: 'Nana says 2 cups', files: [{path: png, type: 'image/png', name: 'shared.png'}, {path: png, type: 'image/png', name: 'shared.png'}], missed: 1}); await p.waitForSelector('text=Send 2 pictures to Claude'); a.equal(await p.inputValue('#photonotes'), 'Nana says 2 cups'); await p.waitForFunction(() => /One file could not/.test(document.querySelector('#msg').textContent));
  // a recording with sound: the pictures are kept, and what was said is written down in order
  await p.click('text=Remove >> nth=0'); let heard = 0; await p.route('**/api/hear', r => { const b = Buffer.from(r.request().postData(), 'base64'); a.equal(b.toString('latin1', 0, 4), 'RIFF'); a.equal(b.readUInt32LE(24), 16000); a.ok(b.length > 40000, 'too short ' + b.length); let top = 0; for (let i = 44; i < b.length; i += 2) top = Math.max(top, Math.abs(b.readInt16LE(i))); a.ok(top > 2000, 'silent ' + top); return ++heard === 2 ? r.fulfill({status: 502, json: {error: 'no answer'}, headers: {'access-control-allow-origin': '*'}}) : r.fulfill({json: {text: ' Add two spoons of honey. '}, headers: {'access-control-allow-origin': '*'}}); });
  const film = loud => p.evaluate(async loud => {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 160; const x = new AudioContext(), o = x.createOscillator(), v = x.createGain(), d = x.createMediaStreamDestination(); v.gain.value = loud ? .5 : 0; o.connect(v).connect(d); o.start();
    const m = new MediaRecorder(new MediaStream([...c.captureStream(15).getTracks(), ...d.stream.getTracks()]), {mimeType: 'video/webm;codecs=vp8,opus'}), parts = []; m.ondataavailable = e => parts.push(e.data); let n = 0; const t = setInterval(() => { g.fillStyle = ['#a00', '#0a0', '#fff'][Math.floor(++n / 10) % 3]; g.fillRect(0, 0, 160, 160); }, 60);
    m.start(); await new Promise(r => setTimeout(r, 2200)); m.stop(); await new Promise(r => { m.onstop = r; }); clearInterval(t); x.close(); return new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(new Blob(parts, {type: 'video/webm'})); });
  }, loud);
  const clip = await film(true); await share({files: [{path: clip, type: 'video/webm', name: 'shared.webm'}]}); await p.waitForFunction(() => /Said in the video: Add two spoons of honey\.$/.test(document.querySelector('#photonotes')?.value)); await p.waitForSelector('text=What they said in the video'); await p.screenshot({path: path.join(shots, 'in6-heard.png'), fullPage: true});
  await share({files: [{path: clip, type: 'video/webm', name: 'shared.webm'}]}); await p.waitForFunction(() => /could not listen/.test(document.querySelector('#msg').textContent)); a.equal(heard, 2);
  await share({files: [{path: await film(false), type: 'video/webm', name: 'shared.webm'}]}); await p.waitForFunction(() => document.querySelectorAll('.shots li').length === 4 && document.querySelector('#photosend') && !document.querySelector('#photosend').disabled); a.equal(heard, 2);
  // what was shared before the app was open is picked up when it opens
  await p.addInitScript(png => { if (!localStorage.once) { localStorage.once = '1'; window.waiting = {text: '', files: [{path: png, type: 'image/png', name: 's.png'}], missed: 0}; } }, png);

  // reading out loud
  const go = x => p.evaluate(x => { location.hash = x; }, x);
  await go('s-all'); await p.click('.item >> text=Smoky beef ribs'); await p.click('#startcook'); await p.waitForSelector('#aloud'); a.deepEqual(await p.evaluate(() => said.filter(x => x !== 'STOP')), []);
  await p.click('text=Read the steps out loud'); let t = await p.evaluate(() => said.at(-1)); a.match(t, /^Step 1\. Rub the ribs with the salt and sugar\.+ You need:/); a.match(t, /grams/); a.ok(!/\bg\b|tbsp|\(/.test(t), t);
  await p.click('#next'); await p.waitForFunction(() => /^Step 2\. Smoke at 120 degrees for 6 hours/.test(said.at(-1))); const n = await p.evaluate(() => said.length); await p.click('text=Say it again'); a.equal(await p.evaluate(() => said.length), n + 1); await p.screenshot({path: path.join(shots, 'in3-aloud.png')});
  await p.click('#back'); await p.waitForFunction(() => said.at(-1) === 'STOP'); await p.click('text=Carry on cooking').catch(() => p.click('#startcook')); await p.waitForFunction(() => /^Step 2/.test(said.at(-1)));
  await p.click('text=Stop reading out loud'); await p.click('#next'); a.equal(await p.evaluate(() => said.at(-1)), 'STOP');
  await p.evaluate(() => { window.dumb = true; }); await p.click('text=Read the steps out loud'); await p.waitForFunction(() => /no voice/.test(document.querySelector('#msg').textContent)); await p.waitForSelector('text=Read the steps out loud');
  a.deepEqual(await p.evaluate(() => { const v = window.Voice({plug: () => null}); return ['Add 1½ cups (375 ml) water', 'Cook 2-3 min at 110–120 °C', '½ tsp salt & 1 kg beef', '1 tbsp oil, 2.5 L stock', 'Rest 1 h 30', '¾ cup'].map(v.spoken); }), ['Add 1 and a half cups, 375 mils, water', 'Cook 2 to 3 minutes at 110 to 120 degrees', 'half a teaspoon salt and 1 kilo beef', '1 tablespoon oil, 2.5 litres stock', 'Rest 1 hour 30 minutes', 'three quarters cup']);

  // the weekly backup
  await go('backup'); await p.click('#autonow'); await p.waitForSelector('text=Last saved'); const one = await p.evaluate(() => saved.at(-1)); a.match(one.name, /^whats-cooking-auto-\d{4}-\d\d-\d\d\.json$/); { const d = JSON.parse(one.data); a.equal(d.format, 'bbq-recipes'); a.equal(d.recipes.length, 5); a.ok(!/_share|_app/.test(JSON.stringify(d.mine.map(m => m.id)))); a.equal(d.recipes.filter(r => r.link).length, 5); }
  await p.evaluate(() => { window.full = true; }); await p.click('#autonow'); await p.waitForFunction(() => /did not save/.test(document.querySelector('#msg').textContent)); await p.waitForSelector('text=Last saved');
  await p.click('#autoflip'); await p.waitForSelector('text=This is turned off.'); await p.click('#autoflip'); await p.waitForSelector('text=Turn it off'); await p.screenshot({path: path.join(shots, 'in4-backup.png'), fullPage: true});

  // fewer tools in front, and which ones is up to them. The rest stay in the menu.
  const menu = async () => { await p.click('#menu'); const l = await p.locator('#drawer > .menuitem > span:first-child').allInnerTexts(); await p.screenshot({path: path.join(shots, 'in5-menu.png')}); await p.goBack(); return l; };
  await go('recipes'); await p.waitForSelector('.chips'); a.deepEqual(await p.locator('.hometool').allInnerTexts(), ['Thermometer', 'Shopping list', 'Plan a meal', 'Timers']); a.deepEqual(await menu(), ['Home', 'All recipes', 'Favourites', 'Add a recipe', 'Thermometer', 'Shopping list', 'Plan a meal', 'Timers']);
  await p.click('#menu'); await p.waitForSelector('#menumore >> text=Rubs for your container'); await p.click('#drawer >> text=Settings'); await p.click('.item >> text=Choose your tools'); await p.click('#fronts >> text=BBQ guides'); await p.click('#fronts >> text=Timers'); await p.click('text=Done'); await p.waitForSelector('.chips');
  const now = await menu(); a.ok(now.includes('BBQ guides') && !now.includes('Timers')); await p.click('#menu'); await p.waitForSelector('#menumore >> text=Timers'); await p.goBack();
  await p.reload(); await p.waitForSelector('text=Send 1 picture to Claude'); await go('recipes'); await p.waitForSelector('.chips'); a.ok((await menu()).includes('BBQ guides'));
  a.deepEqual(errs, []); console.log('incoming ok'); await b.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
