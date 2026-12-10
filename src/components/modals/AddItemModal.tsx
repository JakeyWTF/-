import React, { useEffect, useState } from 'react';
import { roundDecimal } from '../../data/defaults';
import { StorageZone, UNIT_OPTIONS, UnitType } from '../../types/inventory';
import { ModalShell } from './ModalShell';

interface AddItemModalProps {
  isOpen: boolean;
  zones: StorageZone[];
  defaultZoneId: string;
  onClose: () => void;
  onAdd: (payload: {
    name: string;
    zoneId: string;
    unit: UnitType;
    actualQty: number;
  }) => void;
}

export function AddItemModal({
  isOpen,
  zones,
  defaultZoneId,
  onClose,
  onAdd,
}: AddItemModalProps) {
  const [name, setName] = useState('');
  const [zoneId, setZoneId] = useState(defaultZoneId);
  const [unit, setUnit] = useState<UnitType>('шт');
  const [qtyStr, setQtyStr] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setZoneId(defaultZoneId || zones[0]?.id || '');
      setName('');
      setUnit('шт');
      setQtyStr('');
      setError('');
    }
  }, [isOpen, defaultZoneId, zones]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Введите название позиции.');
      return;
    }

    let parsedQty = 0;
    const normalizedQty = qtyStr.replace(',', '.').trim();
    if (normalizedQty !== '') {
      const n = Number(normalizedQty);
      if (Number.isNaN(n) || n < 0) {
        setError('Укажите корректный неотрицательный остаток.');
        return;
      }
      parsedQty = roundDecimal(n);
    }

    onAdd({
      name: trimmed,
      zoneId: zoneId || zones[0]?.id || '',
      unit,
      actualQty: parsedQty,
    });
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title="Добавить позицию"
      subtitle="Позиция автоматически появится во всех комнатах с остатком 0"
      onClose={onClose}
      maxWidthClass="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#C9D1D9] mb-1.5">
            Наименование позиции
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            placeholder="Например: Сироп Monin Карамель 1л"
            autoFocus
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D1117] border border-[#30363D] focus:border-[#10B981] text-sm text-[#F0F6FC] placeholder-[#8B949E] outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#C9D1D9] mb-1.5">
            Комната для начального остатка
          </label>
          <select
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D1117] border border-[#30363D] focus:border-[#10B981] text-sm text-[#F0F6FC] outline-none"
          >
            {zones.map((z) => (
              <option key={z.id} value={z.id} className="bg-[#161B22]">
                {z.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#C9D1D9] mb-1.5">
              Единица измерения
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as UnitType)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D1117] border border-[#30363D] focus:border-[#10B981] text-sm text-[#F0F6FC] outline-none"
            >
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u} className="bg-[#161B22]">
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9D1D9] mb-1.5">
              Факт (по умолч. 0)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={qtyStr}
              onChange={(e) => {
                setQtyStr(e.target.value);
                setError('');
              }}
              placeholder="0"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D1117] border border-[#30363D] focus:border-[#10B981] text-sm font-mono-nums text-[#F0F6FC] placeholder-[#484F58] outline-none"
            />
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-[#21262D] hover:bg-[#30363D] text-sm font-medium text-[#C9D1D9] cursor-pointer"
          >
            Отмена
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#052E1E] text-sm font-semibold cursor-pointer"
          >
            Добавить во все места
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
