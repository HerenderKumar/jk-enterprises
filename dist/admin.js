import { BILL_TYPES, PRODUCTS, STATES, UNITS, GST_RATES, HOME_STATE, billTotals, money, defaultNumber, stateName, quantityText, quoteRooms, roomsProblem, roomItems, extraMachines, extrasTotals } from './bill-maths.js';
import { start, onUser, isAdmin, userEmail, saveRecord, takeNumber } from './firebase.js';
import { rememberRole, forgetRole, showAccountLinks } from './account-menu.js';
import { billRecord } from './records.js';
import { initSaved } from './admin-saved.js';

const form = document.querySelector('#bill-form');
const items = document.querySelector('#items');
const template = document.querySelector('#item-template');
const summary = document.querySelector('#summary');
const status = document.querySelector('#status');
const preview = document.querySelector('#preview');
const field = name => form.elements[name];

// The PDF code is large, so it loads on first use.
let pdfModule;
const loadPdf = () => (pdfModule ??= import('./bills-pdf.js'));

const isoDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const option = (value, text, selected = false) => Object.assign(document.createElement('option'), { value, textContent: text, selected });

let type = 'quotation';
const defaults = { number: '', terms: '' };
// The saved record the form is editing, if any. A different bill type is a new record.
let saved = null;
// Whether the form has changes that were not saved.
let dirty = false;

// --- Bill type choice ---
const choices = document.querySelector('#type-choices');
for (const [key, kind] of Object.entries(BILL_TYPES)) {
  const label = document.createElement('label');
  label.className = 'type-choice';
  const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'type', value: key, checked: key === type });
  label.append(input, Object.assign(document.createElement('span'), { textContent: kind.label }));
  choices.append(label);
}

for (const [code, name] of STATES) field('partyState').append(option(code, `${name} (${code})`, code === HOME_STATE));

// Switching type keeps what the admin typed, but swaps untouched defaults.
// The HSN/SAC column is on by default for tax invoices and delivery notes, and
// each bill type keeps the admin's own choice.
const HSN_DEFAULTS = { quotation: false, invoice: true, po: false, delivery: true };
const hsnChoice = { ...HSN_DEFAULTS };
const showHsn = () => { form.classList.toggle('no-hsn', !field('showHsn').checked); };

function applyType(next) {
  type = next;
  const kind = BILL_TYPES[type];
  field('showHsn').checked = hsnChoice[type];
  showHsn();
  const date = field('date').value ? new Date(`${field('date').value}T00:00`) : new Date();
  const number = defaultNumber(type, date);
  if (!field('number').value || field('number').value === defaults.number) field('number').value = number;
  defaults.number = number;
  const terms = kind.terms.join('\n');
  if (!field('terms').value.trim() || field('terms').value === defaults.terms) field('terms').value = terms;
  defaults.terms = terms;
  field('roundOff').checked = field('roundOff').dataset.touched ? field('roundOff').checked : Boolean(kind.roundOff);
  document.querySelector('#party-legend').textContent = type === 'po' ? 'Supplier' : 'Customer';
  for (const element of document.querySelectorAll('[data-for]')) element.hidden = !element.dataset.for.split(' ').includes(type);
  for (const element of document.querySelectorAll('[data-text-po]')) element.textContent = element.dataset[`text${type === 'po' ? 'Po' : 'Delivery'}`];
  update();
}

// --- Items ---
const photoCache = new Map();
async function photoData(path) {
  if (!photoCache.has(path)) {
    photoCache.set(path, fetch(path).then(response => response.blob())
      // Some servers send photos without an image type; the PDF needs one.
      .then(blob => (blob.type.startsWith('image/') ? blob : new Blob([blob], { type: 'image/jpeg' })))
      .then(blob => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    })));
  }
  return photoCache.get(path);
}

// The photo always comes from the chosen product; custom items have none.
function setPhoto(row, data) {
  row.photo = data;
  const img = row.querySelector('.item-photo img');
  img.hidden = !data;
  img.src = data || '';
  row.querySelector('.no-photo').hidden = Boolean(data);
  row.querySelector('.photo-note').textContent = data ? 'This product’s photo is printed on the quotation.' : 'Custom items print without a photo. Choose a product to get its photo.';
}

function addItem(values = {}) {
  const row = template.content.firstElementChild.cloneNode(true);
  const preset = row.querySelector('[data-field="preset"]');
  preset.append(option('', 'Custom item'));
  for (const product of PRODUCTS) preset.append(option(product.id, product.price ? `${product.name} · ${money(product.price * 100)}` : product.name));
  for (const unit of UNITS) row.querySelector('[data-field="unit"]').append(option(unit, unit));
  for (const rate of GST_RATES) row.querySelector('[data-field="gst"]').append(option(String(rate), `${rate}%`, rate === 18));
  setPhoto(row, '');
  items.append(row);
  if (values.preset) applyPreset(row, values.preset, values);
  else fill(row, values);
  for (const element of row.querySelectorAll('[data-for]')) element.hidden = !element.dataset.for.split(' ').includes(type);
  renumber();
  return row;
}

function fill(row, values) {
  for (const [key, value] of Object.entries(values)) {
    const input = row.querySelector(`[data-field="${key}"]`);
    if (input && key !== 'preset') input.value = value;
  }
}

async function applyPreset(row, id, overrides = {}) {
  const product = PRODUCTS.find(entry => entry.id === id);
  row.querySelector('[data-field="preset"]').value = id;
  if (!product) { setPhoto(row, ''); update(); return; }
  fill(row, { name: product.name, description: product.description, unit: product.unit, price: product.price, gst: String(product.gst), quantity: '', ...overrides });
  setPhoto(row, '');
  if (product.image) setPhoto(row, await photoData(product.image));
  update();
}

function renumber() {
  [...items.children].forEach((row, index) => { row.querySelector('.item-number').textContent = `Item ${index + 1}`; });
  items.querySelectorAll('.remove').forEach(button => { button.hidden = items.children.length === 1; });
}

items.addEventListener('change', async event => {
  const row = event.target.closest('.item');
  if (event.target.dataset.field === 'preset') await applyPreset(row, event.target.value);
});

items.addEventListener('click', event => {
  const row = event.target.closest('.item');
  if (event.target.closest('.remove')) {
    dirty = true;
    row.remove();
    renumber();
    update();
  }
});

document.querySelector('#add-item').addEventListener('click', () => {
  dirty = true;
  addItem().querySelector('[data-field="preset"]').focus();
});

// --- Rooms, entered as on the estimate page ---
const roomsPanel = document.querySelector('#rooms-panel');
const roomSizes = document.querySelector('#room-sizes');
const roomsStatus = document.querySelector('#rooms-status');
const roomCount = () => Math.min(100, Math.max(1, Math.floor(Number(field('roomCount').value) || 1)));
const roomsOn = () => Boolean(BILL_TYPES[type].rooms) && field('useRooms').value === 'yes';

function renderRoomFields() {
  const count = roomCount();
  const many = count > 1;
  roomsPanel.querySelectorAll('[data-many]').forEach(element => { element.hidden = !many; });
  document.querySelector('#room-inputs').hidden = field('useRooms').value !== 'yes';
  const groups = many && field('sizeMode').value === 'different' ? count : 1;
  const before = [...roomSizes.querySelectorAll('.room-size')].map(group => [...group.querySelectorAll('input')].map(input => input.value));
  if (before.length === groups) return;
  roomSizes.replaceChildren(...Array.from({ length: groups }, (_, index) => {
    const group = Object.assign(document.createElement('div'), { className: 'room-size' });
    group.append(Object.assign(document.createElement('span'), { className: 'room-title', textContent: groups === 1 ? (many ? 'Each room' : 'Room') : `Room ${index + 1}` }));
    ['length', 'breadth', 'height'].forEach((dimension, position) => {
      const label = document.createElement('label');
      label.append(`${dimension[0].toUpperCase()}${dimension.slice(1)} (ft)`);
      const input = Object.assign(document.createElement('input'), { type: 'number', min: '1', step: 'any', inputMode: 'decimal', value: before[index]?.[position] ?? before[0]?.[position] ?? '' });
      input.dataset.dimension = dimension;
      label.append(input);
      group.append(label);
    });
    return group;
  }));
}

function readRooms() {
  if (!roomsOn()) return null;
  const count = roomCount();
  const sizes = [...roomSizes.querySelectorAll('.room-size')].map(group => Object.fromEntries(
    [...group.querySelectorAll('input')].map(input => [input.dataset.dimension, input.value.trim()])));
  return {
    rooms: sizes.length === 1 ? Array.from({ length: count }, () => ({ ...sizes[0] })) : sizes,
    layout: count > 1 ? field('roomLayout').value : 'connected',
    thickness: Number(field('thickness').value),
    slab: field('slab').value === 'yes'
  };
}

const isBlank = row => [...row.querySelectorAll('input, textarea')].every(input => !input.value.trim());

// Keeps the room rows in step with the rooms. A value the admin changed by hand
// (price, GST, name, description) stays; quantities always follow the rooms.
function syncRoomItems() {
  const input = readRooms();
  const quote = input ? quoteRooms(input) : null;
  const blank = input && input.rooms.every(room => !room.length && !room.breadth && !room.height);
  roomsStatus.textContent = !input ? '' : quote
    ? `${quote.area.toLocaleString('en-IN')} m² of panels${quote.slab ? `, ${quote.slab.area.toLocaleString('en-IN')} m² of floor slab` : ''} and ${quote.machines.map(machine => `${machine.count} × ${machine.tons} ton`).join(', ')} machines.`
    : blank ? 'Enter the room sizes to fill in panels and machines.' : roomsProblem(input);
  if (input && !quote) return;
  const wanted = quote ? roomItems(quote) : [];
  const current = new Map([...items.children].filter(row => row.dataset.roomKey).map(row => [row.dataset.roomKey, row]));
  if (wanted.length) [...items.children].filter(row => !row.dataset.roomKey && isBlank(row)).forEach(row => row.remove());
  let previous = null;
  for (const values of wanted) {
    let row = current.get(values.key);
    if (row) {
      current.delete(values.key);
      for (const key of ['name', 'description', 'unit', 'price', 'gst']) {
        const element = row.querySelector(`[data-field="${key}"]`);
        if (element.value === row.dataset[`auto_${key}`]) element.value = values[key];
        row.dataset[`auto_${key}`] = String(values[key]);
      }
      row.querySelector('[data-field="quantity"]').value = values.quantity;
      if (row.querySelector('[data-field="preset"]').value !== values.preset) {
        row.querySelector('[data-field="preset"]').value = values.preset;
        const product = PRODUCTS.find(entry => entry.id === values.preset);
        if (product?.image) photoData(product.image).then(data => { setPhoto(row, data); update(); });
      }
    } else {
      row = addItem(values);
      row.dataset.roomKey = values.key;
      for (const key of ['name', 'description', 'unit', 'price', 'gst']) row.dataset[`auto_${key}`] = String(values[key]);
      row.querySelector('.room-tag').hidden = false;
    }
    if (previous) previous.after(row); else items.prepend(row);
    previous = row;
  }
  for (const row of current.values()) row.remove();
  if (!items.children.length) addItem();
  renumber();
  renderExtras(quote);
}

// --- Extra machines, as on the estimate page ---
const extrasField = document.querySelector('#extras-field');
const extraPicks = document.querySelector('#extra-room-picks');
const sameSizes = quote => quote.rooms.every(room => room.length === quote.rooms[0].length && room.breadth === quote.rooms[0].breadth && room.height === quote.rooms[0].height);

function renderExtras(quote) {
  extrasField.hidden = !quote;
  if (!quote) return;
  const yes = field('useExtras').value === 'yes';
  document.querySelector('#extras-inputs').hidden = !yes;
  const count = quote.rooms.length;
  const pickByCount = sameSizes(quote);
  document.querySelector('#extra-count-field').hidden = !pickByCount || count === 1;
  field('extraRooms').max = String(count);
  extraPicks.hidden = pickByCount;
  // Rebuilt only when the rooms' machines change, so ticking a box keeps its focus.
  const signature = quote.rooms.map(room => room.machine.tons).join(',');
  if (!pickByCount && extraPicks.dataset.signature !== signature) {
    extraPicks.dataset.signature = signature;
    const ticked = new Set([...extraPicks.querySelectorAll('input:checked')].map(box => box.value));
    const fresh = !extraPicks.querySelector('input');
    const boxes = quote.rooms.map((room, index) => {
      const label = document.createElement('label');
      const box = Object.assign(document.createElement('input'), { type: 'checkbox', name: 'extraRoom', value: String(index + 1), checked: fresh || ticked.has(String(index + 1)) });
      label.append(box, `Room ${index + 1} · ${room.machine.tons} ton`);
      return label;
    });
    extraPicks.replaceChildren(Object.assign(document.createElement('legend'), { textContent: 'Rooms that get extras' }), ...boxes);
  }
}

function readExtras() {
  const input = readRooms();
  const quote = input && quoteRooms(input);
  if (!quote || field('useExtras').value !== 'yes') return null;
  const count = quote.rooms.length;
  const rooms = sameSizes(quote)
    ? Array.from({ length: count === 1 ? 1 : Math.floor(Number(field('extraRooms').value)) || 0 }, (_, index) => index + 1)
    : [...extraPicks.querySelectorAll('input:checked')].map(box => Number(box.value));
  return { perRoom: Number(field('extraPerRoom').value), rooms };
}

roomsPanel.addEventListener('input', event => {
  if (['roomCount', 'sizeMode', 'useRooms'].includes(event.target.name)) renderRoomFields();
  syncRoomItems();
});
roomsPanel.addEventListener('change', event => {
  if (['roomCount', 'sizeMode', 'useRooms'].includes(event.target.name)) renderRoomFields();
  syncRoomItems();
  update();
});

// --- Reading the form ---
function readBill() {
  const value = name => field(name).value.trim();
  return {
    type,
    number: value('number'), date: value('date'), validUntil: value('validUntil'),
    reference: value('reference'), shipping: value('shipping'),
    party: {
      name: value('partyName'), contact: value('partyContact'), address: value('partyAddress'), phone: value('partyPhone'),
      email: value('partyEmail'), gstin: value('partyGstin').toUpperCase(), state: field('partyState').value
    },
    items: [...items.children].map(row => {
      const get = key => row.querySelector(`[data-field="${key}"]`).value.trim();
      return { preset: get('preset'), name: get('name'), description: get('description'), hsn: get('hsn'), quantity: get('quantity'), unit: get('unit'), price: get('price'), gst: Number(get('gst')), image: row.photo, roomKey: row.dataset.roomKey || '' };
    }),
    discount: value('discount'), otherCharges: value('otherCharges'), roundOff: field('roundOff').checked, hsn: field('showHsn').checked,
    terms: field('terms').value.split('\n').map(line => line.trim()).filter(Boolean),
    payment: { beneficiary: value('beneficiary'), account: value('account'), bank: value('bank'), branch: value('branch'), ifsc: value('ifsc').toUpperCase() },
    rooms: readRooms(),
    extras: readExtras()
  };
}

// --- Summary and preview ---
function showSummary(bill) {
  const totals = billTotals({ ...bill, state: bill.party.state });
  const kind = BILL_TYPES[type];
  [...items.children].forEach((row, index) => {
    const figures = totals.rows[index];
    row.querySelector('.item-total').textContent = kind.priced
      ? `${money(figures.amount)} + GST ${money(figures.gst)} = ${money(figures.total)}`
      : `${quantityText(bill.items[index].quantity)} ${bill.items[index].unit}`;
  });
  const rows = kind.priced ? [
    ['Subtotal', money(totals.subtotal)],
    ...(totals.discount ? [[`Discount (${totals.discountRate}%)`, money(-totals.discount)]] : []),
    ...(totals.interstate ? [['IGST', money(totals.igst)]] : [['CGST', money(totals.cgst)], ['SGST', money(totals.sgst)]]),
    ...(totals.otherCharges ? [['Other charges', money(totals.otherCharges)]] : []),
    ...(bill.roundOff ? [['Round-off', money(totals.roundOff)]] : []),
    ['Grand total', money(totals.grandTotal)]
  ] : [['Items', String(bill.items.length)]];
  // Extra machines are shown after the grand total, as on the quotation.
  const quote = kind.rooms && bill.rooms ? quoteRooms(bill.rooms) : null;
  const extrasStatus = document.querySelector('#extras-status');
  extrasStatus.textContent = '';
  if (quote && bill.extras) {
    const extras = extraMachines(quote, bill.extras, bill.items);
    if (extras.error) extrasStatus.textContent = extras.error;
    else {
      const figures = extrasTotals(extras, bill.party.state, totals.grandTotal);
      extrasStatus.textContent = `Extra machines: ${extras.items.map(item => `${item.quantity} × ${item.name.match(/[\d.]+ ton/)[0]}`).join(' + ')} = ${money(figures.total)}`;
      rows.push(['Extra machines', money(figures.total)], ['Total with extra machines', money(figures.withExtras)]);
    }
  }
  summary.replaceChildren(...rows.flatMap(([label, text], index) => {
    const term = Object.assign(document.createElement('dt'), { textContent: label });
    const detail = Object.assign(document.createElement('dd'), { textContent: text });
    if (kind.priced && (label === 'Grand total' || label === 'Total with extra machines')) { term.className = 'grand'; detail.className = 'grand'; }
    return [term, detail];
  }));
  const state = bill.party.state;
  document.querySelector('#tax-hint').textContent = kind.priced
    ? (state === HOME_STATE ? 'Customer in Haryana: CGST and SGST (half each).' : `Customer in ${stateName(state)}: IGST.`)
    : '';
}

let previewUrl, previewTimer, previewRun = 0;
async function showPreview() {
  const run = ++previewRun;
  try {
    const { createBill } = await loadPdf();
    if (run !== previewRun) return;
    const file = createBill(readBill());
    const url = URL.createObjectURL(file.doc.output('blob'));
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = url;
    preview.src = `${url}#toolbar=0&view=FitH`;
  } catch (error) {
    status.textContent = `The preview could not be made: ${error.message}`;
  }
}

function update() {
  showSummary(readBill());
  clearTimeout(previewTimer);
  previewTimer = setTimeout(showPreview, 450);
}

form.addEventListener('input', () => { dirty = true; update(); });
form.addEventListener('change', event => {
  dirty = true;
  if (event.target.name === 'type') applyType(event.target.value);
  else {
    if (event.target.name === 'roundOff') event.target.dataset.touched = 'yes';
    if (event.target.name === 'showHsn') { hsnChoice[type] = event.target.checked; showHsn(); }
    if (event.target.name === 'partyGstin' && /^\d{2}/.test(event.target.value) && STATES.some(([code]) => code === event.target.value.slice(0, 2))) {
      field('partyState').value = event.target.value.slice(0, 2);
    }
    update();
  }
});

// Saved first, then downloaded, so a bill never reaches a customer with a number
// that was not kept. The suggested number is replaced by the next free one.
document.querySelector('#download').addEventListener('click', async () => {
  const button = document.querySelector('#download');
  button.disabled = true;
  status.textContent = 'Saving…';
  try {
    const editing = saved?.type === type ? saved.id : null;
    if (!editing && field('number').value.trim() === defaults.number) {
      const number = await takeNumber(type, field('date').value ? new Date(`${field('date').value}T00:00`) : new Date());
      field('number').value = number;
      defaults.number = number;
    }
    const bill = readBill();
    const totals = billTotals(bill);
    saved = { id: await saveRecord(billRecord(bill, totals), editing), type };
    // The number now belongs to this saved bill: another bill type gets its own suggestion.
    defaults.number = bill.number;
    dirty = false;
    const { createBill } = await loadPdf();
    const file = createBill(bill);
    file.doc.save(file.name);
    status.textContent = `Saved and downloaded ${file.name}`;
  } catch (error) {
    status.textContent = `Not saved: ${error.message}. The PDF was not downloaded.`;
  } finally {
    button.disabled = false;
  }
});

// --- Admins only: anyone else is sent away. Signing out is the menu's "Sign out". ---
start();
const stopWatching = onUser(async user => {
  stopWatching();
  if (!user) {
    forgetRole();
    return location.replace('./login.html');
  }
  if (!(await isAdmin(user).catch(() => false))) {
    rememberRole('customer');
    return location.replace('./account.html');
  }
  rememberRole('admin');
  showAccountLinks();
  document.querySelector('#admin-user').textContent = `Logged in as ${userEmail(user)}`;
  document.querySelector('#admin-gate').textContent = '';
  document.querySelector('#admin-top').hidden = false;
  document.querySelector('.admin-main').hidden = false;
});

// Example details, so every bill type can be tried quickly.
document.querySelector('#sample').addEventListener('click', async () => {
  const set = (name, value) => { field(name).value = value; };
  set('partyName', 'Shree Ram Cold Storage');
  set('partyContact', 'Rakesh Kumar');
  set('partyAddress', 'Plot 14, Industrial Area\nKundli, Sonepat, Haryana 131028');
  set('partyPhone', '98123 45678');
  set('partyEmail', 'rakesh@example.com');
  set('partyGstin', '');
  set('partyState', HOME_STATE);
  set('reference', type === 'delivery' ? defaultNumber('invoice', new Date()) : 'REF-1001');
  set('shipping', 'By road');
  // Four 30 × 20 × 10 ft rooms with shared walls, as in the approved sample quotation.
  items.replaceChildren();
  field('useRooms').value = 'yes';
  set('roomCount', '4');
  set('thickness', '100');
  set('slab', 'no');
  set('roomLayout', 'connected');
  set('sizeMode', 'same');
  renderRoomFields();
  roomSizes.querySelectorAll('input').forEach(input => { input.value = { length: 30, breadth: 20, height: 10 }[input.dataset.dimension]; });
  syncRoomItems();
  addItem({ preset: 'door', quantity: 4, price: 45000 });
  addItem({ preset: 'evaporator', quantity: 8, price: 38000 });
  dirty = true;
  update();
});

// --- A new bill, or a saved one opened again ---
// The form as it is when the page opens.
function resetForm() {
  form.reset();
  saved = null;
  delete field('roundOff').dataset.touched;
  Object.assign(hsnChoice, HSN_DEFAULTS);
  form.querySelector('input[name="type"][value="quotation"]').checked = true;
  field('partyState').value = HOME_STATE;
  const today = new Date();
  field('date').value = isoDate(today);
  field('validUntil').value = isoDate(addDays(today, 15));
  field('thickness').value = '100';
  items.replaceChildren();
  roomSizes.replaceChildren();
  extraPicks.replaceChildren();
  delete extraPicks.dataset.signature;
  renderRoomFields();
  addItem();
  applyType('quotation');
  syncRoomItems();
  status.textContent = '';
  dirty = false;
}

const dropChanges = () => !dirty || confirm('Your changes to this bill are not saved. Drop them?');

function newBill() {
  resetForm();
}

// Fills the whole form from a saved bill. Saving then updates that record.
function openRecord(record) {
  if (!dropChanges()) return;
  const bill = record.snapshot.bill;
  const kind = BILL_TYPES[bill.type];
  const set = (name, value) => { field(name).value = value ?? ''; };
  resetForm();
  form.querySelector(`input[name="type"][value="${bill.type}"]`).checked = true;
  hsnChoice[bill.type] = Boolean(bill.hsn);
  set('date', bill.date);
  applyType(bill.type);
  // The saved number counts as the suggestion, as after a save.
  set('number', bill.number);
  defaults.number = bill.number ?? '';
  set('validUntil', bill.validUntil);
  set('reference', bill.reference);
  set('shipping', bill.shipping);
  const party = bill.party ?? {};
  set('partyName', party.name);
  set('partyContact', party.contact);
  set('partyAddress', party.address);
  set('partyPhone', party.phone);
  // The Gmail may have been changed in the saved list since the bill was saved.
  set('partyEmail', record.collection === 'quotations' ? record.customerEmail : party.email);
  set('partyGstin', party.gstin);
  field('partyState').value = party.state || HOME_STATE;
  set('discount', bill.discount);
  set('otherCharges', bill.otherCharges);
  field('roundOff').checked = Boolean(bill.roundOff);
  field('roundOff').dataset.touched = 'yes';
  set('terms', (bill.terms ?? []).join('\n'));
  const payment = bill.payment ?? {};
  for (const key of ['beneficiary', 'account', 'bank', 'branch', 'ifsc']) set(key, payment[key]);

  const rooms = bill.rooms;
  if (kind.rooms) field('useRooms').value = rooms ? 'yes' : 'no';
  if (rooms) {
    const first = rooms.rooms[0];
    set('roomCount', rooms.rooms.length);
    set('thickness', rooms.thickness);
    field('slab').value = rooms.slab ? 'yes' : 'no';
    field('roomLayout').value = rooms.layout || 'connected';
    field('sizeMode').value = rooms.rooms.every(room => ['length', 'breadth', 'height'].every(side => String(room[side]) === String(first[side]))) ? 'same' : 'different';
  }
  renderRoomFields();
  if (rooms) {
    roomSizes.querySelectorAll('.room-size').forEach((group, index) => {
      group.querySelectorAll('input').forEach(input => { input.value = rooms.rooms[index][input.dataset.dimension] ?? ''; });
    });
  }
  const extras = bill.extras;
  field('useExtras').value = extras ? 'yes' : 'no';
  if (extras) {
    set('extraPerRoom', extras.perRoom);
    set('extraRooms', extras.rooms.length || 1);
  }

  // Room rows come from the rooms, so a later room change still updates the
  // values the admin did not change; the saved values are then put back.
  items.replaceChildren();
  syncRoomItems();
  const roomRows = new Map([...items.children].filter(row => row.dataset.roomKey).map(row => [row.dataset.roomKey, row]));
  if (!roomRows.size) items.replaceChildren();
  for (const item of bill.items) {
    const values = { name: item.name, description: item.description, hsn: item.hsn, quantity: item.quantity, unit: item.unit, price: item.price, gst: String(item.gst) };
    const row = item.roomKey && roomRows.get(item.roomKey);
    if (row) {
      const { quantity, ...rest } = values;
      fill(row, rest);
    } else addItem(item.preset ? { preset: item.preset, ...values } : values);
  }
  if (!items.children.length) addItem();
  renumber();
  if (extras && !extraPicks.hidden) {
    extraPicks.querySelectorAll('input').forEach(box => { box.checked = extras.rooms.includes(Number(box.value)); });
  }

  saved = { id: record.id, type: bill.type };
  update();
  dirty = false;
  showTab('new');
  status.textContent = `Opened ${bill.number || 'the saved bill'}. Saving again updates this ${kind.label.toLowerCase()}.`;
}

// --- Tabs: New bill and Saved bills ---
const tabs = { new: document.querySelector('#tab-new'), saved: document.querySelector('#tab-saved') };
const panels = { new: document.querySelector('#new-bill'), saved: document.querySelector('#saved') };
function showTab(name) {
  for (const key of Object.keys(tabs)) {
    const on = key === name;
    tabs[key].setAttribute('aria-selected', String(on));
    tabs[key].tabIndex = on ? 0 : -1;
    panels[key].hidden = !on;
  }
}
const photoFor = preset => {
  const path = PRODUCTS.find(product => product.id === preset)?.image;
  return path ? photoData(path) : Promise.resolve('');
};
const savedList = initSaved({ openRecord, photoFor });
// "New bill" starts a clean bill, asking first if there are unsaved changes.
tabs.new.addEventListener('click', () => {
  if (dropChanges()) newBill();
  showTab('new');
});
tabs.saved.addEventListener('click', () => {
  showTab('saved');
  savedList.load();
});
// Arrow keys move between the tabs; Enter or Space opens one.
document.querySelector('#admin-tabs').addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  (event.target === tabs.new ? tabs.saved : tabs.new).focus();
});

// --- Start ---
resetForm();
