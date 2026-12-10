import {
  AlertCircle,
  Check,
  ChevronDown,
  Layers,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { StorageZone, ZoneFilterSelection } from '../types/inventory';

interface ZoneFilterBarProps {
  zones: StorageZone[];
  enteredCountsByZone: Record<string, number>;
  uniqueCatalogCount: number;
  emptyCount: number;
  selectedFilter: ZoneFilterSelection;
  onSelectFilter: (next: ZoneFilterSelection) => void;
  onAddZone: (name: string) => void;
  onRenameZone: (zoneId: string, newName: string) => void;
  onDeleteZone: (zoneId: string) => void;
}

export function ZoneFilterBar({
  zones,
  enteredCountsByZone,
  uniqueCatalogCount,
  emptyCount,
  selectedFilter,
  onSelectFilter,
  onAddZone,
  onRenameZone,
  onDeleteZone,
}: ZoneFilterBarProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const isSystemFilter = selectedFilter === 'all' || selectedFilter === 'empty';
  const activeZone = !isSystemFilter
    ? zones.find((z) => z.id === selectedFilter) ?? null
    : null;

  useEffect(() => {
    setIsConfirmingDelete(false);
    setIsRenaming(false);
  }, [selectedFilter]);

  useEffect(() => {
    if (!isConfirmingDelete) return;
    const timer = window.setTimeout(() => setIsConfirmingDelete(false), 3200);
    return () => window.clearTimeout(timer);
  }, [isConfirmingDelete]);

  useEffect(() => {
    if (!isDropdownOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isDropdownOpen]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newZoneName.trim();
    if (!trimmed) return;
    onAddZone(trimmed);
    setNewZoneName('');
    setIsAdding(false);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeZone) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameZone(activeZone.id, trimmed);
    }
    setIsRenaming(false);
  };

  const handleDeleteClick = () => {
    if (!activeZone) return;
    if (isConfirmingDelete) {
      onDeleteZone(activeZone.id);
      setIsConfirmingDelete(false);
    } else {
      setIsConfirmingDelete(true);
    }
  };

  const activeZoneCount = activeZone ? enteredCountsByZone[activeZone.id] ?? 0 : 0;
  const canDeleteRoom = Boolean(activeZone) && zones.length > 1;

  return (
    <section aria-label="Места хранения и фильтры" className="space-y-2">
      <div className="flex items-center gap-2">
        {/* Compact Zone Selector Dropdown */}
        <div ref={dropdownRef} className="relative flex-1 min-w-0">
          <button
            type="button"
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            aria-expanded={isDropdownOpen}
            aria-haspopup="listbox"
            className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
              selectedFilter === 'empty'
                ? 'bg-[#161B22] border-amber-500/60 hover:border-amber-400'
                : 'bg-[#161B22] border-[#30363D] hover:border-[#484F58]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {selectedFilter === 'all' && (
                <>
                  <Layers className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span className="text-sm font-medium text-[#F0F6FC] truncate">
                    Все места
                  </span>
                  <span className="font-mono-nums text-xs text-[#60A5FA] shrink-0">
                    ({uniqueCatalogCount})
                  </span>
                </>
              )}

              {selectedFilter === 'empty' && (
                <>
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-sm font-medium text-[#F0F6FC] truncate">
                    Пустые позиции
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 font-mono-nums text-xs font-semibold text-amber-400 shrink-0">
                    {emptyCount}
                  </span>
                </>
              )}

              {activeZone && (
                <>
                  <MapPin className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span className="text-sm font-medium text-[#F0F6FC] truncate">
                    {activeZone.name}
                  </span>
                  <span className="font-mono-nums text-xs text-[#10B981] shrink-0">
                    ({activeZoneCount})
                  </span>
                </>
              )}
            </div>

            <ChevronDown
              className={`w-4 h-4 text-[#8B949E] shrink-0 transition-transform ${
                isDropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isDropdownOpen && (
            <div
              role="listbox"
              aria-label="Выбор места хранения"
              className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-[#161B22] border border-[#30363D] rounded-xl shadow-2xl overflow-hidden max-h-[60vh] overflow-y-auto"
            >
              {/* 1. Все места */}
              <button
                type="button"
                role="option"
                aria-selected={selectedFilter === 'all'}
                onClick={() => {
                  onSelectFilter('all');
                  setIsDropdownOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                  selectedFilter === 'all'
                    ? 'bg-[#2563EB]/15 text-[#F0F6FC]'
                    : 'hover:bg-[#1C2128] text-[#C9D1D9]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Layers className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">
                      Все места{' '}
                      <span className="font-mono-nums text-xs text-[#60A5FA]">
                        ({uniqueCatalogCount})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#8B949E] truncate">
                      Сводный список всей номенклатуры
                    </div>
                  </div>
                </div>
                {selectedFilter === 'all' && <Check className="w-4 h-4 text-[#60A5FA] shrink-0" />}
              </button>

              {/* 2. Пустые позиции */}
              <button
                type="button"
                role="option"
                aria-selected={selectedFilter === 'empty'}
                onClick={() => {
                  onSelectFilter('empty');
                  setIsDropdownOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left border-t border-[#30363D]/70 transition-colors cursor-pointer ${
                  selectedFilter === 'empty'
                    ? 'bg-amber-500/12 text-[#F0F6FC]'
                    : 'hover:bg-[#1C2128] text-[#C9D1D9]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">Пустые позиции</span>
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 font-mono-nums text-[11px] font-semibold text-amber-400 shrink-0">
                        {emptyCount}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#8B949E] truncate">
                      Сумма по всем комнатам равна 0
                    </div>
                  </div>
                </div>
                {selectedFilter === 'empty' && (
                  <Check className="w-4 h-4 text-amber-400 shrink-0" />
                )}
              </button>

              {/* 3. Пользовательские комнаты */}
              <div className="px-3.5 py-1.5 bg-[#0D1117]/60 border-y border-[#30363D]/70 text-[11px] font-medium text-[#8B949E]">
                Места хранения ({zones.length})
              </div>

              <div className="divide-y divide-[#30363D]/40">
                {zones.map((zone) => {
                  const isSelected = selectedFilter === zone.id;
                  const count = enteredCountsByZone[zone.id] ?? 0;

                  return (
                    <button
                      key={zone.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelectFilter(zone.id);
                        setIsDropdownOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#10B981]/12 text-[#F0F6FC]'
                          : 'hover:bg-[#1C2128] text-[#C9D1D9]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MapPin
                          className={`w-4 h-4 shrink-0 ${
                            isSelected ? 'text-[#10B981]' : 'text-[#8B949E]'
                          }`}
                        />
                        <span className="text-sm truncate">
                          {zone.name}{' '}
                          <span
                            className={`font-mono-nums text-xs ${
                              count > 0 ? 'text-[#10B981]' : 'text-[#8B949E]'
                            }`}
                          >
                            ({count})
                          </span>
                        </span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[#10B981] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Action buttons beside dropdown */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsAdding((prev) => !prev);
              setIsRenaming(false);
              setIsDropdownOpen(false);
            }}
            title="Добавить новую комнату"
            aria-label="Добавить новую комнату"
            className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
              isAdding
                ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981]'
                : 'bg-[#161B22] hover:bg-[#1C2128] border-[#30363D] hover:border-[#10B981] text-[#10B981]'
            }`}
          >
            <Plus className="w-5 h-5" />
          </button>

          {activeZone && (
            <>
              <button
                type="button"
                onClick={() => {
                  setRenameDraft(activeZone.name);
                  setIsRenaming((prev) => !prev);
                  setIsAdding(false);
                  setIsDropdownOpen(false);
                }}
                title="Переименовать комнату"
                aria-label={`Переименовать ${activeZone.name}`}
                className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  isRenaming
                    ? 'bg-[#2563EB]/20 border-[#2563EB] text-[#60A5FA]'
                    : 'bg-[#161B22] hover:bg-[#1C2128] border-[#30363D] text-[#8B949E] hover:text-[#F0F6FC]'
                }`}
              >
                <Pencil className="w-4 h-4" />
              </button>

              {canDeleteRoom && (
                <button
                  type="button"
                  onClick={handleDeleteClick}
                  title={
                    isConfirmingDelete
                      ? 'Нажмите ещё раз для удаления комнаты (номенклатура в других комнатах сохранится)'
                      : 'Удалить комнату'
                  }
                  aria-label={`Удалить ${activeZone.name}`}
                  className={`h-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                    isConfirmingDelete
                      ? 'px-3 bg-red-500/20 border-red-500/50 text-red-400 text-xs font-semibold gap-1.5'
                      : 'w-11 bg-[#161B22] hover:bg-red-500/10 border-[#30363D] hover:border-red-500/40 text-[#8B949E] hover:text-red-400'
                  }`}
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  {isConfirmingDelete && <span>Удалить?</span>}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Inline Add Room Form */}
      {isAdding && (
        <form
          onSubmit={handleAddSubmit}
          className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#161B22] border border-[#30363D]"
        >
          <input
            type="text"
            value={newZoneName}
            onChange={(e) => setNewZoneName(e.target.value)}
            placeholder="Название новой комнаты (напр. Морозильник кухня)"
            autoFocus
            className="flex-1 min-w-[200px] min-h-[40px] px-3 rounded-lg bg-[#0D1117] border border-[#30363D] focus:border-[#10B981] text-sm text-[#F0F6FC] placeholder-[#8B949E] outline-none"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#052E1E] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              Создать
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setNewZoneName('');
              }}
              aria-label="Отменить создание комнаты"
              className="w-10 h-10 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-[#C9D1D9] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Inline Rename Room Form */}
      {isRenaming && activeZone && (
        <form
          onSubmit={handleRenameSubmit}
          className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#161B22] border border-[#2563EB]/60"
        >
          <input
            type="text"
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            placeholder="Новое название комнаты"
            autoFocus
            className="flex-1 min-w-[200px] min-h-[40px] px-3 rounded-lg bg-[#0D1117] border border-[#30363D] focus:border-[#2563EB] text-sm text-[#F0F6FC] placeholder-[#8B949E] outline-none"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              Сохранить
            </button>
            <button
              type="button"
              onClick={() => setIsRenaming(false)}
              aria-label="Отменить переименование"
              className="w-10 h-10 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-[#C9D1D9] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
