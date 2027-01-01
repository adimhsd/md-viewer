import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');
const PORT = Number(process.env.PORT || 8080);
const HOST = '0.0.0.0';

const FIRESTORE_PROJECT_ID = process.env.FIRESTORE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '';
const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'md-viewer-db';
const METRICS_DOC_PATH = 'site_metrics/visitors';
const METADATA_TOKEN_URL = 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';
const METADATA_PROJECT_URL = 'http://metadata.google.internal/computeMetadata/v1/project/project-id';
const READ_CACHE_TTL_MS = 10_000;
const IP_COOLDOWN_MS = 60_000;
const MAX_IP_CACHE_ENTRIES = 500;
const BOT_UA_REGEX = /(bot|crawl|spider|slurp|mediapartners|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|discordbot|bingpreview|lighthouse|pagespeed|headlesschrome|phantomjs|curl|wget|python-requests|go-http-client|node-fetch|axios|uptime|monitor|pingdom|statuscake|healthcheck)/i;

let cachedAccessToken = null;
let cachedTokenExpiry = 0;
let resolvedProjectId = FIRESTORE_PROJECT_ID;
let lastKnownTotal = null;
let lastReadAt = 0;
const ipCooldowns = new Map();

async function getAccessToken() {
  if (process.env.FIRESTORE_ACCESS_TOKEN) {
    return process.env.FIRESTORE_ACCESS_TOKEN;
  }
  const now = Date.now();
  if (cachedAccessToken && now < cachedTokenExpiry - 60_000) {
    return cachedAccessToken;
  }
  const res = await fetch(METADATA_TOKEN_URL, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(2500)
  });
  if (!res.ok) {
    throw new Error(`Metadata token HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!data?.access_token) {
    throw new Error('Metadata token missing access_token');
  }
  cachedAccessToken = data.access_token;
  cachedTokenExpiry = now + Number(data.expires_in || 300) * 1000;
  return cachedAccessToken;
}

async function getProjectId() {
  if (resolvedProjectId) {
    return resolvedProjectId;
  }
  const res = await fetch(METADATA_PROJECT_URL, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(2000)
  });
  if (!res.ok) {
    throw new Error(`Metadata project HTTP ${res.status}`);
  }
  const text = (await res.text()).trim();
  if (!text) {
    throw new Error('Metadata project empty');
  }
  resolvedProjectId = text;
  return resolvedProjectId;
}

function parseTotalValue(rawValue) {
  const num = Number(rawValue ?? 0);
  if (!Number.isFinite(num) || num < 0) {
    return 0;
  }
  return Math.trunc(num);
}

async function readVisitorCount({ force = false } = {}) {
  const now = Date.now();
  if (!force && lastKnownTotal !== null && now - lastReadAt < READ_CACHE_TTL_MS) {
    return lastKnownTotal;
  }
  const [projectId, token] = await Promise.all([getProjectId(), getAccessToken()]);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/${METRICS_DOC_PATH}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(4000)
  });
  if (res.status === 404) {
    lastKnownTotal = 0;
    lastReadAt = Date.now();
    return 0;
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore read HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const raw = data?.fields?.total?.integerValue ?? data?.fields?.total?.doubleValue ?? 0;
  const total = parseTotalValue(raw);
  lastKnownTotal = total;
  lastReadAt = Date.now();
  return total;
}

async function incrementVisitorCount() {
  const [projectId, token] = await Promise.all([getProjectId(), getAccessToken()]);
  const docName = `projects/${projectId}/databases/${FIRESTORE_DATABASE_ID}/documents/${METRICS_DOC_PATH}`;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents:commit`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: docName,
            fields: {}
          },
          updateMask: {
            fieldPaths: []
          },
          updateTransforms: [
            { fieldPath: 'total', increment: { integerValue: '1' } },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
          ]
        }
      ]
    }),
    signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore commit HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }
  const result = await res.json();
  const transformed =
    result?.writeResults?.[0]?.transformResults?.[0]?.integerValue ??
    result?.writeResults?.[0]?.transformResults?.[0]?.doubleValue;
  const total =
    transformed !== undefined ? parseTotalValue(transformed) : await readVisitorCount({ force: true });
  lastKnownTotal = total;
  lastReadAt = Date.now();
  return total;
}

function isBotUserAgent(ua) {
  return !ua || ua.trim().length < 8 || BOT_UA_REGEX.test(ua);
}

function isAllowedSameOriginPost(req) {
  const secFetchSite = req.headers['sec-fetch-site'];
  if (typeof secFetchSite === 'string' && secFetchSite && secFetchSite !== 'same-origin') {
    return false;
  }
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin) {
    try {
      const parsed = new URL(origin);
      if (parsed.host !== req.headers.host) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

function extractClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return String(req.socket?.remoteAddress || '');
}

function isIpOnCooldown(ip) {
  if (!ip) {
    return false;
  }
  const now = Date.now();
  if (ipCooldowns.size > MAX_IP_CACHE_ENTRIES) {
    for (const [key, timestamp] of ipCooldowns) {
      if (now - timestamp >= IP_COOLDOWN_MS) {
        ipCooldowns.delete(key);
      }
    }
    while (ipCooldowns.size > MAX_IP_CACHE_ENTRIES) {
      const oldestKey = ipCooldowns.keys().next().value;
      ipCooldowns.delete(oldestKey);
    }
  }
  const lastSeen = ipCooldowns.get(ip);
  if (lastSeen !== undefined && now - lastSeen < IP_COOLDOWN_MS) {
    return true;
  }
  ipCooldowns.set(ip, now);
  return false;
}

function sendJson(res, statusCode, payload, isHead = false) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(isHead ? undefined : JSON.stringify(payload));
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8'
};

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

function cacheHeaderFor(filePath) {
  if (filePath.includes(`${path.sep}assets${path.sep}`)) {
    return 'public, max-age=31536000, immutable';
  }
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.html' || ext === '.webmanifest') {
    return 'no-cache';
  }
  return 'public, max-age=3600';
}

async function sendNotFound(res, isHead) {
  try {
    const html = await readFile(path.join(DIST_DIR, '404.html'));
    res.writeHead(404, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache'
    });
    res.end(isHead ? undefined : html);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(isHead ? undefined : '404 - Halaman tidak ditemukan');
  }
}

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);

  const method = req.method || 'GET';
  const isHead = method === 'HEAD';
  let urlPath = '/';
  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    urlPath = decodeURIComponent(parsedUrl.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(isHead ? undefined : 'Bad Request');
    return;
  }

  if (urlPath === '/api/visits') {
    if (method !== 'GET' && method !== 'HEAD' && method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD, POST' });
      res.end('Method Not Allowed');
      return;
    }
    try {
      if (method === 'POST') {
        if (!isAllowedSameOriginPost(req)) {
          sendJson(res, 403, { error: 'forbidden' });
          return;
        }
        const ua = String(req.headers['user-agent'] || '');
        const shouldIncrement = !isBotUserAgent(ua) && !isIpOnCooldown(extractClientIp(req));
        const total = shouldIncrement ? await incrementVisitorCount() : await readVisitorCount();
        sendJson(res, 200, { total, counted: shouldIncrement });
        return;
      }
      const total = await readVisitorCount();
      sendJson(res, 200, { total, counted: false }, isHead);
      return;
    } catch (err) {
      console.error('[visits]', err?.message || err);
      sendJson(res, 503, { total: null, error: 'unavailable' }, isHead);
      return;
    }
  }

  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  if (urlPath === '/health' || urlPath === '/healthz') {
    sendJson(res, 200, { status: 'ok' }, isHead);
    return;
  }

  const relativePath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const resolved = path.resolve(DIST_DIR, relativePath);

  if (!resolved.startsWith(DIST_DIR + path.sep) && resolved !== DIST_DIR) {
    await sendNotFound(res, isHead);
    return;
  }

  let targetFile = resolved;
  try {
    const info = await stat(targetFile);
    if (info.isDirectory()) {
      targetFile = path.join(targetFile, 'index.html');
    }
    const content = await readFile(targetFile);
    const ext = path.extname(targetFile).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': cacheHeaderFor(targetFile)
    });
    res.end(isHead ? undefined : content);
  } catch {
    await sendNotFound(res, isHead);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`MD Viewer aktif di http://${HOST}:${PORT}`);
});

function shutdown(signal) {
  console.log(`Menerima sinyal ${signal}, menutup server...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
