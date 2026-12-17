// Extra machines a customer may add on top of the calculated ones. Each extra
// is the same machine the calculator picked for its room, at the same price.
const MAX_PER_ROOM = 5;
const rupees = value => `₹${value.toLocaleString('en-IN')}`;
const machineText = ({ count, tons }) => `${count} × ${tons} ton`;

export function sameSize({ rooms }) {
  const [first] = rooms;
  return rooms.every(room => room.length === first.length && room.breadth === first.breadth && room.height === first.height);
}

// rooms are 1-based room numbers. Throws with a message for the customer.
export function quoteExtras(quote, { perRoom, rooms }) {
  if (!Number.isInteger(perRoom) || perRoom < 1 || perRoom > MAX_PER_ROOM) {
    throw new Error(`Choose 1 to ${MAX_PER_ROOM} extra machines for each room.`);
  }
  if (!rooms?.length) throw new Error('Tick at least one room.');
  const count = quote.rooms.length;
  const chosen = [...rooms].sort((a, b) => a - b);
  if (chosen.some((room, index) => !Number.isInteger(room) || room < 1 || room > count || room === chosen[index - 1])) {
    throw new Error(`Choose rooms from 1 to ${count}.`);
  }
  const bySize = new Map();
  for (const room of chosen) {
    const { tons, price } = quote.rooms[room - 1].machine;
    const entry = bySize.get(tons) ?? { tons, price, count: 0, cost: 0, rooms: [] };
    entry.count += perRoom;
    entry.cost = entry.count * price;
    entry.rooms.push(room);
    bySize.set(tons, entry);
  }
  const machines = [...bySize.values()].sort((a, b) => a.tons - b.tons);
  const total = machines.reduce((sum, machine) => sum + machine.cost, 0);
  // grandTotal is what the customer pays with the main quotation.
  return { perRoom, rooms: chosen, machines, total, grandTotal: quote.total + total };
}

export function machineLines(quote) {
  const { rooms } = quote;
  if (rooms.length > 1 && sameSize(quote)) return [`Rooms 1–${rooms.length}: ${machineText(rooms[0].machine)} each`];
  return rooms.map((room, index) => `Room ${index + 1}: ${machineText(room.machine)}`);
}

export function extrasLine({ machines, total }) {
  return `Extra machines: ${machines.map(machineText).join(' + ')} = ${rupees(total)}`;
}
