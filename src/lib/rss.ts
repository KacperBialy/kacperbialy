import rss from '@astrojs/rss';
import { blog } from '../config';
import { paths, ui, type Lang } from '../i18n';
import { getPosts } from './posts';

export async function feed(lang: Lang, site: URL) {
  const posts = await getPosts(lang);
  return rss({
    title: blog.name,
    description: ui[lang].description,
    site: new URL(paths[lang].home, site),
    items: posts.map(({ entry, url }) => ({
      title: entry.data.title,
      description: entry.data.description,
      pubDate: entry.data.date,
      categories: entry.data.tags,
      link: url,
    })),
    customData: `<language>${lang}</language>`,
  });
}
