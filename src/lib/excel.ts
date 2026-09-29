import * as XLSX from 'xlsx';

export function downloadXlsx(filename: string, sheetName: string, rows: Record<string, string>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = Object.keys(rows[0] || { a: '' }).map(() => ({ wch: 32 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

/** Reads names from the first column of an .xlsx/.xls/.csv file (skips a "Name" header). */
export async function readNamesFromFile(file: File): Promise<string[]> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });
  const names = rows
    .map(r => String(r?.[0] ?? '').trim())
    .filter(n => n && n.length <= 100 && !/^(name|names|employee|employee name)$/i.test(n));
  return Array.from(new Set(names));
}
