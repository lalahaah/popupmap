import { prisma } from '@/lib/prisma';
import {
  GEMINI_MODEL,
  WINDOW_DAYS,
  MAX_CANDIDATES,
  MAX_PENDING_AUTO,
  MAX_AUTO_PUBLISH,
  isAutoPublishEnabled,
} from './config';
import { checkAutoPublishRules, resolveCoordsStrict, publishAutoPopup } from './publish';
import { collectRawCandidates, RawCandidate } from './llm';
import {
  verifyCandidate,
  VerificationResult,
  isVertexAiHost,
  isGoogleHost,
} from './verify';
import { getExistingTargets, isDuplicate, isDuplicatePair } from './dedupe';

function getTodayKst(): { dateStr: string; dateObj: Date; maxStartDateStr: string } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dateStr = formatter.format(new Date()); // YYYY-MM-DD
  const dateObj = new Date(`${dateStr}T00:00:00+09:00`);

  const maxDateObj = new Date(dateObj.getTime() + WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const maxStartDateStr = formatter.format(maxDateObj);

  return { dateStr, dateObj, maxStartDateStr };
}

export interface RunCollectorOptions {
  dryRun?: boolean;
}

export interface DroppedItem {
  name: string;
  sourceUrl: string;
  reason: 'mismatch' | 'duplicate' | 'ended' | 'out_of_window' | 'unresolved_redirect' | 'invalid' | 'queue_full';
  detail: string;
}

export async function runCollector(options: RunCollectorOptions = {}) {
  const startTime = Date.now();
  const dryRun = !!options.dryRun;
  const dropped: DroppedItem[] = [];

  // ① 오늘 날짜(KST) 계산
  const { dateStr: todayKst, dateObj: todayDateObj, maxStartDateStr } = getTodayKst();

  // ② pending이면서 popupData.autoCollected===true인 건수가 MAX_PENDING_AUTO 이상이면 backlog 종료
  const pendingSubmissions = await prisma.submission.findMany({
    where: { status: 'pending' },
    select: { popupData: true },
  });

  const pendingAuto = pendingSubmissions.filter((sub) => {
    const data = sub.popupData as any;
    return data && data.autoCollected === true;
  }).length;

  // 자동 게시가 켜져 있으면 큐가 가득 차도 수집을 계속한다 (자동 게시분은 큐를 쓰지 않으므로).
  // 이때 큐로 가야 하는 건은 아래 ⑪에서 폐기(queue_full)한다.
  const autoEnabled = isAutoPublishEnabled();
  const queueFull = pendingAuto >= MAX_PENDING_AUTO;

  if (queueFull && !autoEnabled) {
    const elapsedMs = Date.now() - startTime;
    return {
      skipped: 'backlog',
      pendingAuto,
      maxPendingAuto: MAX_PENDING_AUTO,
      todayKst,
      elapsedMs,
      timeBudgetWarning: elapsedMs > 45000,
    };
  }

  // ③ existingNames 구성 (최근 popups 이름 최대 150개 + pending submissions 이름 최대 50개)
  const recentPopups = await prisma.popup.findMany({
    orderBy: { createdAt: 'desc' },
    take: 150,
    select: { name: true },
  });

  const recentPending = await prisma.submission.findMany({
    where: { status: 'pending' },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { popupData: true },
  });

  const existingNamesSet = new Set<string>();
  for (const p of recentPopups) {
    if (p.name) existingNamesSet.add(p.name);
  }
  for (const s of recentPending) {
    const data = s.popupData as any;
    if (data?.name && typeof data.name === 'string') {
      existingNamesSet.add(data.name);
    }
  }
  const existingNames = Array.from(existingNamesSet);

  // ④ collectRawCandidates 호출 (그룹 병렬)
  const {
    items: rawCandidates,
    invalidCount,
    invalidItems,
    llm: llmDiag,
    grounded,
    retried,
    perCall,
  } = await collectRawCandidates({
    todayKst,
    existingNames,
  });

  if (!grounded) {
    const elapsedMs = Date.now() - startTime;
    return {
      skipped: 'no_grounding',
      retried,
      grounded,
      elapsedMs,
      timeBudgetWarning: elapsedMs > 45000,
      ...(dryRun ? { perCall } : {}),
      llm: llmDiag,
    };
  }

  if (invalidItems) {
    for (const inv of invalidItems) {
      dropped.push({
        name: inv.name,
        sourceUrl: inv.sourceUrl,
        reason: 'invalid',
        detail: inv.detail,
      });
    }
  }

  // ⑤ 그룹 간 중복 제거 (강화된 중복 판정 규칙 동일 적용)
  const uniqueGroupCandidates: RawCandidate[] = [];
  let groupDuplicatesCount = 0;

  for (const cand of rawCandidates) {
    const isDup = uniqueGroupCandidates.some((existing) => isDuplicatePair(cand, existing));

    if (isDup) {
      groupDuplicatesCount++;
      dropped.push({
        name: cand.name,
        sourceUrl: cand.sourceUrl,
        reason: 'duplicate',
        detail: `그룹 간 중복`,
      });
    } else {
      uniqueGroupCandidates.push(cand);
    }
  }

  // ⑥ 종료(endDate < 오늘)이거나 startDate가 오늘+WINDOW_DAYS 이후인 항목 제거
  let endedCount = 0;
  const inRangeCandidates: RawCandidate[] = [];

  for (const cand of uniqueGroupCandidates) {
    if (cand.endDate && cand.endDate < todayKst) {
      endedCount++;
      dropped.push({
        name: cand.name,
        sourceUrl: cand.sourceUrl,
        reason: 'ended',
        detail: `종료일(${cand.endDate})이 오늘(${todayKst}) 이전임`,
      });
      continue;
    }
    if (cand.startDate > maxStartDateStr) {
      endedCount++;
      dropped.push({
        name: cand.name,
        sourceUrl: cand.sourceUrl,
        reason: 'out_of_window',
        detail: `시작일(${cand.startDate})이 ${WINDOW_DAYS}일 후(${maxStartDateStr})를 초과함`,
      });
      continue;
    }
    inRangeCandidates.push(cand);
  }

  // ⑦ 기존 DB 대상(popups, submissions) 중복 제거 (dedupe)
  const existingTargets = await getExistingTargets(todayDateObj);
  let dbDuplicatesCount = 0;
  const dedupedCandidates: RawCandidate[] = [];

  for (const cand of inRangeCandidates) {
    if (isDuplicate(cand, existingTargets)) {
      dbDuplicatesCount++;
      dropped.push({
        name: cand.name,
        sourceUrl: cand.sourceUrl,
        reason: 'duplicate',
        detail: '기존 팝업 또는 제보와 중복',
      });
    } else {
      dedupedCandidates.push(cand);
      existingTargets.push({
        name: cand.name,
        brandName: cand.brandName,
        startDate: cand.startDate ? new Date(cand.startDate) : null,
        endDate: cand.endDate ? new Date(cand.endDate) : null,
        address: cand.address,
        sourceUrl: cand.sourceUrl,
      });
    }
  }

  // ⑧ MAX_CANDIDATES(15건) 상한 슬라이스 적용
  const cappedCandidates = dedupedCandidates.slice(0, MAX_CANDIDATES);

  // ⑨ 출처 검증 (최대 15건에 대해 동시에 최대 5건씩 병렬 처리)
  let mismatchCount = 0;
  const verifiedList: Array<{
    candidate: RawCandidate;
    result: VerificationResult;
    effectiveUrl: string;
  }> = [];

  for (let i = 0; i < cappedCandidates.length; i += 5) {
    const chunk = cappedCandidates.slice(i, i + 5);
    const results = await Promise.all(chunk.map((cand) => verifyCandidate(cand)));

    for (let j = 0; j < chunk.length; j++) {
      const cand = chunk[j];
      const res = results[j];
      const isVertex = isVertexAiHost(cand.sourceUrl);

      // vertexaisearch URL인 경우: finalUrl 확인 및 검증
      if (isVertex) {
        if (!res.finalUrl || isGoogleHost(res.finalUrl)) {
          dropped.push({
            name: cand.name,
            sourceUrl: cand.sourceUrl,
            reason: 'unresolved_redirect',
            detail: `최종 URL이 유효한 외부 출처로 리다이렉트되지 않음 (${res.finalUrl || 'URL 없음'}, ${res.detail})`,
          });
          continue; // 폐기
        }
      }

      // mismatch인 경우 폐기
      if (res.level === 'mismatch') {
        mismatchCount++;
        dropped.push({
          name: cand.name,
          sourceUrl: cand.sourceUrl,
          reason: 'mismatch',
          detail: res.detail,
        });
        continue; // 폐기
      }

      // 유효한 최종 URL 결정
      const effectiveUrl = (isVertex ? res.finalUrl : (res.finalUrl || cand.sourceUrl))!;

      verifiedList.push({
        candidate: cand,
        result: res,
        effectiveUrl,
      });
    }
  }

  // ⑩ 통계 계산
  let verifiedCount = 0;
  let nameOnlyCount = 0;
  let unreadableCount = 0;

  for (const item of verifiedList) {
    if (item.result.level === 'verified') verifiedCount++;
    else if (item.result.level === 'name_only') nameOnlyCount++;
    else if (item.result.level === 'unreadable') unreadableCount++;
  }

  // ⑪ 자동 게시 판정: 규칙(동기) → 좌표 확보(카카오 주소검색) → 상한 적용
  //    - 자동 게시가 꺼져 있고 dryRun도 아니면 판정을 건너뛴다 (기존 동작과 동일: 전부 승인 큐로)
  //    - dryRun이면 꺼져 있어도 "켜졌다면 어떻게 되는지"를 계산해 보여준다
  interface AutoDecision {
    item: (typeof verifiedList)[number];
    coords: { lat: number; lng: number } | null;
    publish: boolean;
    reason?: string; // 자동 게시되지 못한 사유 (승인 큐 행 사유)
  }

  const decisions: AutoDecision[] = verifiedList.map((item) => {
    const rule = autoEnabled || dryRun
      ? checkAutoPublishRules(item.candidate, item.result, item.effectiveUrl, todayKst)
      : { ok: false, reason: undefined };
    return { item, coords: null, publish: false, reason: rule.ok ? undefined : rule.reason };
  });

  if (autoEnabled || dryRun) {
    const geocodable = decisions.filter((d) => d.reason === undefined);
    for (let i = 0; i < geocodable.length; i += 5) {
      const chunk = geocodable.slice(i, i + 5);
      const results = await Promise.all(chunk.map((d) => resolveCoordsStrict(d.item.candidate.address)));
      chunk.forEach((d, idx) => {
        const r = results[idx];
        if (r.ok) d.coords = { lat: r.lat, lng: r.lng };
        else d.reason = r.reason;
      });
    }

    let plannedPublish = 0;
    for (const d of decisions) {
      if (!d.coords) continue;
      if (plannedPublish < MAX_AUTO_PUBLISH) {
        d.publish = true;
        plannedPublish++;
      } else {
        d.reason = `1회 자동 게시 상한(${MAX_AUTO_PUBLISH}건) 초과 → 사람 검수`;
      }
    }
  }

  // ⑫ 실제 반영 (dryRun이 아닌 경우)
  let insertedCount = 0; // 승인 큐(Submission)에 들어간 건수
  let autoPublishedCount = 0; // Popup으로 바로 게시된 건수
  const autoPublishedNames: string[] = [];
  let queueFullDropped = 0;

  if (!dryRun) {
    for (const d of decisions) {
      const { candidate, result, effectiveUrl } = d.item;

      if (autoEnabled && d.publish && d.coords) {
        try {
          const created = await publishAutoPopup({
            candidate,
            effectiveUrl,
            verification: result,
            lat: d.coords.lat,
            lng: d.coords.lng,
          });
          autoPublishedCount++;
          autoPublishedNames.push(created.name);
          continue;
        } catch (e: any) {
          // 게시 실패(예: AutoPublication 테이블 미생성) 시 데이터 유실 없이 승인 큐로 폴백
          console.error('자동 게시 실패, 승인 큐로 폴백:', e);
          d.publish = false;
          d.reason = `자동 게시 중 DB 오류: ${String(e?.message || e).slice(0, 120)}`;
        }
      }

      if (autoEnabled && queueFull) {
        queueFullDropped++;
        dropped.push({
          name: candidate.name,
          sourceUrl: effectiveUrl,
          reason: 'queue_full',
          detail: `승인 큐가 가득 차 폐기 (대기 ${pendingAuto}건 ≥ ${MAX_PENDING_AUTO}). 사유: ${d.reason ?? '-'}`,
        });
        continue;
      }

      await prisma.submission.create({
        data: {
          status: 'pending',
          submitterContact: 'auto-collector',
          popupData: {
            name: candidate.name,
            brand: candidate.brandName || null,
            category: candidate.category,
            address: candidate.address,
            startDate: candidate.startDate,
            endDate: candidate.endDate || null,
            description: candidate.description || '',
            sourceUrl: effectiveUrl,
            autoCollected: true,
            autoMeta: {
              model: GEMINI_MODEL,
              verification: result.level,
              detail: result.detail,
              collectedAt: new Date().toISOString(),
              ...(autoEnabled && d.reason ? { queueReason: d.reason } : {}),
            },
          },
        },
      });
      insertedCount++;
    }
  }

  // ⑬ 요약 및 응답 반환
  const elapsedMs = Date.now() - startTime;
  const timeBudgetWarning = elapsedMs > 45000;

  const baseSummary = {
    model: GEMINI_MODEL,
    dryRun,
    grounded,
    retried,
    elapsedMs,
    timeBudgetWarning,
    parsed: rawCandidates.length + invalidCount,
    invalid: invalidCount,
    ended: endedCount,
    duplicates: groupDuplicatesCount + dbDuplicatesCount,
    mismatch: mismatchCount,
    verified: verifiedCount,
    name_only: nameOnlyCount,
    unreadable: unreadableCount,
    inserted: dryRun ? 0 : insertedCount,
    autoPublish: {
      enabled: autoEnabled,
      published: dryRun ? 0 : autoPublishedCount,
      publishedNames: dryRun ? [] : autoPublishedNames,
      queueFullDropped,
      maxPerRun: MAX_AUTO_PUBLISH,
    },
  };

  if (dryRun) {
    return {
      ...baseSummary,
      perCall,
      llm: llmDiag,
      candidates: verifiedList.map((c) => ({
        name: c.candidate.name,
        brand: c.candidate.brandName,
        category: c.candidate.category,
        address: c.candidate.address,
        startDate: c.candidate.startDate,
        endDate: c.candidate.endDate,
        description: c.candidate.description,
        sourceUrl: c.candidate.sourceUrl, // 원본
        finalUrl: c.effectiveUrl, // 최종
        verification: c.result.level,
        detail: c.result.detail,
        addressCheck: c.result.address ?? null,
      })),
      // 자동 게시가 켜졌다면(AUTO_PUBLISH=1) 어떻게 되는지 미리보기 (이 호출은 DB에 아무것도 쓰지 않음)
      autoPublishPreview: decisions.map((d) => ({
        name: d.item.candidate.name,
        address: d.item.candidate.address,
        decision: d.publish ? 'AUTO_PUBLISH' : 'QUEUE',
        reason: d.reason ?? null,
        coords: d.coords,
      })),
      dropped,
    };
  }

  return {
    ...baseSummary,
    candidates: verifiedList.map((c) => ({
      name: c.candidate.name,
      sourceUrl: c.effectiveUrl,
      verification: c.result.level,
    })),
  };
}
