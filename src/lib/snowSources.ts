// Bronnen voor de actuele sneeuwhoogte per plaats. Sleutel = "<land-slug>/<plaats-slug>".
// type bepaalt welke parser de Worker gebruikt (zie worker/index.ts).
// Plaatsen in deze lijst verschijnen automatisch op /sneeuwhoogtes/.
export type SnowSource = { type: 'kitzsteinhorn' | 'sneeuwhoogte'; url: string; name: string };

export const SNOW_SOURCES: Record<string, SnowSource> = {
  'oostenrijk/kaprun': {
    type: 'kitzsteinhorn',
    url: 'https://www.kitzsteinhorn.at/en/service/information/weather-webcams',
    name: 'Kitzsteinhorn'
  }
};
