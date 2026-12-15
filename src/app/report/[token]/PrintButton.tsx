'use client';

export default function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="print:hidden shrink-0 whitespace-nowrap px-4 py-2 bg-white text-ink text-sm font-bold border-2 border-ink shadow-[2px_2px_0_theme(colors.ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
    >
      인쇄 / PDF 저장
    </button>
  );
}
