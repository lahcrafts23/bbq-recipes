// Reads the cooking steps out loud, with the phone's own voice.
window.Voice = a => {
  'use strict';
  const {plug, say, jot, jotted} = a, web = !plug() && 'speechSynthesis' in window;
  const can = () => !!plug()?.Voice || web;
  const WORDS = {g: ['gram', 'grams'], kg: ['kilo', 'kilos'], ml: ['mil', 'mils'], l: ['litre', 'litres'], tbsp: ['tablespoon', 'tablespoons'], tsp: ['teaspoon', 'teaspoons'], cm: ['centimetre', 'centimetres'], mm: ['millimetre', 'millimetres'], min: ['minute', 'minutes'], mins: ['minute', 'minutes'], h: ['hour', 'hours'], hr: ['hour', 'hours'], hrs: ['hour', 'hours']};
  const PARTS = {'\u00bd': 'half', '\u00bc': 'quarter', '\u00be': 'three quarters', '\u2153': 'third', '\u2154': 'two thirds', '\u215b': 'eighth'};
  // "20 g (1 tbsp) sugar at 180 °C" reads as "20 grams, 1 tablespoon, sugar at 180 degrees".
  const spoken = t => String(t || '').replace(/\u00b0\s*[CF]?\b|\u00b0/g, ' degrees').replace(/(\d)\s*(?:-|\u2013|\u2014)\s*(?=\d)/g, '$1 to ')
    .replace(/(\d)([\u00bd\u00bc\u00be\u2153\u2154\u215b])/g, (m, n, p) => `${n} and ${/^t[hw]/.test(PARTS[p]) && p !== '\u2153' ? '' : 'a '}${PARTS[p]}`).replace(/[\u00bd\u00bc\u00be\u2153\u2154\u215b]/g, p => /[\u00be\u2154]/.test(p) ? PARTS[p] : p === '\u00bd' ? 'half a' : 'a ' + PARTS[p] + ' of a')
    .replace(/\b(\d+(?:\.\d+)?|half a|quarter of a|third of a|eighth of a|half|quarter|third|quarters|thirds|eighth)(\s*)(kg|g|ml|l|tbsp|tsp|cm|mm|mins?|hrs?|h)\b/gi, (m, n, s, u) => `${n} ${WORDS[u.toLowerCase()][n === '1' || / a$/.test(n) ? 0 : 1]}`)
    .replace(/(hours?) (\d+)(?!\s*(?:minutes?|to|\d))/g, '$1 $2 minutes').replace(/\s*[()]\s*/g, ', ').replace(/~/g, 'about ').replace(/&/g, ' and ').replace(/\//g, ' or ').replace(/[*_#\u2022]/g, ' ').replace(/,\s*(?=[,.;:!?]|$)/g, '').replace(/\s+/g, ' ').trim();
  const on = () => can() && jotted('aloud', false) === true;
  async function read(text) {
    try { if (web) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(spoken(text)); u.lang = 'en-NZ'; u.rate = .95; speechSynthesis.speak(u); } else await plug().Voice.say({text: spoken(text)}); }
    catch (e) { console.warn(e); jot('aloud', false); say('This phone has no voice to read with. Install Speech Services by Google from the Play Store, then try again.', true); a.draw(); }
  }
  const stop = () => { try { if (web) speechSynthesis.cancel(); else plug()?.Voice?.stop()?.catch?.(() => {}); } catch {} };
  return {can, on, read, stop, spoken, turn: x => { jot('aloud', x); if (!x) stop(); }};
};
