/**
 * Saves enquiries from the JK Enterprises website in this Google Sheet, emails each one to JK (and a copy to the
 * customer when they gave an email), and sends a WhatsApp alert once that is set up.
 * Setup steps are in alerts/SETUP.md. Keep the access token in Script Properties, never in this file.
 *
 * @OnlyCurrentDoc
 */
const GRAPH_URL = 'https://graph.facebook.com/v27.0/';
const TEMPLATE = { name: 'website_enquiry', language: { code: 'en' } };
const FORMS = { enquiry: 'Enquiry', quotation: 'Quotation request' };
const COLUMNS = ['Time', 'Type', 'Name', 'Phone', 'Business', 'City', 'Email', 'Details', 'Room sizes', 'WhatsApp alert', 'Email alert', 'Customer copy'];
const DAILY_ALERTS = 50;
// Gmail lets a free account send about 100 emails a day: 50 alerts to JK plus 20 customer copies stays inside that.
const DAILY_COPIES = 20;
const NOT_SET_UP = 'Not set up';
const WHATSAPP_SETTINGS = ['WHATSAPP_TOKEN', 'PHONE_NUMBER_ID', 'ALERT_TO'];
const JK_PHONE = '+91 95182 94533';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Web addresses, so a stranger can't use the customer copy to send links to someone else's inbox.
const LINKS = /(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b\S*/gi;
const DAILY_ROWS = 500;
const REPEAT_SECONDS = 600;

function doPost(event) {
  let ok = false;
  try {
    ok = receive(JSON.parse(event.postData.contents));
  } catch (error) {
    console.error(error);
  }
  return ContentService.createTextOutput(JSON.stringify({ ok })).setMimeType(ContentService.MimeType.JSON);
}

// Run this from the editor to check the setup. It adds a test row and sends a real alert by email and, once set up, WhatsApp.
function testAlert() {
  const { whatsapp, email } = sendAndRecord({
    type: 'Enquiry', name: 'Test customer', phone: '+919876543210', business: '', city: 'Sonipat', email: '',
    details: 'This is a test alert', rooms: ''
  });
  const used = [['WhatsApp', whatsapp], ['Email', email]].filter(([, status]) => status !== NOT_SET_UP);
  if (!used.length) throw new Error('Nothing is set up: add ALERT_EMAIL in Script Properties (see alerts/SETUP.md).');
  const failed = used.filter(([, status]) => status !== 'Sent');
  if (failed.length) throw new Error(failed.map(([channel, status]) => `${channel}: ${status}`).join('; '));
  console.log(`Sent. Check ${used.map(([channel]) => channel).join(' and ')}.`);
}

function receive(input) {
  const entry = readEntry(input);
  if (!entry) return false;
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(entry), Utilities.Charset.UTF_8);
  const key = Utilities.base64Encode(digest);
  const cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  let row;
  let blocked;
  let copy;
  lock.waitLock(10000);
  try {
    if (cache.get(key)) return true;
    const today = readToday();
    if (today.rows >= DAILY_ROWS) return false;
    if (clean(input.trap, 200)) blocked = 'Looks like spam, no alert sent';
    else if (today.alerts >= DAILY_ALERTS) blocked = 'Daily limit reached, no alert sent';
    copy = blocked || copyDecision(entry, today);
    row = save(entry, blocked ? [blocked, blocked, blocked] : ['Sending', 'Sending', copy]);
    today.rows += 1;
    if (!blocked) today.alerts += 1;
    PropertiesService.getScriptProperties().setProperty('TODAY', JSON.stringify(today));
    cache.put(key, '1', REPEAT_SECONDS);
  } finally {
    lock.releaseLock();
  }
  if (!blocked) {
    record(row, 'WhatsApp alert', sendAlert(entry));
    record(row, 'Email alert', emailJK(entry));
    if (copy === 'Sending') record(row, 'Customer copy', emailCustomer(entry));
  }
  return true;
}

// Whether this entry's customer gets a copy: 'Sending' if so (and counted), otherwise why not.
function copyDecision(entry, today) {
  if (!entry.email) return 'No email given';
  if (!EMAIL.test(entry.email)) return 'Not a usable email address';
  const address = entry.email.toLowerCase();
  const copied = today.copiedTo || [];
  if (copied.includes(address)) return 'Already sent one to this address today';
  if (copied.length >= DAILY_COPIES) return 'Daily limit reached, no copy sent';
  today.copiedTo = [...copied, address];
  return 'Sending';
}

function readEntry(input) {
  const type = input && FORMS[input.type];
  const name = input && clean(input.name, 100);
  const phone = input && cleanPhone(input.phone);
  if (!type || !name || !phone) return null;
  return {
    type, name, phone,
    business: clean(input.business, 120),
    city: clean(input.city, 60),
    email: clean(input.email, 200),
    details: clean(input.details, 2500),
    rooms: clean(input.rooms, 6000)
  };
}

// Meta rejects line breaks, tabs and long runs of spaces, so every gap becomes one space.
function clean(value, limit) {
  return String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, limit);
}

// Numbers without a country code are taken as Indian.
function cleanPhone(value) {
  const typed = clean(value, 30);
  const digits = typed.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return '';
  if (typed.startsWith('+')) return `+${digits}`;
  const local = digits.replace(/^0+/, '');
  if (local.length === 10) return `+91${local}`;
  return local.length === 12 && local.startsWith('91') ? `+${local}` : digits;
}

function readToday() {
  const day = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  const saved = JSON.parse(PropertiesService.getScriptProperties().getProperty('TODAY') || '{}');
  return saved.day === day ? saved : { day, rows: 0, alerts: 0 };
}

function sheet() {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  const existing = file.getSheetByName('Enquiries');
  if (existing) return existing;
  const created = file.insertSheet('Enquiries');
  created.appendRow(COLUMNS);
  created.setFrozenRows(1);
  return created;
}

// The leading apostrophe makes Sheets keep what the customer typed as plain text, never a formula.
function save(entry, statuses) {
  const enquiries = sheet();
  const { type, name, phone, business, city, email, details, rooms } = entry;
  enquiries.appendRow([new Date(), ...[type, name, phone, business, city, email, details, rooms, ...statuses].map(text => text && `'${text}`)]);
  SpreadsheetApp.flush();
  return enquiries.getLastRow();
}

function record(row, column, status) {
  sheet().getRange(row, COLUMNS.indexOf(column) + 1).setValue(`'${status}`);
  return status;
}

function sendAndRecord(entry) {
  const lock = LockService.getScriptLock();
  let row;
  lock.waitLock(10000);
  try {
    row = save(entry, ['Sending', 'Sending', 'No email given']);
  } finally {
    lock.releaseLock();
  }
  return { whatsapp: record(row, 'WhatsApp alert', sendAlert(entry)), email: record(row, 'Email alert', emailJK(entry)) };
}

function sendAlert(entry) {
  if (WHATSAPP_SETTINGS.every(name => !PropertiesService.getScriptProperties().getProperty(name))) return NOT_SET_UP;
  try {
    const details = [entry.business, entry.city, entry.details].filter(Boolean).join(', ').slice(0, 600) || 'None given';
    const response = UrlFetchApp.fetch(`${GRAPH_URL}${setting('PHONE_NUMBER_ID')}/messages`, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: `Bearer ${setting('WHATSAPP_TOKEN')}` },
      muteHttpExceptions: true,
      payload: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanPhone(setting('ALERT_TO')),
        type: 'template',
        template: {
          ...TEMPLATE,
          components: [{
            type: 'body',
            parameters: [entry.type.toLowerCase(), entry.name, entry.phone, details].map(text => ({ type: 'text', text }))
          }]
        }
      })
    });
    if (response.getResponseCode() === 200) return 'Sent';
    const { message, code } = JSON.parse(response.getContentText()).error;
    return `Failed: ${message} (${code})`;
  } catch (error) {
    return `Failed: ${error.message}`;
  }
}

// To JK's inbox, with every detail exactly as typed; replying answers the customer.
function emailJK(entry) {
  const to = (PropertiesService.getScriptProperties().getProperty('ALERT_EMAIL') || '').trim();
  if (!to) return NOT_SET_UP;
  const lines = [['Name', entry.name], ['Phone', entry.phone], ['Business', entry.business], ['City', entry.city],
    ['Email', entry.email], ['Details', entry.details], ['Room sizes', entry.rooms]]
    .filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`);
  return sendEmail({
    to,
    subject: `Website ${entry.type.toLowerCase()}: ${entry.name}, ${entry.phone}`,
    body: `${lines.join('\n')}\n\nFrom the JK Enterprises website. The same details are in the Enquiries sheet.`,
    name: 'JK Enterprises website',
    ...(EMAIL.test(entry.email) ? { replyTo: entry.email } : {})
  });
}

// To the customer: what they sent, without web addresses; replying reaches JK.
function emailCustomer(entry) {
  const jk = (PropertiesService.getScriptProperties().getProperty('ALERT_EMAIL') || '').trim();
  const what = entry.type === FORMS.quotation ? 'quotation request' : 'enquiry';
  const withoutLinks = text => text.replace(LINKS, '[link removed]');
  const sent = [entry.details, entry.rooms].filter(Boolean).map(withoutLinks);
  return sendEmail({
    to: entry.email,
    subject: `JK Enterprises has your ${what}`,
    body: [`Hello ${withoutLinks(entry.name)},`, '',
      `Thank you for your ${what}. JK Enterprises has received it and will call you on ${entry.phone}.`,
      ...(sent.length ? ['', 'What you sent:', ...sent] : []),
      '', `Questions? Call or WhatsApp ${JK_PHONE}${jk ? ', or reply to this email' : ''}.`, '', 'JK Enterprises', 'Sonepat, Haryana'].join('\n'),
    name: 'JK Enterprises',
    ...(jk ? { replyTo: jk } : {})
  });
}

function sendEmail(message) {
  try {
    MailApp.sendEmail(message);
    return 'Sent';
  } catch (error) {
    return `Failed: ${error.message}`;
  }
}

function setting(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name);
  if (!value) throw new Error(`${name} is not set in Script Properties`);
  return value.trim();
}
