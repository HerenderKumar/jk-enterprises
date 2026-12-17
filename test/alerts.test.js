import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScript } from './fake-google.js';

const quotation = { type: 'quotation', name: 'Ramesh Kumar', phone: '98765 43210', business: '', city: 'Sonipat', details: '4 rooms, 100 mm panels, ₹24,20,775', rooms: 'Room 1: 30 × 20 × 10 ft' };
const enquiry = { type: 'enquiry', name: 'Asha', phone: '+91 91234 56789', business: 'Asha Farms', email: 'asha@example.com', details: 'Mushroom chamber, 20 pallets, needed by 2026-12-20' };
const parameters = google => google.sent.at(-1).message.template.components[0].parameters.map(({ text }) => text);

test('a quotation is saved, then alerted through the approved template', () => {
  const google = loadScript();
  assert.deepEqual(google.post(quotation), { ok: true });
  const row = google.lastRow();
  assert.equal(row.Type, 'Quotation request');
  assert.equal(row.Name, 'Ramesh Kumar');
  assert.equal(row.Phone, '+919876543210');
  assert.equal(row['Room sizes'], 'Room 1: 30 × 20 × 10 ft');
  assert.equal(row['WhatsApp alert'], 'Sent');
  assert.equal(google.sent.length, 1);
  const [{ url, options, message }] = google.sent;
  assert.equal(url, 'https://graph.facebook.com/v27.0/1234567890/messages');
  assert.equal(options.headers.Authorization, 'Bearer secret-token');
  assert.equal(message.messaging_product, 'whatsapp');
  assert.equal(message.to, '+919518294533');
  assert.equal(message.type, 'template');
  assert.equal(message.template.name, 'website_enquiry');
  assert.deepEqual(message.template.language, { code: 'en' });
  assert.deepEqual(parameters(google), ['quotation request', 'Ramesh Kumar', '+919876543210', 'Sonipat, 4 rooms, 100 mm panels, ₹24,20,775']);
});

test('an enquiry keeps the email in the sheet and the business in the alert', () => {
  const google = loadScript();
  google.post(enquiry);
  assert.equal(google.lastRow().Email, 'asha@example.com');
  assert.deepEqual(parameters(google), ['enquiry', 'Asha', '+919123456789', 'Asha Farms, Mushroom chamber, 20 pallets, needed by 2026-12-20']);
});

test('customer text is never stored as a sheet formula', () => {
  const google = loadScript();
  google.post({ ...enquiry, name: '=IMPORTXML("http://bad")', business: '+1', details: '=1+1' });
  const row = google.lastRow();
  assert.equal(row.Name, '=IMPORTXML("http://bad")');
  assert.equal(row.Business, '+1');
  assert.equal(row.Details, '=1+1');
});

test('line breaks, tabs and very long notes still make a message Meta accepts', () => {
  const google = loadScript();
  google.post({ ...enquiry, details: `First line\n\nsecond\tline      end ${'x'.repeat(3000)}` });
  const details = parameters(google)[3];
  assert.ok(details.startsWith('Asha Farms, First line second line end xxx'));
  assert.equal(details.length, 600);
  assert.ok(!/[\n\t]| {2}/.test(details));
});

test('the sheet has space for the sizes of 100 rooms', () => {
  const google = loadScript();
  const rooms = Array.from({ length: 100 }, (_, index) => `Room ${index + 1}: 100.25 × 100.25 × 100.25 ft`).join('; ');
  google.post({ ...quotation, rooms });
  assert.equal(google.lastRow()['Room sizes'], rooms);
});

test('an alert with nothing but a name and phone still has every value filled', () => {
  const google = loadScript();
  google.post({ type: 'enquiry', name: 'Asha', phone: '9123456789' });
  assert.deepEqual(parameters(google), ['enquiry', 'Asha', '+919123456789', 'None given']);
});

test('the same submission repeated within 10 minutes is saved and alerted once', () => {
  const google = loadScript();
  assert.deepEqual([google.post(quotation), google.post(quotation)], [{ ok: true }, { ok: true }]);
  assert.deepEqual([google.rows().length, google.sent.length], [1, 1]);
  google.now = new Date(google.now.getTime() + 11 * 60 * 1000);
  google.post(quotation);
  assert.deepEqual([google.rows().length, google.sent.length], [2, 2]);
});

test('a refused alert keeps the customer and records why', () => {
  const google = loadScript({ meta: () => ({ code: 401, body: JSON.stringify({ error: { message: 'Access token has expired', code: 190 } }) }) });
  assert.deepEqual(google.post(enquiry), { ok: true });
  assert.equal(google.lastRow()['WhatsApp alert'], 'Failed: Access token has expired (190)');
});

test('Meta being unreachable keeps the customer and records why', () => {
  const google = loadScript({ meta: () => { throw new Error('Address unavailable'); } });
  assert.deepEqual(google.post(enquiry), { ok: true });
  assert.equal(google.lastRow()['WhatsApp alert'], 'Failed: Address unavailable');
});

test('a missing setting is named in the sheet', () => {
  const google = loadScript({ properties: { PHONE_NUMBER_ID: undefined } });
  assert.deepEqual(google.post(enquiry), { ok: true });
  assert.equal(google.lastRow()['WhatsApp alert'], 'Failed: PHONE_NUMBER_ID is not set in Script Properties');
  assert.equal(google.sent.length, 0);
});

test('an entry that fills the hidden field is saved but not alerted', () => {
  const google = loadScript();
  assert.deepEqual(google.post({ ...enquiry, trap: 'http://spam' }), { ok: true });
  assert.equal(google.lastRow()['WhatsApp alert'], 'Looks like spam, no alert sent');
  assert.equal(google.sent.length, 0);
});

test('alerts stop at 50 a day, saving stops at 500, and both restart the next day', () => {
  const google = loadScript();
  const send = number => google.post({ ...enquiry, name: `Customer ${number}` });
  for (let number = 1; number <= 51; number++) send(number);
  assert.equal(google.sent.length, 50);
  assert.equal(google.lastRow()['WhatsApp alert'], 'Daily limit reached, no alert sent');
  for (let number = 52; number <= 500; number++) assert.equal(send(number).ok, true);
  assert.equal(send(501).ok, false);
  assert.equal(google.rows().length, 500);
  google.now = new Date('2026-12-15T10:00:00Z');
  assert.equal(send(502).ok, true);
  assert.equal(google.sent.length, 51);
});

test('spam entries do not use up the day\'s alerts', () => {
  const google = loadScript();
  for (let number = 1; number <= 60; number++) google.post({ ...enquiry, name: `Bot ${number}`, trap: 'x' });
  google.post(enquiry);
  assert.equal(google.sent.length, 1);
});

test('entries without a name, a usable phone or a known form are refused', () => {
  const google = loadScript();
  for (const bad of [{ ...enquiry, name: ' ' }, { ...enquiry, phone: '12345' }, { ...enquiry, phone: undefined }, { ...enquiry, type: 'other' }, 'not json', 'null']) {
    assert.deepEqual(google.post(bad), { ok: false });
  }
  assert.equal(google.rows().length, 0);
  assert.equal(google.sent.length, 0);
});

test('phone numbers are written so they can be tapped to call', () => {
  const google = loadScript();
  for (const [typed, stored] of [['9876543210', '+919876543210'], ['098765-43210', '+919876543210'], ['91 98765 43210', '+919876543210'], ['+971 50 123 4567', '+971501234567'], ['0130 2212345', '+911302212345']]) {
    google.post({ ...enquiry, phone: typed });
    assert.equal(google.lastRow().Phone, stored, typed);
  }
});

test('the test alert can be run again and again, and fails loudly', () => {
  const google = loadScript();
  google.testAlert();
  google.testAlert();
  assert.equal(google.sent.length, 2);
  assert.match(google.lastRow().Name, /^Test/);
  google.meta = () => ({ code: 400, body: JSON.stringify({ error: { message: 'Recipient phone number not in allowed list', code: 131030 } }) });
  assert.throws(() => google.testAlert(), /not in allowed list \(131030\)/);
});

// Email: every entry to JK's inbox; a copy to the customer when they gave an email.
const toJK = google => google.emails.filter(email => email.to === 'jkcoldstorage.snpt@gmail.com');
const copies = google => google.emails.filter(email => email.to !== 'jkcoldstorage.snpt@gmail.com');

test('each entry is emailed to JK, and a reply goes to the customer', () => {
  const google = loadScript();
  google.post(enquiry);
  const [email] = toJK(google);
  assert.equal(toJK(google).length, 1);
  assert.equal(email.subject, 'Website enquiry: Asha, +919123456789');
  assert.equal(email.replyTo, 'asha@example.com');
  assert.equal(email.name, 'JK Enterprises website');
  for (const line of ['Name: Asha', 'Phone: +919123456789', 'Business: Asha Farms', 'Email: asha@example.com', 'Details: Mushroom chamber, 20 pallets, needed by 2026-12-20']) {
    assert.ok(email.body.includes(line), line);
  }
  assert.equal(google.lastRow()['Email alert'], 'Sent');
});

test('a quotation email carries the room sizes, and no reply address when none was given', () => {
  const google = loadScript();
  google.post(quotation);
  const [email] = toJK(google);
  assert.equal(email.subject, 'Website quotation request: Ramesh Kumar, +919876543210');
  assert.equal(email.replyTo, undefined);
  assert.ok(email.body.includes('Room sizes: Room 1: 30 × 20 × 10 ft'));
  assert.ok(email.body.includes('City: Sonipat'));
});

test('the customer gets a copy of what they sent, with replies going to JK', () => {
  const google = loadScript();
  google.post({ ...quotation, email: 'ramesh@example.com' });
  const [copy] = copies(google);
  assert.equal(copies(google).length, 1);
  assert.equal(copy.to, 'ramesh@example.com');
  assert.equal(copy.subject, 'JK Enterprises has your quotation request');
  assert.equal(copy.replyTo, 'jkcoldstorage.snpt@gmail.com');
  assert.equal(copy.name, 'JK Enterprises');
  assert.ok(copy.body.startsWith('Hello Ramesh Kumar,'));
  assert.ok(copy.body.includes('+919876543210'));
  assert.ok(copy.body.includes('4 rooms, 100 mm panels, ₹24,20,775'));
  assert.ok(copy.body.includes('Room 1: 30 × 20 × 10 ft'));
  assert.ok(copy.body.includes('+91 95182 94533'));
  assert.equal(google.lastRow()['Customer copy'], 'Sent');
  google.post({ ...enquiry, name: 'Asha B' });
  assert.equal(copies(google).at(-1).subject, 'JK Enterprises has your enquiry');
});

test('no copy without a usable email address', () => {
  const google = loadScript();
  google.post(quotation);
  assert.equal(google.lastRow()['Customer copy'], 'No email given');
  google.post({ ...enquiry, email: 'asha at example' });
  assert.equal(google.lastRow()['Customer copy'], 'Not a usable email address');
  assert.equal(copies(google).length, 0);
  assert.equal(toJK(google).length, 2);
});

test('web links typed by the customer are left out of their copy', () => {
  const google = loadScript();
  google.post({ ...enquiry, name: 'Win www.prize.example now', details: 'Visit https://spam.example/x or cheap-pills.biz today, 20.5 tonnes' });
  const [copy] = copies(google);
  assert.ok(!/prize\.example|spam\.example|cheap-pills\.biz|https?:/.test(copy.body), copy.body);
  assert.ok(copy.body.includes('20.5 tonnes'));
  assert.ok(toJK(google)[0].body.includes('https://spam.example/x'), 'JK still sees exactly what was typed');
});

test('copies stop at 20 a day and one per address a day, and restart the next day', () => {
  const google = loadScript();
  for (let number = 1; number <= 3; number++) google.post({ ...enquiry, name: `Asha ${number}` });
  assert.equal(copies(google).length, 1);
  assert.equal(google.lastRow()['Customer copy'], 'Already sent one to this address today');
  for (let number = 1; number <= 25; number++) google.post({ ...enquiry, name: `Customer ${number}`, email: `customer${number}@example.com` });
  assert.equal(copies(google).length, 20);
  assert.equal(google.lastRow()['Customer copy'], 'Daily limit reached, no copy sent');
  google.now = new Date('2026-12-15T10:00:00Z');
  google.post({ ...enquiry, name: 'Asha again' });
  assert.equal(copies(google).length, 21);
});

test('spam and over-limit entries are not emailed at all', () => {
  const google = loadScript();
  google.post({ ...enquiry, trap: 'x' });
  assert.equal(google.emails.length, 0);
  assert.equal(google.lastRow()['Email alert'], 'Looks like spam, no alert sent');
  assert.equal(google.lastRow()['Customer copy'], 'Looks like spam, no alert sent');
  for (let number = 1; number <= 51; number++) google.post({ ...quotation, name: `Customer ${number}` });
  assert.equal(toJK(google).length, 50);
});

test('email works before WhatsApp is set up', () => {
  const google = loadScript({ properties: { WHATSAPP_TOKEN: undefined, PHONE_NUMBER_ID: undefined, ALERT_TO: undefined } });
  assert.deepEqual(google.post(enquiry), { ok: true });
  assert.equal(google.lastRow()['WhatsApp alert'], 'Not set up');
  assert.equal(google.lastRow()['Email alert'], 'Sent');
  assert.equal(google.sent.length, 0);
  google.testAlert();
  assert.equal(toJK(google).length, 2);
});

test('the test alert says what is missing when nothing is set up', () => {
  const google = loadScript({ properties: { WHATSAPP_TOKEN: undefined, PHONE_NUMBER_ID: undefined, ALERT_TO: undefined, ALERT_EMAIL: undefined } });
  assert.throws(() => google.testAlert(), /ALERT_EMAIL/);
  assert.equal(google.lastRow()['Email alert'], 'Not set up');
});

test('an email that fails keeps the customer and records why', () => {
  const google = loadScript({ mail: () => { throw new Error('Service invoked too many times for one day: email.'); } });
  assert.deepEqual(google.post(enquiry), { ok: true });
  assert.equal(google.lastRow()['Email alert'], 'Failed: Service invoked too many times for one day: email.');
  assert.equal(google.lastRow()['Customer copy'], 'Failed: Service invoked too many times for one day: email.');
  assert.equal(google.lastRow()['WhatsApp alert'], 'Sent');
});
