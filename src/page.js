import { prepare, search, explain } from './search.js';
const form = document.querySelector('#search');
if (form) {
  const input = form.querySelector('input'), out = document.querySelector('#results'), status = document.querySelector('#search-status');
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  let index;
  const load = () => index ??= fetch(form.dataset.index).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(prepare);
  async function run() {
    const q = input.value;
    if (!q.trim()) { out.replaceChildren(); out.hidden = true; status.textContent = ''; return; }
    let found;
    try { found = search(await load(), q); } catch { index = undefined; status.textContent = 'Search didn’t load. Check your connection, or browse the articles below.'; return; }
    if (q !== input.value) return;
    out.hidden = !found.length;
    status.textContent = found.length ? `${found.length} ${found.length === 1 ? 'result' : 'results'}, best match first` : 'Nothing matches that. Try “vector”, “retail” or “ChatGPT”.';
    out.replaceChildren(...found.map(r => {
      const li = el('li'), a = el('a', r.d.title), bar = el('span', '', 'bar'), fill = el('i');
      a.href = r.d.url; fill.style.width = Math.max(4, Math.round(r.share * 100)) + '%'; bar.setAttribute('aria-hidden', 'true'); bar.append(fill);
      li.append(a, el('small', r.d.kind), bar, el('p', explain(r.why, r.boost)));
      return li;
    }));
  }
  form.hidden = false;
  form.addEventListener('submit', e => { e.preventDefault(); run(); });
  input.addEventListener('focus', () => load().catch(() => { index = undefined; }));
  input.addEventListener('input', run);
  for (const b of form.querySelectorAll('[data-try]')) b.addEventListener('click', () => { input.value = b.dataset.try; input.focus(); run(); });
}
