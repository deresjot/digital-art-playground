import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import { getSlides, getSourceStatus } from './server/tumblr-source.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

function getSourceOverrides(query = {}) {
  return {
    blogHostname: query.blog,
    maxSlides: query.limit,
  };
}

app.get('/', (req, res) => {
  const status = getSourceStatus();
  res.send(`
    <html>
      <body style="font-family: system-ui, sans-serif; background: #090b10; color: #f5efe5; margin:0; min-height:100vh; display:grid; place-items:center;">
        <main style="max-width: 720px; padding: 36px; text-align:center;">
          <h1 style="margin-bottom:12px;">Tumblr Art Playground API</h1>
          <p style="margin:0 0 24px;">This server fetches Tumblr posts, normalizes them into slides, caches the result, and keeps the React slideshow engine running smoothly.</p>
          <div style="text-align:left; border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:16px; background:rgba(255,255,255,0.04);">
            <p style="margin:0 0 8px;">Current blog: <strong>${status.blog}</strong></p>
            <p style="margin:0 0 8px;">Cached slides TTL: ${status.cacheTtlMs / 1000}s</p>
            <p style="margin:0 0 8px;">Default max slides: ${status.maxSlides}</p>
            <p style="margin:0;">Hard safety cap: ${status.hardMaxSlides}</p>
          </div>
          <ul style="margin-top:20px; padding-left:18px; text-align:left;">
            <li><a href="/api/slides" style="color:#7fa3ff;">/api/slides</a> → normalized slide array</li>
            <li><a href="/api/source-status" style="color:#7fa3ff;">/api/source-status</a> → active source defaults</li>
          </ul>
        </main>
      </body>
    </html>
  `);
});

app.get('/api/slides', async (req, res) => {
  try {
    const slides = await getSlides(getSourceOverrides(req.query));
    res.json(slides);
  } catch (error) {
    console.error('Tumblr slides failed:', error);
    res.status(500).json({ error: error.message || 'Failed to load Tumblr slides.' });
  }
});

app.get('/api/source-status', (req, res) => {
  res.json(getSourceStatus(getSourceOverrides(req.query)));
});

app.listen(PORT, () => {
  console.log(`Tumblr Art Playground API running at http://localhost:${PORT}`);
});
