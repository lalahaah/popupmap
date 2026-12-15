import { Popup } from '@/types/popup';

export function getPopupPinHtml(popup: Popup, isHighlighted: boolean = false): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let dDayText = '';
  let isNew = false;

  if (popup.endDate) {
    const end = new Date(popup.endDate);
    end.setHours(0, 0, 0, 0);
    const diffTimeEnd = end.getTime() - today.getTime();
    const diffDaysEnd = Math.ceil(diffTimeEnd / (1000 * 60 * 60 * 24));

    if (diffDaysEnd <= 3 && diffDaysEnd >= 0) {
      dDayText = `D-${diffDaysEnd === 0 ? 'DAY' : diffDaysEnd}`;
    } else if (diffDaysEnd < 0) {
      dDayText = 'END';
    } else {
      dDayText = `D-${diffDaysEnd}`;
    }
  }

  if (popup.startDate) {
    const start = new Date(popup.startDate);
    start.setHours(0, 0, 0, 0);
    const diffTimeStart = today.getTime() - start.getTime();
    const diffDaysStart = Math.ceil(diffTimeStart / (1000 * 60 * 60 * 24));
    
    if (diffDaysStart >= 0 && diffDaysStart <= 1) {
      isNew = true;
      dDayText = 'NEW';
    }
  }

  if (!dDayText) dDayText = 'D-?';

  const isEnded = popup.status === 'ended';
  if (isEnded) dDayText = 'END';

  let bgClass = isNew && !isEnded ? 'bg-brandRed !text-white' : 'bg-paper text-ink';
  if (isHighlighted && !isEnded) {
    bgClass = 'bg-brandRed !text-white';
  }
  if (isEnded) {
    bgClass = 'bg-gray-400 text-white border-gray-500';
  }

  // 스폰서 핀: 진행 중/예정일 때만 크기·테두리 강조 (종료는 회색 규칙 우선). AD 마크는 스폰서면 항상 표기.
  const isActiveSponsor = !!popup.isSponsored && !isEnded;
  if (isActiveSponsor) {
    // .stub(globals.css)가 유틸리티보다 뒤에 선언돼 일반 bg-* 가 덮이므로 important(!)로 지정
    bgClass = '!bg-brandYellow !text-ink';
  }
  const sizeClass = isActiveSponsor ? 'px-2.5 py-1.5 text-xs border-[3px]' : 'px-2 py-1 text-[10px] border-2';
  const adMark = popup.isSponsored
    ? `<span class="mr-1.5 px-1 py-px bg-ink text-brandYellow text-[9px] leading-none align-middle ${isEnded ? '!bg-gray-500 !text-white' : ''}">AD</span>`
    : '';

  const highlightClass = isHighlighted
    ? `scale-125 z-[100] shadow-[4px_4px_0_theme(colors.ink)] animate-[bounce_1s_infinite] ${isEnded ? 'border-gray-600' : 'border-brandRed'}`
    : `shadow-[2px_2px_0_theme(colors.ink)] z-10 ${isEnded ? 'border-gray-500 opacity-75' : 'border-ink'}`;

  return `
    <div class="relative cursor-pointer transition-all duration-300 ${isHighlighted ? '-translate-y-2 z-[100]' : 'hover:-translate-y-1'}" title="${popup.name}">
      <div class="stub ${sizeClass} font-mono font-bold ${bgClass} ${highlightClass}">
        ${adMark}${dDayText}
      </div>
    </div>
  `;
}
