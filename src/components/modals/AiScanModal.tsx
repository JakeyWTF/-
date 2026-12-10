import { Camera, Check, ImagePlus, Loader2, RotateCcw } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { scanInventoryImageWithAI } from '../../services/aiScanService';
import { ParsedImportItem, StorageZone, UNIT_OPTIONS, UnitType } from '../../types/inventory';
import { ModalShell } from './ModalShell';

interface AiScanModalProps {
  isOpen: boolean;
  zones: StorageZone[];
  defaultZoneId: string;
  onClose: () => void;
  onConfirmImport: (items: ParsedImportItem[], fallbackZoneId: string) => void;
}

export function AiScanModal({
  isOpen,
  zones,
  defaultZoneId,
  onClose,
  onConfirmImport,
}: AiScanModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState('');
  const [scannedItems, setScannedItems] = useState<ParsedImportItem[]>([]);
  const [fallbackZoneId, setFallbackZoneId] = useState(defaultZoneId);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFallbackZoneId(defaultZoneId || zones[0]?.id || '');
      setScannedItems([]);
      setError('');
      setIsScanning(false);
      setLastFile(null);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    }
  }, [isOpen, defaultZoneId, zones]);

  const runScan = async (file: File) => {
    setError('');
    setIsScanning(true);
    setScannedItems([]);
    try {
      const items = await scanInventoryImageWithAI(
        file,
        zones.map((z) => z.name)
      );
      if (items.length === 0) {
        setError('На изображении не найдено товарных позиций. Попробуйте более чёткое фото.');
      }
      setScannedItems(items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось распознать бланк. Проверьте соединение и повторите попытку.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    setLastFile(file);
    e.target.value = '';
    await runScan(file);
  };

  const toggleItem = (tempId: string) => {
    setScannedItems((prev) =>
      prev.map((it) => (it.tempId === tempId ? { ...it, selected: !it.selected } : it))
    );
  };

  const updateItemField = (
    tempId: string,
    patch: Partial<Pick<ParsedImportItem, 'name' | 'unit' | 'zoneName'>>
  ) => {
    setScannedItems((prev) =>
      prev.map((it) => (it.tempId === tempId ? { ...it, ...patch } : it))
    );
  };

  const selectedCount = scannedItems.filter((i) => i.selected && i.name.trim()).length;

  const handleConfirm = () => {
    const toAdd = scannedItems.filter((i) => i.selected && i.name.trim());
    if (toAdd.length === 0) return;
    onConfirmImport(toAdd, fallbackZoneId);
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title="Сканирование бланка (ИИ)"
      subtitle="Сфотографируйте лист ревизии или загрузите скан — проверьте строки перед добавлением"
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-4">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileSelected}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelected}
          className="hidden"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={isScanning}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 text-[#052E1E] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>Сделать фото с камеры</span>
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            disabled={isScanning}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0D1117] hover:bg-[#1C2128] border border-[#30363D] disabled:opacity-50 text-[#F0F6FC] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ImagePlus className="w-4 h-4 shrink-0 text-[#2563EB]" />
            <span>Выбрать фото / скан</span>
          </button>
        </div>

        {previewUrl && (
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#0D1117] border border-[#30363D]">
            <img
              src={previewUrl}
              alt="Предпросмотр бланка"
              className="w-16 h-16 rounded-lg object-cover border border-[#30363D] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-medium text-[#F0F6FC] truncate">
                {lastFile?.name || 'Снимок бланка'}
              </div>
              <div className="text-xs text-[#8B949E] mt-0.5">
                {isScanning
                  ? 'Gemini 2.5 Flash распознаёт позиции...'
                  : scannedItems.length > 0
                  ? `Распознано строк: ${scannedItems.length}`
                  : 'Готово к обработке'}
              </div>
            </div>
            {lastFile && !isScanning && (
              <button
                type="button"
                onClick={() => runScan(lastFile)}
                className="min-h-[36px] px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-xs text-[#C9D1D9] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Повторить</span>
              </button>
            )}
          </div>
        )}

        {isScanning && (
          <div className="flex items-center justify-center gap-3 py-8 rounded-xl bg-[#0D1117] border border-[#30363D]">
            <Loader2 className="w-5 h-5 text-[#10B981] animate-spin" />
            <span className="text-sm text-[#C9D1D9]">
              Распознаём позиции и единицы измерения...
            </span>
          </div>
        )}

        {error && (
          <div className="text-xs sm:text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-2.5">
            {error}
          </div>
        )}

        {scannedItems.length > 0 && !isScanning && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-medium text-[#F0F6FC]">
                Предпросмотр: выбрано{' '}
                <span className="font-mono-nums text-[#10B981]">
                  {selectedCount}/{scannedItems.length}
                </span>
              </span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setScannedItems((prev) => prev.map((it) => ({ ...it, selected: true })))
                  }
                  className="text-[#60A5FA] hover:underline cursor-pointer"
                >
                  Выбрать все
                </button>
                <span className="text-[#30363D]">·</span>
                <button
                  type="button"
                  onClick={() =>
                    setScannedItems((prev) => prev.map((it) => ({ ...it, selected: false })))
                  }
                  className="text-[#8B949E] hover:text-[#F0F6FC] cursor-pointer"
                >
                  Снять все
                </button>
              </div>
            </div>

            <div className="bg-[#0D1117] border border-[#30363D] rounded-xl px-3 py-2 text-xs text-[#8B949E]">
              Распознанные позиции добавятся во все существующие комнаты с остатком{' '}
              <span className="font-mono-nums text-[#F0F6FC]">0</span>.
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {scannedItems.map((item) => (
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
                    aria-label="Выбрать распознанную позицию"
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
                Добавить выбранные ({selectedCount})
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
