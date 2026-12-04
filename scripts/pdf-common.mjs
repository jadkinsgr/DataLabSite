// Shared styles, header and Chrome print-to-PDF used by build-resume.mjs and build-portfolio.mjs.
import { writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const css = `
  @page { size: Letter; margin: 0.45in 0; }
  @page :first { margin: 0 0 0.45in 0; }
  :root { --accent: #0e8a43; --accent-dark: #0a6632; --tint: #dff3e6; --ink: #1a1f24; --muted: #55636c; --rule: #d5dde0; --band: #0b141b; }
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: Calibri, "Segoe UI", Arial, Helvetica, sans-serif; font-size: 9.7pt; line-height: 1.3; color: var(--ink); }
  a { color: inherit; text-decoration: none; }
  header { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 0 18px; background: var(--band); color: #fff; border-bottom: 5px solid var(--accent); padding: 0.42in 0.55in 0.2in; }
  main { padding: 6px 0.55in 0; }
  h1 { font-size: 26pt; line-height: 1.05; margin: 0; letter-spacing: -0.01em; }
  .title { font-size: 12pt; color: #6ee7a0; font-weight: 600; margin-top: 3px; }
  .contact { grid-column: 1 / -1; margin-top: 8px; padding-top: 7px; border-top: 1px solid #22323d; display: flex; flex-wrap: wrap; gap: 0 14px; color: #c3d2d9; font-size: 9pt; line-height: 1.5; }
  .contact span { white-space: nowrap; }
  .stats { display: flex; gap: 16px; flex: none; }
  .stat { text-align: center; border-left: 1px solid #2a3a45; padding-left: 16px; }
  .stat:first-child { border-left: 0; padding-left: 0; }
  .stat b { display: block; font-size: 17pt; line-height: 1.1; color: #fff; }
  .stat span { display: block; font-size: 7.5pt; letter-spacing: 0.06em; text-transform: uppercase; color: #9fb2bb; margin-top: 1px; }
  h2 { display: flex; align-items: center; gap: 8px; font-size: 10.5pt; text-transform: uppercase; letter-spacing: 0.1em; color: var(--accent-dark); margin: 11px 0 5px; break-after: avoid; }
  h2 .ic { width: 15px; height: 15px; flex: none; fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  h2::after { content: ""; height: 1px; background: var(--rule); flex: 1; }
  p { margin: 0; }
  .summary { font-size: 10.3pt; color: #26313a; }
  .job { position: relative; break-inside: avoid; margin: 0 0 6px 5px; padding-left: 13px; border-left: 2px solid var(--tint); }
  .job::before { content: ""; position: absolute; left: -6.5px; top: 3px; width: 10px; height: 10px; border-radius: 50%; background: var(--accent); border: 2px solid #fff; }
  .proj { break-inside: avoid; margin-bottom: 5px; }
  .row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .role { font-weight: 700; font-size: 10.8pt; }
  .org { font-weight: 700; color: var(--accent-dark); }
  .dates { color: var(--muted); white-space: nowrap; font-size: 9.3pt; font-weight: 600; }
  .loc { color: var(--muted); font-size: 9.3pt; }
  ul { margin: 2px 0 0; padding-left: 15px; }
  li { margin: 0 0 1px; }
  li::marker { color: var(--accent); }
  .kv { display: grid; grid-template-columns: 138px 1fr; gap: 3px 10px; }
  .kv b { color: var(--accent-dark); font-weight: 700; }
  .result { display: inline-block; background: var(--tint); color: var(--accent-dark); font-weight: 700; font-size: 8.8pt; padding: 0 7px; border-radius: 9px; margin-left: 2px; white-space: nowrap; }
  .proj p { margin-top: 1px; }
  .edu { margin-bottom: 3px; }
`;

const icons = {
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
  building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4M10 10h4M10 14h4M10 18h4"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  cap: '<path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/><path d="M22 10v6"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
  check: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
};
export const h2 = (icon, text) => `<h2><svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icons[icon]}</svg>${text}</h2>`;

// Dark header band: name, title line, stat tiles and contact row.
export function header({ name, title, stats, contact }) {
  const statHtml = stats.map((t) => `<div class="stat"><b>${esc(t.value)}</b><span>${esc(t.label)}</span></div>`).join('');
  const links = contact.links.map((l) => `<span><a href="${esc(l.url)}">${esc(l.label)}</a></span>`).join('');
  return `<header>
    <div>
    <h1>${esc(name)}</h1>
    <div class="title">${esc(title)}</div>
    </div>
    <div class="stats">${statHtml}</div>
    <div class="contact"><span>${esc(contact.location)}</span><span><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></span>${links}</div>
  </header>`;
}

export function page(docTitle, body, extraCss = '') {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(docTitle)}</title><style>${css}${extraCss}</style></head>
<body>
  ${body}
</body></html>`;
}

// Renders HTML to a PDF with headless Chrome/Edge. Set CHROME_PATH to override detection.
export function printToPdf(html, outPdf) {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const chrome = candidates.find((p) => existsSync(p));
  if (!chrome) { console.error('No Chrome/Edge found. Set CHROME_PATH.'); process.exit(1); }

  const tmp = mkdtempSync(join(tmpdir(), 'pdf-'));
  const htmlPath = join(tmp, 'doc.html');
  writeFileSync(htmlPath, html);

  execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--no-pdf-header-footer',
    `--user-data-dir=${join(tmp, 'profile')}`,
    `--print-to-pdf=${outPdf}`,
    pathToFileURL(htmlPath).href,
  ], { stdio: 'ignore', timeout: 60000 });

  console.log('Wrote', outPdf);
}
