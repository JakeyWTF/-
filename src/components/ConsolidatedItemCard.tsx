import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { roundDecimal } from '../data/defaults';
import { InventoryItem, StorageZone, UNIT_OPTIONS, UnitType } from '../types/inventory';

export interface ConsolidatedCatalogItem {
  key: string;
  name: string;
  unit: UnitType;
  totalQty: number;
  sortOrder: number;
  zoneBreakdown: Array<{
    zone: StorageZone;
    item: InventoryItem;
    qty: number;
  }>;
}

interface ConsolidatedItemCardProps {
  entry: ConsolidatedCatalogItem;
  onSelectZone: (zoneId: string) => void;
  onUpdateZoneItemQty: (itemId: string, nextQty: number) => void;
  onUpdateCatalogUnit: (name: string, prevUnit: UnitType, nextUnit: UnitType) => void;
  onDeleteFromCatalog: (name: string, unit: UnitType) => void;
}

export function ConsolidatedItemCard({
  entry,
  onSelectZone,
  onUpdateZoneItemQty,
  onUpdateCatalogUnit,
  onDeleteFromCatalog,
}: ConsolidatedItemCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isConfirmDelete, setIsConfirmDelete] = useState(false);

  const nonZeroEntries = entry.zoneBreakdown.filter((z) => z.qty > 0);
  const hasStock = entry.totalQty > 0;

  return (
    <div className="bg-[#161B22] border border-[#30363D] hover:border-[#3D444D] rounded-xl px-3.5 py-2.5 transition-colors">
      <div className="flex items-start sm:items-center justify-between gap-2.5">
        {/* Left: Product name + non-zero room breakdown */}
        <div className="min-w-0 flex-1">
          <div className="text-sm sm:text-[15px] font-semibold text-[#F0F6FC] leading-snug break-words">
            {entry.name}
          </div>

          <button
            type="button"
            onClick={() => {
              setIsExpanded((prev) => !prev);
              setIsConfirmDelete(false);
            }}
            className="mt-1 text-left text-xs text-[#8B949E] hover:text-[#C9D1D9] transition-colors leading-relaxed cursor-pointer block"
            title="Нажмите, чтобы раскрыть остатки по комнатам"
          >
            {nonZeroEntries.length > 0 ? (
              <span>
                {nonZeroEntries.map((z, idx) => (
                  <span key={z.zone.id}>
                    {idx > 0 && <span className="mx-1.5 text-[#484F58]">·</span>}
                    <span>
                      {z.zone.name}:{' '}
                      <strong className="font-mono-nums font-medium text-[#C9D1D9]">
                        {roundDecimal(z.qty)}
                      </strong>
                    </span>
                  </span>
                ))}
              </span>
            ) : (
              <span>Во всех комнатах: 0</span>
            )}
          </button>
        </div>

        {/* Right: Total sum Fact box + Expand + Delete */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className={`flex flex-col justify-center bg-[#0D1117] border rounded-lg px-2.5 py-1 ${
              hasStock ? 'border-[#10B981]/50' : 'border-[#30363D]'
            }`}
          >
            <span className="text-[10px] text-[#8B949E] leading-none mb-0.5">Сумма</span>
            <div className="flex items-center gap-1">
              <span
                className={`font-mono-nums text-sm sm:text-[15px] font-semibold min-w-[2.5rem] text-right ${
                  hasStock ? 'text-[#10B981]' : 'text-[#8B949E]'
                }`}
              >
                {roundDecimal(entry.totalQty)}
              </span>
              <select
                value={entry.unit}
                onChange={(e) =>
                  onUpdateCatalogUnit(entry.name, entry.unit, e.target.value as UnitType)
                }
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

          <button
            type="button"
            onClick={() => {
              setIsExpanded((prev) => !prev);
              setIsConfirmDelete(false);
            }}
            aria-label="Разбивка по комнатам"
            title="Показать и редактировать по комнатам"
            className={`w-9 h-11 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              isExpanded
                ? 'bg-[#2563EB]/20 border-[#2563EB] text-[#60A5FA]'
                : 'bg-[#21262D] hover:bg-[#30363D] border-[#30363D] text-[#8B949E] hover:text-[#F0F6FC]'
            }`}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsConfirmDelete((prev) => !prev);
              setIsExpanded(false);
            }}
            aria-label={`Удалить ${entry.name} из ревизии`}
            title="Удалить позицию из ревизии"
            className={`w-9 h-11 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isConfirmDelete
                ? 'bg-red-500/20 text-red-400'
                : 'text-[#8B949E] hover:text-red-400 hover:bg-red-500/10'
            }`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Delete confirmation */}
      {isConfirmDelete && (
        <div className="mt-2.5 pt-2.5 border-t border-[#30363D] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#C9D1D9]">Удалить позицию из всех комнат?</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onDeleteFromCatalog(entry.name, entry.unit);
                setIsConfirmDelete(false);
              }}
              className="min-h-[34px] px-3 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-xs font-semibold text-red-400 cursor-pointer"
            >
              Удалить везде
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmDelete(false)}
              className="min-h-[34px] px-2.5 rounded-lg text-xs text-[#8B949E] hover:text-[#F0F6FC] cursor-pointer"
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      {/* Expandable per-room breakdown with quick inline input or jump */}
      {isExpanded && (
        <div className="mt-2.5 pt-2.5 border-t border-[#30363D] space-y-1.5">
          <div className="text-[11px] text-[#8B949E]">Остатки по местам хранения:</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {entry.zoneBreakdown.map(({ zone, item, qty }) => (
              <div
                key={zone.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0D1117] border border-[#30363D]"
              >
                <button
                  type="button"
                  onClick={() => onSelectZone(zone.id)}
                  className="text-xs text-[#C9D1D9] hover:text-[#60A5FA] truncate text-left flex-1 cursor-pointer"
                  title={`Открыть комнату «${zone.name}»`}
                >
                  {zone.name}
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={qty === 0 ? '0' : String(roundDecimal(qty))}
                    onFocus={(e) => {
                      if (qty === 0) {
                        e.currentTarget.value = '';
                      } else {
                        try {
                          e.currentTarget.select();
                        } catch {
                          // ignore
                        }
                      }
                    }}
                    onBlur={(e) => {
                      if (e.currentTarget.value.trim() === '') {
                        e.currentTarget.value = '0';
                        onUpdateZoneItemQty(item.id, 0);
                      }
                    }}
                    onChange={(e) => {
                      const raw = e.target.value.replace(',', '.');
                      if (raw === '') {
                        onUpdateZoneItemQty(item.id, 0);
                        return;
                      }
                      const parsed = Number(raw);
                      if (!Number.isNaN(parsed) && parsed >= 0) {
                        onUpdateZoneItemQty(item.id, roundDecimal(parsed));
                      }
                    }}
                    aria-label={`${entry.name} в ${zone.name}`}
                    className="w-14 bg-[#161B22] border border-[#30363D] focus:border-[#10B981] rounded px-1.5 py-0.5 text-right font-mono-nums text-xs font-semibold text-[#F0F6FC] outline-none"
                  />
                  <span className="text-[11px] text-[#8B949E] w-6">{entry.unit}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
