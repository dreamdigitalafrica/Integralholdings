import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const origin = 'https://www.integralholdings.co';
const embedded = /^data:image\/(jpeg|png|webp|gif);base64,([a-z0-9+/=]+)$/i;
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function renderArticle(template, article) {
  const url = `${origin}/updates/${article.slug}`;
  const tags = [
    ['property','og:type','article'], ['property','og:site_name','Integral Holdings'],
    ['property','og:title',article.title], ['property','og:description',article.description],
    ['property','og:url',url], ['property','og:image',article.image],
    ['property','og:image:secure_url',article.image],
    ['property','og:image:alt',article.imageAlt],
    ['name','twitter:card','summary_large_image'], ['name','twitter:title',article.title],
    ['name','twitter:description',article.description], ['name','twitter:image',article.image],
    ['name','twitter:image:alt',article.imageAlt],
  ].map(([attribute,key,value]) => `<meta ${attribute}="${key}" content="${escape(value)}" />`).join('\n');
  return  template.replace(/<title>.*?<\/title>/s, () => `<title>${escape(article.title)} | Integral Holdings</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, () => `<meta name="description" content="${escape(article.description)}" />`)
    .replace('</head>', () => `${tags}\n<link rel="canonical" href="${url}" />\n</head>`);
}

async function publishedArticle(slug) {
  const params = new URLSearchParams({
    select: 'slug,title,image_url,image_alt,summary:data->>summary',
    slug: 'eq.' + slug, kind: 'eq.articles', status: 'eq.published',
    published_at: 'lte.' + new Date().toISOString(), limit: '1',
  });
  const response = await fetch(process.env.VITE_SUPABASE_URL + '/rest/v1/cms_content?' + params, {
    headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Article lookup failed');
  return (await response.json())[0];
}

export default async function handler(req, res) {
  const { slug, cover } = req.query;
  res.setHeader('Cache-Control', 'no-store');
  if (typeof slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return res.status(404).end();
  // Serve the built React entry point even if the content service is offline.
  const template = cover ? null : await readFile('dist/index.html', 'utf8');
  if (!cover) res.setHeader('Content-Type', 'text/html; charset=utf-8');
  try {
    const row = await publishedArticle(slug);
    if (!row?.image_url) return cover ? res.status(404).end() : res.end(template);
    const data = embedded.exec(row.image_url);
    if (cover) {
      if (!data) return res.status(404).end();
      res.setHeader('Content-Type', 'image/' + data[1]);
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.end(Buffer.from(data[2], 'base64'));
    }
    const image = data
      ? origin + '/article-cover/' + slug + '?v=' + createHash('sha256').update(data[2]).digest('hex').slice(0,12)
      : new URL(row.image_url, origin).href;
    if (!image.startsWith('https://')) return res.end(template);
    const html = renderArticle(template, {
      slug, image, title: row.title, description: row.summary || row.title,
      imageAlt: row.image_alt || row.title,
    });
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
    return res.end(html);
  } catch {
    console.warn('Article preview unavailable', slug);
    return cover ? res.status(503).end() : res.end(template);
  }
}
