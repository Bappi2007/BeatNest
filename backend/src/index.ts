import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import websocket from '@fastify/websocket';
import { registerMusicRoutes } from './routes/music.js';
import { getSetting } from './services/database.js';
import { setYouTubeCookie } from './services/innertube.js';

const PORT = Number(process.env.PORT || 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const APP_AUTH_TOKEN = process.env.APP_AUTH_TOKEN || '';

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim().replace(/\/+$/, '')),
  credentials: true,
});

await app.register(websocket);

// Optional app-level auth guard when exposed publicly
app.addHook('onRequest', async (req, reply) => {
  if (!APP_AUTH_TOKEN) return;
  if (req.method === 'OPTIONS') return;
  if (!req.url.startsWith('/api/') && !req.url.startsWith('/ws/')) return;
  if (req.url === '/api/health' || req.url === '/api/auth/login' || req.url === '/api/auth/status') {
    return;
  }

  const headerToken = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  const queryToken = (req.query as Record<string, string | undefined>)?.token;
  if (headerToken !== APP_AUTH_TOKEN && queryToken !== APP_AUTH_TOKEN) {
    return reply.code(401).send({ error: 'Unauthorized' });
  }
});

app.get('/api/health', async () => {
  return {
    ok: true,
    engine: 'nodejs-youtubei',
    uptime: Math.floor(process.uptime()),
  };
});

await registerMusicRoutes(app);

// Listen Together WebSocket room relay
const rooms = new Map<string, Set<any>>();
const roomStates = new Map<string, string>();

app.get('/ws/listen', { websocket: true }, (socket, req) => {
  const { room = 'default' } = req.query as { room?: string };
  if (!rooms.has(room)) rooms.set(room, new Set());
  const peers = rooms.get(room)!;
  peers.add(socket);

  const lastState = roomStates.get(room);
  if (lastState) {
    socket.send(lastState);
  }

  socket.on('message', (raw: Buffer) => {
    const message = raw.toString();
    roomStates.set(room, message);
    for (const peer of peers) {
      if (peer !== socket && peer.readyState === 1) {
        peer.send(message);
      }
    }
  });

  socket.on('close', () => {
    peers.delete(socket);
    if (peers.size === 0) {
      rooms.delete(room);
      roomStates.delete(room);
    }
  });
});

// Serve built frontend in single-container / Raspberry Pi LAN deployments
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  await app.register(fastifyStatic, {
    root: frontendDist,
    prefix: '/',
  });
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api/') || req.url.startsWith('/ws/')) {
      return reply.code(404).send({ error: 'Not found' });
    }
    return reply.sendFile('index.html');
  });
}

// Restore saved YouTube cookie if present
const savedCookie = getSetting('youtube_cookie');
if (savedCookie) {
  await setYouTubeCookie(savedCookie);
}

try {
  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`Metro Web backend listening on http://localhost:${PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
