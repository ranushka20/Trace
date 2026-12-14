import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { checkMlHealth } from '../services/mlClient.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  let dbOnline = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOnline = true;
  } catch {
    dbOnline = false;
  }

  const ml = await checkMlHealth();

  res.status(dbOnline ? 200 : 503).json({
    status: dbOnline ? 'ok' : 'degraded',
    services: {
      backend: 'online',
      database: dbOnline ? 'online' : 'offline',
      ml: ml.online ? 'online' : 'offline',
    },
    mlModel: ml.model ?? null,
    timestamp: new Date().toISOString(),
  });
});

