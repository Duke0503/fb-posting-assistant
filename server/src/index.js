import express from 'express';
import { openFacebook, publishToFacebook, closeBrowser } from './browser.js';

const app = express();
const HOST = '127.0.0.1';
const PORT = 3001;

app.disable('x-powered-by');
app.use(express.json({ limit: '50mb' }));

// Restrict CORS to the local Vite frontend only.
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && origin !== 'http://localhost:5173' && origin !== 'http://127.0.0.1:5173') {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }
  res.setHeader('Access-Control-Allow-Origin', origin || 'http://localhost:5173');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/browser/open-facebook', async (_req, res) => {
  try {
    await openFacebook();
    res.json({ ok: true, message: 'Chromium opened. Please sign in to Facebook manually if needed.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message || 'Failed to open Chromium.' });
  }
});

app.post('/api/browser/publish', async (req, res) => {
  try {
    const { content = '', audience = 'Public', images = [] } = req.body ?? {};
    if (!String(content).trim() && (!Array.isArray(images) || images.length === 0)) {
      return res.status(400).json({ ok: false, error: 'Please enter post content or select at least one image.' });
    }
    const result = await publishToFacebook({ content: String(content), audience, images });
    res.json({
      ok: true,
      audienceUpdated: result.audienceUpdated,
      message: result.audienceUpdated
        ? 'Published to Facebook successfully!'
        : 'Published to Facebook! (Please verify the audience setting if needed.)',
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message || 'Failed to publish post to Facebook.' });
  }
});

app.post('/api/browser/close', async (_req, res) => {
  try {
    await closeBrowser();
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Local helper running at http://${HOST}:${PORT}`);
});
