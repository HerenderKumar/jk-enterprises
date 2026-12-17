# JK Enterprises

A responsive cold-storage website. The homepage opens on a real-time 3D cold room: drag to turn it, pick a product to change the stock, colours and temperature, and scroll on the room to open the gate and then the complete room. Scrolling anywhere else moves the page. It also has an installation estimator with a 3D layout preview, twelve storage solutions, completed work, a map of regions and an interactive facility explorer. Enquiries and quotation requests are saved to a private Google Sheet and emailed to JK Enterprises (WhatsApp alerts follow once Meta's service is set up). The live site is https://jkcoldstorage.com.

## Run locally

Requires Node.js 18 or later. Run `npm start`, then open http://127.0.0.1:4173.

The Three.js runtime is already vendored in `dist/vendor`; no installation is required to run the site. `npm install` restores the pinned dependencies, which are only needed to change the homepage 3D scene (`src/cold-burst.js`) or the quotation PDF (`src/quotation-pdf.js`): edit the file, then run `npm run build`. The solution pages need no install: `npm run build:solutions`. Run `npm test` for the estimator, link and temperature checks. Run `npm run check` for JavaScript syntax checks.

## Files

- `dist/index.html`: page content and enquiry dialog
- `src/cold-burst.js`: source of the homepage 3D scene, built into `dist/cold-burst.js`
- `dist/cold-burst.css`: homepage 3D hero
- `dist/installation-price.js`: panel and machine rates, and the estimate breakdown
- `src/quotation-pdf.js`: source of the quotation PDF, built into `dist/quotation-pdf.js` and loaded only when a customer downloads one. Business details, notes and validity are at the top of the file; the logo and signature are in `src/quotation/`
- `dist/theme.css`: dark theme shared by every page, loaded last
- `dist/styles.css`, `industrial.css`, `studio.css`, `solutions.css`: base layout
- `dist/app.js`: navigation, zones and the enquiry form
- `src/chamber-equipment.js`: the 12 storage solutions (card text, photo, catalogue conditions) and the equipment each one needs (cooler units, outdoor compressor units, control panels), with figures from the equipment catalogue and a short note on why each item suits that chamber. Edit a chamber's `items` or `why` to change its page
- `src/photo-credits.js`: credits for the solution and equipment photos. The photos in `dist/images/equipment/` are freely licensed examples of each kind of equipment
- `src/solution-pages.js`: builds the cards and credits on `dist/solutions.html` and one page per solution (`dist/ice-cream-chamber.html` and the other 11) from those two files. After editing them, run `npm run build:solutions`; `npm test` fails while the pages are out of date
- `dist/send-enquiry.js`: sends both forms to the Google script at `ENDPOINT`. Emptying `ENDPOINT` holds sending back (the enquiry form then downloads a brief); the form wording must change with it
- `alerts/Code.gs`: the Google script that saves each enquiry and sends the email and WhatsApp alerts. Setup steps are in `alerts/SETUP.md`
- `src/bills-pdf.js`: source of the admin bills (quotation, tax invoice, purchase order, delivery note), built into `dist/bills-pdf.js` with `npm run build:bills`
- `dist/scene.js`: warehouse geometry, lighting, hotspots, camera views and animations
- `dist/products.js`: live 3D apple, milk-carton and ice models with pointer interaction
- `dist/vendor/`: pinned Three.js 0.181.1 runtime and MIT license
- `server.mjs`: dependency-free local preview server

Deploy the contents of `dist/` to any static web host. The backends are the Google script in `alerts/` and Firebase for logins and saved quotations and bills (below); there is no analytics. Google Fonts is optional; system fonts are used if unavailable. Three.js is served locally.

## Logins

Customers and admins sign in with Google (Firebase). Customers see their past quotations and order status on `dist/account.html`; admins stay on the website and get a "Bills" option in the menu, which opens `dist/admin.html` to make, save and find bills. The menu learns who is logged in from a small browser note (`dist/account-menu.js`) that the login, account, bills and estimate pages write; it only picks links, and the bills page still checks the real admin list. Getting an estimate never needs a login. The Firebase code (`src/firebase/`, built into `dist/firebase.js` with `npm run build:firebase`) loads only on the login, account and admin pages, and on the estimate page when a quotation is downloaded or the visitor logs in. All security is in `firestore.rules`.

- Owner's setup steps: `firebase/SETUP.md`. Until the settings are in `src/firebase/config.js`, the pages use the local emulators (project `demo-jk`).
- `npm run test:rules` tests the rules and the saving code against the local Firebase emulators (needs Java 21 or later). It never touches the real project.
- `admin.html` is published, but the bill maker opens only for Google accounts on the `admins` list, and the rules keep saved bills private.

## Before using as a business website

The facility geometry, storage categories, and sample temperature ranges are illustrative, not verified specifications of JK Enterprises. Add confirmed contact details, service availability, location, and operating specifications. Both forms collect names and phone numbers in JK Enterprises's Google Sheet, so keep that sheet private. Quotations downloaded from the estimate page are also saved in Firebase so customers can find them in their account.

## Verification

JavaScript syntax checked. Browser verified: Three.js rendering, zone switching, roof toggle, rotation pause, enquiry dialog. Responsive layout checked at mobile and desktop widths. Expanded explorer, exploded geometry, airflow, load slider (4–24), delivery completion, and close/focus return also verified. All three product models rendered without browser errors.

Three.js reference: https://threejs.org/manual/pages/creating-a-scene.html
