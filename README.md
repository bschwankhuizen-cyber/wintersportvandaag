# wintersportvandaag.nl

Live webcams (feratel), sneeuwhoogte en weer (Open-Meteo) voor ~540 plaatsen, met affiliate-blokken
(Booking.com, accommodatie + skipas via de morgenvertrekken-API, skiverhuur, skiles).

Stack: Astro (statisch) + Cloudflare Worker `wintersportvandaag` (assets + `/img/*` en `/api/*`).
Zie `CONCEPT.md` voor positionering, URL-structuur en fasering.

## Commando's

```bash
npm install
npm run sync:feratel   # webcamlijst verversen -> data/feratel-cams.json
npm run enrich:feratel # hoogte + coördinaten per cam toevoegen (uit de feratel-player)
npm run dev            # Astro dev-server (zonder Worker: geen stills/weer)
npm run preview        # build + wrangler dev (met Worker)
npm run deploy         # build + deploy naar Cloudflare
```

## Structuur

- `data/feratel-cams.json`: alle webcams (land, regio, plaats, cam-ID, status, tags)
- `src/lib/data.ts`: datamodel, Nederlandse namen, koppeling plaats → netwerksite en morgenvertrekken-project
- `src/config.ts`: Booking.com-ID (aid 312670), partnerlinks, feratel-URL's
- `src/pages/`: `/`, `/webcams/`, `/[land]/`, `/[land]/regio/[regio]/`, `/[land]/[plaats]/` (wintersport-hub), `/[land]/[plaats]/webcams/` (alle cams)
- `worker/index.ts`: `/img/cam/:id.jpg` en `/img/pano/:id.jpg` (feratel-stills via https), `/api/weer?q=&cc=`
