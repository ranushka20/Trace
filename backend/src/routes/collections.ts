import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  createCollectionSchema,
  updateCollectionSchema,
} from '../lib/validation.js';

export const collectionsRouter = Router();

collectionsRouter.get('/', async (_req, res, next) => {
  try {
    const collections = await prisma.collection.findMany({
      orderBy: { createdAt: 'asc' },
    });
    res.json({ collections });
  } catch (err) {
    next(err);
  }
});

collectionsRouter.post('/', async (req, res, next) => {
  try {
    const parsed = createCollectionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid collection payload' });
      return;
    }

    const collection = await prisma.collection.create({
      data: parsed.data,
    });
    res.status(201).json({ collection });
  } catch (err) {
    next(err);
  }
});

collectionsRouter.patch('/:id', async (req, res, next) => {
  try {
    const parsed = updateCollectionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid update payload' });
      return;
    }

    const collection = await prisma.collection.update({
      where: { id: req.params.id },
      data: parsed.data,
    });
    res.json({ collection });
  } catch (err) {
    next(err);
  }
});

collectionsRouter.delete('/:id', async (req, res, next) => {
  try {
    await prisma.collection.delete({
      where: { id: req.params.id },
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

