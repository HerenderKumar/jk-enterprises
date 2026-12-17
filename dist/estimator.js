import { estimateInstallation, quoteInstallation } from './installation-price.js';
import { quotationDetails, sendEnquiry } from './send-enquiry.js';
import { quoteExtras, sameSize, machineLines, extrasLine } from './extra-machines.js';
import { newCode } from './codes.js';
import { estimateRecord } from './records.js';
import { rememberRole, showAccountLinks } from './account-menu.js';

const form = document.querySelector('#installation-form');
const roomCount = document.querySelector('#room-count');
const fieldContainer = document.querySelector('#room-fields');
const result = document.querySelector('#estimate-result');
// The extras controls belong to #extras-form, so they are not part of the room form.
const extrasBox = document.querySelector('#extra-machines');
const roomFormEvent = event => event.target.form === form;
// Enter in an extras field must not submit (and reload) the page; the choice updates as it is typed.
document.querySelector('#extras-form').addEventListener('submit', event => event.preventDefault());
const dimensions = ['Length', 'Breadth', 'Height'];
const roomFields = [];
const sharedRoom = createRoom(1);
const modeGroup = document.querySelector('#size-mode');
const layoutField = document.querySelector('#room-layout-field');
const roomLayout = form.elements.roomLayout;
const dimensionHelp = document.querySelector('#dimension-help');
let previousMode = 'same';

function copyDimensions(source, destination) {
  const values = Array.from(source.querySelectorAll('input'), input => input.value);
  destination.querySelectorAll('input').forEach((input, index) => {
    input.value = values[index];
  });
}
const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0, minimumFractionDigits: 0
});

function createRoom(number) {
  const fields = document.createElement('fieldset');
  fields.className = 'estimate-room';
  const title = document.createElement('legend');
  title.textContent = `Room ${number}`;
  const row = document.createElement('div');
  row.className = 'room-dimensions';
  for (const dimension of dimensions) {
    const label = document.createElement('label');
    label.textContent = `${dimension} (ft)`;
    const input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'decimal';
    input.step = 'any';
    input.min = '0';
    input.required = true;
    input.name = `${dimension.toLowerCase()}-${number}`;
    label.append(input);
    row.append(label);
  }
  fields.append(title, row);
  return fields;
}

function syncRooms() {
  if (!roomCount.validity.valid) return;
  const count = roomCount.valueAsNumber;
  const same = form.elements.sizeMode.value === 'same';
  modeGroup.hidden = count === 1;
  layoutField.hidden = count === 1;
  if (same) {
    if (previousMode === 'different') copyDimensions(roomFields[0], sharedRoom);
    sharedRoom.querySelector('legend').textContent = count === 1 ? 'Room 1' : 'Dimensions for all ' + count + ' rooms';
    dimensionHelp.textContent = count === 1 ? 'Enter the inside dimensions in feet.' : 'Enter the inside dimensions once. They apply to every room.';
    fieldContainer.replaceChildren(sharedRoom);
  } else {
    while (roomFields.length < count) {
      const fields = createRoom(roomFields.length + 1);
      copyDimensions(sharedRoom, fields);
      roomFields.push(fields);
    }
    dimensionHelp.textContent = roomLayout.value === 'connected' && count > 1
      ? 'Enter the inside dimensions in feet, in the order the rooms sit side by side.'
      : 'Enter the inside dimensions of each room in feet.';
    fieldContainer.replaceChildren(...roomFields.slice(0, count));
  }
  previousMode = same ? 'same' : 'different';
}

syncRooms();
roomCount.addEventListener('input', syncRooms);
modeGroup.addEventListener('change', syncRooms);
roomLayout.addEventListener('change', syncRooms);
form.addEventListener('input', event => {
  if (!roomFormEvent(event)) return;
  result.replaceChildren();
  extrasBox.replaceChildren();
});
function readRooms() {
  const dimensionsByRoom = Array.from(fieldContainer.children, fields => {
    const [length, breadth, height] = Array.from(fields.querySelectorAll('input'), input => input.valueAsNumber);
    return { length, breadth, height };
  });
  return form.elements.sizeMode.value === 'same'
    ? Array.from({ length: roomCount.valueAsNumber }, () => ({ ...dimensionsByRoom[0] }))
    : dimensionsByRoom;
}

let previewModule;
let previewRevision = 0;
let timer;
function schedulePreview() {
  const revision = ++previewRevision;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const rooms = roomCount.validity.valid && form.checkValidity() ? readRooms() : [];
    const thickness = Number(form.elements.panel.value);
    const layout = roomLayout.value;
    let valid = rooms.length > 0;
    if (valid) {
      try { estimateInstallation(rooms, thickness, layout); } catch { valid = false; }
    }
    if (!valid && !previewModule) return;
    previewModule ??= import('./room-preview.js');
    try {
      const preview = await previewModule;
      if (revision === previewRevision) preview.showLayout(valid ? rooms : [], thickness, layout);
    } catch {
      document.querySelector('#preview-placeholder').textContent = 'The 3D preview is unavailable on this device.';
    }
  }, 160);
}

form.addEventListener('input', event => roomFormEvent(event) && schedulePreview());
form.addEventListener('change', event => roomFormEvent(event) && schedulePreview());
schedulePreview();

const quotationDialog = document.querySelector('#quotation');
const quotationForm = document.querySelector('#quotation-form');
const quotationStatus = quotationForm.querySelector('.form-status');
let quote;
let extras = null;

// --- Saving to the customer's account (Firebase loads only when needed) ---
const accountLine = document.querySelector('#account-line');
const loginButton = document.querySelector('#account-login');
let firebase = null;
const loadFirebase = () => (firebase ??= import('./firebase.js').then(module => { module.start(); return module; }));
const authReady = module => new Promise(resolve => { const stop = module.onUser(user => { stop(); resolve(user); }); });

// The signed-in user, or null. Firebase is not loaded just to find out, unless
// it already is or this tab has logged in.
async function currentUser() {
  if (!firebase && sessionStorage.getItem('jk-signed-in') !== '1') return null;
  return authReady(await loadFirebase());
}

async function showAccountLine() {
  const user = await currentUser().catch(() => null);
  if (user) accountLine.replaceChildren(`Saved to your account (${(await loadFirebase()).userEmail(user)})`);
  else accountLine.replaceChildren(loginButton);
}

loginButton.addEventListener('click', async () => {
  loginButton.disabled = true;
  quotationStatus.textContent = '';
  try {
    const module = await loadFirebase();
    try {
      const user = await module.signIn();
      if (user) {
        sessionStorage.setItem('jk-signed-in', '1');
        accountLine.replaceChildren(`Saved to your account (${module.userEmail(user)})`);
        rememberRole(await module.isAdmin(user).catch(() => false) ? 'admin' : 'customer');
        showAccountLinks();
      }
    } catch (error) {
      quotationStatus.textContent = module.signInMessage(error);
    }
  } catch {
    quotationStatus.textContent = 'Sign-in did not work. Try again.';
  } finally {
    loginButton.disabled = false;
  }
});

// Saved alongside the download; a failure never shows or holds anything up.
// The save uses whoever is really signed in, even if the PDF was made as signed out.
async function saveQuotation(code, details) {
  const module = await loadFirebase();
  const user = await authReady(module);
  const email = user ? module.userEmail(user) : '';
  await module.saveEstimate(code, estimateRecord({ ...details, email }));
}

function openQuotation() {
  quotationStatus.textContent = '';
  showAccountLine();
  quotationDialog.showModal();
  document.body.classList.add('dialog-open');
}

quotationForm.querySelector('.dialog-close').addEventListener('click', () => quotationDialog.close());
quotationDialog.addEventListener('close', () => document.body.classList.remove('dialog-open'));
quotationForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = quotationForm.querySelector('[type=submit]');
  const { trap, ...customer } = Object.fromEntries(Array.from(new FormData(quotationForm), ([name, value]) => [name, value.trim()]));
  button.disabled = true;
  quotationStatus.textContent = 'Preparing your quotation…';
  // Sent alongside the PDF, so neither can hold up or break the other.
  const sending = sendEnquiry({ type: 'quotation', ...customer, ...quotationDetails(quote, extras), trap });
  const now = new Date();
  // Logged out: the PDF gets the code the quotation is saved under.
  const user = await currentUser().catch(() => null);
  const code = user ? null : newCode();
  try {
    const { createQuotation, quotationContent } = await import('./quotation-pdf.js');
    saveQuotation(code ?? newCode(), { quote, extras, customer, now, number: quotationContent(quote, now).number }).catch(() => {});
    const { name, doc } = createQuotation(quote, customer, now, extras, code ? { code } : {});
    const url = URL.createObjectURL(doc.output('blob'));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    quotationStatus.textContent = 'Your quotation is downloaded.';
    quotationStatus.textContent = await sending
      ? 'Your quotation is downloaded, and JK Enterprises has received your details.'
      : 'Your quotation is downloaded. To go ahead, send it to JK Enterprises using the contact details on it.';
  } catch {
    quotationStatus.textContent = 'The quotation could not be prepared. Check your connection and try again.';
  } finally {
    button.disabled = false;
    quotationStatus.scrollIntoView({ block: 'nearest' });
  }
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const rooms = readRooms();
  try {
    quote = quoteInstallation(rooms, Number(form.elements.panel.value), roomLayout.value, { slab: form.elements.slab.value === 'yes' });
    const panel = document.createElement('p');
    panel.className = 'estimate-total';
    const label = document.createElement('span');
    label.textContent = 'Estimated installation total';
    const price = document.createElement('strong');
    price.textContent = currency.format(quote.total);
    panel.append(label, price);
    result.replaceChildren(panel);
    extrasBox.replaceChildren(extrasSection(quote));
  } catch (error) {
    const message = document.createElement('p');
    message.className = 'estimate-error';
    message.textContent = error.message;
    result.replaceChildren(message);
    extrasBox.replaceChildren();
  }
});

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

// An input owned by #extras-form, so the room form never sees it.
function extrasInput(properties) {
  const input = element('input', properties);
  input.setAttribute('form', 'extras-form');
  return input;
}

function choiceLabel(input, text) {
  return element('label', {}, input, text);
}

// Machines for each room, the optional extras, and the quotation button.
function extrasSection(quote) {
  const count = quote.rooms.length;
  const yes = extrasInput({ type: 'radio', name: 'extras', value: 'yes' });
  const no = extrasInput({ type: 'radio', name: 'extras', value: 'no', checked: true });
  const perRoom = extrasInput({ type: 'number', name: 'extraPerRoom', min: 1, max: 5, step: 1, value: 1, inputMode: 'numeric' });
  const fields = element('div', { className: 'extra-fields', hidden: true },
    element('label', {}, 'Extra machines in each room', perRoom));
  let roomCount = null;
  if (count > 1 && sameSize(quote)) {
    roomCount = extrasInput({ type: 'number', name: 'extraRooms', min: 1, max: count, step: 1, value: count, inputMode: 'numeric' });
    fields.append(element('label', {}, 'In how many rooms', element('span', { className: 'extra-of' }, roomCount, `of ${count}`)));
  } else if (count > 1) {
    fields.append(element('fieldset', { className: 'extra-rooms' }, element('legend', {}, 'Which rooms'),
      ...quote.rooms.map((room, index) => choiceLabel(
        extrasInput({ type: 'checkbox', name: 'extraRoom', value: String(index + 1) }), `Room ${index + 1} · ${room.machine.tons} ton`))));
  }
  const status = element('p', { className: 'extra-status' });
  status.setAttribute('role', 'status');
  fields.append(status);
  // The full amount with extra machines, shown like the estimate total.
  const fullAmount = element('strong');
  const fullTotal = element('p', { className: 'estimate-total extra-total', hidden: true },
    element('span', {}, 'Estimated total with extra machines'), fullAmount);

  // Returns { extras } or { error, field } for the current choice.
  const read = () => {
    if (!yes.checked) return { extras: null };
    let rooms = [1];
    if (roomCount) {
      const chosen = roomCount.valueAsNumber;
      if (!Number.isInteger(chosen) || chosen < 1 || chosen > count) return { error: `Choose from 1 to ${count} rooms.`, field: roomCount };
      rooms = Array.from({ length: chosen }, (_, index) => index + 1);
    } else if (count > 1) {
      rooms = Array.from(fields.querySelectorAll('[name=extraRoom]:checked'), box => Number(box.value));
    }
    try {
      return { extras: quoteExtras(quote, { perRoom: perRoom.valueAsNumber, rooms }) };
    } catch (error) {
      return { error: error.message, field: /each room/.test(error.message) ? perRoom : fields.querySelector('[name=extraRoom]') };
    }
  };
  const update = () => {
    fields.hidden = !yes.checked;
    const choice = read();
    status.textContent = choice.error ?? (choice.extras ? extrasLine(choice.extras) : '');
    fullTotal.hidden = !choice.extras;
    if (choice.extras) fullAmount.textContent = currency.format(choice.extras.grandTotal);
  };

  const download = element('button', { type: 'button', className: 'button quotation-open', textContent: 'Get quotation PDF' });
  download.addEventListener('click', () => {
    const choice = read();
    if (choice.error) {
      status.textContent = choice.error;
      choice.field?.focus();
      return;
    }
    extras = choice.extras;
    openQuotation();
  });

  const section = element('section', { className: 'extra-machines' },
    element('h3', {}, 'Machines for your rooms'),
    element('ul', { className: 'machine-list' }, ...machineLines(quote).map(line => element('li', {}, line))),
    element('fieldset', { className: 'extra-choice' }, element('legend', {}, 'Do you want extra machines?'), choiceLabel(no, 'No'), choiceLabel(yes, 'Yes')),
    fields,
    fullTotal,
    download);
  section.addEventListener('input', update);
  section.addEventListener('change', update);
  return section;
}
