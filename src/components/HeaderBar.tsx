import { CalendarDays, ChevronDown, ClipboardCheck } from 'lucide-react';
import { formatDateRu } from '../data/defaults';
import { Revision } from '../types/inventory';

interface HeaderBarProps {
  revision: Revision;
  onOpenRevisionManager: () => void;
}

export function HeaderBar({ revision, onOpenRevisionManager }: HeaderBarProps) {
  return (
    <header className="bg-[#161B22] border border-[#30363D] rounded-2xl p-3.5 sm:p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5 text-[#10B981]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-[#F0F6FC] tracking-tight leading-tight truncate">
              Конструктор ревизий
            </h1>
            <p className="text-xs sm:text-sm text-[#8B949E] truncate mt-0.5">
              Импорт и учёт фактических остатков
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRevisionManager}
          className="inline-flex items-center justify-between sm:justify-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0D1117] hover:bg-[#1C2128] border border-[#30363D] hover:border-[#484F58] text-xs sm:text-sm font-medium text-[#F0F6FC] transition-colors shrink-0 cursor-pointer"
          aria-label="Переключить или создать ревизию"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <CalendarDays className="w-4 h-4 text-[#2563EB] shrink-0" />
            <span className="truncate font-mono-nums">
              Ревизия от {formatDateRu(revision.revision_date)}
            </span>
          </span>
          <ChevronDown className="w-4 h-4 text-[#8B949E] shrink-0" />
        </button>
      </div>
    </header>
  );
}
