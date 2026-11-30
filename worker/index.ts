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
const SNOW_TTL = 3600;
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

async function snow(place: string): Promise<Response> {
  const path = SNOW_SOURCES[place];
  if (!path) return json({ error: 'geen bron voor deze plaats' }, 404, 3600);
  const url = `https://www.sneeuwhoogte.nl${path}`;
  const data = await cachedJson(`sneeuw/${place}`, SNOW_TTL, async () => {
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; WintersportVandaag/1.0; +https://wintersportvandaag.nl)' } });
    if (!res.ok) throw new Error(`sneeuwhoogte ${res.status}`);
    return { ...parseSneeuwhoogte(await res.text()), bron: 'Sneeuwhoogte.nl', bronUrl: url };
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

    // www → kaal domein
    if (url.hostname === 'www.wintersportvandaag.nl') {
      url.hostname = 'wintersportvandaag.nl';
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

    if (url.pathname.startsWith('/api/')) return json({ error: 'niet gevonden' }, 404);
    return env.ASSETS.fetch(request);
  }
} satisfies ExportedHandler<Env>;
