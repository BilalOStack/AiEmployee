import { useState } from 'react';
import { Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { AuditSeverity } from '@worksphere/shared';
import { useAuditLogs } from '../api';

const SEVERITY_CONFIG: Record<AuditSeverity, { icon: React.ElementType; variant: 'default' | 'warning' | 'destructive' }> = {
  info: { icon: ShieldCheck, variant: 'default' },
  warning: { icon: Shield, variant: 'warning' },
  critical: { icon: ShieldAlert, variant: 'destructive' },
};

export default function AuditLogPage() {
  const [severity, setSeverity] = useState<AuditSeverity | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useAuditLogs({
    severity: severity || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    pageSize: 25,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit Log</h1>
        <p className="text-sm text-muted-foreground">Immutable record of all system actions</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select value={severity} onValueChange={(v) => { setSeverity(v === '__all' ? '' : v as AuditSeverity); setPage(1); }}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="All severity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All severity</SelectItem>
            <SelectItem value="info">Info</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-[150px]" />
          <span className="text-muted-foreground text-sm">–</span>
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="w-[150px]" />
        </div>
      </div>

      {/* Log list */}
      <div className="space-y-2">
        {isLoading
          ? Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))
          : !data?.items.length
          ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground text-sm">
                No audit entries matching your filters.
              </CardContent>
            </Card>
          )
          : data.items.map((entry) => {
              const { icon: Icon, variant } = SEVERITY_CONFIG[entry.severity];
              return (
                <Card key={entry.id} className={entry.severity === 'critical' ? 'border-destructive/30' : entry.severity === 'warning' ? 'border-warning/30' : ''}>
                  <CardContent className="flex items-start gap-3 pt-3 pb-3">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      entry.severity === 'critical' ? 'bg-destructive/10' : entry.severity === 'warning' ? 'bg-warning/10' : 'bg-muted'
                    }`}>
                      <Icon className={`h-4 w-4 ${
                        entry.severity === 'critical' ? 'text-destructive' : entry.severity === 'warning' ? 'text-warning' : 'text-muted-foreground'
                      }`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{entry.action}</span>
                        <Badge variant={variant} className="text-xs capitalize">{entry.severity}</Badge>
                        <span className="text-xs text-muted-foreground ml-auto">
                          {new Date(entry.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm">{entry.description}</p>
                      <p className="text-xs text-muted-foreground">
                        by <strong>{entry.actorName}</strong>
                        {entry.actorRole !== 'system' && <span className="ml-1 capitalize">({entry.actorRole})</span>}
                        {entry.ip && <span className="ml-2 font-mono">{entry.ip}</span>}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
      </div>

      {data && data.meta.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Page {data.meta.page} of {data.meta.totalPages}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= data.meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
