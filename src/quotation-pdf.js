import { jsPDF } from 'jspdf';
import regular from './fonts/Inter-Regular.ttf';
import semiBold from './fonts/Inter-SemiBold.ttf';
import display from './fonts/Oswald-Medium.ttf';
import logo from './quotation/logo.svg';
import signature from './quotation/signature.svg';
import { formatCode } from '../dist/codes.js';

const BUSINESS = {
  contact: ['2792, Basement, Sector 15, Sonepat, Haryana 131001', '+91 95182 94533', 'jkcoldstorage.snpt@gmail.com', 'GSTIN 06CPBPC2854J1Z2'],
  website: 'herenderkumar.github.io/jk-enterprises'
};
const VALID_DAYS = 15;
const NOTES = [
  'This total covers insulated panels and refrigeration machines.',
  'Doors, civil work, electrical supply and transport are quoted separately.',
  'Final price is confirmed after a site visit.'
];

const CODE_NOTE = "Log in at JK Enterprises' website and add this code to see it in your account.";

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function belowHundred(value) {
  if (value < 20) return ONES[value];
  return TENS[Math.floor(value / 10)] + (value % 10 ? `-${ONES[value % 10]}` : '');
}

function words(value) {
  const parts = [];
  for (const [size, unit] of [[10000000, 'crore'], [100000, 'lakh'], [1000, 'thousand'], [100, 'hundred']]) {
    if (value >= size) parts.push(`${words(Math.floor(value / size))} ${unit}`);
    value %= size;
  }
  if (value) parts.push((parts.length ? 'and ' : '') + belowHundred(value));
  return parts.join(' ');
}

export const amountInWords = value => `Rupees ${words(value)} only`;

const rupees = value => `₹${value.toLocaleString('en-IN')}`;
const longDate = date => `${date.getDate()} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][date.getMonth()]} ${date.getFullYear()}`;
const roomSize = room => `${room.length} × ${room.breadth} × ${room.height} ft`;
const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

function roomNames(numbers) {
  if (numbers.length === 1) return `For room ${numbers[0]}`;
  if (numbers.length > 8) return `For ${numbers.length} rooms`;
  return `For rooms ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`;
}

export function quotationContent(quote, now) {
  const { rooms, layout, machines } = quote;
  const two = value => String(value).padStart(2, '0');
  const stamp = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
  const single = rooms.length === 1;
  const sameSize = rooms.every(room => roomSize(room) === roomSize(rooms[0]));
  const shared = !single && layout === 'connected';
  const facts = [['Rooms', String(rooms.length)]];
  if (sameSize) facts.push([single ? 'Size' : 'Size of each', roomSize(rooms[0])]);
  if (!single) facts.push(['Layout', shared ? 'Shared walls' : 'Separate rooms']);
  facts.push(['Panels', `${quote.thickness} mm`]);

  const machineDetail = machine => {
    if (single) return undefined;
    return sameSize ? `${plural(rooms[0].machine.count, 'machine')} for each room` : roomNames(machine.rooms);
  };
  return {
    stamp,
    number: `JK-${stamp}`,
    date: longDate(now),
    validUntil: longDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + VALID_DAYS)),
    facts,
    roomSizes: sameSize ? [] : rooms.map((room, index) => [`Room ${index + 1}`, roomSize(room)]),
    items: [
      {
        name: `Insulated panels, ${quote.thickness} mm`,
        detail: single ? 'Panel area after the door opening' : `Panel area after door openings${shared ? ' and shared walls' : ', no shared walls'}`,
        quantity: `${quote.area.toLocaleString('en-IN')} m²`, rate: `${rupees(quote.rate)} per m²`, amount: rupees(quote.panels)
      },
      ...(quote.slab ? [{
        name: 'Floor slab', detail: single ? 'Floor area of the room' : 'Floor area of all rooms',
        quantity: `${quote.slab.area.toLocaleString('en-IN')} m²`, rate: `${rupees(quote.slab.rate)} per m²`, amount: rupees(quote.slab.amount)
      }] : []),
      ...machines.map(machine => ({
        name: `Refrigeration machine, ${machine.tons} ton`, detail: machineDetail(machine),
        quantity: String(machine.count), rate: `${rupees(machine.price)} each`, amount: rupees(machine.cost)
      }))
    ],
    subtotal: rupees(quote.subtotal),
    gstLabel: quote.slab ? 'GST at 18% on panels and slab' : 'GST at 18% on panels',
    gst: rupees(quote.gst),
    total: rupees(quote.total),
    words: amountInWords(quote.total)
  };
}

// The separate quotation for extra machines, numbered after the main one.
export function extrasContent(quote, extras, now) {
  const main = quotationContent(quote, now);
  const { rooms } = quote;
  const sameSize = rooms.every(room => roomSize(room) === roomSize(rooms[0]));
  const where = numbers => {
    if (sameSize || numbers.length > 8) return numbers.length === 1 ? 'in 1 room' : `in each of ${numbers.length} rooms`;
    return numbers.length === 1 ? `in room ${numbers[0]}` : `in each of rooms ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`;
  };
  return {
    number: `${main.number}-X`,
    date: main.date,
    validUntil: main.validUntil,
    reference: `In addition to quotation ${main.number}`,
    heading: 'WITH EXTRA MACHINES',
    items: extras.machines.map(machine => ({
      name: `Extra refrigeration machine, ${machine.tons} ton`,
      detail: rooms.length === 1 ? undefined : `${extras.perRoom} extra ${where(machine.rooms)}`,
      quantity: String(machine.count), rate: `${rupees(machine.price)} each`, amount: rupees(machine.cost)
    })),
    summary: [['Main quotation (page 1)', main.total], ['Extra machines', rupees(extras.total)]],
    totalLabel: 'Total with extra machines',
    total: rupees(extras.grandTotal),
    words: amountInWords(extras.grandTotal),
    notes: [
      `Total with extra machines = quotation ${main.number} + these extra machines.`,
      'Each extra machine is the same size as the machine quoted for its room.',
      'Final price is confirmed after a site visit.'
    ]
  };
}

// The note added to page 1 when extra machines are chosen.
export const extrasNote = (extras, page) => `Extra machines are quoted on page ${page}. Total with extra machines: ${rupees(extras.grandTotal)}.`;

// Page measurements are millimetres on A4.
const LEFT = 16, RIGHT = 194, NOTES_TOP = 227;
const NAVY = '#183b46', INK = '#1b2c33', MUTED = '#52666e', RULE = '#d3dde1';

function write(doc, text, x, y, { size = 9.2, font = 'Inter', bold = false, color = INK, align = 'left' } = {}) {
  doc.setFont(font, bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
  doc.text(text, x, y, { align });
}

function rule(doc, y, color = RULE, width = .25) {
  doc.setDrawColor(color).setLineWidth(width).line(LEFT, y, RIGHT, y);
}

// Draws the filled paths of an SVG (absolute M, L, H, V, Q, C and Z commands) as vector shapes.
export function drawSvg(doc, svg, left, top, width) {
  const [, , viewWidth] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const scale = width / viewWidth;
  for (const [tag] of svg.matchAll(/<path [^>]*>/g)) {
    const operations = [];
    let x = 0, y = 0;
    const add = (op, ...points) => operations.push({ op, c: points.map((value, index) => value * scale + (index % 2 ? top : left)) });
    for (const [, command, values] of tag.match(/ d="([^"]+)"/)[1].matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
      const numbers = (values.match(/-?[\d.]+/g) ?? []).map(Number);
      if (command === 'Z') { operations.push({ op: 'h' }); continue; }
      const size = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6 }[command];
      for (let i = 0; i < numbers.length; i += size) {
        const n = numbers.slice(i, i + size);
        if (command === 'H') n.push(y);
        if (command === 'V') n.unshift(x);
        const [endX, endY] = n.slice(-2);
        if (command === 'Q') add('c', x + (n[0] - x) * 2 / 3, y + (n[1] - y) * 2 / 3, endX + (n[0] - endX) * 2 / 3, endY + (n[1] - endY) * 2 / 3, endX, endY);
        else if (command === 'C') add('c', ...n);
        else add(command === 'M' && i === 0 ? 'm' : 'l', ...n);
        x = endX; y = endY;
      }
    }
    doc.setFillColor(tag.match(/fill="(#\w+)"/)[1]);
    doc.path(operations);
    if (tag.includes('evenodd')) doc.fillEvenOdd();
    else doc.fill();
  }
}

function drawHeader(doc) {
  drawSvg(doc, logo, LEFT, 14.7, 74);
  BUSINESS.contact.forEach((line, index) => write(doc, line, RIGHT, 17.2 + index * 4.74, { size: 8.4, align: 'right' }));
  rule(doc, 39.2, NAVY, .6);
}

function drawFooters(doc) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    rule(doc, 278.1);
    const style = { size: 7.8, color: MUTED };
    write(doc, 'JK Enterprises · Cold storage systems', LEFT, 284, style);
    write(doc, BUSINESS.website, 122, 284, { ...style, align: 'center' });
    write(doc, `Page ${page} of ${pages}`, RIGHT, 284, { ...style, align: 'right' });
  }
}

// colors lets the bills draw the plan in their own blue; the quotation keeps its navy.
export function drawPlan(doc, { rooms, layout }, left, top, { fill = '#eef4f6', line = NAVY, guide = '#7d9098' } = {}) {
  const width = 93, height = 36.2;
  const sameSize = rooms.every(room => roomSize(room) === roomSize(rooms[0]));
  const gap = layout === 'separate' ? Math.max(...rooms.map(room => room.breadth)) * .14 : 0;
  const longest = Math.max(...rooms.map(room => room.length));
  const scale = Math.min(width / (rooms.reduce((sum, room) => sum + room.breadth, 0) + gap * (rooms.length - 1)), height / longest);
  let x = left;
  rooms.forEach((room, index) => {
    const w = room.breadth * scale, l = room.length * scale;
    doc.setFillColor(fill).setDrawColor(line).setLineWidth(Math.min(.8, w * .12)).rect(x, top, w, l, 'FD');
    const name = w > 13 ? `Room ${index + 1}` : w > 4.5 ? String(index + 1) : '';
    const size = sameSize || w < 17 || l < 10 ? '' : `${room.length} × ${room.breadth} ft`;
    if (name && l > 4) write(doc, name, x + w / 2, top + l / 2 + (size ? -.4 : 1), { size: 7.6, bold: true, align: 'center' });
    if (size) write(doc, size, x + w / 2, top + l / 2 + 3.2, { size: 6.6, align: 'center' });
    x += w + gap * scale;
  });
  if (!sameSize) return;
  const w = rooms[0].breadth * scale, l = longest * scale, right = x - gap * scale + 3.2, below = top + l + 3.4;
  doc.setDrawColor(guide).setLineWidth(.2);
  for (const mark of [[left, below, left + w, below], [left, below - 1, left, below + 1], [left + w, below - 1, left + w, below + 1],
    [right, top, right, top + l], [right - 1, top, right + 1, top], [right - 1, top + l, right + 1, top + l]]) doc.line(...mark);
  write(doc, `${rooms[0].breadth} ft`, left + w / 2, below + 3.6, { size: 6.6, align: 'center' });
  write(doc, `${rooms[0].length} ft`, right + 1.6, top + l / 2 + .8, { size: 6.6 });
}

function drawTableHead(doc, y, columns) {
  doc.setFillColor(NAVY).rect(LEFT, y, RIGHT - LEFT, 8.5, 'F');
  for (const [label, x, align] of columns) write(doc, label, x, y + 5.3, { size: 8.4, bold: true, color: '#ffffff', align });
}

function drawRoomList(doc, quote, number) {
  const perPage = 34, rowHeight = 6;
  const columns = [['Room', 19], ['Length', 80, 'right'], ['Breadth', 110, 'right'], ['Height', 140, 'right'], ['Machines', 191, 'right']];
  quote.rooms.forEach((room, index) => {
    const row = index % perPage;
    if (row === 0) {
      doc.addPage();
      drawHeader(doc);
      write(doc, 'Room list', LEFT, 52, { size: 16, font: 'Oswald', color: NAVY });
      write(doc, `Quotation ${number}`, RIGHT, 52, { color: MUTED, align: 'right' });
      drawTableHead(doc, 58, columns);
    }
    const y = 66.5 + row * rowHeight;
    const { tons, count } = room.machine;
    [String(index + 1), `${room.length} ft`, `${room.breadth} ft`, `${room.height} ft`, `${count} × ${tons} ton`]
      .forEach((value, column) => write(doc, value, columns[column][1], y + 4.1, { align: columns[column][2] }));
    rule(doc, y + rowHeight);
  });
}

const HEADING = { size: 9.4, bold: true, color: NAVY };
const ITEM_COLUMNS = [['Item', 19], ['Quantity', 123.6, 'right'], ['Rate', 161.2, 'right'], ['Amount', 191, 'right']];

// code: printed when the quotation was made while logged out (see dist/codes.js).
function drawTitle(doc, subtitle, { number, date, validUntil }, code = '') {
  write(doc, 'QUOTATION', LEFT, 55.6, { size: 25, font: 'Oswald', color: NAVY });
  if (subtitle) write(doc, subtitle, LEFT, 60.8, { color: MUTED });
  const rows = [['Quotation no.', number], ['Date', date], ['Valid until', validUntil]];
  if (code) rows.push(['Quotation code', formatCode(code)]);
  rows.forEach(([label, value], index) => {
    write(doc, label, 130, 49.9 + index * 5.45, { color: MUTED });
    write(doc, value, RIGHT, 49.9 + index * 5.45, { bold: true, align: 'right' });
  });
}

// Returns the line below the last one written.
function drawCustomer(doc, customer, y) {
  doc.setFont('Inter', 'bold').setFontSize(10.5);
  for (const line of doc.splitTextToSize(customer.name, 66).slice(0, 2)) { write(doc, line, LEFT, y, { size: 10.5, bold: true }); y += 4.9; }
  doc.setFont('Inter', 'normal').setFontSize(9.2);
  for (const line of [customer.business, customer.phone, customer.city].filter(Boolean).flatMap(text => doc.splitTextToSize(text, 66).slice(0, 2))) {
    write(doc, line, LEFT, y); y += 4.87;
  }
  return y;
}

const ROW = 14.6, ROW_WITH_DETAIL = 11;

// Returns the position of the rule under the last item. Rows shorter than
// ROW_WITH_DETAIL leave out the grey detail line.
function drawItems(doc, items, y, height = ROW) {
  drawTableHead(doc, y, ITEM_COLUMNS);
  y += 8.5;
  const shift = (height - ROW) / 2;
  for (const item of items) {
    const detail = height >= ROW_WITH_DETAIL ? item.detail : undefined;
    const base = y + (detail ? 6.1 : 8.4) + shift;
    write(doc, item.name, 19, base);
    if (detail) write(doc, detail, 19, base + 4.75, { size: 8.2, color: MUTED });
    [item.quantity, item.rate, item.amount].forEach((value, index) => write(doc, value, ITEM_COLUMNS[index + 1][1], base, { align: 'right' }));
    y += height;
    rule(doc, y);
  }
  return y;
}

function drawWords(doc, words, y) {
  write(doc, 'Amount in words', LEFT, y + 7.5, { size: 8.6, color: MUTED });
  doc.setFont('Inter', 'bold').setFontSize(8.6);
  doc.splitTextToSize(words, 86).forEach((line, index) => write(doc, line, LEFT, y + 12.1 + index * 4.5, { size: 8.6, bold: true }));
}

function drawNote(doc, note, index) {
  const line = NOTES_TOP + 9.9 + index * 5.4;
  doc.setFillColor(INK).circle(LEFT + 1, line - 1.1, .45, 'F');
  write(doc, note, LEFT + 4, line, { size: 8.6 });
}

function drawNotes(doc, notes) {
  write(doc, 'Please note', LEFT, NOTES_TOP + 3.8, HEADING);
  notes.forEach((note, index) => drawNote(doc, note, index));
}

function drawSignature(doc) {
  drawSvg(doc, signature, 148, NOTES_TOP + .8, 40);
  write(doc, 'For JK Enterprises', 168, 267.4, { size: 8.4, bold: true, align: 'center' });
  write(doc, 'Authorised signatory', 168, 271.7, { size: 8.4, align: 'center' });
}

function drawExtrasPage(doc, content, customer) {
  doc.addPage();
  drawHeader(doc);
  drawTitle(doc, null, content);
  write(doc, content.heading, LEFT, 62.9, { size: 14, font: 'Oswald', color: NAVY });
  write(doc, 'Prepared for', LEFT, 71.4, HEADING);
  write(doc, 'Main quotation', 90, 71.4, HEADING);
  write(doc, content.reference, 90, 78.6);
  const y = drawItems(doc, content.items, Math.max(105, drawCustomer(doc, customer, 78.6) + 6));
  drawWords(doc, content.words, y);
  content.summary.forEach(([label, value], index) => {
    write(doc, label, 113, y + 7.6 + index * 6.3, { color: MUTED });
    write(doc, value, 191, y + 7.6 + index * 6.3, { bold: true, align: 'right' });
  });
  doc.setFillColor(NAVY).roundedRect(110, y + 18.3, 84, 13.8, 1, 1, 'F');
  write(doc, content.totalLabel, 113, y + 27.6, { color: '#ffffff' });
  write(doc, content.total, 191, y + 27.6, { size: 19, font: 'Oswald', color: '#ffffff', align: 'right' });
  drawNotes(doc, content.notes);
  drawSignature(doc);
}

// options.code: the quotation code, for a quotation made while logged out.
export function createQuotation(quote, customer, now = new Date(), extras = null, options = {}) {
  const content = quotationContent(quote, now);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  for (const [file, data, family, style] of [['regular.ttf', regular, 'Inter', 'normal'], ['bold.ttf', semiBold, 'Inter', 'bold'], ['display.ttf', display, 'Oswald', 'normal']]) {
    doc.addFileToVFS(file, data);
    doc.addFont(file, family, style);
  }
  doc.setProperties({ title: `Quotation ${content.number}`, author: 'JK Enterprises' });
  drawHeader(doc);

  drawTitle(doc, 'Cold room panels and refrigeration', content, options.code);
  write(doc, 'Prepared for', LEFT, 71.4, HEADING);
  write(doc, 'Room layout, from above', 90, 71.4, HEADING);
  drawPlan(doc, quote, 90.8, 75.1);

  let y = drawCustomer(doc, customer, 78.6) + 3.8;

  // Short room lists sit beside the drawing; longer ones get their own page.
  const tableTop = rows => Math.max(125.6, y + rows * 5.47 + 2);
  const pricesHeight = 40.6 + content.items.length * ROW;
  const listed = content.roomSizes.length <= 4
    && tableTop(content.facts.length + content.roomSizes.length) + pricesHeight <= NOTES_TOP - 1;
  const facts = listed ? [...content.facts, ...content.roomSizes] : [...content.facts, ['Room sizes', 'See room list']];
  facts.forEach(([label, value], index) => {
    write(doc, label, LEFT, y + index * 5.47, { color: MUTED });
    write(doc, value, 82, y + index * 5.47, { bold: true, align: 'right' });
  });

  // A crowded page gets shorter rows, so the total stays above the notes.
  const top = tableTop(facts.length);
  y = drawItems(doc, content.items, top, Math.min(ROW, (NOTES_TOP - 1 - top - 40.6) / content.items.length));
  drawWords(doc, content.words, y);
  [['Subtotal', content.subtotal], [content.gstLabel, content.gst]].forEach(([label, value], index) => {
    write(doc, label, 113, y + 7.6 + index * 6.3, { color: MUTED });
    write(doc, value, 191, y + 7.6 + index * 6.3, { bold: true, align: 'right' });
  });
  doc.setFillColor(NAVY).roundedRect(110, y + 18.3, 84, 13.8, 1, 1, 'F');
  write(doc, 'Total', 113, y + 27.6, { color: '#ffffff' });
  write(doc, content.total, 191, y + 27.6, { size: 19, font: 'Oswald', color: '#ffffff', align: 'right' });

  drawNotes(doc, NOTES);
  drawSignature(doc);

  if (!listed) drawRoomList(doc, quote, content.number);
  if (extras) {
    // Drawn now, after any room-list pages, so the page number is the real one.
    const extrasPage = doc.getNumberOfPages() + 1;
    doc.setPage(1);
    drawNote(doc, extrasNote(extras, extrasPage), NOTES.length);
    drawExtrasPage(doc, extrasContent(quote, extras, now), customer);
  }
  if (options.code) {
    doc.setPage(1);
    drawNote(doc, CODE_NOTE, NOTES.length + (extras ? 1 : 0));
  }
  drawFooters(doc);
  return { name: `JK-Enterprises-quotation-${content.stamp}.pdf`, doc };
}
