// Photos of your own cooking: kept on the phone, brightened up there too, with the picture as taken always kept beside it.
(() => {
  const LOOKS = {plain: 'As taken', tasty: 'Tasty', extra: 'Extra tasty'}, SIDE = 1200, clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  // px is RGBA, changed in place. big and small are blurred copies of it, for depth and for fine detail.
  // Everything is measured from the picture first, so a good photo is hardly touched and a dull one gets more help.
  function improve(px, w, h, big, small, level = 1) {
    const hist = new Uint32Array(256), n = w * h, light = (r, g, b) => .299 * r + .587 * g + .114 * b; let sr = 0, sg = 0, sb = 0, sn = 0;
    for (let i = 0; i < px.length; i += 4) { const l = light(px[i], px[i + 1], px[i + 2]); hist[l | 0]++; if (l > 25 && l < 235) { sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; sn++; } }
    const at = share => { let c = 0; for (let v = 0; v < 256; v++) { c += hist[v]; if (c >= share * n) return v; } return 255; };
    const lo = Math.min(at(.004), 45) * .55, hi = Math.max(at(.996), 130), mid = clamp((at(.5) - lo) / (hi - lo), .02, .98);
    // A dark photo is lifted towards the middle, and a washed-out one brought down a little.
    const gamma = clamp(Math.log(.5) / Math.log(mid), .58, 1.02), lift = 1 + (gamma - 1) * (mid < .5 ? .8 : .5);
    // Food is warm, so only a cold, green or very yellow cast is pulled back, and only part of the way.
    const grey = sn ? (sr + sg + sb) / 3 : 1, fix = (s, warm) => sn && s ? clamp(1 + (grey * warm / s - 1) * .35, .88, 1.14) : 1, wr = fix(sr, 1.17), wg = fix(sg, 1), wb = fix(sb, .82);
    const table = new Float32Array(256); for (let v = 0; v < 256; v++) { let x = Math.pow(clamp((v - lo) / (hi - lo), 0, 1), lift); const s = x * x * (3 - 2 * x); table[v] = x + (s - x) * .28 * level; }
    const noisy = lift < .8 ? .5 : 1, deep = .3 * level, fine = .45 * level * noisy, pop = .45 * level;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const l0 = light(px[i], px[i + 1], px[i + 2]), more = clamp((l0 - light(big[i], big[i + 1], big[i + 2])) * deep + (l0 - light(small[i], small[i + 1], small[i + 2])) * fine, -28, 28) / 255;
      let r = table[clamp(px[i] * wr, 0, 255) | 0] + more, g = table[clamp(px[i + 1] * wg, 0, 255) | 0] + more, b = table[clamp(px[i + 2] * wb, 0, 255) | 0] + more;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), sat = max > 0 ? (max - min) / max : 0, l = light(r, g, b);
      // Dull colours gain most, strong ones hardly, and blue (plates, shadows) loses a little.
      const k = 1 + (b > r && b > g ? -.12 * level : pop * (1 - sat) * (sat > .08 ? 1 : sat / .08));
      const dx = x / w - .5, dy = y / h - .5, edge = 1 - .22 * level * clamp((dx * dx + dy * dy) * 2 - .3, 0, 1);
      px[i] = clamp((l + (r - l) * k) * edge, 0, 1) * 255; px[i + 1] = clamp((l + (g - l) * k) * edge, 0, 1) * 255; px[i + 2] = clamp((l + (b - l) * k) * edge, 0, 1) * 255;
    }
    return px;
  }
  const board = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Shrunk and stretched back: a soft blur every browser can do.
  function blurred(c, by) {
    const s = board(c.width / by, c.height / by), o = board(c.width, c.height); let t = c;
    while (t.width > s.width * 2) { const half = board(t.width / 2, t.height / 2); half.getContext('2d').drawImage(t, 0, 0, half.width, half.height); t = half; }
    s.getContext('2d').drawImage(t, 0, 0, s.width, s.height); const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, o.width, o.height);
    return x.getImageData(0, 0, o.width, o.height).data;
  }
  async function open(src) { const im = new Image(); im.src = src; await im.decode(); const c = board(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); return c; }
  // The finished picture and the small square for lists, both made from the picture as taken.
  function finish(from, look) {
    const c = board(from.width, from.height), x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(from, 0, 0);
    if (look === 'tasty' || look === 'extra') { const d = x.getImageData(0, 0, c.width, c.height); improve(d.data, c.width, c.height, blurred(c, 24), blurred(c, 2.5), look === 'extra' ? 1.7 : 1); x.putImageData(d, 0, 0); }
    const t = board(192, 192), side = Math.min(c.width, c.height); t.getContext('2d').drawImage(c, (c.width - side) / 2, (c.height - side) / 2, side, side, 0, 0, 192, 192);
    return {best: look === 'plain' ? '' : c.toDataURL('image/jpeg', .86), thumb: t.toDataURL('image/jpeg', .8)};
  }
  async function read(file) {
    const im = await createImageBitmap(file), s = Math.min(1, SIDE / Math.max(im.width, im.height)), c = board(im.width * s, im.height * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close?.(); return {data: c.toDataURL('image/jpeg', .88), look: 'tasty', ...finish(c, 'tasty')};
  }

  // A smaller copy to share: only the picture, with nothing about where or when it was taken.
  async function toShare(src, page) {
    const from = await open(src), cut = d => d.slice(d.indexOf(',') + 1); let data = '';
    for (const [side, q] of [...(page ? [[1600, .72], [1400, .65]] : []), [1100, .8], [1000, .7], [800, .65], [640, .55]]) { const s = Math.min(1, side / Math.max(from.width, from.height)), c = board(from.width * s, from.height * s), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, c.width, c.height); data = cut(c.toDataURL('image/jpeg', q)); if (data.length < 370000) break; }
    const t = board(192, 192), side = Math.min(from.width, from.height); t.getContext('2d').drawImage(from, (from.width - side) / 2, (from.height - side) / 2, side, side, 0, 0, 192, 192);
    let thumb; for (const q of [.7, .5, .3]) { thumb = cut(t.toDataURL('image/jpeg', q)); if (thumb.length < 22000) break; }
    return {data, thumb};
  }
  window.Pics = ({h, pic, save}) => {
    // Small ones are all kept ready so lists do not flicker; only a few big ones, to spare the phone's memory.
    const small = new Map(), large = new Map(), coming = new Map();
    const keep = p => { small.set(p.id, p.thumb); large.delete(p.id); large.set(p.id, p.best || p.data); if (large.size > 10) large.delete(large.keys().next().value); return p; };
    const load = id => {
      if (!coming.has(id)) coming.set(id, (async () => {
        const p = await pic(id); if (!p?.data) return null;
        const look = Object.hasOwn(LOOKS, p.look) ? p.look : 'plain';
        if (p.thumb && (look === 'plain' || p.best)) return keep(p);
        const q = {...p, look, ...finish(await open(p.data), look)}; await save((_, m, s) => s.put(q)).catch(e => console.error(e)); return keep(q);
      })().finally(() => coming.delete(id)));
      return coming.get(id);
    };
    const img = (id, o = {}) => {
      const e = h('img', {class: o.small ? 'thumb' : 'pic', alt: o.alt ?? 'Your photo'}), ready = (o.small ? small : large).get(id);
      if (ready) e.src = ready; else load(id).then(p => { if (p) e.src = o.small ? p.thumb : p.best || p.data; else e.remove(); }).catch(x => { console.error(x); e.remove(); });
      return e;
    };
    return {LOOKS, img, read, keep, async pack(id, page) { const p = await load(id); return p && toShare(p.best || p.data, page); },
      async page(src) { return {data: src, look: 'plain', ...finish(await open(src), 'plain')}; }, look: async id => (await load(id), (await pic(id))?.look) || 'plain', forget: id => { small.delete(id); large.delete(id); },
      async change(id, look) { const p = await pic(id); if (!p?.data) return; const q = {...p, look, ...finish(await open(p.data), look)}; await save((_, m, s) => s.put(q)); keep(q); }};
  };
  window.Pics.improve = improve; window.Pics.finish = finish; window.Pics.open = open;
})();
