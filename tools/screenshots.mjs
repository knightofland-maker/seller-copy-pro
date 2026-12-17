/**
 * 스크린샷 생성 — 데스크톱(1280×800) · 모바일(390×844)
 * 실행: node tools/screenshots.mjs
 * (개발용: Playwright + 로컬 정적 서버)
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'docs', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });

const TYPES = {
  '.html': 'text/html;charset=utf-8', '.js': 'text/javascript;charset=utf-8',
  '.css': 'text/css;charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  res.end(fs.readFileSync(file));
});

const PORT = 4173;
await new Promise((r) => server.listen(PORT, r));
const base = `http://127.0.0.1:${PORT}/`;
const browser = await chromium.launch({ args: ['--no-sandbox'] });

async function newPage(opts) {
  const page = await browser.newPage(opts);
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.errors = errors;
  return page;
}

const shots = [];
async function shot(page, name, opts = {}) {
  const file = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: file, ...opts });
  shots.push(file);
  return file;
}

/* ── 데스크톱 ───────────────────────────────────── */
const desktop = await newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const desktop2x = await newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
await desktop.goto(base, { waitUntil: 'networkidle' });
await desktop.waitForTimeout(700);          // 폰트·토스트 안정화
await desktop.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));

await shot(desktop, 'desktop');                                  // 첫 화면(뷰포트)
await desktop.evaluate(() => document.querySelector('#tool').scrollIntoView({ block: 'start' }));
await desktop.waitForTimeout(400);
await shot(desktop, 'desktop-tool');

await desktop.evaluate(() => window.__SCP__.switchTab('thumbs'));
await desktop.waitForTimeout(250);
await shot(desktop, 'desktop-thumbs');

await desktop.evaluate(() => window.__SCP__.switchTab('detail'));
await desktop.waitForTimeout(250);
await shot(desktop, 'desktop-detail');

await desktop.evaluate(() => window.__SCP__.switchTab('export'));
await desktop.waitForTimeout(250);
await shot(desktop, 'desktop-export');

// 전체 페이지(문서용)
await desktop.evaluate(() => window.scrollTo(0, 0));
await desktop.evaluate(() => window.__SCP__.switchTab('names'));
await desktop.waitForTimeout(250);
await shot(desktop, 'desktop-full', { fullPage: true });

/* ── 모바일 ─────────────────────────────────────── */
const mobile = await newPage({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
  isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
});
await mobile.goto(base, { waitUntil: 'networkidle' });
await mobile.waitForTimeout(700);
await mobile.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
await shot(mobile, 'mobile');

await mobile.evaluate(() => document.querySelector('#tool').scrollIntoView({ block: 'start' }));
await mobile.waitForTimeout(350);
await shot(mobile, 'mobile-tool');

await mobile.evaluate(() => window.__SCP__.switchTab('thumbs'));
await mobile.waitForTimeout(250);
await mobile.evaluate(() => document.querySelector('#names-body') && document.querySelector('.result-card').scrollIntoView({ block: 'start' }));
await mobile.waitForTimeout(250);
await shot(mobile, 'mobile-thumbs');

await mobile.evaluate(() => window.__SCP__.switchTab('detail'));
await mobile.waitForTimeout(250);
await shot(mobile, 'mobile-detail');

await mobile.evaluate(() => window.scrollTo(0, 0));
await mobile.evaluate(() => window.__SCP__.switchTab('names'));
await mobile.waitForTimeout(200);
await shot(mobile, 'mobile-full', { fullPage: true });

/* ── 2x (레티나) 버전 — 같은 화면을 2배 해상도로 한 장씩 ── */
await desktop2x.goto(base, { waitUntil: 'networkidle' });
await desktop2x.waitForTimeout(600);
await desktop2x.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
await shot(desktop2x, 'desktop@2x');

const mobile2x = await newPage({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true
});
await mobile2x.goto(base, { waitUntil: 'networkidle' });
await mobile2x.waitForTimeout(600);
await mobile2x.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
await shot(mobile2x, 'mobile@2x');

const report = {
  desktopErrors: desktop.errors,
  mobileErrors: mobile.errors,
  shots,
  overflow: await mobile.evaluate(() => ({
    docWidth: document.documentElement.scrollWidth,
    viewport: window.innerWidth
  }))
};

await browser.close();
server.close();
console.log(JSON.stringify(report, null, 2));
