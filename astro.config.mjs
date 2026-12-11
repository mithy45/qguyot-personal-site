// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Deployed as a GitHub Pages *project* page under the mithy45 account.
// If you later move to a custom domain, set `site` to it and remove `base`.
// https://astro.build/config
export default defineConfig({
  site: 'https://mithy45.github.io',
  base: '/qguyot-personal-site/',
  integrations: [sitemap()],
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'fr'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
});
