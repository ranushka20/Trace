import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { executeHttpRequest } from '../lib/httpExecutor.js';
import {
  countSchemaFields,
  diffSchemas,
  extractJsonSchema,
  type SchemaNode,
} from '../lib/schemaEngine.js';
import { SsrfBlockedError } from '../lib/ssrfGuard.js';
import { executeRequestSchema } from '../lib/validation.js';
import { detectLatencyAnomaly } from '../services/mlClient.js';

export const executeRouter = Router();

function tryParseJson(raw: string | null): { ok: boolean; value: unknown } {
  if (!raw || !raw.trim()) return { ok: false, value: null };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, value: null };
  }
}

executeRouter.post('/', async (req, res, next) => {
  try {
    const parsed = executeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request payload' });
      return;
    }

    const input = parsed.data;

    let linkedRequestId: string | null = null;
    if (input.requestId) {
      const existingReq = await prisma.apiRequest.findUnique({
        where: { id: input.requestId },
        select: { id: true },
      });
      if (existingReq) linkedRequestId = existingReq.id;
    }

    // 1. Execute actual outbound HTTP request (SSRF guarded)
    let result;
    try {
      result = await executeHttpRequest({
        method: input.method,
        url: input.url,
        params: input.params,
        headers: input.headers,
        bodyMode: input.bodyMode,
        bodyText: input.bodyText,
        auth: input.auth,
        timeoutMs: input.timeoutMs,
        followRedirects: input.followRedirects,
      });
    } catch (err) {
      if (err instanceof SsrfBlockedError) {
        res.status(403).json({ error: err.message, code: 'SSRF_BLOCKED' });
        return;
      }
      throw err;
    }

    // 2. Query historical executions for ML baseline (before saving current run)
    const historyFilter = linkedRequestId
      ? { requestId: linkedRequestId }
      : { url: result.finalUrl, method: input.method };

    const priorRuns = await prisma.executionRecord.findMany({
      where: historyFilter,
      orderBy: { executedAt: 'desc' },
      take: 100,
      select: {
        id: true,
        durationMs: true,
        ttfbMs: true,
        sizeBytes: true,
        statusCode: true,
      },
    });

    const mlResult = await detectLatencyAnomaly(
      priorRuns.map((r) => ({
        id: r.id,
        duration_ms: r.durationMs,
        ttfb_ms: r.ttfbMs,
        size_bytes: r.sizeBytes,
        status_code: r.statusCode,
      })),
      {
        duration_ms: result.durationMs,
        ttfb_ms: result.ttfbMs,
        size_bytes: result.sizeBytes,
        status_code: result.statusCode,
      },
      input.contamination
    );

    const anomalyLabel =
      mlResult.status === 'ml_unavailable'
        ? 'ml_unavailable'
        : mlResult.prediction;

    // 3. Persist ExecutionRecord in PostgreSQL
    const execution = await prisma.executionRecord.create({
      data: {
        requestId: linkedRequestId,
        requestName: input.name || 'Ad-hoc request',
        method: input.method,
        url: result.finalUrl,
        statusCode: result.statusCode,
        statusText: result.statusText,
        success: result.success,
        errorMessage: result.errorMessage,
        durationMs: result.durationMs,
        ttfbMs: result.ttfbMs,
        sizeBytes: result.sizeBytes,
        responseHeaders: result.responseHeaders as unknown as Prisma.InputJsonValue,
        responseBody: result.responseBody,
        responseContentType: result.responseContentType,
        anomalyLabel,
        anomalyScore: mlResult.anomaly_score,
      },
    });

    // 4. Schema capture & comparison when JSON body is present and linked to a saved request
    let schemaDiffRecord: unknown = null;
    let capturedSnapshot: unknown = null;

    if (linkedRequestId && input.trackSchemaBaseline && result.statusCode !== null) {
      const parsedJson = tryParseJson(result.responseBody);
      if (parsedJson.ok) {
        const schemaTree = extractJsonSchema(parsedJson.value);
        const fieldCount = countSchemaFields(schemaTree);

        const existingBaseline = await prisma.schemaSnapshot.findFirst({
          where: { requestId: linkedRequestId, isBaseline: true },
          orderBy: { capturedAt: 'desc' },
        });

        const snapshot = await prisma.schemaSnapshot.create({
          data: {
            requestId: linkedRequestId,
            executionId: execution.id,
            isBaseline: !existingBaseline,
            schemaTree: schemaTree as unknown as Prisma.InputJsonValue,
            fieldCount,
          },
        });
        capturedSnapshot = snapshot;

        if (existingBaseline) {
          const diff = diffSchemas(
            existingBaseline.schemaTree as unknown as SchemaNode,
            schemaTree
          );

          if (diff.changes.length > 0) {
            schemaDiffRecord = await prisma.schemaDiff.create({
              data: {
                requestId: linkedRequestId,
                executionId: execution.id,
                baselineSnapshotId: existingBaseline.id,
                candidateSnapshotId: snapshot.id,
                addedCount: diff.addedCount,
                removedCount: diff.removedCount,
                changedCount: diff.changedCount,
                breakingCount: diff.breakingCount,
                changes: diff.changes as unknown as Prisma.InputJsonValue,
              },
            });
          } else {
            schemaDiffRecord = {
              baselineSnapshotId: existingBaseline.id,
              candidateSnapshotId: snapshot.id,
              addedCount: 0,
              removedCount: 0,
              changedCount: 0,
              breakingCount: 0,
              changes: [],
            };
          }
        }
      }
    }

    res.status(200).json({
      execution,
      ml: mlResult,
      schemaSnapshot: capturedSnapshot,
      schemaDiff: schemaDiffRecord,
    });
  } catch (err) {
    next(err);
  }
});

