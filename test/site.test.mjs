import test from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { solved, finishes, cost, levers, compare, testsNeeded, wilson } from '../src/lab.js';
import { prepare, search, explain } from '../src/search.js';

execSync('node scripts/build.mjs', { env: { ...process.env, OFFLINE: '1' } });
const index = prepare(JSON.parse(readFileSync('dist/search.json', 'utf8')));
const first = q => search(index, q)[0]?.d.url;
const walk = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]);

test('searches people are likely to try find the right page first', () => {
  for (const [q, url] of [['why do filters lose results', 'why-filtering-breaks-hnsw/'], ['explain ChatGPT', 'understanding-llm-how-it-works/'], ['lego for shops', 'composable-commerce/'], ['semantic search', 'vector-search-ann-hnsw/'],
    ['reranking', 'the-accuracy-booster-demystifying-cross-encoder-reranking/'], ['graphql', 'rest-vs-graphql/'], ['tokeniz', 'tokenization/'], ['contact', 'about/'], ['hobby', 'beyond-work/'], ['ai news', 'https://ai.nayeemuddin.com/'], ['agents in production', 'lab/agent-reliability/'], ['hybrid search', 'lab/hybrid-search/'], ['token cost', 'lab/ai-feature-cost/'], ['evals', 'lab/ai-evals/'], ['learn skills roadmap', 'field-guide/'], ['glossary', 'glossary/']])
    assert.equal(first(q), url, q);
});
test('search copes with empty, unknown and hostile input', () => {
  for (const q of ['', '   ', 'the of', 'zzqx', '<script>alert(1)</script>zz', 'constructor __proto__']) assert.ok(Array.isArray(search(index, q)));
  assert.equal(search(index, 'zzqx').length, 0);
  assert.match(explain(search(index, 'chatgpt')[0].why), /ChatGPT|chatgpt/i);
});
test('every internal link, image and redirect works', () => {
  for (const file of walk('dist').filter(f => f.endsWith('.html') && !f.endsWith('404.html'))) {
    const html = readFileSync(file, 'utf8');
    for (const [, link] of html.matchAll(/(?:href|src|data-index)="([^"#]+)"/g)) {
      if (/^(https?:|mailto:)/.test(link)) continue;
      const target = resolve(dirname(file), link.split('?')[0]);
      assert.ok(existsSync(link.endsWith('/') ? join(target, 'index.html') : target), `${file} -> ${link}`);
    }
    for (const [, to] of html.matchAll(/url=([^"]+)"/g)) if (!to.startsWith('http')) assert.ok(existsSync(join(dirname(file), to, 'index.html')), `${file} forwards to ${to}`);
  }
});
test('old WordPress article addresses still open', () => {
  for (const s of ['sql-vs-nosql', 'tokenization', 'vector-search-ann-hnsw', 'contact', 'onlineeasypay-arrives-on-the-online-shopping-platform-shoponline-com', 'launches-surge-investors-seek-alternatives-to-the-industrys-biggest-names']) assert.ok(existsSync(`dist/${s}/index.html`), s);
});
test('the Lab says what its text claims', () => {
  assert.ok(!solved(0).every(Boolean) && !solved(1).every(Boolean), 'neither end of the slider solves the puzzle');
  assert.ok([.7, .75, .8, .85, .9].every(m => solved(m).every(Boolean)), 'a blend does');
  assert.deepEqual([finishes(.95, 20), finishes(.95, 8), finishes(.95, 20, .8)].map(x => Math.round(x * 100)), [36, 66, 79]);
  const x = { requests: 10000, calls: 1, input: 3000, output: 500, priceIn: 3, priceOut: 15 };
  assert.equal(Math.round(cost(x).month), 4950);
  assert.ok(levers(x).every(([, s]) => s > 0 && s < 4950));
  assert.equal(compare(.84, .9, 50).real, false);
  assert.equal(compare(.84, .9, 1000).real, true);
  assert.ok(Math.abs(testsNeeded(.84, .9) - 490) <= 5, String(testsNeeded(.84, .9)));
  assert.ok(compare(.6, .85, 50).real && !compare(.88, .9, 50).real);
  assert.deepEqual(wilson(45, 50).map(x => Math.round(x * 1000)), [786, 957]);
});
test('the site reads as a personal blog, not a business', () => {
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(`${d}/${f.name}`) : f.name.endsWith('.html') ? [`${d}/${f.name}`] : []);
  for (const f of walk('dist')) {
    const html = readFileSync(f, 'utf8');
    assert.doesNotMatch(html, /\b(how I can help|hire me|work with me|book a call|my (clients|services|agency)|available for|consultant|consulting|CTO|influencer)\b/i, f);
    if (html.includes('<footer')) assert.match(html, /Views are my own/, f);
  }
});
