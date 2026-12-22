import { getCollection } from 'astro:content';
import { paths, toLang, type Lang } from '../i18n';

const ACCENTS = ['yellow', 'cyan', 'green', 'pink'];
const WORDS_PER_MINUTE = 200;

export async function getPosts(lang: Lang) {
  const entries = (await getCollection('posts', ({ data }) => !data.draft))
    .map((entry) => {
      const [folder, slug] = entry.id.split('/');
      return { entry, slug, lang: toLang(folder) };
    })
    .sort((a, b) => a.entry.data.date.getTime() - b.entry.data.date.getTime() || a.slug.localeCompare(b.slug));
  const slugs = [...new Set(entries.map(({ slug }) => slug))];

  return entries
    .filter((post) => post.lang === lang)
    .map(({ entry, slug }) => {
      const index = slugs.indexOf(slug);
      const translations: Partial<Record<Lang, string>> = Object.fromEntries(
        entries.filter((other) => other.slug === slug).map((other) => [other.lang, `${paths[other.lang].posts}${slug}/`]),
      );
      return {
        entry,
        slug,
        translations,
        url: `${paths[lang].posts}${slug}/`,
        level: String(index + 1).padStart(2, '0'),
        accent: `var(--${ACCENTS[index % ACCENTS.length]})`,
        minutes: Math.max(1, Math.ceil((entry.body ?? '').split(/\s+/).length / WORDS_PER_MINUTE)),
      };
    })
    .reverse();
}

export async function getPostPaths(lang: Lang) {
  return (await getPosts(lang)).map((post) => ({ params: { slug: post.slug }, props: { post } }));
}

export type Post = Awaited<ReturnType<typeof getPosts>>[number];

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);
