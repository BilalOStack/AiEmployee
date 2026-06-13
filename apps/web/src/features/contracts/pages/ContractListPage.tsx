import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Eye, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissions } from '@/stores/auth-store';
import { PERMISSIONS } from '@worksphere/shared';
import type { ContractDoc, ContractStatus } from '@worksphere/shared';
import { useContractRisk, useContracts, useDeleteContract } from '../api';
import ContractFormDialog from '../components/ContractFormDialog';

const STATUS_BADGE: Record<ContractStatus, 'default' | 'secondary' | 'warning' | 'destructive'> = {
  draft: 'secondary',
  active: 'default',
  expiring_soon: 'warning',
  expired: 'destructive',
  terminated: 'secondary',
  renewed: 'secondary',
};

const RISK_COLORS = {
  low: 'text-success',
  medium: 'text-warning',
  high: 'text-orange-500',
  critical: 'text-destructive',
};

export default function ContractListPage() {
  const { can } = usePermissions();
  const [statusFilter, setStatusFilter] = useState<ContractStatus | ''>('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ContractDoc | null>(null);

  const { data: contracts, isLoading } = useContracts({
    status: (statusFilter as ContractStatus) || undefined,
    page,
    pageSize: 20,
  });
  const { data: risks } = useContractRisk();
  const deleteMutation = useDeleteContract();

  const riskMap = new Map(risks?.map((r) => [r.contractId, r]));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Contracts</h1>
          <p className="text-sm text-muted-foreground">{contracts ? `${contracts.meta.total} total` : 'Loading…'}</p>
        </div>
        {can(PERMISSIONS.CONTRACT_CREATE) && (
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="mr-2 h-4 w-4" /> New contract
          </Button>
        )}
      </div>

      {/* Risk summary */}
      {(risks?.length ?? 0) > 0 && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-start gap-3 pt-4 pb-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div className="space-y-1">
              <p className="font-medium text-sm">{risks!.length} contracts at risk</p>
              <div className="flex flex-wrap gap-2">
                {risks!.slice(0, 5).map((r) => (
                  <Link key={r.contractId} to={`/contracts/${r.contractId}`}
                    className={`text-xs hover:underline font-medium ${RISK_COLORS[r.riskLevel]}`}>
                    {r.employeeName} ({r.riskLevel})
                  </Link>
                ))}
                {risks!.length > 5 && <span className="text-xs text-muted-foreground">+{risks!.length - 5} more</span>}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filter */}
      <div className="flex gap-3">
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v === '__all' ? '' : v as ContractStatus); setPage(1); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="expiring_soon">Expiring soon</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="terminated">Terminated</SelectItem>
            <SelectItem value="renewed">Renewed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Contract</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Employee</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Type</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Start</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">End</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Risk</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="border-b">
                      {Array.from({ length: 8 }).map((__, j) => (
                        <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                      ))}
                    </tr>
                  ))
                : contracts?.items.map((c) => {
                    const risk = riskMap.get(c.id);
                    return (
                      <tr key={c.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-4 py-3 font-mono text-xs font-medium">{c.contractNumber}</td>
                        <td className="px-4 py-3 font-medium">{c.employeeName}</td>
                        <td className="px-4 py-3 capitalize text-muted-foreground">{c.type.replace('_', ' ')}</td>
                        <td className="px-4 py-3 text-muted-foreground">{c.startDate}</td>
                        <td className="px-4 py-3 text-muted-foreground">{c.endDate ?? '∞'}</td>
                        <td className="px-4 py-3">
                          <Badge variant={STATUS_BADGE[c.status]} className="capitalize">
                            {c.status.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {risk ? (
                            <span className={`text-xs font-semibold capitalize ${RISK_COLORS[risk.riskLevel]}`}>
                              {risk.riskLevel}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link to={`/contracts/${c.id}`}><Eye className="mr-2 h-4 w-4" />View</Link>
                              </DropdownMenuItem>
                              {can(PERMISSIONS.CONTRACT_CREATE) && (
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setDeleteTarget(c)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />Delete
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
        {contracts && contracts.meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t px-4 py-3">
            <p className="text-sm text-muted-foreground">Page {contracts.meta.page} of {contracts.meta.totalPages}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= contracts.meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </div>

      {showCreate && <ContractFormDialog onClose={() => setShowCreate(false)} />}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete contract?</AlertDialogTitle>
            <AlertDialogDescription>
              Contract <strong>{deleteTarget?.contractNumber}</strong> for{' '}
              <strong>{deleteTarget?.employeeName}</strong> will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (deleteTarget) {
                  await deleteMutation.mutateAsync(deleteTarget.id);
                  setDeleteTarget(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
