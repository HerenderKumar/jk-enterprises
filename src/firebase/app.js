// Firebase start-up and Google sign-in, shared by the login, account, estimate and admin pages.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc } from 'firebase/firestore/lite';
import { firebaseConfig } from './config.js';

const EMULATOR_PROJECT = 'demo-jk';
let services = null;

// The emulators are used while the settings are empty, or on this computer
// when the address has ?emulator (remembered for the tab).
function useEmulator() {
  if (!firebaseConfig.apiKey) return true;
  if (typeof location === 'undefined' || !['127.0.0.1', 'localhost'].includes(location.hostname)) return false;
  if (new URLSearchParams(location.search).has('emulator')) sessionStorage.setItem('jk-emulator', '1');
  return sessionStorage.getItem('jk-emulator') === '1';
}

export function start() {
  if (services) return services;
  const emulator = useEmulator();
  // The Google pop-up needs an authDomain even on the emulators.
  const app = initializeApp(emulator ? { apiKey: 'demo-key', projectId: EMULATOR_PROJECT, authDomain: `${EMULATOR_PROJECT}.firebaseapp.com` } : firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  services = { auth, db };
  return services;
}

const CLOSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

// The signed-in user, or null when the visitor closed the Google window.
export async function signIn() {
  try {
    return (await signInWithPopup(start().auth, new GoogleAuthProvider())).user;
  } catch (error) {
    if (CLOSED.includes(error.code)) return null;
    throw error;
  }
}

export function signInMessage(error) {
  if (CLOSED.includes(error?.code)) return '';
  if (error?.code === 'auth/popup-blocked') return 'Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.';
  return 'Sign-in did not work. Try again.';
}

export const signOutUser = () => signOut(start().auth);
export const onUser = callback => onAuthStateChanged(start().auth, callback);
export const userEmail = user => (user?.email ?? '').toLowerCase();

// An admin is a Google address listed in admins/ (added in the Firebase console).
export async function isAdmin(user) {
  if (!user) return false;
  return (await getDoc(doc(start().db, 'admins', userEmail(user)))).exists();
}
