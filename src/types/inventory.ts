export const UNIT_OPTIONS = ['шт', 'л', 'мл', 'кг', 'г', 'бут', 'уп'] as const;

export type UnitType = (typeof UNIT_OPTIONS)[number];

export interface Revision {
  id: string;
  title: string;
  revision_date: string; // ISO YYYY-MM-DD
  venue_name: string;
  saved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StorageZone {
  id: string;
  revision_id: string;
  name: string;
  sort_order: number;
  is_default_fallback?: boolean;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  revision_id: string;
  zone_id: string;
  name: string;
  unit: UnitType;
  actual_qty: number | null;
  sort_order: number;
  updated_at: string;
}

export interface RevisionBundle {
  revision: Revision;
  zones: StorageZone[];
  items: InventoryItem[];
}

export interface ParsedImportItem {
  tempId: string;
  name: string;
  unit: UnitType;
  zoneName?: string;
  selected: boolean;
}

export type ExportScope = 'all' | 'current_zone';
export type ExportFormat = 'xlsx' | 'pdf';

export const STEP_PRESETS = [0.1, 0.5, 1, 5, 10] as const;
export type StepIncrement = number;

export type ZoneFilterSelection = 'all' | 'empty' | string;
