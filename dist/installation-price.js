const PANEL_RATES = new Map([[60, 1850], [80, 2100], [100, 2250], [150, 2850]]);
const MACHINES = [
  { tons: 2, price: 110000 },
  { tons: 3, price: 135000 },
  { tons: 5, price: 220000 }
];
const DOOR_AREA_FT2 = 6 * 3;
// The floor slab has one rate per m², whatever the panel thickness.
const SLAB_RATE = 850;

export function selectRefrigeration(room) {
  // One ton per 100 sq ft of floor for rooms up to 10 ft high; taller rooms hold
  // more air, so their tonnage grows in step with the height.
  const requiredTons = room.length * room.breadth / 100 * Math.max(1, room.height / 10);
  const choices = MACHINES.map(machine => {
    const count = Math.max(1, Math.ceil(requiredTons / machine.tons));
    return { tons: machine.tons, price: machine.price, count, capacity: count * machine.tons, cost: count * machine.price };
  });
  // Cheapest set that covers the room; at the same price, the set closest to the
  // need (two 2-ton for 4 tons, not an oversized 5-ton), then fewer machines.
  choices.sort((a, b) => a.cost - b.cost || a.capacity - b.capacity || a.count - b.count);
  return choices[0];
}

// slab: add a floor slab under every room (length × breadth, like the ceiling).
export function quoteInstallation(rooms, thickness, layout = 'connected', { slab = false } = {}) {
  if (!rooms.length || !PANEL_RATES.has(thickness)) throw new Error('Choose a room count and panel thickness.');
  if (layout !== 'connected' && layout !== 'separate') throw new Error('Choose the room layout.');
  let panelArea = 0;
  let floorArea = 0;
  let equipment = 0;
  const quotedRooms = [];
  for (const [index, room] of rooms.entries()) {
    const { length, breadth, height } = room;
    if (![length, breadth, height].every(value => Number.isFinite(value) && value > 0)) {
      throw new Error(`Enter positive dimensions for room ${index + 1}.`);
    }
    if (height < 6 || Math.max(length, breadth) < 3) {
      throw new Error(`Room ${index + 1} must fit a door 6 ft high and 3 ft wide.`);
    }
    const horizontalArea = length * breadth;
    floorArea += horizontalArea;
    const sideWalls = 2 * length * height;
    const endWalls = 2 * breadth * height;
    panelArea += horizontalArea + sideWalls + endWalls - DOOR_AREA_FT2;
    if (layout === 'connected' && index > 0) {
      // Adjacent rooms meet along their length and share only the overlapping wall.
      const neighbor = rooms[index - 1];
      panelArea -= Math.min(length, neighbor.length) * Math.min(height, neighbor.height);
    }
    const machine = selectRefrigeration(room);
    equipment += machine.cost;
    quotedRooms.push({ length, breadth, height, machine });
  }
  const billableSquareMetres = Math.ceil(panelArea / 10.76);
  const rate = PANEL_RATES.get(thickness);
  // The slab is rounded up on its own, so the wall and ceiling figures stay as they are.
  const slabArea = slab ? Math.ceil(floorArea / 10.76) : 0;
  const slabAmount = slabArea * SLAB_RATE;
  const panels = billableSquareMetres * rate;
  const total = Math.round((panels + slabAmount) * 1.18 + equipment);
  if (!Number.isSafeInteger(total)) throw new Error('Check the room dimensions and try again.');
  const subtotal = panels + slabAmount + equipment;
  const machines = MACHINES.map(({ tons, price }) => {
    const matching = quotedRooms.flatMap((room, index) => room.machine.tons === tons ? [index + 1] : []);
    const count = matching.reduce((sum, number) => sum + quotedRooms[number - 1].machine.count, 0);
    return { tons, price, count, cost: count * price, rooms: matching };
  }).filter(machine => machine.count > 0);
  return {
    rooms: quotedRooms, layout, thickness, area: billableSquareMetres, rate, panels,
    slab: slab ? { area: slabArea, rate: SLAB_RATE, amount: slabAmount } : null,
    machines, subtotal, gst: total - subtotal, total
  };
}

// The admin bill maker starts its product list from these prices.
export const PRICE_LIST = { panels: PANEL_RATES, slab: SLAB_RATE, machines: MACHINES };

export function estimateInstallation(rooms, thickness, layout) {
  return quoteInstallation(rooms, thickness, layout).total;
}
