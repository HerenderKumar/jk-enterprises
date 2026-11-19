import { estimateInstallation } from './installation-price.js';

const form = document.querySelector('#installation-form');
const roomCount = document.querySelector('#room-count');
const fieldContainer = document.querySelector('#room-fields');
const result = document.querySelector('#estimate-result');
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
form.addEventListener('input', () => result.replaceChildren());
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

form.addEventListener('input', schedulePreview);
form.addEventListener('change', schedulePreview);
schedulePreview();

form.addEventListener('submit', event => {
  event.preventDefault();
  const rooms = readRooms();
  try {
    const total = estimateInstallation(rooms, Number(form.elements.panel.value), roomLayout.value);
    const panel = document.createElement('p');
    panel.className = 'estimate-total';
    const label = document.createElement('span');
    label.textContent = 'Estimated installation total';
    const price = document.createElement('strong');
    price.textContent = currency.format(total);
    panel.append(label, price);
    result.replaceChildren(panel);
  } catch (error) {
    const message = document.createElement('p');
    message.className = 'estimate-error';
    message.textContent = error.message;
    result.replaceChildren(message);
  }
});
