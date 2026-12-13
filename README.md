# JK Enterprises

A responsive cold-storage website. The homepage opens on a real-time 3D cold room: drag to turn it, pick a product to change the stock, colours and temperature, and scroll on the room to open the gate and then the complete room. Scrolling anywhere else moves the page. It also has an installation estimator with a 3D layout preview, twelve storage solutions, completed work, a map of regions, an interactive facility explorer and downloadable enquiry briefs.

## Run locally

Requires Node.js 18 or later. Run `npm start`, then open http://127.0.0.1:4173.

The Three.js runtime is already vendored in `dist/vendor`; no installation is required to run the site. `npm install` restores the pinned dependencies, which are only needed to change the homepage 3D scene: edit `src/cold-burst.js`, then run `npm run build`. Run `npm test` for the estimator, link and temperature checks. Run `npm run check` for JavaScript syntax checks.

## Files

- `dist/index.html`: page content and enquiry dialog
- `src/cold-burst.js`: source of the homepage 3D scene, built into `dist/cold-burst.js`
- `dist/cold-burst.css`: homepage 3D hero
- `dist/theme.css`: dark theme shared by every page, loaded last
- `dist/styles.css`, `industrial.css`, `studio.css`, `solutions.css`: base layout
- `dist/app.js`: navigation, zones, enquiry validation and text-file download
- `dist/scene.js`: warehouse geometry, lighting, hotspots, camera views and animations
- `dist/products.js`: live 3D apple, milk-carton and ice models with pointer interaction
- `dist/vendor/`: pinned Three.js 0.181.1 runtime and MIT license
- `server.mjs`: dependency-free local preview server

Deploy the contents of `dist/` to any static web host. There is no backend, analytics, or account system. Google Fonts is optional; system fonts are used if unavailable. Three.js is served locally.

## Before using as a business website

The facility geometry, storage categories, and sample temperature ranges are illustrative, not verified specifications of JK Enterprises. Add confirmed contact details, service availability, location, and operating specifications. The enquiry form downloads a brief locally; it does not send email, submit bookings, or persist personal data. Connect an approved enquiry endpoint to receive enquiries.

## Verification

JavaScript syntax checked. Browser verified: Three.js rendering, zone switching, roof toggle, rotation pause, enquiry dialog and brief generation. Responsive layout checked at mobile and desktop widths. Expanded explorer, exploded geometry, airflow, load slider (4–24), delivery completion, and close/focus return also verified. All three product models rendered without browser errors.

Three.js reference: https://threejs.org/manual/pages/creating-a-scene.html
