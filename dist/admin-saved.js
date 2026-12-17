// The admin's "Saved bills" list: find, download, open, delete, and set the
// order status and customer Gmail on quotations.
import { listRecords, setStatus, setCustomerEmail, deleteRecord } from './firebase.js';
import { ORDER_STEPS, restorePhotos } from './records.js';
import { BILL_TYPES, money } from './bill-maths.js';

const KINDS = [['estimate', 'Quotation (website)'], ...Object.entries(BILL_TYPES).map(([key, kind]) => [key, kind.label])];
const kindOf = record => (record.collection === 'quotations' ? (record.source === 'estimate' ? 'estimate' : 'quotation') : record.type);
const kindLabel = kind => KINDS.find(([key]) => key === kind)?.[1] ?? kind;
const stepLabel = value => ORDER_STEPS.find(([key]) => key === value)?.[1] ?? value;
const day = record => (record.createdAt?.toDate?.() ?? new Date(record.snapshot?.madeAt ?? Date.now()))
  .toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const compact = text => String(text ?? '').toLowerCase().replace(/\s+/g, '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

export function initSaved({ openRecord, photoFor }) {
  const panel = document.querySelector('#saved');
  const body = document.querySelector('#saved-rows');
  const status = document.querySelector('#saved-status');
  const typeFilter = document.querySelector('#saved-type');
  const search = document.querySelector('#saved-search');
  let records = [];
  for (const [key, text] of KINDS) typeFilter.append(new Option(text, key));

  // Search matches number, name or phone; spaces are ignored, so a phone
  // number matches however it was typed.
  function matches(record) {
    if (typeFilter.value && kindOf(record) !== typeFilter.value) return false;
    const query = compact(search.value);
    return !query || [record.number, record.name, record.phone].some(text => compact(text).includes(query));
  }

  function render() {
    const shown = records.filter(matches);
    body.replaceChildren(...shown.map(row));
    status.textContent = !records.length ? 'No bills are saved yet. Bills appear here once you save them.'
      : shown.length ? '' : 'No saved bills match. Change the type or the search.';
  }

  async function load(message = '') {
    panel.setAttribute('aria-busy', 'true');
    try {
      records = await listRecords();
      render();
      if (message) status.textContent = message;
    } catch (error) {
      status.textContent = `The saved bills could not be loaded: ${error.message}`;
    } finally {
      panel.removeAttribute('aria-busy');
    }
  }

  async function change(action, message) {
    try {
      await action();
      await load(message);
    } catch (error) {
      status.textContent = `Not saved: ${error.message}`;
    }
  }

  // Rebuilt from the saved copy, never priced again. A website quotation that
  // no customer has added yet prints its quotation code, as the customer's did.
  async function download(record, button) {
    button.disabled = true;
    try {
      const { snapshot } = record;
      let file;
      if (snapshot.kind === 'estimate') {
        const { createQuotation } = await import('./quotation-pdf.js');
        file = createQuotation(snapshot.quote, snapshot.customer, new Date(snapshot.madeAt), snapshot.extras, record.customerEmail ? {} : { code: record.id });
      } else {
        const { createBill } = await import('./bills-pdf.js');
        file = createBill(await restorePhotos(snapshot.bill, photoFor));
      }
      file.doc.save(file.name);
      status.textContent = `Downloaded ${file.name}`;
    } catch (error) {
      status.textContent = `The PDF could not be made: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  }

  async function remove(record) {
    const what = `${kindLabel(kindOf(record))} ${record.number || ''}`.trim();
    if (!confirm(`Delete ${what}${record.name ? ` for ${record.name}` : ''}? This cannot be undone.`)) return;
    try {
      await deleteRecord(record.collection, record.id);
      await load(`Deleted ${what}`);
    } catch (error) {
      status.textContent = `Not deleted: ${error.message}`;
    }
  }

  function statusSelect(record) {
    const select = element('select');
    select.setAttribute('aria-label', `Order status of ${record.number || 'this quotation'}`);
    for (const [value, text] of ORDER_STEPS) select.append(new Option(text, value, false, value === record.status));
    select.addEventListener('change', () => change(() => setStatus(record.id, select.value), `Status of ${record.number} saved: ${stepLabel(select.value)}`));
    return select;
  }

  // Saved when the box is left or Enter is pressed. Empty takes the quotation
  // out of every customer's account.
  function gmailInput(record) {
    const input = element('input', { type: 'email', value: record.customerEmail ?? '', placeholder: 'name@gmail.com', autocomplete: 'off', spellcheck: false });
    input.setAttribute('aria-label', `Customer Gmail for ${record.number || 'this quotation'}`);
    input.addEventListener('keydown', event => { if (event.key === 'Enter') input.blur(); });
    input.addEventListener('change', () => {
      const email = input.value.trim().toLowerCase();
      if (email && !EMAIL.test(email)) {
        input.setAttribute('aria-invalid', 'true');
        status.textContent = 'That is not a full Gmail address. Type it like name@gmail.com, or leave the box empty.';
        return;
      }
      input.removeAttribute('aria-invalid');
      change(() => setCustomerEmail(record.id, email), email ? `Gmail of ${record.number} saved: ${email}` : `Gmail removed from ${record.number}`);
    });
    return input;
  }

  function row(record) {
    const kind = kindOf(record);
    const quotation = record.collection === 'quotations';
    const button = (text, action) => {
      const node = element('button', { type: 'button', className: 'button ghost small', textContent: text });
      node.setAttribute('aria-label', `${text} ${record.number || kindLabel(kind)}`);
      node.addEventListener('click', () => action(node));
      return node;
    };
    const actions = element('td', { className: 'actions' });
    // Website quotations keep the customer quotation's layout, so they are not opened in the bill form.
    if (kind !== 'estimate') actions.append(button('Open', () => openRecord(record)));
    actions.append(button('Download', node => download(record, node)), button('Delete', () => remove(record)));
    return element('tr', {},
      element('td', { className: 'nowrap', textContent: day(record) }),
      element('td', { textContent: kindLabel(kind) }),
      element('td', { className: 'nowrap', textContent: record.number || '—' }),
      element('td', { textContent: record.name ?? '' }),
      element('td', { className: 'nowrap', textContent: record.phone ?? '' }),
      element('td', { className: 'money', textContent: money(record.grandTotal ?? 0) }),
      element('td', {}, ...(quotation ? [statusSelect(record)] : [])),
      element('td', {}, ...(quotation ? [gmailInput(record)] : [])),
      actions);
  }

  typeFilter.addEventListener('change', render);
  search.addEventListener('input', render);
  return { load };
}
