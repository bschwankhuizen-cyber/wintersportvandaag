// Cloudflare Worker voor wintersportvandaag.nl
//
// - Statische pagina's (Astro-build in ./dist) via de ASSETS-binding.
// - /img/cam/:id.jpg, /img/pano/:id.jpg: webcambeelden van feratel, via onze eigen
//   domeinnaam (https, eigen cache); upstream eerst https, anders http.
// - /api/weer?q=Sölden&cc=AT: weer, sneeuwhoogte en sneeuwverwachting via Open-Meteo.

import { SNOW_SOURCES } from '../src/lib/snowSources';

interface Env {
  ASSETS: Fetcher;
}

const DESIGN = 'dcsdesign=WTP_united-orange.com&design=v5';
const IMG_TTL = 600; // 10 minuten: de stills verversen ongeveer elke 10 minuten
const WEATHER_TTL = 3600;
const GEO_TTL = 60 * 60 * 24 * 30;

async function camImage(kind: 'cam' | 'pano', id: string, t: string | null): Promise<Response> {
  const size = t === '36' || t === '38' ? `t=${t}&` : '';
  const path =
    kind === 'cam'
      ? `wtvthmb.feratel.com/thumbnails/${id}.jpeg?${size}${DESIGN}`
      : `wtvpanothumb.feratel.com/panothumb/${id}.jpeg?${DESIGN}`;
  const get = (scheme: string) => fetch(`${scheme}://${path}`, { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': IMG_TTL, '300-599': 0 } }, headers: { 'user-agent': 'Mozilla/5.0 (compatible; WintersportVandaag/1.0)' } }).catch(() => null);
  let upstream = await get('https');
  if (!upstream || !upstream.ok) upstream = await get('http');
  const type = upstream?.headers.get('content-type') ?? '';
  if (!upstream || !upstream.ok || !type.startsWith('image/')) {
    return new Response('Geen beeld', { status: 404, headers: { 'cache-control': 'no-store', 'x-upstream-status': String(upstream?.status ?? 'fetch-error'), 'x-upstream-type': type } });
  }
  return new Response(upstream.body, {
    headers: {
      'content-type': type,
      'cache-control': `public, max-age=${IMG_TTL}, stale-while-revalidate=600`,
      'access-control-allow-origin': '*'
    }
  });
}

async function cachedJson(key: string, ttl: number, load: () => Promise<unknown>): Promise<unknown> {
  const cache = caches.default;
  const req = new Request(`https://cache.wintersportvandaag.nl/${key}`);
  const hit = await cache.match(req);
  if (hit) return hit.json();
  const data = await load();
  await cache.put(req, new Response(JSON.stringify(data), { headers: { 'cache-control': `public, max-age=${ttl}` } }));
  return data;
}

type Geo = { latitude: number; longitude: number; elevation?: number; name: string } | null;

async function geocode(q: string, cc: string): Promise<Geo> {
  return (await cachedJson(`geo/${cc}/${encodeURIComponent(q.toLowerCase())}`, GEO_TTL, async () => {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=de&format=json${cc ? `&countryCode=${cc}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as { results?: (Geo & { country_code?: string })[] };
    const hit = json.results?.find((r) => !cc || r?.country_code === cc) ?? json.results?.[0];
    return hit ? { latitude: hit.latitude, longitude: hit.longitude, elevation: hit.elevation, name: hit.name } : null;
  })) as Geo;
}

async function weather(geo: Geo): Promise<Response> {
  if (!geo) return json({ error: 'plaats niet gevonden' }, 404, 3600);
  const data = await cachedJson(`weer/${geo.latitude.toFixed(3)},${geo.longitude.toFixed(3)},${geo.elevation ?? ''}`, WEATHER_TTL, async () => {
    const params = new URLSearchParams({
      latitude: String(geo.latitude),
      longitude: String(geo.longitude),
      ...(geo.elevation != null ? { elevation: String(geo.elevation) } : {}),
      current: 'temperature_2m,weather_code,snow_depth,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,sunshine_duration',
      timezone: 'Europe/Amsterdam',
      forecast_days: '7'
    });
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    const w = (await res.json()) as any;
    return {
      place: geo.name,
      elevation: geo.elevation ?? w.elevation ?? null,
      current: {
        temperature: w.current?.temperature_2m ?? null,
        weatherCode: w.current?.weather_code ?? null,
        snowDepthCm: w.current?.snow_depth != null ? Math.round(w.current.snow_depth * 100) : null,
        windKmh: w.current?.wind_speed_10m ?? null
      },
      daily: (w.daily?.time ?? []).map((date: string, i: number) => ({
        date,
        weatherCode: w.daily.weather_code[i],
        tMax: w.daily.temperature_2m_max[i],
        tMin: w.daily.temperature_2m_min[i],
        snowfallCm: w.daily.snowfall_sum[i],
        sunHours: Math.round((w.daily.sunshine_duration[i] ?? 0) / 360) / 10
      })),
      updated: new Date().toISOString()
    };
  });
  return json(data, 200, 900);
}

// Actuele sneeuwhoogte van sneeuwhoogte.nl (berg/dal, open pistes/liften), max. 1x per uur opgehaald.
// Sneeuwhoogtes worden één keer per dag opgehaald. De dag "wisselt" om 09:00 Oostenrijkse
// tijd, zodat het ochtendrapport van de skigebieden (meestal rond 7-8 uur) meegenomen wordt.
const SNOW_TTL = 86400;
const snowDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna' }).format(new Date(Date.now() - 9 * 3600000));
const clean = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export function parseSneeuwhoogte(html: string) {
  const depth = (label: string) => {
    const m = new RegExp(`summary-card__label">${label}</span><span>\\s*(\\d+)\\s*cm`).exec(html);
    return m ? Number(m[1]) : null;
  };
  const row = (label: string) => {
    const m = new RegExp(`<th scope="row">\\s*${label}\\s*</th>\\s*<td>([\\s\\S]*?)</td>`).exec(html);
    return m ? clean(m[1]) : null;
  };
  return {
    berg: depth('Berg'),
    dal: depth('Dal'),
    bijgewerkt: row('Laatste update'),
    pistekwaliteit: row('Pistekwaliteit'),
    pistesOpen: row('Pistes open'),
    liftenOpen: row('Liften open'),
    sneeuwkwaliteit: row('Sneeuwkwaliteit'),
    dalafdaling: row('Dalafdaling'),
    laatsteSneeuwval: row('Laatste sneeuwval'),
    laatste24u: row('Laatste 24 uur')
  };
}

// Officiële sneeuwhoogtes van de Kitzsteinhorn: per meetstation naam, hoogte en cm.
export function parseKitzsteinhorn(html: string) {
  const i = html.search(/<div>Snow depth<\/div>/);
  if (i < 0) return { stations: [] as Station[] };
  const block = html.slice(i, html.indexOf('</details>', i));
  const stations: Station[] = [];
  for (const m of block.matchAll(/weather-table__location">([^<]+)<br\s*\/?>\s*<small>([\d.,]+)\s*m<\/small>[\s\S]*?<span>\s*(\d+)\s*cm/g)) {
    stations.push({ name: m[1].trim(), altitude: Number(m[2].replace(/[.,]/g, '')), cm: Number(m[3]) });
  }
  const date = /weather-table__month">(\w+)<\/div>\s*<div class="weather-table__day">(\d+)/.exec(html.slice(Math.max(0, i - 600), i));
  const NL: Record<string, string> = { Jan: 'jan', Feb: 'feb', Mar: 'mrt', Apr: 'apr', May: 'mei', Jun: 'jun', Jul: 'jul', Aug: 'aug', Sep: 'sep', Oct: 'okt', Nov: 'nov', Dec: 'dec' };
  return { stations, datum: date ? `${date[2]} ${NL[date[1]] ?? date[1]}` : null };
}

type Station = { name: string; altitude: number; cm: number; nieuw?: number | null };

// Sneeuwrapport van Zell am See-Kaprun: per station naam, hoogte, verse sneeuw (+x cm) en totaal.
export function parseZellAmSee(html: string): Station[] {
  const out: Station[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/<strong>([^<]+)<\/strong>\s*<span>at ([\d.,]+) m<\/span>/g)) {
    const name = m[1].trim();
    if (seen.has(name)) continue;
    const seg = html.slice(m.index! + m[0].length, m.index! + m[0].length + 4000).replace(/<svg[\s\S]*?<\/svg>/g, '');
    const txt = seg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const v = /^\s*\+?([\d.,]+)\s*cm\s+([\d.,]+)\s*cm/.exec(txt);
    if (!v) continue;
    seen.add(name);
    out.push({ name, altitude: Number(m[2].replace(/[.,]/g, '')), cm: Number(v[2].replace(',', '.')), nieuw: Number(v[1].replace(',', '.')) });
  }
  return out;
}
export type SnowReport = {
  berg: number | null; dal: number | null; bergHoogte?: number | null; dalHoogte?: number | null;
  stations?: Station[]; bijgewerkt?: string | null; bron: string; bronUrl: string; [k: string]: unknown;
};

async function loadSnow(place: string): Promise<SnowReport | null> {
  const src = SNOW_SOURCES[place];
  if (!src) return null;
  return (await cachedJson(`sneeuw/${place}/${snowDay()}`, SNOW_TTL, async () => {
    const res = await fetch(`${src.url}${src.url.includes('?') ? '&' : '?'}_=${Date.now()}`, { cf: { cacheTtl: 0, cacheEverything: false }, headers: { 'user-agent': 'Mozilla/5.0 (compatible; WintersportVandaag/1.0; +https://www.wintersportvandaag.nl)', 'cache-control': 'no-cache', 'accept-language': 'en' } });
    if (!res.ok) throw new Error(`${src.name} ${res.status}`);
    const html = await res.text();
    if (src.type === 'kitzsteinhorn') {
      const { stations, datum } = parseKitzsteinhorn(html);
      const sorted = [...stations].sort((x, y) => x.altitude - y.altitude);
      const low = sorted[0], high = sorted[sorted.length - 1];
      return { berg: high?.cm ?? null, bergHoogte: high?.altitude ?? null, dal: low?.cm ?? null, dalHoogte: low?.altitude ?? null, stations: sorted, bijgewerkt: datum, bron: src.name, bronUrl: src.url };
    }
    if (src.type === 'zellamsee') {
      const all = parseZellAmSee(html);
      const pick = (n?: string) => (n ? all.find((x) => x.name.toLowerCase() === n.toLowerCase()) : undefined);
      const sorted = [...all].sort((x, y) => x.altitude - y.altitude);
      const high = pick(src.berg) ?? sorted[sorted.length - 1];
      const low = pick(src.dal) ?? sorted[0];
      const label = (st: Station) => (st.name === 'Valley' ? { ...st, name: 'Dal' } : st);
      const stations = [low, high].filter(Boolean).map(label);
      return { berg: high?.cm ?? null, bergHoogte: high?.altitude ?? null, dal: low?.cm ?? null, dalHoogte: low?.altitude ?? null, stations, laatste24u: high?.nieuw != null ? `${high.nieuw} cm` : null, bijgewerkt: null, bron: src.name, bronUrl: src.url };
    }
    return { ...parseSneeuwhoogte(html), bron: src.name, bronUrl: src.url };
  })) as SnowReport;
}

async function snow(place: string): Promise<Response> {
  const data = await loadSnow(place);
  if (!data) return json({ error: 'geen bron voor deze plaats' }, 404, 3600);
  return json(data, 200, 900);
}

// /sneeuwhoogtes/: de statische pagina bevat cellen met data-snow-key + data-field;
// de Worker vult ze bij elke aanvraag met de actuele waarden (HTMLRewriter).
async function snowOverview(request: Request, env: Env): Promise<Response> {
  const page = await env.ASSETS.fetch(request);
  if (!page.ok || !(page.headers.get('content-type') ?? '').includes('text/html')) return page;
  const keys = Object.keys(SNOW_SOURCES);
  const reports = new Map<string, SnowReport | null>();
  await Promise.all(keys.map(async (k) => reports.set(k, await loadSnow(k).catch(() => null))));
  const fmt = (r: SnowReport | null, field: string): string => {
    if (!r) return '–';
    if (field === 'berg') return r.berg != null ? `${r.berg} cm` : '–';
    if (field === 'dal') return r.dal != null ? `${r.dal} cm` : '–';
    if (field === 'bergHoogte') return r.bergHoogte ? `${r.bergHoogte} m` : '';
    if (field === 'dalHoogte') return r.dalHoogte ? `${r.dalHoogte} m` : '';
    if (field === 'bijgewerkt') return (r.bijgewerkt as string) ?? '';
    return '';
  };
  const out = new HTMLRewriter()
    .on('[data-snow-key]', {
      element(el) {
        const r = reports.get(el.getAttribute('data-snow-key') ?? '') ?? null;
        const field = el.getAttribute('data-field') ?? '';
        if (field === 'sort') el.setAttribute('data-sort', String(r?.berg ?? -1));
        else el.setInnerContent(fmt(r, field));
      }
    })
    .transform(page);
  const headers = new Headers(out.headers);
  headers.set('cache-control', 'public, max-age=0, must-revalidate');
  return new Response(out.body, { status: out.status, headers });
}

// ---- Yr / MET Norway (locationforecast 2.0, classic XML) ----
const yrCode = (code: string): number => {
  const c = code.replace(/_(day|night|polartwilight)$/, '');
  if (c === 'clearsky') return 0;
  if (c === 'fair') return 1;
  if (c === 'partlycloudy') return 2;
  if (c === 'cloudy') return 3;
  if (c === 'fog') return 45;
  if (/thunder/.test(c)) return 95;
  if (/heavysnow/.test(c)) return 75;
  if (/snow/.test(c) && !/sleet/.test(c)) return c.startsWith('light') ? 71 : 73;
  if (/sleet/.test(c)) return 68;
  if (/rain/.test(c)) return c.startsWith('heavy') ? 65 : c.startsWith('light') ? 61 : 63;
  return 3;
};
const attr = (tag: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(tag)?.[1];

export function parseYr(xml: string, tz = 'Europe/Vienna') {
  type Slot = { from: Date; to: Date; temp?: number; wind?: number; precip?: number; symbol?: string };
  const slots: Slot[] = [];
  for (const m of xml.matchAll(/<time datatype="forecast" from="([^"]+)" to="([^"]+)">([\s\S]*?)<\/time>/g)) {
    const body = m[3];
    const t = /<temperature [^>]*>/.exec(body)?.[0];
    const w = /<windSpeed [^>]*>/.exec(body)?.[0];
    const p = /<precipitation [^>]*>/.exec(body)?.[0];
    const sy = /<symbol [^>]*>/.exec(body)?.[0];
    slots.push({
      from: new Date(m[1]), to: new Date(m[2]),
      temp: t ? Number(attr(t, 'value')) : undefined,
      wind: w ? Number(attr(w, 'mps')) : undefined,
      precip: p ? Number(attr(p, 'value')) : undefined,
      symbol: sy ? attr(sy, 'code') : undefined
    });
  }
  const hours = (s: Slot) => (s.to.getTime() - s.from.getTime()) / 3600000;
  const instants = slots.filter((s) => hours(s) === 0 && s.temp != null);
  const first = instants[0];
  const firstSym = slots.find((s) => hours(s) === 1 && s.symbol) ?? slots.find((s) => s.symbol);
  const day = (d: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: tz }).format(d);
  const hourOf = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(d));
  const days = new Map<string, { tMax: number; tMin: number; snow: number; rain: number; sym?: string; symScore: number; covered: Set<number> }>();
  const get = (k: string) => {
    if (!days.has(k)) days.set(k, { tMax: -99, tMin: 99, snow: 0, rain: 0, symScore: 99, covered: new Set() });
    return days.get(k)!;
  };
  for (const s of instants) {
    const d = get(day(s.from));
    d.tMax = Math.max(d.tMax, s.temp!);
    d.tMin = Math.min(d.tMin, s.temp!);
  }
  // Neerslag: per uur waar beschikbaar, anders 6-uursblokken (zonder dubbeltellen).
  const tempAt = (t: number) => instants.reduce((b, s) => (Math.abs(s.from.getTime() - t) < Math.abs(b.from.getTime() - t) ? s : b), instants[0])?.temp ?? 0;
  for (const len of [1, 6]) {
    for (const s of slots.filter((x) => hours(x) === len && x.precip != null)) {
      const d = get(day(s.from));
      const startH = s.from.getTime() / 3600000;
      const span = Array.from({ length: len }, (_, i) => startH + i);
      if (span.some((h) => d.covered.has(h))) continue;
      span.forEach((h) => d.covered.add(h));
      // Sneeuw-schatting: 1 mm neerslag bij vorst ≈ 1 cm sneeuw.
      if (tempAt(s.from.getTime()) <= 0.5) d.snow += s.precip!; else d.rain += s.precip!;
    }
    // Symbool van de dag: 6-uursblok rond het middaguur.
  }
  for (const s of slots.filter((x) => hours(x) === 6 && x.symbol)) {
    const d = get(day(s.from));
    const score = Math.abs(hourOf(s.from) - 12);
    if (score < d.symScore) { d.symScore = score; d.sym = s.symbol; }
  }
  for (const s of slots.filter((x) => hours(x) === 1 && x.symbol)) {
    const d = get(day(s.from));
    const score = Math.abs(hourOf(s.from) - 12) + 0.5;
    if (score < d.symScore) { d.symScore = score; d.sym = s.symbol; }
  }
  const daily = [...days.entries()]
    .filter(([, d]) => d.tMax > -99)
    .slice(0, 7)
    .map(([date, d]) => ({ date, weatherCode: d.sym ? yrCode(d.sym) : null, tMax: d.tMax, tMin: d.tMin, snowfallCm: Math.round(d.snow * 10) / 10, rainMm: Math.round(d.rain * 10) / 10 }));
  return {
    current: {
      temperature: first?.temp ?? null,
      weatherCode: firstSym?.symbol ? yrCode(firstSym.symbol) : null,
      snowDepthCm: null,
      windKmh: first?.wind != null ? Math.round(first.wind * 3.6) : null
    },
    daily
  };
}

async function yrWeather(lat: number, lon: number, elev?: number): Promise<Response> {
  const key = `yr/${lat.toFixed(4)},${lon.toFixed(4)},${elev ?? ''}`;
  const data = await cachedJson(key, WEATHER_TTL, async () => {
    const url = `https://api.met.no/weatherapi/locationforecast/2.0/classic?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}${elev != null ? `&altitude=${elev}` : ''}`;
    const res = await fetch(url, { headers: { 'user-agent': 'wintersportvandaag.nl (https://wintersportvandaag.nl)' } });
    if (!res.ok) throw new Error(`met.no ${res.status}`);
    return { ...parseYr(await res.text()), elevation: elev ?? null, source: 'yr', updated: new Date().toISOString() };
  });
  return json(data, 200, 900);
}

function json(data: unknown, status = 200, maxAge = 0): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${maxAge}` }
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // kaal domein → www (www is het hoofdadres)
    if (url.hostname === 'wintersportvandaag.nl') {
      url.hostname = 'www.wintersportvandaag.nl';
      return Response.redirect(url.toString(), 301);
    }

    const img = /^\/img\/(cam|pano)\/(\d{1,7})\.jpg$/.exec(url.pathname);
    if (img) return camImage(img[1] as 'cam' | 'pano', img[2], url.searchParams.get('t'));

    if (url.pathname === '/api/weer') {
      // Voorkeur: exacte coördinaten + hoogte van een cam (?lat=&lon=&elev=); anders plaatsnaam (?q=&cc=).
      const lat = Number(url.searchParams.get('lat'));
      const lon = Number(url.searchParams.get('lon'));
      const elev = url.searchParams.get('elev');
      const q = (url.searchParams.get('q') ?? '').slice(0, 80);
      const cc = (url.searchParams.get('cc') ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
      const hasCoords = url.searchParams.has('lat') && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
      if (!hasCoords && !q) return json({ error: 'lat/lon of q ontbreekt' }, 400);
      try {
        if (url.searchParams.get('bron') === 'yr' && hasCoords) {
          return await yrWeather(lat, lon, elev && /^\d{1,4}$/.test(elev) ? Number(elev) : undefined);
        }
        const geo: Geo = hasCoords
          ? { latitude: lat, longitude: lon, elevation: elev && /^\d{1,4}$/.test(elev) ? Number(elev) : undefined, name: q }
          : await geocode(q, cc);
        return await weather(geo);
      } catch (e) {
        return json({ error: 'weer tijdelijk niet beschikbaar' }, 502);
      }
    }

    if (url.pathname === '/api/sneeuw') {
      try {
        return await snow((url.searchParams.get('plaats') ?? '').slice(0, 80));
      } catch (e) {
        return json({ error: 'sneeuwhoogte tijdelijk niet beschikbaar' }, 502);
      }
    }

    if (url.pathname === '/sneeuwhoogtes/' || url.pathname === '/sneeuwhoogtes') {
      if (url.pathname === '/sneeuwhoogtes') return Response.redirect(`${url.origin}/sneeuwhoogtes/`, 301);
      return snowOverview(request, env);
    }

    if (url.pathname.startsWith('/api/')) return json({ error: 'niet gevonden' }, 404);
    return env.ASSETS.fetch(request);
  }
} satisfies ExportedHandler<Env>;
