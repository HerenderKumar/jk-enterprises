// Quotation codes: printed on a quotation made while logged out, and typed in
// "My account" to add that quotation. The code is the saved quotation's id.
// 32 letters with no look-alikes (no 0, 1, I or O); 10 of them give about 50
// bits, far too many to guess.
export const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const LENGTH = 10;

// 256 is a multiple of 32, so taking each byte modulo 32 is unbiased.
export function newCode(randomValues = crypto.getRandomValues.bind(crypto)) {
  return [...randomValues(new Uint8Array(LENGTH))].map(byte => ALPHABET[byte % ALPHABET.length]).join('');
}

export const formatCode = code => `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`;

// The code as typed, tidied, or null when it cannot be a code.
export function normalizeCode(input) {
  const code = String(input ?? '').toUpperCase().replace(/[\s-]/g, '');
  return code.length === LENGTH && [...code].every(letter => ALPHABET.includes(letter)) ? code : null;
}
