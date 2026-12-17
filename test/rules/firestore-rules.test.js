// Runs under `npm run test:rules`, against the Firestore emulator.
import test, { before, beforeEach, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, where, serverTimestamp } from 'firebase/firestore';
import { newCode } from '../../dist/codes.js';
import { estimateRecord } from '../../dist/records.js';
import { quoteInstallation } from '../../dist/installation-price.js';

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-jk', firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') } });
});
after(() => env.cleanup());

const quote = quoteInstallation([{ length: 10, breadth: 10, height: 8 }], 60, 'connected');
const customer = { name: 'Rakesh', phone: '98123 45678', business: '', city: 'Sonepat' };
const estimate = (email = '', overrides = {}) => ({
  ...estimateRecord({ quote, extras: null, customer, now: new Date(), number: 'Q-1', email }), createdAt: serverTimestamp(), ...overrides
});
const google = (email, provider = 'google.com') => ({ email, email_verified: true, firebase: { sign_in_provider: provider } });
const visitor = () => env.unauthenticatedContext().firestore();
const user = (email, provider) => env.authenticatedContext(email.replace(/\W/g, ''), google(email, provider)).firestore();
const owner = () => user('owner@gmail.com');
const rakesh = () => user('Rakesh@Gmail.com');
const seed = (path, data) => env.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), path), data));
const mine = db => query(collection(db, 'quotations'), where('customerEmail', '==', 'rakesh@gmail.com'));

beforeEach(async () => {
  await env.clearFirestore();
  await seed('admins/owner@gmail.com', {});
  await seed('quotations/RAKESHQUOT', { ...estimate('rakesh@gmail.com'), createdAt: new Date() });
  await seed('quotations/OTHERQUOTE', { ...estimate('other@gmail.com'), createdAt: new Date() });
  await seed('quotations/UNCLAIMED2', { ...estimate(''), createdAt: new Date() });
  await seed('quotations/ADMINBLANK', { ...estimate(''), source: 'admin', createdAt: new Date() });
  await seed('bills/b1', { type: 'invoice' });
  await seed('counters/invoice-2026-27', { next: 1 });
});

// --- Visitors (not logged in) ---
test('a visitor can save a correct estimate quotation with a blank email', () => assertSucceeds(setDoc(doc(visitor(), 'quotations', newCode()), estimate())));
test('a visitor cannot attach an email', () => assertFails(setDoc(doc(visitor(), 'quotations', newCode()), estimate('x@gmail.com'))));
test('a visitor cannot set a status', () => assertFails(setDoc(doc(visitor(), 'quotations', newCode()), estimate('', { status: 'confirmed' }))));
test('a visitor cannot add fields', () => assertFails(setDoc(doc(visitor(), 'quotations', newCode()), estimate('', { paid: true }))));
test('a visitor cannot pose as an admin quotation', () => assertFails(setDoc(doc(visitor(), 'quotations', newCode()), estimate('', { source: 'admin' }))));
test('a visitor must use a code as the id', () => assertFails(setDoc(doc(visitor(), 'quotations', 'abc'), estimate())));
test('a visitor cannot save a 51-letter name', () => assertFails(setDoc(doc(visitor(), 'quotations', newCode()), estimate('', { name: 'A'.repeat(51) }))));
test('a visitor cannot choose the saved time', () => assertFails(setDoc(doc(visitor(), 'quotations', newCode()), estimate('', { createdAt: new Date(2020, 0, 1) }))));
test('a visitor cannot read quotations', () => assertFails(getDoc(doc(visitor(), 'quotations/UNCLAIMED2'))));
test('a visitor cannot claim', () => assertFails(updateDoc(doc(visitor(), 'quotations/UNCLAIMED2'), { customerEmail: 'x@gmail.com' })));

// --- Customers ---
test('a signed-in customer saves under their own email, lower-case', () => assertSucceeds(setDoc(doc(rakesh(), 'quotations', newCode()), estimate('rakesh@gmail.com'))));
test('a signed-in customer cannot save with a blank email', () => assertFails(setDoc(doc(rakesh(), 'quotations', newCode()), estimate(''))));
test('a signed-in customer cannot save under someone else', () => assertFails(setDoc(doc(rakesh(), 'quotations', newCode()), estimate('other@gmail.com'))));
test('a customer lists their own quotations', () => assertSucceeds(getDocs(mine(rakesh()))));
test('a customer cannot list someone else’s', () => assertFails(getDocs(query(collection(rakesh(), 'quotations'), where('customerEmail', '==', 'other@gmail.com')))));
test('a customer cannot open someone else’s quotation', () => assertFails(getDoc(doc(rakesh(), 'quotations/OTHERQUOTE'))));
test('a customer cannot list everything', () => assertFails(getDocs(collection(rakesh(), 'quotations'))));
test('a customer cannot list unclaimed quotations', () => assertFails(getDocs(query(collection(rakesh(), 'quotations'), where('customerEmail', '==', '')))));
test('a customer claims an unclaimed quotation with its code', () => assertSucceeds(updateDoc(doc(rakesh(), 'quotations/UNCLAIMED2'), { customerEmail: 'rakesh@gmail.com' })));
test('a claimed quotation cannot be claimed again', () => assertFails(updateDoc(doc(rakesh(), 'quotations/OTHERQUOTE'), { customerEmail: 'rakesh@gmail.com' })));
test('a claim cannot change anything else', () => assertFails(updateDoc(doc(rakesh(), 'quotations/UNCLAIMED2'), { customerEmail: 'rakesh@gmail.com', status: 'completed' })));
test('an admin quotation cannot be claimed', () => assertFails(updateDoc(doc(rakesh(), 'quotations/ADMINBLANK'), { customerEmail: 'rakesh@gmail.com' })));
test('nobody claims into someone else’s account', () => assertFails(updateDoc(doc(rakesh(), 'quotations/UNCLAIMED2'), { customerEmail: 'other@gmail.com' })));
test('customers cannot read bills', () => assertFails(getDoc(doc(rakesh(), 'bills/b1'))));
test('customers cannot read counters', () => assertFails(getDoc(doc(rakesh(), 'counters/invoice-2026-27'))));
test('customers cannot read other people’s admin entries', () => assertFails(getDoc(doc(rakesh(), 'admins/owner@gmail.com'))));
test('a customer may look up their own admin entry', () => assertSucceeds(getDoc(doc(rakesh(), 'admins/rakesh@gmail.com'))));
test('a sign-in that is not Google is not trusted', () => assertFails(getDocs(mine(user('rakesh@gmail.com', 'password')))));

// --- Admins ---
test('admins read and list every quotation', async () => {
  await assertSucceeds(getDoc(doc(owner(), 'quotations/OTHERQUOTE')));
  await assertSucceeds(getDocs(collection(owner(), 'quotations')));
});
test('admins change status and customer email, and delete', async () => {
  await assertSucceeds(updateDoc(doc(owner(), 'quotations/UNCLAIMED2'), { status: 'dispatched', customerEmail: 'rakesh@gmail.com' }));
  await assertSucceeds(deleteDoc(doc(owner(), 'quotations/OTHERQUOTE')));
});
test('admins save their own quotations', () => assertSucceeds(setDoc(doc(collection(owner(), 'quotations')), { source: 'admin', status: 'sent', customerEmail: 'a@b.com', createdAt: serverTimestamp() })));
test('admins read and write bills and counters', async () => {
  await assertSucceeds(getDoc(doc(owner(), 'bills/b1')));
  await assertSucceeds(setDoc(doc(owner(), 'bills/b2'), { type: 'po' }));
  await assertSucceeds(setDoc(doc(owner(), 'counters/invoice-2026-27'), { next: 2 }));
});
test('admins cannot add admins', () => assertFails(setDoc(doc(owner(), 'admins/new@gmail.com'), {})));
test('nobody makes themselves an admin', () => assertFails(setDoc(doc(rakesh(), 'admins/rakesh@gmail.com'), {})));
