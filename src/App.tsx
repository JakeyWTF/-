import { Check, Pencil, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BottomActionBar } from './components/BottomActionBar';
import {
  ConsolidatedCatalogItem,
  ConsolidatedItemCard,
} from './components/ConsolidatedItemCard';
import { EmptyItemCard } from './components/EmptyItemCard';
import { HeaderBar } from './components/HeaderBar';
import { ImportPanel } from './components/ImportPanel';
import { InventoryItemCard } from './components/InventoryItemCard';
import { AddItemModal } from './components/modals/AddItemModal';
import { AiScanModal } from './components/modals/AiScanModal';
import { ExportModal } from './components/modals/ExportModal';
import { RevisionManagerModal } from './components/modals/RevisionManagerModal';
import { SpreadsheetImportModal } from './components/modals/SpreadsheetImportModal';
import { ZoneFilterBar } from './components/ZoneFilterBar';
import {
  createId,
  formatDateRu,
  makeCatalogKey,
  normalizeItemName,
  PRIMARY_DEFAULT_ZONE_NAME,
  roundDecimal,
  syncCatalogAcrossZones,
} from './data/defaults';
import { exportRevisionToExcel, exportRevisionToPdf } from './services/exportService';
import { revisionRepository } from './services/storageService';
import {
  ExportFormat,
  InventoryItem,
  ParsedImportItem,
  RevisionBundle,
  STEP_PRESETS,
  StepIncrement,
  StorageZone,
  UnitType,
  ZoneFilterSelection,
} from './types/inventory';

export default function App() {
  const [bundles, setBundles] = useState<RevisionBundle[]>(() => revisionRepository.listBundles());
  const [activeId, setActiveId] = useState<string>(() => {
    const savedActive = revisionRepository.getActiveRevisionId();
    const all = revisionRepository.listBundles();
    if (savedActive && all.some((b) => b.revision.id === savedActive)) {
      return savedActive;
    }
    return all[0].revision.id;
  });

  const activeBundle = useMemo(
    () => bundles.find((b) => b.revision.id === activeId) ?? bundles[0],
    [bundles, activeId]
  );

  const [selectedFilter, setSelectedFilter] = useState<ZoneFilterSelection>('all');
  const [lastActiveRoomId, setLastActiveRoomId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [stepIncrement, setStepIncrement] = useState<StepIncrement>(1);
  const [isCustomStepOpen, setIsCustomStepOpen] = useState(false);
  const [customStepDraft, setCustomStepDraft] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isFileImportOpen, setIsFileImportOpen] = useState(false);
  const [isAiScanOpen, setIsAiScanOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isRevisionManagerOpen, setIsRevisionManagerOpen] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    if (!justSaved) return;
    const t = window.setTimeout(() => setJustSaved(false), 2200);
    return () => window.clearTimeout(t);
  }, [justSaved]);

  const updateActiveBundle = (updater: (current: RevisionBundle) => RevisionBundle) => {
    setBundles((prev) =>
      prev.map((bundle) => {
        if (bundle.revision.id !== activeBundle.revision.id) return bundle;
        const next = updater(bundle);
        revisionRepository.saveBundle(next);
        return next;
      })
    );
  };

  const sortedZones = useMemo(
    () => [...activeBundle.zones].sort((a, b) => a.sort_order - b.sort_order),
    [activeBundle.zones]
  );

  const zoneNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const z of sortedZones) {
      map.set(z.id, z.name);
    }
    return map;
  }, [sortedZones]);

  const primaryRoomId = useMemo(() => {
    if (lastActiveRoomId && sortedZones.some((z) => z.id === lastActiveRoomId)) {
      return lastActiveRoomId;
    }
    return sortedZones[0]?.id ?? '';
  }, [lastActiveRoomId, sortedZones]);

  const handleSelectFilter = (next: ZoneFilterSelection) => {
    setSelectedFilter(next);
    if (next !== 'all' && next !== 'empty') {
      setLastActiveRoomId(next);
    }
  };

  // Count of items with qty > 0 in each zone
  const enteredCountsByZone = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of activeBundle.items) {
      if ((item.actual_qty ?? 0) > 0) {
        counts[item.zone_id] = (counts[item.zone_id] ?? 0) + 1;
      }
    }
    return counts;
  }, [activeBundle.items]);

  // Consolidated catalog view across all zones
  const consolidatedCatalog = useMemo<ConsolidatedCatalogItem[]>(() => {
    const sortedItems = [...activeBundle.items].sort((a, b) => a.sort_order - b.sort_order);
    const zoneById = new Map(sortedZones.map((z) => [z.id, z]));
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        unit: UnitType;
        sortOrder: number;
        itemsByZoneId: Map<string, InventoryItem>;
      }
    >();

    for (const item of sortedItems) {
      if (!zoneById.has(item.zone_id)) continue;
      const cleanName = normalizeItemName(item.name);
      if (!cleanName) continue;
      const key = makeCatalogKey(cleanName, item.unit);

      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          name: cleanName,
          unit: item.unit,
          sortOrder: item.sort_order,
          itemsByZoneId: new Map(),
        };
        map.set(key, entry);
      }
      entry.itemsByZoneId.set(item.zone_id, item);
    }

    return Array.from(map.values()).map((entry) => {
      let totalQty = 0;
      const zoneBreakdown: ConsolidatedCatalogItem['zoneBreakdown'] = [];

      for (const zone of sortedZones) {
        const zItem = entry.itemsByZoneId.get(zone.id);
        if (!zItem) continue;
        const qty = roundDecimal(Math.max(0, zItem.actual_qty ?? 0));
        totalQty = roundDecimal(totalQty + qty);
        zoneBreakdown.push({ zone, item: zItem, qty });
      }

      return {
        key: entry.key,
        name: entry.name,
        unit: entry.unit,
        totalQty,
        sortOrder: entry.sortOrder,
        zoneBreakdown,
      };
    });
  }, [activeBundle.items, sortedZones]);

  // Unique summary counts
  const totalCount = consolidatedCatalog.length;
  const enteredCount = useMemo(
    () => consolidatedCatalog.filter((entry) => entry.totalQty > 0).length,
    [consolidatedCatalog]
  );
  const emptyCatalogItems = useMemo(
    () => consolidatedCatalog.filter((entry) => entry.totalQty === 0),
    [consolidatedCatalog]
  );
  const emptyCount = emptyCatalogItems.length;

  // Filtered lists per active mode
  const filteredConsolidated = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return consolidatedCatalog;
    return consolidatedCatalog.filter((entry) => entry.name.toLowerCase().includes(query));
  }, [consolidatedCatalog, searchQuery]);

  const filteredEmptyItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return emptyCatalogItems;
    return emptyCatalogItems.filter((entry) => entry.name.toLowerCase().includes(query));
  }, [emptyCatalogItems, searchQuery]);

  const selectedRoom = useMemo(() => {
    if (selectedFilter === 'all' || selectedFilter === 'empty') return null;
    return sortedZones.find((z) => z.id === selectedFilter) ?? null;
  }, [sortedZones, selectedFilter]);

  const filteredRoomItems = useMemo(() => {
    if (!selectedRoom) return [];
    const query = searchQuery.trim().toLowerCase();
    return activeBundle.items
      .filter((item) => {
        if (item.zone_id !== selectedRoom.id) return false;
        if (query && !item.name.toLowerCase().includes(query)) return false;
        return true;
      })
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [activeBundle.items, selectedRoom, searchQuery]);

  // Zone CRUD
  const handleAddZone = (name: string) => {
    const cleanName = normalizeItemName(name);
    if (!cleanName) return;
    const existing = sortedZones.find((z) => z.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) {
      handleSelectFilter(existing.id);
      showToast(`Комната «${existing.name}» уже существует`);
      return;
    }
    const newZone: StorageZone = {
      id: createId('zone'),
      revision_id: activeBundle.revision.id,
      name: cleanName,
      sort_order: sortedZones.length,
      created_at: new Date().toISOString(),
    };
    updateActiveBundle((curr) =>
      syncCatalogAcrossZones({
        ...curr,
        zones: [...curr.zones, newZone],
      })
    );
    handleSelectFilter(newZone.id);
    showToast(`Комната «${cleanName}» создана (скопировано ${totalCount} поз. с остатком 0)`);
  };

  const handleRenameZone = (zoneId: string, newName: string) => {
    const clean = normalizeItemName(newName);
    if (!clean) return;
    updateActiveBundle((curr) => ({
      ...curr,
      zones: curr.zones.map((z) => (z.id === zoneId ? { ...z, name: clean } : z)),
    }));
  };

  const handleDeleteZone = (zoneId: string) => {
    if (sortedZones.length <= 1) return;
    const targetZone = sortedZones.find((z) => z.id === zoneId);
    if (!targetZone) return;

    updateActiveBundle((curr) => ({
      ...curr,
      zones: curr.zones.filter((z) => z.id !== zoneId),
      items: curr.items.filter((item) => item.zone_id !== zoneId),
    }));

    if (selectedFilter === zoneId) {
      setSelectedFilter('all');
    }
    if (lastActiveRoomId === zoneId) {
      setLastActiveRoomId(null);
    }
    showToast(`Комната «${targetZone.name}» удалена · номенклатура в других местах сохранена`);
  };

  // Item CRUD
  const handleAddManualItem = (payload: {
    name: string;
    zoneId: string;
    unit: UnitType;
    actualQty: number;
  }) => {
    const now = new Date().toISOString();
    const cleanName = normalizeItemName(payload.name);
    const key = makeCatalogKey(cleanName, payload.unit);
    const targetZoneId = payload.zoneId || primaryRoomId;
    const alreadyExists = consolidatedCatalog.some((c) => c.key === key);

    updateActiveBundle((curr) => {
      if (alreadyExists) {
        const updatedItems = curr.items.map((item) => {
          if (
            item.zone_id === targetZoneId &&
            makeCatalogKey(item.name, item.unit) === key
          ) {
            return {
              ...item,
              actual_qty: roundDecimal(payload.actualQty),
              updated_at: now,
            };
          }
          return item;
        });
        return syncCatalogAcrossZones({ ...curr, items: updatedItems });
      }

      const nextOrder = curr.items.reduce((max, it) => Math.max(max, it.sort_order), -1) + 1;
      const newItems: InventoryItem[] = curr.zones.map((zone) => ({
        id: createId('item'),
        revision_id: curr.revision.id,
        zone_id: zone.id,
        name: cleanName,
        unit: payload.unit,
        actual_qty: zone.id === targetZoneId ? roundDecimal(payload.actualQty) : 0,
        sort_order: nextOrder,
        updated_at: now,
      }));

      return syncCatalogAcrossZones({
        ...curr,
        items: [...curr.items, ...newItems],
      });
    });

    showToast(
      alreadyExists
        ? `Позиция «${cleanName}» уже есть в справочнике · остаток обновлён`
        : `Позиция «${cleanName}» добавлена во все комнаты`
    );
  };

  const handleUpdateQty = (itemId: string, nextQty: number) => {
    const now = new Date().toISOString();
    const safeQty = roundDecimal(Math.max(0, nextQty));
    updateActiveBundle((curr) => ({
      ...curr,
      items: curr.items.map((item) =>
        item.id === itemId ? { ...item, actual_qty: safeQty, updated_at: now } : item
      ),
    }));
  };

  const handleSaveEmptyItemToZone = (itemId: string, nextQty: number, zoneName: string) => {
    handleUpdateQty(itemId, nextQty);
    showToast(`Записано ${roundDecimal(nextQty)} в «${zoneName}»`);
  };

  const handleUpdateCatalogUnit = (name: string, prevUnit: UnitType, nextUnit: UnitType) => {
    if (prevUnit === nextUnit) return;
    const now = new Date().toISOString();
    const targetKey = makeCatalogKey(name, prevUnit);
    updateActiveBundle((curr) =>
      syncCatalogAcrossZones({
        ...curr,
        items: curr.items.map((item) =>
          makeCatalogKey(item.name, item.unit) === targetKey
            ? { ...item, unit: nextUnit, updated_at: now }
            : item
        ),
      })
    );
  };

  const handleResetQtyInZone = (itemId: string) => {
    handleUpdateQty(itemId, 0);
    showToast('Остаток в текущей комнате обнулён');
  };

  const handleDeleteFromCatalog = (name: string, unit: UnitType) => {
    const targetKey = makeCatalogKey(name, unit);
    updateActiveBundle((curr) => ({
      ...curr,
      items: curr.items.filter((item) => makeCatalogKey(item.name, item.unit) !== targetKey),
    }));
    showToast(`Позиция «${name}» удалена из всех комнат`);
  };

  // Bulk import
  const handleConfirmBulkImport = (rows: ParsedImportItem[], defaultTargetZoneId: string) => {
    const now = new Date().toISOString();
    let addedUniqueCount = 0;

    updateActiveBundle((curr) => {
      let updatedZones = [...curr.zones];

      const ensureZoneId = (zoneName?: string): string => {
        if (!zoneName || !zoneName.trim()) {
          return defaultTargetZoneId || primaryRoomId;
        }
        const trimmed = normalizeItemName(zoneName);
        const existing = updatedZones.find(
          (z) =>
            z.name.toLowerCase() === trimmed.toLowerCase() ||
            z.name.toLowerCase().includes(trimmed.toLowerCase())
        );
        if (existing) return existing.id;

        const created: StorageZone = {
          id: createId('zone'),
          revision_id: curr.revision.id,
          name: trimmed,
          sort_order: updatedZones.length,
          created_at: now,
        };
        updatedZones = [...updatedZones, created];
        return created.id;
      };

      const existingKeys = new Set(curr.items.map((it) => makeCatalogKey(it.name, it.unit)));
      let nextOrder = curr.items.reduce((max, it) => Math.max(max, it.sort_order), -1) + 1;
      const appendedItems: InventoryItem[] = [];

      for (const row of rows) {
        const cleanName = normalizeItemName(row.name);
        if (!cleanName) continue;
        const key = makeCatalogKey(cleanName, row.unit);
        const targetZoneId = ensureZoneId(row.zoneName);

        if (existingKeys.has(key)) continue;
        existingKeys.add(key);
        addedUniqueCount++;

        appendedItems.push({
          id: createId('item'),
          revision_id: curr.revision.id,
          zone_id: targetZoneId,
          name: cleanName,
          unit: row.unit,
          actual_qty: 0,
          sort_order: nextOrder++,
          updated_at: now,
        });
      }

      return syncCatalogAcrossZones({
        ...curr,
        zones: updatedZones,
        items: [...curr.items, ...appendedItems],
      });
    });

    showToast(
      addedUniqueCount > 0
        ? `Добавлено новых позиций во все комнаты: ${addedUniqueCount}`
        : 'Все выбранные позиции уже присутствуют в справочнике'
    );
  };

  // Revisions management
  const handleSelectRevision = (revisionId: string) => {
    setActiveId(revisionId);
    revisionRepository.setActiveRevisionId(revisionId);
    setSelectedFilter('all');
    setLastActiveRoomId(null);
    setSearchQuery('');
  };

  const handleCreateRevision = (options: {
    dateIso: string;
    venueName: string;
    copyZones: boolean;
  }) => {
    const created = revisionRepository.createNewRevision({
      dateIso: options.dateIso,
      venueName: options.venueName,
      copyZonesFrom: options.copyZones ? activeBundle : undefined,
    });
    setBundles(revisionRepository.listBundles());
    setActiveId(created.revision.id);
    setSelectedFilter('all');
    setLastActiveRoomId(null);
    setSearchQuery('');
    showToast(`Создана ревизия от ${formatDateRu(created.revision.revision_date)}`);
  };

  const handleUpdateCurrentRevision = (patch: {
    revision_date?: string;
    venue_name?: string;
  }) => {
    updateActiveBundle((curr) => {
      const nextDate = patch.revision_date ?? curr.revision.revision_date;
      const nextVenue = patch.venue_name ?? curr.revision.venue_name;
      return {
        ...curr,
        revision: {
          ...curr.revision,
          revision_date: nextDate,
          title: `Ревизия от ${formatDateRu(nextDate)}`,
          venue_name: nextVenue,
        },
      };
    });
    showToast('Параметры ревизии обновлены');
  };

  const handleDeleteRevision = (revisionId: string) => {
    revisionRepository.deleteRevision(revisionId);
    const updatedList = revisionRepository.listBundles();
    setBundles(updatedList);
    if (revisionId === activeId) {
      const nextActive = updatedList[0].revision.id;
      setActiveId(nextActive);
      revisionRepository.setActiveRevisionId(nextActive);
      setSelectedFilter('all');
      setLastActiveRoomId(null);
    }
    showToast('Ревизия удалена');
  };

  // Save & Export
  const handleSaveRevision = () => {
    const now = new Date().toISOString();
    updateActiveBundle((curr) => ({
      ...curr,
      revision: {
        ...curr.revision,
        saved_at: now,
      },
    }));
    setJustSaved(true);
    showToast('Ревизия сохранена');
  };

  const handleExport = (format: ExportFormat) => {
    try {
      if (format === 'xlsx') {
        const { fileName } = exportRevisionToExcel(activeBundle);
        showToast(`Файл ${fileName} выгружен`);
      } else {
        const { fileName } = exportRevisionToPdf(activeBundle);
        showToast(`PDF ${fileName} сформирован`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка при формировании файла';
      showToast(message);
    }
  };

  const displayedCount =
    selectedFilter === 'all'
      ? filteredConsolidated.length
      : selectedFilter === 'empty'
      ? filteredEmptyItems.length
      : filteredRoomItems.length;

  return (
    <div className="min-h-screen bg-[#0D1117] text-[#F0F6FC] pb-32">
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-5 space-y-4">
        <HeaderBar
          revision={activeBundle.revision}
          onOpenRevisionManager={() => setIsRevisionManagerOpen(true)}
        />

        <ImportPanel
          onOpenFileImport={() => setIsFileImportOpen(true)}
          onOpenAiScan={() => setIsAiScanOpen(true)}
        />

        {/* Search & Manual Add Row */}
        <section aria-label="Поиск и добавление позиции" className="flex items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#8B949E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск позиции (ром, сироп, молоко...)"
              aria-label="Поиск позиции по названию"
              className="w-full min-h-[44px] pl-10 pr-9 rounded-xl bg-[#161B22] border border-[#30363D] focus:border-[#2563EB] text-sm text-[#F0F6FC] placeholder-[#8B949E] outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Очистить поиск"
                className="w-7 h-7 rounded-lg text-[#8B949E] hover:text-[#F0F6FC] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-[#10B981] hover:bg-[#059669] active:scale-[0.98] text-[#052E1E] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Добавить позицию</span>
          </button>
        </section>

        {/* Compact Storage Zone Dropdown & Controls */}
        <ZoneFilterBar
          zones={sortedZones}
          enteredCountsByZone={enteredCountsByZone}
          uniqueCatalogCount={totalCount}
          emptyCount={emptyCount}
          selectedFilter={selectedFilter}
          onSelectFilter={handleSelectFilter}
          onAddZone={handleAddZone}
          onRenameZone={handleRenameZone}
          onDeleteZone={handleDeleteZone}
        />

        {/* Items Section Header & Configurable Step Toggle */}
        <div className="space-y-2 pt-0.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-semibold text-[#F0F6FC] whitespace-nowrap">
              {selectedFilter === 'all'
                ? 'Сводный список позиций'
                : selectedFilter === 'empty'
                ? 'Пустые позиции (не введены)'
                : `Позиции: ${selectedRoom?.name ?? ''}`}{' '}
              <span className="font-mono-nums text-[#8B949E]">({displayedCount})</span>
            </h2>

            {selectedFilter !== 'all' && (
              <div
                className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#161B22] border border-[#30363D] text-xs"
                role="group"
                aria-label="Шаг кнопок минус и плюс"
              >
                <span className="px-1.5 text-[#8B949E] hidden sm:inline">Шаг:</span>
                {STEP_PRESETS.map((preset) => {
                  const isActive = stepIncrement === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setStepIncrement(preset);
                        setIsCustomStepOpen(false);
                      }}
                      className={`min-h-[30px] px-2 py-1 rounded-lg font-mono-nums font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#8B949E] hover:text-[#F0F6FC] hover:bg-[#21262D]'
                      }`}
                    >
                      ±{preset}
                    </button>
                  );
                })}

                {(() => {
                  const isCustomActive = !(STEP_PRESETS as readonly number[]).includes(
                    stepIncrement
                  );
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomStepDraft(isCustomActive ? String(stepIncrement) : '');
                        setIsCustomStepOpen((prev) => !prev);
                      }}
                      title="Задать свой шаг"
                      aria-label="Задать свой шаг"
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                        isCustomActive || isCustomStepOpen
                          ? 'bg-[#10B981]/20 border border-[#10B981]/60 text-[#10B981]'
                          : 'text-[#8B949E] hover:text-[#F0F6FC] hover:bg-[#21262D]'
                      }`}
                    >
                      <Pencil className="w-3 h-3 shrink-0" />
                      <span className="font-mono-nums">
                        {isCustomActive ? `±${stepIncrement}` : 'Свой шаг'}
                      </span>
                    </button>
                  );
                })()}
              </div>
            )}
          </div>

          {selectedFilter !== 'all' && isCustomStepOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const normalized = customStepDraft.replace(',', '.').trim();
                const parsed = Number(normalized);
                if (!Number.isNaN(parsed) && parsed > 0) {
                  setStepIncrement(roundDecimal(parsed));
                  setIsCustomStepOpen(false);
                }
              }}
              className="flex items-center gap-2 p-2.5 rounded-xl bg-[#161B22] border border-[#30363D]"
            >
              <span className="text-xs text-[#8B949E] whitespace-nowrap">Свой шаг (±):</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0.001"
                value={customStepDraft}
                onChange={(e) => setCustomStepDraft(e.target.value)}
                placeholder="Напр. 0.25, 6, 12 или 24"
                autoFocus
                className="flex-1 min-w-0 min-h-[38px] px-3 rounded-lg bg-[#0D1117] border border-[#30363D] focus:border-[#10B981] text-sm font-mono-nums text-[#F0F6FC] placeholder-[#484F58] outline-none"
              />
              <button
                type="submit"
                className="min-h-[38px] px-3.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#052E1E] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Применить</span>
              </button>
              <button
                type="button"
                onClick={() => setIsCustomStepOpen(false)}
                aria-label="Закрыть ввод шага"
                className="w-9 h-[38px] rounded-lg bg-[#21262D] hover:bg-[#30363D] text-[#8B949E] hover:text-[#F0F6FC] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        {/* Items List */}
        {displayedCount === 0 ? (
          <div className="bg-[#161B22] border border-[#30363D] rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm text-[#8B949E]">
              {searchQuery
                ? `По запросу «${searchQuery}» ничего не найдено.`
                : selectedFilter === 'empty'
                ? 'Все позиции ревизии уже заполнены — пустых позиций нет.'
                : 'Справочник ревизии пуст. Импортируйте бланк или добавьте первую позицию.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[40px] px-4 rounded-xl bg-[#21262D] hover:bg-[#30363D] text-xs sm:text-sm font-medium text-[#F0F6FC] cursor-pointer"
                >
                  Сбросить поиск
                </button>
              )}
              {selectedFilter === 'empty' && !searchQuery ? (
                <button
                  type="button"
                  onClick={() => handleSelectFilter('all')}
                  className="min-h-[40px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-xs sm:text-sm font-semibold text-white cursor-pointer"
                >
                  Перейти ко всем местам
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="min-h-[40px] px-4 rounded-xl bg-[#10B981] hover:bg-[#059669] text-xs sm:text-sm font-semibold text-[#052E1E] cursor-pointer"
                >
                  + Добавить позицию
                </button>
              )}
            </div>
          </div>
        ) : selectedFilter === 'all' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {filteredConsolidated.map((entry) => (
              <ConsolidatedItemCard
                key={entry.key}
                entry={entry}
                onSelectZone={handleSelectFilter}
                onUpdateZoneItemQty={handleUpdateQty}
                onUpdateCatalogUnit={handleUpdateCatalogUnit}
                onDeleteFromCatalog={handleDeleteFromCatalog}
              />
            ))}
          </div>
        ) : selectedFilter === 'empty' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {filteredEmptyItems.map((entry) => (
              <EmptyItemCard
                key={entry.key}
                entry={entry}
                zones={sortedZones}
                defaultTargetZoneId={primaryRoomId}
                stepIncrement={stepIncrement}
                onSaveToZone={handleSaveEmptyItemToZone}
                onUpdateCatalogUnit={handleUpdateCatalogUnit}
                onDeleteFromCatalog={handleDeleteFromCatalog}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {filteredRoomItems.map((item) => (
              <InventoryItemCard
                key={item.id}
                item={item}
                zoneName={zoneNameById.get(item.zone_id) ?? PRIMARY_DEFAULT_ZONE_NAME}
                stepIncrement={stepIncrement}
                onUpdateQty={handleUpdateQty}
                onUpdateCatalogUnit={handleUpdateCatalogUnit}
                onResetQtyInZone={handleResetQtyInZone}
                onDeleteFromCatalog={handleDeleteFromCatalog}
              />
            ))}
          </div>
        )}
      </div>

      {/* Toast Banner */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-[#1C2128] border border-[#30363D] shadow-xl text-xs sm:text-sm text-[#F0F6FC] max-w-[90vw] text-center"
        >
          {toastMessage}
        </div>
      )}

      <BottomActionBar
        totalCount={totalCount}
        enteredCount={enteredCount}
        justSaved={justSaved}
        onOpenExport={() => setIsExportOpen(true)}
        onSaveRevision={handleSaveRevision}
      />

      {/* Modals */}
      <AddItemModal
        isOpen={isAddModalOpen}
        zones={sortedZones}
        defaultZoneId={selectedRoom?.id || primaryRoomId}
        onClose={() => setIsAddModalOpen(false)}
        onAdd={handleAddManualItem}
      />

      <SpreadsheetImportModal
        isOpen={isFileImportOpen}
        zones={sortedZones}
        defaultZoneId={selectedRoom?.id || primaryRoomId}
        onClose={() => setIsFileImportOpen(false)}
        onConfirmImport={handleConfirmBulkImport}
      />

      <AiScanModal
        isOpen={isAiScanOpen}
        zones={sortedZones}
        defaultZoneId={selectedRoom?.id || primaryRoomId}
        onClose={() => setIsAiScanOpen(false)}
        onConfirmImport={handleConfirmBulkImport}
      />

      <ExportModal
        isOpen={isExportOpen}
        bundle={activeBundle}
        onClose={() => setIsExportOpen(false)}
        onExport={handleExport}
      />

      <RevisionManagerModal
        isOpen={isRevisionManagerOpen}
        bundles={bundles}
        activeBundle={activeBundle}
        onClose={() => setIsRevisionManagerOpen(false)}
        onSelectRevision={handleSelectRevision}
        onCreateRevision={handleCreateRevision}
        onUpdateCurrentRevision={handleUpdateCurrentRevision}
        onDeleteRevision={handleDeleteRevision}
      />
    </div>
  );
}
