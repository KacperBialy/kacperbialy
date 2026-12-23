import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { arcadeTheme } from './src/lib/shiki-theme';
import { DEFAULT_LANG, LANGS } from './src/i18n';
import { callouts, checklists, codeFrame, copyLabels, flows, typeNames } from './src/lib/markdown';

export default defineConfig({
  site: 'https://kacperbialy.com',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always' },
  i18n: { locales: [...LANGS], defaultLocale: DEFAULT_LANG },
  integrations: [sitemap()],
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Press Start 2P',
      cssVariable: '--font-pixel',
      weights: [400],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['Courier New', 'monospace'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'JetBrains Mono',
      cssVariable: '--font-mono',
      weights: [400, 700],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['ui-monospace', 'Menlo', 'monospace'],
    },
  ],
  markdown: {
    processor: satteri({ hastPlugins: [flows, callouts, checklists, copyLabels] }),
    shikiConfig: {
      theme: arcadeTheme,
      transformers: [typeNames, codeFrame],
    },
  },
});
