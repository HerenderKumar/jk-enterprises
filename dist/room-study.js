const study = document.querySelector('.room-study');
const pins = [...study.querySelectorAll('[data-part]')];
const readout = study.querySelector('.study-readout');
const components = {
  cooling: ['Refrigeration unit', 'The evaporator fans circulate cooled air through the room.'],
  door: ['Insulated sliding door', 'The thick door panel and perimeter seal close off the entrance between deliveries.'],
  racks: ['Pallet racks', 'Raised storage keeps stock off the floor and leaves an aisle for loading and inspection.']
};
let selected = pins.findIndex(pin => pin.getAttribute('aria-pressed') === 'true');

function inspect(index) {
  selected = (index + pins.length) % pins.length;
  const active = pins[selected];
  const [title, detail] = components[active.dataset.part];
  pins.forEach(pin => pin.setAttribute('aria-pressed', String(pin === active)));
  study.style.setProperty('--focus-x', active.style.getPropertyValue('--x'));
  study.style.setProperty('--focus-y', active.style.getPropertyValue('--y'));
  study.classList.add('inspecting');
  readout.querySelector('h2').textContent = title;
  readout.querySelector('p').textContent = detail;
}
pins.forEach((pin, index) => pin.addEventListener('click', () => inspect(index)));
study.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => inspect(selected + Number(button.dataset.step)));
});
study.querySelector('.study-pins').hidden = false;
study.querySelector('.study-controls').hidden = false;
