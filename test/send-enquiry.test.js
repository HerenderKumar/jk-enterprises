import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { quoteInstallation } from '../dist/installation-price.js';
import { quotationDetails, sendEnquiry } from '../dist/send-enquiry.js';
import { quoteExtras } from '../dist/extra-machines.js';

async function serve(context, handler) {
  const server = http.createServer((request, response) => {
    let body = '';
    request.on('data', part => { body += part; }).on('end', () => handler(request, response, body));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  context.after(() => { server.closeAllConnections(); server.close(); });
  return `http://127.0.0.1:${server.address().port}/`;
}

test('a quotation is summed up in one line, with the room sizes kept separately', () => {
  const fourRooms = Array(4).fill({ length: 30, breadth: 20, height: 10 });
  const four = quotationDetails(quoteInstallation(fourRooms, 100, 'connected'));
  assert.equal(four.details, '4 rooms, 100 mm panels, ₹24,20,775');
  assert.equal(four.rooms, 'Room 1: 30 × 20 × 10 ft; Room 2: 30 × 20 × 10 ft; Room 3: 30 × 20 × 10 ft; Room 4: 30 × 20 × 10 ft (shared walls)');
  const separate = quotationDetails(quoteInstallation(fourRooms.slice(0, 2), 60, 'separate'));
  assert.match(separate.rooms, /ft \(separate rooms\)$/);
  const one = quotationDetails(quoteInstallation(fourRooms.slice(0, 1), 80));
  assert.match(one.details, /^1 room, 80 mm panels, ₹/);
  assert.equal(one.rooms, 'Room 1: 30 × 20 × 10 ft');
});

test('details are posted as plain text, which Google accepts from another site', async context => {
  let received;
  const url = await serve(context, (request, response, body) => {
    received = { method: request.method, type: request.headers['content-type'], body: JSON.parse(body) };
    response.end('{"ok":true}');
  });
  assert.equal(await sendEnquiry({ type: 'enquiry', name: 'Asha' }, url), true);
  assert.equal(received.method, 'POST');
  assert.match(received.type, /^text\/plain/);
  assert.deepEqual(received.body, { type: 'enquiry', name: 'Asha' });
});

test('anything other than a clear yes counts as not sent', async context => {
  const replies = ['{"ok":false}', '<html>Error</html>', 'null'];
  const url = await serve(context, (request, response) => response.end(replies.shift()));
  for (let count = replies.length; count > 0; count--) assert.equal(await sendEnquiry({}, url), false);
  assert.equal(await sendEnquiry({}, 'http://127.0.0.1:1/'), false);
  assert.equal(await sendEnquiry({}, ''), false);
});

test('a reply that never comes counts as not sent', async context => {
  const url = await serve(context, () => {});
  assert.equal(await sendEnquiry({}, url, 50), false);
});

test('chosen extra machines are added to the quotation summary', () => {
  const eight = quoteInstallation(Array(8).fill({ length: 15, breadth: 10, height: 10 }), 60, 'separate');
  const all = quoteExtras(eight, { perRoom: 1, rooms: [1, 2, 3, 4, 5, 6, 7, 8] });
  assert.equal(quotationDetails(eight, all).details, '8 rooms, 60 mm panels, ₹19,06,010; extra machines: 8 × 2 ton, ₹8,80,000; total with extra machines ₹27,86,010');
  assert.equal(quotationDetails(eight, null).details, '8 rooms, 60 mm panels, ₹19,06,010');
  const mixed = quoteInstallation([{ length: 30, breadth: 10, height: 8 }, { length: 50, breadth: 8, height: 10 }], 80, 'separate');
  assert.match(quotationDetails(mixed, quoteExtras(mixed, { perRoom: 2, rooms: [1, 2] })).details, /; extra machines: 2 × 2 ton \+ 2 × 3 ton, ₹4,90,000; total with extra machines ₹[\d,]+$/);
});

test('the floor slab is named in the quotation summary when chosen', () => {
  const room = [{ length: 10, breadth: 10, height: 8 }];
  assert.equal(quotationDetails(quoteInstallation(room, 60, 'connected', { slab: true })).details, '1 room, 60 mm panels with floor slab, ₹2,02,984');
  assert.equal(quotationDetails(quoteInstallation(room, 60, 'connected')).details, '1 room, 60 mm panels, ₹1,92,954');
});
