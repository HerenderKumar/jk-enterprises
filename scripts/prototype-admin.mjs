// Prototype only: makes any email an admin in the LOCAL Firebase emulator,
// so the bill maker can be shown before the real Firebase project exists.
// It talks only to 127.0.0.1 and never touches a real project.
//
//   npm run prototype:admin -- someone@gmail.com other@gmail.com   add admins
//   npm run prototype:admin                                         list admins
//
// The emulator keeps data only while it runs, and the rules tests clear it,
// so run this again after restarting the emulators or running test:rules.

const BASE = 'http://127.0.0.1:8080/v1/projects/demo-jk/databases/(default)/documents/admins';
const headers = { Authorization: 'Bearer owner', 'content-type': 'application/json' };

async function call(url, options = {}) {
  try {
    const response = await fetch(url, { headers, ...options });
    if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
    return response.json();
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') {
      console.error('The local Firebase emulator is not running. Start it with:\n  npx firebase emulators:start --only auth,firestore');
      process.exit(1);
    }
    throw error;
  }
}

const emails = process.argv.slice(2).map((e) => e.trim().toLowerCase()).filter(Boolean);
for (const email of emails) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error(`Not an email address: ${email}`);
    process.exit(1);
  }
  await call(`${BASE}/${encodeURIComponent(email)}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: { name: { stringValue: 'Prototype admin' } } }),
  });
  console.log(`Admin added: ${email}`);
}

const list = await call(BASE);
const admins = (list.documents || []).map((d) => decodeURIComponent(d.name.split('/').pop()));
console.log(admins.length ? `Admins now: ${admins.join(', ')}` : 'No admins yet. Add one: npm run prototype:admin -- you@gmail.com');
