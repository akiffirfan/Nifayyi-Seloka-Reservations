// FE-276: builds the kitchen and bar "PRE ORDER" sheet as a real .xlsx in the restaurant's own layout (orange
// station rows, bordered table, RM amounts, the sign-off block, fitted to one portrait page): Calibri 20, table header
// Calibri 22 bold, the reference file's column widths and row heights. FE-321 (Ms Azren,
// 27 Nov 2026: tidy it up, remove Sheet2): one sheet only, prices written in (no lookup), no text squeezed. Amounts are
// written as formulas, like the original, so staff can still change a quantity in Excel and the totals follow.
// exceljs is loaded only when someone downloads, so the staff page stays light.
import { chargeRates } from '../visit.ts';
import { sheetDate, sheetTime, linesByCategory, fileDate, safeFileName } from './documents.ts';
import type { DocumentDetails } from './documents.ts';
import type { StaffPreorder } from './staff-logic.ts';
import { phoneDisplay } from './format.ts';

const RM = '_-"RM"* #,##0.00_-;\\-"RM"* #,##0.00_-;_-"RM"* "-"??_-;_-@_-';
const ORANGE = 'FFFFC000';

export async function downloadPreorderSheet(preorder: StaffPreorder, details: DocumentDetails) {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  const ws = book.addWorksheet('Sheet1', {
    pageSetup: { orientation: 'portrait', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = [8.8, 62.2, 65.8, 15.5, 26.2, 26.2, 8.8].map(width => ({ width })); // the reference file's widths
  const font = (bold = false, italic = false, size = 20) => ({ name: 'Calibri', size, bold, italic });
  const thin = { style: 'thin' as const };
  const box = { left: thin, right: thin, top: thin, bottom: thin };
  const put = (ref: string, value: unknown, opts: { bold?: boolean; italic?: boolean; size?: number; align?: 'left' | 'center' | 'right'; border?: boolean; fmt?: string; fill?: string } = {}) => {
    const cell = ws.getCell(ref);
    cell.value = value as never;
    cell.font = font(opts.bold, opts.italic, opts.size);
    cell.alignment = { horizontal: opts.align ?? 'left', vertical: 'middle', wrapText: true };
    if (opts.border) cell.border = box;
    if (opts.fmt) cell.numFmt = opts.fmt;
    if (opts.fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: opts.fill } };
  };
  const height = (row: number, h: number) => { ws.getRow(row).height = h; };

  // Header lines (rows 2 to 9), as in the restaurant's sheet
  put('B2', 'PRE ORDER', { bold: true, size: 20 });
  put('B3', `Name: ${preorder.contactName.toUpperCase()}`);
  put('B4', `PIC: ${preorder.contactName.toUpperCase()}`);
  put('B5', `Date: ${sheetDate(preorder.visitDate)}`);
  put('B6', `Time: ${sheetTime(preorder.arrivalTime)}`);
  put('B7', `Number Of Pax: ${preorder.guestCount} PAX`);
  put('B8', `Phone Number: ${phoneDisplay(preorder.contactPhone)}`);
  put('B9', `Venue : ${details.venue}`);
  put('E9', `Pro No: ${details.preorderNo}`, { align: 'right' });
  ws.mergeCells('E9:F9');
  // FE-321: each header line spans the row, so a long date or venue stays on one line at the normal size.
  for (let r = 2; r <= 8; r++) ws.mergeCells(`B${r}:F${r}`);
  ws.mergeCells('B9:D9');
  height(2, 30);
  for (let row = 3; row <= 9; row++) height(row, 30);

  // Table header
  let row = 11;
  put(`B${row}`, 'Menu', { bold: true, size: 22, border: true });
  ws.mergeCells(`B${row}:C${row}`);
  put(`D${row}`, 'Pax', { bold: true, size: 22, border: true, align: 'center' });
  put(`E${row}`, 'Price', { bold: true, size: 22, border: true, align: 'center' });
  put(`F${row}`, 'Subtotal', { bold: true, size: 22, border: true, align: 'center' });
  height(row, 42.5);
  const first = row + 1;

  for (const group of linesByCategory(preorder)) {
    row++;
    put(`B${row}`, group.category, { bold: true, border: true, fill: ORANGE });
    ws.mergeCells(`B${row}:C${row}`);
    for (const col of ['D', 'E', 'F']) put(`${col}${row}`, null, { border: true, fill: ORANGE });
    height(row, 30);
    for (const line of group.lines) {
      row++;
      // FE-278: a dish with choices or a note keeps them in C beside its name, so the kitchen sees them on one line
      // (sets such as Kongsi Jimat Bersama). FE-321 (user): any other dish spans B:C, as in the reference file.
      const extra = [...line.selectionSummary.map(choice => `- ${choice.trim()}`), ...(line.note ? [`Note: ${line.note}`] : [])];
      put(`B${row}`, line.itemName, { border: true });
      if (extra.length) put(`C${row}`, extra.join('\n'), { border: true });
      else { put(`C${row}`, null, { border: true }); ws.mergeCells(`B${row}:C${row}`); }
      put(`D${row}`, line.quantity, { border: true, align: 'center' });
      // The booked unit price, written in (FE-321: no lookup sheet), so the totals always match the request.
      put(`E${row}`, line.unitPriceSen / 100, { border: true, align: 'center', fmt: RM });
      put(`F${row}`, { formula: `D${row}*E${row}`, result: line.lineTotalSen / 100 }, { border: true, align: 'center', fmt: RM });
      // Enough height for every wrapped line: at Calibri 20, column B holds about 34 characters, C about 36.
      const lines = Math.max(Math.ceil(line.itemName.length / (extra.length ? 34 : 70)), extra.reduce((sum, text) => sum + Math.max(1, Math.ceil(text.length / 36)), 0));
      height(row, Math.max(30, lines * 27 + 4));
    }
  }
  for (const extraLine of preorder.extras) {
    row++;
    put(`B${row}`, extraLine.extraName, { border: true });
    ws.mergeCells(`B${row}:C${row}`);
    put(`D${row}`, extraLine.quantity, { border: true, align: 'center' });
    put(`E${row}`, extraLine.unitPriceSen / 100, { border: true, align: 'center', fmt: RM });
    put(`F${row}`, { formula: `D${row}*E${row}`, result: extraLine.lineTotalSen / 100 }, { border: true, align: 'center', fmt: RM });
    height(row, 30);
  }
  const last = row;

  // Totals: Sub Total, Service, SST (rates by outlet: Seloka 0% SST, user 30 Nov 2026),
  const rates = chargeRates(preorder.outletId);
  // Total, rounding to 5 sen, Grand Total
  const sub = ++row;
  put(`E${sub}`, 'Sub Total', { bold: true, border: true, align: 'right' });
  put(`F${sub}`, { formula: `SUM(F${first}:F${last})`, result: (preorder.subtotalSen + preorder.extrasSen) / 100 }, { border: true, align: 'center', fmt: RM });
  const service = ++row;
  put(`D${service}`, 'Service', { bold: true, border: true });
  put(`E${service}`, rates.serviceCharge / 100, { bold: true, border: true, fmt: '0%' });
  put(`F${service}`, { formula: `ROUND(F${sub}*E${service},2)`, result: preorder.serviceChargeSen / 100 }, { border: true, align: 'center', fmt: RM });
  const sst = ++row;
  put(`D${sst}`, 'SST', { bold: true, border: true });
  put(`E${sst}`, rates.sst / 100, { bold: true, border: true, fmt: '0%' });
  put(`F${sst}`, { formula: `ROUND(F${sub}*E${sst},2)`, result: preorder.sstSen / 100 }, { border: true, align: 'center', fmt: RM });
  const total = ++row;
  put(`E${total}`, 'Total', { bold: true, border: true, align: 'right' });
  put(`F${total}`, { formula: `F${sub}+F${service}+F${sst}`, result: preorder.totalSen / 100 }, { border: true, align: 'center', fmt: RM });
  // The original rounded the subtotal and left it out of the grand total; here the total is rounded and counted.
  // Every formula also carries its worked-out number: Excel's Protected View (downloaded files),
  // phone viewers and previews show that saved number without recalculating, so a formula
  // without one shows as a blank cell. Rounding is to the nearest 5 sen, like the formula.
  const grandSen = Math.round(preorder.totalSen / 5) * 5;
  const rounding = ++row;
  put(`D${rounding}`, 'Rounding Adj.', { bold: true, border: true, align: 'right' });
  ws.mergeCells(`D${rounding}:E${rounding}`);
  put(`F${rounding}`, { formula: `ROUND(F${total}*20,0)/20-F${total}`, result: (grandSen - preorder.totalSen) / 100 }, { border: true, align: 'center', fmt: RM });
  const grand = ++row;
  put(`D${grand}`, 'GRAND TOTAL', { bold: true, border: true, align: 'right' });
  ws.mergeCells(`D${grand}:E${grand}`);
  put(`F${grand}`, { formula: `F${total}+F${rounding}`, result: grandSen / 100 }, { bold: true, border: true, align: 'center', fmt: RM });
  for (let r = sub; r <= grand; r++) height(r, 30);

  if (preorder.notes.trim()) {
    row += 2;
    put(`B${row}`, `Notes: ${preorder.notes.trim()}`);
    ws.mergeCells(`B${row}:F${row}`);
    height(row, Math.max(30, Math.ceil(preorder.notes.length / 90) * 27));
  }

  // Sign-off block laid out as the reference file (FE-321, user: always the same size): "Prepared by" over two rows,
  // one signature box per department over three rows, the Bar boxes span D:F, then NAME, Position and Date. Every
  // row has the same fixed height and nothing wraps; a long name or position shrinks to fit its box instead.
  const sign = row + 4;
  const cellIn = (ref: string, value: unknown, bold = false) => {
    put(ref, value, { bold, border: true });
    ws.getCell(ref).alignment = { horizontal: 'left', vertical: 'middle', wrapText: false, shrinkToFit: true };
  };
  for (let r = sign; r <= sign + 7; r++) {
    for (const col of ['B', 'C', 'D', 'E', 'F']) cellIn(`${col}${r}`, null);
    height(r, 30);
  }
  cellIn(`B${sign}`, 'Prepared by :');
  ws.mergeCells(`B${sign}:B${sign + 1}`);
  cellIn(`C${sign}`, 'Receive by :');
  ws.mergeCells(`C${sign}:F${sign}`);
  cellIn(`C${sign + 1}`, 'Kitchen Department', true);
  cellIn(`D${sign + 1}`, 'Bar Department', true);
  ws.mergeCells(`D${sign + 1}:F${sign + 1}`);
  ws.mergeCells(`B${sign + 2}:B${sign + 4}`);
  ws.mergeCells(`C${sign + 2}:C${sign + 4}`);
  ws.mergeCells(`D${sign + 2}:F${sign + 4}`);
  for (const [offset, label, value] of [[5, 'NAME    : ', details.preparedBy.toUpperCase()], [6, 'Position : ', details.position], [7, 'Date       : ', '']] as const) {
    const r = sign + offset;
    cellIn(`B${r}`, `${label}${value}`, true);
    cellIn(`C${r}`, label, true);
    cellIn(`D${r}`, label, true);
    ws.mergeCells(`D${r}:F${r}`);
  }
  ws.pageSetup.printArea = `A1:F${sign + 8}`;

  const buffer = await book.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const name = safeFileName(`PREORDER ${details.preorderNo.replace(/^PRO\s*/i, '')} ${preorder.contactName.toUpperCase()} ${fileDate(preorder.visitDate)}.xlsx`);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return name;
}
