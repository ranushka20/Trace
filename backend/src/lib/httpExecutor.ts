import { performance } from 'node:perf_hooks';
import { env } from '../config/env.js';
import { SsrfBlockedError, validateOutboundUrl } from './ssrfGuard.js';

export interface KeyValueRowInput {
  key: string;
  value: string;
  enabled: boolean;
}

export interface AuthConfigInput {
  type: 'none' | 'bearer' | 'apikey' | 'basic';
  token?: string;
  keyName?: string;
  keyValue?: string;
  keyIn?: 'header' | 'query';
  username?: string;
  password?: string;
}

export interface ExecutePayload {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';
  url: string;
  params: KeyValueRowInput[];
  headers: KeyValueRowInput[];
  bodyMode: 'none' | 'json' | 'raw' | 'form';
  bodyText: string;
  auth: AuthConfigInput;
  timeoutMs: number;
  followRedirects: boolean;
}

export interface HttpExecutionResult {
  finalUrl: string;
  statusCode: number | null;
  statusText: string | null;
  success: boolean;
  errorMessage: string | null;
  durationMs: number;
  ttfbMs: number | null;
  sizeBytes: number;
  responseHeaders: Record<string, string>;
  responseBody: string | null;
  responseContentType: string | null;
}

const SENSITIVE_HEADER_KEYS = new Set([
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'cookie',
  'set-cookie',
]);

export function redactSensitiveText(input: string, secrets: string[]): string {
  let out = input;
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      out = out.split(secret).join('[REDACTED]');
    }
  }
  return out;
}

export async function executeHttpRequest(
  payload: ExecutePayload
): Promise<HttpExecutionResult> {
  const secretsToRedact = [
    payload.auth.token ?? '',
    payload.auth.keyValue ?? '',
    payload.auth.password ?? '',
  ];

  const validated = await validateOutboundUrl(payload.url, {
    allowLocalTargets: env.allowLocalTargets,
  });

  for (const row of payload.params) {
    if (row.enabled && row.key.trim()) {
      validated.searchParams.append(row.key.trim(), row.value);
    }
  }

  if (payload.auth.type === 'apikey' && payload.auth.keyIn === 'query' && payload.auth.keyName?.trim()) {
    validated.searchParams.set(payload.auth.keyName.trim(), payload.auth.keyValue ?? '');
  }

  const outboundHeaders = new Headers();
  for (const row of payload.headers) {
    if (row.enabled && row.key.trim()) {
      outboundHeaders.set(row.key.trim(), row.value);
    }
  }

  if (payload.auth.type === 'bearer' && payload.auth.token?.trim()) {
    outboundHeaders.set('Authorization', `Bearer ${payload.auth.token.trim()}`);
  } else if (
    payload.auth.type === 'apikey' &&
    (payload.auth.keyIn ?? 'header') === 'header' &&
    payload.auth.keyName?.trim()
  ) {
    outboundHeaders.set(payload.auth.keyName.trim(), payload.auth.keyValue ?? '');
  } else if (payload.auth.type === 'basic') {
    const encoded = Buffer.from(
      `${payload.auth.username ?? ''}:${payload.auth.password ?? ''}`,
      'utf8'
    ).toString('base64');
    outboundHeaders.set('Authorization', `Basic ${encoded}`);
  }

  let requestBody: string | undefined;
  const canHaveBody = payload.method !== 'GET' && payload.method !== 'HEAD';
  if (canHaveBody && payload.bodyMode !== 'none') {
    requestBody = payload.bodyText;
    if (payload.bodyMode === 'json' && !outboundHeaders.has('Content-Type')) {
      outboundHeaders.set('Content-Type', 'application/json');
    } else if (payload.bodyMode === 'form' && !outboundHeaders.has('Content-Type')) {
      outboundHeaders.set('Content-Type', 'application/x-www-form-urlencoded');
    }
  }

  const timeoutMs = Math.min(Math.max(payload.timeoutMs || env.requestTimeoutMs, 500), 60000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const start = performance.now();
  try {
    const response = await fetch(validated.toString(), {
      method: payload.method,
      headers: outboundHeaders,
      body: requestBody,
      redirect: payload.followRedirects ? 'follow' : 'manual',
      signal: controller.signal,
    });

    const ttfbMs = Math.max(1, Math.round(performance.now() - start));

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let truncated = false;

    if (response.body) {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes <= env.maxResponseBytes) {
            chunks.push(Buffer.from(value));
          } else {
            truncated = true;
            await reader.cancel();
            break;
          }
        }
      }
    }

    const durationMs = Math.max(1, Math.round(performance.now() - start));
    const rawBuffer = Buffer.concat(chunks);
    const bodyText = rawBuffer.toString('utf8');

    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = SENSITIVE_HEADER_KEYS.has(key.toLowerCase())
        ? '[REDACTED]'
        : value;
    });

    const contentType = response.headers.get('content-type');
    const finalText = truncated
      ? `${bodyText}\n\n[Trace: Response truncated at ${env.maxResponseBytes} bytes limit]`
      : bodyText;

    return {
      finalUrl: response.url || validated.toString(),
      statusCode: response.status,
      statusText: response.statusText || '',
      success: response.status >= 200 && response.status < 400,
      errorMessage: null,
      durationMs,
      ttfbMs,
      sizeBytes: totalBytes,
      responseHeaders,
      responseBody: finalText,
      responseContentType: contentType,
    };
  } catch (err) {
    if (err instanceof SsrfBlockedError) throw err;
    const durationMs = Math.max(1, Math.round(performance.now() - start));
    const rawMessage =
      err instanceof Error
        ? err.name === 'AbortError'
          ? `Request timed out after ${timeoutMs} ms`
          : err.message
        : 'Unknown network error';

    return {
      finalUrl: validated.toString(),
      statusCode: null,
      statusText: null,
      success: false,
      errorMessage: redactSensitiveText(rawMessage, secretsToRedact),
      durationMs,
      ttfbMs: null,
      sizeBytes: 0,
      responseHeaders: {},
      responseBody: null,
      responseContentType: null,
    };
  } finally {
    clearTimeout(timer);
  }
}

