import http from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { chromium } from 'playwright';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8080);
const CONTENT_ROOT = path.resolve(process.env.AI_CLASSROOM_CONTENT_ROOT || '/content');
const CATALOG_FILE = path.resolve(process.env.AI_CLASSROOM_CATALOG_FILE || '/config/chapters.json');
const ALLOWED_ORIGIN = process.env.AI_CLASSROOM_ORIGIN;
const MAX_SESSIONS = Number(process.env.AI_CLASSROOM_MAX_SESSIONS || 8);
const IDLE_MS = 5 * 60_000;
const WIDTH = 1920;
const HEIGHT = 1080;

if (!ALLOWED_ORIGIN) throw new Error('AI_CLASSROOM_ORIGIN is required');
const catalog = JSON.parse(await readFile(CATALOG_FILE, 'utf8'));
const contentRootReal = await realpath(CONTENT_ROOT);
const browser = await chromium.launch({ headless: true, ...(process.env.AI_CLASSROOM_BROWSER_CHANNEL ? { channel: process.env.AI_CLASSROOM_BROWSER_CHANNEL } : {}) });
const sessions = new Map();

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
function validateOrigin(req, res) {
  const origin = req.headers.origin;
  if (origin !== ALLOWED_ORIGIN) { json(res, 403, { error: 'Origin not allowed' }); return false; }
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  return true;
}
async function body(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 4096) throw new Error('Request too large');
  }
  return JSON.parse(text || '{}');
}
async function closeSession(token) {
  const session = sessions.get(token);
  if (!session) return;
  sessions.delete(token);
  session.stream?.close();
  await session.context.close().catch(() => {});
}
async function launchChapter(exam, subject, chapterId) {
  const entry = catalog?.[exam]?.[subject]?.[chapterId];
  if (typeof entry !== 'string' || !entry.endsWith('.html')) return null;
  const candidate = await realpath(path.resolve(CONTENT_ROOT, entry)).catch(() => null);
  if (!candidate || !candidate.startsWith(contentRootReal + path.sep)) return null;
  return candidate;
}
const server = http.createServer(async (req, res) => {
  if (!validateOrigin(req, res)) return;
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (req.method === 'POST' && url.pathname === '/sessions') {
      if (sessions.size >= MAX_SESSIONS) return json(res, 503, { error: 'All classroom sessions are in use. Try again shortly.' });
      const { exam, subject, chapterId } = await body(req);
      if (!['jee', 'neet'].includes(exam) || !['physics', 'chemistry', 'maths', 'biology'].includes(subject) || typeof chapterId !== 'string') return json(res, 400, { error: 'Invalid chapter' });
      const launchFile = await launchChapter(exam, subject, chapterId);
      if (!launchFile) return json(res, 404, { error: 'This chapter has not been uploaded yet.' });
      const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, acceptDownloads: false, serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        await page.route('**/*', (route) => {
          const requested = route.request().url();
          if (!requested.startsWith('file://')) return route.abort();
          const requestedPath = fileURLToPath(requested);
          return requestedPath.startsWith(contentRootReal + path.sep) ? route.continue() : route.abort();
        });
        await page.goto(pathToFileURL(launchFile).href, { waitUntil: 'domcontentloaded', timeout: 15_000 });
        const token = randomBytes(32).toString('base64url');
        sessions.set(token, { context, page, lastUsed: Date.now(), lastMove: 0 });
        return json(res, 201, { token, width: WIDTH, height: HEIGHT });
      } catch (error) { await context.close(); throw error; }
    }
    const match = /^\/sessions\/([A-Za-z0-9_-]{43})(?:\/(frame|input|controls))?$/.exec(url.pathname);
    if (!match) return json(res, 404, { error: 'Not found' });
    const [, token, action] = match;
    const session = sessions.get(token);
    if (!session) return json(res, 404, { error: 'Session expired' });
    session.lastUsed = Date.now();
    if (req.method === 'DELETE' && !action) { await closeSession(token); return json(res, 200, { closed: true }); }
    if (req.method === 'GET' && action === 'frame') {
      const image = await session.page.screenshot({ type: 'jpeg', quality: 88, timeout: 5000 });
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store', 'Content-Length': image.length });
      return res.end(image);
    }
    if (req.method === 'GET' && action === 'controls') {
      const controls = await session.page.evaluate(() => {
        const visible = (element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
        };
        const rectOf = (element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return { x, y, width, height };
        };
        const selects = [...document.querySelectorAll('select')].map((element, index) => ({ element, index }))
          .filter(({ element }) => visible(element))
          .map(({ element, index }) => ({ index, id: element.id, title: element.title, value: element.value,
            options: [...element.options].map((option) => ({ value: option.value, label: option.text })), ...rectOf(element) }));
        const fullscreen = [...document.querySelectorAll('#fs,[title*="fullscreen" i],[aria-label*="fullscreen" i]')]
          .filter(visible).map(rectOf);
        return { selects, fullscreen };
      });
      return json(res, 200, controls);
    }
    if (req.method === 'POST' && action === 'input') {
      const event = await body(req);
      const x = Math.max(0, Math.min(WIDTH, Number(event.x)));
      const y = Math.max(0, Math.min(HEIGHT, Number(event.y)));
      if (event.type === 'click' && Number.isFinite(x) && Number.isFinite(y)) await session.page.mouse.click(x, y);
      else if (event.type === 'down' && Number.isFinite(x) && Number.isFinite(y)) { await session.page.mouse.move(x, y); await session.page.mouse.down(); }
      else if (event.type === 'up' && Number.isFinite(x) && Number.isFinite(y)) { await session.page.mouse.move(x, y); await session.page.mouse.up(); }
      else if (event.type === 'doubleclick' && Number.isFinite(x) && Number.isFinite(y)) await session.page.mouse.dblclick(x, y);
      else if (event.type === 'move' && Number.isFinite(x) && Number.isFinite(y)) {
        if (Date.now() - session.lastMove < 35) return json(res, 200, { ok: true });
        session.lastMove = Date.now();
        await session.page.mouse.move(x, y);
      }
      else if (event.type === 'wheel' && Number.isFinite(event.deltaY)) await session.page.mouse.wheel(0, Math.max(-600, Math.min(600, event.deltaY)));
      else if (event.type === 'select' && Number.isInteger(event.index) && typeof event.value === 'string') {
        await session.page.locator('select').nth(event.index).selectOption(event.value);
      }
      else if (event.type === 'key' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Enter', 'Escape', 'Tab', 'Backspace', 'Space', 'n', 'N', 'p', 'P', 'MediaTrackNext', 'MediaTrackPrevious'].includes(event.key)) {
        const key = event.key === 'MediaTrackNext' ? 'PageDown' : event.key === 'MediaTrackPrevious' ? 'PageUp' : event.key;
        await session.page.keyboard.press(key);
      }
      else if (event.type === 'text' && typeof event.text === 'string' && event.text.length === 1 && event.text >= ' ' && event.text <= '~') await session.page.keyboard.insertText(event.text);
      else return json(res, 400, { error: 'Unsupported input' });
      return json(res, 200, { ok: true });
    }
    return json(res, 405, { error: 'Method not allowed' });
  } catch (error) {
    console.error('AI Classroom session error:', error);
    return json(res, 500, { error: 'Unable to run this classroom chapter.' });
  }
});

const streams = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
server.on('upgrade', (req, socket, head) => {
  let session;
  try {
    const match = /^\/sessions\/([A-Za-z0-9_-]{43})\/stream$/.exec(new URL(req.url, `http://localhost:${PORT}`).pathname);
    session = match && sessions.get(match[1]);
  } catch { /* Reject malformed upgrade requests. */ }
  if (req.headers.origin !== ALLOWED_ORIGIN || !session || session.stream) {
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  streams.handleUpgrade(req, socket, head, (ws) => {
    session.stream = ws;
    void startStream(session, ws).catch((error) => { console.error('AI Classroom stream error:', error); ws.close(); });
  });
});

async function startStream(session, ws) {
  let cdp;
  let closed = false;
  ws.on('close', () => {
    closed = true;
    if (session.stream === ws) session.stream = null;
    if (cdp) void cdp.send('Page.stopScreencast').catch(() => {}).finally(() => cdp.detach().catch(() => {}));
  });
  cdp = await session.context.newCDPSession(session.page);
  if (closed) { await cdp.detach().catch(() => {}); return; }
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    if (closed) return;
    if (ws.readyState !== 1 || ws.bufferedAmount > 1_000_000) {
      void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      return;
    }
    const started = Date.now();
    ws.send(Buffer.from(data, 'base64'), { binary: true }, (error) => {
      if (error || closed) return;
      session.lastUsed = Date.now();
      // Limit bandwidth while allowing Chromium to capture the latest rendered frame.
      setTimeout(() => void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}), Math.max(0, 33 - (Date.now() - started)));
    });
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 86, maxWidth: WIDTH, maxHeight: HEIGHT, everyNthFrame: 1, maxFramesInFlight: 1 });
}

setInterval(() => { for (const [token, session] of sessions) if (Date.now() - session.lastUsed > IDLE_MS) void closeSession(token); }, 30_000).unref();
server.listen(PORT, '0.0.0.0', () => console.log(`AI Classroom browser listening on ${PORT}`));
process.on('SIGTERM', () => { server.close(); for (const token of sessions.keys()) void closeSession(token); void browser.close(); });
