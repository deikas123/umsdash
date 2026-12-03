import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export type Column<T> = {
  header: string;
  key: keyof T | string;
  format?: (row: T) => string | number;
  width?: number; // pdf column width hint
};

function cellValue<T>(row: T, col: Column<T>): string | number {
  if (col.format) return col.format(row);
  const v = (row as Record<string, unknown>)[col.key as string];
  if (v == null) return '';
  return v as string | number;
}

function slug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

/* ---------- CSV ---------- */

export function exportCsv<T>(rows: T[], columns: Column<T>[], filename: string) {
  const escape = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    columns.map(c => escape(c.header)).join(','),
    ...rows.map(r => columns.map(c => escape(cellValue(r, c))).join(',')),
  ];
  triggerDownload(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' }), `${slug(filename)}.csv`);
}

/* ---------- Excel ---------- */

export function exportExcel<T>(rows: T[], columns: Column<T>[], filename: string, sheetName = 'Report') {
  const aoa = [
    columns.map(c => c.header),
    ...rows.map(r => columns.map(c => cellValue(r, c))),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = columns.map(c => ({ wch: Math.min(40, Math.max(10, c.header.length + 4)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${slug(filename)}.xlsx`);
}

/* ---------- PDF ---------- */

export function exportPdf<T>(
  rows: T[],
  columns: Column<T>[],
  filename: string,
  opts: { title: string; subtitle?: string; summary?: [string, string][] } ,
) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // teal header band
  doc.setFillColor(16, 122, 110);
  doc.rect(0, 0, pageWidth, 64, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(opts.title, 40, 30);
  if (opts.subtitle) {
    doc.setFontSize(9);
    doc.text(opts.subtitle, 40, 47);
  }
  doc.setFontSize(8);
  doc.text(`Generated ${new Date().toLocaleString()}`, pageWidth - 40, 30, { align: 'right' });

  let y = 84;
  if (opts.summary?.length) {
    doc.setTextColor(60, 60, 60);
    doc.setFontSize(10);
    const perRow = 3;
    const colW = (pageWidth - 80) / perRow;
    opts.summary.forEach(([label, value], i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const x = 40 + col * colW;
      const ry = y + row * 34;
      doc.setFillColor(240, 247, 246);
      doc.roundedRect(x, ry, colW - 10, 28, 4, 4, 'F');
      doc.setTextColor(110, 110, 110);
      doc.setFontSize(8);
      doc.text(label.toUpperCase(), x + 8, ry + 11);
      doc.setTextColor(16, 122, 110);
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text(value, x + 8, ry + 22);
      doc.setFont(undefined, 'normal');
    });
    y += Math.ceil(opts.summary.length / perRow) * 34 + 12;
  }

  autoTable(doc, {
    head: [columns.map(c => c.header)],
    body: rows.map(r => columns.map(c => String(cellValue(r, c)))),
    startY: y,
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [16, 122, 110], textColor: 255 },
    alternateRowStyles: { fillColor: [240, 247, 246] },
    margin: { left: 40, right: 40 },
  });

  const pageCount = (doc as unknown as { getNumberOfPages: () => number }).getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(140, 140, 140);
    doc.text(
      `UMS Biometrics · Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 16,
      { align: 'center' },
    );
  }

  doc.save(`${slug(filename)}.pdf`);
}

/* ---------- download helper ---------- */

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
