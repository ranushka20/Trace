import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { createRequestSchema, updateRequestSchema } from '../lib/validation.js';

export const requestsRouter = Router();

requestsRouter.get('/', async (_req, res, next) => {
  try {
    const requests = await prisma.apiRequest.findMany({
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

requestsRouter.post('/', async (req, res, next) => {
  try {
    const parsed = createRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request payload' });
      return;
    }

    const data = parsed.data;
    const created = await prisma.apiRequest.create({
      data: {
        name: data.name,
        method: data.method,
        url: data.url,
        collectionId: data.collectionId ?? null,
        params: data.params as unknown as Prisma.InputJsonValue,
        headers: data.headers as unknown as Prisma.InputJsonValue,
        bodyMode: data.bodyMode,
        bodyText: data.bodyText,
        auth: data.auth as unknown as Prisma.InputJsonValue,
        timeoutMs: data.timeoutMs,
        followRedirects: data.followRedirects,
        trackSchemaBaseline: data.trackSchemaBaseline,
      },
    });
    res.status(201).json({ request: created });
  } catch (err) {
    next(err);
  }
});

requestsRouter.patch('/:id', async (req, res, next) => {
  try {
    const parsed = updateRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request update' });
      return;
    }

    const data = parsed.data;
    const updateData: Prisma.ApiRequestUpdateInput = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.method !== undefined) updateData.method = data.method;
    if (data.url !== undefined) updateData.url = data.url;
    if (data.collectionId !== undefined) {
      updateData.collection = data.collectionId
        ? { connect: { id: data.collectionId } }
        : { disconnect: true };
    }
    if (data.params !== undefined) updateData.params = data.params as unknown as Prisma.InputJsonValue;
    if (data.headers !== undefined) updateData.headers = data.headers as unknown as Prisma.InputJsonValue;
    if (data.bodyMode !== undefined) updateData.bodyMode = data.bodyMode;
    if (data.bodyText !== undefined) updateData.bodyText = data.bodyText;
    if (data.auth !== undefined) updateData.auth = data.auth as unknown as Prisma.InputJsonValue;
    if (data.timeoutMs !== undefined) updateData.timeoutMs = data.timeoutMs;
    if (data.followRedirects !== undefined) updateData.followRedirects = data.followRedirects;
    if (data.trackSchemaBaseline !== undefined) updateData.trackSchemaBaseline = data.trackSchemaBaseline;

    const updated = await prisma.apiRequest.update({
      where: { id: req.params.id },
      data: updateData,
    });
    res.json({ request: updated });
  } catch (err) {
    next(err);
  }
});

requestsRouter.delete('/:id', async (req, res, next) => {
  try {
    await prisma.apiRequest.delete({
      where: { id: req.params.id },
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

