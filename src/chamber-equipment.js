// The equipment each storage chamber needs, from the supplier's refrigeration
// catalogue (product pages and the temperature table). Plain names only: no
// brand or model codes. Figures are the catalogue's; nothing here is a price.
// solution-pages.js builds the "Our solutions" cards and the 12 chamber pages
// from this file (npm run build:solutions); no browser page loads it.

const COOLER_GASES = 'R404A, R134a, R407C, R448A, R410A';
const COOLER_GASES_NO_410 = 'R404A, R134a, R407C, R448A';
const chilled = (capacity, refrigerants = COOLER_GASES) => ({ temp: '−8 to +5 °C', capacity, fins: '4.5 mm', refrigerants });
const frozen = (capacity, refrigerants = COOLER_GASES) => ({ temp: '−8 to −25 °C', capacity, fins: '7 mm', refrigerants });
const medium = capacity => ({ temp: '−15 to +15 °C', capacity, refrigerants: 'R404A, R134a, R407C' });
const low = capacity => ({ temp: '−30 to −25 °C', capacity, refrigerants: 'R404A' });
const photo = file => `./images/equipment/${file}.webp`;

// What each photo actually shows. The photos are freely licensed examples of
// each kind of equipment, not a particular make (credits on the solutions page).
export const PHOTO_ALT = {
  [photo('cubical')]: 'Cooler unit with three fans under a cold-room ceiling',
  [photo('cubical-large')]: 'Two cooler units on the end wall of a large cold store with pallet racking',
  [photo('blast-cooler')]: 'Finned coil of a large refrigeration unit before installation',
  [photo('dual')]: 'Two-fan cooler unit wrapped for delivery',
  [photo('small-cooler')]: 'Small three-fan cooler unit under a cold-room ceiling',
  [photo('recip-air')]: 'Inside a small air-cooled condensing unit: compressor, fan and pipework',
  [photo('recip-water')]: 'Reciprocating refrigeration compressor and motor in a machine room',
  [photo('scroll-air')]: 'Air-cooled outdoor compressor unit wrapped for delivery',
  [photo('water-cooled')]: 'Compressors and motors in a refrigeration machine room',
  [photo('semi-air')]: 'Large air-cooled outdoor compressor unit wrapped for delivery',
  [photo('two-stage')]: 'Two refrigeration compressors with pressure gauges, working as a pair',
  [photo('panel-standard')]: 'Circuit breakers inside an electrical control panel',
  [photo('panel-plc')]: 'Open PLC control cabinet with controller modules and wiring',
  [photo('panel-iot')]: 'Control panel with a touchscreen, switches and an emergency stop'
};

export const OVERALL = { cooler: '1 kW to 50 kW', compressor: '1 HP to 50 HP' };

export const EQUIPMENT = {
  cubical: { name: 'Cubical cooler unit', kind: 'cooler', photo: photo('cubical'),
    use: 'Box-shaped cooler unit whose fans blow cold air across the room.',
    versions: { chilled: chilled('1–28 kW'), frozen: frozen('1–7.5 kW') } },
  'cubical-large': { name: 'Heavy-duty cubical cooler unit', kind: 'cooler', photo: photo('cubical-large'),
    use: 'A bigger cubical cooler unit for large rooms and heavy loads.',
    versions: { chilled: chilled('15–40 kW'), frozen: frozen('7.5–38 kW') } },
  'blast-cooler': { name: 'Blast freezer cooler unit', kind: 'cooler', photo: photo('blast-cooler'),
    use: 'Cooler unit with wide fin spacing and strong airflow, for freezing food fast.',
    versions: { blast: { temp: '−25 to −40 °C', capacity: '8–48 kW', fins: '7–12 mm', refrigerants: COOLER_GASES_NO_410 } } },
  dual: { name: 'Dual-discharge cooler unit', kind: 'cooler', photo: photo('dual'),
    use: 'Low ceiling unit that blows air out of both sides, spreading it evenly through the room.',
    versions: { chilled: chilled('1–22 kW'), frozen: frozen('1–14 kW') } },
  angular: { name: 'Angular cooler unit', kind: 'cooler', photo: photo('small-cooler'),
    use: 'Ceiling cooler unit with an angled body, for smaller rooms.',
    versions: { chilled: chilled('1–12 kW'), frozen: frozen('1–8 kW') } },
  slim: { name: 'Slim cooler unit', kind: 'cooler', photo: photo('small-cooler'),
    use: 'Slim, compact cooler unit for small rooms where space is tight.',
    versions: { chilled: chilled('2–6 kW', COOLER_GASES_NO_410) } },
  flameproof: { name: 'Flame-proof cooler unit', kind: 'cooler', photo: null,
    use: 'Flame-proof cooler unit for chiller applications.',
    versions: { chilled: { temp: '+2 to +25 °C', capacity: '5–25 kW', fins: '4.5 mm', refrigerants: COOLER_GASES_NO_410 } } },

  'recip-air': { name: 'Air-cooled reciprocating unit', kind: 'compressor', photo: photo('recip-air'),
    use: 'Outdoor unit with a reciprocating (piston) compressor, cooled by air. Suits smaller rooms.',
    versions: { medium: medium('1–12 kW'), low: low('0.8–3.5 kW') } },
  'recip-water': { name: 'Water-cooled reciprocating unit', kind: 'compressor', photo: photo('recip-water'),
    use: 'Reciprocating compressor unit cooled by water instead of air.',
    versions: { medium: medium('1–15 kW'), low: low('0.8–4.5 kW') } },
  'scroll-air': { name: 'Air-cooled scroll unit', kind: 'compressor', photo: photo('scroll-air'),
    use: 'Outdoor unit with a scroll compressor, cooled by air.',
    versions: { medium: medium('1–58 kW'), low: low('1.5–14 kW') } },
  'scroll-water': { name: 'Water-cooled scroll unit', kind: 'compressor', photo: photo('water-cooled'),
    use: 'Scroll compressor unit cooled by water instead of air.',
    versions: { medium: medium('1–65 kW'), low: low('1.5–18 kW') } },
  'semi-air': { name: 'Air-cooled semi-hermetic unit', kind: 'compressor', photo: photo('semi-air'),
    use: 'Outdoor unit with a semi-hermetic compressor, cooled by air. The largest capacities.',
    versions: { medium: medium('1–80 kW'), low: low('1.5–30 kW') } },
  'semi-water': { name: 'Water-cooled semi-hermetic unit', kind: 'compressor', photo: photo('water-cooled'),
    use: 'Semi-hermetic compressor unit cooled by water instead of air.',
    versions: { medium: medium('1–58 kW'), low: low('1.5–34 kW') } },
  'two-stage': { name: 'Air-cooled two-stage semi-hermetic unit', kind: 'compressor', photo: photo('two-stage'),
    use: 'Compresses in two stages to reach very low temperatures, down to −40 °C.',
    versions: { low: { temp: '−40 to −25 °C', capacity: '5–23 kW', refrigerants: 'R404A' } } },

  'panel-standard': { name: 'Standard control panel', kind: 'panel', photo: photo('panel-standard'),
    use: 'One panel for each refrigeration system, for chilled and frozen rooms.',
    versions: { any: {} } },
  'panel-plc': { name: 'PLC multi-system panel', kind: 'panel', photo: photo('panel-plc'),
    use: 'PLC-based panel that runs several refrigeration systems from one place.',
    versions: { any: {} } },
  'panel-iot': { name: 'IoT-enabled panel', kind: 'panel', photo: photo('panel-iot'),
    use: 'IoT-enabled panel for large semi-hermetic part-winding systems.',
    versions: { any: {} } }
};

// The control panels suit cold storages, bulk milk coolers, ice-bank tanks,
// chillers and multi-commodity cold storages (catalogue).
export const PANEL_NOTE = 'For cold storages, bulk milk coolers, ice-bank tanks, chillers and multi-commodity cold storages.';

const list = text => text.split(' ').map(entry => {
  const [id, version] = entry.split(':');
  return { id, version };
});
const panels = (...extra) => list(['panel-standard:any', 'panel-plc:any', ...extra].join(' '));

// Why each item suits a chamber: one or two sentences, resting only on the
// catalogue's figures, the chamber's conditions and plain facts about the
// type of equipment. A chamber's own `why` note replaces the default.
export const NOTES = {
  'cubical:chilled': 'Its fins sit 4.5 mm apart, packing plenty of cooling surface into a compact unit. Close fins suit rooms kept above freezing, where little frost forms.',
  'cubical:frozen': 'In the frozen version the fins sit 7 mm apart, so the frost that builds up below 0 °C takes longer to block the air between defrosts.',
  'cubical-large:chilled': 'Up to 40 kW from one unit, so a large room needs fewer units on the wall.',
  'cubical-large:frozen': 'Up to 38 kW from one unit at frozen temperatures, with 7 mm fin gaps for frost, for large frozen stores.',
  'blast-cooler:blast': 'Rated −25 to −40 °C. Fast freezing makes heavy frost, and its 7–12 mm fin gaps keep air moving through it.',
  'dual:chilled': 'Its air leaves gently on both sides instead of in one strong stream, so nothing near the unit sits in a cold draught.',
  'dual:frozen': 'Fits frozen rooms with a low ceiling, and its 7 mm fin gaps leave room for frost.',
  'angular:chilled': 'Its 1–12 kW range matches smaller rooms.',
  'slim:chilled': 'Its 2–6 kW range matches small rooms.',
  'scroll-air:medium': 'A scroll compressor has few moving parts and runs quietly and efficiently. Its 1–58 kW range covers small rooms and large ones.',
  'scroll-air:low': 'The low-temperature scroll unit, 1.5–14 kW. A scroll compressor has few moving parts and runs quietly, a good fit for small and mid-sized frozen rooms.',
  'scroll-water:medium': 'Water cooling keeps its capacity up in hot summers. It needs a water supply or cooling tower on site.',
  'semi-air:medium': 'The largest air-cooled choice, up to 80 kW. A semi-hermetic compressor can be opened for servicing, which suits big stores that run all year.',
  'semi-air:low': 'Up to 30 kW at low temperature, the most of the air-cooled single-stage units. Its semi-hermetic compressor can be opened for servicing.',
  'semi-water:medium': 'Up to 58 kW. Water cooling keeps its capacity up in hot summers, where a water supply or cooling tower is on site.',
  'semi-water:low': 'Up to 34 kW at low temperature, the most of any single-stage unit here. Water cooling keeps it steady in hot weather, where water is on site.',
  'recip-air:medium': 'A long-proven design. At 1–12 kW it matches smaller rooms.',
  'recip-water:medium': 'Useful where summer air is very hot and a water supply or cooling tower is on site. At 1–15 kW it matches smaller rooms.',
  'two-stage:low': 'The one unit here rated down to −40 °C; the single-stage units are rated down to −30 °C.',
  'panel-standard:any': 'The simple choice when the chamber has a single refrigeration system.',
  'panel-plc:any': 'Useful when the store has several chambers or units to run together.',
  'panel-iot:any': 'Suits a large store that runs on big semi-hermetic compressor units.'
};

// Conditions from the catalogue's "Technical Specifications" table (p. 27).
const row = (application, temp, airflow, humidity) => ({ application, temp, airflow, humidity });

export const CHAMBERS = {
  mushroom: { name: 'Mushroom chamber', page: 'mushroom-chamber.html', temp: '15–18 °C', band: 'ripening', type: 'GROWING ROOM',
    blurb: 'Cropping rooms with tight control of temperature, humidity and fresh air, so every flush grows evenly.',
    specs: ['15–18 °C', '85–90% RH', 'CO₂ control'],
    image: { file: 'mushroom.webp', width: 547, height: 342, alt: 'Rows of white button mushrooms growing on shelves in a mushroom farm' },
    conditions: [row('Storage', '15–18 °C', 'Moderate', 'High')],
    items: [...list('cubical:chilled cubical-large:chilled dual:chilled scroll-air:medium scroll-water:medium semi-air:medium'), ...panels()],
    why: {
      'cubical:chilled': 'Mushrooms need high humidity. Plenty of fin surface lets the unit cool the room without running very cold, so it takes less moisture out of the air.',
      'cubical-large:chilled': 'For large cropping rooms: up to 40 kW from one unit, and its large fin surface dries the air less.',
      'dual:chilled': 'Mushrooms need moderate airflow. This unit spreads air gently from both sides, so it reaches every shelf without a strong draught on the caps.'
    } },
  banana: { name: 'Banana ripening chamber', page: 'banana-ripening-chamber.html', temp: '12–15 °C', band: 'ripening', type: 'RIPENING ROOM',
    blurb: 'Controlled ethylene dosing and forced airflow through every pallet, so the whole batch ripens to the same colour.',
    specs: ['12–15 °C', 'Ethylene dosing', '90–95% RH'],
    image: { file: 'banana.webp', width: 1200, height: 750, alt: 'Bunches of ripe bananas on a wooden crate' },
    conditions: [row('Ripening', '12–15 °C', 'High', 'Normal')],
    items: [...list('cubical-large:chilled cubical:chilled scroll-air:medium semi-air:medium recip-air:medium'), ...panels()],
    why: {
      'cubical-large:chilled': 'Ripening needs high airflow through every pallet, and ripening fruit gives off heat. A heavy-duty unit, up to 40 kW, moves that air and takes that heat away.',
      'cubical:chilled': 'For smaller ripening rooms, 1–28 kW, with close 4.5 mm fins for a room kept above freezing.'
    } },
  'ice-cream': { name: 'Ice cream chamber', page: 'ice-cream-chamber.html', temp: '−18 to −25 °C', band: 'frozen', type: 'DEEP FREEZE',
    blurb: 'Very low, steady temperatures that protect texture and stop ice crystals forming, even with frequent door openings.',
    specs: ['−18 to −25 °C', 'Low-temperature doors', 'Under-floor heating'],
    image: { file: 'ice-cream.webp', width: 1200, height: 750, alt: 'Trays of ice cream in a chilled display freezer' },
    conditions: [row('Storage', '−18 to −25 °C', 'Moderate', 'Normal'), row('Hardening', 'Down to −30 °C', 'High', 'Normal')],
    items: [...list('cubical:frozen cubical-large:frozen blast-cooler:blast scroll-air:low semi-air:low two-stage:low'), ...panels()],
    why: {
      'cubical:frozen': 'Holds the store at −18 to −25 °C with moderate airflow. Its 7 mm fin gaps leave room for the frost that frequent door openings bring in.',
      'blast-cooler:blast': 'For a hardening room: ice cream is hardened down to −30 °C with high airflow. This unit is rated −25 to −40 °C, with 7–12 mm fin gaps for heavy frost.',
      'two-stage:low': 'For a hardening room: it reaches −40 °C, while the single-stage units here are rated down to −30 °C, the hardening temperature itself.'
    } },
  pea: { name: 'Pea chamber', page: 'pea-chamber.html', temp: '−18 to −20 °C', band: 'frozen', type: 'FROZEN VEGETABLES',
    blurb: 'Year-round storage for frozen green peas and other frozen vegetables, holding colour and sweetness until dispatch.',
    specs: ['−18 to −20 °C', 'Pallet racking', 'Temperature alarms'],
    image: { file: 'pea.webp', width: 1200, height: 750, alt: 'Close-up of fresh green peas' },
    conditions: [row('Storage', '−18 to −20 °C', 'Moderate', 'Normal')],
    items: [...list('cubical:frozen cubical-large:frozen dual:frozen scroll-air:low semi-air:low semi-water:low'), ...panels()],
    why: {
      'cubical:frozen': 'Holds −18 to −20 °C with moderate airflow. Its 7 mm fin gaps keep air moving as frost builds between defrosts.'
    } },
  apple: { name: 'Apple CA storage', page: 'apple-ca-storage.html', temp: '0–2 °C', band: 'chilled', type: 'CONTROLLED ATMOSPHERE',
    blurb: 'Low-oxygen rooms that slow ripening right down, keeping apples crisp and fresh for months after harvest.',
    specs: ['0–2 °C', '90–95% RH', 'Low-oxygen control'],
    image: { file: 'apple.webp', width: 1010, height: 631, alt: 'Crates of red apples stacked inside a cold storage room' },
    conditions: [],
    items: [...list('cubical:chilled cubical-large:chilled dual:chilled scroll-air:medium semi-air:medium semi-water:medium'), ...panels('panel-iot:any')],
    why: {
      'cubical:chilled': 'Apples keep best in moist air (90–95% RH). Plenty of fin surface lets the unit cool without running very cold, so it dries the fruit less.',
      'cubical-large:chilled': 'Apples are kept for months after harvest, often in large rooms. Up to 40 kW from one unit, with a large fin surface that dries the fruit less.'
    } },
  potato: { name: 'Potato cold storage', page: 'potato-cold-storage.html', temp: '2–4 °C', band: 'chilled', type: 'BULK PRODUCE',
    blurb: 'Steady temperature and humidity for seed, table and processing potatoes, to stop sprouting and weight loss.',
    specs: ['2–4 °C', '90–95% RH', 'High airflow'],
    image: { file: 'potato.webp', width: 1024, height: 640, alt: 'Pile of freshly harvested potatoes' },
    conditions: [row('Storage', '2–4 °C', 'High', 'High')],
    items: [...list('cubical-large:chilled cubical:chilled semi-air:medium semi-water:medium scroll-air:medium'), ...panels('panel-iot:any')],
    why: {
      'cubical-large:chilled': 'Potato stores need high airflow and high humidity. A heavy-duty unit, up to 40 kW, moves a lot of air, and its large fin surface cools without drying the potatoes.',
      'cubical:chilled': 'For smaller potato rooms, 1–28 kW. Plenty of fin surface means it dries the air less.',
      'semi-air:medium': 'Bulk potato stores are large and run for months. A semi-hermetic unit gives the biggest capacities, up to 80 kW, and its compressor can be opened for servicing.'
    } },
  onion: { name: 'Onion storage', page: 'onion-storage.html', temp: '0–2 °C', band: 'chilled', type: 'BULK PRODUCE',
    blurb: 'Cold, dry air with strong circulation that keeps onions firm and holds off sprouting and rot.',
    specs: ['0–2 °C', '65–70% RH', 'High air circulation'],
    image: { file: 'onion.webp', width: 1200, height: 750, alt: 'Red and white onions in a basket' },
    conditions: [],
    items: [...list('cubical-large:chilled dual:chilled semi-air:medium scroll-air:medium'), ...panels()],
    why: {
      'cubical-large:chilled': 'Onions need strong air circulation through the stack. A heavy-duty unit, up to 40 kW, moves a lot of air through a large store.',
      'dual:chilled': 'In a store with a low ceiling, it sends air out on both sides so it reaches every corner.'
    } },
  dairy: { name: 'Dairy chamber', page: 'dairy-chamber.html', temp: '2–5 °C', band: 'chilled', type: 'CHILLED FOODS',
    blurb: 'Tight temperature control for milk, paneer, curd and butter, where a few degrees decide shelf life.',
    specs: ['2–5 °C', 'Hygienic panels', 'Fast pull-down'],
    image: { file: 'dairy.webp', width: 626, height: 391, alt: 'Stainless steel milk churns on a trolley in a chilled dairy room' },
    conditions: [row('Storage', '2–5 °C', 'Moderate', 'Normal'), row('Blast chilling', 'Down to −5 °C', 'High', 'Normal')],
    items: [...list('cubical:chilled dual:chilled slim:chilled scroll-air:medium recip-air:medium recip-water:medium'), ...panels()],
    why: {
      'cubical:chilled': 'Holds 2–5 °C with moderate airflow. Its close 4.5 mm fins pack plenty of cooling into a compact unit.',
      'dual:chilled': 'Spreads air evenly from both sides, which helps the whole room hold the same 2–5 °C.',
      'slim:chilled': 'Its 2–6 kW range suits a small dairy room.'
    } },
  'meat-fish': { name: 'Meat & fish chamber', page: 'meat-fish-chamber.html', temp: '−20 to −25 °C', band: 'frozen', type: 'MEAT & SEAFOOD',
    blurb: 'Frozen storage for meat, poultry and seafood, finished with food-grade surfaces that are easy to clean.',
    specs: ['−20 to −25 °C', 'Food-grade finish', 'Temperature alarms'],
    image: { file: 'meat-fish.webp', width: 1200, height: 750, alt: 'Fresh fish laid out on crushed ice' },
    conditions: [row('Meat & chicken storage', '−20 to −25 °C', 'Moderate', 'Normal'), row('Meat & chicken blast freezing', 'Down to −35 °C', 'Very high', 'Normal'),
      row('Seafood storage', '−20 to −25 °C', 'Moderate', 'Normal'), row('Seafood blast freezing', 'Down to −40 °C', 'Very high', 'Normal')],
    items: [...list('cubical:frozen cubical-large:frozen blast-cooler:blast scroll-air:low semi-air:low two-stage:low'), ...panels()],
    why: {
      'cubical:frozen': 'Holds −20 to −25 °C with moderate airflow. Its 7 mm fin gaps leave room for frost between defrosts.',
      'blast-cooler:blast': 'For blast freezing before storage: meat down to −35 °C and seafood down to −40 °C, with very high airflow. This unit is rated −25 to −40 °C.',
      'two-stage:low': 'Reaches −40 °C, the seafood blast-freezing temperature. The single-stage units here are rated down to −30 °C.'
    } },
  blast: { name: 'Blast freezer', page: 'blast-freezer.html', temp: 'Down to −40 °C', band: 'frozen', type: 'FAST FREEZING',
    blurb: 'Freezes fresh product in hours, before large ice crystals can form, then hands it over to frozen storage.',
    specs: ['Down to −40 °C', 'High-velocity airflow', 'Hours, not days'],
    image: { file: 'blast.webp', width: 626, height: 391, alt: 'Frost-covered boxes beneath an evaporator unit in a freezer room' },
    conditions: [row('Blast freezing', 'Down to −40 °C', 'Very high', 'Normal')],
    items: [...list('blast-cooler:blast two-stage:low semi-air:low semi-water:low'), ...panels()],
    why: {
      'blast-cooler:blast': 'Blast freezing needs very high airflow down to −40 °C. This cooler unit is rated for it, −25 to −40 °C, with 7–12 mm fin gaps for the heavy frost fast freezing makes.',
      'two-stage:low': 'Reaches −40 °C, the blast-freezing temperature. The single-stage units here are rated down to −30 °C.',
      'semi-air:low': 'For blast freezers that work no colder than −30 °C: up to 30 kW, with a compressor that can be opened for servicing.',
      'semi-water:low': 'For blast freezers that work no colder than −30 °C: up to 34 kW, and water cooling keeps it steady in hot weather.'
    } },
  pharma: { name: 'Pharma cold room', page: 'pharma-cold-room.html', temp: '5 to −15 °C', band: 'chilled', type: 'MEDICINES & VACCINES',
    blurb: 'Stable, closely watched temperatures for vaccines and medicines, with continuous temperature logging and alarms.',
    specs: ['5 to −15 °C', 'Data logging', 'Standby cooling'],
    image: { file: 'pharma.webp', width: 609, height: 381, alt: 'A vaccine box being taken from a drawer in a medical refrigerator' },
    conditions: [row('Storage', '5 to −15 °C', 'Moderate', 'Normal')],
    items: [...list('cubical:chilled cubical:frozen dual:chilled slim:chilled scroll-air:medium scroll-air:low recip-air:medium'), ...panels()],
    why: {
      'cubical:chilled': 'For a room run above 0 °C, the warmer end of the 5 to −15 °C range.',
      'cubical:frozen': 'For a room run below 0 °C, down to −15 °C. Its 7 mm fin gaps leave room for frost.',
      'slim:chilled': 'Its 2–6 kW range suits a small medicine room.',
      'scroll-air:medium': 'For a room run above 0 °C. A scroll compressor has few moving parts and runs quietly and efficiently.',
      'scroll-air:low': 'For a room run near −15 °C, the cold end of the range. A scroll compressor has few moving parts and runs quietly.'
    } },
  'dry-fruit': { name: 'Dry fruit & spice storage', page: 'dry-fruit-spice-storage.html', temp: '3–8 °C', band: 'chilled', type: 'DRY FRUITS & SPICES',
    blurb: 'Cool, dry rooms for walnuts, almonds, dates, chillies and saffron, protecting oil, colour and aroma.',
    specs: ['3–8 °C', '60–70% RH', 'Odour-free storage'],
    image: { file: 'dry-fruit.webp', width: 1200, height: 750, alt: 'Almonds, nuts and dried fruit in a market display' },
    conditions: [row('Storage', '3–8 °C', 'Moderate', 'Normal')],
    items: [...list('cubical:chilled angular:chilled slim:chilled scroll-air:medium recip-air:medium'), ...list('panel-standard:any')],
    why: {
      'cubical:chilled': 'Holds 3–8 °C with moderate airflow, from a compact unit with close 4.5 mm fins.',
      'angular:chilled': 'Its 1–12 kW range matches smaller dry fruit and spice rooms.'
    } }
};

export const whyFor = (chamberId, { id, version }) =>
  CHAMBERS[chamberId].why?.[`${id}:${version}`] ?? NOTES[`${id}:${version}`];
