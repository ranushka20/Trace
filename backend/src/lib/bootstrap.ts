import type { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';

export async function ensureStarterWorkspace(): Promise<void> {
  const [colCount, reqCount] = await Promise.all([
    prisma.collection.count(),
    prisma.apiRequest.count(),
  ]);

  if (colCount > 0 || reqCount > 0) return;

  const publicCol = await prisma.collection.create({
    data: {
      name: 'Public Probes',
      description: 'Editable live external HTTP endpoints ready for real execution.',
      baseUrl: 'https://httpbin.org',
    },
  });

  const jsonCol = await prisma.collection.create({
    data: {
      name: 'JSONPlaceholder Demo',
      description: 'Public REST endpoints for testing GET, POST, PUT, PATCH, and DELETE.',
      baseUrl: 'https://jsonplaceholder.typicode.com',
    },
  });

  await prisma.apiRequest.createMany({
    data: [
      {
        name: 'List Users',
        method: 'GET',
        url: 'https://jsonplaceholder.typicode.com/users',
        collectionId: jsonCol.id,
        params: [{ id: 'kv_1', key: '_limit', value: '5', enabled: true }] as unknown as Prisma.InputJsonValue,
        headers: [{ id: 'kv_2', key: 'Accept', value: 'application/json', enabled: true }] as unknown as Prisma.InputJsonValue,
        bodyMode: 'none',
        bodyText: '',
      },
      {
        name: 'Inspect JSON Payload',
        method: 'POST',
        url: 'https://httpbin.org/post',
        collectionId: publicCol.id,
        params: [] as unknown as Prisma.InputJsonValue,
        headers: [
          { id: 'kv_3', key: 'Content-Type', value: 'application/json', enabled: true },
          { id: 'kv_4', key: 'Accept', value: 'application/json', enabled: true },
        ] as unknown as Prisma.InputJsonValue,
        bodyMode: 'json',
        bodyText: '{\n  "service": "trace",\n  "check": "schema-drift",\n  "version": 1\n}',
      },
      {
        name: 'Get JSON Fixture',
        method: 'GET',
        url: 'https://httpbin.org/json',
        collectionId: publicCol.id,
        params: [] as unknown as Prisma.InputJsonValue,
        headers: [{ id: 'kv_5', key: 'Accept', value: 'application/json', enabled: true }] as unknown as Prisma.InputJsonValue,
        bodyMode: 'none',
        bodyText: '',
      },
    ],
  });
}
