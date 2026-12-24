import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request } from 'express';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const privateDir = path.resolve(__dirname, 'private');
const zipFileName = 'Apna-Sheher-APK-Files.zip';
const zipPath = path.resolve(privateDir, zipFileName);
const hashPath = path.resolve(privateDir, '.zip-code.hash');
const distDir = path.resolve(__dirname, 'dist');

// Simple in-memory rate limit for wrong download passcodes
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function getClientKey(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0] : req.ip;
  return (raw || 'unknown').trim();
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 0, resetAt: now + WINDOW_MS });
    return true;
  }
  return entry.count < MAX_ATTEMPTS;
}

function recordFailure(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  entry.count += 1;
}

function verifyDownloadCode(input: string): boolean {
  // 1. Prefer configured environment secret when present
  const envCode = process.env.DOWNLOAD_ZIP_CODE?.trim();
  if (envCode && envCode.length > 0) {
    const a = crypto.createHash('sha256').update(input).digest();
    const b = crypto.createHash('sha256').update(envCode).digest();
    return crypto.timingSafeEqual(a, b);
  }

  // 2. Otherwise verify against server-side salted scrypt hash in private/.zip-code.hash
  if (!hashPath.startsWith(privateDir + path.sep) || !fs.existsSync(hashPath)) {
    return false;
  }
  try {
    const stored = fs.readFileSync(hashPath, 'utf8').trim();
    const [salt, expectedHex] = stored.split(':');
    if (!salt || !expectedHex) return false;
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = crypto.scryptSync(input, salt, expected.length);
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4kb' }));

  // Explicitly block any direct GET attempt to grab a ZIP file from disk/URL
  app.use((req, res, next) => {
    if (/\.zip$/i.test(req.path)) {
      res.status(404).end();
      return;
    }
    next();
  });

  app.get('/api/download-zip', (_req, res) => {
    res.status(405).json({ error: 'Use POST with passcode.' });
  });

  app.post('/api/download-zip', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientKey = getClientKey(req);
    if (!checkRateLimit(clientKey)) {
      res.status(429).json({ error: 'Too many wrong attempts. Try again later.' });
      return;
    }

    const body = req.body as { code?: unknown } | undefined;
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    if (!code || code.length > 32) {
      recordFailure(clientKey);
      res.status(400).json({ error: 'Enter a valid code.' });
      return;
    }

    if (!verifyDownloadCode(code)) {
      recordFailure(clientKey);
      res.status(401).json({ error: 'Galat code! Download allowed nahi hai.' });
      return;
    }

    attempts.delete(clientKey);

    if (!zipPath.startsWith(privateDir + path.sep) || !fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'ZIP file server par maujood nahi hai.' });
      return;
    }

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${zipFileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(zipPath);
  });

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Apna Sheher server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error(err);
  process.exit(1);
});
