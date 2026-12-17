// Credits for the freely licensed photos on "Our solutions" and the chamber
// pages, keyed by the photo's path. `title: null` means the source gives the
// photo no title. Rendered by solution-pages.js.

const PEXELS = { author: 'Pexels', licence: 'Pexels licence', licenceUrl: 'https://www.pexels.com/license/', cropped: false, title: null };
const pexels = id => ({ ...PEXELS, url: `https://www.pexels.com/photo/${id}/` });
const BY_2 = ['CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/'];
const BY_4 = ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0'];
const BY_SA_2 = ['CC BY-SA 2.0', 'https://creativecommons.org/licenses/by-sa/2.0/'];
const BY_SA_3 = ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0'];
const BY_SA_4 = ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0'];
const CC0 = ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'];
const PD = ['public domain', 'https://creativecommons.org/publicdomain/mark/1.0/'];
const credit = (title, url, author, [licence, licenceUrl], cropped) => ({ title, url, author, licence, licenceUrl, cropped });

const coldRoomInstalled = credit('Cold Room After Installation', 'https://commons.wikimedia.org/wiki/File:Cold_Room_After_Installation.jpg', 'Mesadbal', BY_4, true);
const coldRoomProducts = credit('Cold Room Products - Mix - Door - Refrigeration - Evaporator - Panel',
  'https://commons.wikimedia.org/wiki/File:Cold_Room_Products_-_Mix_-_Door_-_Refrigeration_-_Evaporator_-_Panel.jpg', 'Mesadbal', BY_4, true);

export const CREDITS = {
  './images/solutions/mushroom.webp': credit('Phillips Mushroom Farm', 'https://www.flickr.com/photos/64018555@N03/28206578706', 'MDGovpics', BY_2, true),
  './images/solutions/banana.webp': pexels(2238309),
  './images/solutions/ice-cream.webp': pexels(1352271),
  './images/solutions/pea.webp': pexels(255469),
  './images/solutions/potato.webp': credit('Free top view raw potato', 'https://www.rawpixel.com/image/5920748/photo-image-public-domain-plant-fruit', 'rawpixel', CC0, false),
  './images/solutions/onion.webp': pexels(16583940),
  './images/solutions/meat-fish.webp': pexels(18403279),
  './images/solutions/pharma.webp': credit('Flu Vaccine Essential during COVID-19 Pandemic', 'https://www.flickr.com/photos/61270229@N05/50345761216', 'U.S. Navy Medicine', PD, true),
  './images/solutions/dry-fruit.webp': pexels(9811639),

  './images/equipment/cubical.webp': coldRoomInstalled,
  './images/equipment/small-cooler.webp': coldRoomInstalled,
  './images/equipment/cubical-large.webp': credit('Cold Room', 'https://commons.wikimedia.org/wiki/File:Cold_Room.jpg', 'Ostar dcsf', BY_SA_3, true),
  './images/equipment/blast-cooler.webp': coldRoomProducts,
  './images/equipment/dual.webp': coldRoomProducts,
  './images/equipment/scroll-air.webp': coldRoomProducts,
  './images/equipment/semi-air.webp': coldRoomProducts,
  './images/equipment/recip-air.webp': credit('Condensing Unit', 'https://commons.wikimedia.org/wiki/File:Condensing_Unit.jpg', 'AnyNameWillExpire', BY_SA_4, true),
  './images/equipment/recip-water.webp': credit('Compresor alternativo R22', 'https://commons.wikimedia.org/wiki/File:Compresor_alternativo_R22.jpg', 'Neurotronix', BY_SA_4, true),
  './images/equipment/water-cooled.webp': credit('Sala de máquinas refrigeración', 'https://commons.wikimedia.org/wiki/File:Sala_de_m%C3%A1quinas_refrigeraci%C3%B3n.JPG', 'Neurotronix', BY_SA_4, false),
  './images/equipment/two-stage.webp': credit('Compresor Doble etapa Tandem', 'https://commons.wikimedia.org/wiki/File:Compresor_Doble_etapa_Tandem.JPG', 'Neurotronix', BY_SA_3, false),
  './images/equipment/panel-standard.webp': credit('Electric control panels switchgear', 'https://www.rawpixel.com/image/560186/electric-control-panel', 'Markus Spiske', CC0, true),
  './images/equipment/panel-plc.webp': credit('PLC Control Panel', 'https://www.flickr.com/photos/22520155@N07/3664343682', 'sirdle', BY_SA_2, true),
  './images/equipment/panel-iot.webp': credit('Operating Panel', 'https://www.flickr.com/photos/13672753@N00/2271668919', 'One Tree Hill Studios', BY_SA_2, true)
};
