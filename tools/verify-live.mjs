/**
 * 라이브 배포 검증 — 실제 GitHub Pages URL을 브라우저로 열어 확인합니다.
 * 실행: node tools/verify-live.mjs [url]
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = process.argv[2] || 'https://knightofland-maker.github.io/seller-copy-pro/';
const outDir = path.join(root, 'docs', 'screenshots');

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const res = await page.goto(url, { waitUntil: 'networkidle' });
check('라이브 URL이 HTTP 200으로 응답', res.status() === 200, `status ${res.status()}`);
check('한국어 제목이 로드됨', (await page.title()).includes('셀러카피'));

const fontOk = await page.evaluate(() => document.fonts.check('700 16px Pretendard'));
check('Pretendard 웹폰트가 적용됨', fontOk);

const hiddenOk = await page.evaluate(() => {
  const b = document.querySelector('#btn-ai');
  return b.hasAttribute('hidden') && getComputedStyle(b).display === 'none';
});
check('키가 없을 때 AI 생성 버튼이 숨겨짐', hiddenOk);

await page.locator('[data-preset="mount"]').click();
await page.waitForTimeout(400);
check('예시 클릭 시 상품명이 생성됨', (await page.locator('.name-item').count()) === 10);
check('생성 결과에 한글이 정상 표시됨',
  (await page.locator('.name-input').first().inputValue()).includes('거치대'));

await page.locator('.tab[data-tab="detail"]').click();
await page.waitForTimeout(300);
check('상세페이지 6단이 렌더됨', (await page.locator('#detail-sheet h2').count()) === 5);

await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(outDir, 'live-desktop.png') });

await page.locator('.tab[data-tab="names"]').click();
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(outDir, 'live-desktop-full.png'), fullPage: true });

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true
});
await mobile.goto(url, { waitUntil: 'networkidle' });
await mobile.waitForTimeout(600);
await mobile.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
check('모바일에서 가로 스크롤 없음',
  (await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
await mobile.screenshot({ path: path.join(outDir, 'live-mobile.png') });

check('콘솔/런타임 에러 없음', errors.length === 0, errors.join(' | '));

await browser.close();
const pass = results.filter((r) => r.ok).length;
console.log(`\n${pass}/${results.length} 통과 — ${url}`);
process.exit(pass === results.length ? 0 : 1);
