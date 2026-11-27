// Haalt het feratel-webcamoverzicht op en schrijft data/feratel-cams.json.
//
//   npm run sync:feratel                 # live ophalen (http, werkt lokaal en in CI)
//   npm run sync:feratel -- bron.html    # uit een opgeslagen kopie van de pagina
//
// De pagina is een HTML-tabel. Rijen binnen dezelfde plaats laten de eerste
// vier kolommen (land, landcode, deelstaat, plaats) leeg via colspan; die nemen
// we over van de vorige rij.
import { readFile, writeFile } from 'node:fs/promises';

const FEED =
  'http://wtvxmlp.feratel.com/xmlpan/x3/info.jsp?pg=88803C51-0772-44C5-B2C0-8548D51BB270&lg=de&showKeywords=1&geoXY=1&xmlv3=1&nolg=1';

const decode = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const text = (s) => decode(s.replace(/<[^>]+>/g, '')).trim();

export function parseFeratel(html) {
  const start = html.indexOf('<th class="tbl_head1">Land</th>');
  if (start < 0) throw new Error('Tabel niet gevonden in feratel-pagina');
  const rows = [...html.slice(start).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]);
  const cams = [];
  let prev = null;
  for (const row of rows) {
    const vals = [];
    for (const [, attr, content] of row.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)) {
      const span = Number(/colspan="(\d+)"/.exec(attr)?.[1] ?? 1);
      if (span > 1 && !content.trim()) for (let i = 0; i < span; i++) vals.push(null);
      else vals.push(content);
    }
    if (vals.length !== 16) continue;
    for (let i = 0; i < 4; i++) if (vals[i] === null) vals[i] = prev[i];
    prev = vals;
    cams.push({
      country: text(vals[0]),
      cc: text(vals[1]),
      state: text(vals[2]),
      place: text(vals[3]),
      id: Number(text(vals[4])),
      status: Number(text(vals[5])),
      image: Number(text(vals[6])),
      location: text(vals[7]),
      tags: vals[8].split(/<br\s*\/?>/).map(text).filter(Boolean),
      has360: vals[14].includes('<img'),
      feratelUrl: /href="([^"]+)"/.exec(vals[15])?.[1] ?? null
    });
  }
  return cams;
}

const src = process.argv[2];
const html = src ? await readFile(src, 'utf8') : await (await fetch(FEED)).text();
const cams = parseFeratel(html);
if (cams.length < 100) throw new Error(`Maar ${cams.length} cams gevonden, bestand niet overschreven`);
// Hoogte en coördinaten (uit enrich-feratel.mjs) behouden voor cams die al bekend waren.
try {
  const old = new Map(JSON.parse(await readFile(new URL('../data/feratel-cams.json', import.meta.url), 'utf8')).map((c) => [c.id, c]));
  for (const c of cams) {
    const o = old.get(c.id);
    if (o?.lat != null) Object.assign(c, { altitude: o.altitude, lat: o.lat, lon: o.lon });
  }
} catch {}
await writeFile(new URL('../data/feratel-cams.json', import.meta.url), JSON.stringify(cams, null, 1) + '\n');
console.log(`${cams.length} webcams opgeslagen in data/feratel-cams.json`);
