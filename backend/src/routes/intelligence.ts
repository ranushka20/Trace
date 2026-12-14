import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { analyzeLatencySeries } from '../services/mlClient.js';
import { diffSchemas, type SchemaNode } from '../lib/schemaEngine.js';

export const intelligenceRouter = Router();

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return sorted[idx];
}

intelligenceRouter.get('/dashboard', async (_req, res, next) => {
  try {
    const [
      totalRequests,
      successfulRequests,
      failedRequests,
      aggregates,
      anomalyCount,
      schemaDiffRecords,
      recentActivity,
      trendRecords,
      recentAnomalies,
    ] = await Promise.all([
      prisma.executionRecord.count(),
      prisma.executionRecord.count({ where: { success: true } }),
      prisma.executionRecord.count({ where: { success: false } }),
      prisma.executionRecord.aggregate({
        _avg: { durationMs: true },
        _min: { durationMs: true },
        _max: { durationMs: true },
      }),
      prisma.executionRecord.count({ where: { anomalyLabel: 'anomalous' } }),
      prisma.schemaDiff.findMany({
        orderBy: { detectedAt: 'desc' },
        take: 10,
        include: { request: { select: { name: true, method: true, url: true } } },
      }),
      prisma.executionRecord.findMany({
        orderBy: { executedAt: 'desc' },
        take: 12,
        select: {
          id: true,
          requestId: true,
          requestName: true,
          method: true,
          url: true,
          statusCode: true,
          success: true,
          durationMs: true,
          sizeBytes: true,
          anomalyLabel: true,
          anomalyScore: true,
          executedAt: true,
        },
      }),
      prisma.executionRecord.findMany({
        orderBy: { executedAt: 'desc' },
        take: 30,
        select: {
          id: true,
          requestName: true,
          method: true,
          durationMs: true,
          success: true,
          anomalyLabel: true,
          executedAt: true,
        },
      }),
      prisma.executionRecord.findMany({
        where: { anomalyLabel: 'anomalous' },
        orderBy: { executedAt: 'desc' },
        take: 8,
        select: {
          id: true,
          requestId: true,
          requestName: true,
          method: true,
          url: true,
          durationMs: true,
          anomalyScore: true,
          executedAt: true,
        },
      }),
    ]);

    const schemaChangeCount = await prisma.schemaDiff.count();

    res.json({
      summary: {
        totalRequests,
        successfulRequests,
        failedRequests,
        avgLatencyMs:
          aggregates._avg.durationMs !== null
            ? Math.round(aggregates._avg.durationMs)
            : null,
        minLatencyMs: aggregates._min.durationMs,
        maxLatencyMs: aggregates._max.durationMs,
        anomalyCount,
        schemaChangeCount,
      },
      recentActivity,
      latencyTrend: trendRecords.reverse(),
      recentAnomalies,
      recentSchemaDiffs: schemaDiffRecords,
    });
  } catch (err) {
    next(err);
  }
});

intelligenceRouter.get('/performance', async (req, res, next) => {
  try {
    const requestId = typeof req.query.requestId === 'string' && req.query.requestId !== 'ALL'
      ? req.query.requestId
      : undefined;

    const runs = await prisma.executionRecord.findMany({
      where: requestId ? { requestId } : undefined,
      orderBy: { executedAt: 'asc' },
      take: 100,
      select: {
        id: true,
        requestId: true,
        requestName: true,
        method: true,
        url: true,
        statusCode: true,
        success: true,
        durationMs: true,
        ttfbMs: true,
        sizeBytes: true,
        anomalyLabel: true,
        anomalyScore: true,
        executedAt: true,
      },
    });

    const totalRuns = runs.length;
    const successCount = runs.filter((r) => r.success).length;
    const failureCount = totalRuns - successCount;
    const durations = runs.map((r) => r.durationMs).sort((a, b) => a - b);

    const avgMs =
      totalRuns > 0
        ? Math.round(durations.reduce((acc, d) => acc + d, 0) / totalRuns)
        : null;

    res.json({
      metrics: {
        totalRuns,
        successCount,
        failureCount,
        successRate: totalRuns > 0 ? Math.round((successCount / totalRuns) * 1000) / 10 : null,
        avgMs,
        minMs: durations[0] ?? null,
        maxMs: durations[durations.length - 1] ?? null,
        p95Ms: percentile(durations, 95),
      },
      series: runs,
    });
  } catch (err) {
    next(err);
  }
});

intelligenceRouter.get('/anomalies', async (req, res, next) => {
  try {
    const requestId = typeof req.query.requestId === 'string' && req.query.requestId !== 'ALL'
      ? req.query.requestId
      : undefined;
    const rawContam = Number(req.query.contamination);
    const contamination =
      Number.isFinite(rawContam) && rawContam >= 0.01 && rawContam <= 0.25
        ? rawContam
        : 0.05;

    const runs = await prisma.executionRecord.findMany({
      where: requestId ? { requestId } : undefined,
      orderBy: { executedAt: 'asc' },
      take: 150,
      select: {
        id: true,
        requestId: true,
        requestName: true,
        method: true,
        url: true,
        durationMs: true,
        ttfbMs: true,
        sizeBytes: true,
        statusCode: true,
        executedAt: true,
      },
    });

    const analysis = await analyzeLatencySeries(
      runs.map((r) => ({
        id: r.id,
        duration_ms: r.durationMs,
        ttfb_ms: r.ttfbMs,
        size_bytes: r.sizeBytes,
        status_code: r.statusCode,
      })),
      contamination
    );

    const analysisById = new Map(analysis.results.map((item) => [item.id, item]));
    const rows = runs
      .map((run) => {
        const ml = analysisById.get(run.id);
        return {
          ...run,
          prediction: ml?.prediction ?? (analysis.status === 'ml_unavailable' ? 'ml_unavailable' : 'insufficient_data'),
          isAnomaly: ml?.is_anomaly ?? false,
          anomalyScore: ml?.anomaly_score ?? null,
          decisionFunction: ml?.decision_function ?? null,
        };
      })
      .reverse();

    res.json({
      mlStatus: analysis.status,
      sampleCount: analysis.sample_count,
      minSamplesRequired: analysis.min_samples_required,
      anomalyCount: analysis.anomaly_count,
      baselineMedianMs: analysis.baseline_median_ms,
      baselineP95Ms: analysis.baseline_p95_ms,
      reason: analysis.reason,
      rows,
    });
  } catch (err) {
    next(err);
  }
});

intelligenceRouter.get('/schemas', async (req, res, next) => {
  try {
    const requestId = typeof req.query.requestId === 'string' ? req.query.requestId : undefined;
    if (!requestId) {
      res.json({ baseline: null, latest: null, liveDiff: null, snapshots: [], diffs: [] });
      return;
    }

    const [snapshots, diffs] = await Promise.all([
      prisma.schemaSnapshot.findMany({
        where: { requestId },
        orderBy: { capturedAt: 'desc' },
        take: 20,
      }),
      prisma.schemaDiff.findMany({
        where: { requestId },
        orderBy: { detectedAt: 'desc' },
        take: 20,
      }),
    ]);

    const baseline = snapshots.find((s) => s.isBaseline) ?? null;
    const latest = snapshots[0] ?? null;

    const liveDiff =
      baseline && latest
        ? diffSchemas(
            baseline.schemaTree as unknown as SchemaNode,
            latest.schemaTree as unknown as SchemaNode
          )
        : null;

    res.json({
      baseline,
      latest,
      liveDiff,
      snapshots,
      diffs,
    });
  } catch (err) {
    next(err);
  }
});

intelligenceRouter.post('/schemas/:snapshotId/baseline', async (req, res, next) => {
  try {
    const target = await prisma.schemaSnapshot.findUnique({
      where: { id: req.params.snapshotId },
    });
    if (!target) {
      res.status(404).json({ error: 'Schema snapshot not found' });
      return;
    }

    await prisma.$transaction([
      prisma.schemaSnapshot.updateMany({
        where: { requestId: target.requestId, isBaseline: true },
        data: { isBaseline: false },
      }),
      prisma.schemaSnapshot.update({
        where: { id: target.id },
        data: { isBaseline: true },
      }),
    ]);

    res.json({ ok: true, baselineId: target.id });
  } catch (err) {
    next(err);
  }
});

