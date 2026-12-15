// 출처 본문에서 "일정 변경·조기 종료" 안내 문구와 날짜 힌트를 뽑는다 (STEP M-3)
// LLM 없이 규칙 기반으로만 동작한다 — 관리자가 근거를 보고 판단하도록 문맥(snippet)을 함께 남긴다.

export interface NoticeSignal {
  key: string;      // 사유 코드에 쓰는 안정적인 이름 (예: '조기 종료')
  count: number;    // 본문에 나타난 횟수 — 기준선보다 늘면 새 안내가 추가된 것으로 본다
  snippet: string;  // 마지막으로 나타난 위치의 앞뒤 문맥
}

// 운영 시간 안내("운영 종료 시간")처럼 흔한 문장에 걸리지 않도록 구체적인 표현만 쓴다.
const NOTICE_PATTERNS: Array<{ key: string; re: RegExp }> = [
  { key: '조기 종료', re: /조기\s?(종료|마감)/ },
  { key: '일정 변경', re: /(일정|기간|운영\s?기간)\s?(이\s)?변경/ },
  { key: '오픈 연기', re: /(오픈|개최|행사)\s?(이\s)?(연기|취소)|취소되었|취소됩니다/ },
  { key: '기간 연장', re: /(기간|운영|오픈)\s?연장|추가\s?연장|연장\s?(운영|오픈)/ },
  { key: '종료 안내', re: /종료되었(습니다|으며)|종료됐습니다|마감되었습니다/ },
];

const SNIPPET_RADIUS = 28;

export function extractNotices(bodyText: string): NoticeSignal[] {
  const found: NoticeSignal[] = [];
  for (const { key, re } of NOTICE_PATTERNS) {
    const all = Array.from(bodyText.matchAll(new RegExp(re.source, 'g')));
    if (all.length === 0) continue;
    const m = all[all.length - 1];
    const idx = m.index ?? 0;
    const start = Math.max(0, idx - SNIPPET_RADIUS);
    const end = Math.min(bodyText.length, idx + m[0].length + SNIPPET_RADIUS);
    found.push({ key, count: all.length, snippet: bodyText.slice(start, end).replace(/\s+/g, ' ').trim() });
  }
  return found;
}

/**
 * 본문에서 날짜처럼 보이는 표기를 중복 없이 최대 max개 (표시용 힌트).
 * 연도가 있는 형식은 YYYY-MM-DD로 통일, 연도 없는 "M월 D일"은 그대로 둔다.
 */
export function extractDateHints(bodyText: string, max = 8): string[] {
  const hints: string[] = [];
  const add = (v: string) => {
    if (hints.length < max && !hints.includes(v)) hints.push(v);
  };

  const full = /(20\d{2})[.\-/]\s?(\d{1,2})[.\-/]\s?(\d{1,2})/g;
  const kor = /(\d{1,2})월\s?(\d{1,2})일/g;

  // 본문 등장 순서를 유지하기 위해 두 패턴의 매치를 위치순으로 합친다
  const matches: Array<{ index: number; value: string }> = [];
  for (const m of Array.from(bodyText.matchAll(full))) {
    matches.push({ index: m.index ?? 0, value: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` });
  }
  for (const m of Array.from(bodyText.matchAll(kor))) {
    matches.push({ index: m.index ?? 0, value: `${Number(m[1])}월 ${Number(m[2])}일` });
  }
  matches.sort((a, b) => a.index - b.index).forEach(x => add(x.value));
  return hints;
}
