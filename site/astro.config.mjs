import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_URL, BASE_PATH는 GitHub Actions가 채웁니다(.github/workflows/deploy.yml).
const site = process.env.SITE_URL || undefined;
export default defineConfig({
  site,
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'ignore',
  integrations: site ? [sitemap()] : [],
  devToolbar: { enabled: false },
});
