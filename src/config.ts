// Centrale instellingen: affiliate-ID's en externe links op één plek.
export const SITE = {
  name: 'Wintersport Vandaag',
  url: 'https://www.wintersportvandaag.nl',
  description: 'Live webcams, sneeuwhoogte en het weer van vandaag in de Alpen en daarbuiten. Plus de beste wintersportdeals.'
};

export const GA4_ID = 'G-ET6DS1G6GP';

export const FERATEL_PG = '88803C51-0772-44C5-B2C0-8548D51BB270';

export const BOOKING_AID = '312670';
export const bookingUrl = (place: string, country: string) =>
  `https://www.booking.com/searchresults.nl.html?aid=${BOOKING_AID}&ss=${encodeURIComponent(`${place}, ${country}`)}&lang=nl&group_adults=2&no_rooms=1`;

// Partnersites uit het eigen netwerk (United Orange B.V.).
export const PARTNERS = {
  skiverhuur: { name: 'Skiverhuur vergelijken', url: 'https://www.skiverhuur-vergelijken.nl/' },
  skischool: { name: 'Skischool.nl', url: 'https://www.skischool.nl/' },
  lastminute: { name: 'Morgenvertrekken.nl', url: 'https://www.morgenvertrekken.nl/' }
};

export const MV_EMBED = 'https://www.morgenvertrekken.nl/embed/wintersport.js';

// Afbeeldingen en de player van feratel. De stills komen rechtstreeks van feratel
// (altijd het actuele beeld, niets opgeslagen). t=38 is de grootste variant.
const FERATEL_DESIGN = 'dcsdesign=WTP_united-orange.com&design=v5';
export const camThumb = (id: number, _size: 'small' | 'medium' | 'large' = 'medium') =>
  `https://wtvthmb.feratel.com/thumbnails/${id}.jpeg?t=38&${FERATEL_DESIGN}`;
export const camPano = (id: number) => `https://wtvpanothumb.feratel.com/panothumb/${id}.jpeg?${FERATEL_DESIGN}`;
export const camPlayer = (id: number, pano = false) =>
  `https://webtv.feratel.com/webtv/?design=v5${pano ? '&t=9' : ''}&pg=${FERATEL_PG}&cam=${id}`;
