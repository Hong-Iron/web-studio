import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import common from '../data/common.json';
import logo from '../assets/logo.webp';
import { imagesNeeded } from './render.js';

const byName = (files: Record<string, { default: ImageMetadata }>) =>
  Object.fromEntries(Object.entries(files).map(([k, v]) => [k.split('/').pop()!.normalize('NFC'), v.default]));
const uploads = byName(import.meta.glob('../assets/uploads/*.{webp,png,jpg,jpeg,gif,avif,svg,WEBP,PNG,JPG,JPEG,GIF}', { eager: true }));
const content = import.meta.glob<any>('../content/*/*.json', { eager: true, import: 'default' });
export const pages: any[] = Object.values(import.meta.glob<any>('../data/pages/*.json', { eager: true, import: 'default' }));

export const url = (path = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${String(path).replace(/^\//, '')}`;
const shelves: Record<string, any[]> = {};
for (const [path, data] of Object.entries(content)) {
  const [, collection, file] = path.match(/([^/]+)\/([^/]+)\.json$/)!;
  if (!data.draft) (shelves[collection] ??= []).push({ ...data, id: file, collection });
}
for (const list of Object.values(shelves)) list.sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.id.localeCompare(b.id));
export const items = (collection: string) => shelves[collection] ?? [];

const cache = new Map<string, any>();
async function picture(name: string) {
  const src = uploads[name.normalize('NFC')];
  if (!src) return null;
  if (!cache.has(name)) {
    if (src.format === 'gif' || src.format === 'svg') cache.set(name, { src: src.src, w: src.width, h: src.height });
    else {
      const widths = [480, 800, 1200, 1800].filter((w) => w < src.width).concat(Math.min(src.width, 2200));
      const made = await getImage({ src, widths, quality: 82 });
      cache.set(name, { src: made.src, srcset: made.srcSet.attribute, w: src.width, h: src.height });
    }
  }
  return cache.get(name);
}
export async function context(sections: any[], here: string, item?: any) {
  const all = [...common.header, ...sections, ...common.footer], ready: Record<string, any> = {};
  await Promise.all(imagesNeeded(all, items).map(async (n: any) => (ready[n] = await picture(n))));
  return {
    common, item, here, items, url,
    img: (n: string) => ready[n] ?? null,
    media: (p: string) => (/^https?:/.test(p) ? p : url(p)),
    logo: { src: logo.src, w: logo.width, h: logo.height },
  };
}
export const share = async (name?: string) => (name && uploads[name] ? (await getImage({ src: uploads[name], width: Math.min(1200, uploads[name].width), format: 'jpg' })).src : url('og.jpg'));
