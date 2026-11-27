import { SITE } from '../config';
export const breadcrumbLd = (items: { name: string; url: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Home', url: '/' }, ...items].map((i, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: i.name,
    item: new URL(i.url, SITE.url).toString()
  }))
});
