import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: ReactNode;
  icon: LucideIcon;
  hint?: string;
  trend?: { value: number; label?: string };
  loading?: boolean;
}

/** KPI tile for dashboard grids — icon top-right, big tabular value, optional trend/hint line. */
export function StatCard({ title, value, icon: Icon, hint, trend, loading = false }: StatCardProps) {
  const positive = (trend?.value ?? 0) >= 0;

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="truncate text-sm font-medium text-muted-foreground">{title}</p>
            {loading ? (
              <div className="space-y-2 pt-1">
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-3.5 w-32" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                  {value}
                </div>
                {trend || hint ? (
                  <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                    {trend ? (
                      <span
                        className={cn(
                          'inline-flex items-center gap-0.5 font-medium tabular-nums',
                          positive ? 'text-success' : 'text-destructive',
                        )}
                      >
                        {positive ? (
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {Math.abs(trend.value)}%
                      </span>
                    ) : null}
                    {trend?.label ?? hint}
                  </p>
                ) : null}
              </>
            )}
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
