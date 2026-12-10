import { Camera, FileSpreadsheet } from 'lucide-react';

interface ImportPanelProps {
  onOpenFileImport: () => void;
  onOpenAiScan: () => void;
}

export function ImportPanel({ onOpenFileImport, onOpenAiScan }: ImportPanelProps) {
  return (
    <section
      aria-label="Импорт бланка ревизии"
      className="bg-[#161B22] border border-dashed border-[#30363D] rounded-2xl p-4"
    >
      <h2 className="text-center text-sm sm:text-base font-semibold text-[#F0F6FC] mb-3">
        Импорт бланка ревизии
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenFileImport}
          className="flex items-center justify-center gap-2.5 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4 shrink-0" />
          <span className="leading-tight text-left sm:text-center">
            Загрузить Excel / CSV / Текст
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenAiScan}
          className="flex items-center justify-center gap-2.5 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] active:scale-[0.99] text-[#052E1E] font-semibold text-xs sm:text-sm transition-all cursor-pointer"
        >
          <Camera className="w-4 h-4 shrink-0" />
          <span className="leading-tight text-left sm:text-center">
            Сканировать фото / скан (ИИ)
          </span>
        </button>
      </div>

      <p className="text-center text-xs text-[#8B949E] mt-2.5">
        Gemini распознаёт позиции со сканов и фото бланков
      </p>
    </section>
  );
}
