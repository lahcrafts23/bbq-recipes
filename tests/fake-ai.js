// The real server with a pretend AI in place of Cloudflare's, so the tests cost nothing and need no account.
import site from '../site/worker.js';
const say = d => ({output: [{type: 'reasoning', content: [{text: 'hmm'}]}, {type: 'message', content: [{type: 'output_text', text: 'Fine.\n```json\n' + JSON.stringify(d) + '\n```'}]}], usage: {input_tokens: 1500, output_tokens: 1000}});
const run = async (model, o) => {
  if (/whisper/.test(model)) { const n = atob(o.audio.slice(0, 60)); if (n.slice(0, 4) !== 'RIFF') throw new Error('5000: not sound'); return {text: ` two tablespoons of honey ${Math.round((o.audio.length * .75 - 44) / 32000)}. `}; }
  if (/gemma|scout/.test(model)) { const c = o.messages.at(-1).content, pics = Array.isArray(c) ? c.filter(x => x.type === 'image_url').length : 0, ok = (text, n) => ({choices: [{message: {content: text}}], usage: {prompt_tokens: 1000 * (n || 1), completion_tokens: 400}});
    if (/supermarket receipts/.test(o.messages[0].content)) return ok(pics > 1 ? 'NO RECEIPT' : 'PAK\'nSAVE Albany\nplain flour | 2.49 | 1.5 kg | 1\nbutter | 17.98 | 500 g | 2\ncabbage | 3.50 | | 1\nbeef brisket | 92.00 | 5 kg | 1\nshampoo | 6.00 | 350 ml | 1', pics);
    if (/^You find the recipe/.test(o.messages[0].content)) return ok(/boerewors/.test(c) ? 'NONE' : /bakesale/.test(c) ? 'WORDS\nBakesale slice\nIngredients\n200 g flour\n100 g sugar\nMethod\n1. Mix.' : `PAGE 1 ${/cousin/.test(c) ? 'CLOSE' : 'SAME'}\nRanch fried chicken\nServes: 4\n\nIngredients\nMarinade:\n500 ml buttermilk\n1 egg\n\nMethod\n1. Marinate the chicken for 4 hours.\n2. Fry it to 75 °C.`);
    if (/^Copy out the recipe in these words[^\n]*\s*Ranch thighs/.test(c)) return ok('Ranch thighs\n\nIngredients\nMarinade:\nbuttermilk\negg\npickle juice\nRanch:\nmayo\ndill\n\nMethod\n1. Marinate the thighs.\n2. Mix and chill.');
    if (/nothing here/.test(c)) return ok('NO RECIPE'); if (/reader broken/.test(c)) throw new Error('5000: no'); if (/reader spent/.test(c)) throw new Error('4006: you have used up your daily free allocation');
    if (/chorizo/.test(c)) return ok('Muddle (2 people\nServes: 2\nIngredients\n500 g peeled prawns\n[unclear] Paprika\n100 g butter\nMethod\nNote: Mussels can be added.'); return ok(`Seafood boil\nServes: 2\n\nIngredients\n1 mild chorizo\n500 g peeled prawns\n${pics || 'text'} eggs\n8 baby potatoes\n\nMethod\n1. Boil the potatoes for 10 min.\n2. Add the rest.${pics === 2 ? '\nMORE RECIPES' : ''}`, pics); }
  const t = o.input || o.messages.at(-1).content;
  if (/^You write recipes/.test(o.instructions)) return {output: [{type: 'message', content: [{type: 'output_text', text: /gibberish/.test(t) ? 'NO RECIPE' : 'Boerewors rolls  \nServes: 4\n\n**Ingredients**\n\n*Rolls:*\n- 1\u202fkg boerewors\n- 6 rolls\n\n**Method**\n\n1. **Grill the sausage**\n   - Use medium heat.\n   - Turn it often.\n\n2. Put it in the rolls.'}]}], usage: {input_tokens: 500, output_tokens: 700}};
  if (/spent please/.test(t)) throw new Error('4006: you have used up your daily free allocation of 10,000 neurons');
  if (/broken please/i.test(t) || /second please/.test(t) && /gpt/.test(model)) throw new Error('5000: no');
  if (/second please/.test(t)) return {response: {bbq: 1, works: 'yes', answer: 'From the second one.', changes: []}, usage: {prompt_tokens: 100, completion_tokens: 100}};
  const temp = c => say({bbq: 1, works: 'yes', answer: `Cook it to ${c}.`, changes: [], steps: [`Cook it to ${c} °C.`, 'Rest it.'], minutes: [60, 10], coreTempC: c}); if (/hotter please/i.test(t)) return temp(76); if (/cooler please/i.test(t)) return temp(60);
  if (/silly please/i.test(t)) return say({bbq: 1, works: 'yes', answer: 'It is all there.', changes: [], steps: null, minutes: [60, 10], prepMin: 20, cookMin: 300, cookTempC: 120, coreTempC: 60});
  if (/edits please/i.test(t)) return say({bbq: 1, works: 'yes', answer: 'Rest it longer.', changes: [], edits: [{do: 'change', step: 2, text: '2. Rest it, covered. (20 min)', minutes: 20}, {do: 'add', step: 1, text: 'Turn it once.', minutes: 5}, {do: 'remove', step: 9}], prepMin: null, cookMin: 60});
  if (/msggone please/i.test(t)) return say({bbq: 1, works: 'yes', answer: 'Remove MSG.', changes: [{do: 'remove', n: 3, item: 'MSG'}], edits: [{do: 'change', step: 1, text: 'Mix the cumin (excluding MSG) in a bowl.'}]});
  if (/^Finish this recipe/.test(t)) return say(/Only its ingredients/.test(t) ? {bbq: 1, works: 'yes', name: 'Chicken fried rice', steps: ['Fry the chicken thighs for 10 minutes, until 74 \u00b0C in the middle.', 'Stir in the rice and soy sauce.'], serves: 3, prepMin: 10, cookMin: 15, heatC: null, middleC: 65} : {bbq: 1, works: 'yes', name: 'Nameless stew', steps: []});
  if (/^Sort this recipe into/.test(t)) { const sorted = (name, ingredients, steps, more) => say({bbq: 1, works: 'yes', name, ingredients, steps, ...more});
    if (/gibberish/.test(t)) return say({bbq: 1, works: 'no'});
    if (/chorizo/.test(t)) return sorted('Muddle', ['500 g peeled prawns', '[unclear] Paprika', '100 g butter'], ['Note: Mussels can be added.'], {serves: 2});
    return sorted('Ranch thighs', ['Marinade:', 'buttermilk', 'egg', 'pickle juice', 'Ranch:', 'mayo', 'dill'], ['Marinate the thighs.', 'Mix and chill.']); }
  if (/Ingredients that need an amount/.test(t)) return say({bbq: 1, works: 'yes', serves: 2, amounts: [{n: 1, amount: '500 g'}, {n: 2, amount: 'plenty'}, {n: 3, amount: '30 g'}, {n: 9, amount: '5 g'}]});
  if (/has no cooking steps/.test(t)) return say({bbq: 1, works: 'yes', answer: 'Boiled.', changes: [], edits: [{do: 'add', step: 0, text: 'Boil the potatoes for 10 min.', minutes: 10}, {do: 'add', step: 0, text: 'Add the prawns.', minutes: 3}, {do: 'add', step: 0, text: 'Serve.', minutes: 0}], prepMin: 5, cookMin: 13});
  if (/nothing please/i.test(t)) return say({bbq: 1, works: 'yes', answer: 'It is all there.', changes: [], steps: null, minutes: []});
  if (/waffle please/.test(t)) return say({nope: 1});
  if (/^Rewrite this recipe/.test(t)) return say({bbq: 1, works: 'yes', answer: 'Less smoke.', version: {setup: 'Fan oven.', steps: ['Heat the oven.', 'Bake it.'], minutes: [15, 180], tempC: 140, cookMin: 180}, tips: []});
  return say({bbq: 1, works: 'yes', answer: 'Limes are sharper.', changes: [{do: 'change', n: 1, item: 'cabbage, red', amount: 2, unit: 'whole'}, {do: 'add', item: 'lime juice', amount: 30, unit: 'ml', grams: 30, gPerMl: 1}], tips: [], steps: ['Mix it with the lime.'], minutes: [15], prepMin: 15, cookMin: null, cookTempC: null, coreTempC: null});
};
export default {fetch: (q, env, c) => site.fetch(q, {...env, AI: {run}}, c)};

// Pretend pages for links, so the tests do not call the real ones.
const real = globalThis.fetch, html = (t, h = {}) => new Response(t, {headers: {'content-type': 'text/html', ...h}});
globalThis.fetch = async (u, o) => { u = String(u?.url || u);
  if (u.includes('api.tavily.com')) { const h = new Headers(o.headers), q = JSON.parse(o.body); if (/wrong/.test(h.get('authorization') || '')) return new Response('{}', {status: 401}); if (!h.get('authorization') && !h.get('x-tavily-access-mode')) return new Response('{}', {status: 400}); if (/toobusy/.test(q.query)) return new Response('{}', {status: 429});
    return Response.json({results: /gibberish/.test(q.query) ? [] : [{url: 'https://10.0.0.1/x', title: 'Bad', raw_content: 'Ingredients 1 2 3 4'}, {url: 'https://samcooks.example/ranch-chicken', title: 'Ranch chicken', raw_content: 'Ranch fried chicken\nIngredients\n500 ml buttermilk\n1 egg\n75 C'}]}); }
  if (u.includes('Teaser1')) return html('<meta property="og:title" content="Sam Cooks on Instagram: &quot;Crispy ranch chicken&quot;"><meta property="og:description" content="Crispy ranch fried chicken, full recipe and video coming soon">');
  if (u.includes('locked')) return html('<title>Login</title>'); if (u.includes('hop.example')) return new Response(null, {status: 302, headers: {location: 'https://www.instagram.com/reel/Dumpling1/'}}); if (u.includes('inside.example')) return new Response(null, {status: 302, headers: {location: 'https://10.0.0.1/secret'}}); if (u.includes('pic.example')) return new Response('x', {headers: {'content-type': 'image/png'}});
  if (u.includes('Dumpling1')) return html('<meta property="og:description" content="Pork dumplings with chilli sauce.\n\nIngredients:\u2028400g minced pork\u20281 tsp soy sauce\u202830 wrappers\n\nMethod\n1. Mix the pork and soy.\n2. Fill the wrappers and steam for 8 min.">');
  if (/example/.test(u)) throw new Error('no such page'); return real(u, o); };
