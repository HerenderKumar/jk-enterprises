import { jsPDF } from 'jspdf';
import regular from './fonts/Inter-Regular.ttf';
import semiBold from './fonts/Inter-SemiBold.ttf';
import dejaVu from './fonts/DejaVuSans.ttf';
import dejaVuBold from './fonts/DejaVuSans-Bold.ttf';
import logoStacked from './quotation/logo-stacked.svg';
import signature from './quotation/signature.svg';
import { drawSvg, drawPlan } from './quotation-pdf.js';
import { BILL_TYPES, HOME_STATE, billTotals, amountInWords, money, quantityText, stateName, quoteRooms, extraMachines, extrasTotals } from '../dist/bill-maths.js';

export { BILL_TYPES };

const JK = {
  address: ['2792, Basement, Sector 15,', 'Sonepat, Haryana 131001'],
  phone: '+91 95182 94533', email: 'jkcoldstorage.snpt@gmail.com', gstin: '06CPBPC2854J1Z2'
};

// Page measurements are millimetres on A4. Every section is a bordered box
// between L and R; BOTTOM is the lowest a box may reach.
const L = 14, R = 196, W = R - L, TOP = 12, BOTTOM = 284;
// Colours follow the owner's sample bill: royal blue for the title, table heads and
// grand total, near-black text and grey rules.
const BLUE = '#2f64d8', INK = '#1f1f1f', MUTED = '#5c5c5c', BORDER = '#555555', SHADE = '#eceef3';
const PLAN_COLORS = { fill: '#edf2fd', line: BLUE, guide: '#8c8c8c' };
const lineHeight = size => size * .3528 * 1.32;

function write(doc, text, x, y, { size = 8.6, font = 'Inter', bold = false, color = INK, align = 'left' } = {}) {
  doc.setFont(font, bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
  doc.text(String(text), x, y, { align });
}

// Splits text into lines that fit the width; keeps the user's own line breaks.
function wrap(doc, text, width, { size = 8.6, bold = false } = {}) {
  if (text === undefined || text === null || String(text).trim() === '') return [];
  doc.setFont('Inter', bold ? 'bold' : 'normal').setFontSize(size);
  return String(text).trim().split(/\r?\n/).flatMap(part => doc.splitTextToSize(part.trim(), width));
}

const stroke = doc => doc.setDrawColor(BORDER).setLineWidth(.3);
const box = (doc, y, h) => stroke(doc).rect(L, y, W, h, 'S');
const vline = (doc, x, y1, y2) => stroke(doc).line(x, y1, x, y2);
const hline = (doc, y, x1 = L, x2 = R) => stroke(doc).line(x1, y, x2, y);

// Outline icons copied from the sample bill: a mobile phone with a dot for its button,
// and an envelope. Sizes and gaps are millimetres per point of the text size they sit
// beside; each is centred on the middle of that text's capital letters.
const ICON = { phone: { w: .3, h: .47, gap: .33 }, email: { w: .5, h: .346, gap: .195 } };
const iconWidth = (icon, size) => (ICON[icon].w + ICON[icon].gap) * size;

function drawIcon(doc, icon, x, baseline, size) {
  const w = ICON[icon].w * size, h = ICON[icon].h * size;
  const top = baseline - size * .3528 * .73 / 2 - h / 2;
  doc.setDrawColor(INK).setLineWidth(.2);
  if (icon === 'phone') {
    doc.roundedRect(x, top, w, h, w * .2, w * .2, 'S');
    doc.setFillColor(INK).circle(x + w / 2, top + h * .85, .17, 'F');
    return;
  }
  doc.roundedRect(x, top, w, h, .2, .2, 'S');
  // The flap, and the two lines from the bottom corners up to it.
  doc.line(x, top, x + w / 2, top + h * .56).line(x + w / 2, top + h * .56, x + w, top);
  doc.line(x, top + h, x + w * .4, top + h * .45).line(x + w, top + h, x + w * .6, top + h * .45);
}

// Writes [icon, text] pairs on one line, like the phone and email on the sample bill.
function iconLine(doc, pieces, x, y, { size = 8.6, font = 'Inter', align = 'left' } = {}) {
  const between = size * .476;
  doc.setFont(font, 'normal').setFontSize(size);
  const widths = pieces.map(([icon, text]) => iconWidth(icon, size) + doc.getTextWidth(text));
  const total = widths.reduce((sum, width) => sum + width, 0) + between * (pieces.length - 1);
  let left = align === 'center' ? x - total / 2 : x;
  pieces.forEach(([icon, text], index) => {
    drawIcon(doc, icon, left, y, size);
    write(doc, text, left + iconWidth(icon, size), y, { size, font });
    left += widths[index] + between;
  });
  return total;
}

const formatDate = value => {
  if (!value) return '';
  const [year, month, day] = String(value).slice(0, 10).split('-');
  return day ? `${day}-${month}-${year}` : String(value);
};

// --- Sections. Each takes the top of its box and returns the bottom. ---

const titleCase = word => word.charAt(0) + word.slice(1).toLowerCase();

// The top section copies the owner's sample bill exactly: DejaVu Sans, a stacked logo
// on the left, the name in blue bold over the address, phone and email with their
// icons on one line, "GSTIN:" in bold, and the title in blue bold on the right.
// Sizes and positions (mm, points) were measured from the sample.
const HEADER = { h: 31.5, logoLeft: 4.4, logoWidth: 22.5, centre: 89.7, nameSize: 12.8, size: 8.2, pitch: 4.05, nameGap: 4.5, titleSize: 13.7, titleRight: 3.5, titleBaseline: 17.85 };
// The stacked logo's drawing fills x 20–552.32 and y 20–389.63 of its 572.32-wide box.
const STACKED = { width: 572.32, inkLeft: 20, inkTop: 20, inkWidth: 532.32, inkHeight: 369.63 };

function drawHeader(doc, kind, y) {
  const { h, size } = HEADER;
  box(doc, y, h);
  const scale = HEADER.logoWidth / STACKED.inkWidth;
  const inkTop = y + (h - STACKED.inkHeight * scale) / 2;
  drawSvg(doc, logoStacked, L + HEADER.logoLeft - STACKED.inkLeft * scale, inkTop - STACKED.inkTop * scale, STACKED.width * scale);

  // The title on one line: "Quotation", "Tax Invoice", "Purchase Order", "Delivery Note".
  write(doc, kind.title.map(titleCase).join(' '), R - HEADER.titleRight, y + HEADER.titleBaseline,
    { size: HEADER.titleSize, font: 'DejaVu', bold: true, color: BLUE, align: 'right' });

  const centre = L + HEADER.centre;
  const lines = [...JK.address.map(text => ({ text })), { contact: [['phone', JK.phone], ['email', JK.email]] }, { gstin: JK.gstin }];
  if (kind.taxSplit) lines.push({ text: `State: ${stateName(HOME_STATE)} - ${HOME_STATE}` });
  // The sample has five lines under the name; with fewer, the block moves down to stay centred.
  const nameBaseline = y + 7.3 + (5 - lines.length) * HEADER.pitch / 2;
  write(doc, 'JK ENTERPRISES', centre, nameBaseline, { size: HEADER.nameSize, font: 'DejaVu', bold: true, color: BLUE, align: 'center' });
  lines.forEach((line, index) => {
    const baseline = nameBaseline + HEADER.nameGap + index * HEADER.pitch;
    if (line.contact) iconLine(doc, line.contact, centre, baseline, { size, font: 'DejaVu', align: 'center' });
    else if (line.gstin) {
      // "GSTIN:" bold, the number plain, centred together.
      const label = 'GSTIN: ';
      const labelWidth = doc.setFont('DejaVu', 'bold').setFontSize(size).getTextWidth(label);
      const left = centre - (labelWidth + doc.setFont('DejaVu', 'normal').getTextWidth(line.gstin)) / 2;
      write(doc, label, left, baseline, { size, font: 'DejaVu', bold: true });
      write(doc, line.gstin, left + labelWidth, baseline, { size, font: 'DejaVu' });
    } else write(doc, line.text, centre, baseline, { size, font: 'DejaVu', align: 'center' });
  });
  return y + h;
}

function metaRows(bill, kind, type) {
  const rows = {
    quotation: [['Quotation#', bill.number], ['Date', formatDate(bill.date)], ['Valid until', formatDate(bill.validUntil)]],
    invoice: [['Invoice#', bill.number], ['Invoice date', formatDate(bill.date)], ['Place of supply', `${stateName(bill.party?.state || HOME_STATE)} - ${bill.party?.state || HOME_STATE}`]],
    po: [['PO#', bill.number], ['Date', formatDate(bill.date)], ['Reference no.', bill.reference], ['Shipping method', bill.shipping]],
    delivery: [['Delivery#', bill.number], ['Date', formatDate(bill.date)], ['Ref no.', bill.reference]]
  }[type];
  // Capital labels as on the sample bill: "QUOTATION#", "DATE:".
  return rows.filter(([, value]) => value).map(([label, value]) => [label.toUpperCase() + (label.endsWith('#') ? '' : ':'), value]);
}

function drawParty(doc, bill, kind, type, y) {
  const split = 120, party = bill.party ?? {};
  const state = party.state || HOME_STATE;
  const left = [[kind.partyLabel, { size: 8.4, bold: true }]];
  for (const line of wrap(doc, party.name, split - L - 8, { size: 10.2, bold: true })) left.push([line, { size: 10.2, bold: true }]);
  const plain = text => wrap(doc, text, split - L - 8, { size: 8.4 }).forEach(line => left.push([line, { size: 8.4 }]));
  // The phone and email each follow their icon, as on the sample bill.
  const withIcon = (icon, text) => wrap(doc, text, split - L - 8 - iconWidth(icon, 8.4), { size: 8.4 })
    .forEach((line, index) => left.push([line, { size: 8.4 }, icon, index > 0]));
  plain(party.contact);
  plain(party.address);
  if (party.phone) withIcon('phone', party.phone);
  if (party.email) withIcon('email', party.email);
  if (party.gstin) plain(`GSTIN: ${String(party.gstin).toUpperCase()}`);
  if (kind.taxSplit) plain(`State: ${stateName(state)} - ${state}`);

  // Meta values wrap under themselves, right-aligned.
  const meta = metaRows(bill, kind, type).map(([label, value]) => {
    doc.setFont('Inter', 'bold').setFontSize(8.6);
    const width = R - 4 - (split + 4) - doc.getTextWidth(label) - 4;
    return [label, wrap(doc, value, width, { size: 8.6 })];
  });
  const leftHeight = left.reduce((sum, [, style]) => sum + lineHeight(style.size), 0);
  const metaHeight = meta.reduce((sum, [, values]) => sum + Math.max(1, values.length) * lineHeight(8.6) + 1.6, 0);
  const h = Math.max(30, leftHeight + 7, metaHeight + 7);
  box(doc, y, h);
  vline(doc, split, y, y + h);
  let line = y + 6;
  for (const [text, style, icon, continued] of left) {
    if (icon && !continued) drawIcon(doc, icon, L + 4, line, style.size);
    // A wrapped email's second line stays under the first, past the icon.
    write(doc, text, L + 4 + (icon ? iconWidth(icon, style.size) : 0), line, style);
    line += lineHeight(style.size);
  }
  line = y + 6.4;
  for (const [label, values] of meta) {
    write(doc, label, split + 4, line, { size: 8.6, bold: true });
    values.forEach((value, index) => write(doc, value, R - 4, line + index * lineHeight(8.6), { size: 8.6, align: 'right' }));
    line += Math.max(1, values.length) * lineHeight(8.6) + 1.6;
  }
  return y + h;
}

// --- Rooms: the same details and drawing as the customer quotation. ---

const roomSize = room => `${room.length} × ${room.breadth} × ${room.height} ft`;

function roomFacts(quote) {
  const { rooms } = quote;
  const single = rooms.length === 1;
  const sameSize = rooms.every(room => roomSize(room) === roomSize(rooms[0]));
  const facts = [['Rooms', String(rooms.length)]];
  if (sameSize) facts.push([single ? 'Size' : 'Size of each', roomSize(rooms[0])]);
  if (!single) facts.push(['Layout', quote.layout === 'connected' ? 'Shared walls' : 'Separate rooms']);
  facts.push(['Panels', `${quote.thickness} mm`], ['Floor slab', quote.slab ? 'Yes' : 'No']);
  const listed = !sameSize && rooms.length <= 4;
  if (listed) rooms.forEach((room, index) => facts.push([`Room ${index + 1}`, roomSize(room)]));
  if (!sameSize && !listed) facts.push(['Room sizes', 'See room list']);
  return { facts, roomList: !sameSize && !listed };
}

function drawRooms(doc, quote, facts, y) {
  const split = 86, h = Math.max(57, facts.length * 5.4 + 14);
  box(doc, y, h);
  vline(doc, split, y, y + h);
  write(doc, 'ROOM DETAILS', L + 4, y + 6.4, { size: 8.4, bold: true });
  facts.forEach(([label, value], index) => {
    write(doc, label, L + 4, y + 13 + index * 5.4, { size: 8.4, color: MUTED });
    write(doc, value, split - 4, y + 13 + index * 5.4, { size: 8.4, bold: true, align: 'right' });
  });
  write(doc, 'ROOM LAYOUT, FROM ABOVE', split + 4, y + 6.4, { size: 8.4, bold: true });
  drawPlan(doc, quote, split + 4, y + 11, PLAN_COLORS);
  return y + h;
}

// Rooms of different sizes beyond four get a table of their own.
const ROOM_LIST_COLUMNS = [
  { label: ['ROOM'], width: 22, align: 'center', cell: (room, figures, number) => [[String(number), {}]] },
  { label: ['LENGTH'], width: 38, align: 'right', cell: room => [[`${room.length} ft`, {}]] },
  { label: ['BREADTH'], width: 38, align: 'right', cell: room => [[`${room.breadth} ft`, {}]] },
  { label: ['HEIGHT'], width: 38, align: 'right', cell: room => [[`${room.height} ft`, {}]] },
  { label: ['MACHINES'], width: 46, align: 'right', cell: room => [[`${room.machine.count} × ${room.machine.tons} ton`, {}]] }
];

function drawIntro(doc, kind, y) {
  const intro = wrap(doc, kind.intro, W - 8);
  const h = 11 + intro.length * lineHeight(8.6);
  box(doc, y, h);
  write(doc, 'Dear Sir/Madam,', L + 4, y + 6);
  intro.forEach((line, index) => write(doc, line, L + 4, y + 11.4 + index * lineHeight(8.6)));
  return y + h;
}

// --- The item table. ---

const small = { size: 7.6, color: MUTED };
const percent = rate => `${(Number(rate) || 0).toFixed(2)}%`;

// hsn: whether the bill prints an HSN/SAC column.
export function tableColumns(type, totals, hsn) {
  const index = { label: ['#'], width: 8, align: 'center', cell: (item, row, number) => [[String(number), {}]] };
  const description = width => ({
    label: ['DESCRIPTION'], width, cell: (item, row, number, doc) => [
      ...wrap(doc, item.name || 'Item', width - 5, { size: 8.8, bold: true }).map(text => [text, { size: 8.8, bold: true }]),
      ...wrap(doc, item.description, width - 5, { size: 7.8 }).map(text => [text, { size: 7.8, color: MUTED }])
    ]
  });
  const code = width => ({ label: ['HSN/SAC'], width, align: 'center', cell: item => [[String(item.hsn ?? '').trim(), {}]] });
  // With the HSN/SAC column, the description gives up the room for it.
  const pick = (withCode, without) => (hsn ? withCode : without);
  const quantity = width => ({ label: ['QTY'], width, align: 'right', cell: item => [[quantityText(item.quantity), {}], [item.unit || '', small]] });
  const price = width => ({ label: ['PRICE'], width, align: 'right', cell: item => [[money(Math.round((Number(item.price) || 0) * 100)), {}]] });
  const tax = (label, key, rate, width) => ({ label: [label], width, align: 'right', cell: (item, row) => [[money(row[key]), {}], [percent(rate(item)), small]] });
  const total = (width, key = 'total') => ({ label: ['TOTAL'], width, align: 'right', cell: (item, row) => [[money(row[key]), {}]] });

  if (type === 'invoice') {
    const taxable = width => ({ label: ['TAXABLE', 'AMOUNT'], width, align: 'right', cell: (item, row) => [[money(row.amount), {}]] });
    return totals.interstate
      ? pick([index, description(44), code(16), quantity(14), price(22), taxable(26), tax('IGST', 'igst', item => item.gst, 24), total(28)],
        [index, description(60), quantity(14), price(22), taxable(26), tax('IGST', 'igst', item => item.gst, 24), total(28)])
      : pick([{ ...index, width: 6 }, description(37), code(16), quantity(12), price(20), taxable(24),
        tax('CGST', 'cgst', item => item.gst / 2, 21), tax('SGST', 'sgst', item => item.gst / 2, 21), total(25)],
      [{ ...index, width: 7 }, description(51), quantity(13), price(20), taxable(24),
        tax('CGST', 'cgst', item => item.gst / 2, 21), tax('SGST', 'sgst', item => item.gst / 2, 21), total(25)]);
  }
  if (type === 'delivery') return pick([index, description(118), code(28), quantity(28)], [index, description(146), quantity(28)]);
  if (BILL_TYPES[type].photos) {
    // Like the photo: the row total is before GST; GST is added in the totals.
    const image = width => ({ label: ['PRODUCT IMAGE'], width, align: 'center', image: true, cell: () => [] });
    return pick([index, description(52), image(32), code(18), quantity(16), price(26), total(30, 'amount')],
      [index, description(66), image(36), quantity(16), price(26), total(30, 'amount')]);
  }
  return pick([index, description(58), code(18), quantity(16), price(24), tax('GST', 'gst', item => item.gst, 28), total(30)],
    [index, description(76), quantity(16), price(24), tax('GST', 'gst', item => item.gst, 28), total(30)]);
}

// Tax invoices and delivery notes print HSN/SAC unless the bill says otherwise.
export const showsHsn = (bill, type) => bill.hsn ?? (type === 'invoice' || type === 'delivery');

function placeColumns(columns) {
  let x = L;
  return columns.map(column => { const placed = { ...column, x }; x += column.width; return placed; });
}

const textX = column => column.align === 'right' ? column.x + column.width - 2.5 : column.align === 'center' ? column.x + column.width / 2 : column.x + 2.5;

function drawTableHead(doc, columns, y) {
  const h = 9;
  doc.setFillColor(BLUE).rect(L, y, W, h, 'F');
  box(doc, y, h);
  for (const column of columns) {
    // White lines between the head cells, as on the sample bill.
    if (column.x > L) { doc.setDrawColor('#ffffff').setLineWidth(.3).line(column.x, y + .15, column.x, y + h - .15); }
    const top = y + h / 2 + 1.1 - (column.label.length - 1) * 3 / 2;
    column.label.forEach((text, index) => write(doc, text, textX(column), top + index * 3, { size: fitSize(doc, text, 7.6, true, column.width - 4), bold: true, color: '#ffffff', align: column.align || 'left' }));
  }
  return y + h;
}

function imageFit(doc, data, maxWidth, maxHeight) {
  try {
    const { width, height } = doc.getImageProperties(data);
    const scale = Math.min(maxWidth / width, maxHeight / height);
    return { width: width * scale, height: height * scale };
  } catch { return null; }
}

const imageFormat = data => /^data:image\/png/i.test(data) ? 'PNG' : 'JPEG';

function fitSize(doc, text, size, bold, width) {
  doc.setFont('Inter', bold ? 'bold' : 'normal');
  while (size > 6.4 && doc.setFontSize(size).getTextWidth(String(text)) > width) size -= .2;
  return size;
}

function rowLayout(doc, columns, item, row, number, minimum = 11) {
  const cells = columns.map(column => column.cell(item, row, number, doc));
  const textHeight = Math.max(...cells.map(lines => lines.reduce((sum, [, style]) => sum + lineHeight(style.size ?? 8.6), 0)));
  const hasImageColumn = columns.some(column => column.image);
  return { cells, h: Math.max(hasImageColumn ? 30 : minimum, textHeight + 5.2) };
}

function drawRow(doc, columns, layout, item, y) {
  const { cells, h } = layout;
  box(doc, y, h);
  columns.forEach((column, index) => {
    if (column.x > L) vline(doc, column.x, y, y + h);
    let line = y + 5.4;
    for (const [text, style] of cells[index]) {
      // Long amounts shrink to fit their column instead of running over its border.
      const size = fitSize(doc, text, style.size ?? 8.6, style.bold, column.width - 4.6);
      write(doc, text, textX(column), line, { ...style, size, align: column.align || 'left' });
      line += lineHeight(style.size ?? 8.6);
    }
    if (column.image && item.image) {
      const fit = imageFit(doc, item.image, column.width - 5, h - 5);
      if (fit) doc.addImage(item.image, imageFormat(item.image), column.x + (column.width - fit.width) / 2, y + (h - fit.height) / 2, fit.width, fit.height);
    }
  });
  return y + h;
}

// --- Totals, notes, terms and signature. ---

// "GST @ 18% ON PANELS" when only the room panels (and slab) are taxed, as in the
// customer quotation; otherwise just "GST".
function gstLabel(bill, totals) {
  const taxed = bill.items.filter((item, index) => totals.rows[index].gst > 0);
  if (!taxed.length || !taxed.every(item => item.roomKey === 'panels' || item.roomKey === 'slab')) return 'GST';
  const rates = new Set(taxed.map(item => Number(item.gst)));
  if (rates.size !== 1) return 'GST';
  return `GST @ ${[...rates][0]}% ON PANELS${taxed.some(item => item.roomKey === 'slab') ? ' & SLAB' : ''}`;
}

function totalRows(bill, totals, kind) {
  const rows = [];
  if (kind.taxSplit) {
    rows.push(['TAXABLE AMOUNT', totals.taxable]);
    if (totals.interstate) rows.push(['IGST', totals.igst]);
    else rows.push(['CGST', totals.cgst], ['SGST', totals.sgst]);
  } else {
    rows.push(['SUB TOTAL', totals.subtotal, 'shade']);
    if (totals.discount) rows.push([`DISCOUNT (${totals.discountRate.toFixed(2)}%)`, -totals.discount]);
    rows.push([gstLabel(bill, totals), totals.gst]);
  }
  if (totals.otherCharges) rows.push(['OTHER CHARGES', totals.otherCharges]);
  if (bill.roundOff) rows.push(['ROUND-OFF', totals.roundOff]);
  rows.push(['GRAND TOTAL', totals.grandTotal, 'grand']);
  return rows;
}

// The totals box widens to the left when a label is long, so labels keep their size.
const VALUE_X = 160;
function totalsLayout(doc, rows, amount) {
  doc.setFont('Inter', 'bold').setFontSize(8.4);
  const split = Math.min(118, VALUE_X - 6 - Math.max(...rows.map(([label]) => doc.getTextWidth(label))));
  const words = wrap(doc, amountInWords(amount), split - L - 8, { size: 8.4 });
  return { split, words, rows, h: Math.max(rows.length * 7, words.length * lineHeight(8.4) + 13) };
}

const totalsHeight = (doc, bill, totals, kind) => totalsLayout(doc, totalRows(bill, totals, kind), totals.grandTotal);

function drawTotals(doc, layout, y) {
  const { words, rows, h, split } = layout;
  const valueX = VALUE_X, rowHeight = 7;
  box(doc, y, h);
  vline(doc, split, y, y + h);
  rows.forEach(([label, value, style], index) => {
    const top = y + index * rowHeight;
    if (style === 'grand') doc.setFillColor(BLUE).rect(split, top, R - split, rowHeight, 'F');
    if (style === 'shade') doc.setFillColor(SHADE).rect(split, top, R - split, rowHeight, 'F');
    hline(doc, top + rowHeight, split, R);
    vline(doc, valueX, top, top + rowHeight);
    const color = style === 'grand' ? '#ffffff' : INK, bold = Boolean(style);
    write(doc, label, split + 3, top + 4.7, { size: fitSize(doc, label, 8.4, bold, valueX - split - 5), bold, color });
    write(doc, money(value), R - 3, top + 4.7, { size: 8.6, bold, color, align: 'right' });
  });
  const wordsTop = y + h - 4.5 - (words.length - 1) * lineHeight(8.4) - 5;
  write(doc, 'AMOUNT IN WORDS:', L + 4, wordsTop, { size: 8.4, bold: true });
  words.forEach((line, index) => write(doc, line, L + 4, wordsTop + 5 + index * lineHeight(8.4), { size: 8.4 }));
  return y + h;
}

function closingLayout(doc, kind) {
  const lines = wrap(doc, kind.closing, W - 8).map(text => [text, {}]);
  return { lines, h: lines.reduce((sum, [, style]) => sum + lineHeight(style.size ?? 8.6), 0) + 6.5 };
}

function drawClosing(doc, { lines, h }, y) {
  box(doc, y, h);
  let line = y + 5.6;
  for (const [text, style] of lines) { write(doc, text, L + 4, line, { size: 8.6, ...style }); line += lineHeight(style.size ?? 8.6); }
  return y + h;
}

const PAYMENT_FIELDS = [['beneficiary', 'Beneficiary name'], ['account', 'Account number'], ['bank', 'Bank name'], ['branch', 'Branch'], ['ifsc', 'IFSC code']];

function termsLayout(doc, bill, kind) {
  const payment = kind.priced ? PAYMENT_FIELDS.filter(([key]) => bill.payment?.[key]).map(([key, label]) => `${label}: ${bill.payment[key]}`) : [];
  const split = payment.length ? 128 : R;
  const terms = (bill.terms ?? kind.terms).filter(term => String(term).trim())
    .flatMap(term => wrap(doc, term, split - L - 11, { size: 8.4 }).map((text, index) => [text, index === 0]));
  const paymentLines = payment.flatMap(text => wrap(doc, text, R - split - 7, { size: 8.2 }));
  if (!terms.length && !paymentLines.length) return null;
  return { split, terms, paymentLines, h: Math.max(terms.length, paymentLines.length) * lineHeight(8.4) + 11 };
}

function drawTerms(doc, { split, terms, paymentLines, h }, y) {
  box(doc, y, h);
  if (paymentLines.length) vline(doc, split, y, y + h);
  if (terms.length) write(doc, 'TERMS & CONDITIONS:', L + 4, y + 6, { size: 8.4, bold: true });
  terms.forEach(([text, bullet], index) => {
    const line = y + 10.8 + index * lineHeight(8.4);
    if (bullet) doc.setFillColor(INK).circle(L + 5.3, line - 1.05, .45, 'F');
    write(doc, text, L + 7.6, line, { size: 8.4 });
  });
  if (paymentLines.length) write(doc, 'PAYMENT INSTRUCTIONS', split + 4, y + 6, { size: 8.4, bold: true });
  paymentLines.forEach((text, index) => write(doc, text, split + 4, y + 10.8 + index * lineHeight(8.4), { size: 8.2 }));
  return y + h;
}

const SIGNATURE_HEIGHT = 35;

function drawSignature(doc, type, y) {
  const h = SIGNATURE_HEIGHT;
  box(doc, y, h);
  if (type === 'delivery') {
    vline(doc, 105, y, y + h);
    write(doc, 'Received By:', L + 4, y + 7, { size: 8.6, bold: true });
    ['Name:', 'Date:', 'Signature:'].forEach((label, index) => {
      const line = y + 16 + index * 8.4;
      write(doc, label, L + 4, line, { size: 8.6 });
      stroke(doc).line(L + 21, line + .6, 92, line + .6);
    });
  }
  write(doc, 'For, JK ENTERPRISES', R - 4, y + 6.6, { size: 8.8, bold: true, align: 'right' });
  drawSvg(doc, signature, R - 34, y + 8, 22);
  stroke(doc).line(R - 46, y + 28.6, R - 4, y + 28.6);
  write(doc, 'AUTHORISED SIGNATORY', R - 4, y + 32.3, { size: 7.8, bold: true, align: 'right' });
  return y + h;
}

function drawPageNumbers(doc) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    write(doc, `Page ${page} of ${pages}`, R, 290, { size: 7.6, color: MUTED, align: 'right' });
  }
}

// bill: { type, number, date, validUntil, reference, shipping,
//   party: { name, contact, address, phone, email, gstin, state },
//   items: [{ name, description, hsn, quantity, unit, price, gst, image }],
//   hsn: print the HSN/SAC column (default: tax invoice and delivery note only),
//   otherCharges, discount, roundOff, terms: [], payment: { beneficiary, account, bank, branch, ifsc } }
export function createBill(bill) {
  const type = bill.type;
  const kind = BILL_TYPES[type];
  if (!kind) throw new Error(`Unknown bill type: ${type}`);
  const totals = billTotals({ ...bill, state: bill.party?.state });
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  for (const [file, data, family, style] of [['regular.ttf', regular, 'Inter', 'normal'], ['bold.ttf', semiBold, 'Inter', 'bold'],
    ['dejavu.ttf', dejaVu, 'DejaVu', 'normal'], ['dejavu-bold.ttf', dejaVuBold, 'DejaVu', 'bold']]) {
    doc.addFileToVFS(file, data);
    doc.addFont(file, family, style);
  }
  doc.setProperties({ title: `${kind.label} ${bill.number ?? ''}`.trim(), author: 'JK Enterprises' });

  let y = TOP;
  // Starts a new page when the next box would run past the bottom.
  const room = h => { if (y + h > BOTTOM) { doc.addPage(); y = TOP; return true; } return false; };

  y = drawHeader(doc, kind, y);
  y = drawParty(doc, bill, kind, type, y);
  // A table whose head repeats at the top of each new page.
  const table = (columns, entries, figures, minimum) => {
    room(9 + minimum);
    y = drawTableHead(doc, columns, y);
    entries.forEach((entry, index) => {
      const layout = rowLayout(doc, columns, entry, figures?.[index], index + 1, minimum);
      if (room(layout.h)) y = drawTableHead(doc, columns, y);
      y = drawRow(doc, columns, layout, entry, y);
    });
  };

  const quote = kind.rooms && bill.rooms ? quoteRooms(bill.rooms) : null;
  if (quote) {
    const { facts, roomList } = roomFacts(quote);
    y = drawRooms(doc, quote, facts, y);
    if (roomList) table(placeColumns(ROOM_LIST_COLUMNS), quote.rooms, null, 7.5);
  }
  // The greeting stays on the same page as the table head and its first row.
  if (kind.intro) { room(16 + 9 + (kind.photos ? 30 : 11)); y = drawIntro(doc, kind, y); }
  table(placeColumns(tableColumns(type, totals, showsHsn(bill, type))), bill.items, totals.rows, 11);

  if (kind.priced) {
    const layout = totalsHeight(doc, bill, totals, kind);
    room(layout.h);
    y = drawTotals(doc, layout, y);
  }

  // Optional extra machines, as on the customer quotation's extras page.
  const extras = quote && bill.extras ? extraMachines(quote, bill.extras, bill.items) : null;
  if (extras?.items) {
    const figures = extrasTotals(extras, bill.party?.state, totals.grandTotal);
    const note = wrap(doc, 'Optional. These machines are added on top of the quotation above; each is the same size as the machine quoted for its room.', W - 8, { size: 8.2 });
    const headingHeight = 10.5 + note.length * lineHeight(8.2);
    room(headingHeight + 9 + 30);
    box(doc, y, headingHeight);
    write(doc, 'WITH EXTRA MACHINES', L + 4, y + 6.4, { size: 9.4, bold: true, color: BLUE });
    note.forEach((text, index) => write(doc, text, L + 4, y + 11 + index * lineHeight(8.2), { size: 8.2, color: MUTED }));
    y += headingHeight;
    table(placeColumns(tableColumns(type, totals, showsHsn(bill, type))), extras.items, figures.rows, 11);
    const layout = totalsLayout(doc, [['MAIN QUOTATION', totals.grandTotal], ['EXTRA MACHINES', figures.total], ['TOTAL WITH EXTRA MACHINES', figures.withExtras, 'grand']], figures.withExtras);
    room(layout.h);
    y = drawTotals(doc, layout, y);
  }
  if (kind.closing) {
    const layout = closingLayout(doc, kind);
    room(layout.h);
    y = drawClosing(doc, layout, y);
  }
  // Terms and the signature stay together, so the signature never sits alone on a page.
  const terms = termsLayout(doc, bill, kind);
  if (terms) { room(terms.h + SIGNATURE_HEIGHT); y = drawTerms(doc, terms, y); }
  room(SIGNATURE_HEIGHT);
  drawSignature(doc, type, y);
  drawPageNumbers(doc);

  const safe = text => String(text ?? '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '');
  return { name: `JK-Enterprises-${safe(kind.label)}-${safe(bill.number) || 'draft'}.pdf`, doc, totals };
}
