import { PRICE_LIST, quoteInstallation } from './installation-price.js';
import { quoteExtras } from './extra-machines.js';

// Amounts are kept in paise (whole numbers) so totals never drift by a paisa.

export const HOME_STATE = '06';

// GST state codes, as printed on tax invoices.
export const STATES = [
  ['01', 'Jammu and Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'], ['05', 'Uttarakhand'],
  ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'],
  ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'], ['17', 'Meghalaya'],
  ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'], ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'],
  ['24', 'Gujarat'], ['26', 'Dadra and Nagar Haveli and Daman and Diu'], ['27', 'Maharashtra'], ['29', 'Karnataka'], ['30', 'Goa'],
  ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'], ['35', 'Andaman and Nicobar Islands'],
  ['36', 'Telangana'], ['37', 'Andhra Pradesh'], ['38', 'Ladakh'], ['97', 'Other Territory']
];

export const stateName = code => STATES.find(([value]) => value === code)?.[1] ?? '';

// What each bill shows. prefix: the start of its number.
export const BILL_TYPES = {
  // The customer quotation's content (rooms, layout drawing, machines, notes), in
  // table form with a photo in each row.
  quotation: {
    label: 'Quotation', title: ['QUOTATION'], prefix: 'Quote', partyLabel: 'To,', priced: true, photos: true, discount: true, rooms: true,
    intro: 'Thank you for your valuable enquiry. We are pleased to quote as below:',
    closing: 'We hope you find our offer to be in line with your requirement.',
    terms: ['This total covers insulated panels and refrigeration machines.', 'Doors, civil work, electrical supply and transport are quoted separately.', 'Final price is confirmed after a site visit.']
  },
  invoice: {
    label: 'Tax invoice', title: ['TAX', 'INVOICE'], prefix: 'INV', partyLabel: 'BILL TO', priced: true, taxSplit: true,
    terms: ['Payment is due within 15 days from the invoice date.', 'Warranty, if applicable, is covered as per the manufacturer’s policy.']
  },
  po: {
    label: 'Purchase order', title: ['PURCHASE', 'ORDER'], prefix: 'PO', partyLabel: 'To,', priced: true, roundOff: true,
    intro: 'We are pleased to submit the purchase order as below.',
    closing: 'Your prompt attention to this order is greatly appreciated, and we look forward to a successful transaction.',
    terms: ['Goods are subject to inspection upon delivery.', 'Delivery must follow the agreed schedule.', 'Payment terms are as agreed between buyer and supplier.']
  },
  delivery: {
    label: 'Delivery note', title: ['DELIVERY', 'NOTE'], prefix: 'DN', partyLabel: 'BILL TO', priced: false,
    terms: ['Please check the goods on delivery and sign below.']
  }
};

// Each product prints with its own fixed photo (JK's edited copies of freely
// licensed photos). The condensing unit, evaporator and door photos are
// Mesadbal's, Wikimedia Commons, CC BY 4.0; the panels and control panel are CC0.
const panel = thickness => ({
  id: `panel-${thickness}`, name: `Insulated PUF panels, ${thickness} mm`, description: 'PUF-insulated panels for cold room walls and ceiling.',
  unit: 'm²', price: PRICE_LIST.panels.get(thickness), gst: 18, image: './images/products/panels.jpg'
});
export const PRODUCTS = [
  ...[...PRICE_LIST.panels.keys()].map(panel),
  { id: 'slab', name: 'Floor slab', description: 'Insulated floor for the cold room.', unit: 'm²', price: PRICE_LIST.slab, gst: 18, image: './images/products/panels.jpg' },
  ...PRICE_LIST.machines.map(({ tons, price }) => ({
    id: `machine-${tons}`, name: `Refrigeration machine, ${tons} ton`, description: 'Condensing unit with evaporator, installed and charged.',
    unit: 'Nos', price, gst: 18, image: './images/products/condensing-unit.jpg'
  })),
  { id: 'evaporator', name: 'Evaporator unit', description: 'Ceiling-mounted cooling unit with fans.', unit: 'Nos', price: '', gst: 18, image: './images/products/evaporator.jpg' },
  { id: 'door', name: 'Cold room door', description: 'Insulated door with frame and fittings.', unit: 'Nos', price: '', gst: 18, image: './images/products/door.jpg' },
  { id: 'control-panel', name: 'Control panel', description: 'Electrical panel with temperature controllers.', unit: 'Nos', price: '', gst: 18, image: './images/products/control-panel.jpg' }
];

// rooms: { rooms: [{ length, breadth, height }], layout, thickness, slab } as on the
// estimate page. Returns the estimate's quote with the inputs, or null if the rooms are incomplete.
function tryRooms(input) {
  try {
    // Blank boxes count as missing, not as zero.
    const size = value => (value === '' || value === null || value === undefined ? NaN : Number(value));
    const rooms = input.rooms.map(room => ({ length: size(room.length), breadth: size(room.breadth), height: size(room.height) }));
    return { quote: quoteInstallation(rooms, Number(input.thickness), input.layout || 'connected', { slab: Boolean(input.slab) }) };
  } catch (error) {
    return { error: error.message };
  }
}

export const quoteRooms = input => tryRooms(input).quote ?? null;
// The estimate's own message when the rooms cannot be quoted, or ''.
export const roomsProblem = input => tryRooms(input).error ?? '';

// The item rows the estimate would quote for these rooms. key ties a row to the rooms,
// so it can be updated when they change. Machines carry no GST, as in the estimate.
export function roomItems(quote) {
  const { rooms, layout } = quote;
  const single = rooms.length === 1;
  const shared = !single && layout === 'connected';
  const size = room => `${room.length} × ${room.breadth} × ${room.height}`;
  const sameSize = rooms.every(room => size(room) === size(rooms[0]));
  const roomNames = numbers => numbers.length === 1 ? `For room ${numbers[0]}` : numbers.length > 8 ? `For ${numbers.length} rooms`
    : `For rooms ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`;
  const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;
  return [
    { key: 'panels', preset: `panel-${quote.thickness}`, name: `Insulated PUF panels, ${quote.thickness} mm`,
      description: single ? 'Panel area after the door opening' : `Panel area after door openings${shared ? ' and shared walls' : ', no shared walls'}`,
      quantity: quote.area, unit: 'm²', price: quote.rate, gst: 18 },
    ...(quote.slab ? [{ key: 'slab', preset: 'slab', name: 'Floor slab', description: single ? 'Floor area of the room' : 'Floor area of all rooms',
      quantity: quote.slab.area, unit: 'm²', price: quote.slab.rate, gst: 18 }] : []),
    ...quote.machines.map(machine => ({
      key: `machine-${machine.tons}`, preset: `machine-${machine.tons}`, name: `Refrigeration machine, ${machine.tons} ton`,
      description: single ? '' : sameSize ? `${plural(rooms[0].machine.count, 'machine')} for each room` : roomNames(machine.rooms),
      quantity: machine.count, unit: 'Nos', price: machine.price, gst: 0
    }))
  ];
}

// Extra machines, as on the estimate page: perRoom extras in each chosen room
// (1-based numbers), each the machine picked for its room. Priced like that
// machine's row in the bill, so a price the admin changed applies to the extras too.
export function extraMachines(quote, choice, items = []) {
  let extras;
  try { extras = quoteExtras(quote, choice); } catch (error) { return { error: error.message }; }
  const rooms = quote.rooms.length;
  const where = numbers => (numbers.length === 1 ? (rooms === 1 ? 'in the room' : `in room ${numbers[0]}`) : `in each of ${numbers.length} rooms`);
  const rows = extras.machines.map(machine => {
    const row = items.find(item => item.roomKey === `machine-${machine.tons}`);
    return {
      name: `Extra refrigeration machine, ${machine.tons} ton`,
      description: `${extras.perRoom} extra ${where(machine.rooms)}`,
      quantity: machine.count, unit: 'Nos',
      price: row && row.price !== '' ? Number(row.price) : machine.price,
      gst: row ? Number(row.gst) || 0 : 0,
      image: row?.image ?? '', hsn: row?.hsn ?? ''
    };
  });
  return { perRoom: extras.perRoom, rooms: extras.rooms, items: rows };
}

export const UNITS = ['m²', 'Nos', 'PCS', 'Set', 'ft²', 'Rmt', 'Kg', 'Lot'];
export const GST_RATES = [0, 5, 12, 18, 28];

export function financialYear(date) {
  const start = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export const billNumber = (type, date, n) => `${BILL_TYPES[type].prefix}/${financialYear(date)}/${n}`;
export const defaultNumber = (type, date) => billNumber(type, date, 1);

const paise = value => Math.round((Number(value) || 0) * 100);

// One line's figures. Rows with no quantity or price count as zero.
function lineFigures(item, interstate, discount) {
  const amount = Math.round((Number(item.quantity) || 0) * paise(item.price));
  const taxable = discount ? Math.round(amount * (100 - discount) / 100) : amount;
  const rate = Number(item.gst) || 0;
  // CGST and SGST are each rounded, so the two halves always match.
  const half = interstate ? 0 : Math.round(taxable * rate / 200);
  const igst = interstate ? Math.round(taxable * rate / 100) : 0;
  const gst = igst + half * 2;
  return { amount, gst, cgst: half, sgst: half, igst, total: amount + gst };
}

// The extra machines' own figures: each row, their total, and the total with the main bill.
export function extrasTotals(extras, state, grandTotal) {
  const interstate = (state || HOME_STATE) !== HOME_STATE;
  const rows = extras.items.map(item => lineFigures(item, interstate, 0));
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  return { rows, total, gst: rows.reduce((sum, row) => sum + row.gst, 0), withExtras: grandTotal + total };
}

// bill: { type, state, items: [{ quantity, price, gst }], otherCharges, discount (%), roundOff }
export function billTotals(bill) {
  const kind = BILL_TYPES[bill.type];
  const interstate = (bill.state || HOME_STATE) !== HOME_STATE;
  const discountRate = kind.discount ? Math.min(100, Math.max(0, Number(bill.discount) || 0)) : 0;
  const rows = bill.items.map(item => lineFigures(item, interstate, discountRate));
  const sum = key => rows.reduce((total, row) => total + row[key], 0);
  const subtotal = sum('amount');
  const discount = Math.round(subtotal * discountRate / 100);
  const taxable = subtotal - discount;
  const otherCharges = paise(bill.otherCharges);
  const beforeRounding = taxable + sum('gst') + otherCharges;
  const roundOff = bill.roundOff ? Math.round(beforeRounding / 100) * 100 - beforeRounding : 0;
  return {
    rows, interstate, subtotal, discountRate, discount, taxable,
    gst: sum('gst'), cgst: sum('cgst'), sgst: sum('sgst'), igst: sum('igst'),
    otherCharges, roundOff, grandTotal: beforeRounding + roundOff
  };
}

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const belowHundred = value => value < 20 ? ONES[value] : TENS[Math.floor(value / 10)] + (value % 10 ? `-${ONES[value % 10]}` : '');

function words(value) {
  const parts = [];
  for (const [size, unit] of [[10000000, 'crore'], [100000, 'lakh'], [1000, 'thousand'], [100, 'hundred']]) {
    if (value >= size) parts.push(`${words(Math.floor(value / size))} ${unit}`);
    value %= size;
  }
  if (value) parts.push((parts.length ? 'and ' : '') + belowHundred(value));
  return parts.join(' ');
}

export function amountInWords(amount) {
  const rupees = Math.floor(Math.abs(amount) / 100), rest = Math.abs(amount) % 100;
  return `Rupees ${words(rupees) || 'zero'}${rest ? ` and ${belowHundred(rest)} paise` : ''} only`;
}

// ₹47,684.66. Negative amounts use a plain hyphen: the PDF font has no minus sign.
export function money(amount) {
  const text = (Math.abs(amount) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${amount < 0 ? '-' : ''}₹${text}`;
}

// 12.5 → "12.5", 3 → "3", with Indian digit grouping.
export const quantityText = value => (Number(value) || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });
