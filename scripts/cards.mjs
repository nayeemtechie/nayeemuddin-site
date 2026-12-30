// Draws the preview picture LinkedIn shows for each page. Needs Chrome, which GitHub's build machines have.
// If anything goes wrong, the general picture that build.mjs put there stays.
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const cfg = JSON.parse(readFileSync('site.config.json', 'utf8')), font = resolve('src/fonts');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let made = 0;
const draw = (title, out) => {
  const page = resolve('card.tmp.html'), size = title.length > 60 ? 74 : title.length > 40 ? 86 : 98;
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:F;src:url("file://${font}/familjen-grotesk-latin-wght-normal.woff2");font-weight:400 700}@font-face{font-family:H;src:url("file://${font}/hanken-grotesk-latin-wght-normal.woff2");font-weight:100 900}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#0F3D33;color:#fff;padding:72px 76px 64px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}h1{font:700 ${size}px/1 F;letter-spacing:-.035em;text-wrap:balance}p{display:flex;justify-content:space-between;font:600 32px/1 H}span{color:#A9CFC4}</style><h1>${esc(title)}</h1><p>${esc(cfg.name)}<span>${new URL(cfg.url).host}</span></p>`);
  execFileSync(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--window-size=1200,630', '--virtual-time-budget=2000', `--screenshot=${resolve(out)}`, 'file://' + page], { stdio: 'ignore', timeout: 30000 });
  made++;
};
const cards = process.argv[2] === 'fallback' ? [{ file: '../src/share.png', title: 'Learn how AI works by trying it' }] : JSON.parse(readFileSync('cards.json', 'utf8'));
for (const c of cards) try { draw(c.title, 'dist/' + c.file); } catch (e) { console.warn(`${c.file}: kept the general picture (${e.message.split('\n')[0]})`); }
rmSync('card.tmp.html', { force: true });
console.log(`Drew ${made} of ${cards.length} preview pictures`);
