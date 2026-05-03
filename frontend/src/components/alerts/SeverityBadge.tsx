import type { AlertSeverity } from '../../types';
import { Badge } from '../ui/Badge';

interface SeverityBadgeProps {
  severity: AlertSeverity;
}

export function SeverityBadge({ severity }: SeverityBadgeProps) {
  const tone = severity === 'critical' ? 'critical' : severity === 'warning' ? 'warning' : 'info';
  return <Badge tone={tone}>{severity}</Badge>;
}
