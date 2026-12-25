import { readFile, mkdir, writeFile } from 'node:fs/promises';

// Emit crawlable HTML while keeping the same React application and article URL.
const origin = 'https://www.integralholdings.co';
const articles = [{
  slug: 'seasons-greetings-2026',
  title: 'A Place at the Table — Season’s Greetings from Integral Holdings',
  description: 'A Christmas thank you to our clients, partners and colleagues as we celebrate 2026 and look ahead to 2027.',
  image: '/integral/christmas-2026.jpg',
  imageAlt: 'Integral Holdings Christmas card with a red ribbon tree and star on a blue background.',
}, {
  slug: 'introducing-grandeur-homeownership-port-harcourt',
  title: 'Introducing Grandeur: A New Chapter of Homeownership in Port Harcourt',
  description: 'Discover four-bedroom terrace duplexes in Alcon, Woji, Port Harcourt. Off-plan sales now open: ₦187 million outright, with instalment and shared-ownership options.',
  image: '/integral/grandeur/cover.jpg',
  imageAlt: 'Grandeur terrace duplexes unveiled beneath a red drape',
}];
const escape = value => value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const template = await readFile('dist/index.html', 'utf8');
for (const article of articles) {
  const url = `${origin}/updates/${article.slug}`;
  const tags = [
    ['property','og:type','article'], ['property','og:site_name','Integral Holdings'],
    ['property','og:title',article.title], ['property','og:description',article.description],
    ['property','og:url',url], ['property','og:image',origin + article.image],
    ['property','og:image:secure_url',origin + article.image],
    ['property','og:image:type','image/jpeg'], ['property','og:image:alt',article.imageAlt],
    ['name','twitter:card','summary_large_image'], ['name','twitter:title',article.title],
    ['name','twitter:description',article.description], ['name','twitter:image',origin + article.image],
    ['name','twitter:image:alt',article.imageAlt],
  ].map(([attribute,key,value]) => `<meta ${attribute}="${key}" content="${escape(value)}" />`).join('\n');
  const html = template.replace(/<title>.*?<\/title>/s, `<title>${escape(article.title)} | Integral Holdings</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${escape(article.description)}" />`)
    .replace('</head>', `${tags}\n<link rel="canonical" href="${url}" />\n</head>`);
  const directory = `dist/updates/${article.slug}`;
  await mkdir(directory, {recursive:true});
  await writeFile(`${directory}/index.html`, html);
}
console.log(`Generated ${articles.length} article sharing preview.`);
