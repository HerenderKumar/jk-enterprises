const PANEL_RATES = new Map([[60, 1850], [80, 2100]]);
const MACHINES = [
  { tons: 2, price: 110000 },
  { tons: 3, price: 135000 },
  { tons: 5, price: 220000 }
];
const DOOR_AREA_FT2 = 6 * 3;

export function selectRefrigeration(room) {
  const requiredTons = room.length * room.breadth / 100;
  const choices = MACHINES.map(machine => {
    const count = Math.max(1, Math.ceil(requiredTons / machine.tons));
    return { tons: machine.tons, count, capacity: count * machine.tons, cost: count * machine.price };
  });
  // Cheapest set that covers the room; at the same price, fewer machines.
  choices.sort((a, b) => a.cost - b.cost || a.count - b.count);
  return choices[0];
}

export function estimateInstallation(rooms, thickness, layout = 'connected') {
  if (!rooms.length || !PANEL_RATES.has(thickness)) throw new Error('Choose a room count and panel thickness.');
  if (layout !== 'connected' && layout !== 'separate') throw new Error('Choose the room layout.');
  let panelArea = 0;
  let equipment = 0;
  for (const [index, room] of rooms.entries()) {
    const { length, breadth, height } = room;
    if (![length, breadth, height].every(value => Number.isFinite(value) && value > 0)) {
      throw new Error(`Enter positive dimensions for room ${index + 1}.`);
    }
    if (height < 6 || Math.max(length, breadth) < 3) {
      throw new Error(`Room ${index + 1} must fit a door 6 ft high and 3 ft wide.`);
    }
    const horizontalArea = length * breadth;
    const sideWalls = 2 * length * height;
    const endWalls = 2 * breadth * height;
    panelArea += horizontalArea + sideWalls + endWalls - DOOR_AREA_FT2;
    if (layout === 'connected' && index > 0) {
      // Adjacent rooms meet along their length and share only the overlapping wall.
      const neighbor = rooms[index - 1];
      panelArea -= Math.min(length, neighbor.length) * Math.min(height, neighbor.height);
    }
    equipment += selectRefrigeration(room).cost;
  }
  const billableSquareMetres = Math.ceil(panelArea / 10.76);
  const total = billableSquareMetres * PANEL_RATES.get(thickness) * 1.18 + equipment;
  if (!Number.isSafeInteger(Math.round(total))) throw new Error('Check the room dimensions and try again.');
  return total;
}
