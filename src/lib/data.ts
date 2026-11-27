// Datamodel van de site: landen > regio's > plaatsen > webcams, opgebouwd uit
// data/feratel-cams.json (zie scripts/sync-feratel.mjs). Alles wordt bij de build
// berekend; er is geen database nodig voor de statische pagina's.
import raw from '../../data/feratel-cams.json';

type RawCam = {
  country: string;
  cc: string;
  state: string;
  place: string;
  id: number;
  status: number;
  image: number;
  location: string;
  tags: string[];
  has360: boolean;
  feratelUrl: string | null;
  altitude?: number | null;
  lat?: number;
  lon?: number;
};

export type Cam = {
  id: number;
  name: string; // standplaats, bv. "Gaislachkogl"
  slug: string;
  tags: string[]; // Nederlandse labels
  online: boolean;
  hasImage: boolean;
  has360: boolean;
  altitude: number | null; // hoogte in meters (uit de feratel-player, zie scripts/enrich-feratel.mjs)
  lat: number | null;
  lon: number | null;
  place: Place;
  url: string; // webcampagina van de plaats met deze cam geselecteerd
};

export type Place = {
  name: string;
  slug: string;
  region: Region;
  country: Country;
  cams: Cam[];
  winter: boolean;
  networkSite: string | null; // eigen Webpact-site over deze plaats
  accommodationProject: string | null; // project in de morgenvertrekken wintersport-API
  // Meetpunten voor het weer: laagste en hoogste cam met coördinaten (dal/berg).
  weatherPoints: { label: string; lat: number; lon: number; elevation: number }[];
  hubUrl: string; // /land/plaats/ = "Wintersport in ..." (alleen voor wintersportplaatsen)
  webcamsUrl: string; // /land/plaats/webcams/
  url: string; // hoofdpagina: hubUrl voor wintersportplaatsen, anders webcamsUrl
};

export type Region = { name: string; nameDe: string; slug: string; country: Country; places: Place[]; url: string };
export type Country = {
  code: string; // ISO3 uit feratel
  iso2: string;
  name: string;
  slug: string;
  regions: Region[];
  places: Place[];
  url: string;
};

export function slugify(value: string): string {
  return value
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

const COUNTRIES: Record<string, { name: string; slug: string; iso2: string; order: number }> = {
  AUT: { name: 'Oostenrijk', slug: 'oostenrijk', iso2: 'AT', order: 1 },
  ITA: { name: 'Italië', slug: 'italie', iso2: 'IT', order: 2 },
  CHE: { name: 'Zwitserland', slug: 'zwitserland', iso2: 'CH', order: 3 },
  DEU: { name: 'Duitsland', slug: 'duitsland', iso2: 'DE', order: 4 },
  AND: { name: 'Andorra', slug: 'andorra', iso2: 'AD', order: 5 },
  ESP: { name: 'Spanje', slug: 'spanje', iso2: 'ES', order: 6 },
  CZE: { name: 'Tsjechië', slug: 'tsjechie', iso2: 'CZ', order: 7 },
  SVK: { name: 'Slowakije', slug: 'slowakije', iso2: 'SK', order: 8 },
  BEL: { name: 'België', slug: 'belgie', iso2: 'BE', order: 9 },
  SMR: { name: 'San Marino', slug: 'san-marino', iso2: 'SM', order: 10 }
};

// Nederlandse namen voor regio's waar die gangbaar zijn; de rest houdt de feratel-naam.
const REGION_NL: Record<string, string> = {
  Kärnten: 'Karinthië',
  Niederösterreich: 'Neder-Oostenrijk',
  Oberösterreich: 'Opper-Oostenrijk',
  Salzburg: 'Salzburgerland',
  Steiermark: 'Stiermarken',
  Wien: 'Wenen',
  Flandern: 'Vlaanderen',
  Genf: 'Genève',
  Glarnerland: 'Glarus',
  Tessin: 'Ticino',
  'Vaud / Waadt': 'Vaud',
  Prag: 'Praag',
  Bayern: 'Beieren',
  Hessen: 'Hessen',
  Niedersachsen: 'Nedersaksen',
  'Nordrhein-Westfalen': 'Noordrijn-Westfalen',
  'Rheinland-Pfalz': 'Rijnland-Palts',
  Sachsen: 'Saksen',
  'Sachsen-Anhalt': 'Saksen-Anhalt',
  Andalucía: 'Andalusië',
  Katalonien: 'Catalonië',
  Abruzzen: 'Abruzzen',
  Aostatal: 'Valle d’Aosta',
  Kampanien: 'Campanië',
  Lombardei: 'Lombardije',
  Südtirol: 'Zuid-Tirol',
  Toscana: 'Toscane',
  Venetien: 'Veneto'
};

const TAG_NL: Record<string, string> = {
  Skigebiet: 'Skigebied',
  Wintersportorte: 'Wintersportplaats',
  Berge: 'Bergen',
  Orte: 'Dorp',
  'Panorama (Ausblick)': 'Panorama',
  Städte: 'Stad',
  'Seen/Meer': 'Meer',
  'Flying Cams': 'Flying cam',
  Sonstiges: 'Overig',
  'Thermen/Badeanstalten': 'Therme',
  Gletscher: 'Gletsjer',
  Hotel: 'Hotel'
};
const WINTER_TAGS = new Set(['Skigebiet', 'Wintersportorte', 'Gletscher']);

// Plaatsen met een eigen site in het Webpact-netwerk. Sleutel = slug van de plaats.
const NETWORK: Record<string, string> = {};
const net = (site: string, places: string[]) => places.forEach((p) => (NETWORK[p] = site));
net('soelden.nl', ['solden', 'obergurgl', 'hochgurgl', 'vent']);
net('ischgl.nl', ['ischgl', 'galtur', 'kappl', 'see-im-paznaun']);
net('kitzbuhel.nl', ['kitzbuhel']);
net('kirchberg-kitzbuhel.nl', ['kirchberg', 'kirchberg-in-tirol']);
net('serfausfissladis.nl', ['serfaus', 'fiss', 'ladis']);
net('zellamsee.nl', ['zell-am-see']);
net('kaprun-zellamsee.nl', ['kaprun']);
net('saalbach-hinterglemm.nl', ['saalbach', 'hinterglemm', 'saalbach-hinterglemm', 'leogang']);
net('gerlos-konigsleiten.nl', ['gerlos', 'konigsleiten', 'wald-konigsleiten']);
net('zillertal-arena.nl', ['zell-am-ziller']);
net('fugen-kaltenbach.nl', ['fugen', 'fugenberg', 'hochfugen', 'kaltenbach']);
net('zillertaltravel.nl', ['mayrhofen', 'finkenberg', 'hippach', 'tux', 'hintertux', 'lanersbach', 'aschau-im-zillertal', 'stumm', 'uderns', 'ried-im-zillertal', 'ramsau-im-zillertal', 'schwendau']);
net('zugspitz-arena.nl', ['ehrwald', 'lermoos', 'biberwier', 'berwang', 'bichlbach', 'heiterwang']);
net('flachau-wagrain.nl', ['flachau', 'wagrain']);
net('salzburgersportwelt.nl', ['altenmarkt-im-pongau', 'radstadt', 'zauchensee', 'filzmoos', 'eben-im-pongau', 'st-johann-im-pongau', 'kleinarl']);
net('bad-gastein.nl', ['bad-gastein', 'bad-hofgastein', 'dorfgastein', 'sportgastein']);
net('stantonamarlberg.nl', ['st-anton-am-arlberg', 'st-christoph-am-arlberg', 'stuben-am-arlberg']);
net('lech.nl', ['lech', 'lech-am-arlberg', 'zurs', 'zurs-am-arlberg', 'oberlech', 'warth']);
net('skiweltwilderkaiser.nl', ['ellmau', 'going', 'scheffau', 'scheffau-am-wilden-kaiser', 'soll', 'soll-am-wilden-kaiser', 'itter', 'hopfgarten-im-brixental', 'brixen-im-thale']);
net('westendorf-brixental.nl', ['westendorf']);
net('skikleinwalsertal.nl', ['riezlern', 'riezlern-kleinwalsertal', 'hirschegg', 'mittelberg', 'kleinwalsertal']);
net('silvrettamontafon.nl', ['schruns', 'tschagguns', 'gaschurn', 'st-gallenkirch', 'partenen', 'vandans']);

// Projecten in de wintersport-API van morgenvertrekken.nl (accommodaties + pakketten).
const ACCOMMODATION: Record<string, string> = {};
const acc = (project: string, places: string[]) => places.forEach((p) => (ACCOMMODATION[p] = project));
acc('saalbach', ['saalbach', 'hinterglemm', 'saalbach-hinterglemm', 'leogang']);
acc('zellamsee', ['zell-am-see', 'kaprun']);
acc('gerlos', ['gerlos', 'konigsleiten', 'wald-konigsleiten']);
acc('zillertal', ['mayrhofen', 'finkenberg', 'hippach', 'tux', 'hintertux', 'lanersbach', 'aschau-im-zillertal', 'stumm', 'uderns', 'ried-im-zillertal', 'ramsau-im-zillertal', 'schwendau', 'fugen', 'fugenberg', 'hochfugen', 'kaltenbach', 'zell-am-ziller']);

function build() {
  const countries = new Map<string, Country>();
  const regions = new Map<string, Region>();
  const places = new Map<string, Place>();
  const cams: Cam[] = [];

  for (const r of raw as RawCam[]) {
    const meta = COUNTRIES[r.cc] ?? { name: r.country, slug: slugify(r.country), iso2: '', order: 99 };
    let country = countries.get(r.cc);
    if (!country) {
      country = { code: r.cc, iso2: meta.iso2, name: meta.name, slug: meta.slug, regions: [], places: [], url: `/${meta.slug}/` };
      countries.set(r.cc, country);
    }
    const regionKey = `${r.cc}|${r.state}`;
    let region = regions.get(regionKey);
    if (!region) {
      const name = REGION_NL[r.state] ?? r.state;
      const slug = slugify(name);
      region = { name, nameDe: r.state, slug, country, places: [], url: `/${country.slug}/regio/${slug}/` };
      regions.set(regionKey, region);
      country.regions.push(region);
    }
    const placeSlug = slugify(r.place);
    const placeKey = `${r.cc}|${placeSlug}`;
    let place = places.get(placeKey);
    if (!place) {
      place = {
        name: r.place,
        slug: placeSlug,
        region,
        country,
        cams: [],
        winter: false,
        networkSite: country.code === 'AUT' ? NETWORK[placeSlug] ?? null : null,
        accommodationProject: country.code === 'AUT' ? ACCOMMODATION[placeSlug] ?? null : null,
        weatherPoints: [],
        hubUrl: `/${country.slug}/${placeSlug}/`,
        webcamsUrl: `/${country.slug}/${placeSlug}/webcams/`,
        url: ''
      };
      places.set(placeKey, place);
      region.places.push(place);
      country.places.push(place);
    }
    if (r.tags.some((t) => WINTER_TAGS.has(t))) place.winter = true;

    let camSlug = slugify(r.location) || String(r.id);
    if (place.cams.some((c) => c.slug === camSlug)) camSlug = `${camSlug}-${r.id}`;
    const cam: Cam = {
      id: r.id,
      name: r.location || r.place,
      slug: camSlug,
      tags: r.tags.map((t) => TAG_NL[t] ?? t),
      online: r.status === 0,
      hasImage: r.image === 1,
      has360: r.has360,
      altitude: r.altitude ?? null,
      lat: r.lat ?? null,
      lon: r.lon ?? null,
      place,
      url: `${place.webcamsUrl}#cam-${r.id}`
    };
    place.cams.push(cam);
    cams.push(cam);
  }

  const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, 'nl');
  const countryList = [...countries.values()].sort((a, b) => (COUNTRIES[a.code]?.order ?? 99) - (COUNTRIES[b.code]?.order ?? 99));
  for (const c of countryList) {
    c.regions.sort(byName);
    c.places.sort(byName);
    c.regions.forEach((r) => r.places.sort(byName));
  }
  for (const p of places.values()) {
    p.url = p.winter ? p.hubUrl : p.webcamsUrl;
    // Cams met coördinaten en hoogte; uitschieters (>30 km van het midden van de plaats) negeren.
    const withGeo = p.cams.filter((c) => c.lat != null && c.lon != null && c.altitude != null);
    const median = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
    const mLat = median(withGeo.map((c) => c.lat!));
    const mLon = median(withGeo.map((c) => c.lon!));
    const km = (c: Cam) => Math.hypot(c.lat! - mLat, (c.lon! - mLon) * Math.cos((mLat * Math.PI) / 180)) * 111;
    const geo = withGeo.filter((c) => km(c) <= 30).sort((a, b) => a.altitude! - b.altitude!);
    if (geo.length) {
      const low = geo[0];
      const high = geo[geo.length - 1];
      const pt = (c: Cam, label: string) => ({ label, lat: c.lat!, lon: c.lon!, elevation: c.altitude! });
      p.weatherPoints = high.altitude! - low.altitude! >= 400 ? [pt(low, 'Dal'), pt(high, 'Berg')] : [pt(high, p.name)];
    }
  }
  // Volgorde per plaats: live cams eerst, dan offline, flying cams altijd helemaal onderaan.
  const isFlying = (c: Cam) => c.tags.includes('Flying cam') || /flying\s*cam/i.test(c.name);
  for (const p of places.values())
    p.cams.sort((a, b) => Number(isFlying(a)) - Number(isFlying(b)) || Number(b.online && b.hasImage) - Number(a.online && a.hasImage));

  return { countries: countryList, regions: [...regions.values()], places: [...places.values()], cams };
}

export const { countries, regions, places, cams } = build();

export const placeBySlug = (country: string, slug: string) => places.find((p) => p.country.slug === country && p.slug === slug);

// Plaatsen die we op de homepage uitlichten (als ze in de feed zitten).
const FEATURED = ['solden', 'ischgl', 'mayrhofen', 'saalbach', 'zell-am-see', 'kitzbuhel', 'st-anton-am-arlberg', 'serfaus', 'obergurgl', 'lech', 'flachau', 'gerlos'];
export const featuredPlaces = FEATURED.map((s) => places.find((p) => p.slug === s && p.country.code === 'AUT')).filter(
  (p): p is Place => !!p
);

export const liveCams = (list: Cam[]) => list.filter((c) => c.online && c.hasImage);
