// Bronnen voor de actuele sneeuwhoogte per plaats. Sleutel = "<land-slug>/<plaats-slug>".
// type bepaalt welke parser de Worker gebruikt (zie worker/index.ts).
// Plaatsen in deze lijst verschijnen automatisch op /sneeuwhoogtes/.
export type SnowSource = {
  type: 'kitzsteinhorn' | 'zellamsee' | 'sneeuwhoogte';
  url: string;
  name: string;
  // Optioneel: welke meetstations als berg en dal gelden (anders hoogste en laagste).
  berg?: string;
  dal?: string;
};

export const SNOW_SOURCES: Record<string, SnowSource> = {
  'oostenrijk/kaprun': {
    type: 'kitzsteinhorn',
    url: 'https://www.kitzsteinhorn.at/en/service/information/weather-webcams',
    name: 'Kitzsteinhorn'
  },
  'oostenrijk/zell-am-see': {
    type: 'zellamsee',
    url: 'https://www.zellamsee-kaprun.com/en/service/live/snow-report',
    name: 'Zell am See-Kaprun',
    berg: 'Schmittenhöhe',
    dal: 'Valley'
  }
};
