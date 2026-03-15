import axios from 'axios';

import { cacheConfig, tumblrConfig } from './config.js';
import { readJsonFile, writeJsonFile } from './file-cache.js';

const API_TIMEOUT = tumblrConfig.requestTimeoutMs;
const DEFAULT_SOURCE_OPTIONS = resolveSourceOptions();

function clampPositiveInteger(value, fallback, max = Number.POSITIVE_INFINITY) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.min(parsed, max);
}

function normalizeTumblrBlogHostname(value) {
  if (!value) {
    return tumblrConfig.blogHostname;
  }

  const trimmed = String(value).trim().toLowerCase();
  if (!trimmed) {
    return tumblrConfig.blogHostname;
  }

  if (/^[a-z0-9-]+$/i.test(trimmed)) {
    return `${trimmed}.tumblr.com`;
  }

  let hostname = trimmed;

  try {
    const parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
    hostname = parsed.hostname.toLowerCase();

    if (hostname === 'tumblr.com' || hostname === 'www.tumblr.com') {
      const [segment] = parsed.pathname.split('/').filter(Boolean);
      if (segment && /^[a-z0-9-]+$/i.test(segment)) {
        hostname = `${segment}.tumblr.com`;
      }
    }
  } catch {
    throw new Error('Please enter a valid Tumblr blog URL or subdomain.');
  }

  if (!/^[a-z0-9-]+\.tumblr\.com$/i.test(hostname)) {
    throw new Error('Only public *.tumblr.com blogs are allowed for safety.');
  }

  return hostname;
}

function resolveSourceOptions(overrides = {}) {
  const blogHostname = normalizeTumblrBlogHostname(overrides.blogHostname);
  const maxSlides = clampPositiveInteger(
    overrides.maxSlides,
    tumblrConfig.maxSlides,
    tumblrConfig.hardMaxSlides
  );

  return {
    apiKey: tumblrConfig.apiKey,
    blogHostname,
    cacheKey: `${blogHostname}:${maxSlides}`,
    maxSlides,
    pageSize: clampPositiveInteger(tumblrConfig.pageSize, 20, 50),
    requestTimeoutMs: tumblrConfig.requestTimeoutMs || API_TIMEOUT,
    rssUrl:
      blogHostname === tumblrConfig.blogHostname && tumblrConfig.rssUrl
        ? tumblrConfig.rssUrl
        : `https://${blogHostname}/rss`,
  };
}

function decodeHtmlEntities(value = '') {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&amp;/g, '&');
}

function stripHtmlTags(value = '') {
  return String(value).replace(/<[^>]+>/g, ' ');
}

function normalizeWhitespace(value = '') {
  return String(value).replace(/\s+/g, ' ').trim();
}

function cleanSlideTitle(value = '') {
  let title = normalizeWhitespace(decodeHtmlEntities(stripHtmlTags(value)));

  if (title.startsWith('(') && title.endsWith(')')) {
    title = title.slice(1, -1).trim();
  }

  title = title.replace(/^via\s+/i, '');
  title = title.replace(/^pin auf\s+/i, '');
  title = title.replace(/^pin on\s+/i, '');

  return normalizeWhitespace(title);
}

function normalizeTumblrImageUrl(url = '') {
  if (!url) {
    return '';
  }

  return url.endsWith('.gifv') ? url.replace(/\.gifv$/i, '.gif') : url;
}

function buildSlide(id, title, image, postUrl) {
  if (!id || !image) {
    return null;
  }

  const normalizedTitle = cleanSlideTitle(title) || `Tumblr post ${id}`;
  const slide = {
    id: String(id),
    title: normalizedTitle,
    image: normalizeTumblrImageUrl(image),
  };
  if (postUrl) {
    slide.postUrl = postUrl;
  }
  return slide;
}

function pickLargestImageFromPhotos(photos = []) {
  if (!Array.isArray(photos)) return '';
  let selected = '';
  let maxWidth = 0;

  photos.forEach((photo) => {
    const sizes = Array.isArray(photo.alt_sizes) ? photo.alt_sizes : [];
    sizes.forEach((size) => {
      if (size.width > maxWidth && size.url) {
        maxWidth = size.width;
        selected = size.url;
      }
    });
  });

  return selected;
}

function pickImageFromApiPost(post) {
  return (
    pickLargestImageFromPhotos(post.photos) ||
    post.image ||
    post.media?.photos?.[0]?.original_size?.url ||
    ''
  );
}

function normalizeApiPost(post) {
  const image = pickImageFromApiPost(post);
  return buildSlide(post.id, post.summary || post.caption, image, post.post_url);
}

function pickLargestLegacyPhotoUrl(photoLike = {}) {
  let selected = '';
  let maxSize = 0;

  Object.entries(photoLike).forEach(([key, value]) => {
    const match = key.match(/^photo-url-(\d+)$/);
    if (!match || typeof value !== 'string' || !value) {
      return;
    }

    const size = Number(match[1]);
    if (size > maxSize) {
      maxSize = size;
      selected = value;
    }
  });

  return selected;
}

function pickImageFromReadPost(post) {
  return (
    pickLargestLegacyPhotoUrl(post) ||
    (Array.isArray(post.photos)
      ? post.photos.map((photo) => pickLargestLegacyPhotoUrl(photo)).find(Boolean)
      : '') ||
    ''
  );
}

function parseTumblrReadPayload(payload) {
  const match = payload.match(/var\s+tumblr_api_read\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
  if (!match) {
    throw new Error('Unexpected Tumblr read response.');
  }

  return JSON.parse(match[1]);
}

function normalizeReadPost(post) {
  if (post?.type !== 'photo') {
    return null;
  }

  const image = pickImageFromReadPost(post);
  const title =
    post['photo-caption'] ||
    post.slug?.replace(/-/g, ' ') ||
    post['url-with-slug'] ||
    '';

  return buildSlide(post.id || post.url, title, image, post.url);
}

async function fetchTumblrApiSlides(sourceOptions) {
  if (!sourceOptions.apiKey) {
    throw new Error('Tumblr API key is not configured.');
  }

  const slides = [];
  let offset = 0;

  while (slides.length < sourceOptions.maxSlides) {
    const response = await axios.get(
      `https://api.tumblr.com/v2/blog/${sourceOptions.blogHostname}/posts/photo`,
      {
        params: {
          api_key: sourceOptions.apiKey,
          limit: sourceOptions.pageSize,
          offset,
        },
        timeout: sourceOptions.requestTimeoutMs,
      }
    );

    const posts = response.data?.response?.posts || [];
    if (!posts.length) {
      break;
    }

    posts.forEach((post) => {
      const slide = normalizeApiPost(post);
      if (slide) {
        slides.push(slide);
      }
    });

    if (posts.length < sourceOptions.pageSize) {
      break;
    }

    offset += posts.length;
  }

  return slides.slice(0, sourceOptions.maxSlides);
}

async function fetchTumblrReadSlides(sourceOptions) {
  const slides = [];
  let start = 0;
  const batchSize = Math.min(Math.max(sourceOptions.pageSize, 20), 50);

  while (slides.length < sourceOptions.maxSlides) {
    const response = await axios.get(`https://${sourceOptions.blogHostname}/api/read/json`, {
      params: {
        num: Math.min(batchSize, sourceOptions.maxSlides - slides.length),
        start,
      },
      responseType: 'text',
      timeout: sourceOptions.requestTimeoutMs,
    });

    const payload = parseTumblrReadPayload(response.data);
    const posts = Array.isArray(payload.posts) ? payload.posts : [];
    if (!posts.length) {
      break;
    }

    posts.forEach((post) => {
      const slide = normalizeReadPost(post);
      if (slide) {
        slides.push(slide);
      }
    });

    start += posts.length;

    if (posts.length < batchSize || start >= (payload['posts-total'] || Infinity)) {
      break;
    }
  }

  if (!slides.length) {
    throw new Error('No image slides found in Tumblr read feed.');
  }

  return slides.slice(0, sourceOptions.maxSlides);
}

function extractTagValue(html, tag) {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = html.match(regex);
  return match ? match[1].trim() : '';
}

function extractImageFromContent(content) {
  const decodedContent = decodeHtmlEntities(content);
  const match = decodedContent.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? match[1] : '';
}

function parseRssItems(xml) {
  const itemBlocks = [...xml.matchAll(/<item[\s\S]*?<\/item>/gi)].map((m) => m[0]);
  return itemBlocks.map((block) => {
    const title = extractTagValue(block, 'title');
    const link = extractTagValue(block, 'link');
    const guid = extractTagValue(block, 'guid');
    const description = extractTagValue(block, 'description');
    const enclosureMatch = block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
    const mediaMatch = block.match(/<media:content[^>]+url=["']([^"']+)["']/i);
    const contentEncoded = extractTagValue(block, 'content:encoded');
    const contentImage = contentEncoded ? extractImageFromContent(contentEncoded) : '';
    const descriptionImage = description ? extractImageFromContent(description) : '';

    const image = mediaMatch?.[1] || enclosureMatch?.[1] || contentImage || descriptionImage;
    return buildSlide(guid || link || title, title, image, link);
  });
}

async function fetchTumblrRssSlides(sourceOptions) {
  const response = await axios.get(sourceOptions.rssUrl, {
    responseType: 'text',
    timeout: sourceOptions.requestTimeoutMs,
  });
  const slides = parseRssItems(response.data).filter(Boolean);
  if (!slides.length) {
    throw new Error('No image slides found in Tumblr RSS feed.');
  }
  return slides.slice(0, sourceOptions.maxSlides);
}

async function readSlidesCache(sourceOptions) {
  const cached = await readJsonFile(cacheConfig.slidesFile, null);
  if (
    cached?.source !== 'tumblr' ||
    cached?.version !== cacheConfig.version ||
    !Array.isArray(cached?.slides) ||
    cached?.cacheKey !== sourceOptions.cacheKey
  ) {
    return null;
  }
  return cached;
}

async function writeSlidesCache(sourceOptions, slides) {
  await writeJsonFile(cacheConfig.slidesFile, {
    blog: sourceOptions.blogHostname,
    cacheKey: sourceOptions.cacheKey,
    maxSlides: sourceOptions.maxSlides,
    source: 'tumblr',
    version: cacheConfig.version,
    timestamp: Date.now(),
    slides,
  });
}

export async function getSlides(overrides = {}) {
  const sourceOptions = resolveSourceOptions(overrides);
  const cached = await readSlidesCache(sourceOptions);
  if (cached?.slides?.length && Date.now() - cached.timestamp < cacheConfig.slidesTtlMs) {
    return cached.slides;
  }

  try {
    const slides = dedupeSlides(await fetchTumblrApiSlides(sourceOptions));
    const limited = slides.slice(0, sourceOptions.maxSlides);
    await writeSlidesCache(sourceOptions, limited);
    return limited;
  } catch (apiError) {
    try {
      const readSlides = dedupeSlides(await fetchTumblrReadSlides(sourceOptions));
      const limited = readSlides.slice(0, sourceOptions.maxSlides);
      await writeSlidesCache(sourceOptions, limited);
      return limited;
    } catch (readError) {
      try {
        const fallbackSlides = dedupeSlides(await fetchTumblrRssSlides(sourceOptions));
        const limited = fallbackSlides.slice(0, sourceOptions.maxSlides);
        await writeSlidesCache(sourceOptions, limited);
        return limited;
      } catch (rssError) {
        if (cached?.slides?.length) {
          return cached.slides;
        }
        throw new Error(
          `Tumblr source unavailable: ${apiError.message || apiError} / ${readError.message || readError} / ${rssError.message || rssError}`
        );
      }
    }
  }
}

export function getSourceStatus(overrides = {}) {
  const sourceOptions = resolveSourceOptions(overrides);

  return {
    source: 'tumblr',
    blog: sourceOptions.blogHostname,
    maxSlides: sourceOptions.maxSlides,
    hardMaxSlides: tumblrConfig.hardMaxSlides,
    cacheTtlMs: cacheConfig.slidesTtlMs,
    defaultBlog: DEFAULT_SOURCE_OPTIONS.blogHostname,
    defaultMaxSlides: DEFAULT_SOURCE_OPTIONS.maxSlides,
  };
}

function dedupeSlides(slides) {
  const map = new Map();
  slides.forEach((slide) => {
    if (slide?.id && !map.has(slide.id)) {
      map.set(slide.id, slide);
    }
  });
  return Array.from(map.values());
}
