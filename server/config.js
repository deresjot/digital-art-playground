import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

function toPositiveNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
export const tumblrConfig = {
  blogHostname: process.env.TUMBLR_BLOG_HOSTNAME || 'deresjot.tumblr.com',
  apiKey: process.env.TUMBLR_API_KEY || '',
  rssUrl: process.env.TUMBLR_RSS_URL || 'https://deresjot.tumblr.com/rss',
  requestTimeoutMs: toPositiveNumber(process.env.TUMBLR_REQUEST_TIMEOUT_MS, 15000),
  pageSize: toPositiveNumber(process.env.TUMBLR_PAGE_SIZE, 20),
  maxSlides: toPositiveNumber(process.env.TUMBLR_MAX_SLIDES, 200),
  hardMaxSlides: toPositiveNumber(process.env.TUMBLR_HARD_MAX_SLIDES, 1000),
};

export const cacheConfig = {
  version: 4,
  slidesTtlMs: toPositiveNumber(process.env.TUMBLR_CACHE_TTL_MS, 1000 * 60 * 15),
  slidesFile: path.join(projectRoot, '.cache', 'tumblr-slides.json'),
};
