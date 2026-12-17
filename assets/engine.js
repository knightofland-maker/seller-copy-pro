/* 셀러카피 프로 — 카피 생성 엔진 (서버 없이 브라우저에서 그대로 동작)
 * 순수 함수만 두어 Node 테스트에서도 동일하게 검증합니다.
 */

import { CATEGORIES, TONES } from './data.js';

/* ────────────────────────────── 검사 규칙 ────────────────────────────── */

export const FORBIDDEN_WORDS = [
  { word: '최고', severity: 'block', note: '최상급 과장 표현 — 표시광고법 심의 대상입니다.' },
  { word: '최상', severity: 'block', note: '최상급 과장 표현입니다.' },
  { word: '최강', severity: 'block', note: '최상급 과장 표현입니다.' },
  { word: '최저가', severity: 'block', note: '가격 비교 보장 표현 — 근거 없는 최저가 표기는 금지됩니다.' },
  { word: '최저', severity: 'block', note: '가격·품질 최저/최상급 단정 표현입니다.' },
  { word: '1위', severity: 'block', note: '근거 자료 없는 순위 표기는 금지됩니다.' },
  { word: '유일', severity: 'block', note: '유일성 단정 표현입니다.' },
  { word: '완벽', severity: 'block', note: '완전성 단정 표현입니다.' },
  { word: '무조건', severity: 'block', note: '단정적 보증 표현입니다.' },
  { word: '100%', severity: 'block', note: '100% 보장형 표현은 근거가 없으면 금지됩니다.' },
  { word: '전세계', severity: 'block', note: '범위 과장 표현입니다.' },
  { word: '세계최초', severity: 'block', note: '최초성 주장은 입증 자료가 필요합니다.' },
  { word: '국내최초', severity: 'block', note: '최초성 주장은 입증 자료가 필요합니다.' },
  { word: '정품', severity: 'block', note: '정품·정식 표시는 상표권자 허락이 있어야 합니다.' },
  { word: '공식', severity: 'block', note: '공식 판매처 표시는 권리자 허락이 있어야 합니다.' },
  { word: '무료배송', severity: 'block', note: '혜택 문구는 상품명이 아닌 배송비 정책에 표기하세요.' },
  { word: '특가', severity: 'block', note: '가격 혜택 문구는 상품명에 쓰지 않습니다.' },
  { word: '초특가', severity: 'block', note: '가격 혜택 문구는 상품명에 쓰지 않습니다.' },
  { word: '할인', severity: 'block', note: '가격 혜택 문구는 상품명에 쓰지 않습니다.' },
  { word: '세일', severity: 'block', note: '가격 혜택 문구는 상품명에 쓰지 않습니다.' },
  { word: '파격', severity: 'block', note: '가격 과장 표현입니다.' },
  { word: '반값', severity: 'block', note: '가격 과장 표현입니다.' },
  { word: '리퍼', severity: 'block', note: '리퍼·재생품 여부는 별도 표기가 필요합니다.' },
  { word: '베스트', severity: 'warn', note: '판매 순위 오해 소지가 있어 근거를 확인하세요.' },
  { word: '인기', severity: 'warn', note: '근거 없는 인기 표현은 삭제를 권장합니다.' },
  { word: '대박', severity: 'warn', note: '구어체 과장 표현입니다.' },
  { word: '역대급', severity: 'warn', note: '과장 표현입니다.' }
];

const HEAVY_SYMBOLS = /[!@#$^&*_=\[\]{}|\\;:'"<>,?~★☆♥♡●◆■▶◀▲▼※]/g;

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 상품명 검사 — 금지어 · 중복 단어 · 특수문자 · 길이 */
export function checkSeoName(name, market = 'naver') {
  const raw = String(name || '').trim();
  const limit = market === 'coupang' ? 100 : 50;
  const length = Array.from(raw).length;
  const issues = [];

  if (!length) {
    return {
      name: raw, length, limit, ok: false, score: 0,
      issues: [{ type: 'empty', severity: 'block', message: '상품명을 입력해 주세요.', detail: '' }]
    };
  }

  if (length > limit) {
    issues.push({
      type: 'length', severity: 'block',
      message: `${limit}자 기준을 ${length - limit}자 초과했습니다.`,
      detail: `현재 ${length}자 / 권장 ${limit}자 이내`
    });
  }
  if (length < 15) {
    issues.push({
      type: 'short', severity: 'warn',
      message: '너무 짧습니다. 검색 키워드가 부족할 수 있어요.',
      detail: '15자 이상 25자 내외를 권장합니다.'
    });
  }

  for (const f of FORBIDDEN_WORDS) {
    if (raw.includes(f.word)) {
      issues.push({
        type: 'forbidden', severity: f.severity, match: f.word,
        message: `${f.severity === 'block' ? '금지' : '주의'} 표현 “${f.word}”`,
        detail: f.note
      });
    }
  }

  const symbols = raw.match(HEAVY_SYMBOLS) || [];
  if (symbols.length) {
    issues.push({
      type: 'symbol', severity: 'warn',
      message: `특수문자 ${symbols.length}개가 들어 있습니다.`,
      detail: `사용된 문자: ${[...new Set(symbols)].join(' ')} — 괄호·하이픈 정도만 남기세요.`
    });
  }

  const tokens = raw.split(/[\s/,.·+()\[\]{}~!-]+/).filter((t) => t.length >= 2);
  const uniq = [...new Set(tokens.map((t) => t.toLowerCase()))];
  const dups = [];
  for (const t of uniq) {
    const hits = raw.toLowerCase().match(new RegExp(escapeRe(t), 'g')) || [];
    if (hits.length > 1) dups.push({ token: t, count: hits.length });
  }
  if (dups.length) {
    issues.push({
      type: 'duplicate', severity: 'warn',
      message: `중복 단어 ${dups.length}건이 있습니다.`,
      detail: dups.slice(0, 6).map((d) => `“${d.token}” ×${d.count}`).join(', ')
    });
  }

  let score = 100;
  for (const i of issues) {
    if (i.type === 'length') score -= 35;
    else if (i.type === 'forbidden') score -= i.severity === 'block' ? 20 : 5;
    else if (i.type === 'duplicate') score -= 8;
    else if (i.type === 'symbol') score -= 8;
    else if (i.type === 'short') score -= 8;
  }
  const blocking = issues.some((i) => i.severity === 'block');
  return {
    name: raw, length, limit,
    score: Math.max(0, Math.min(100, score)),
    ok: !blocking,
    issues
  };
}

/* ────────────────────────────── 입력 정규화 ────────────────────────────── */

export function splitList(str) {
  return String(str || '')
    .split(/[,;\n|，、]+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

const UNIT_RE = /(\d+(?:[.,]\d+)?\s?(?:ml|mL|L|ℓ|g|kg|mAh|W|cm|mm|인치|개입|개|입|매|봉|팩|세트|매입|호|겹))/;

export function detectUnit(text) {
  const m = String(text || '').match(UNIT_RE);
  return m ? m[1].replace(/\s+/g, '') : '';
}

const AUDIENCE_MAP = [
  [/직장인|사무실|오피스/, '직장인'],
  [/운전|차량|드라이브/, '운전자'],
  [/강아지|반려견|소형견|댕댕/, '반려견'],
  [/고양이|반려묘|냥/, '반려묘'],
  [/운동|헬스|러닝|요가/, '운동러'],
  [/선물|기념일/, '선물용'],
  [/자취|신혼|원룸/, '자취'],
  [/아이|유아|키즈|초등/, '키즈'],
  [/20대|30대|40대|50대/, '2030'],
  [/학생|대학/, '학생'],
  [/여행|캠핑|출장/, '여행']
];

export function audienceTag(audience) {
  const src = String(audience || '').trim();
  if (!src) return '';
  for (const [re, tag] of AUDIENCE_MAP) if (re.test(src)) return tag;
  const first = splitList(src)[0] || src;
  const cut = first.split(/\s+/)[0];
  return Array.from(cut).slice(0, 6).join('');
}

export function normalizeInput(input = {}) {
  const category = CATEGORIES.find((c) => c.id === input.category) || CATEGORIES[0];
  const tone = TONES.find((t) => t.id === input.tone) || TONES[0];
  const market = ['naver', 'coupang', 'both'].includes(input.market) ? input.market : 'both';
  const keywords = splitList(input.keywords);
  const points = splitList(input.points);
  return {
    market,
    category: category.id,
    categoryData: category,
    tone: tone.id,
    toneData: tone,
    brand: String(input.brand || '').trim(),
    keywords,
    points,
    audience: String(input.audience || '').trim()
  };
}

/* ────────────────────────────── 상품명 생성 ────────────────────────────── */

/* 한글 조사 처리 — '{audience}이/가' 처럼 쓴 뒤 받침에 맞춰 하나를 고릅니다 */
const DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };

function hasBatchim(word) {
  const chars = Array.from(String(word || '').trim());
  const last = chars[chars.length - 1];
  if (!last) return true;
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const tail = (code - 0xac00) % 28;
    return tail !== 0;
  }
  if (/[0-9]/.test(last)) return !!DIGIT_BATCHIM[last];
  if (/[a-zA-Z]/.test(last)) return /[lmn]/i.test(last);
  return false;
}

export function resolveJosa(text) {
  return String(text || '').replace(/([가-힣A-Za-z0-9]+)(이\/가|은\/는|을\/를|과\/와|으로\/로)/g, (m, word, pair) => {
    const [withTail, without] = pair.split('/');
    const tail = hasBatchim(word);
    if (pair === '으로/로') {
      const chars = Array.from(word);
      const code = chars[chars.length - 1].charCodeAt(0);
      const isRieul = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 8;
      return word + (tail && !isRieul ? '으로' : '로');
    }
    return word + (tail ? withTail : without);
  });
}

function makeBag() {
  const used = [];
  return {
    words: used,
    has(w) {
      const k = w.toLowerCase();
      return used.some((u) => {
        const uk = u.toLowerCase();
        if (uk === k) return true;
        if (uk.length < 2 || k.length < 2) return false;
        return uk.includes(k) || k.includes(uk);
      });
    },
    addPhrase(phrase) {
      const ws = String(phrase).split(/\s+/).filter(Boolean);
      if (!ws.length) return '';
      if (this.has(ws[0])) return ''; // 첫 단어가 이미 쓰였으면 어색한 조각이 되므로 통째로 버림
      const kept = [];
      for (const w of ws) {
        if (this.has(w)) continue;
        used.push(w);
        kept.push(w);
      }
      return kept.join(' ');
    },
    add(token) {
      return this.addPhrase(token);
    }
  };
}

function fitName(tokens, limit) {
  const arr = tokens.filter(Boolean);
  const out = [...arr];
  while (Array.from(out.join(' ')).length > limit && out.length > 1) out.pop();
  let text = out.join(' ').trim();
  if (Array.from(text).length > limit) text = Array.from(text).slice(0, limit).join('').trim();
  return text;
}

function cleanAttrs(points, category, head) {
  const headWords = head.split(/\s+/).map((w) => w.toLowerCase());
  const pool = [...points, ...category.attrs];
  const seen = new Set();
  const out = [];
  for (const p of pool) {
    const p2 = p.trim();
    if (!p2) continue;
    if (p2.length > 22) continue;
    if (headWords.some((h) => h.length >= 2 && p2.toLowerCase().includes(h))) continue;
    const key = p2.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p2);
  }
  return out;
}

const NAVER_PATTERNS = [
  { label: '대표 키워드 선두형', desc: '검색 유입이 큰 대표 키워드를 맨 앞에 두는 기본형', pick: (i) => ['head', 'attr', 'attr', 'aud'] },
  { label: '카테고리 결합형', desc: '대표 키워드 + 카테고리 명칭으로 검색 범위를 넓힘', pick: () => ['head', 'noun', 'attr', 'aud'] },
  { label: '스펙·용량 강조형', desc: '용량·수량 단위를 앞쪽에 배치해 비교 검색에 대응', pick: () => ['head', 'unit', 'attr', 'attr'] },
  { label: '롱테일 조합형', desc: '보조 키워드를 함께 넣어 세부 검색어를 잡는 구조', pick: () => ['head', 'kw2', 'attr', 'aud'] },
  { label: '수식어 확장형', desc: '형용·속성어를 붙여 카테고리 안에서 차별화', pick: () => ['head', 'adj', 'attr', 'noun'] }
];

const COUPANG_PATTERNS = [
  { label: '브랜드 + 제품 + 스펙', desc: '쿠팡 권장 기본 구조', pick: () => ['brand', 'head', 'attr', 'unit'] },
  { label: '브랜드 + 제품 + 단위 + 카테고리', desc: '수량·용량과 카테고리를 함께 노출', pick: () => ['brand', 'head', 'unit', 'attr', 'noun'] },
  { label: '스펙 나열형', desc: '핵심 스펙 3개를 앞세워 비교표에서 눈에 띄게', pick: () => ['brand', 'head', 'attr', 'attr', 'attr'] },
  { label: '타깃 명시형', desc: '사용 대상을 명시해 클릭 의도를 좁힘', pick: () => ['brand', 'head', 'aud', 'attr', 'noun'] },
  { label: '풀 스펙형', desc: '브랜드·제품·단위·스펙을 모두 담은 확장형', pick: () => ['brand', 'head', 'unit', 'attr', 'attr'] }
];

function buildNames(input, patterns, limit, market) {
  const { keywords, points, audience } = input;
  const cat = input.categoryData;
  const tone = input.toneData;
  const head = keywords[0] || `${cat.label} ${cat.noun}`;
  const kw2 = keywords[1] || '';
  const attrs = cleanAttrs(points, cat, head);
  const unit = detectUnit([head, ...points].join(' '));
  const aud = audienceTag(audience);
  const adj = tone.adjectives[0];
  const raw = { head, brand: input.brand, kw2, noun: cat.noun, unit, aud, adj };

  return patterns.map((pattern, idx) => {
    const bag = makeBag();
    const cache = {};
    const shift = attrs.length ? idx % attrs.length : 0;
    const rotated = attrs.slice(shift).concat(attrs.slice(0, shift));
    let attrCursor = 0;
    const nextAttr = () => {
      while (attrCursor < rotated.length) {
        const t = bag.addPhrase(rotated[attrCursor++]);
        if (t) return t;
      }
      return '';
    };
    const get = (slot) => {
      if (slot === 'attr') return nextAttr();
      if (cache[slot] !== undefined) return cache[slot];
      const value = bag.addPhrase(raw[slot] || '');
      cache[slot] = value;
      return value;
    };

    const tokens = [];
    for (const slot of pattern.pick(idx)) {
      const t = get(slot);
      if (t) tokens.push(t);
    }
    // 최소 길이 보정
    while (Array.from(tokens.join(' ')).length < 22) {
      const extra = nextAttr();
      if (!extra) break;
      tokens.push(extra);
    }
    const text = fitName(tokens, limit);
    const check = checkSeoName(text, market === 'coupang' ? 'coupang' : 'naver');
    return {
      id: `${market}-${idx + 1}`,
      label: pattern.label,
      desc: pattern.desc,
      market: market === 'coupang' ? 'coupang' : 'naver',
      text,
      check
    };
  }).filter((n) => n.text);
}

/* ────────────────────────────── 후킹 카피 ────────────────────────────── */

const THUMB_HOOKS = {
  trust: [
    { headline: '{attr1}', sub: '{head} · 실측 기준', badge: '스펙 검증' },
    { headline: '{num}의 차이', sub: '{head}, 숫자로 확인', badge: '실측 데이터' },
    { headline: '{aud}을/를 위한 {noun}', sub: '{attr1} · {attr2}', badge: '실사용 후기' },
    { headline: '{focus}까지', sub: '{head} 하나로', badge: '1년 A/S' },
    { headline: '{head}', sub: '{attr1} · {attr2}', badge: '국내 A/S' }
  ],
  emotion: [
    { headline: '{scene}, 조금 더 가볍게', sub: '{head} 하나면 충분합니다', badge: '데일리 추천' },
    { headline: '{attr1}의 여유', sub: '{head} · {scene}', badge: '매일 쓰는' },
    { headline: '오늘부터 {head}', sub: '{aud}의 하루에', badge: '선물하기 좋은' },
    { headline: '{noun} 하나로 바뀌는 하루', sub: '{attr1}', badge: '무드 있는' },
    { headline: '조용히 편해지는', sub: '{head} · {attr1}', badge: '라이프' }
  ],
  value: [
    { headline: '이 구성에 이 가격', sub: '{head} · {attr1}', badge: '가성비 추천' },
    { headline: '필요한 것만 담았습니다', sub: '{head}', badge: '구성 알찬' },
    { headline: '{num} 구성으로', sub: '{head} 하나면 끝', badge: '실속 구성' },
    { headline: '처음 사는 분께 유리', sub: '{head} · {attr1}', badge: '첫 구매 추천' },
    { headline: '비교해 보세요', sub: '{head} — {attr1}', badge: '당일 출고' }
  ]
};

const trimText = (s, max) => {
  const arr = Array.from(String(s || '').replace(/\s+/g, ' ').trim());
  return arr.length > max ? arr.slice(0, max - 1).join('') + '…' : arr.join('');
};

export function buildThumbs(input) {
  const cat = input.categoryData;
  const tone = input.toneData;
  const head = input.keywords[0] || `${cat.label} ${cat.noun}`;
  const attrs = cleanAttrs(input.points, cat, head);
  const unit = detectUnit([head, ...input.points].join(' '));
  const aud = audienceTag(input.audience) || '나';
  const hooks = THUMB_HOOKS[tone.id] || THUMB_HOOKS.trust;
  const labels = ['스펙 후킹', '수치 후킹', '타깃 후킹', '문제 해결 후킹', '브랜드 후킹'];

  const filled = hooks.map((h, i) => {
    const vars = {
      head: trimText(head, 22),
      attr1: trimText(attrs[0] || cat.attrs[0], 22),
      attr2: trimText(attrs[1] || cat.attrs[1] || '', 22),
      attr3: trimText(attrs[2] || '', 22),
      aud: trimText(aud, 10),
      noun: trimText(cat.noun, 12),
      scene: trimText(cat.scene, 14),
      focus: trimText(cat.focus, 20),
      num: (unit && !/mAh|W$|cm$|mm$|인치$/.test(unit)) ? unit : trimText(attrs[0] || cat.attrs[0], 8)
    };
    const fill = (tpl) => resolveJosa(
      String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '').replace(/\s{2,}/g, ' ').trim()
    );
    return {
      id: `thumb-${i + 1}`,
      label: labels[i],
      headline: trimText(fill(h.headline), 22),
      sub: trimText(fill(h.sub), 28),
      badge: trimText(fill(h.badge), 10)
    };
  });
  // 중복 헤드라인 제거
  const seen = new Set();
  return filled.filter((t) => {
    const key = t.headline.toLowerCase();
    if (seen.has(key) || !t.headline) return false;
    seen.add(key);
    return true;
  });
}

/* ────────────────────────────── 상세페이지 6단 ────────────────────────────── */

function fillTemplate(tpl, vars) {
  const filled = String(tpl || '')
    .replace(/\{(\w+)\}/g, (_, k) => (vars[k] === undefined ? '' : vars[k]))
    .replace(/\s{2,}/g, ' ')
    .trim();
  return resolveJosa(filled);
}


/* 스펙표 — 셀러가 입력한 스펙과 카테고리 기본값이 어긋나지 않도록 정리합니다. */
const MATERIAL_RE = /(스테인리스|알루미늄|ABS|실리콘|원목|유리|세라믹|PP|TPE|린넨|가죽|메모리폼|폴리|면 |울)/;

function unitLabel(unit) {
  if (/mAh/i.test(unit)) return '배터리';
  if (/W$/i.test(unit)) return '소비전력';
  if (/(cm|mm|인치)$/.test(unit)) return '크기';
  return '용량·수량';
}

export function buildSpecRows(head, attrs, cat, unit, brand) {
  const rows = [
    ['제품명', head],
    ['주요 사양', attrs.slice(0, 3).join(' · ') || cat.attrs.slice(0, 3).join(' · ')]
  ];
  if (unit) rows.push([unitLabel(unit), unit]);

  const material = attrs.find((a) => MATERIAL_RE.test(a));
  for (const [k, v] of cat.specs) {
    let value = v;
    if (material && /재질|소재/.test(k)) value = material;
    if (unit && /용량/.test(k) && unitLabel(unit) === '용량·수량') continue; // 단위와 중복되는 행은 생략
    const same = rows.find((r) => r[0] === k);
    if (same) {
      if (value && !same[1].includes(value)) same[1] = `${same[1]} · ${value}`;
      continue;
    }
    rows.push([k, value]);
  }
  rows.push(['제조·판매', brand ? `${brand} (상세페이지 참조)` : '상세페이지 참조']);
  return rows;
}

export function buildDoc(input) {
  const cat = input.categoryData;
  const tone = input.toneData;
  const head = input.keywords[0] || `${cat.label} ${cat.noun}`;
  const attrs = cleanAttrs(input.points, cat, head);
  const unit = detectUnit([head, ...input.points].join(' '));
  const aud = input.audience || `${cat.label}을 찾는 분`;
  const idx = (Array.from(head).length + input.points.length) % 3;

  const vars = {
    head, focus: cat.focus, scene: cat.scene, noun: cat.noun, audience: aud,
    attr1: attrs[0] || cat.attrs[0], attr2: attrs[1] || cat.attrs[1] || '', attr3: attrs[2] || ''
  };

  const headline = {
    title: fillTemplate(tone.headline[idx % tone.headline.length], vars),
    sub: fillTemplate(tone.sub[idx % tone.sub.length], vars)
  };

  const pain = {
    lead: fillTemplate(tone.lead[idx % tone.lead.length], vars),
    items: cat.pains.map((p) => ({ title: p.t, body: p.b }))
  };

  const bodyTemplates = [
    '{attr}. 매일 쓰는 물건일수록 {focus}에서 차이가 납니다. {head}은/는 이 부분을 가장 먼저 손봤습니다.',
    '{attr} — {scene}에서 바로 체감되는 차이입니다. 쓰는 동안 신경 쓸 일이 줄어듭니다.',
    '{attr}. 처음 며칠보다 한 달 뒤가 더 만족스럽도록, 반복 사용을 기준으로 마감했습니다.'
  ];
  const strengthSource = (attrs.length ? attrs : cat.attrs).slice(0, 3);
  while (strengthSource.length < 3) strengthSource.push(cat.attrs[strengthSource.length % cat.attrs.length]);
  const strengths = strengthSource.map((a, i) => ({
    title: a,
    body: fillTemplate(bodyTemplates[i % bodyTemplates.length], { ...vars, attr: a })
  }));

  const spec = { title: '스펙 · 구성', rows: buildSpecRows(head, attrs, cat, unit, input.brand) };

  const faq = {
    title: '자주 묻는 질문',
    items: [
      ...cat.faqs,
      { q: '배송은 얼마나 걸리나요?', a: '평일 오후 2시 이전 결제 건은 당일 출고됩니다. 보통 1~2일 내 도착하며, 도서·산간 지역은 1일 더 소요될 수 있습니다.' },
      { q: '교환·반품이 가능한가요?', a: '수령 후 7일 이내, 미사용 상태라면 교환·반품이 가능합니다. 단순 변심의 경우 왕복 배송비가 발생합니다.' }
    ]
  };

  const shipping = {
    title: '배송 · CS 안내',
    rows: [
      ['배송 방법', '택배 (평일 기준 1~2일 소요)'],
      ['배송비', '3만 원 이상 구매 시 무료 · 기본 3,000원'],
      ['교환·반품', '수령 후 7일 이내 (미사용 상태)'],
      ['A/S', '구매 후 1년 · 평일 10:00~17:00'],
      ['문의', input.brand ? `${input.brand} 카카오톡 채널` : '판매자 문의']
    ]
  };

  return {
    headline,
    pain,
    strengths,
    spec,
    faq,
    shipping,
    meta: {
      market: input.market,
      category: cat.label,
      tone: tone.label,
      brand: input.brand,
      keywords: input.keywords,
      audience: input.audience
    }
  };
}

/* ────────────────────────────── 내보내기 ────────────────────────────── */

export function toMarkdown(doc) {
  const L = [];
  L.push(`# ${doc.headline.title}`);
  L.push('');
  L.push(`> ${doc.headline.sub}`);
  L.push('');
  L.push('## 1. 왜 이 제품인가');
  L.push('');
  L.push(doc.pain.lead);
  L.push('');
  doc.pain.items.forEach((p) => {
    L.push(`- **${p.title}** — ${p.body}`);
  });
  L.push('');
  L.push('## 2. 핵심 강점 3가지');
  L.push('');
  doc.strengths.forEach((s, i) => {
    L.push(`### ${i + 1}. ${s.title}`);
    L.push('');
    L.push(s.body);
    L.push('');
  });
  L.push('## 3. 스펙 · 구성');
  L.push('');
  L.push('| 항목 | 내용 |');
  L.push('| --- | --- |');
  doc.spec.rows.forEach(([k, v]) => L.push(`| ${k} | ${v} |`));
  L.push('');
  L.push('## 4. 자주 묻는 질문');
  L.push('');
  doc.faq.items.forEach((f) => {
    L.push(`**Q. ${f.q}**`);
    L.push('');
    L.push(`A. ${f.a}`);
    L.push('');
  });
  L.push('## 5. 배송 · CS 안내');
  L.push('');
  doc.shipping.rows.forEach(([k, v]) => L.push(`- **${k}**: ${v}`));
  L.push('');
  L.push('---');
  L.push('');
  L.push(`스펙 수치는 실제 상품 정보로 확인 후 수정해 주세요. · ${doc.meta.category} / ${doc.meta.tone}`);
  return L.join('\n');
}

export function toText(doc) {
  const L = [];
  L.push(doc.headline.title);
  L.push(doc.headline.sub);
  L.push('');
  L.push('[1] 왜 이 제품인가');
  L.push(doc.pain.lead);
  doc.pain.items.forEach((p, i) => L.push(`${i + 1}) ${p.title} — ${p.body}`));
  L.push('');
  L.push('[2] 핵심 강점 3가지');
  doc.strengths.forEach((s, i) => {
    L.push(`${i + 1}. ${s.title}`);
    L.push(`   ${s.body}`);
  });
  L.push('');
  L.push('[3] 스펙 · 구성');
  doc.spec.rows.forEach(([k, v]) => L.push(`· ${k}: ${v}`));
  L.push('');
  L.push('[4] 자주 묻는 질문');
  doc.faq.items.forEach((f) => {
    L.push(`Q. ${f.q}`);
    L.push(`A. ${f.a}`);
  });
  L.push('');
  L.push('[5] 배송 · CS 안내');
  doc.shipping.rows.forEach(([k, v]) => L.push(`· ${k}: ${v}`));
  L.push('');
  L.push('※ 스펙 수치는 실제 상품 정보로 확인 후 수정해 주세요.');
  return L.join('\n');
}

export function toHtml(doc) {
  const S = {
    wrap: 'max-width:780px;margin:0 auto;padding:0 4px;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;color:#1b1d21;line-height:1.75;font-size:16px;word-break:keep-all;',
    h1: 'font-size:26px;line-height:1.36;font-weight:800;letter-spacing:-0.02em;margin:0 0 12px;',
    sub: 'font-size:15px;color:#5b6270;margin:0 0 32px;',
    h2: 'font-size:19px;font-weight:800;letter-spacing:-0.01em;margin:44px 0 16px;padding-left:12px;border-left:4px solid #3552e0;',
    p: 'margin:0 0 12px;',
    li: 'margin:0 0 12px;',
    strong: 'font-weight:700;',
    card: 'background:#f7f8fb;border-radius:14px;padding:18px 20px;margin:0 0 12px;',
    table: 'width:100%;border-collapse:collapse;font-size:15px;',
    th: 'background:#f2f4f9;text-align:left;padding:11px 14px;border:1px solid #e4e7ef;font-weight:700;width:32%;',
    td: 'padding:11px 14px;border:1px solid #e4e7ef;',
    q: 'font-weight:700;margin:20px 0 6px;',
    a: 'margin:0 0 6px;color:#40495c;',
    foot: 'margin-top:36px;padding-top:16px;border-top:1px solid #e4e7ef;font-size:13px;color:#8b91a1;'
  };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const L = [];
  L.push(`<div style="${S.wrap}">`);
  L.push(`  <h1 style="${S.h1}">${esc(doc.headline.title)}</h1>`);
  L.push(`  <p style="${S.sub}">${esc(doc.headline.sub)}</p>`);

  L.push(`  <h2 style="${S.h2}">왜 이 제품인가</h2>`);
  L.push(`  <p style="${S.p}">${esc(doc.pain.lead)}</p>`);
  doc.pain.items.forEach((p) => {
    L.push(`  <div style="${S.card}"><p style="${S.p}"><strong style="${S.strong}">${esc(p.title)}</strong></p><p style="margin:0;color:#40495c;">${esc(p.body)}</p></div>`);
  });

  L.push(`  <h2 style="${S.h2}">핵심 강점 3가지</h2>`);
  doc.strengths.forEach((s, i) => {
    L.push(`  <p style="margin:0 0 4px;font-size:15px;color:#3552e0;font-weight:800;">0${i + 1}</p>`);
    L.push(`  <p style="margin:0 0 6px;font-size:18px;font-weight:700;">${esc(s.title)}</p>`);
    L.push(`  <p style="margin:0 0 22px;color:#40495c;">${esc(s.body)}</p>`);
  });

  L.push(`  <h2 style="${S.h2}">스펙 · 구성</h2>`);
  L.push(`  <table style="${S.table}"><tbody>`);
  doc.spec.rows.forEach(([k, v]) => {
    L.push(`    <tr><th style="${S.th}">${esc(k)}</th><td style="${S.td}">${esc(v)}</td></tr>`);
  });
  L.push('  </tbody></table>');

  L.push(`  <h2 style="${S.h2}">자주 묻는 질문</h2>`);
  doc.faq.items.forEach((f) => {
    L.push(`  <p style="${S.q}">Q. ${esc(f.q)}</p>`);
    L.push(`  <p style="${S.a}">A. ${esc(f.a)}</p>`);
  });

  L.push(`  <h2 style="${S.h2}">배송 · CS 안내</h2>`);
  L.push(`  <table style="${S.table}"><tbody>`);
  doc.shipping.rows.forEach(([k, v]) => {
    L.push(`    <tr><th style="${S.th}">${esc(k)}</th><td style="${S.td}">${esc(v)}</td></tr>`);
  });
  L.push('  </tbody></table>');

  L.push(`  <p style="${S.foot}">스펙 수치는 실제 상품 정보로 확인 후 수정해 주세요. · ${esc(doc.meta.category)} / ${esc(doc.meta.tone)}</p>`);
  L.push('</div>');
  return L.join('\n');
}

/* ────────────────────────────── 전체 생성 ────────────────────────────── */

export function generateAll(rawInput) {
  const input = normalizeInput(rawInput);
  const head = input.keywords[0] || `${input.categoryData.label} ${input.categoryData.noun}`;
  const warnings = [];
  if (!input.keywords.length) warnings.push('핵심 키워드가 비어 있어 카테고리 기본값으로 생성했습니다.');
  if (!input.points.length) warnings.push('셀링포인트가 비어 있어 카테고리 기본 속성으로 채웠습니다.');
  if (input.market === 'coupang' && !input.brand) warnings.push('브랜드명을 입력하면 쿠팡 권장 구조(브랜드+제품+스펙)로 완성됩니다.');

  const naver = input.market === 'coupang' ? [] : buildNames(input, NAVER_PATTERNS, 50, 'naver');
  const coupang = input.market === 'naver' ? [] : buildNames(input, COUPANG_PATTERNS, 100, 'coupang');
  const doc = buildDoc(input);
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    inputs: { ...rawInput, market: input.market, category: input.category, tone: input.tone },
    resolved: {
      head,
      brand: input.brand,
      keywords: input.keywords,
      attrs: cleanAttrs(input.points, input.categoryData, head),
      audienceTag: audienceTag(input.audience),
      unit: detectUnit([head, ...input.points].join(' '))
    },
    names: { naver, coupang },
    thumbs: buildThumbs(input),
    doc,
    warnings
  };
}

/** 결과 전체를 한 번에 복사할 때 쓰는 텍스트 */
export function allNamesText(result) {
  const L = [];
  const push = (marketLabel, list) => {
    if (!list.length) return;
    L.push(`[${marketLabel}]`);
    list.forEach((n, i) => L.push(`${i + 1}. ${n.text}  (${n.check.length}자${n.check.issues.length ? ` · 확인 ${n.check.issues.length}건` : ' · 통과'})`));
    L.push('');
  };
  push('네이버 스마트스토어 · SEO 상품명', result.names.naver);
  push('쿠팡 · SEO 상품명', result.names.coupang);
  L.push('[썸네일 · 배너 후킹 카피]');
  result.thumbs.forEach((t, i) => L.push(`${i + 1}. ${t.headline} / ${t.sub} / ${t.badge}`));
  return L.join('\n');
}
