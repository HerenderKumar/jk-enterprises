// Saved quotations and bills. What each record holds is shaped in dist/records.js;
// who may do what is decided by firestore.rules.
import {
  doc, collection, setDoc, addDoc, updateDoc, deleteDoc, getDocs, query, where, orderBy, limit,
  runTransaction, serverTimestamp
} from 'firebase/firestore/lite';
import { start } from './app.js';
import { billNumber, financialYear } from '../../dist/bill-maths.js';

const db = () => start().db;
const newestFirst = (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);

// The id is the quotation code (dist/codes.js).
export const saveEstimate = (code, record) => setDoc(doc(db(), 'quotations', code), { ...record, createdAt: serverTimestamp() });

// Sorted here, so Firestore needs no extra index.
export async function myQuotations(email) {
  const found = await getDocs(query(collection(db(), 'quotations'), where('customerEmail', '==', email)));
  return found.docs.map(entry => ({ id: entry.id, ...entry.data() })).sort(newestFirst);
}

// False when there is no quotation with that code, or it is already claimed.
export async function claimQuotation(code, email) {
  try {
    await updateDoc(doc(db(), 'quotations', code), { customerEmail: email });
    return true;
  } catch (error) {
    if (['not-found', 'permission-denied'].includes(error.code)) return false;
    throw error;
  }
}

// Creates a record, or updates the opened one. An update keeps its status,
// saved time and customer email (unless a new email was typed).
export async function saveRecord({ collection: name, data }, id = null) {
  if (!id) return (await addDoc(collection(db(), name), { ...data, createdAt: serverTimestamp() })).id;
  const { status, createdAt, source, customerEmail, ...changes } = data;
  await updateDoc(doc(db(), name, id), customerEmail ? { ...changes, customerEmail } : changes);
  return id;
}

// The next number for a bill type in the bill date's financial year.
export function takeNumber(type, date) {
  const counter = doc(db(), 'counters', `${type}-${financialYear(date)}`);
  return runTransaction(db(), async transaction => {
    const found = await transaction.get(counter);
    const next = found.exists() ? found.data().next : 1;
    transaction.set(counter, { next: next + 1 });
    return billNumber(type, date, next);
  });
}

// The latest 500 quotations and bills together, newest first.
export async function listRecords() {
  const latest = name => getDocs(query(collection(db(), name), orderBy('createdAt', 'desc'), limit(500)))
    .then(found => found.docs.map(entry => ({ id: entry.id, collection: name, ...entry.data() })));
  const [quotations, bills] = await Promise.all([latest('quotations'), latest('bills')]);
  return [...quotations, ...bills].sort(newestFirst).slice(0, 500);
}

export const setStatus = (id, status) => updateDoc(doc(db(), 'quotations', id), { status });
export const setCustomerEmail = (id, email) => updateDoc(doc(db(), 'quotations', id), { customerEmail: email.trim().toLowerCase() });
export const deleteRecord = (name, id) => deleteDoc(doc(db(), name, id));
