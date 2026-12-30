// Ranked search that explains itself. Used by the page and by the tests.
// Scoring is BM25 with field weights, plus a small synonym list for words that mean the same thing here.
const STOP = new Set('a an and are as at be by do does for from how i in is it me my of on or show tell that the this to what when which who why explain with you your about'.split(' '));
const SAME = {
  llm: ['chatgpt', 'language'], chatgpt: ['llm', 'ai'], gpt: ['llm'], ai: ['llm'], rag: ['reranking', 'retrieval'],
  relevance: ['ranking', 'reranking', 'search'], ranking: ['reranking'], rerank: ['reranking'], semantic: ['vector'], embedding: ['vector'],
  ecommerce: ['commerce', 'retail'], shop: ['retail', 'commerce'], shopping: ['retail', 'commerce'], lego: ['composable'], microservice: ['mach', 'saas'],
  database: ['sql', 'nosql'], api: ['rest', 'graphql'], hire: ['leader', 'experience'], cv: ['experience', 'leader'], resume: ['experience', 'leader'],
  job: ['experience', 'leader'], contact: ['linkedin'], email: ['linkedin'], news: ['pulse', 'radar'], cto: ['leader', 'architecture'], hobby: ['films'], fun: ['films'], filter: ['filtering']
};
const WEIGHT = { title: 5, tags: 3, text: 1 };

export const stem = w => w.length > 3 && w !== 'news' ? w.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1') : w;
export const words = s => (s.toLowerCase().normalize('NFKD').replace(/[’']/g, '').match(/[a-z0-9]+/g) || []);
const terms = s => words(s).filter(w => !STOP.has(w)).map(stem);

export function prepare(docs) {
  const df = new Map();
  const rows = docs.map(d => {
    const tf = Object.create(null); let size = 0;
    for (const field of Object.keys(WEIGHT)) {
      for (const t of terms(d[field] || '')) {
        const entry = tf[t] ??= { score: 0, title: 0, tags: 0, text: 0 };
        entry[field]++; entry.score += WEIGHT[field]; size++;
      }
    }
    for (const t of Object.keys(tf)) df.set(t, (df.get(t) || 0) + 1);
    return { d, tf, size };
  });
  return { rows, df, avg: rows.reduce((a, r) => a + r.size, 0) / Math.max(1, rows.length) };
}

export function search(index, query, limit = 5) {
  // “How”, “why” or “explain” means someone wants an explanation, so articles count for more.
  const wantsWhy = /^\s*(how|why|what|explain)\b/i.test(query);
  const asked = [...new Set(terms(query))].slice(0, 12);
  if (!asked.length) return [];
  const vocabulary = [...index.df.keys()];
  const expand = t => {
    const found = [[t, 1, null]];
    for (const s of Object.hasOwn(SAME, t) ? SAME[t] : []) found.push([stem(s), .45, t]);
    // While someone is still typing, "vec" should already find "vector".
    if (!index.df.has(t) && t.length > 2) for (const v of vocabulary.filter(v => v.startsWith(t)).slice(0, 4)) found.push([v, .7, null]);
    return found;
  };
  const results = index.rows.map(({ d, tf, size }) => {
    let score = 0, met = 0; const why = [];
    for (const t of asked) {
      let best = 0, reason = null;
      for (const [word, strength, from] of expand(t)) {
        const hit = tf[word]; if (!hit) continue;
        const idf = Math.log(1 + (index.rows.length - index.df.get(word) + .5) / (index.df.get(word) + .5));
        const s = strength * idf * hit.score * 2.2 / (hit.score + 1.2 * (.25 + .75 * size / index.avg));
        if (s > best) { best = s; reason = { word, from, where: hit.title ? 'title' : hit.tags ? 'topic' : 'text', count: hit.title + hit.tags + hit.text }; }
      }
      if (reason) { score += best; met++; why.push(reason); }
    }
    const boost = wantsWhy && d.kind === 'Article' && score > 0;
    return { d, score: score * (met / asked.length) * (boost ? 1.4 : 1), why, boost };
  }).filter(r => r.score > 0).sort((a, b) => b.score - a.score || a.d.title.localeCompare(b.d.title));
  const top = results[0]?.score || 1;
  return results.slice(0, limit).map(r => ({ ...r, share: r.score / top }));
}

export function explain(why, boost) {
  const parts = why.map(w => {
    const place = w.where === 'text' ? `appears ${w.count === 1 ? 'once' : w.count + ' times'} in the text` : `is in the ${w.where}`;
    return w.from ? `“${w.from}” is close to “${w.word}”, which ${place}` : `“${w.word}” ${place}`;
  });
  if (boost) parts.push('you asked for an explanation');
  const text = parts.join('; ');
  return text.startsWith('you') ? 'You' + text.slice(3) : text;
}
