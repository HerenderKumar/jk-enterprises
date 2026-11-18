const PANEL_RATES = new Map([[60, 1800], [80, 2100]]);
const MACHINES = [
  { tons: 3, price: 103500 },
  { tons: 5, price: 220000 }
];
const DOOR_AREA_FT2 = 6 * 3;

function refrigerationPrice(room) {
  const requiredTons = room.length * room.breadth / 100;
  const choices = MACHINES.map(machine => {
    const count = Math.max(1, Math.ceil(requiredTons / machine.tons));
    return { capacity: count * machine.tons, cost: count * machine.price };
  });
  choices.sort((a, b) => a.capacity - b.capacity || b.cost - a.cost);
  return choices[0].cost;
}

export function estimateInstallation(rooms, thickness) {
  if (!rooms.length || !PANEL_RATES.has(thickness)) throw new Error('Choose a room count and panel thickness.');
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
    const lengthwiseArea = length * height;
    const endWalls = 2 * breadth * height;
    panelArea += horizontalArea + lengthwiseArea + endWalls - DOOR_AREA_FT2;
    if (index > 0) {
      // Adjacent rooms meet along their breadth and share only the overlapping wall.
      const neighbor = rooms[index - 1];
      panelArea -= Math.min(breadth, neighbor.breadth) * Math.min(height, neighbor.height);
    }
    equipment += refrigerationPrice(room);
  }
  const total = panelArea / 10.76 * PANEL_RATES.get(thickness) * 1.18 + equipment;
  if (!Number.isSafeInteger(Math.round(total))) throw new Error('Check the room dimensions and try again.');
  return total;
}
