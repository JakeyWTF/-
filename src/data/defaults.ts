import {
  InventoryItem,
  Revision,
  RevisionBundle,
  StorageZone,
  UNIT_OPTIONS,
  UnitType,
} from '../types/inventory';

export const DEFAULT_ZONE_NAMES: readonly string[] = [
  'Основной зал / Бар',
  'Склад 1',
  'Склад 2',
  'Холодильник 1',
  'Холодильник 2',
  'Морозильник бар',
  'Холодильник на бэке',
  'Рабочее место бар полки',
  'Рабочее место холодный цех',
];

export const PRIMARY_DEFAULT_ZONE_NAME = 'Основной зал / Бар';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function formatDateRu(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function formatDateFilename(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function roundDecimal(val: number): number {
  return Math.round(val * 1000) / 1000;
}

export function normalizeItemName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function makeCatalogKey(name: string, unit: UnitType): string {
  return `${normalizeItemName(name).toLowerCase()}__${unit}`;
}

export function normalizeUnit(raw?: string): UnitType {
  if (!raw) return 'шт';
  const cleaned = raw.trim().toLowerCase().replace(/\.$/, '');
  if ((UNIT_OPTIONS as readonly string[]).includes(cleaned)) {
    return cleaned as UnitType;
  }
  if (['шт', 'штук', 'штука', 'штуки', 'ед', 'pcs', 'pc'].includes(cleaned)) return 'шт';
  if (['л', 'литр', 'литра', 'литров', 'l', 'ltr'].includes(cleaned)) return 'л';
  if (['мл', 'миллилитр', 'миллилитров', 'ml'].includes(cleaned)) return 'мл';
  if (['кг', 'килограмм', 'килограмма', 'килограммов', 'kg'].includes(cleaned)) return 'кг';
  if (['г', 'гр', 'грамм', 'грамма', 'граммов', 'g', 'gr'].includes(cleaned)) return 'г';
  if (['бут', 'бутылка', 'бутылок', 'бутылки', 'бт', 'btl'].includes(cleaned)) return 'бут';
  if (['уп', 'упак', 'упаковка', 'упаковок', 'пач', 'пачка', 'кор', 'коробка', 'pack'].includes(cleaned)) return 'уп';
  return 'шт';
}

export function createDefaultZones(revisionId: string, nowIso: string): StorageZone[] {
  return DEFAULT_ZONE_NAMES.map((name, index) => ({
    id: createId('zone'),
    revision_id: revisionId,
    name,
    sort_order: index,
    created_at: nowIso,
  }));
}

export interface CatalogEntry {
  key: string;
  name: string;
  unit: UnitType;
  sortOrder: number;
}

/**
 * Ensures every unique item in the revision exists in every zone with actual_qty defaulting to 0.
 * Removes orphaned items whose zone no longer exists.
 */
export function syncCatalogAcrossZones(bundle: RevisionBundle): RevisionBundle {
  const now = new Date().toISOString();
  const ensuredZones =
    bundle.zones.length > 0
      ? bundle.zones
      : [
          {
            id: createId('zone'),
            revision_id: bundle.revision.id,
            name: PRIMARY_DEFAULT_ZONE_NAME,
            sort_order: 0,
            created_at: now,
          },
        ];

  const validZoneIds = new Set(ensuredZones.map((z) => z.id));
  const sortedZones = [...ensuredZones].sort((a, b) => a.sort_order - b.sort_order);

  const sortedItems = [...bundle.items].sort((a, b) => a.sort_order - b.sort_order);
  const catalogMap = new Map<string, CatalogEntry>();
  const existingByZoneAndKey = new Map<string, InventoryItem>();

  for (const item of sortedItems) {
    const cleanName = normalizeItemName(item.name);
    if (!cleanName) continue;
    const key = makeCatalogKey(cleanName, item.unit);

    if (!catalogMap.has(key)) {
      catalogMap.set(key, {
        key,
        name: cleanName,
        unit: item.unit,
        sortOrder: catalogMap.size,
      });
    }

    if (validZoneIds.has(item.zone_id)) {
      const composite = `${item.zone_id}::${key}`;
      const prev = existingByZoneAndKey.get(composite);
      const qty =
        item.actual_qty !== null && !Number.isNaN(item.actual_qty)
          ? roundDecimal(Math.max(0, item.actual_qty))
          : 0;

      if (!prev) {
        existingByZoneAndKey.set(composite, {
          ...item,
          name: catalogMap.get(key)!.name,
          actual_qty: qty,
        });
      } else {
        existingByZoneAndKey.set(composite, {
          ...prev,
          actual_qty: roundDecimal((prev.actual_qty ?? 0) + qty),
        });
      }
    }
  }

  const catalog = Array.from(catalogMap.values());
  const nextItems: InventoryItem[] = [];

  for (const zone of sortedZones) {
    for (const entry of catalog) {
      const composite = `${zone.id}::${entry.key}`;
      const existing = existingByZoneAndKey.get(composite);
      if (existing) {
        nextItems.push({
          ...existing,
          name: entry.name,
          unit: entry.unit,
          sort_order: entry.sortOrder,
        });
      } else {
        nextItems.push({
          id: createId('item'),
          revision_id: bundle.revision.id,
          zone_id: zone.id,
          name: entry.name,
          unit: entry.unit,
          actual_qty: 0,
          sort_order: entry.sortOrder,
          updated_at: now,
        });
      }
    }
  }

  return {
    ...bundle,
    zones: sortedZones,
    items: nextItems,
  };
}

export function createDemoRevisionBundle(): RevisionBundle {
  const now = new Date().toISOString();
  const todayIso = getTodayIsoDate();
  const revisionId = createId('rev');

  const revision: Revision = {
    id: revisionId,
    title: `Ревизия от ${formatDateRu(todayIso)}`,
    revision_date: todayIso,
    venue_name: 'Бар & Кухня',
    saved_at: now,
    created_at: now,
    updated_at: now,
  };

  const zones = createDefaultZones(revisionId, now);
  const zoneByName = new Map(zones.map((z) => [z.name, z.id]));
  const getZoneId = (name: string): string => zoneByName.get(name) ?? zones[0].id;

  const demoSpecs: Array<{
    name: string;
    unit: UnitType;
    qty: number;
    zone: string;
  }> = [
    { name: 'Ром Bacardi Carta Blanca 1л', unit: 'л', qty: 2.5, zone: 'Рабочее место бар полки' },
    { name: 'Ром Bacardi Carta Blanca 1л', unit: 'л', qty: 4.0, zone: 'Склад 1' },
    { name: 'Сироп Monin Ваниль 1л', unit: 'шт', qty: 2.0, zone: 'Рабочее место бар полки' },
    { name: 'Кофе зерно Lavazza Oro 1кг', unit: 'кг', qty: 12.4, zone: 'Склад 1' },
    { name: 'Молоко Parmalat 3.2% 1л', unit: 'шт', qty: 24, zone: 'Холодильник на бэке' },
    { name: 'Молоко Parmalat 3.2% 1л', unit: 'шт', qty: 12, zone: 'Холодильник 1' },
    { name: 'Джин Barrister Dry 0.7л', unit: 'бут', qty: 3.5, zone: 'Рабочее место бар полки' },
    { name: 'Пюре манго Ravifruit 1кг', unit: 'кг', qty: 4.0, zone: 'Морозильник бар' },
    { name: 'Лёд кубиковый фасованный', unit: 'кг', qty: 18, zone: 'Морозильник бар' },
    { name: 'Лимоны свежие', unit: 'кг', qty: 3.2, zone: 'Холодильник 1' },
    { name: 'Тоник Schweppes 0.33л', unit: 'бут', qty: 0, zone: 'Склад 1' },
    { name: 'Сливки Петмол 10% 0.5л', unit: 'уп', qty: 0, zone: 'Холодильник на бэке' },
  ];

  const rawItems: InventoryItem[] = demoSpecs.map((spec, index) => ({
    id: createId('item'),
    revision_id: revisionId,
    zone_id: getZoneId(spec.zone),
    name: spec.name,
    unit: spec.unit,
    actual_qty: spec.qty,
    sort_order: index,
    updated_at: now,
  }));

  return syncCatalogAcrossZones({ revision, zones, items: rawItems });
}
