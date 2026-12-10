import { FileSpreadsheet, FileText } from 'lucide-react';
import { useMemo } from 'react';
import { formatDateFilename, formatDateRu } from '../../data/defaults';
import { buildConsolidatedExportRows } from '../../services/exportService';
import { ExportFormat, RevisionBundle } from '../../types/inventory';
import { ModalShell } from './ModalShell';

interface ExportModalProps {
  isOpen: boolean;
  bundle: RevisionBundle;
  onClose: () => void;
  onExport: (format: ExportFormat) => void;
}

export function ExportModal({ isOpen, bundle, onClose, onExport }: ExportModalProps) {
  const consolidatedRows = useMemo(() => buildConsolidatedExportRows(bundle), [bundle]);
  const uniqueCount = consolidatedRows.length;
  const nonZeroCount = useMemo(
    () => consolidatedRows.filter((r) => (r.actual_qty ?? 0) > 0).length,
    [consolidatedRows]
  );

  const triggerExport = (format: ExportFormat) => {
    onExport(format);
    onClose();
  };

  const fileBase = `Ревизия_${formatDateFilename(bundle.revision.revision_date)}`;
  const dateRu = formatDateRu(bundle.revision.revision_date);

  return (
    <ModalShell
      isOpen={isOpen}
      title="Экспорт итоговой ведомости"
      subtitle={`Единый сводный список по всей ревизии от ${dateRu} без разбивки по комнатам`}
      onClose={onClose}
      maxWidthClass="sm:max-w-lg"
    >
      <div className="space-y-4">
        <div className="p-3.5 rounded-xl bg-[#0D1117] border border-[#30363D] space-y-1">
          <div className="text-xs sm:text-sm font-medium text-[#F0F6FC]">
            Уникальных позиций в ведомости:{' '}
            <span className="font-mono-nums text-[#10B981] font-semibold">{uniqueCount}</span>
          </div>
          <p className="text-xs text-[#8B949E]">
            Суммируются остатки из {bundle.zones.length} комнат (с ненулевым остатком: {nonZeroCount}{' '}
            из {uniqueCount}).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => triggerExport('xlsx')}
            className="flex flex-col items-start gap-1 p-4 rounded-xl bg-[#0D1117] hover:bg-[#1C2128] border border-[#30363D] hover:border-[#10B981] text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 text-[#10B981] font-semibold text-sm">
              <FileSpreadsheet className="w-5 h-5" />
              <span>Excel (.xlsx)</span>
            </div>
            <span className="text-xs text-[#8B949E]">
              Колонки: №, Наименование, Факт, Ед. изм.
            </span>
            <span className="text-[11px] font-mono-nums text-[#6E7681] mt-1">
              {fileBase}.xlsx
            </span>
          </button>

          <button
            type="button"
            onClick={() => triggerExport('pdf')}
            className="flex flex-col items-start gap-1 p-4 rounded-xl bg-[#0D1117] hover:bg-[#1C2128] border border-[#30363D] hover:border-[#2563EB] text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 text-[#60A5FA] font-semibold text-sm">
              <FileText className="w-5 h-5" />
              <span>Печатный PDF (.pdf)</span>
            </div>
            <span className="text-xs text-[#8B949E]">
              Сводный бланк с датой и суммой по всем комнатам
            </span>
            <span className="text-[11px] font-mono-nums text-[#6E7681] mt-1">
              {fileBase}.pdf
            </span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
