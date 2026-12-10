import { Check, Download, Save } from 'lucide-react';

interface BottomActionBarProps {
  totalCount: number;
  enteredCount: number;
  justSaved: boolean;
  onOpenExport: () => void;
  onSaveRevision: () => void;
}

export function BottomActionBar({
  totalCount,
  enteredCount,
  justSaved,
  onOpenExport,
  onSaveRevision,
}: BottomActionBarProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 bg-[#161B22]/95 backdrop-blur-md border-t border-[#30363D] px-3 sm:px-4 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
      <div className="max-w-5xl mx-auto space-y-2">
        <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-[#8B949E]">
          <span>
            Итого: <strong className="text-[#F0F6FC] font-mono-nums">{totalCount}</strong> позиций
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Введено:{' '}
            <strong className="text-[#10B981] font-mono-nums">
              {enteredCount}/{totalCount}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenExport}
            className="flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span className="truncate">Экспорт в Excel / PDF</span>
          </button>

          <button
            type="button"
            onClick={onSaveRevision}
            className={`flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
              justSaved
                ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]'
                : 'bg-[#21262D] hover:bg-[#30363D] border-[#30363D] text-[#F0F6FC]'
            }`}
          >
            {justSaved ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>Сохранено</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4 shrink-0" />
                <span className="truncate">Сохранить ревизию</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
