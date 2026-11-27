// Vult data/feratel-cams.json aan met hoogte (m) en coördinaten per cam.
//
//   npm run enrich:feratel            # alleen cams zonder hoogte
//   npm run enrich:feratel -- --all   # alles opnieuw
//
// Bron: de feratel webtv-player. Die pagina bevat een kaart met markers voor alle
// cams in dezelfde groep: L.marker([lat, lon]) ... cam=ID ... "Locatie | 3029 m".
// Eén pagina levert dus meestal gegevens voor meerdere cams op.
import { readFile, writeFile } from 'node:fs/promises';

const PG = '88803C51-0772-44C5-B2C0-8548D51BB270';
const FILE = new URL('../data/feratel-cams.json', import.meta.url);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';

export function parsePlayer(html) {
  // Per marker: coördinaten, cam-ID en (als feratel die heeft) de hoogte. Flying cams hebben geen hoogte.
  const found = new Map();
  for (const seg of html.split('L.marker(').slice(1)) {
    const coords = /^\[\s*([\d.-]+)\s*,\s*([\d.-]+)\s*\]/.exec(seg);
    const cam = /cam=(\d+)/.exec(seg);
    if (!coords || !cam) continue;
    const alt = /\|\s*<nobr>(\d+)\s*m<\/nobr>/.exec(seg);
    found.set(Number(cam[1]), {
      lat: Number(coords[1]),
      lon: Number(coords[2]),
      altitude: alt && Number(alt[1]) > 0 ? Number(alt[1]) : null
    });
  }
  return found;
}

const all = process.argv.includes('--all');
const cams = JSON.parse(await readFile(FILE, 'utf8'));
const byId = new Map(cams.map((c) => [c.id, c]));
const todo = cams.filter((c) => all || c.lat == null);
const done = new Set();
let pages = 0;

for (const cam of todo) {
  if (done.has(cam.id)) continue;
  const url = `https://webtv.feratel.com/webtv/?design=v5&pg=${PG}&cam=${cam.id}&lg=de`;
  let html = '';
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA } });
    html = res.ok ? await res.text() : '';
  } catch {}
  pages++;
  done.add(cam.id);
  for (const [id, info] of parsePlayer(html)) {
    const c = byId.get(id);
    if (!c) continue;
    Object.assign(c, info);
    done.add(id);
  }
  if (pages % 25 === 0) console.log(`${pages} pagina's, ${cams.filter((c) => c.lat != null).length} cams met coördinaten`);
  await new Promise((r) => setTimeout(r, 300));
}

await writeFile(FILE, JSON.stringify(cams, null, 1) + '\n');
const withAlt = cams.filter((c) => c.altitude != null).length;
const withGeo = cams.filter((c) => c.lat != null).length;
console.log(`Klaar: ${pages} pagina's opgehaald. ${withGeo} van ${cams.length} cams hebben coördinaten, ${withAlt} hebben een hoogte.`);
