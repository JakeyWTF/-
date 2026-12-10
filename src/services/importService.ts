import * as XLSX from 'xlsx';
import { createId, normalizeUnit } from '../data/defaults';
import { ParsedImportItem, UNIT_OPTIONS, UnitType } from '../types/inventory';

const HEADER_KEYWORDS = [
  'наименование',
  'название',
  'товар',
  'позиция',
  'номенклатура',
  'ингредиент',
  'продукт',
  'артикул',
  'ед. изм',
  'единица',
  'место хранения',
  'склад',
  'зона',
  'факт',
  'остаток',
  'количество',
  'итого',
  'всего',
];

const UNIT_REGEX_TOKEN =
  '(шт|штук|штука|штуки|бут|бутылка|бутылок|бутылки|бт|мл|л|литр|литра|литров|кг|килограмм|килограммов|гр|г|грамм|грамма|граммов|уп|упак|упаковка|упаковок|пач|пачка|кор|коробка)\\.?';

function isLikelyHeaderOrSummaryRow(text: string): boolean {
  const lower = text.trim().toLowerCase();
  if (!lower || lower.length < 2) return true;
  if (/^[№#\d\s.,-]+$/.test(lower)) return true;
  if (/^(итого|всего|подпись|дата|бланк|ревизия|инвентаризация|составил|принял)\b/i.test(lower)) {
    return true;
  }
  const matchedKeywords = HEADER_KEYWORDS.filter((kw) => lower === kw || lower.startsWith(`${kw} `));
  if (matchedKeywords.length > 0 && lower.length < 40) return true;
  return false;
}

function looksLikeUnitCell(value: string): boolean {
  const trimmed = value.trim().toLowerCase().replace(/\.$/, '');
  if (!trimmed || trimmed.length > 14) return false;
  return new RegExp(`^${UNIT_REGEX_TOKEN}$`, 'i').test(trimmed);
}

function looksLikeNumberOnly(value: string): boolean {
  const trimmed = value.trim().replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(trimmed);
}

function findMatchingKnownZone(candidate: string, knownZones: string[]): string | undefined {
  const trimmed = candidate.trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();
  const exact = knownZones.find((z) => z.toLowerCase() === lower);
  if (exact) return exact;
  const partial = knownZones.find(
    (z) => z.toLowerCase().includes(lower) || lower.includes(z.toLowerCase())
  );
  if (partial) return partial;
  if (
    /(склад|холод|мороз|бар|комнат|цех|витрин|бэк|кухн|зал|полк)/i.test(lower) &&
    trimmed.length <= 45
  ) {
    return trimmed;
  }
  return undefined;
}

function parseCellsRow(cells: string[], knownZones: string[]): ParsedImportItem | null {
  const cleaned = cells.map((c) => String(c ?? '').trim()).filter((c) => c.length > 0);
  if (cleaned.length === 0) return null;

  // Drop leading row index like "1", "1.", "№ 1"
  if (cleaned.length > 1 && /^(№\s*)?\d{1,4}\.?$/.test(cleaned[0])) {
    cleaned.shift();
  }
  if (cleaned.length === 0) return null;

  // Check if entire row looks like a table header
  const joinedLower = cleaned.join(' ').toLowerCase();
  if (
    (joinedLower.includes('наименование') || joinedLower.includes('номенклатура')) &&
    (joinedLower.includes('ед') || joinedLower.includes('остат') || joinedLower.includes('место'))
  ) {
    return null;
  }

  let name = '';
  let unit: UnitType = 'шт';
  let zoneName: string | undefined;

  // Extract explicit unit cell if present
  const remaining: string[] = [];
  let foundExplicitUnit = false;
  for (const cell of cleaned) {
    if (!foundExplicitUnit && looksLikeUnitCell(cell)) {
      unit = normalizeUnit(cell);
      foundExplicitUnit = true;
    } else if (looksLikeNumberOnly(cell)) {
      // Skip numeric qty/code cells during template import
      continue;
    } else {
      remaining.push(cell);
    }
  }

  if (remaining.length === 0) return null;

  if (remaining.length === 1) {
    name = remaining[0];
  } else {
    // Check if first or last cell is a zone
    const firstAsZone = findMatchingKnownZone(remaining[0], knownZones);
    const lastAsZone = findMatchingKnownZone(remaining[remaining.length - 1], knownZones);

    if (firstAsZone && remaining.length >= 2) {
      zoneName = firstAsZone;
      name = remaining.slice(1).join(' ');
    } else if (lastAsZone && remaining.length >= 2) {
      zoneName = lastAsZone;
      name = remaining.slice(0, -1).join(' ');
    } else {
      name = remaining[0];
      if (remaining[1] && remaining[1].length <= 36 && !looksLikeNumberOnly(remaining[1])) {
        zoneName = remaining[1];
      }
    }
  }

  // Try extracting trailing unit from name like "Молоко 1л, шт" or "Лимоны (кг)"
  if (!foundExplicitUnit) {
    const trailingUnitMatch = name.match(
      new RegExp(`(?:,|;|\\(|\\s[-—]\\s|\\s)\\s*${UNIT_REGEX_TOKEN}\\)?$`, 'i')
    );
    if (trailingUnitMatch) {
      const candidateUnit = trailingUnitMatch[1];
      // Do not strip volume specs inside product names like "1л" or "0.7л"
      const beforeMatch = name.slice(0, trailingUnitMatch.index ?? name.length);
      if (!/\d$/.test(beforeMatch) && !/\d\s*$/.test(beforeMatch)) {
        unit = normalizeUnit(candidateUnit);
        name = beforeMatch.trim();
      }
    }
  }

  name = name.replace(/^[-•–—\s]+/, '').trim();
  if (!name || isLikelyHeaderOrSummaryRow(name)) return null;

  return {
    tempId: createId('imp'),
    name,
    unit,
    zoneName,
    selected: true,
  };
}

export function parsePlainTextLines(text: string, knownZones: string[]): ParsedImportItem[] {
  const lines = text.split(/\r?\n/);
  const result: ParsedImportItem[] = [];
  let activeSectionZone: string | undefined;

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;

    // Detect section headers like "=== Холодильник 1 ===" or "Склад 1:"
    const sectionMatch = line.match(/^(?:[-=*#]+\s*)?([А-ЯЁA-Z0-9\s]+?)(?:\s*[-=*#]+)?[:]?$/);
    if (sectionMatch && !line.includes('\t') && !line.includes(';')) {
      const possibleZone = findMatchingKnownZone(sectionMatch[1], knownZones);
      if (possibleZone && sectionMatch[1].trim().length <= 35) {
        activeSectionZone = possibleZone;
        continue;
      }
    }

    // Remove leading numbering like "1. " or "1) "
    line = line.replace(/^\d{1,4}[.)]\s+/, '').replace(/^[-•*]\s+/, '').trim();
    if (!line) continue;

    // Split by common tabular delimiters
    let cells: string[];
    if (line.includes('\t')) {
      cells = line.split('\t');
    } else if (line.includes(';')) {
      cells = line.split(';');
    } else if (line.includes('|')) {
      cells = line.split('|');
    } else if (/\s+[—–-]\s+/.test(line)) {
      cells = line.split(/\s+[—–-]\s+/);
    } else if (line.includes(',')) {
      // Only split on comma if the parts look like unit/zone (avoid splitting "3,2%")
      const commaParts = line.split(/,\s+(?=[А-ЯЁA-Za-z])/);
      cells = commaParts.length > 1 ? commaParts : [line];
    } else {
      cells = [line];
    }

    const parsed = parseCellsRow(cells, knownZones);
    if (parsed) {
      if (!parsed.zoneName && activeSectionZone) {
        parsed.zoneName = activeSectionZone;
      }
      result.push(parsed);
    }
  }

  return result;
}

export async function parseSpreadsheetOrTextFile(
  file: File,
  knownZones: string[]
): Promise<ParsedImportItem[]> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'txt') {
    const text = await file.text();
    return parsePlainTextLines(text, knownZones);
  }

  if (ext === 'csv') {
    const text = await file.text();
    return parsePlainTextLines(text, knownZones);
  }

  // .xlsx / .xls via SheetJS
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const results: ParsedImportItem[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (!Array.isArray(rows) || rows.length === 0) continue;

    // Detect explicit header column indices if first 5 rows contain column titles
    let nameCol = -1;
    let unitCol = -1;
    let zoneCol = -1;
    let headerRowIdx = -1;

    for (let r = 0; r < Math.min(rows.length, 6); r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      const lowerCells = row.map((c) => String(c ?? '').trim().toLowerCase());
      const foundName = lowerCells.findIndex((c) =>
        ['наименование', 'название', 'товар', 'позиция', 'номенклатура'].some((k) => c.includes(k))
      );
      if (foundName >= 0) {
        headerRowIdx = r;
        nameCol = foundName;
        unitCol = lowerCells.findIndex((c) => c.includes('ед') || c.includes('изм'));
        zoneCol = lowerCells.findIndex(
          (c) => c.includes('место') || c.includes('зона') || c.includes('склад')
        );
        break;
      }
    }

    const startRow = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;

    for (let r = startRow; r < rows.length; r++) {
      const rawRow = rows[r];
      if (!Array.isArray(rawRow)) continue;
      const stringCells = rawRow.map((c) => String(c ?? '').trim());
      if (stringCells.every((c) => !c)) continue;

      if (headerRowIdx >= 0 && nameCol >= 0) {
        const rawName = stringCells[nameCol] ?? '';
        if (!rawName || isLikelyHeaderOrSummaryRow(rawName)) continue;
        const rawUnit = unitCol >= 0 ? stringCells[unitCol] : '';
        const rawZone = zoneCol >= 0 ? stringCells[zoneCol] : '';
        const matchedZone = rawZone ? findMatchingKnownZone(rawZone, knownZones) || rawZone : undefined;

        results.push({
          tempId: createId('imp'),
          name: rawName,
          unit: normalizeUnit(rawUnit),
          zoneName: matchedZone,
          selected: true,
        });
      } else {
        const parsed = parseCellsRow(stringCells, knownZones);
        if (parsed) {
          results.push(parsed);
        }
      }
    }
  }

  return results;
}

export function isSupportedUnit(unit: string): unit is UnitType {
  return (UNIT_OPTIONS as readonly string[]).includes(unit);
}
