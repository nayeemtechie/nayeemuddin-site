// The Lab: small models visitors can play with. The maths is exported so the tests can check it.

// ---------- Hybrid search ----------
// Vector dimensions: footwear, running, warmth, beach, casual, red, accessory, trail. Hand-made, not from a real model.
export const PRODUCTS = [
  { name: 'Red trail running shoes', text: 'red running shoes grip mud', v: [.75, .6, 0, 0, 0, .15, 0, .35] },
  { name: 'Blue road running shoes', text: 'blue running shoes cushioned road', v: [.8, .75, 0, 0, 0, 0, 0, 0] },
  { name: 'Red canvas sneakers', text: 'red canvas sneakers everyday', v: [.5, 0, 0, 0, .9, .2, 0, 0] },
  { name: 'Fleece-lined surf poncho', text: 'fleece lined hooded poncho for cold evenings at the beach', v: [0, 0, .85, .55, .2, 0, 0, 0] },
  { name: 'Striped beach towel', text: 'striped towel for warm days at the beach', v: [0, 0, .15, .9, .1, 0, .2, 0] },
  { name: 'Running belt RX-4471', text: 'running belt phone pocket rx-4471', v: [0, .4, 0, 0, 0, 0, .75, .05] },
  { name: 'Running belt RX-4417', text: 'running belt phone pocket rx-4417', v: [0, .4, 0, 0, 0, 0, .75, 0] }
];
export const QUERIES = [
  { q: 'something warm for the beach at night', want: 3, v: [0, 0, .9, .6, .1, 0, 0, 0] },
  { q: 'sneakers for jogging', want: 1, v: [.8, .7, 0, 0, .1, 0, 0, 0] },
  { q: 'red running shoes', want: 0, v: [.8, .7, 0, 0, 0, .2, 0, 0] },
  { q: 'rx-4471', want: 5, v: [0, .4, 0, 0, 0, 0, .75, 0] }
];
const STOP = new Set(['for', 'the', 'at', 'a', 'something', 'after']);
const tokens = s => s.toLowerCase().split(/\s+/).filter(w => !STOP.has(w));
const cosine = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0) / (Math.hypot(...a) * Math.hypot(...b));
export function blend(query, meaning) {
  const docs = PRODUCTS.map(p => tokens(p.text)), avg = docs.reduce((t, d) => t + d.length, 0) / docs.length;
  const bm25 = docs.map(d => tokens(query.q).reduce((t, w) => {
    const tf = d.filter(x => x === w).length, df = docs.filter(x => x.includes(w)).length;
    return tf ? t + Math.log(1 + (docs.length - df + .5) / (df + .5)) * tf * 2.2 / (tf + 1.2 * (.25 + .75 * d.length / avg)) : t;
  }, 0));
  const top = Math.max(...bm25) || 1;
  return PRODUCTS.map((p, i) => {
    const words = (1 - meaning) * bm25[i] / top, sense = meaning * cosine(query.v, p.v);
    return { i, name: p.name, words, sense, score: words + sense };
  }).sort((a, b) => b.score - a.score);
}
export const solved = m => QUERIES.map(q => blend(q, m)[0].i === q.want);

// ---------- Agent reliability ----------
// Each step succeeds with chance p. A check catches some mistakes, and a caught step gets one more try.
export const finishes = (p, steps, caught = 0) => (p + (1 - p) * caught * p) ** steps;

// ---------- Cost of an AI feature ----------
export const CACHED_PRICE = .1, SMALL_PRICE = .2;
export function cost({ requests, calls, input, output, priceIn, priceOut, cached = 0, small = 0 }) {
  const perCall = (input * (1 - cached + cached * CACHED_PRICE) * priceIn + output * priceOut) / 1e6;
  const perRequest = perCall * calls * (1 - small + small * SMALL_PRICE);
  return { perRequest, month: perRequest * requests * 30 };
}
export function levers(x) {
  const now = cost(x).month, saved = change => now - cost({ ...x, ...change }).month;
  return [
    ['Halve the text you send', saved({ input: x.input / 2 })],
    ['Halve the length of answers', saved({ output: x.output / 2 })],
    ['Reuse half of the input from a cache', saved({ cached: .5 })],
    ['Send 70% of requests to a smaller model', saved({ small: .7 })]
  ].sort((a, b) => b[1] - a[1]);
}

// ---------- Comparing two AI versions ----------
export function wilson(passed, n, z = 1.96) {
  const p = passed / n, d = 1 + z * z / n, mid = (p + z * z / (2 * n)) / d, half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [Math.max(0, mid - half), Math.min(1, mid + half)];
}
export function compare(a, b, n) {
  const pa = Math.round(a * n) / n, pb = Math.round(b * n) / n, avg = (pa + pb) / 2, se = Math.sqrt(2 * avg * (1 - avg) / n);
  return { a: [pa, ...wilson(pa * n, n)], b: [pb, ...wilson(pb * n, n)], real: se > 0 && Math.abs(pb - pa) / se >= 1.96 };
}
export function testsNeeded(a, b) {
  const avg = (a + b) / 2;
  return a === b ? Infinity : Math.ceil((1.96 * Math.sqrt(2 * avg * (1 - avg)) + .8416 * Math.sqrt(a * (1 - a) + b * (1 - b))) ** 2 / (a - b) ** 2);
}

// ---------- Page wiring ----------
if (typeof document !== 'undefined') {
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  const pct = x => Math.round(x * 100) + '%';
  const usd = (n, d = n < 1 ? 4 : 0) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d });

  for (const box of document.querySelectorAll('[data-lab=hybrid]')) {
    const tabs = box.querySelector('.asks'), list = box.querySelector('ol'), slide = box.querySelector('input'), verdict = box.querySelector('.verdict');
    let current = 0;
    const buttons = QUERIES.map((q, i) => { const b = el('button'); b.type = 'button'; b.append(el('i'), el('span', q.q)); b.addEventListener('click', () => { current = i; draw(); }); tabs.append(b); return b; });
    function draw() {
      const m = slide.value / 100, right = solved(m), n = right.filter(Boolean).length;
      slide.setAttribute('aria-valuetext', `${pct(m)} meaning, ${pct(1 - m)} words`);
      buttons.forEach((b, i) => { b.setAttribute('aria-pressed', i === current); b.firstChild.textContent = right[i] ? '✓' : '✕'; b.className = right[i] ? 'ok' : 'miss'; b.setAttribute('aria-label', `${QUERIES[i].q}: ${right[i] ? 'right product first' : 'wrong product first'}`); });
      list.replaceChildren(...blend(QUERIES[current], m).slice(0, 4).map(r => {
        const li = el('li'), bar = el('span', null, 'bar'), a = el('i', null, 'w'), s = el('i', null, 's');
        a.style.width = r.words * 100 + '%'; s.style.width = r.sense * 100 + '%'; bar.append(a, s); bar.setAttribute('aria-hidden', 'true');
        li.append(el('b', r.name)); if (r.i === QUERIES[current].want) li.append(el('em', 'what they wanted')); li.append(bar); return li;
      }));
      verdict.textContent = n === 4 ? 'All 4 searches now show the right product first.' : `${n} of 4 searches show the right product first. ${slide.value < 50 ? 'Try more meaning.' : 'Try fewer guesses, more words.'}`;
      verdict.classList.toggle('won', n === 4);
    }
    slide.addEventListener('input', draw); draw(); box.hidden = false;
  }

  for (const box of document.querySelectorAll('[data-lab=agent]')) {
    const get = n => box.querySelector(`[name=${n}]`), grid = box.querySelector('.grid'), out = box.querySelector('.big'), note = box.querySelector('.note');
    const cells = Array.from({ length: 100 }, () => grid.appendChild(el('i')));
    function draw() {
      const p = get('p').value / 100, steps = +get('steps').value, caught = get('caught').value / 100, r = finishes(p, steps, caught), n = Math.round(r * 100);
      for (const [k, t] of [['p', get('p').value + '%'], ['steps', String(steps)], ['caught', pct(caught)]]) box.querySelector(`[data-out=${k}]`).textContent = t;
      cells.forEach((c, i) => { c.className = i < n ? 'on' : ''; });
      out.textContent = `${n} of 100 jobs finish correctly`;
      const plain = finishes(p, steps);
      note.textContent = caught ? `Without the check it would be ${Math.round(plain * 100)} of 100.` : 'Now turn up the last slider: check each step and retry when the check finds a mistake.';
    }
    box.addEventListener('input', draw); draw(); box.hidden = false;
  }

  for (const box of document.querySelectorAll('[data-lab=cost]')) {
    const out = box.querySelector('.big'), note = box.querySelector('.note'), list = box.querySelector('ol');
    function draw() {
      const x = {}; let ok = true;
      for (const i of box.querySelectorAll('input')) { const v = i.valueAsNumber, good = v >= 0 && v <= +i.max; i.setAttribute('aria-invalid', !good); if (!good) ok = false; x[i.name] = v; }
      if (!ok) { out.textContent = 'Check the marked number'; note.textContent = 'Each box needs a number that isn’t negative or extremely large.'; list.replaceChildren(); return; }
      const c = cost(x), best = levers(x), top = best[0][1] || 1;
      out.textContent = `${usd(c.month)} a month`; note.textContent = `${usd(c.perRequest)} for each request`;
      list.replaceChildren(...best.map(([t, s]) => { const li = el('li'), bar = el('span', null, 'bar'), f = el('i', null, 's'); f.style.width = s / top * 100 + '%'; bar.append(f); bar.setAttribute('aria-hidden', 'true'); li.append(el('b', t), el('em', `saves ${usd(s)}`), bar); return li; }));
    }
    box.addEventListener('input', draw); draw(); box.hidden = false;
  }

  for (const box of document.querySelectorAll('[data-lab=evals]')) {
    const get = n => box.querySelector(`[name=${n}]`), out = box.querySelector('.big'), note = box.querySelector('.note');
    const SIZES = [10, 20, 30, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 2000, 5000];
    function draw() {
      const n = SIZES[get('n').value], a = get('a').value / 100, b = get('b').value / 100, r = compare(a, b, n);
      get('n').setAttribute('aria-valuetext', `${n} tests`);
      for (const [k, t] of [['n', n.toLocaleString('en-US')], ['a', pct(a)], ['b', pct(b)]]) box.querySelector(`[data-out=${k}]`).textContent = t;
      for (const k of ['a', 'b']) {
        const [p, lo, hi] = r[k], row = box.querySelector(`[data-row=${k}]`), span = row.querySelector('.span'), dot = row.querySelector('.dot');
        span.style.left = lo * 100 + '%'; span.style.width = (hi - lo) * 100 + '%'; dot.style.left = p * 100 + '%';
        row.querySelector('em').textContent = `somewhere from ${pct(lo)} to ${pct(hi)}`;
      }
      const need = testsNeeded(a, b);
      out.textContent = a === b ? 'No gap to find' : r.real ? `Version ${b > a ? 'B' : 'A'} looks better` : 'Too close to call';
      note.textContent = a === b ? 'Give the versions different scores.' : `A gap of ${Math.round(Math.abs(b - a) * 100)} points needs about ${need.toLocaleString('en-US')} tests for each version.`;
    }
    box.addEventListener('input', draw); draw(); box.hidden = false;
  }
}
