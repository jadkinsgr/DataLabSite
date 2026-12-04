// Builds pricing.pdf from pricing.json.
// Usage: node scripts/build-pricing.mjs
// Requires Node 18+ and a Chromium-based browser (Chrome or Edge). Set CHROME_PATH to override detection.
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc, h2, header, page, printToPdf } from './pdf-common.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'pricing.json'), 'utf8'));

// Styles used only by the pricing sheet, layered on the shared resume styles.
const extraCss = `
  .free { display: flex; align-items: center; gap: 12px; break-inside: avoid; margin: 12px 0 2px; padding: 9px 14px; background: var(--tint); border-left: 5px solid var(--accent); border-radius: 0 8px 8px 0; }
  .free .badge { flex: none; background: var(--accent); color: #fff; font-weight: 700; font-size: 9pt; letter-spacing: 0.08em; text-transform: uppercase; padding: 4px 10px; border-radius: 9px; }
  .free b { display: block; font-size: 11pt; color: var(--accent-dark); }
  .free a { color: var(--accent-dark); font-weight: 700; }
  .track { break-inside: avoid; }
  .tagline { font-weight: 700; font-size: 10.8pt; margin-bottom: 2px; }
  .includes { display: grid; grid-template-columns: 1fr 1fr; gap: 0 22px; margin: 0 0 8px; }
  .tiers { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .tier { border: 1px solid var(--rule); border-top: 4px solid var(--accent); border-radius: 6px; padding: 8px 11px 9px; }
  .tier .lbl { font-size: 8.5pt; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
  .tier .price { font-size: 20pt; font-weight: 700; line-height: 1.15; color: var(--ink); }
  .tier .unit { font-size: 10pt; font-weight: 600; color: var(--muted); }
  .tier .detail { font-size: 9pt; color: #26313a; margin-top: 2px; }
  .tier .result { margin: 5px 0 0; }
  .terms li { margin-bottom: 2px; }
  .note { margin-top: 8px; color: var(--muted); font-size: 9pt; }
  .note a { color: var(--accent-dark); font-weight: 600; }
`;

const tracks = data.tracks.map((t) => `
  <div class="track">
  ${h2(t.name === 'Advisory' ? 'user' : 'code', esc(t.name))}
  <div class="tagline">${esc(t.tagline)}</div>
  <ul class="includes">${t.includes.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
  <div class="tiers">${t.tiers.map((r) => `
    <div class="tier">
      <div class="lbl">${esc(r.label)}</div>
      <div><span class="price">${esc(r.price)}</span> <span class="unit">${esc(r.unit)}</span></div>
      <div class="detail">${esc(r.detail)}</div>
      ${r.effective ? `<span class="result">${esc(r.effective)}</span>` : ''}
    </div>`).join('')}
  </div>
  </div>`).join('');

const f = data.freeCall;
const html = page(`${data.name} - Pricing`, `${header(data)}
  <main>
  <div class="free"><span class="badge">Free</span><div><b>${esc(f.title)}</b>${esc(f.text)} <a href="${esc(f.link.url)}">${esc(f.link.label)}</a>.</div></div>
  ${h2('chart', 'How pricing works')}<p class="summary">${esc(data.summary)}</p>
  ${tracks}
  ${h2('check', 'Terms')}<ul class="terms">${data.terms.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  <p class="note">${esc(data.effective)}. Questions? <a href="mailto:${esc(data.contact.email)}">${esc(data.contact.email)}</a></p>
  </main>`, extraCss);

printToPdf(html, join(root, 'pricing.pdf'));
