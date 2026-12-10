import { Check, ClipboardPaste, FileSpreadsheet, Upload } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { parsePlainTextLines, parseSpreadsheetOrTextFile } from '../../services/importService';
import { ParsedImportItem, StorageZone, UNIT_OPTIONS, UnitType } from '../../types/inventory';
import { ModalShell } from './ModalShell';

interface SpreadsheetImportModalProps {
  isOpen: boolean;
  zones: StorageZone[];
  defaultZoneId: string;
  onClose: () => void;
  onConfirmImport: (items: ParsedImportItem[], fallbackZoneId: string) => void;
}

export function SpreadsheetImportModal({
  isOpen,
  zones,
  defaultZoneId,
  onClose,
  onConfirmImport,
}: SpreadsheetImportModalProps) {
  const [mode, setMode] = useState<'file' | 'text'>('file');
  const [pastedText, setPastedText] = useState('');
  const [parsedItems, setParsedItems] = useState<ParsedImportItem[]>([]);
  const [fallbackZoneId, setFallbackZoneId] = useState(defaultZoneId);
  const [fileName, setFileName] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode('file');
      setPastedText('');
      setParsedItems([]);
      setFileName('');
      setError('');
      setFallbackZoneId(defaultZoneId || zones[0]?.id || '');
    }
  }, [isOpen, defaultZoneId, zones]);

  const knownZoneNames = zones.map((z) => z.name);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setIsParsing(true);
    setFileName(file.name);
    try {
      const rows = await parseSpreadsheetOrTextFile(file, knownZoneNames);
      if (rows.length === 0) {
        setError('Не найдено товарных позиций в файле. Проверьте структуру таблицы.');
      }
      setParsedItems(rows);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Ошибка при чтении файла. Попробуйте CSV или текст.'
      );
      setParsedItems([]);
    } finally {
      setIsParsing(false);
      e.target.value = '';
    }
  };

  const handleParseText = () => {
    setError('');
    const rows = parsePlainTextLines(pastedText, knownZoneNames);
    if (rows.length === 0) {
      setError('Не удалось выделить позиции из текста. Укажите по одной позиции на строку.');
    }
    setParsedItems(rows);
  };

  const toggleItem = (tempId: string) => {
    setParsedItems((prev) =>
      prev.map((it) => (it.tempId === tempId ? { ...it, selected: !it.selected } : it))
    );
  };

  const updateItemField = (
    tempId: string,
    patch: Partial<Pick<ParsedImportItem, 'name' | 'unit' | 'zoneName'>>
  ) => {
    setParsedItems((prev) =>
      prev.map((it) => (it.tempId === tempId ? { ...it, ...patch } : it))
    );
  };

  const selectedCount = parsedItems.filter((i) => i.selected && i.name.trim()).length;

  const handleConfirm = () => {
    const toAdd = parsedItems.filter((i) => i.selected && i.name.trim());
    if (toAdd.length === 0) return;
    onConfirmImport(toAdd, fallbackZoneId);
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title="Импорт Excel / CSV / Текст"
      subtitle="Загрузите файл таблицы или вставьте список позиций"
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-4">
        {/* Mode switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0D1117] border border-[#30363D] rounded-xl">
          <button
            type="button"
            onClick={() => setMode('file')}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              mode === 'file'
                ? 'bg-[#2563EB] text-white'
                : 'text-[#8B949E] hover:text-[#F0F6FC]'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Файл (.xlsx, .csv, .txt)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              mode === 'text'
                ? 'bg-[#2563EB] text-white'
                : 'text-[#8B949E] hover:text-[#F0F6FC]'
            }`}
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>Вставить текстом</span>
          </button>
        </div>

        {mode === 'file' ? (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isParsing}
              className="w-full min-h-[112px] rounded-xl border-2 border-dashed border-[#30363D] hover:border-[#2563EB] bg-[#0D1117] hover:bg-[#0D1117]/80 flex flex-col items-center justify-center gap-2 px-4 py-5 transition-colors cursor-pointer"
            >
              <Upload className="w-6 h-6 text-[#2563EB]" />
              <span className="text-sm font-medium text-[#F0F6FC]">
                {isParsing
                  ? 'Разбираем строки таблицы...'
                  : fileName
                  ? `Выбран файл: ${fileName} (нажмите, чтобы заменить)`
                  : 'Выбрать .xlsx, .xls, .csv или .txt'}
              </span>
              <span className="text-xs text-[#8B949E]">
                Пустые строки и заголовки таблиц отбрасываются автоматически
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              rows={5}
              placeholder={
                'Вставьте список построчно, например:\nРом Bacardi 1л; бут; Рабочее место бар полки\nКофе зерно Lavazza, кг, Склад 1\nЛимоны свежие — кг'
              }
              className="w-full p-3 rounded-xl bg-[#0D1117] border border-[#30363D] focus:border-[#2563EB] text-sm text-[#F0F6FC] placeholder-[#484F58] outline-none"
            />
            <button
              type="button"
              onClick={handleParseText}
              disabled={!pastedText.trim()}
              className="min-h-[42px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              Распознать строки
            </button>
          </div>
        )}

        {error && (
          <div className="text-xs sm:text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-2.5">
            {error}
          </div>
        )}

        {parsedItems.length > 0 && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-medium text-[#F0F6FC]">
                Найдено позиций: <span className="font-mono-nums">{parsedItems.length}</span> (выбрано{' '}
                <span className="font-mono-nums text-[#10B981]">{selectedCount}</span>)
              </span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setParsedItems((prev) => prev.map((it) => ({ ...it, selected: true })))
                  }
                  className="text-[#60A5FA] hover:underline cursor-pointer"
                >
                  Выбрать все
                </button>
                <span className="text-[#30363D]">·</span>
                <button
                  type="button"
                  onClick={() =>
                    setParsedItems((prev) => prev.map((it) => ({ ...it, selected: false })))
                  }
                  className="text-[#8B949E] hover:text-[#F0F6FC] cursor-pointer"
                >
                  Снять все
                </button>
              </div>
            </div>

            <div className="bg-[#0D1117] border border-[#30363D] rounded-xl px-3 py-2 text-xs text-[#8B949E]">
              Новые позиции автоматически добавятся во все существующие комнаты с остатком{' '}
              <span className="font-mono-nums text-[#F0F6FC]">0</span>.
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {parsedItems.map((item) => (
                <div
                  key={item.tempId}
                  className={`flex items-center gap-2 p-2 rounded-xl border transition-colors ${
                    item.selected
                      ? 'bg-[#0D1117] border-[#30363D]'
                      : 'bg-[#0D1117]/40 border-[#30363D]/40 opacity-55'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleItem(item.tempId)}
                    aria-label="Выбрать позицию"
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                      item.selected
                        ? 'bg-[#10B981] border-[#10B981] text-[#052E1E]'
                        : 'border-[#30363D] text-transparent'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                  </button>

                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateItemField(item.tempId, { name: e.target.value })}
                    className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-[#F0F6FC] outline-none px-1"
                  />

                  <select
                    value={item.unit}
                    onChange={(e) =>
                      updateItemField(item.tempId, { unit: e.target.value as UnitType })
                    }
                    className="bg-[#161B22] border border-[#30363D] rounded-lg px-2 py-1 text-xs text-[#C9D1D9] outline-none"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>

                  {item.zoneName && (
                    <span className="hidden sm:inline-block max-w-[130px] truncate text-[11px] text-[#8B949E]">
                      {item.zoneName}
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl bg-[#21262D] hover:bg-[#30363D] text-sm font-medium text-[#C9D1D9] cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={selectedCount === 0}
                className="min-h-[44px] px-5 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-40 text-[#052E1E] text-sm font-semibold cursor-pointer"
              >
                Добавить ({selectedCount})
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
