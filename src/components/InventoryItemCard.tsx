import { Calculator, Minus, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { roundDecimal } from '../data/defaults';
import { InventoryItem, UNIT_OPTIONS, UnitType } from '../types/inventory';

interface InventoryItemCardProps {
  item: InventoryItem;
  zoneName: string;
  stepIncrement: number;
  onUpdateQty: (itemId: string, nextQty: number) => void;
  onUpdateCatalogUnit: (name: string, prevUnit: UnitType, nextUnit: UnitType) => void;
  onResetQtyInZone: (itemId: string) => void;
  onDeleteFromCatalog: (name: string, unit: UnitType) => void;
}

function formatInputString(qty: number | null): string {
  if (qty === null || Number.isNaN(qty)) return '0';
  return String(roundDecimal(qty));
}

function formatStepLabel(step: number): string {
  return String(roundDecimal(step));
}

export function InventoryItemCard({
  item,
  zoneName,
  stepIncrement,
  onUpdateQty,
  onUpdateCatalogUnit,
  onResetQtyInZone,
  onDeleteFromCatalog,
}: InventoryItemCardProps) {
  const [draftQty, setDraftQty] = useState<string>(formatInputString(item.actual_qty));
  const [isFocused, setIsFocused] = useState(false);
  const [isDeletePromptOpen, setIsDeletePromptOpen] = useState(false);
  const [isMathOpen, setIsMathOpen] = useState(false);
  const [mathDelta, setMathDelta] = useState('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const mathInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isFocused) {
      setDraftQty(formatInputString(item.actual_qty));
    }
  }, [item.actual_qty, isFocused]);

  useEffect(() => {
    if (isMathOpen) {
      window.setTimeout(() => mathInputRef.current?.focus(), 40);
    }
  }, [isMathOpen]);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    if (draftQty === '0' || item.actual_qty === 0 || item.actual_qty === null) {
      setDraftQty('');
      return;
    }
    const target = e.currentTarget;
    window.requestAnimationFrame(() => {
      try {
        target.select();
      } catch {
        // Ignore on mobile browsers that restrict select() on number inputs
      }
    });
  };

  const handleBlur = () => {
    setIsFocused(false);
    const normalized = draftQty.replace(',', '.').trim();
    if (normalized === '') {
      onUpdateQty(item.id, 0);
      setDraftQty('0');
      return;
    }
    const parsed = Number(normalized);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      const rounded = roundDecimal(parsed);
      onUpdateQty(item.id, rounded);
      setDraftQty(String(rounded));
    } else {
      setDraftQty(formatInputString(item.actual_qty));
    }
  };

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(',', '.');
    if (raw === '') {
      setDraftQty('');
      onUpdateQty(item.id, 0);
      return;
    }
    if (!/^\d*\.?\d*$/.test(raw)) return;
    setDraftQty(raw);
    const parsed = Number(raw);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onUpdateQty(item.id, roundDecimal(parsed));
    }
  };

  const handleStep = (direction: -1 | 1) => {
    const current = item.actual_qty ?? 0;
    const next = roundDecimal(Math.max(0, current + direction * stepIncrement));
    onUpdateQty(item.id, next);
    setDraftQty(String(next));
  };

  const applyQuickMath = (sign: 1 | -1) => {
    const rawDelta = Number(mathDelta.replace(',', '.').trim());
    if (Number.isNaN(rawDelta) || rawDelta <= 0) return;
    const base = item.actual_qty ?? 0;
    const next = roundDecimal(Math.max(0, base + sign * rawDelta));
    onUpdateQty(item.id, next);
    setDraftQty(String(next));
    setMathDelta('');
    setIsMathOpen(false);
  };

  const currentBase = item.actual_qty ?? 0;
  const isEntered = currentBase > 0;
  const stepLabel = formatStepLabel(stepIncrement);
  const parsedMathDelta = Number(mathDelta.replace(',', '.').trim());
  const hasValidMathDelta = !Number.isNaN(parsedMathDelta) && parsedMathDelta > 0;

  return (
    <div className="bg-[#161B22] border border-[#30363D] hover:border-[#3D444D] rounded-xl px-3.5 py-2.5 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        {/* Top/Left: Item title + static zone subtitle */}
        <div className="flex items-start justify-between gap-2 min-w-0 flex-1">
          <div className="min-w-0 flex-1">
            <div className="text-sm sm:text-[15px] font-semibold text-[#F0F6FC] leading-snug break-words">
              {item.name}
            </div>
            <div className="mt-1 text-xs text-[#8B949E] truncate">{zoneName}</div>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsDeletePromptOpen((prev) => !prev);
              setIsMathOpen(false);
            }}
            aria-label={`Удалить или обнулить ${item.name}`}
            title="Удалить позицию или обнулить в комнате"
            className={`sm:hidden w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isDeletePromptOpen
                ? 'bg-red-500/20 text-red-400'
                : 'text-[#8B949E] hover:text-red-400 hover:bg-red-500/10'
            }`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom/Right: Fact input + Unit + Quick Math + Stepper (-step/+step) + Desktop Delete */}
        <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5 flex-1 sm:flex-initial">
            <div
              onClick={() => inputRef.current?.focus()}
              className={`flex flex-col justify-center flex-1 sm:flex-initial bg-[#0D1117] border rounded-lg px-2.5 py-1 transition-colors cursor-text ${
                isEntered
                  ? 'border-[#10B981]/50 focus-within:border-[#10B981]'
                  : 'border-[#30363D] focus-within:border-[#2563EB]'
              }`}
            >
              <span className="text-[10px] text-[#8B949E] leading-none mb-0.5">Факт</span>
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
                  onChange={handleNumberChange}
                  placeholder="0"
                  aria-label={`Фактический остаток: ${item.name}`}
                  className="w-16 bg-transparent text-right font-mono-nums text-sm sm:text-[15px] font-semibold text-[#F0F6FC] placeholder-[#484F58] outline-none"
                />
                <select
                  value={item.unit}
                  onChange={(e) =>
                    onUpdateCatalogUnit(item.name, item.unit, e.target.value as UnitType)
                  }
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Единица измерения для ${item.name}`}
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

            <button
              type="button"
              onClick={() => {
                setIsMathOpen((prev) => !prev);
                setIsDeletePromptOpen(false);
                setMathDelta('');
              }}
              aria-label={`Быстрое сложение или вычитание для ${item.name}`}
              title="Прибавить или вычесть к текущему остатку"
              className={`w-10 h-11 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isMathOpen
                  ? 'bg-[#2563EB]/20 border-[#2563EB] text-[#60A5FA]'
                  : 'bg-[#0D1117] hover:bg-[#21262D] border-[#30363D] text-[#8B949E] hover:text-[#F0F6FC]'
              }`}
            >
              <Calculator className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label={`Уменьшить ${item.name} на ${stepLabel}`}
              className="min-w-[46px] px-2 h-11 rounded-lg bg-[#21262D] hover:bg-[#30363D] active:scale-95 border border-[#30363D] text-[#C9D1D9] font-mono-nums text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-0.5 whitespace-nowrap transition-all cursor-pointer"
            >
              <Minus className="w-3 h-3 shrink-0" />
              <span>{stepLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label={`Увеличить ${item.name} на ${stepLabel}`}
              className="min-w-[46px] px-2 h-11 rounded-lg bg-[#21262D] hover:bg-[#30363D] active:scale-95 border border-[#30363D] text-[#C9D1D9] font-mono-nums text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-0.5 whitespace-nowrap transition-all cursor-pointer"
            >
              <Plus className="w-3 h-3 shrink-0" />
              <span>{stepLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsDeletePromptOpen((prev) => !prev);
                setIsMathOpen(false);
              }}
              aria-label={`Удалить или обнулить ${item.name}`}
              title="Удалить позицию или обнулить в комнате"
              className={`hidden sm:flex w-9 h-11 rounded-lg items-center justify-center transition-colors cursor-pointer ${
                isDeletePromptOpen
                  ? 'bg-red-500/20 text-red-400'
                  : 'text-[#8B949E] hover:text-red-400 hover:bg-red-500/10'
              }`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Delete / Reset Choice Drawer */}
      {isDeletePromptOpen && (
        <div className="mt-2.5 pt-2.5 border-t border-[#30363D] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#C9D1D9]">Действие с позицией:</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {currentBase > 0 && (
              <button
                type="button"
                onClick={() => {
                  onResetQtyInZone(item.id);
                  setDraftQty('0');
                  setIsDeletePromptOpen(false);
                }}
                className="min-h-[34px] px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-medium text-[#F0F6FC] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#8B949E]" />
                <span>Обнулить в этой комнате</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onDeleteFromCatalog(item.name, item.unit);
                setIsDeletePromptOpen(false);
              }}
              className="min-h-[34px] px-3 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-xs font-semibold text-red-400 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Удалить из всех комнат</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDeletePromptOpen(false)}
              className="min-h-[34px] px-2.5 rounded-lg text-xs text-[#8B949E] hover:text-[#F0F6FC] cursor-pointer"
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      {/* Inline quick-math calculator drawer */}
      {isMathOpen && (
        <div className="mt-2.5 pt-2.5 border-t border-[#30363D] space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[#8B949E]">
              К остатку в комнате:{' '}
              <strong className="font-mono-nums text-[#F0F6FC]">
                {currentBase} {item.unit}
              </strong>
              {hasValidMathDelta && (
                <span className="ml-2 text-[#10B981] font-mono-nums">
                  ({currentBase} + {parsedMathDelta} = {roundDecimal(currentBase + parsedMathDelta)})
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setIsMathOpen(false)}
              aria-label="Закрыть калькулятор"
              className="text-[#8B949E] hover:text-[#F0F6FC] p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              ref={mathInputRef}
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={mathDelta}
              onChange={(e) => setMathDelta(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyQuickMath(1);
                } else if (e.key === 'Escape') {
                  setIsMathOpen(false);
                }
              }}
              placeholder="Сколько добавить / вычесть (напр. 6)"
              className="flex-1 min-w-0 min-h-[40px] px-3 rounded-lg bg-[#0D1117] border border-[#30363D] focus:border-[#2563EB] text-sm font-mono-nums text-[#F0F6FC] placeholder-[#484F58] outline-none"
            />
            <button
              type="button"
              disabled={!hasValidMathDelta}
              onClick={() => applyQuickMath(1)}
              className="min-h-[40px] px-3 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-40 text-[#052E1E] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Прибавить</span>
            </button>
            <button
              type="button"
              disabled={!hasValidMathDelta}
              onClick={() => applyQuickMath(-1)}
              className="min-h-[40px] px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-[#F0F6FC] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
              <span>Вычесть</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
