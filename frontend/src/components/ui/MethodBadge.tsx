import type { HttpMethod } from '../../types/trace';

interface MethodBadgeProps {
  method: HttpMethod;
  compact?: boolean;
}

export function MethodBadge({ method, compact = false }: MethodBadgeProps) {
  return (
    <span className={`method-badge method-${method} ${compact ? 'is-compact' : ''}`}>
      {method}
    </span>
  );
}

