import { z } from 'zod';

export const httpMethodSchema = z.enum([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);

export const keyValueRowSchema = z.object({
  id: z.string().min(1).optional(),
  key: z.string().max(256),
  value: z.string().max(4096),
  enabled: z.boolean().default(true),
  description: z.string().max(512).optional(),
});

export const authConfigSchema = z.object({
  type: z.enum(['none', 'bearer', 'apikey', 'basic']).default('none'),
  token: z.string().max(4096).default(''),
  keyName: z.string().max(256).default('X-API-Key'),
  keyValue: z.string().max(4096).default(''),
  keyIn: z.enum(['header', 'query']).default('header'),
  username: z.string().max(512).default(''),
  password: z.string().max(512).default(''),
});

export const createCollectionSchema = z.object({
  name: z.string().trim().min(1, 'Collection name is required').max(120),
  description: z.string().max(500).optional().default(''),
  baseUrl: z.string().max(500).optional().default(''),
});

export const updateCollectionSchema = createCollectionSchema.partial();

export const createRequestSchema = z.object({
  name: z.string().trim().min(1, 'Request name is required').max(160),
  method: httpMethodSchema.default('GET'),
  url: z.string().max(2048).default(''),
  collectionId: z.string().nullable().optional().default(null),
  params: z.array(keyValueRowSchema).optional().default([]),
  headers: z.array(keyValueRowSchema).optional().default([]),
  bodyMode: z.enum(['none', 'json', 'raw', 'form']).optional().default('none'),
  bodyText: z.string().max(500_000).optional().default(''),
  auth: authConfigSchema.optional().default({
    type: 'none',
    token: '',
    keyName: 'X-API-Key',
    keyValue: '',
    keyIn: 'header',
    username: '',
    password: '',
  }),
  timeoutMs: z.number().int().min(500).max(60000).optional().default(15000),
  followRedirects: z.boolean().optional().default(true),
  trackSchemaBaseline: z.boolean().optional().default(true),
});

export const updateRequestSchema = createRequestSchema.partial();

export const executeRequestSchema = z.object({
  requestId: z.string().nullable().optional().default(null),
  name: z.string().max(160).optional().default('Ad-hoc request'),
  method: httpMethodSchema,
  url: z.string().trim().min(1, 'Target URL is required').max(2048),
  params: z.array(keyValueRowSchema).optional().default([]),
  headers: z.array(keyValueRowSchema).optional().default([]),
  bodyMode: z.enum(['none', 'json', 'raw', 'form']).optional().default('none'),
  bodyText: z.string().max(500_000).optional().default(''),
  auth: authConfigSchema.optional().default({
    type: 'none',
    token: '',
    keyName: 'X-API-Key',
    keyValue: '',
    keyIn: 'header',
    username: '',
    password: '',
  }),
  timeoutMs: z.number().int().min(500).max(60000).optional().default(15000),
  followRedirects: z.boolean().optional().default(true),
  trackSchemaBaseline: z.boolean().optional().default(true),
  contamination: z.number().min(0.01).max(0.25).optional().default(0.05),
});

