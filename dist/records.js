// What is saved in Firestore for each quotation and bill. Saved quotations are
// snapshots: a PDF downloaded later is rebuilt from them, never priced again.
// Money is in whole paise.

export const ORDER_STEPS = [
  ['sent', 'Quotation sent'],
  ['confirmed', 'Order confirmed'],
  ['dispatched', 'Material dispatched'],
  ['installation', 'Installation'],
  ['completed', 'Completed']
];

// The steps a customer sees once a quotation became an order.
export function orderSteps(status) {
  const reached = ORDER_STEPS.findIndex(([value]) => value === status);
  return ORDER_STEPS.slice(1).map(([, label], index) => ({ label, done: reached >= index + 1, current: reached === index + 1 }));
}

// Firestore takes no undefined values, so every record goes through JSON.
const plain = value => JSON.parse(JSON.stringify(value));
const lower = email => String(email ?? '').trim().toLowerCase();
const trimmed = text => String(text ?? '').trim();

export function estimateRecord({ quote, extras, customer, now, number, email }) {
  const person = { name: trimmed(customer.name), phone: trimmed(customer.phone), business: trimmed(customer.business), city: trimmed(customer.city) };
  return plain({
    source: 'estimate', status: 'sent', customerEmail: lower(email), ...person, number,
    grandTotal: Math.round(quote.total * 100), extrasTotal: Math.round((extras?.total ?? 0) * 100),
    snapshot: { kind: 'estimate', quote, extras: extras ?? null, customer: person, madeAt: now.toISOString() }
  });
}

// Admin bills: quotations go where customers can see them; the rest are admin only.
export function billRecord(bill, totals) {
  const stored = plain({ ...bill, items: bill.items.map(({ image, ...item }) => item) });
  const party = bill.party ?? {};
  const common = { number: bill.number ?? '', name: trimmed(party.name), phone: trimmed(party.phone), grandTotal: totals.grandTotal, snapshot: { kind: 'bill', bill: stored } };
  if (bill.type === 'quotation') {
    return { collection: 'quotations', data: plain({ source: 'admin', status: 'sent', customerEmail: lower(party.email), ...common, business: '', city: '', extrasTotal: 0 }) };
  }
  return { collection: 'bills', data: plain({ type: bill.type, ...common }) };
}

// Puts each preset product's photo back; custom items have none.
export async function restorePhotos(bill, photoFor) {
  const items = await Promise.all(bill.items.map(async item => (item.preset ? { ...item, image: await photoFor(item.preset) } : item)));
  return { ...bill, items };
}

export function summary(record) {
  const { snapshot } = record;
  if (snapshot.kind === 'estimate') {
    const count = snapshot.quote.rooms.length;
    return `${count} ${count === 1 ? 'room' : 'rooms'} · ${snapshot.quote.thickness} mm panels`;
  }
  const names = snapshot.bill.items.map(item => item.name).filter(Boolean);
  const shown = names.slice(0, 2).join(', ');
  return names.length > 2 ? `${shown} and ${names.length - 2} more` : shown;
}
