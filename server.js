import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compute } from './src/model.js';

const PORT = process.env.PORT || 8000, REFRESH_HOURS = 6;
const PUBLIC = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const state = { status: { updated: null, error: null }, playoffs: [], upcoming: [], ratings: [], leaders: null };

async function refresh() {
  try { Object.assign(state, await compute()); }
  catch (e) { state.status = { ...state.status, error: String(e) }; console.error(e); }
}
refresh(); setInterval(refresh, REFRESH_HOURS * 3600e3);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path.startsWith('/api/')) {
    const key = path.slice(5);
    if (!(key in state)) { res.writeHead(404); return res.end('{}'); }
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(state[key]));
  }
  try {
    const file = path === '/' ? 'index.html' : normalize(path).replace(/^(\.\.[/\\])+/, '');
    const body = await readFile(join(PUBLIC, file));
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(PORT, '0.0.0.0', () => console.log(`Two-Minute Drill em http://localhost:${PORT}`));
