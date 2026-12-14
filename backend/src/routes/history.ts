import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const historyRouter = Router();

historyRouter.get('/', async (req, res, next) => {
  try {
    const method = typeof req.query.method === 'string' ? req.query.method : undefined;
    const requestId = typeof req.query.requestId === 'string' ? req.query.requestId : undefined;
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 300);

    const records = await prisma.executionRecord.findMany({
      where: {
        ...(method && method !== 'ALL' ? { method } : {}),
        ...(requestId ? { requestId } : {}),
        ...(search
          ? {
              OR: [
                { url: { contains: search, mode: 'insensitive' } },
                { requestName: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { executedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        requestId: true,
        requestName: true,
        method: true,
        url: true,
        statusCode: true,
        statusText: true,
        success: true,
        errorMessage: true,
        durationMs: true,
        ttfbMs: true,
        sizeBytes: true,
        responseContentType: true,
        anomalyLabel: true,
        anomalyScore: true,
        executedAt: true,
      },
    });

    res.json({ history: records });
  } catch (err) {
    next(err);
  }
});

historyRouter.get('/:id', async (req, res, next) => {
  try {
    const record = await prisma.executionRecord.findUnique({
      where: { id: req.params.id },
    });
    if (!record) {
      res.status(404).json({ error: 'Execution record not found' });
      return;
    }
    res.json({ record });
  } catch (err) {
    next(err);
  }
});

historyRouter.delete('/:id', async (req, res, next) => {
  try {
    await prisma.executionRecord.delete({
      where: { id: req.params.id },
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

historyRouter.delete('/', async (_req, res, next) => {
  try {
    await prisma.executionRecord.deleteMany();
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

