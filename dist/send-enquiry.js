// Web app address of alerts/Code.gs, which saves each enquiry and sends the email and WhatsApp alerts. See alerts/SETUP.md.
// Leave it empty to hold sending back: the enquiry form then downloads a storage brief,
// and the quotation form only downloads its PDF. The form wording must change with it
// ("does not send an enquiry" while empty); test/pages.test.js checks that.
const ENDPOINT = 'https://script.google.com/macros/s/AKfycby9w1QDxZhR_AfuoYjY_O35PC-bRMCiwgzgDlZXGI4_aC6Xx5MnQBY9XZBvn49dUE2I/exec';
export const ENQUIRIES_ON = Boolean(ENDPOINT);

export async function sendEnquiry(details, endpoint = ENDPOINT, timeout = 20000) {
  if (!endpoint) return false;
  try {
    // Text, not JSON: Google Apps Script cannot answer the permission check browsers make for JSON.
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(details),
      keepalive: true,
      signal: AbortSignal.timeout(timeout)
    });
    return (await response.json()).ok === true;
  } catch {
    return false;
  }
}

export function quotationDetails({ rooms, layout, thickness, slab, total }, extras = null) {
  const sizes = rooms.map((room, index) => `Room ${index + 1}: ${room.length} × ${room.breadth} × ${room.height} ft`).join('; ');
  const walls = layout === 'connected' ? 'shared walls' : 'separate rooms';
  const added = extras
    ? `; extra machines: ${extras.machines.map(({ count, tons }) => `${count} × ${tons} ton`).join(' + ')}, ₹${extras.total.toLocaleString('en-IN')}`
      + `; total with extra machines ₹${extras.grandTotal.toLocaleString('en-IN')}`
    : '';
  return {
    details: `${rooms.length} ${rooms.length === 1 ? 'room' : 'rooms'}, ${thickness} mm panels${slab ? ' with floor slab' : ''}, ₹${total.toLocaleString('en-IN')}${added}`,
    rooms: rooms.length === 1 ? sizes : `${sizes} (${walls})`
  };
}
