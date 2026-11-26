// FE-276: builds the kitchen and bar "PRE ORDER" sheet as a real .xlsx in the restaurant's own layout (Calibri 22,
// orange station rows, bordered table, RM amounts, the sign-off block, fitted to one portrait page). Amounts are
// written as formulas, like the original, so staff can still change a quantity in Excel and the totals follow.
// exceljs is loaded only when someone downloads, so the staff page stays light.
import { sheetDate, sheetTime, linesByCategory, fileDate, priceList, safeFileName } from './documents.ts';
import type { DocumentDetails } from './documents.ts';
import type { StaffPreorder } from './staff-logic.ts';
import { phoneDisplay } from './format.ts';

const RM = '_-"RM"* #,##0.00_-;\\-"RM"* #,##0.00_-;_-"RM"* "-"??_-;_-@_-';
const ORANGE = 'FFFFC000';

export async function downloadPreorderSheet(preorder: StaffPreorder, details: DocumentDetails) {
  const { default: ExcelJS } = await import('exceljs');
  const prices = new Map(priceList(preorder.outletId).map(item => [item.name, item.priceSen]));
  const book = new ExcelJS.Workbook();
  const ws = book.addWorksheet('Sheet1', {
    pageSetup: { orientation: 'portrait', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = [8.8, 62.2, 65.8, 15.5, 26.2, 26.2, 8.8].map(width => ({ width }));
  const font = (bold = false, italic = false) => ({ name: 'Calibri', size: 22, bold, italic });
  const thin = { style: 'thin' as const };
  const box = { left: thin, right: thin, top: thin, bottom: thin };
  const put = (ref: string, value: unknown, opts: { bold?: boolean; italic?: boolean; align?: 'left' | 'center' | 'right'; border?: boolean; fmt?: string; fill?: string } = {}) => {
    const cell = ws.getCell(ref);
    cell.value = value as never;
    cell.font = font(opts.bold, opts.italic);
    cell.alignment = { horizontal: opts.align ?? 'left', vertical: 'middle', wrapText: true };
    if (opts.border) cell.border = box;
    if (opts.fmt) cell.numFmt = opts.fmt;
    if (opts.fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: opts.fill } };
  };
  const height = (row: number, h: number) => { ws.getRow(row).height = h; };

  // Header lines (rows 2 to 9), as in the restaurant's sheet
  put('B2', 'PRE ORDER', { bold: true });
  put('B3', `Name: ${preorder.contactName.toUpperCase()}`);
  put('B4', `PIC: ${preorder.contactName.toUpperCase()}`);
  put('B5', `Date: ${sheetDate(preorder.visitDate)}`);
  put('B6', `Time: ${sheetTime(preorder.arrivalTime)}`);
  put('B7', `Number Of Pax: ${preorder.guestCount} PAX`);
  put('B8', `Phone Number: ${phoneDisplay(preorder.contactPhone)}`);
  put('B9', `Venue : ${details.venue}`);
  put('E9', `Pro No: ${details.preorderNo}`, { align: 'right' });
  ws.mergeCells('E9:F9');
  for (let row = 2; row <= 9; row++) height(row, 28.5);

  // Table header
  let row = 11;
  put(`B${row}`, 'Menu', { bold: true, border: true });
  ws.mergeCells(`B${row}:C${row}`);
  put(`D${row}`, 'Pax', { bold: true, border: true, align: 'center' });
  put(`E${row}`, 'Price', { bold: true, border: true, align: 'center' });
  put(`F${row}`, 'Subtotal', { bold: true, border: true, align: 'center' });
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
      // FE-278: the dish name alone in B, so Sheet1 can look its price up in Sheet2 by name like the original;
      // choices and the line's note go in C beside it, so the kitchen still sees them on the same line.
      const extra = [...line.selectionSummary.map(choice => `- ${choice.trim()}`), ...(line.note ? [`Note: ${line.note}`] : [])];
      put(`B${row}`, line.itemName, { border: true });
      put(`C${row}`, extra.join('\n') || null, { border: true });
      put(`D${row}`, line.quantity, { border: true, align: 'center' });
      // The original looks every price up (VLOOKUP into Table1). That is kept when the list price is the booked price;
      // a set priced by its choices keeps the booked price, so the totals always match the request.
      const listed = prices.get(line.itemName);
      put(`E${row}`, listed === line.unitPriceSen
        // Points at Sheet2's cells, not the name "Table1": Excel showed #NAME? for that name in files made here.
        ? { formula: `VLOOKUP(B${row},Sheet2!$B$11:$C$${10 + priceList(preorder.outletId).length},2,FALSE)`, result: line.unitPriceSen / 100 }
        : line.unitPriceSen / 100, { border: true, align: 'center', fmt: RM });
      put(`F${row}`, { formula: `D${row}*E${row}`, result: line.lineTotalSen / 100 }, { border: true, align: 'center', fmt: RM });
      height(row, 30 + extra.length * 28);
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

  // Totals: Sub Total, Service 6%, SST 6%, Total, rounding to 5 sen, Grand Total
  const sub = ++row;
  put(`E${sub}`, 'Sub Total', { bold: true, border: true, align: 'right' });
  put(`F${sub}`, { formula: `SUM(F${first}:F${last})`, result: (preorder.subtotalSen + preorder.extrasSen) / 100 }, { border: true, align: 'center', fmt: RM });
  const service = ++row;
  put(`D${service}`, 'Service', { bold: true, border: true });
  put(`E${service}`, 0.06, { bold: true, border: true, fmt: '0%' });
  put(`F${service}`, { formula: `ROUND(F${sub}*E${service},2)`, result: preorder.serviceChargeSen / 100 }, { border: true, align: 'center', fmt: RM });
  const sst = ++row;
  put(`D${sst}`, 'SST', { bold: true, border: true });
  put(`E${sst}`, 0.06, { bold: true, border: true, fmt: '0%' });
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
    height(row, Math.max(30, Math.ceil(preorder.notes.length / 90) * 28));
  }

  // Sign-off block, as on the restaurant's sheet
  const sign = row + 4;
  put(`B${sign}`, 'Prepared by :', { border: true });
  put(`C${sign}`, 'Receive by :', { border: true });
  ws.mergeCells(`C${sign}:F${sign}`);
  put(`C${sign + 1}`, 'Kitchen Department', { bold: true, border: true });
  put(`D${sign + 1}`, 'Bar Department', { bold: true, border: true });
  ws.mergeCells(`D${sign + 1}:F${sign + 1}`);
  put(`B${sign + 1}`, null, { border: true });
  for (const [offset, label, value] of [[5, 'NAME    : ', details.preparedBy.toUpperCase()], [6, 'Position : ', details.position], [7, 'Date       : ', '']] as const) {
    const r = sign + offset;
    put(`B${r}`, `${label}${value}`, { bold: true, border: true });
    put(`C${r}`, label, { bold: true, border: true });
    put(`D${r}`, label, { bold: true, border: true });
    ws.mergeCells(`D${r}:F${r}`);
  }
  for (let r = sign + 2; r <= sign + 4; r++) for (const col of ['B', 'C', 'D', 'E', 'F']) ws.getCell(`${col}${r}`).border = { left: thin, right: thin };
  ws.pageSetup.printArea = `A1:F${sign + 8}`;

  // Sheet2: the outlet's price list as the Excel table "Table1" (B10 header, Calibri 20; rows Calibri 16), which
  // Sheet1's Price column looks up, as in the restaurant's own file.
  const list = book.addWorksheet('Sheet2');
  list.getColumn(2).width = 82.8;
  list.getColumn(3).width = 20.8;
  const listRows = priceList(preorder.outletId);
  list.addTable({
    name: 'Table1', ref: 'B10', headerRow: true, style: { theme: 'TableStyleMedium2', showRowStripes: true },
    columns: [{ name: 'MENU' }, { name: 'PRICE' }],
    rows: listRows.map(item => [item.name, item.priceSen / 100]),
  });
  for (const col of ['B', 'C']) {
    const header = list.getCell(`${col}10`);
    header.font = { name: 'Calibri', size: 20 };
    header.alignment = { horizontal: 'center' };
  }
  listRows.forEach((_, index) => {
    list.getCell(`B${11 + index}`).font = { name: 'Calibri', size: 16 };
    const price = list.getCell(`C${11 + index}`);
    price.font = { name: 'Calibri', size: 16 };
    price.numFmt = RM;
  });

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
