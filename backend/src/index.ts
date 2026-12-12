import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';

const PORT = Number(process.env.PORT || 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim()),
  credentials: true,
});

app.get('/api/health', async () => {
  return {
    ok: true,
    engine: 'nodejs-youtubei',
    uptime: Math.floor(process.uptime()),
  };
});

try {
  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`Metro Web backend listening on http://localhost:${PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
