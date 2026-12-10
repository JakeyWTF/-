import * as XLSX from 'xlsx';
import * as pdfMakeImport from 'pdfmake/build/pdfmake';
import * as pdfFontsImport from 'pdfmake/build/vfs_fonts';
import { formatDateFilename, formatDateRu } from '../data/defaults';
import { RevisionBundle, UnitType } from '../types/inventory';

export interface ConsolidatedExportRow {
  name: string;
  unit: UnitType;
  actual_qty: number | null;
}

function roundDecimal(val: number): number {
  return Math.round(val * 1000) / 1000;
}

function normalizeItemName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function buildConsolidatedExportRows(bundle: RevisionBundle): ConsolidatedExportRow[] {
  const sortedItems = [...bundle.items].sort((a, b) => a.sort_order - b.sort_order);
  const map = new Map<
    string,
    {
      name: string;
      unit: UnitType;
      sum: number;
      hasValue: boolean;
    }
  >();

  for (const item of sortedItems) {
    const cleanName = normalizeItemName(item.name);
    if (!cleanName) continue;
    const key = `${cleanName.toLowerCase()}__${item.unit}`;
    const existing = map.get(key);
    const hasNumericQty = item.actual_qty !== null && !Number.isNaN(item.actual_qty);

    if (!existing) {
      map.set(key, {
        name: cleanName,
        unit: item.unit,
        sum: hasNumericQty ? roundDecimal(item.actual_qty as number) : 0,
        hasValue: hasNumericQty,
      });
    } else if (hasNumericQty) {
      existing.sum = roundDecimal(existing.sum + (item.actual_qty as number));
      existing.hasValue = true;
    }
  }

  return Array.from(map.values()).map((entry) => ({
    name: entry.name,
    unit: entry.unit,
    actual_qty: entry.hasValue ? entry.sum : null,
  }));
}

function formatQtyDisplay(qty: number | null): string {
  if (qty === null || Number.isNaN(qty)) return '—';
  return String(roundDecimal(qty));
}

export function exportRevisionToExcel(bundle: RevisionBundle): {
  fileName: string;
  rowCount: number;
} {
  const rows = buildConsolidatedExportRows(bundle);
  const dateRu = formatDateRu(bundle.revision.revision_date);
  const headerTitle = `Итоговая ведомость фактических остатков от ${dateRu}`;

  const sheetData: Array<Array<string | number>> = [
    [headerTitle],
    ['№', 'Наименование', 'Факт', 'Ед. изм.'],
    ...rows.map((row, idx) => [
      idx + 1,
      row.name,
      row.actual_qty !== null ? row.actual_qty : '',
      row.unit,
    ]),
    ['', 'Всего уникальных позиций в ведомости:', rows.length, ''],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

  worksheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }];
  worksheet['!cols'] = [{ wch: 6 }, { wch: 46 }, { wch: 14 }, { wch: 12 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Итого по ревизии');

  const fileName = `Ревизия_${formatDateFilename(bundle.revision.revision_date)}.xlsx`;
  XLSX.writeFile(workbook, fileName);

  return { fileName, rowCount: rows.length };
}

interface PdfMakeRuntime {
  addVirtualFileSystem?: (vfs: Record<string, string>) => void;
  vfs?: Record<string, string>;
  fonts?: Record<string, Record<string, string>>;
  createPdf: (docDefinition: Record<string, unknown>) => {
    download: (fileName: string) => void;
  };
}

function getPdfMakeInstance(): PdfMakeRuntime {
  const pdfMakeAny =
    (pdfMakeImport as unknown as { default?: PdfMakeRuntime }).default ??
    (pdfMakeImport as unknown as PdfMakeRuntime);
  const vfsAny =
    (pdfFontsImport as unknown as { default?: Record<string, string> }).default ??
    (pdfFontsImport as unknown as {
      vfs?: Record<string, string>;
      pdfMake?: { vfs?: Record<string, string> };
    });

  const resolvedVfs: Record<string, string> =
    (vfsAny as { pdfMake?: { vfs?: Record<string, string> } })?.pdfMake?.vfs ??
    (vfsAny as { vfs?: Record<string, string> })?.vfs ??
    (vfsAny as Record<string, string>);

  if (typeof pdfMakeAny.addVirtualFileSystem === 'function') {
    pdfMakeAny.addVirtualFileSystem(resolvedVfs);
  } else {
    pdfMakeAny.vfs = resolvedVfs;
  }

  pdfMakeAny.fonts = {
    Roboto: {
      normal: 'Roboto-Regular.ttf',
      bold: 'Roboto-Medium.ttf',
      italics: 'Roboto-Italic.ttf',
      bolditalics: 'Roboto-MediumItalic.ttf',
    },
  };

  return pdfMakeAny;
}

export function exportRevisionToPdf(bundle: RevisionBundle): {
  fileName: string;
  rowCount: number;
} {
  const pdfMake = getPdfMakeInstance();
  const rows = buildConsolidatedExportRows(bundle);
  const dateRu = formatDateRu(bundle.revision.revision_date);
  const headerTitle = `Итоговая ведомость фактических остатков от ${dateRu}`;

  const content: Array<Record<string, unknown>> = [
    {
      text: headerTitle,
      style: 'docTitle',
      margin: [0, 0, 0, 14],
    },
  ];

  if (rows.length === 0) {
    content.push({
      text: 'В ведомости пока нет позиций для выгрузки.',
      style: 'emptyNote',
      margin: [0, 20, 0, 20],
    });
  } else {
    const tableBody: Array<Array<Record<string, unknown>>> = [
      [
        { text: '№', style: 'tableHeader', alignment: 'center' },
        { text: 'Наименование', style: 'tableHeader' },
        { text: 'Факт', style: 'tableHeader', alignment: 'right' },
        { text: 'Ед. изм.', style: 'tableHeader', alignment: 'center' },
      ],
      ...rows.map((row, idx) => [
        { text: String(idx + 1), style: 'cellMuted', alignment: 'center' },
        { text: row.name, style: 'cellText' },
        {
          text: formatQtyDisplay(row.actual_qty),
          style: row.actual_qty !== null ? 'cellQty' : 'cellMuted',
          alignment: 'right',
        },
        { text: row.unit, style: 'cellCenter', alignment: 'center' },
      ]),
    ];

    content.push({
      table: {
        headerRows: 1,
        widths: [30, '*', 68, 56],
        body: tableBody,
      },
      layout: {
        hLineWidth: (i: number, node: { table: { body: unknown[] } }) =>
          i === 0 || i === 1 || i === node.table.body.length ? 0.8 : 0.4,
        vLineWidth: () => 0.4,
        hLineColor: (i: number) => (i <= 1 ? '#CBD5E1' : '#E2E8F0'),
        vLineColor: () => '#E2E8F0',
        paddingLeft: () => 6,
        paddingRight: () => 6,
        paddingTop: () => 5,
        paddingBottom: () => 5,
      },
      margin: [0, 0, 0, 14],
    });
  }

  content.push({
    text: `Всего уникальных позиций в ведомости: ${rows.length}`,
    style: 'totalSummary',
    margin: [0, 2, 0, 0],
  });

  const docDefinition: Record<string, unknown> = {
    pageSize: 'A4',
    pageMargins: [32, 32, 32, 36],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 9.5,
      color: '#0F172A',
    },
    content,
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        {
          text: headerTitle,
          style: 'footerText',
          margin: [32, 0, 0, 0],
        },
        {
          text: `Стр. ${currentPage} из ${pageCount}`,
          style: 'footerText',
          alignment: 'right',
          margin: [0, 0, 32, 0],
        },
      ],
    }),
    styles: {
      docTitle: { fontSize: 14, bold: true, color: '#0F172A' },
      tableHeader: {
        fontSize: 8.5,
        bold: true,
        color: '#334155',
        fillColor: '#F1F5F9',
      },
      cellText: { fontSize: 9.5, color: '#0F172A' },
      cellQty: { fontSize: 9.5, bold: true, color: '#0F172A' },
      cellMuted: { fontSize: 9, color: '#64748B' },
      cellCenter: { fontSize: 9, color: '#334155' },
      totalSummary: { fontSize: 10.5, bold: true, color: '#0F172A' },
      footerText: { fontSize: 8, color: '#64748B' },
      emptyNote: { fontSize: 10, color: '#64748B', alignment: 'center' },
    },
  };

  const fileName = `Ревизия_${formatDateFilename(bundle.revision.revision_date)}.pdf`;
  pdfMake.createPdf(docDefinition).download(fileName);

  return { fileName, rowCount: rows.length };
}
