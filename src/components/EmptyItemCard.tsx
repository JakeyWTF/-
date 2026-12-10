import { Check, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { roundDecimal } from '../data/defaults';
import { StorageZone, UNIT_OPTIONS, UnitType } from '../types/inventory';
import { ConsolidatedCatalogItem } from './ConsolidatedItemCard';

interface EmptyItemCardProps {
  entry: ConsolidatedCatalogItem;
  zones: StorageZone[];
  defaultTargetZoneId: string;
  stepIncrement: number;
  onSaveToZone: (itemId: string, nextQty: number, zoneName: string) => void;
  onUpdateCatalogUnit: (name: string, prevUnit: UnitType, nextUnit: UnitType) => void;
  onDeleteFromCatalog: (name: string, unit: UnitType) => void;
}

export function EmptyItemCard({
  entry,
  zones,
  defaultTargetZoneId,
  stepIncrement,
  onSaveToZone,
  onUpdateCatalogUnit,
  onDeleteFromCatalog,
}: EmptyItemCardProps) {
  const [targetZoneId, setTargetZoneId] = useState(
    defaultTargetZoneId || zones[0]?.id || ''
  );
  const [draftQty, setDraftQty] = useState('0');
  const [isFocused, setIsFocused] = useState(false);
  const [isConfirmDelete, setIsConfirmDelete] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!zones.some((z) => z.id === targetZoneId)) {
      setTargetZoneId(defaultTargetZoneId || zones[0]?.id || '');
    }
  }, [zones, targetZoneId, defaultTargetZoneId]);

  useEffect(() => {
    if (!isConfirmDelete) return;
    const t = window.setTimeout(() => setIsConfirmDelete(false), 3000);
    return () => window.clearTimeout(t);
  }, [isConfirmDelete]);

  const targetZone =
    entry.zoneBreakdown.find((zb) => zb.zone.id === targetZoneId) ?? entry.zoneBreakdown[0];

  const commitDraftValue = (rawValue: string) => {
    if (!targetZone) return;
    const normalized = rawValue.replace(',', '.').trim();
    if (!normalized) {
      setDraftQty('0');
      return;
    }
    const parsed = Number(normalized);
    if (!Number.isNaN(parsed) && parsed > 0) {
      onSaveToZone(targetZone.item.id, roundDecimal(parsed), targetZone.zone.name);
    } else {
      setDraftQty('0');
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    if (draftQty === '0') {
      setDraftQty('');
      return;
    }
    const el = e.currentTarget;
    window.requestAnimationFrame(() => {
      try {
        el.select();
      } catch {
        // Ignore on mobile browsers restricting select() on number inputs
      }
    });
  };

  const handleBlur = () => {
    setIsFocused(false);
    commitDraftValue(draftQty);
  };

  const handleStepAdd = () => {
    if (!targetZone) return;
    onSaveToZone(targetZone.item.id, roundDecimal(stepIncrement), targetZone.zone.name);
  };

  const parsedDraft = Number(draftQty.replace(',', '.').trim());
  const hasPositiveDraft = isFocused && !Number.isNaN(parsedDraft) && parsedDraft > 0;
  const stepLabel = String(roundDecimal(stepIncrement));

  return (
    <div className="bg-[#161B22] border border-amber-500/25 hover:border-amber-500/45 rounded-xl px-3.5 py-2.5 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        {/* Left: Name + quick room selector */}
        <div className="flex items-start justify-between gap-2 min-w-0 flex-1">
          <div className="min-w-0 flex-1">
            <div className="text-sm sm:text-[15px] font-semibold text-[#F0F6FC] leading-snug break-words">
              {entry.name}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-[#8B949E]">
              <span className="shrink-0">В комнату:</span>
              <select
                value={targetZone?.zone.id ?? ''}
                onChange={(e) => setTargetZoneId(e.target.value)}
                aria-label={`Выбрать комнату для ${entry.name}`}
                className="bg-[#0D1117] border border-[#30363D] focus:border-[#10B981] rounded-md px-2 py-0.5 text-xs text-[#C9D1D9] outline-none cursor-pointer max-w-[190px] truncate"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id} className="bg-[#161B22]">
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (isConfirmDelete) {
                onDeleteFromCatalog(entry.name, entry.unit);
              } else {
                setIsConfirmDelete(true);
              }
            }}
            aria-label={`Удалить ${entry.name}`}
            className={`sm:hidden h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isConfirmDelete
                ? 'px-2.5 bg-red-500/20 border border-red-500/50 text-red-400 text-[11px] font-semibold gap-1'
                : 'w-9 text-[#8B949E] hover:text-red-400 hover:bg-red-500/10'
            }`}
          >
            <Trash2 className="w-4 h-4" />
            {isConfirmDelete && <span>Удал.</span>}
          </button>
        </div>

        {/* Right: Direct Fact input + Unit + +step / confirm + Desktop Delete */}
        <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
          <div
            onClick={() => inputRef.current?.focus()}
            className="flex flex-col justify-center flex-1 sm:flex-initial bg-[#0D1117] border border-amber-500/40 focus-within:border-[#10B981] rounded-lg px-2.5 py-1 transition-colors cursor-text"
          >
            <span className="text-[10px] text-amber-400/90 leading-none mb-0.5">Факт</span>
            <div className="flex items-center justify-between sm:justify-start gap-1">
              <input
                ref={inputRef}
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={draftQty}
                onFocus={handleFocus}
                onBlur={handleBlur}
                onChange={(e) => setDraftQty(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitDraftValue(draftQty);
                    e.currentTarget.blur();
                  }
                }}
                placeholder="0"
                aria-label={`Фактический остаток: ${entry.name}`}
                className="w-16 bg-transparent text-right font-mono-nums text-sm sm:text-[15px] font-semibold text-[#F0F6FC] placeholder-[#484F58] outline-none"
              />
              <select
                value={entry.unit}
                onChange={(e) =>
                  onUpdateCatalogUnit(entry.name, entry.unit, e.target.value as UnitType)
                }
                onClick={(e) => e.stopPropagation()}
                aria-label={`Единица измерения для ${entry.name}`}
                className="bg-transparent text-xs text-[#8B949E] hover:text-[#F0F6FC] outline-none cursor-pointer pr-0.5"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u} className="bg-[#161B22] text-[#F0F6FC]">
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {hasPositiveDraft ? (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => commitDraftValue(draftQty)}
              aria-label={`Сохранить остаток для ${entry.name}`}
              className="min-w-[54px] px-3 h-11 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#052E1E] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              <Check className="w-4 h-4" />
              <span>ОК</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStepAdd}
              aria-label={`Добавить ${stepLabel} для ${entry.name}`}
              className="min-w-[54px] px-2.5 h-11 rounded-lg bg-[#21262D] hover:bg-[#30363D] active:scale-95 border border-[#30363D] text-[#10B981] font-mono-nums text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-0.5 whitespace-nowrap transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{stepLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (isConfirmDelete) {
                onDeleteFromCatalog(entry.name, entry.unit);
              } else {
                setIsConfirmDelete(true);
              }
            }}
            aria-label={`Удалить ${entry.name}`}
            className={`hidden sm:flex h-11 rounded-lg items-center justify-center transition-colors cursor-pointer ${
              isConfirmDelete
                ? 'px-2.5 bg-red-500/20 border border-red-500/50 text-red-400 text-[11px] font-semibold gap-1'
                : 'w-9 text-[#8B949E] hover:text-red-400 hover:bg-red-500/10'
            }`}
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            {isConfirmDelete && <span>Удал.</span>}
          </button>
        </div>
      </div>
    </div>
  );
}
