// Redactionele teksten per wintersportplaats (intro onder de hero + feiten in het kort).
// Sleutel = "<land-slug>/<plaats-slug>". Teksten zijn eigen formuleringen op basis van
// de officiële bronnen hieronder; seizoensgebonden feiten (data, km) jaarlijks nalopen.
// Alinea's mogen <strong> en <a> bevatten.
export type PlaceContent = {
  heading: string;
  intro: string[];
  facts: { label: string; value: string }[];
  audiences: string[];
  tips?: string[];
  sources: { name: string; url: string }[];
  checked: string; // datum waarop de feiten zijn gecontroleerd
};

export const PLACE_CONTENT: Record<string, PlaceContent> = {
  'oostenrijk/kaprun': {
    heading: 'Kaprun: skiën van het dorp tot op de gletsjer',
    intro: [
      'Kaprun is een van de weinige skidorpen in Oostenrijk waar je vanuit het dorpscentrum tot op een gletsjer kunt skiën. Boven het dorp ligt de <strong>Kitzsteinhorn (3.029 m)</strong>, het enige gletsjerskigebied van het Salzburgerland. Dat zorgt voor een van de langste seizoenen van de Alpen: in de winter van 2026/27 draaien de liften van <strong>10 oktober tot ongeveer half mei</strong>, afhankelijk van de sneeuw. Zoek je sneeuwzekerheid in de herfstvakantie, rond de kerst of juist laat in het voorjaar, dan zit je hier goed.',
      'Het skigebied bestaat uit drie delen. De <strong>Kitzsteinhorn</strong> is het hooggelegen hart: 61 kilometer piste tussen 1.976 en 3.029 meter, 23 liften, brede gletsjerpistes en uitdagingen als de Black Mamba, met een helling tot 63 procent. Lager ligt de <strong>Maiskogel</strong> (768 tot 1.730 m), de familieberg aan de rand van het dorp met rustige afdalingen, gezellige hutten en een oefenhelling. Midden in Kaprun ligt de <strong>Lechnerberg</strong>, een kleine oefenweide waar de skischolen de jongste kinderen hun eerste bochten leren.',
      'Vanuit het centrum neem je de MK Maiskogelbahn en stap je over op de <strong>3K K-onnection</strong>, de langste kabelbaanverbinding van de Oostelijke Alpen, die je via de Maiskogel naar het gletsjergebied brengt. Wie in het dal bij Kesselfall vertrekt, gaat met de Gletscherjet direct omhoog.',
      'Kaprun is daarmee geschikt voor een breed publiek. <strong>Gezinnen en beginners</strong> starten overzichtelijk op de Maiskogel en de Lechnerberg, met het Maisi Park voor kinderen en de rodelbaan Maisi Flitzer. <strong>Sportieve skiërs</strong> maken kilometers op de gletsjer. <strong>Freestylers</strong> komen voor de snowparks en de superpipe met wanden van ruim zes meter, waar elk jaar internationale toppers trainen. <strong>Freeriders</strong> vinden vijf gemarkeerde off-piste routes vlak bij de liften, met een Freeride Info Base voor actuele lawine-informatie, en <strong>toerskiërs</strong> maken hoogtemeters op twee gemarkeerde routes langs de piste.',
      'Met de <strong>Ski ALPIN CARD</strong> ski je behalve in Kaprun ook op de Schmittenhöhe in Zell am See en in het Skicircus Saalbach Hinterglemm Leogang Fieberbrunn: samen 408 kilometer piste, met de skibus inbegrepen. Ook als je een dag niet skiet is er genoeg te doen: het uitzichtpunt Top of Salzburg op 3.029 meter kijkt uit over Nationaal Park Hohe Tauern, en in het dal liggen de Tauern Spa en het meer van Zell am See.'
    ],
    facts: [
      { label: 'Hoogte skigebied', value: '768 – 3.029 m' },
      { label: 'Kitzsteinhorn', value: '61 km piste, 23 liften' },
      { label: 'Seizoen 2026/27', value: '10 okt – ca. half mei' },
      { label: 'Skipas', value: 'Ski ALPIN CARD: 408 km in 3 skigebieden' },
      { label: 'Freeride', value: '5 gemarkeerde routes' },
      { label: 'Freestyle', value: 'Snowparks + superpipe' },
      { label: 'Steilste piste', value: 'Black Mamba, tot 63%' }
    ],
    audiences: ['Gezinnen', 'Beginners', 'Sportieve skiërs', 'Freestylers', 'Freeriders', 'Toerskiërs', 'Vroeg & laat in het seizoen'],
    tips: [
      'Het gletsjergebied ligt grotendeels boven de 2.000 meter: het is er vaak kouder en winderiger dan in het dal en de lucht is ijler. Neem een extra laag mee.',
      'Tijdens de <strong>Dutchweek</strong> (13–16 januari en 3–6 maart 2027) zijn er feesten, livemuziek en activiteiten in Zell am See-Kaprun.'
    ],
    sources: [
      { name: 'Kitzsteinhorn – winter', url: 'https://www.kitzsteinhorn.at/en/winter' },
      { name: 'Kitzsteinhorn – ski & board', url: 'https://www.kitzsteinhorn.at/en/winter/kitzsteinhorn-ski-board' },
      { name: 'Kitzsteinhorn – Maiskogel', url: 'https://www.kitzsteinhorn.at/en/winter/maiskogel-ski-board' },
      { name: 'Kitzsteinhorn – freeride', url: 'https://www.kitzsteinhorn.at/en/winter/kitzsteinhorn-ski-board/freeride' },
      { name: 'Zell am See-Kaprun – skigebieden', url: 'https://www.zellamsee-kaprun.com/en/sport/winter/skiing/ski-resorts' },
      { name: 'Zell am See-Kaprun – Dutchweek', url: 'https://www.zellamsee-kaprun.com/en/events/dutchweek-winter' }
    ],
    checked: '2026-11-27'
  }
};

export const contentFor = (country: string, place: string): PlaceContent | undefined => PLACE_CONTENT[`${country}/${place}`];
