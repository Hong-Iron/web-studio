import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import fs from 'node:fs';

// SITE_URL, BASE_PATH는 GitHub Actions가 채웁니다(.github/workflows/deploy.yml).
// 내 도메인은 보안 연결 설정이 늦게 켜져 http로 넘어올 때가 있어 https로 맞춥니다.
const site = process.env.SITE_URL?.replace(/^http:/, 'https:') || undefined;
// 공책 모양일 때 목록 주소는 공책의 그 장으로 넘겨 보내기만 하므로 사이트맵에서 뺍니다.
const note = JSON.parse(fs.readFileSync(new URL('./src/data/common.json', import.meta.url), 'utf8')).design === 'note';
const filter = (page) => !note || !/\/(portfolio|sketchbook|comics|writing|about)\/?$/.test(page);
export default defineConfig({
  site,
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'ignore',
  integrations: site ? [sitemap({ filter })] : [],
  devToolbar: { enabled: false },
});
