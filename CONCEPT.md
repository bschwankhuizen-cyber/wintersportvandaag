# wintersportvandaag.nl: concept

> Status: fase 1 gebouwd (Astro + Worker). Besluiten: feratel-licentie loopt via United Orange B.V.,
> Astro akkoord, Booking.com aid=312670, plaatsen met een netwerksite krijgen gewoon volledige content
> (wel een link naar de netwerksite in het boekblok).

## 1. Positionering: de "vandaag"-laag boven het Webpact-netwerk

Webpact/United Orange heeft al ~35 wintersportsites, maar die zijn allemaal **per bestemming**
(soelden.nl, zellamsee.nl, valthorens.nl, ...) of **per product** (skiverhuur.nl, skischool.nl,
skiverhuur-vergelijken.nl). Een **landelijk, actueel overzicht** ontbreekt.

wintersportvandaag.nl wordt dat overzicht:

- **Wat is het?** Hoe ziet het er nú uit in de Alpen: live webcams, sneeuwhoogte, verse sneeuw,
  weer van vandaag en morgen, open liften (later).
- **Waarom komen bezoekers terug?** Webcams en sneeuwhoogtes check je dagelijks, voor en tijdens
  je vakantie. Dat levert veel herhaalbezoek en veel pageviews per bezoek op.
- **Hoe is het aanvullend?**
  1. **Verkeersverdeler voor het netwerk.** Elke plaatspagina linkt prominent naar de eigen
     bestemmingssite ("Alles over Sölden → soelden.nl"). Dat is relevante, thematische
     linkbuilding voor het hele netwerk.
  2. **Hergebruik van wat er al is.** De accommodatie-aanbiedingen komen uit de bestaande
     wintersport-module van morgenvertrekken (`/api/public/wintersport/[resort]`, TradeTracker-feeds
     van Sunweb, TUI, Summit enz.). Skiverhuur en skiles verwijzen naar
     skiverhuur-vergelijken.nl en skischool.nl, of rechtstreeks naar CheckYeti, Sport2000 Rent en Intersport Rent.
  3. **Geen kannibalisatie.** Waar al een bestemmingssite bestaat, houdt wintersportvandaag de
     diepe content (pistekaart, uitgebreide skipasinfo, hotelgidsen) kort en linkt door. Volledige
     content komt alleen op wintersportvandaag voor plaatsen **zonder** eigen netwerksite.
     Zo concurreren we niet met onszelf in Google.
  4. **Last-minute koppeling.** Het blok "Morgen vertrekken naar de sneeuw" haalt deals uit
     morgenvertrekken.nl en linkt daarnaartoe.

Kernzoekwoorden: *webcam [plaats]*, *sneeuwhoogte [plaats/land]*, *sneeuwverwachting*,
*waar ligt sneeuw*, *skipas prijzen [plaats]*, *wintersport [plaats]*.

## 2. Databronnen

| Data | Bron | Verversen |
|---|---|---|
| Webcams (lijst, coördinaten, keywords) | feratel XML-panorama (`wtvxmlp.feratel.com/xmlpan/x3/info.jsp?pg=…`) | cron in de Worker, elke 30 min |
| Webcambeeld / player | feratel webtv-player (iframe/JS) + preview-afbeeldingen uit de XML | live |
| Weer, sneeuwval, sneeuwhoogte (model) | Open-Meteo, op de coördinaten van de cam/plaats | elk uur |
| Accommodaties en pakketten | morgenvertrekken wintersport-API (TradeTracker-feeds) | bestaat al |
| Booking.com | affiliate-deeplink/zoekbox per plaats | live |
| Skiverhuur, skiles | CheckYeti / Sport2000 Rent / Intersport Rent / skischool.nl | affiliate-links |
| Skipasprijzen, pistekaart, foto's | eigen redactie (D1 + R2), later deels gegenereerd | per seizoen |

> **Let op, licentie feratel.** De `pg=`-sleutel is een partnersleutel. Check of jouw
> feratel-overeenkomst toestaat dat de cams op een nieuw domein ingebed worden. Gebruik in elk geval de
> officiële player en preview-URL's uit de feed, en kopieer geen beelden naar onze eigen opslag.
>
> **Feed ophalen vanuit de ontwikkelsessie.** Ook met `wtvxmlp.feratel.com` op de allowlist lukt het niet:
> de sessieproxy ondersteunt alleen HTTPS, en feratel verbreekt de verbinding op poort 443 (de feed is
> alleen via `http://` bereikbaar). In productie is dat geen probleem: de Cloudflare Worker haalt de feed
> gewoon via http op. Voor de ontwikkeling zijn er twee opties: sla de XML één keer op als
> `data/feratel-sample.xml` in de repo, of laat de Worker de feed doorgeven via een eigen
> https-endpoint (`/api/feratel-raw`, beveiligd met een geheim).

## 3. URL-structuur

Principes: Nederlands, lowercase, geen accenten (`solden`, niet `sölden`), land altijd in het
pad, maximaal 3 niveaus diep, één canonieke URL per onderwerp.

```
/                                   Home: "Wintersport vandaag", sneeuwtop-10, uitgelichte cams, deals
/webcams/                           Alle webcams (filter op land/regio, kaart)
/sneeuwhoogte/                      Ranking sneeuwhoogte + verse sneeuw (24u/72u) per plaats
/sneeuwverwachting/                 Waar valt de komende 7 dagen de meeste sneeuw
/skipas-prijzen/                    Vergelijkingstabel skipasprijzen seizoen 2026/27
/wintersport-aanbiedingen/          Deals (feeds + morgenvertrekken last-minute)

/oostenrijk/                        Landpagina: regio's, plaatsen, sneeuwoverzicht
/oostenrijk/regio/tirol/            Regiopagina (aparte /regio/-namespace = geen botsing met plaatsnamen)

/oostenrijk/solden/                 PLAATS-HUB: cams, weer, sneeuw, deals, skiverhuur, link naar soelden.nl
/oostenrijk/solden/webcams/         Alle cams van Sölden (zoekterm "webcam sölden")
/oostenrijk/solden/webcams/gaislachkogl/   Losse cam-pagina (long tail, groot beeld, tijdlapse)
/oostenrijk/solden/weer/            Weer + sneeuwverwachting 7 dagen
/oostenrijk/solden/skipas/          Skipasprijzen (alleen als er geen netwerksite is; anders kort + link)
/oostenrijk/solden/pistekaart/      Pistekaart (idem)
/oostenrijk/solden/accommodaties/   Accommodaties + skipas-pakketten (feeds + Booking.com)
/oostenrijk/solden/skiverhuur/      Skiverhuur + skiles (affiliate)

/nieuws/                            Sneeuwnieuws, openingsdata, seizoensupdates
/nieuws/2026/11/eerste-sneeuw-tirol/

/over-ons/ /contact/ /privacy/ /cookies/
/sitemap.xml  /sitemap-webcams.xml  /robots.txt
```

- Plaatsen zonder eigen data (alleen een cam) krijgen wel een hub, maar die staat op `noindex`
  totdat er genoeg unieke content op staat (sneeuw + weer + minimaal ~150 woorden). Zo voorkomen we
  "thin content".
- Zoekmachinevriendelijke titels, bijvoorbeeld *"Webcam Sölden live: sneeuwhoogte en weer vandaag"*.
- Structured data: `Place`/`TouristDestination`, `BreadcrumbList`, `ImageObject` voor cams en
  `Product`/`Offer` voor deals.

## 4. Verdienmodel

| Stroom | Waar op de site | Inschatting |
|---|---|---|
| Accommodatie + skipas-pakketten (Sunweb, TUI, Summit, …) via TradeTracker | hub, /accommodaties/, /aanbiedingen/ | hoofdinkomsten, hoge orderwaarde |
| Booking.com (hotels, appartementen) | hub, /accommodaties/ (zoekbox met data) | aanvulling waar geen feed is |
| Skiverhuur (CheckYeti, Sport2000, Intersport) | /skiverhuur/, blok op de hub | hoge conversie, kleine commissie |
| Skiles (CheckYeti, skischool.nl) | /skiverhuur/ (gecombineerd blok) | idem |
| Display-advertenties (later, bijv. AdSense of Ezoic) | cam-pagina's (veel views, weinig koopintentie) | pas bij voldoende verkeer |
| Sponsoring (VVV's, skigebieden, aanbieders) | "uitgelicht"-plaatsen op home/landpagina | via het bestaande "adverteren"-kanaal |
| Doorverwijzing naar netwerksites | elke hub | indirecte waarde (verkeer en linkkracht) |

Principe: **cams trekken het verkeer, de hub converteert.** Elke cam-pagina krijgt onder het beeld
een compact, contextueel blok ("Zelf hier skiën? Vanaf € 389 p.p. incl. skipas →").

## 5. Techniek

- **Cloudflare Worker `wintersportvandaag.nl`** met static assets. Voorstel: **Astro** (statisch
  waar het kan, server-rendered voor live data), deploy via `wrangler`.
- **D1** voor plaatsen, cams, regio's en redactionele content. **KV** voor de gecachete feratel- en
  weerdata. **R2** voor eigen foto's en pistekaarten.
- **Cron Triggers**: feratel-sync (30 min), weer/sneeuw (60 min), deals ophalen (via de morgenvertrekken-API, 6 uur).
- **Mapping feratel → plaats**: een tabel die cam-ID's koppelt aan een plaats-slug, land, regio en eventueel een
  netwerksite (bijv. `solden` → `soelden.nl`). De eerste vulling gaat automatisch op keywords en coördinaten;
  daarna corrigeer je in een eenvoudige admin.
- Snel en licht: cams lazy-loaden (eerst de preview-afbeelding, de player pas bij een klik). Dat is goed
  voor Core Web Vitals en voorkomt tientallen iframes per pagina.

## 6. Fasering

1. **MVP (2–3 weken werk)**: feratel-import, home, /webcams/, land-, regio- en plaatspagina's,
   cam-pagina's, weer en sneeuw via Open-Meteo, dealsblok uit de morgenvertrekken-API,
   skiverhuurblok en links naar netwerksites. Plus sitemaps en structured data.
2. **Content**: skipasprijzen (tabel + plaatspagina's), pistekaarten, foto's, Booking.com-zoekbox,
   /sneeuwhoogte/- en /sneeuwverwachting/-rankings.
3. **Groei**: nieuws en seizoensupdates, sneeuwalert per e-mail ("30 cm verse sneeuw in je
   favoriete plaats"), favorieten, tijdlapse van cams, advertenties en sponsoring.

## 7. Open vragen

1. Mag de feratel-sleutel (`pg=88803C51-…`) op dit nieuwe domein gebruikt worden?
2. Akkoord met Astro op Cloudflare Workers? (morgenvertrekken draait op Next.js/Vercel. Kan ook,
   maar Astro is lichter op Workers.)
3. Booking.com-affiliate: welk account of partner-ID (direct of via Awin/TradeTracker)?
4. Moeten de plaatsen met een eigen netwerksite volledige content krijgen, of alleen kort + doorlinken
   (mijn advies: kort + doorlinken)?
5. Het accommodatieblok via de bestaande morgenvertrekken-API, of een eigen kopie van de feeds?
   (Advies: de API hergebruiken en eventueel per resort meer projecten toevoegen.)
