import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { extractCandidatesFromText, MAX_TEXT_CHARS, MAX_ITEMS } from '@/lib/collector/extract-text';
import { candidateSchema, type RawCandidate } from '@/lib/collector/llm';
import { isDuplicate, isDuplicatePair, getExistingTargets } from '@/lib/collector/dedupe';
import { judgeCandidate, normalizeText } from '@/lib/collector/verify';
import { GEMINI_MODEL } from '@/lib/collector/config';
import { todayKst, toIsoDate } from '@/lib/kst';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// 공식 일정 붙여넣기 → 승인 대기 큐 (STEP M-1). 관리자 전용.
//  action "preview": 붙여넣은 글에서 팝업을 추출하고 본문 대조·중복 여부를 표시한다 (DB에 쓰지 않음)
//  action "enqueue": 관리자가 고른 후보를 승인 대기 큐(Submission, pending)에 넣는다 (게시는 승인 화면에서)

const sourceUrlSchema = z
  .string()
  .trim()
  .url('공식 페이지 주소를 올바르게 입력해주세요.')
  .refine((u) => /^https?:\/\//i.test(u), 'http(s) 주소만 사용할 수 있습니다.');

const previewSchema = z.object({
  action: z.literal('preview'),
  sourceUrl: sourceUrlSchema,
  text: z.string().trim().min(30, '붙여넣은 글이 너무 짧습니다.').max(MAX_TEXT_CHARS, `본문은 ${MAX_TEXT_CHARS.toLocaleString()}자 이내로 붙여넣어주세요.`),
});

const enqueueSchema = z.object({
  action: z.literal('enqueue'),
  sourceUrl: sourceUrlSchema,
  items: z
    .array(
      z.object({
        candidate: candidateSchema,
        verification: z.object({ level: z.string().max(30), detail: z.string().max(500) }),
      }),
    )
    .min(1, '추가할 후보를 선택해주세요.')
    .max(MAX_ITEMS),
});

// 한 공식 페이지에 팝업이 여러 개 있으면 후보가 모두 같은 출처 주소를 가진다.
// 기존 중복 판정은 "출처 주소가 같으면 중복"이라 이 도구에서는 서로(또 이전에 가져온 같은 페이지의 다른 팝업을) 중복으로 오판한다.
// 그래서 출처 주소를 빼고 이름·기간·주소 규칙만으로 비교한다.
const withoutUrl = <T extends { sourceUrl?: string | null }>(item: T): T => ({ ...item, sourceUrl: null });

async function loadExistingTargets(dateObj: Date) {
  return (await getExistingTargets(dateObj)).map(withoutUrl);
}

function kstMidnight(): { dateStr: string; dateObj: Date } {
  const dateStr = toIsoDate(todayKst());
  return { dateStr, dateObj: new Date(`${dateStr}T00:00:00+09:00`) };
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const action = body?.action;
    const { dateStr, dateObj } = kstMidnight();

    if (action === 'preview') {
      const { text, sourceUrl } = previewSchema.parse(body);
      const extracted = await extractCandidatesFromText({ text, sourceUrl, todayKst: dateStr });
      if (extracted.parseFailed) {
        return NextResponse.json({ error: 'AI 응답을 해석하지 못했습니다. 다시 시도하거나 본문을 나눠 붙여넣어주세요.' }, { status: 502 });
      }

      const existing = await loadExistingTargets(dateObj);
      const page = { bodyText: text, normalizedBody: normalizeText(text) };
      const accepted: RawCandidate[] = [];

      const items = extracted.items.map((candidate) => {
        // 붙여넣은 글과 대조: 이름·일정이 글에 실제로 있는지 (AI가 지어낸 값 걸러내기)
        const verification = judgeCandidate(candidate, page);
        const ended = !!candidate.endDate && candidate.endDate < dateStr;
        const forDedupe = withoutUrl(candidate);
        const duplicate =
          isDuplicate(forDedupe, existing) || accepted.some((a) => isDuplicatePair(forDedupe, a));
        if (!duplicate) accepted.push(forDedupe);
        return { candidate, verification: { level: verification.level, detail: verification.detail }, ended, duplicate };
      });

      return NextResponse.json({ items, invalid: extracted.invalid, todayKst: dateStr });
    }

    if (action === 'enqueue') {
      const { items, sourceUrl } = enqueueSchema.parse(body);
      const existing = await loadExistingTargets(dateObj);
      let created = 0;
      const skipped: string[] = [];

      for (const { candidate, verification } of items) {
        // 미리보기 이후 다른 곳에서 등록됐을 수 있으니 저장 직전에 중복을 다시 확인
        if (isDuplicate(withoutUrl(candidate) as RawCandidate, existing)) {
          skipped.push(candidate.name);
          continue;
        }
        await prisma.submission.create({
          data: {
            status: 'pending',
            submitterContact: 'admin-import',
            popupData: {
              name: candidate.name,
              brand: candidate.brandName || null,
              category: candidate.category,
              address: candidate.address,
              startDate: candidate.startDate,
              endDate: candidate.endDate || null,
              description: candidate.description || '',
              sourceUrl,
              autoCollected: true,
              autoMeta: {
                origin: 'admin-paste',
                model: GEMINI_MODEL,
                verification: verification.level,
                detail: verification.detail,
                collectedAt: new Date().toISOString(),
              },
            },
          },
        });
        existing.push({
          name: candidate.name,
          brandName: candidate.brandName,
          startDate: new Date(candidate.startDate),
          endDate: candidate.endDate ? new Date(candidate.endDate) : null,
          address: candidate.address,
          sourceUrl: null,
        });
        created++;
      }
      return NextResponse.json({ created, skippedDuplicates: skipped });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0]?.message || '입력값이 올바르지 않습니다.' }, { status: 400 });
    }
    console.error('POST /api/admin/import error:', error);
    let message: string = error?.message || 'Internal Server Error';
    if (process.env.GEMINI_API_KEY) message = message.replaceAll(process.env.GEMINI_API_KEY, '[REDACTED]');
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
