// Builds the site into dist/. Internal links are written as /path/ and made relative at the end,
// so the site works at any address: nayeemuddin.com, a github.io sub-path or a local folder.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';
import { marked } from 'marked';

const cfg = JSON.parse(readFileSync('site.config.json', 'utf8'));
const OUT = 'dist', INDEX = process.env.EXPLICIT_INDEX ? 'index.html' : '';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = d => new Date(d + 'T00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
// A topic appears on the site once it has its first article.
const TOPICS = {
  'AI in production': 'What it takes to move AI from a good demo to something people can rely on.',
  'How AI works': 'What is going on inside the tools everyone is using, without the maths.',
  'Search and relevance': 'How search finds the right thing, from vector indexes to reranking.',
  'Software architecture': 'How modern software is put together, and how to choose between the options.',
  'Technology decisions': 'How to weigh up the options when there’s no perfect answer.'
};

export function parse(file) {
  const m = readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: the file must start with --- and the title, description, topic and date`);
  const meta = Object.fromEntries(m[1].split('\n').map(l => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  return { ...meta, body: m[2].trim() };
}
const articles = readdirSync('content/articles').filter(f => f.endsWith('.md')).map(f => {
  const a = { slug: f.slice(0, -3), ...parse('content/articles/' + f) };
  for (const k of ['title', 'description', 'topic', 'date']) if (!a[k]) throw new Error(`${f}: add a ${k}`);
  if (!/^[a-z0-9-]+$/.test(a.slug)) throw new Error(`${f}: use lowercase letters, digits and hyphens in the file name`);
  if (!TOPICS[a.topic]) throw new Error(`${f}: topic must be one of ${Object.keys(TOPICS).join(', ')}`);
  if (!/^\d{4}-\d\d-\d\d$/.test(a.date) || isNaN(Date.parse(a.date))) throw new Error(`${f}: write the date as YYYY-MM-DD`);
  if (/!\[\s*\]/.test(a.body)) throw new Error(`${f}: describe every image`);
  a.minutes = Math.max(1, Math.round(a.body.split(/\s+/).length / 220));
  return a;
}).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
const labs = ['hybrid-search', 'agent-reliability', 'ai-evals', 'ai-feature-cost'].map(slug => ({ slug, ...parse(`content/lab/${slug}.md`) }));
for (const a of articles) if (a.lab && !labs.some(l => l.slug === a.lab)) throw new Error(`${a.slug}: there is no lab called ${a.lab}`);
const guide = JSON.parse(readFileSync('content/field-guide.json', 'utf8'));
const glossary = JSON.parse(readFileSync('content/glossary.json', 'utf8'));
const about = parse('content/about.md'), beyond = parse('content/beyond-work.md');

// Latest headlines from the project feeds. If a feed is down, the last saved copy is used.
const unxml = s => s.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/g, "'").replace(/&amp;/g, '&').trim();
const firstStory = s => /^No stories/.test(s) ? '' : s.match(/[.!?] ([A-Z][\w .&-]{1,28}): (.+?)(?=\. [A-Z][\w .&-]{1,28}: |$)/)?.[2] || '';
export function headlines(xml, origin) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, x]) => {
    const get = t => unxml(x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] || '');
    // AI Pulse names each edition by its date, so use the first story named in its description, and skip days without one.
    const dated = /^\w+day, \d/.test(get('title'));
    return { title: dated ? firstStory(get('description')) : get('title'), link: get('link'), date: new Date(get('pubDate')) };
  }).filter(i => i.title && i.link.startsWith(origin) && !isNaN(i.date)).sort((a, b) => b.date - a.date).slice(0, 3);
}
for (const p of cfg.projects) {
  const saved = `content/feeds/${p.id}.xml`;
  let xml = existsSync(saved) ? readFileSync(saved, 'utf8') : '';
  if (!process.env.OFFLINE) try {
    const r = await fetch(p.feed, { signal: AbortSignal.timeout(10000) });
    const text = r.ok ? await r.text() : '';
    if (headlines(text, p.url).length) xml = text; else console.warn(`${p.name}: using saved headlines (status ${r.status})`);
  } catch (e) { console.warn(`${p.name}: using saved headlines (${e.name})`); }
  p.latest = headlines(xml, p.url);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const f of ['img', 'fonts', 'style.css', 'search.js', 'page.js', 'lab.js', 'icon.svg', 'share.png']) if (existsSync('src/' + f)) cpSync('src/' + f, `${OUT}/${f}`, { recursive: true });
const version = createHash('sha256').update(readFileSync('src/style.css')).digest('hex').slice(0, 8);

const pages = [], cards = [];
function relative(html, path) {
  const up = path === '404' ? cfg.url + '/' : '../'.repeat(path.split('/').filter(Boolean).length) || './';
  return html.replace(/(href|src|data-index)="\/(?!\/)([^"]*)"/g, (_, a, p) => `${a}="${up}${p}${p === '' || p.endsWith('/') ? INDEX : ''}"`);
}
function write(path, html) {
  const file = path === '404' ? `${OUT}/404.html` : `${OUT}/${path}index.html`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, relative(html, path));
}
function page(path, { title, description, body, type = 'website', data, cls = '' }) {
  const url = `${cfg.url}/${path === '404' ? '' : path}`;
  const nav = [['Articles', 'articles/'], ['Lab', 'lab/'], ['Field guide', 'field-guide/'], ['Glossary', 'glossary/'], ['About', 'about/']];
  // Each page gets its own preview picture for LinkedIn. scripts/cards.mjs draws it; the general one is the fallback.
  const card = `cards/${path.replace(/\/$/, '').replace(/\//g, '-') || 'home'}.png`;
  if (path !== '404') { pages.push(url); cards.push({ file: card, title: path ? title : HEADLINE }); }
  write(path, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${path === '404' ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="${type}"><meta property="og:site_name" content="${esc(cfg.name)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${cfg.url}/${path === '404' ? 'share.png' : card}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.name)}" href="/feed.xml">
<link rel="stylesheet" href="/style.css?v=${version}">
${data ? `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body${cls ? ` class="${cls}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<header><div class="wrap"><a class="name" href="/">${esc(cfg.name)}</a><nav aria-label="Main">${nav.map(([t, p]) => `<a href="/${p}"${path.startsWith(p) ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></div></header>
<main id="main">${body}</main>
<footer><div class="wrap"><p>A personal blog by ${esc(cfg.name)}. <a href="/about/">Views are my own.</a></p><p><a href="/projects/">Side projects</a><a href="/beyond-work/">Beyond work</a><a href="${cfg.linkedin}" rel="me">LinkedIn</a><a href="${cfg.github}" rel="me">GitHub</a><a href="/feed.xml">RSS</a></p></div></footer>
${cls === 'home' ? '<script type="module" src="/page.js"></script>\n' : ''}${body.includes('data-lab=') ? '<script type="module" src="/lab.js"></script>\n' : ''}</body>
</html>
`);
}

const HEADLINE = 'Learn how AI works by trying it';
const item = (a, h = 'h3') => `<li><${h}><a href="/${a.slug}/">${esc(a.title)}</a></${h}><p>${esc(a.description)}</p><small>${a.minutes} min read</small></li>`;
const panel = (p, detail) => `<article class="panel ${p.id}"><h3><a href="${p.url}">${esc(p.name)}</a></h3><p>${esc(p.about)}</p>${detail ? `<h4>How it works</h4><p>${esc(p.built)}</p>` : ''}
${p.latest.length ? `<h4>Latest</h4><ul>${p.latest.map(i => `<li><a href="${esc(i.link)}">${esc(i.title)}</a></li>`).join('')}</ul>` : ''}<p class="rhythm">${esc(p.rhythm)}</p></article>`;
const person = { '@context': 'https://schema.org', '@type': 'Person', name: cfg.name, alternateName: cfg.shortName, url: cfg.url, sameAs: [cfg.linkedin, cfg.github], knowsAbout: ['Generative AI', 'Ecommerce search', 'Personalization', 'Recommendation systems', 'Software architecture'] };
const range = (name, label, min, max, step, value) => `<label><span>${label} <output data-out="${name}"></output></span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
const number = (name, label, value, max, step = 1) => `<label><span>${label}</span><input type="number" inputmode="decimal" name="${name}" value="${value}" min="0" max="${max}" step="${step}"></label>`;
const WIDGETS = {
  hybrid: `<div class="lab" data-lab="hybrid" hidden><p class="do">Four shoppers, one slider. Can you get all four the right product?</p><div class="asks" role="group" aria-label="Shoppers’ searches"></div>
<label class="mix"><span><b class="kw">Match words</b><b class="ks">Match meaning</b></span><input type="range" min="0" max="100" step="5" value="0" aria-label="Balance between matching words and matching meaning"></label><ol aria-label="Results for the selected search"></ol><p class="verdict" role="status"></p></div>`,
  agent: `<div class="lab two" data-lab="agent" hidden><div class="knobs">${range('p', 'Each step goes right', 80, 99.5, .5, 95)}${range('steps', 'Steps in the job', 1, 50, 1, 20)}${range('caught', 'Mistakes caught and retried', 0, 100, 5, 0)}</div><div><div class="grid" aria-hidden="true"></div><p class="big" role="status"></p><p class="note"></p></div></div>`,
  evals: `<div class="lab two" data-lab="evals" hidden><div class="knobs">${range('n', 'Tests run on each version', 0, 13, 1, 3)}${range('a', 'Version A passes', 50, 99, 1, 84)}${range('b', 'Version B passes', 50, 99, 1, 90)}</div><div>${['a', 'b'].map(k => `<div class="row" data-row="${k}"><b>Version ${k.toUpperCase()}</b><em></em><div class="line" aria-hidden="true"><i class="span"></i><i class="dot"></i></div></div>`).join('')}<p class="big" role="status"></p><p class="note"></p></div></div>`,
  cost: `<div class="lab two" data-lab="cost" hidden><div class="knobs nums">${number('requests', 'Requests a day', 10000, 1e9)}${number('calls', 'Model calls per request', 1, 1000)}${number('input', 'Tokens sent per call', 3000, 1e7)}${number('output', 'Tokens in each answer', 500, 1e7)}${number('priceIn', 'Input price, $ per million', 3, 10000, .01)}${number('priceOut', 'Output price, $ per million', 15, 10000, .01)}</div><div><p class="big" role="status"></p><p class="note"></p><h3>What would cut it most</h3><ol></ol></div></div>`
};
const widget = l => `${WIDGETS[l.widget]}<noscript><p>This demo needs JavaScript.</p></noscript>`;
const labItem = l => `<li><h3><a href="/lab/${l.slug}/">${esc(l.title)}</a></h3><p>${esc(l.description)}</p></li>`;
const shareLink = path => `<p class="share"><a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${cfg.url}/${path}`)}">Share on LinkedIn</a><a href="${cfg.linkedin}">Follow on LinkedIn</a></p>`;
const pick = { 'Search and relevance': 'why-filtering-breaks-hnsw', 'How AI works': 'understanding-llm-how-it-works', 'Software architecture': 'saas-architecture' };

page('', {
  title: `${cfg.name}: a personal blog about AI, search and software`, description: 'Plain explanations of AI, search and software, with small demos you can play with.', data: person, cls: 'home',
  body: `<section class="hero"><div class="wrap"><div class="pitch"><h1>${HEADLINE}</h1>
<p class="intro">I’m Nayeem, a software engineer in Bengaluru. This is my personal blog, where I explain AI, search and software in plain words, with small demos you can play with.</p>
<p class="go"><a class="button" href="/field-guide/">Start learning</a><a href="/articles/">Browse the articles</a></p></div>
<div class="show">${widget(labs[0])}<p class="aside"><a href="/lab/${labs[0].slug}/">What this shows about search</a></p></div></div></section>
<section class="wrap"><h2>Pick a place to start</h2><ul class="cols four">
<li><h3>I’m new to AI</h3><p>What happens between your question and the answer, with no maths.</p><a href="/understanding-llm-how-it-works/">How language models work</a></li>
<li><h3>I like to tinker</h3><p>Four small demos. Move a slider, break something, find out why.</p><a href="/lab/">Open the Lab</a></li>
<li><h3>I write software</h3><p>How search, APIs, databases and larger systems fit together.</p><a href="/articles/">Read the articles</a></li>
<li><h3>I keep hearing jargon</h3><p>${glossary.length} terms explained in a sentence or two each.</p><a href="/glossary/">Look one up</a></li></ul></section>
<section class="wrap split"><div><h2>See it for yourself</h2><p>Some ideas only click when you can push on them. Each demo comes with a short explanation.</p><p class="more"><a href="/field-guide/">See the full field guide</a></p></div><ul class="list one">${labs.slice(1).map(labItem).join('')}</ul></section>
<section class="wrap"><h2>Good first reads</h2><ul class="cols">${Object.entries(pick).map(([t, s]) => articles.find(a => a.slug === s && a.topic === t)).filter(Boolean).map(a => `<li><small>${esc(a.topic)}</small><h3><a href="/${a.slug}/">${esc(a.title)}</a></h3><p>${esc(a.description)}</p></li>`).join('')}</ul><p class="more"><a href="/articles/">All ${articles.length} articles</a></p></section>
<section class="wrap"><h2>In the news</h2><p class="lede">Two side projects that help me keep up with the news, one daily and one weekly. The headlines update on their own.</p><div class="panels">${cfg.projects.map(p => panel(p)).join('')}</div></section>
<section class="wrap find"><h2>Search this site</h2><p class="lede">This search box tells you why each result ranks where it does, so you can see how search thinks.</p>
<form id="search" role="search" data-index="/search.json" hidden><div class="field"><input id="q" type="search" name="q" aria-label="Search this site" autocomplete="off" placeholder="Try “semantic search” or “chatgpt”" maxlength="120"><button>Search</button></div>
<p class="try">Try <button type="button" data-try="why do filters lose results">why do filters lose results</button><button type="button" data-try="explain ChatGPT">explain ChatGPT</button><button type="button" data-try="lego for shops">lego for shops</button></p>
<p id="search-status" role="status"></p><ol id="results" hidden></ol></form></section>
<section class="close"><div class="wrap"><h2>Learn along with me</h2><p>I add to this as I learn. If something is wrong or unclear, I’d like to know.</p><p class="go"><a class="button" href="/field-guide/">Open the field guide</a><a href="/about/">About this blog</a></p></div></section>`
});
// A skill links to articles ("slug") and demos ("lab/slug"). A wrong name stops the build.
const find = ref => {
  const hit = ref.startsWith('lab/') ? labs.find(l => 'lab/' + l.slug === ref) : articles.find(a => a.slug === ref);
  if (!hit) throw new Error(`Field guide: there is no ${ref}`);
  return `<li><a href="/${ref}/">${esc(hit.title)}</a>${ref.startsWith('lab/') ? ' <small>Demo</small>' : ''}</li>`;
};
page('field-guide/', { title: `Field guide: ${guide.title.toLowerCase().replace(/\bai\b/g, 'AI')}`, description: guide.description, body: `<div class="wrap"><h1>${esc(guide.title)}</h1><p class="lede">${esc(guide.intro)}</p><ol class="skills">${guide.skills.map(k => `<li><div><h2>${esc(k.name)}</h2><p><b>You’ve got it when</b> ${esc(k.check[0].toLowerCase() + k.check.slice(1))}</p></div>${k.links.length ? `<ul>${k.links.map(find).join('')}</ul>` : '<p class="soon">Not written yet</p>'}</li>`).join('')}</ol></div>` });
const slugOf = term => term.toLowerCase().replace(/\(.*/, '').trim().replace(/[^a-z0-9]+/g, '-');
page('glossary/', { title: 'Glossary: AI and software terms in plain words', description: `${glossary.length} terms you’ll meet when reading about AI, search and software, explained in a sentence or two.`, body: `<div class="wrap"><h1>Glossary</h1><p class="lede">${glossary.length} terms you’ll meet when reading about AI, search and software, explained in a sentence or two.</p><dl class="terms">${glossary.map(([t, d, ref]) => `<div id="${slugOf(t)}"><dt>${esc(t)}</dt><dd>${esc(d)}${ref ? `<ul>${find(ref)}</ul>` : ''}</dd></div>`).join('')}</dl></div>` });
page('lab/', { title: 'The Lab: learn AI ideas by playing with them', description: 'Small demos that make big AI ideas easier to see.', body: `<div class="wrap"><h1>The Lab</h1><p class="lede">Small demos that make big AI ideas easier to see. Nothing to install, and nothing you enter leaves your browser.</p><ul class="cols labs">${labs.map(l => `<li><small>${esc(l.short)}</small><h3><a href="/lab/${l.slug}/">${esc(l.title)}</a></h3><p>${esc(l.description)}</p></li>`).join('')}</ul></div>` });
for (const l of labs) page(`lab/${l.slug}/`, {
  title: l.title, description: l.description, type: 'article',
  data: { '@context': 'https://schema.org', '@type': 'Article', headline: l.title, description: l.description, datePublished: l.date, author: { '@type': 'Person', name: cfg.name, url: cfg.url }, mainEntityOfPage: `${cfg.url}/lab/${l.slug}/` },
  body: `<div class="wrap"><p class="crumb"><a href="/lab/">The Lab</a></p><h1>${esc(l.title)}</h1><p class="lede">${esc(l.description)}</p>${widget(l)}</div><article class="wrap prose">${marked.parse(l.body)}${shareLink(`lab/${l.slug}/`)}</article>
<section class="wrap prose"><h2>Try another</h2><ul class="list one">${labs.filter(b => b !== l).map(labItem).join('')}</ul></section>`
});
for (const a of articles) {
  const more = articles.filter(b => b.topic === a.topic && b !== a).slice(0, 3);
  const html = marked.parse(a.body).replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, '</table></div>').replace(/<img /g, '<img loading="lazy" ');
  page(a.slug + '/', {
    title: a.title, description: a.description, type: 'article',
    data: { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: a.date, author: { '@type': 'Person', name: cfg.name, url: cfg.url }, mainEntityOfPage: `${cfg.url}/${a.slug}/` },
    body: `<article class="wrap prose"><p class="crumb"><a href="/articles/">${esc(a.topic)}</a></p><h1>${esc(a.title)}</h1><p class="lede">${esc(a.description)}</p><p class="by">By <a href="/about/">${esc(cfg.name)}</a>, <time datetime="${a.date}">${day(a.date)}</time>, ${a.minutes} min read</p>${html}
${a.lab ? `<p class="tryit">See it for yourself: <a href="/lab/${a.lab}/">${esc(labs.find(l => l.slug === a.lab).title)}</a></p>` : ''}${shareLink(a.slug + '/')}</article>
<section class="wrap prose"><h2>More on ${esc(a.topic.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()))}</h2><ul class="list one">${more.map(b => item(b)).join('')}</ul></section>`
  });
}
page('articles/', { title: `Articles by ${cfg.name}`, description: 'Plain explanations of AI, search and the software that holds them together.', body: `<div class="wrap"><h1>Articles</h1><p class="lede">Plain explanations of AI, search and the software that holds them together.</p>${Object.entries(TOPICS).filter(([t]) => articles.some(a => a.topic === t)).map(([t, d]) => `<section class="topic"><div><h2>${t}</h2><p>${d}</p></div><ul class="list one">${articles.filter(a => a.topic === t).map(a => item(a)).join('')}</ul></section>`).join('')}</div>` });
page('projects/', { title: `Side projects by ${cfg.name}`, description: 'Things I made to learn from.', body: `<div class="wrap"><h1>Side projects</h1><p class="lede">I made these to keep up with the news, and to learn how far AI can be trusted with editorial work. They’re personal, free to read and built from public sources.</p><div class="panels">${cfg.projects.map(p => panel(p, true)).join('')}</div></div>` });
for (const [path, d] of [['about/', about], ['beyond-work/', beyond]]) page(path, { title: path === 'about/' ? `About ${cfg.name}` : `${d.title}: ${cfg.name}`, description: d.description, data: path === 'about/' ? person : undefined, body: `<article class="wrap prose"><h1>${esc(d.title)}</h1><p class="lede">${esc(d.description)}</p>${marked.parse(d.body)}</article>` });
page('404', { title: 'Page not found', description: 'This page does not exist.', body: `<div class="wrap prose"><h1>Page not found</h1><p class="lede">That address doesn’t exist, or it moved. <a href="/">Search from the homepage</a> or <a href="/articles/">browse the articles</a>.</p></div>` });

// GitHub Pages can't send redirects, so old WordPress addresses get a page that forwards at once.
for (const [from, to] of Object.entries(cfg.redirects)) {
  if (!pages.includes(`${cfg.url}/${to}/`)) throw new Error(`Redirect target does not exist: ${to}`);
  write(from + '/', `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="${cfg.url}/${to}/"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${'../'.repeat(from.split('/').length)}${to}/${INDEX}"></head><body><p>This page moved. <a href="/${to}/">Go to the new page</a>.</p></body></html>`);
}
const plain = md => marked.parse(md).replace(/<[^>]+>/g, ' ').replace(/&\w+;|&#\d+;/g, ' ').replace(/\s+/g, ' ');
writeFileSync(`${OUT}/search.json`, JSON.stringify([
  ...articles.map(a => ({ url: `${a.slug}/${INDEX}`, title: a.title, kind: 'Article', tags: `${a.topic} ${a.description} ${a.keywords || ''}`, text: plain(a.body) })),
  { url: `field-guide/${INDEX}`, title: 'Field guide: ' + guide.title, kind: 'Guide', tags: guide.description + ' learn skills roadmap', text: guide.skills.map(k => `${k.name} ${k.check}`).join(' ') },
  { url: `glossary/${INDEX}`, title: 'Glossary', kind: 'Glossary', tags: 'jargon terms definitions meaning', text: glossary.map(g => g[0] + ' ' + g[1]).join(' ') },
  ...labs.map(l => ({ url: `lab/${l.slug}/${INDEX}`, title: l.title, kind: 'Lab', tags: `${l.description} ${l.keywords}`, text: plain(l.body) })),
  ...cfg.projects.map(p => ({ url: p.url, title: p.name, kind: 'Project', tags: p.about, text: `${p.built} ${p.latest.map(i => i.title).join(' ')}` })),
  { url: `about/${INDEX}`, title: about.title, kind: 'About', tags: about.description, text: plain(about.body) },
  { url: `beyond-work/${INDEX}`, title: beyond.title, kind: 'Personal', tags: beyond.description, text: plain(beyond.body) }
]));
writeFileSync(`${OUT}/feed.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${esc(cfg.name)}</title><link>${cfg.url}/</link><description>AI, search and software architecture</description><language>en</language>${[...labs.map(l => ({ ...l, slug: 'lab/' + l.slug })), ...articles].map(a => `<item><title>${esc(a.title)}</title><link>${cfg.url}/${a.slug}/</link><guid>${cfg.url}/${a.slug}/</guid><pubDate>${new Date(a.date + 'T00:00Z').toUTCString()}</pubDate><description>${esc(a.description)}</description></item>`).join('')}</channel></rss>\n`);
writeFileSync(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(u => `<url><loc>${u}</loc></url>`).join('')}</urlset>\n`);
writeFileSync(`${OUT}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${cfg.url}/sitemap.xml\n`);
mkdirSync(`${OUT}/cards`, { recursive: true });
for (const c of cards) cpSync('src/share.png', `${OUT}/${c.file}`);
writeFileSync('cards.json', JSON.stringify(cards));
console.log(`Built ${pages.length} pages, ${articles.length} articles`);
