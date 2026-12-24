import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { apply, transform } from './ot.js';

const PORT = process.env.PORT || 3000;
const HISTORY = 1000;
const DIST = path.join(import.meta.dirname, 'dist');
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

// Load the built client into memory: the page, plus hashed files under /assets.
const html = fs.readFileSync(path.join(DIST, 'index.html'));
const assets = new Map(fs.readdirSync(path.join(DIST, 'assets')).map(f =>
  ['/assets/' + f, { body: fs.readFileSync(path.join(DIST, 'assets', f)), type: TYPES[path.extname(f)] || 'application/octet-stream' }]));

const pads = new Map(); // path -> { text, rev, ops, clients }

const server = http.createServer((req, res) => {
  if (req.url === '/favicon.ico') return res.writeHead(204).end();
  const asset = assets.get(req.url);
  if (asset) return res.writeHead(200, { 'Content-Type': asset.type, 'Cache-Control': 'public, max-age=31536000, immutable' }).end(asset.body);
  if (req.url.startsWith('/assets/')) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
});

const broadcast = (pad, msg) => { for (const c of pad.clients) c.send(JSON.stringify(msg)); };
const isIndex = n => Number.isInteger(n) && n >= 0;

new WebSocketServer({ server, maxPayload: 5 * 1024 * 1024 }).on('connection', (ws, req) => {
  const slug = req.url.split('?')[0].replace(/\/+$/, '') || '/';
  if (!pads.has(slug)) pads.set(slug, { text: '', rev: 0, ops: [], clients: new Set() });
  const pad = pads.get(slug);
  pad.clients.add(ws);
  ws.send(JSON.stringify({ text: pad.text, rev: pad.rev }));
  broadcast(pad, { online: pad.clients.size });

  ws.on('message', data => {
    let msg;
    try { msg = JSON.parse(data); } catch { return ws.close(); }
    const { rev, op } = msg || {};
    const behind = pad.rev - rev;
    // Bad or too-old message: drop the connection, the client reconnects and resyncs.
    if (!isIndex(rev) || !isIndex(behind) || behind > pad.ops.length ||
        !op || !isIndex(op.pos) || !isIndex(op.del) || typeof op.ins !== 'string') return ws.close();

    const missed = behind ? pad.ops.slice(-behind) : [];
    const next = missed.reduce((a, b) => transform(a, b), { pos: op.pos, del: op.del, ins: op.ins });
    next.pos = Math.min(next.pos, pad.text.length);
    next.del = Math.min(next.del, pad.text.length - next.pos);

    pad.text = apply(pad.text, next);
    pad.rev++;
    pad.ops.push(next);
    if (pad.ops.length > HISTORY) pad.ops.shift();
    for (const c of pad.clients) c.send(JSON.stringify({ rev: pad.rev, op: next, own: c === ws }));
  });

  ws.on('error', () => {});
  ws.on('close', () => {
    pad.clients.delete(ws);
    broadcast(pad, { online: pad.clients.size });
    if (!pad.clients.size && !pad.text) pads.delete(slug);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`http://localhost:${PORT}/any-slug`);
  for (const i of Object.values(os.networkInterfaces()).flat())
    if (i.family === 'IPv4' && !i.internal) console.log(`http://${i.address}:${PORT}/any-slug`);
});
