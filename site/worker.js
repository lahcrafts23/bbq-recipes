// Recipes that everyone sees. Anyone can add one. Nobody can change one that is here: an edit stays with the person who made it.
// A recipe can be taken down by whoever added it, or by the owner (the first phone to say so, straight after setting this up).
const ID = /^(?=.*\d)[a-z][a-z0-9]{7,60}$/, KEY = /^[\w-]{20,80}$/, BIG = 60000, PER_DAY = 40, MOST = 5000, PAGE = 100;
const FIELDS = ['id', 'name', 'type', 'serves', 'meatGrams', 'prepMin', 'cookMin', 'cookTempC', 'coreTempC', 'timedGrams', 'ingredients', 'steps', 'versions', 'swaps', 'gaps', 'typed', 'raw', 'from', 'about', 'unanswered', 'warning', 'msg'];
const HEAD = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, x-key', 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'};
const reply = (d, status = 200) => Response.json(d, {status, headers: HEAD});
const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
let made = null;
const make = db => made ||= db.batch([
  'CREATE TABLE IF NOT EXISTS recipes (id TEXT PRIMARY KEY, rev INTEGER NOT NULL, author TEXT NOT NULL, gone INTEGER NOT NULL DEFAULT 0, body TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS recipes_rev ON recipes (rev)',
  'CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS adds (who TEXT, day TEXT, n INTEGER NOT NULL, PRIMARY KEY (who, day))',
].map(q => db.prepare(q))).catch(e => { made = null; throw e; });
const owner = db => db.prepare("SELECT v FROM meta WHERE k = 'owner'").first('v');
const NEXT = '(SELECT COALESCE(MAX(rev), 0) + 1 FROM recipes)';

async function body(req) {
  if (Number(req.headers.get('content-length')) > 1e6) return null;
  const t = await req.text(); if (t.length > 1e6) return null;
  try { const d = JSON.parse(t); return d && typeof d === 'object' ? d : null; } catch { return null; }
}
async function add(req, db) {
  const d = await body(req); if (!d || !KEY.test(d.key) || !Array.isArray(d.recipes) || !d.recipes.length || d.recipes.length > 20) return reply({error: 'bad'}, 400);
  const me = await hash(d.key), done = [], refused = [], good = [];
  for (const r of d.recipes) {
    const x = r && typeof r === 'object' ? Object.fromEntries(FIELDS.filter(k => k in r).map(k => [k, r[k]])) : {}, text = JSON.stringify(x);
    if (typeof x.id === 'string' && ID.test(x.id) && typeof x.name === 'string' && x.name.trim() && x.name.length <= 200 && text.length <= BIG) good.push([x.id, text]); else refused.push(String(r?.id).slice(0, 80));
  }
  if (good.length && await owner(db) !== me) {
    const day = new Date().toISOString().slice(0, 10), who = await hash(day + (req.headers.get('cf-connecting-ip') || ''));
    const n = await db.prepare('INSERT INTO adds (who, day, n) VALUES (?1, ?2, ?3) ON CONFLICT (who, day) DO UPDATE SET n = n + ?3 RETURNING n').bind(who, day, good.length).first('n');
    if (n === good.length) await db.prepare('DELETE FROM adds WHERE day < ?1').bind(day).run();
    if (n > PER_DAY) return reply({error: 'slow'}, 429);
  }
  if (good.length && await db.prepare('SELECT COUNT(*) AS n FROM recipes').first('n') + good.length > MOST) return reply({error: 'full'}, 507);
  for (const [id, text] of good) {
    await db.prepare(`INSERT INTO recipes (id, rev, author, body) VALUES (?1, ${NEXT}, ?2, ?3) ON CONFLICT (id) DO NOTHING`).bind(id, me, text).run();
    (await db.prepare('SELECT author FROM recipes WHERE id = ?1').bind(id).first('author') === me ? done : refused).push(id);
  }
  return reply({done, refused});
}
async function api(req, db) {
  const u = new URL(req.url), id = u.pathname.slice('/api/recipes/'.length); await make(db);
  if (u.pathname === '/api/recipes' && req.method === 'GET') {
    const since = Math.max(0, Math.floor(Number(u.searchParams.get('since'))) || 0), {results} = await db.prepare('SELECT id, rev, gone, body FROM recipes WHERE rev > ?1 ORDER BY rev LIMIT ?2').bind(since, PAGE).all();
    return reply({recipes: results.map(r => r.gone ? {id: r.id, gone: true} : {id: r.id, recipe: JSON.parse(r.body)}), rev: results.at(-1)?.rev || since, more: results.length === PAGE, claimed: !!await owner(db)});
  }
  if (u.pathname === '/api/recipes' && req.method === 'POST') return add(req, db);
  if (u.pathname === '/api/claim' && req.method === 'POST') {
    const d = await body(req); if (!d || !KEY.test(d.key)) return reply({error: 'bad'}, 400); const me = await hash(d.key);
    await db.prepare("INSERT INTO meta (k, v) VALUES ('owner', ?1) ON CONFLICT (k) DO NOTHING").bind(me).run(); return reply({owner: await owner(db) === me});
  }
  if (u.pathname.startsWith('/api/recipes/') && ID.test(id)) {
    const r = await db.prepare('SELECT author, gone, body FROM recipes WHERE id = ?1').bind(id).first(); if (!r || r.gone) return reply({error: 'gone'}, 404);
    if (req.method === 'GET') return reply({id, recipe: JSON.parse(r.body)});
    if (req.method === 'DELETE') {
      const key = req.headers.get('x-key') || '', me = KEY.test(key) ? await hash(key) : ''; if (!me || me !== r.author && me !== await owner(db)) return reply({error: 'not yours'}, 403);
      await db.prepare(`UPDATE recipes SET gone = 1, body = '{}', rev = ${NEXT} WHERE id = ?1`).bind(id).run(); return reply({gone: true});
    }
  }
  return reply({error: 'not found'}, 404);
}
export default {
  async fetch(req, env) {
    if (!new URL(req.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: HEAD});
    try { return await api(req, env.DB); } catch (e) { console.error(e); return reply({error: 'broken'}, 500); }
  },
};
