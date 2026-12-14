import { describe, expect, it } from 'vitest';
import { diffSchemas, extractJsonSchema } from '../src/lib/schemaEngine.js';

describe('schemaEngine', () => {
  it('detects added, removed, and breaking type changes accurately', () => {
    const baseline = extractJsonSchema({
      id: 42,
      name: 'Trace',
      active: true,
      meta: {
        region: 'us-east',
        tier: 'pro',
      },
      tags: ['api', 'ml'],
    });

    const candidate = extractJsonSchema({
      id: '42', // changed integer -> string (breaking)
      name: 'Trace',
      // active removed (breaking)
      meta: {
        region: 'us-east',
        // tier removed (breaking)
        environment: 'prod', // added (non-breaking)
      },
      tags: ['api'],
      version: 2, // added (non-breaking)
    });

    const diff = diffSchemas(baseline, candidate);
    expect(diff.addedCount).toBe(2);
    expect(diff.removedCount).toBe(2);
    expect(diff.changedCount).toBe(1);
    expect(diff.breakingCount).toBe(3);

    const byPath = new Map(diff.changes.map((c) => [c.path, c]));
    expect(byPath.get('$.id')?.changeType).toBe('changed');
    expect(byPath.get('$.id')?.breaking).toBe(true);
    expect(byPath.get('$.active')?.changeType).toBe('removed');
    expect(byPath.get('$.active')?.breaking).toBe(true);
    expect(byPath.get('$.meta.tier')?.changeType).toBe('removed');
    expect(byPath.get('$.meta.environment')?.changeType).toBe('added');
    expect(byPath.get('$.meta.environment')?.breaking).toBe(false);
    expect(byPath.get('$.version')?.changeType).toBe('added');
  });

  it('treats integer to number widening as non-breaking', () => {
    const base = extractJsonSchema({ latency: 120 });
    const next = extractJsonSchema({ latency: 120.5 });
    const diff = diffSchemas(base, next);

    expect(diff.changedCount).toBe(1);
    expect(diff.breakingCount).toBe(0);
    expect(diff.changes[0]?.breaking).toBe(false);
  });
});

