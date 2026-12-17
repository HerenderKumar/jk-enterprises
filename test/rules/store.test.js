// Runs under `npm run test:rules`: the pages' Firebase functions against the emulators.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { signInWithCredential, GoogleAuthProvider, signOut } from 'firebase/auth';
import {
  start, isAdmin, signInMessage, saveEstimate, myQuotations, claimQuotation,
  saveRecord, takeNumber, setStatus, listRecords
} from '../../src/firebase/index.js';
import { newCode } from '../../dist/codes.js';
import { estimateRecord, billRecord } from '../../dist/records.js';
import { quoteInstallation } from '../../dist/installation-price.js';
import { billTotals, HOME_STATE } from '../../dist/bill-maths.js';

const FIRESTORE = 'http://127.0.0.1:8080', AUTH = 'http://127.0.0.1:9099', PROJECT = 'demo-jk';
const owner = { headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' } };
let auth;

const signInAs = async email => {
  await signOut(auth);
  const token = JSON.stringify({ sub: email.replace(/\W/g, ''), email, email_verified: true });
  return (await signInWithCredential(auth, GoogleAuthProvider.credential(token))).user;
};
const record = (email = '') => estimateRecord({
  quote: quoteInstallation([{ length: 10, breadth: 10, height: 8 }], 60, 'connected'),
  extras: null, customer: { name: 'Rakesh', phone: '98123 45678', business: '', city: 'Sonepat' }, now: new Date(), number: 'Q-1', email
});
const bill = {
  type: 'quotation', number: 'Quote/2026-27/1', date: '2026-12-15',
  party: { name: 'Shree Ram', phone: '98123 45678', email: 'rakesh@gmail.com', state: HOME_STATE },
  items: [{ preset: 'door', name: 'Cold room door', quantity: '1', price: '45000', gst: 18 }]
};

before(() => { ({ auth } = start()); });
beforeEach(async () => {
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  await fetch(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/admins?documentId=owner@gmail.com`, { method: 'POST', body: '{"fields":{}}', ...owner });
  await signOut(auth);
});

test('a quotation saved while logged out can be claimed once with its code', async () => {
  const code = newCode();
  await saveEstimate(code, record());
  await signInAs('rakesh@gmail.com');
  assert.equal(await claimQuotation(code, 'rakesh@gmail.com'), true);
  const mine = await myQuotations('rakesh@gmail.com');
  assert.deepEqual(mine.map(entry => entry.id), [code]);
  assert.equal(await claimQuotation(code, 'rakesh@gmail.com'), false);
  assert.equal(await claimQuotation('K7QFM2XP9A', 'rakesh@gmail.com'), false);
});

test('bill numbers carry on, and start again in a new financial year', async () => {
  await signInAs('owner@gmail.com');
  assert.equal(await takeNumber('invoice', new Date(2026, 11, 15)), 'INV/2026-27/1');
  assert.equal(await takeNumber('invoice', new Date(2026, 11, 15)), 'INV/2026-27/2');
  assert.equal(await takeNumber('invoice', new Date(2027, 3, 1)), 'INV/2027-28/1');
});

test('saving an opened quotation again keeps its status, email and saved time', async () => {
  await signInAs('owner@gmail.com');
  const id = await saveRecord(billRecord(bill, billTotals(bill)));
  await setStatus(id, 'dispatched');
  const [before] = (await listRecords()).filter(entry => entry.id === id);
  const changed = { ...bill, party: { ...bill.party, email: '' }, items: [{ ...bill.items[0], quantity: '2' }] };
  assert.equal(await saveRecord(billRecord(changed, billTotals(changed)), id), id);
  const [after] = (await listRecords()).filter(entry => entry.id === id);
  assert.equal(after.status, 'dispatched');
  assert.equal(after.customerEmail, 'rakesh@gmail.com');
  assert.equal(after.createdAt.toMillis(), before.createdAt.toMillis());
  assert.equal(after.snapshot.bill.items[0].quantity, '2');
  assert.equal(after.collection, 'quotations');
});

test('only listed Google addresses are admins', async () => {
  assert.equal(await isAdmin(await signInAs('owner@gmail.com')), true);
  assert.equal(await isAdmin(await signInAs('rakesh@gmail.com')), false);
  assert.equal(await isAdmin(null), false);
});

test('sign-in messages: closing the pop-up says nothing; a blocked pop-up says how to fix it', () => {
  assert.equal(signInMessage({ code: 'auth/popup-closed-by-user' }), '');
  assert.equal(signInMessage({ code: 'auth/cancelled-popup-request' }), '');
  assert.equal(signInMessage({ code: 'auth/popup-blocked' }), 'Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.');
  assert.equal(signInMessage({ code: 'auth/network-request-failed' }), 'Sign-in did not work. Try again.');
});
