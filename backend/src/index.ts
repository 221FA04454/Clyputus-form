import 'dotenv/config';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { extractRouter } from './routes/extract.js';
import { configuredProviders, loadLlmConfig } from './services/llm/index.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:9002,http://localhost:3000')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.disable('x-powered-by');
app.use(
  cors({
    origin: (origin, cb) => {
      // Allow non-browser clients (curl, health checks) with no Origin header
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    methods: ['GET', 'POST', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  const config = loadLlmConfig();
  res.json({ status: 'ok', providers: configuredProviders(config), freeModelsAllowed: config.allowFreeModels });
});

app.use('/api', extractRouter);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] unhandled error', err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

app.listen(PORT, () => {
  const config = loadLlmConfig();
  console.log(`[server] listening on http://localhost:${PORT}`);
  console.log(`[server] allowed origins: ${allowedOrigins.join(', ') || '(none)'}`);
  console.log(`[server] provider order: ${config.order.join(' -> ')}`);
  console.log(`[server] timeouts: ${config.timeoutMs} ms per attempt, ${config.totalTimeoutMs} ms total; free models allowed: ${config.allowFreeModels}`);
  for (const p of config.order) {
    console.log(`[server]   ${p}: ${config.providers[p].keys.length} key(s), model(s) ${config.providers[p].models.join(", ")}`);
  }
});
