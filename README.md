# Digital Art Playground

This project is a cinematic slideshow engine powered by a configurable source layer. Tumblr now provides the images, while React + Framer Motion keeps the visual effects, overlays, and controls untouched.

## Architecture

- **Source layer:** Express server (`server/tumblr-source.js`) normalizes Tumblr posts into `{ id, title, image, postUrl? }`.
- **API strategy:** The server tries the Tumblr API (with an optional `TUMBLR_API_KEY`), then the public Tumblr read feed, and finally the blog’s RSS feed before returning cached slides.
- **Frontend:** `src/hooks/useSlides.js` consumes `/api/slides` exactly like before, so the slideshow visuals, controls, and settings stay untouched.
- **Caching:** Slides are cached under `.cache/tumblr-slides.json`; this keeps the UI responsive even when Tumblr is slow.

## Tumblr setup

1. Optional: register a Tumblr application and obtain a public API key.
2. Copy `.env.example` → `.env` and configure the variables you need.
3. Key values:

```env
TUMBLR_BLOG_HOSTNAME=deresjot.tumblr.com
TUMBLR_API_KEY=your_optional_api_key
TUMBLR_PAGE_SIZE=20         # how many posts to request per Tumblr call
TUMBLR_MAX_SLIDES=200       # cap on normalized slides
TUMBLR_CACHE_TTL_MS=900000  # 15 minutes cache duration
PORT=3001
```

4. If `TUMBLR_API_KEY` is empty, the server skips the API call and uses Tumblr's public read feed first, with RSS as a final fallback.

## Local development

1. Install dependencies: `npm install`.
2. Run the API server: `npm run server`.
3. In another terminal run `npm run dev` (this uses `concurrently` to launch both API and Vite).
4. Open the Vite URL (`http://localhost:5173/`) to see the slideshow powered by Tumblr sources.

## Clean-up notes

- Removed Pinterest OAuth/server modules and the Pinterest extension; those files were obsolete after adopting Tumblr.  
- The Express server no longer exposes `/auth/pinterest` or the extension UI; it now just serves `/api/slides` and `/api/source-status`.  
- Pinterest-specific assets and helpers have been deleted to avoid confusion; the repo now focuses on Tumblr content ingestion.

## Scripts

- `npm run dev` – run the API server + Vite (default dev mode).  
- `npm run web` – run only the frontend.  
- `npm run server` – run the Tumblr source server standalone.  
- `npm run build` – produce an optimized production build.  
- `npm run lint` – run ESLint across the repo.
