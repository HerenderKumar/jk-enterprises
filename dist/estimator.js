import { estimateInstallation } from './installation-price.js';

const form = document.querySelector('#installation-form');
const roomCount = document.querySelector('#room-count');
const fieldContainer = document.querySelector('#room-fields');
const result = document.querySelector('#estimate-result');
const dimensions = ['Length', 'Breadth', 'Height'];
const roomFields = [];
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
  while (roomFields.length < count) roomFields.push(createRoom(roomFields.length + 1));
  fieldContainer.replaceChildren(...roomFields.slice(0, count));
}

syncRooms();
roomCount.addEventListener('input', syncRooms);
form.addEventListener('input', () => result.replaceChildren());
form.addEventListener('submit', event => {
  event.preventDefault();
  const rooms = Array.from(fieldContainer.children, fields => {
    const [length, breadth, height] = Array.from(fields.querySelectorAll('input'), input => input.valueAsNumber);
    return { length, breadth, height };
  });
  try {
    const total = estimateInstallation(rooms, Number(form.elements.panel.value));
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
