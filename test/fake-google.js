// Runs alerts/Code.gs outside Google, with stand-ins for the few Google services it uses.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Like Google Sheets: a leading apostrophe means plain text, otherwise = and + start a formula.
function cell(value) {
  if (typeof value !== 'string') return value;
  if (value.startsWith("'")) return value.slice(1);
  return /^[=+]/.test(value) ? { formula: value } : value;
}

export function loadScript({ meta, mail, properties = {} } = {}) {
  const google = {
    now: new Date('2026-12-14T10:00:00Z'),
    sheets: new Map(),
    sent: [],
    emails: [],
    properties: { WHATSAPP_TOKEN: 'secret-token', PHONE_NUMBER_ID: '1234567890', ALERT_TO: '95182 94533', ALERT_EMAIL: 'jkcoldstorage.snpt@gmail.com', ...properties },
    cache: new Map(),
    locked: false,
    meta: meta ?? (() => ({ code: 200, body: JSON.stringify({ messages: [{ id: 'wamid.1' }] }) })),
    mail: mail ?? (() => {})
  };
  const sheet = name => {
    const rows = [];
    google.sheets.set(name, rows);
    return {
      rows,
      appendRow(values) {
        if (!google.locked && rows.length) throw new Error('row added without the lock');
        rows.push(Array.from(values, cell));
      },
      getLastRow: () => rows.length,
      getRange: (row, column) => ({ setValue(value) { rows[row - 1][column - 1] = cell(value); } }),
      setFrozenRows() {}
    };
  };
  const open = new Map();
  const spreadsheet = {
    getSheetByName: name => open.get(name) ?? null,
    insertSheet(name) { open.set(name, sheet(name)); return open.get(name); }
  };
  const context = vm.createContext({
    console: { log() {}, error() {} },
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [google.now])); } },
    SpreadsheetApp: { getActiveSpreadsheet: () => spreadsheet, flush() {} },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: key => google.properties[key] ?? null,
      setProperty(key, value) { google.properties[key] = String(value); }
    }) },
    CacheService: { getScriptCache: () => ({
      get: key => (google.cache.get(key) > google.now.getTime() ? '1' : null),
      put(key, value, seconds) { google.cache.set(key, google.now.getTime() + seconds * 1000); }
    }) },
    LockService: { getScriptLock: () => ({
      waitLock() { google.locked = true; },
      releaseLock() { google.locked = false; }
    }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (algorithm, text) => createHash(algorithm).update(text, 'utf8').digest(),
      base64Encode: bytes => Buffer.from(bytes).toString('base64'),
      formatDate: (date, zone) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(date)
    },
    UrlFetchApp: { fetch(url, options) {
      google.sent.push({ url, options, message: JSON.parse(options.payload) });
      const { code, body } = google.meta();
      return { getResponseCode: () => code, getContentText: () => body };
    } },
    MailApp: { sendEmail(message) { google.mail(message); google.emails.push(message); } },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: text => ({ text, setMimeType() { return this; } }) }
  });
  vm.runInContext(readFileSync(new URL('../alerts/Code.gs', import.meta.url), 'utf8'), context);
  google.post = body => JSON.parse(context.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).text);
  google.testAlert = () => context.testAlert();
  google.rows = () => (google.sheets.get('Enquiries') ?? []).slice(1);
  google.lastRow = () => Object.fromEntries(google.sheets.get('Enquiries')[0].map((name, index) => [name, google.rows().at(-1)[index]]));
  return google;
}
