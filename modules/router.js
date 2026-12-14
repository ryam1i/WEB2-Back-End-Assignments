import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getAll, getById, create } from './storage.js';
import { validateAsset } from './validator.js';
import { HttpError, sendJson, sendError, readJsonBody } from './http-utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const STATIC_FILES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/style.css': { file: 'style.css', type: 'text/css; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
};

function sendNotFoundPage(res) {
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Not Found</title></head>
<body>
  <h1>404 - Page Not Found</h1>
  <p><a href="/">Back to home</a></p>
</body>
</html>`);
}

async function serveStatic(res, { file, type }) {
  try {
    const content = await readFile(path.join(PUBLIC_DIR, file));
    res.writeHead(200, { 'Content-Type': type });
    res.end(content);
  } catch (error) {
    if (error.code === 'ENOENT') {
      sendNotFoundPage(res);
      return;
    }
    throw error;
  }
}

async function listAssets(res, searchParams) {
  const assets = await getAll();
  const symbol = searchParams.get('symbol');

  if (symbol === null) {
    sendJson(res, 200, assets);
    return;
  }

  const wanted = symbol.trim().toUpperCase();
  const filtered = assets.filter((asset) => String(asset.symbol).toUpperCase() === wanted);
  sendJson(res, 200, filtered);
}

async function getAsset(res, id) {
  const asset = await getById(id);

  if (!asset) {
    sendError(res, 404, `Asset with id ${id} not found`);
    return;
  }

  sendJson(res, 200, asset);
}

async function createAsset(req, res) {
  const body = await readJsonBody(req);
  const { errors, asset } = validateAsset(body);

  if (errors.length > 0) {
    sendError(res, 400, errors.join('; '));
    return;
  }

  const created = await create(asset);
  sendJson(res, 201, created);
}

async function handleApi(req, res, pathname, searchParams) {
  if (pathname === '/api/assets') {
    if (req.method === 'GET') {
      return listAssets(res, searchParams);
    }
    if (req.method === 'POST') {
      return createAsset(req, res);
    }
    return sendError(res, 405, `Method ${req.method} not allowed for ${pathname}`, { Allow: 'GET, POST' });
  }

  const parts = pathname.split('/');
  if (parts.length === 4 && parts[2] === 'assets' && parts[3] !== '') {
    let id;
    try {
      id = decodeURIComponent(parts[3]);
    } catch {
      return sendError(res, 400, 'Invalid id in URL');
    }
    if (req.method === 'GET') {
      return getAsset(res, id);
    }
    return sendError(res, 405, `Method ${req.method} not allowed for ${pathname}`, { Allow: 'GET' });
  }

  sendError(res, 404, `Route ${req.method} ${pathname} not found`);
}

export async function handleRequest(req, res) {
  const { pathname: rawPath, searchParams } = new URL(req.url, 'http://localhost');
  const pathname = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;

  try {
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      await handleApi(req, res, pathname, searchParams);
      return;
    }

    if (req.method === 'GET' && STATIC_FILES[pathname]) {
      await serveStatic(res, STATIC_FILES[pathname]);
      return;
    }

    sendNotFoundPage(res);
  } catch (error) {
    if (error instanceof HttpError) {
      sendError(res, error.status, error.message);
      return;
    }
    throw error;
  }
}
