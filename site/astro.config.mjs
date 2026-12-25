import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_URL, BASE_PATH는 GitHub Actions가 채웁니다(.github/workflows/deploy.yml).
// 내 도메인은 보안 연결 설정이 늦게 켜져 http로 넘어올 때가 있어 https로 맞춥니다.
const site = process.env.SITE_URL?.replace(/^http:/, 'https:') || undefined;
export default defineConfig({
  site,
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'ignore',
  integrations: site ? [sitemap()] : [],
  devToolbar: { enabled: false },
});
