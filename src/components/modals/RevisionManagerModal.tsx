import { Calendar, Check, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { formatDateRu, getTodayIsoDate } from '../../data/defaults';
import { buildConsolidatedExportRows } from '../../services/exportService';
import { RevisionBundle } from '../../types/inventory';
import { ModalShell } from './ModalShell';

interface RevisionManagerModalProps {
  isOpen: boolean;
  bundles: RevisionBundle[];
  activeBundle: RevisionBundle;
  onClose: () => void;
  onSelectRevision: (revisionId: string) => void;
  onCreateRevision: (options: {
    dateIso: string;
    venueName: string;
    copyZones: boolean;
  }) => void;
  onUpdateCurrentRevision: (patch: { revision_date?: string; venue_name?: string }) => void;
  onDeleteRevision: (revisionId: string) => void;
}

export function RevisionManagerModal({
  isOpen,
  bundles,
  activeBundle,
  onClose,
  onSelectRevision,
  onCreateRevision,
  onUpdateCurrentRevision,
  onDeleteRevision,
}: RevisionManagerModalProps) {
  const [newDate, setNewDate] = useState(getTodayIsoDate());
  const [newVenue, setNewVenue] = useState(activeBundle.revision.venue_name);
  const [copyZones, setCopyZones] = useState(true);
  const [editDate, setEditDate] = useState(activeBundle.revision.revision_date);
  const [editVenue, setEditVenue] = useState(activeBundle.revision.venue_name);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNewDate(getTodayIsoDate());
      setNewVenue(activeBundle.revision.venue_name);
      setEditDate(activeBundle.revision.revision_date);
      setEditVenue(activeBundle.revision.venue_name);
      setConfirmDeleteId(null);
    }
  }, [isOpen, activeBundle]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateRevision({
      dateIso: newDate || getTodayIsoDate(),
      venueName: newVenue.trim() || 'Бар & Кухня',
      copyZones,
    });
    onClose();
  };

  const handleSaveCurrentMeta = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCurrentRevision({
      revision_date: editDate || activeBundle.revision.revision_date,
      venue_name: editVenue.trim() || activeBundle.revision.venue_name,
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title="Управление ревизиями"
      subtitle="Переключение между сохранёнными бланками и создание новой ревизии"
      onClose={onClose}
      maxWidthClass="sm:max-w-xl"
    >
      <div className="space-y-5">
        {/* Edit active revision date & venue */}
        <form
          onSubmit={handleSaveCurrentMeta}
          className="p-3.5 rounded-xl bg-[#0D1117] border border-[#30363D] space-y-3"
        >
          <div className="text-xs font-semibold text-[#F0F6FC]">Текущая ревизия</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-[#8B949E] mb-1">Дата ревизии</label>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#161B22] border border-[#30363D] text-xs sm:text-sm font-mono-nums text-[#F0F6FC] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#8B949E] mb-1">Точка / Объект</label>
              <input
                type="text"
                value={editVenue}
                onChange={(e) => setEditVenue(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#161B22] border border-[#30363D] text-xs sm:text-sm text-[#F0F6FC] outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[36px] px-3.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-xs font-medium text-[#F0F6FC] cursor-pointer"
            >
              Обновить параметры
            </button>
          </div>
        </form>

        {/* Create new revision */}
        <form
          onSubmit={handleCreate}
          className="p-3.5 rounded-xl bg-[#0D1117] border border-[#30363D] space-y-3"
        >
          <div className="text-xs font-semibold text-[#10B981]">Создать новую ревизию</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-[#8B949E] mb-1">Дата</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#161B22] border border-[#30363D] text-xs sm:text-sm font-mono-nums text-[#F0F6FC] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#8B949E] mb-1">Точка / Объект</label>
              <input
                type="text"
                value={newVenue}
                onChange={(e) => setNewVenue(e.target.value)}
                placeholder="Бар & Кухня"
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#161B22] border border-[#30363D] text-xs sm:text-sm text-[#F0F6FC] outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#C9D1D9] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={copyZones}
              onChange={(e) => setCopyZones(e.target.checked)}
              className="w-4 h-4 accent-[#10B981] rounded"
            />
            <span>Перенести текущие места хранения и зоны</span>
          </label>

          <button
            type="submit"
            className="w-full min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#052E1E] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Создать новую ревизию</span>
          </button>
        </form>

        {/* Saved revisions list */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#8B949E]">
            Сохранённые ревизии ({bundles.length})
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {bundles.map((b) => {
              const isActive = b.revision.id === activeBundle.revision.id;
              const summaryRows = buildConsolidatedExportRows(b);
              const totalUnique = summaryRows.length;
              const enteredUnique = summaryRows.filter((r) => (r.actual_qty ?? 0) > 0).length;
              const isConfirming = confirmDeleteId === b.revision.id;

              return (
                <div
                  key={b.revision.id}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-[#2563EB]/12 border-[#2563EB]'
                      : 'bg-[#0D1117] border-[#30363D] hover:border-[#484F58]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectRevision(b.revision.id);
                      onClose();
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
                      <span className="text-xs sm:text-sm font-medium text-[#F0F6FC] truncate">
                        Ревизия от {formatDateRu(b.revision.revision_date)}
                      </span>
                      {isActive && <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />}
                    </div>
                    <div className="text-[11px] text-[#8B949E] mt-0.5 truncate">
                      {b.revision.venue_name} · {totalUnique} поз. · Введено {enteredUnique}/
                      {totalUnique}
                    </div>
                  </button>

                  {bundles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isConfirming) {
                          onDeleteRevision(b.revision.id);
                          setConfirmDeleteId(null);
                        } else {
                          setConfirmDeleteId(b.revision.id);
                        }
                      }}
                      className={`h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        isConfirming
                          ? 'px-2.5 bg-red-500/20 text-red-400 text-[11px] font-medium'
                          : 'w-9 text-[#8B949E] hover:text-red-400 hover:bg-red-500/10'
                      }`}
                      aria-label="Удалить ревизию"
                    >
                      {isConfirming ? 'Удалить?' : <Trash2 className="w-4 h-4" />}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
