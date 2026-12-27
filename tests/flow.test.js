// Fitting jobs around each other: one recipe, then a whole meal.
const F = require('../www/flow.js'), a = require('assert'), M = 60000, E = 100000 * M;
const steps = ['Trim the pork.', 'Rub the pork and leave it on the bench for 30 minutes.', 'Heat the smoker to 135°C.', 'Put the pork in the smoker and close the lid.', 'Open the lid only to spritz with water at the 1.5 hour and 3 hour marks.', 'Take it off and rest it for 1 hour.', 'Optional: freeze what is left.'], gaps = [10, 35, 30, 90, 150, 60, 0];
let p = F.plan({steps, gaps, cooker: 'charcoal'}), at = k => p.items.find(x => x.key === k);
a.equal(p.total, 345); a.equal(at(2).off, 5); a.equal(at(3).off, 45); a.equal(at(2).kind, 'fire'); a.match(at(2).text, /^Light the charcoal/);   // lit while the pork sits on the bench
a.deepEqual(p.notes, ['Optional: freeze what is left.']); a.deepEqual(at(4).checks, [225]);       // the 1.5 hour one is when that step starts
let t = F.times(p, E, 15, null), T = k => t.items.find(x => x.key === k);
a.equal(T(0).at, E - 360 * M); a.equal(t.ready, E - 15 * M); a.equal(T(3).free, T(4).at); a.equal(T(1).free, T(3).at);
t = F.times(p, E, 0, {step: 3, at: E - 280 * M}); a.equal(T(3).at, E - 280 * M); a.equal(T(5).at, E - 40 * M); a.equal(t.ready, E + 20 * M); a.equal(T(0).at, E - 345 * M);
// times the cook has changed are kept, and nothing is lit when nothing needs heat
p = F.plan({steps, gaps: [10, 35, 20, 90, 150, 60, 0], usual: gaps, cooker: 'charcoal'}); a.equal(at(2).mins, 20);
p = F.plan({steps: ['Mix it.', 'Chill for 2 hours.'], gaps: [5, 120]}); a.equal(p.total, 125); a.ok(!p.items.some(x => x.kind === 'fire'));
// a version that starts at the grill gets its preparation and its finish from the method as written, and its set-up as the lighting job
const main = {steps, gaps}, v = {steps: ['Place the pork on the cool side.', 'Cook until soft, then rest as in the main method.'], gaps: [50, 300], cooker: 'charcoal', setup: 'Light 30 briquettes.', main};
p = F.plan(v); a.deepEqual(p.items.map(x => x.key), ['p0', 'fire', 'p1', 0, 1, 'm5']); a.equal(at('fire').text, 'Light 30 briquettes.'); a.equal(at(0).mins, 5); a.equal(at(1).mins, 240); a.equal(at('fire').off + 40, at(0).off);
// a whole meal
const mac = F.plan({steps: ['Boil the pasta.', 'Mix in the cheese.', 'Put the dish in the smoker and close the lid.', 'Serve.'], gaps: [15, 10, 40, 5], cooker: 'charcoal'}), veg = F.plan({steps: ['Chop the carrots.', 'Roast until soft.', 'Serve.'], gaps: [20, 40, 5], cooker: 'oven'}), cake = F.plan({steps: ['Mix the batter.', 'Bake for 30 minutes.', 'Cool on a rack.'], gaps: [15, 30, 60], cooker: 'oven'}), pork = F.plan({steps, gaps, cooker: 'charcoal'});
const m = F.meal([{plan: pork, name: 'Pork', type: 'Pork', cooker: 'charcoal', tempC: 135}, {plan: mac, name: 'Mac', type: 'Sides and salads', cooker: 'charcoal', tempC: 205}, {plan: veg, name: 'Carrots', type: 'Sides and salads', cooker: 'oven', tempC: 200}, {plan: cake, name: 'Cake', type: 'Bread and sweets', cooker: 'oven', tempC: 160}], E, 0);
a.ok(m.items.every((x, i) => !i || x.at >= m.items[i - 1].at)); a.ok(m.items.every(x => x.at + (x.kind === 'fire' ? 0 : x.mins) * M <= E));
const hands = m.items.filter(x => x.kind === '' && x.mins > 5).map(x => [x.at, x.at + x.mins * M]).sort((x, y) => x[0] - y[0]); hands.forEach((x, i) => a.ok(!i || x[0] >= hands[i - 1][1], 'two jobs at once'));
const lit = m.items.filter(x => x.kind === 'fire' && x.dish < 2); a.equal(lit.length, 2); a.match(lit[1].text, /still going from the Pork.*205/); a.ok(m.items.find(x => x.dish === 3 && x.kind === 'fire').at < E - 90 * M);   // the cake is out of the way early
a.equal(m.notices.length, 0);
const c = F.meal([{plan: veg, name: 'A', type: 'x', cooker: 'oven', tempC: 200}, {plan: veg, name: 'B', type: 'x', cooker: 'oven', tempC: 120}], E, 0); a.equal(c.notices.length, 1); a.equal(c.notices[0].what, 'oven');
const g = F.bundle(m.items); a.ok(g.length < m.items.length); a.equal(g.flatMap(x => x.items).length, m.items.length);
// a bigger joint: only the hands-off cooking grows, the fire is still ready when the food goes on, and the rest moves along
const q = F.plan({steps, gaps, cooker: 'charcoal'}), big = F.stretch(q, 1.5), o = (l, k) => l.items.find(x => x.key === k); a.equal(F.heat(q).waits, 240); a.equal(big.total, q.total + 120); a.equal(o(big, 3).mins, 135); a.equal(o(big, 4).off, 180); a.equal(o(big, 5).mins, 60); a.equal(o(big, 2).off, o(q, 2).off); a.equal(F.heat(big).waits, 360); a.equal(F.stretch(q, 1), q);
console.log('flow ok');
