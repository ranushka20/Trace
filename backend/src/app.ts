import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { collectionsRouter } from './routes/collections.js';
import { executeRouter } from './routes/execute.js';
import { healthRouter } from './routes/health.js';
import { historyRouter } from './routes/history.js';
import { intelligenceRouter } from './routes/intelligence.js';
import { requestsRouter } from './routes/requests.js';

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/collections', collectionsRouter);
  app.use('/api/requests', requestsRouter);
  app.use('/api/execute', executeRouter);
  app.use('/api/history', historyRouter);
  app.use('/api/intelligence', intelligenceRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message =
      err instanceof Error ? err.message : 'Unexpected internal server error';
    const isNotFound =
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: string }).code === 'P2025';

    if (isNotFound) {
      res.status(404).json({ error: 'Record not found' });
      return;
    }

    // Never leak database connection strings or tokens
    const sanitized = message.replace(/postgresql:\/\/[^\s]+/gi, '[DATABASE_URL]');
    res.status(500).json({ error: sanitized });
  });

  return app;
}

