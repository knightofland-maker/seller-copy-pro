import test from 'node:test';
import assert from 'node:assert/strict';

import {
  checkSeoName, generateAll, detectUnit, audienceTag, splitList, resolveJosa,
  toMarkdown, toText, toHtml, allNamesText, buildDoc, FORBIDDEN_WORDS
} from '../assets/engine.js';
import { CATEGORIES, TONES, PRESETS, MARKETS } from '../assets/data.js';

const input = {
  market: 'both', category: 'car', brand: '카핏',
  keywords: '맥세이프 거치대, 차량용 핸드폰 거치대, 송풍구 거치대',
  points: 'N52 네오디뮴 자석 20개, 360도 회전, 송풍구 3중 고정 클립, 0.3초 원터치 탈부착, 케이스 장착 상태 사용 가능',
  audience: '출퇴근 운전자, 렌터카·초보운전',
  tone: 'trust'
};

/* ── 검사기 ─────────────────────────────────────── */
test('금지어를 잡아낸다', () => {
  const r = checkSeoName('차량용 거치대 최고 1위 무료배송', 'naver');
  const words = r.issues.filter((i) => i.type === 'forbidden').map((i) => i.match);
  assert.ok(words.includes('최고'));
  assert.ok(words.includes('1위'));
  assert.ok(words.includes('무료배송'));
  assert.equal(r.ok, false);
});

test('정상 상품명은 통과한다', () => {
  const r = checkSeoName('맥세이프 거치대 N52 자석 20개 360도 회전', 'naver');
  assert.equal(r.ok, true);
  assert.equal(r.issues.filter((i) => i.severity === 'block').length, 0);
  assert.equal(r.score, 100);
});

test('50자를 넘으면 길이 초과를 알린다', () => {
  const long = '맥세이프 거치대 N52 네오디뮴 자석 20개 360도 회전 송풍구 3중 고정 클립 케이스 장착 가능';
  const r = checkSeoName(long, 'naver');
  assert.ok(r.length > 50);
  assert.equal(r.ok, false);
  assert.ok(r.issues.some((i) => i.type === 'length'));

  // 쿠팡은 100자까지 허용
  const c = checkSeoName(long, 'coupang');
  assert.equal(c.limit, 100);
  assert.equal(c.issues.some((i) => i.type === 'length'), false);
});

test('중복 단어를 잡아낸다', () => {
  const r = checkSeoName('맥세이프 거치대 거치대 자석', 'naver');
  assert.ok(r.issues.some((i) => i.type === 'duplicate'));
});

test('특수문자 과다 사용을 잡아낸다', () => {
  const r = checkSeoName('거치대!! ★특가★ [대박]', 'naver');
  assert.ok(r.issues.some((i) => i.type === 'symbol'));
});

test('빈 값은 0점 처리한다', () => {
  const r = checkSeoName('   ', 'naver');
  assert.equal(r.ok, false);
  assert.equal(r.score, 0);
  assert.equal(r.issues[0].type, 'empty');
});

test('금지어 사전은 최고·1위·무료배송·정품을 포함한다', () => {
  const words = FORBIDDEN_WORDS.map((f) => f.word);
  for (const w of ['최고', '1위', '무료배송', '정품', '할인', '100%']) assert.ok(words.includes(w), w);
});

/* ── 보조 함수 ──────────────────────────────────── */
test('쉼표 목록을 정리한다', () => {
  assert.deepEqual(splitList('a, b ,, c\n d'), ['a', 'b', 'c', 'd']);
  assert.deepEqual(splitList(''), []);
});

test('용량·수량 단위를 찾는다', () => {
  assert.equal(detectUnit('1.2L 대용량 텀블러'), '1.2L');
  assert.equal(detectUnit('5000mAh 배터리'), '5000mAh');
  assert.equal(detectUnit('40g 개별포장 10봉'), '40g');
  assert.equal(detectUnit('특별한 기능 없음'), '');
});

test('타깃을 짧은 태그로 바꾼다', () => {
  assert.equal(audienceTag('출퇴근 운전자'), '운전자');
  assert.equal(audienceTag('3~10kg 소형견 보호자'), '반려견');
  assert.equal(audienceTag('사무실 직장인'), '직장인');
});

test('한글 조사를 받침에 맞춰 고른다', () => {
  assert.equal(resolveJosa('강아지이/가'), '강아지가');
  assert.equal(resolveJosa('계단이/가'), '계단이');
  assert.equal(resolveJosa('텀블러은/는'), '텀블러는');
  assert.equal(resolveJosa('거치대을/를'), '거치대를');
  assert.equal(resolveJosa('계단을/를'), '계단을');
  assert.equal(resolveJosa('가습기으로/로'), '가습기로');
  assert.equal(resolveJosa('계단으로/로'), '계단으로');
});

/* ── 생성 ───────────────────────────────────────── */
test('상품명은 채널별 5종씩 나온다', () => {
  const r = generateAll(input);
  assert.equal(r.names.naver.length, 5);
  assert.equal(r.names.coupang.length, 5);
  assert.equal(r.thumbs.length > 0, true);
});

test('생성된 상품명은 길이·금지어·중복·특수문자 검사를 통과한다', () => {
  for (const preset of PRESETS) {
    const r = generateAll(preset);
    for (const [market, list] of Object.entries(r.names)) {
      for (const n of list) {
        const problems = n.check.issues.filter((i) => i.severity === 'block' || i.type === 'duplicate' || i.type === 'symbol');
        assert.equal(problems.length, 0, `${preset.title} / ${market} / ${n.text} → ${JSON.stringify(problems)}`);
        assert.ok(n.text.includes(r.resolved.head.split(' ')[0]), '대표 키워드가 상품명에 포함되어야 함');
      }
    }
  }
});

test('8개 카테고리 × 3개 톤 × 3개 채널 조합이 모두 동작한다', () => {
  for (const cat of CATEGORIES) {
    for (const tone of TONES) {
      for (const market of MARKETS) {
        const r = generateAll({
          market: market.id, category: cat.id, tone: tone.id, brand: '테스트',
          keywords: `${cat.label} 대표상품, 보조 키워드`, points: '튼튼한 마감, 간편한 사용, 국내 A/S 1년',
          audience: '직장인'
        });
        if (market.id !== 'coupang') assert.equal(r.names.naver.length, 5, `${cat.id}/${tone.id}/${market.id}`);
        if (market.id !== 'naver') assert.equal(r.names.coupang.length, 5, `${cat.id}/${tone.id}/${market.id}`);
        assert.ok(r.doc.headline.title.length > 5);
        assert.equal(r.doc.strengths.length, 3);
        assert.ok(r.doc.spec.rows.length >= 5);
        assert.ok(r.doc.faq.items.length >= 4);
      }
    }
  }
});

test('쿠팡 상품명은 브랜드로 시작한다', () => {
  const r = generateAll(input);
  for (const n of r.names.coupang) assert.ok(n.text.startsWith('카핏'), n.text);
});

test('입력이 비어도 카테고리 기본값으로 결과가 나온다', () => {
  const r = generateAll({ market: 'naver', category: 'living', tone: 'emotion' });
  assert.equal(r.names.naver.length, 5);
  assert.ok(r.warnings.length >= 1);
  assert.ok(r.doc.headline.title.length > 5);
});

test('같은 입력은 같은 결과를 낸다(결정적)', () => {
  const a = generateAll(input);
  const b = generateAll(input);
  assert.deepEqual(a.names.naver.map((n) => n.text), b.names.naver.map((n) => n.text));
  assert.deepEqual(a.thumbs.map((t) => t.headline), b.thumbs.map((t) => t.headline));
});

test('썸네일 카피는 헤드라인·서브·배지를 모두 채운다', () => {
  const r = generateAll(input);
  assert.equal(r.thumbs.length, 5);
  for (const t of r.thumbs) {
    assert.ok(t.headline.length > 0);
    assert.ok(t.sub.length > 0);
    assert.ok(t.badge.length > 0);
    assert.ok(Array.from(t.headline).length <= 22);
    assert.ok(!/[{}\\]/.test(t.headline + t.sub + t.badge), '템플릿 자리표시자가 남으면 안 됨');
  }
});

/* ── 상세페이지 ─────────────────────────────────── */
test('상세페이지는 6단 구성을 갖춘다', () => {
  const doc = buildDoc({
    market: 'both', category: 'living', tone: 'trust', brand: '데일리웜',
    keywords: '대용량 텀블러', points: '1.2L 대용량, 12시간 보온, 316L 스테인리스',
    audience: '직장인', categoryData: CATEGORIES[0], toneData: TONES[0]
  });
  assert.ok(doc.headline.title);
  assert.ok(doc.headline.sub);
  assert.equal(doc.pain.items.length, 3);
  assert.equal(doc.strengths.length, 3);
  assert.ok(doc.spec.rows.length >= 5);
  assert.ok(doc.faq.items.length >= 5);
  assert.ok(doc.shipping.rows.length >= 5);
});

test('스펙표는 중복 항목 없이 정리되고 셀러 스펙을 우선한다', () => {
  const tumbler = generateAll(PRESETS.find((p) => p.id === 'tumbler'));
  const labels = tumbler.doc.spec.rows.map((r) => r[0]);
  assert.equal(new Set(labels).size, labels.length, `중복 라벨: ${labels.join(',')}`);
  const material = tumbler.doc.spec.rows.find((r) => r[0] === '재질');
  assert.ok(material[1].includes('316L'), `재질 값이 셀러 입력을 따라야 함: ${material[1]}`);

  const humid = generateAll(PRESETS.find((p) => p.id === 'humid'));
  const battery = humid.doc.spec.rows.find((r) => r[0] === '배터리');
  assert.ok(battery[1].includes('5000mAh'), battery[1]);
  assert.ok(!humid.doc.spec.rows.some((r) => r[0] === '용량·수량'), 'mAh를 용량으로 표기하면 안 됨');
});

test('마크다운 내보내기에 표와 섹션이 들어간다', () => {
  const r = generateAll(input);
  const md = toMarkdown(r.doc);
  assert.ok(md.includes('## 2. 핵심 강점 3가지'));
  assert.ok(md.includes('| 항목 | 내용 |'));
  assert.ok(md.includes('## 4. 자주 묻는 질문'));
  assert.ok(md.split('\n').length > 30);
});

test('HTML 내보내기는 스타일이 인라인으로 들어가고 스크립트를 이스케이프한다', () => {
  const r = generateAll({ ...input, keywords: '<script>alert(1)</script> 거치대' });
  const html = toHtml(r.doc);
  assert.ok(html.startsWith('<div style='));
  assert.ok(html.includes('<table style='));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.equal((html.match(/<h2 /g) || []).length, 5);
});

test('텍스트 내보내기는 6개 섹션 제목을 담는다', () => {
  const r = generateAll(input);
  const txt = toText(r.doc);
  ['[1]', '[2]', '[3]', '[4]', '[5]'].forEach((n) => assert.ok(txt.includes(n)));
});

test('전체 복사 텍스트에 두 채널 상품명이 모두 들어간다', () => {
  const r = generateAll(input);
  const text = allNamesText(r);
  assert.ok(text.includes('[네이버 스마트스토어'));
  assert.ok(text.includes('[쿠팡'));
  r.names.naver.forEach((n) => assert.ok(text.includes(n.text)));
});
