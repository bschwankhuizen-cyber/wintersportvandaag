// Eigen beeldmateriaal per plaats: hero-foto, fotogalerij en (later) pistekaart.
// Sleutel = "<land-slug>/<plaats-slug>", bv. "oostenrijk/kaprun".
//
// Foto's toevoegen:
//   1. Zet de bestanden in public/img/plaatsen/<plaats>/ als <naam>-1920.webp, <naam>-960.webp
//      en <naam>-1200.jpg (voor social media). Zie scripts/foto.py om ze te maken.
//   2. Voeg hier een regel toe met `base` = pad zonder "-1920.webp".
export type Photo = { base: string; alt: string; credit?: string; position?: string }; // position = CSS object-position
export type PlaceMedia = {
  hero?: Photo;
  photos?: Photo[];
  pisteMap?: { src: string; small?: string; alt: string };
};

const kaprunHero: Photo = {
  base: '/img/plaatsen/kaprun/skigebied-kaprun',
  alt: 'Skigebied Kitzsteinhorn boven Kaprun met verse sneeuw, pistes en de gondelbaan onder een strakblauwe lucht'
};

// Foto's uit de mediabank van Zell am See-Kaprun (media.zellamsee-kaprun.com). Gebruik is
// toegestaan ter promotie van de regio, met vermelding van het copyright.
const zk = (file: string, alt: string, credit: string): Photo => ({ base: `/img/plaatsen/kaprun/${file}`, alt, credit });
// Volgorde = plek in de fotomozaïek: 1 groot, 2 klein, 1 breed, 4 klein.
const kaprunPhotos: Photo[] = [
  zk('skien-op-de-gletsjer', 'Twee skiërs op een zonnige gletsjerpiste met de Kitzsteinhorn op de achtergrond', 'Kitzsteinhorn'),
  zk('gondel-skigebied-kitzsteinhorn', 'Gondelbaan boven de pistes van het gletsjerskigebied Kitzsteinhorn', 'Zell am See-Kaprun'),
  zk('pistes-kitzsteinhorn', 'Brede pistes op de Kitzsteinhorn met de top van de berg op de achtergrond', 'Zell am See-Kaprun Tourismus'),
  zk('kitzsteinhorn-en-maiskogel', 'Uitzicht over de skigebieden Maiskogel en Kitzsteinhorn boven Kaprun', 'Zell am See-Kaprun'),
  zk('winterstart-kitzsteinhorn', 'Lange, brede piste onder de top van de Kitzsteinhorn bij de start van het seizoen', 'Zell am See-Kaprun'),
  zk('vers-geprepareerde-piste', 'Vers geprepareerde piste op de gletsjer met uitzicht over het dal van Zell am See', 'Zell am See-Kaprun'),
  zk('poedersneeuw-freeride', 'Freerider in verse poedersneeuw naast de pistes van de Kitzsteinhorn', 'Kitzsteinhorn'),
  zk('glacier-park-snowpark', 'Glacier Park met kickers en rails op het gletsjerplateau van de Kitzsteinhorn', 'Kitzsteinhorn')
];

export const PLACE_MEDIA: Record<string, PlaceMedia> = {
  'oostenrijk/kaprun': {
    hero: kaprunHero,
    photos: kaprunPhotos,
    pisteMap: {
      src: '/img/plaatsen/kaprun/pistekaart-kitzsteinhorn-kaprun-2000.webp',
      small: '/img/plaatsen/kaprun/pistekaart-kitzsteinhorn-kaprun-1200.webp',
      alt: 'Pistekaart van de skigebieden Kitzsteinhorn en Maiskogel in Kaprun met liften, pistes, freeride- en skitoerroutes'
    }
  }
};

// Standaard hero voor plaatsen zonder eigen foto. Hoort niet bij één plaats, dus komt
// niet in de fotogalerij ("Foto's skigebied") terecht.
export const DEFAULT_HERO: Photo = {
  base: '/img/plaatsen/algemeen/skier-zon-piste',
  alt: 'Skiër op een zonnige piste met verse sneeuw en bergtoppen',
  position: '68% 45%'
};

export const mediaFor = (country: string, place: string): PlaceMedia & { hero: Photo; ownHero: boolean } => {
  const m = PLACE_MEDIA[`${country}/${place}`] ?? {};
  return { ...m, hero: m.hero ?? DEFAULT_HERO, ownHero: !!m.hero };
};
export const srcset = (p: Photo) => `${p.base}-960.webp 960w, ${p.base}-1920.webp 1920w`;
export const ogImage = (p: Photo) => `${p.base}-1200.jpg`;
