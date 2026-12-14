export type SchemaNode =
  | { type: 'string' | 'integer' | 'number' | 'boolean' | 'null' | 'unknown' }
  | { type: 'array'; items: SchemaNode }
  | { type: 'object'; properties: Record<string, SchemaNode> }
  | { type: 'union'; variants: SchemaNode[] };

export interface SchemaChangeItem {
  path: string;
  changeType: 'added' | 'removed' | 'changed';
  previousType: string | null;
  currentType: string | null;
  breaking: boolean;
  reason: string;
}

export interface SchemaDiffSummary {
  addedCount: number;
  removedCount: number;
  changedCount: number;
  breakingCount: number;
  changes: SchemaChangeItem[];
}

function stableNodeKey(node: SchemaNode): string {
  if (node.type === 'array') return `array<${stableNodeKey(node.items)}>`;
  if (node.type === 'object') {
    const keys = Object.keys(node.properties).sort();
    return `object{${keys.join(',')}}`;
  }
  if (node.type === 'union') {
    return `union(${node.variants.map(stableNodeKey).sort().join('|')})`;
  }
  return node.type;
}

export function describeSchemaType(node: SchemaNode | undefined): string {
  if (!node) return 'absent';
  if (node.type === 'array') return `array<${describeSchemaType(node.items)}>`;
  if (node.type === 'object') return `object{${Object.keys(node.properties).length} keys}`;
  if (node.type === 'union') return node.variants.map(describeSchemaType).join(' | ');
  return node.type;
}

function mergeNodes(a: SchemaNode, b: SchemaNode): SchemaNode {
  if (stableNodeKey(a) === stableNodeKey(b)) return a;

  if (a.type === 'object' && b.type === 'object') {
    const mergedProps: Record<string, SchemaNode> = { ...a.properties };
    for (const [k, v] of Object.entries(b.properties)) {
      mergedProps[k] = mergedProps[k] ? mergeNodes(mergedProps[k], v) : v;
    }
    return { type: 'object', properties: mergedProps };
  }

  if (a.type === 'array' && b.type === 'array') {
    return { type: 'array', items: mergeNodes(a.items, b.items) };
  }

  const variants: SchemaNode[] = [];
  const pushUnique = (n: SchemaNode) => {
    if (n.type === 'union') {
      n.variants.forEach(pushUnique);
      return;
    }
    const key = stableNodeKey(n);
    if (!variants.some((v) => stableNodeKey(v) === key)) {
      variants.push(n);
    }
  };
  pushUnique(a);
  pushUnique(b);
  return variants.length === 1 ? variants[0] : { type: 'union', variants };
}

export function extractJsonSchema(value: unknown, depth = 0): SchemaNode {
  if (depth > 16) return { type: 'unknown' };
  if (value === null) return { type: 'null' };

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return { type: 'array', items: { type: 'unknown' } };
    }
    let itemSchema = extractJsonSchema(value[0], depth + 1);
    for (let i = 1; i < Math.min(value.length, 50); i++) {
      itemSchema = mergeNodes(itemSchema, extractJsonSchema(value[i], depth + 1));
    }
    return { type: 'array', items: itemSchema };
  }

  switch (typeof value) {
    case 'string':
      return { type: 'string' };
    case 'number':
      return Number.isInteger(value) ? { type: 'integer' } : { type: 'number' };
    case 'boolean':
      return { type: 'boolean' };
    case 'object': {
      const properties: Record<string, SchemaNode> = {};
      const entries = Object.entries(value as Record<string, unknown>);
      for (const [key, val] of entries) {
        properties[key] = extractJsonSchema(val, depth + 1);
      }
      return { type: 'object', properties };
    }
    default:
      return { type: 'unknown' };
  }
}

export function countSchemaFields(node: SchemaNode): number {
  if (node.type === 'object') {
    let count = Object.keys(node.properties).length;
    for (const child of Object.values(node.properties)) {
      count += countSchemaFields(child);
    }
    return count;
  }
  if (node.type === 'array') {
    return countSchemaFields(node.items);
  }
  if (node.type === 'union') {
    return node.variants.reduce((acc, v) => acc + countSchemaFields(v), 0);
  }
  return 1;
}

function isCompatibleNumericWidening(prev: SchemaNode, curr: SchemaNode): boolean {
  return prev.type === 'integer' && curr.type === 'number';
}

export function diffSchemas(
  baseline: SchemaNode,
  candidate: SchemaNode,
  path = '$'
): SchemaDiffSummary {
  const changes: SchemaChangeItem[] = [];

  const walk = (baseNode: SchemaNode, nextNode: SchemaNode, currentPath: string) => {
    if (baseNode.type === 'object' && nextNode.type === 'object') {
      const allKeys = new Set([
        ...Object.keys(baseNode.properties),
        ...Object.keys(nextNode.properties),
      ]);

      for (const key of Array.from(allKeys).sort()) {
        const childPath = `${currentPath}.${key}`;
        const prevProp = baseNode.properties[key];
        const nextProp = nextNode.properties[key];

        if (prevProp && !nextProp) {
          changes.push({
            path: childPath,
            changeType: 'removed',
            previousType: describeSchemaType(prevProp),
            currentType: null,
            breaking: true,
            reason: `Field "${key}" was removed from response.`,
          });
        } else if (!prevProp && nextProp) {
          changes.push({
            path: childPath,
            changeType: 'added',
            previousType: null,
            currentType: describeSchemaType(nextProp),
            breaking: false,
            reason: `New field "${key}" (${describeSchemaType(nextProp)}) appeared.`,
          });
        } else if (prevProp && nextProp) {
          walk(prevProp, nextProp, childPath);
        }
      }
      return;
    }

    if (baseNode.type === 'array' && nextNode.type === 'array') {
      if (baseNode.items.type === 'unknown' || nextNode.items.type === 'unknown') {
        return;
      }
      walk(baseNode.items, nextNode.items, `${currentPath}[]`);
      return;
    }

    const prevDesc = describeSchemaType(baseNode);
    const nextDesc = describeSchemaType(nextNode);
    if (prevDesc !== nextDesc) {
      const widening = isCompatibleNumericWidening(baseNode, nextNode);
      changes.push({
        path: currentPath,
        changeType: 'changed',
        previousType: prevDesc,
        currentType: nextDesc,
        breaking: !widening,
        reason: widening
          ? `Type widened from ${prevDesc} to ${nextDesc}.`
          : `Breaking type change from ${prevDesc} to ${nextDesc}.`,
      });
    }
  };

  walk(baseline, candidate, path);

  let addedCount = 0;
  let removedCount = 0;
  let changedCount = 0;
  let breakingCount = 0;
  for (const item of changes) {
    if (item.changeType === 'added') addedCount++;
    if (item.changeType === 'removed') removedCount++;
    if (item.changeType === 'changed') changedCount++;
    if (item.breaking) breakingCount++;
  }

  return {
    addedCount,
    removedCount,
    changedCount,
    breakingCount,
    changes,
  };
}

