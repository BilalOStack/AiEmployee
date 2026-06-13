import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { renewContractSchema, PERMISSIONS, type RenewContractInput } from '@worksphere/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { usePermissions } from '@/stores/auth-store';
import type { ContractStatus } from '@worksphere/shared';
import { useContract, useContractRisk, useRenewContract } from '../api';

const STATUS_BADGE: Record<ContractStatus, 'default' | 'secondary' | 'warning' | 'destructive'> = {
  draft: 'secondary',
  active: 'default',
  expiring_soon: 'warning',
  expired: 'destructive',
  terminated: 'secondary',
  renewed: 'secondary',
};

function RenewDialog({ contractId, onClose }: { contractId: string; onClose: () => void }) {
  const renewMutation = useRenewContract(contractId);
  const form = useForm<RenewContractInput>({
    resolver: zodResolver(renewContractSchema),
    defaultValues: { startDate: new Date().toISOString().slice(0, 10) },
  });

  const onSubmit = form.handleSubmit(async (data) => {
    await renewMutation.mutateAsync(data);
    toast.success('Contract renewed');
    onClose();
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Renew contract</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4">
            <FormField control={form.control} name="startDate" render={({ field }) => (
              <FormItem>
                <FormLabel>New start date</FormLabel>
                <FormControl><Input type="date" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="endDate" render={({ field }) => (
              <FormItem>
                <FormLabel>New end date</FormLabel>
                <FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={renewMutation.isPending}>Renew</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default function ContractDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = usePermissions();
  const [showRenew, setShowRenew] = useState(false);

  const { data: contract, isLoading } = useContract(id!);
  const { data: risks } = useContractRisk();
  const risk = risks?.find((r) => r.contractId === id);

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );
  }

  if (!contract) return <p className="text-muted-foreground">Contract not found.</p>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link to="/contracts" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All contracts
        </Link>
        {can(PERMISSIONS.CONTRACT_UPDATE) && (
          <Button size="sm" onClick={() => setShowRenew(true)}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Renew
          </Button>
        )}
      </div>

      {/* Header */}
      <Card>
        <CardContent className="pt-6 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold">{contract.title}</h1>
              <p className="font-mono text-xs text-muted-foreground mt-0.5">{contract.contractNumber}</p>
            </div>
            <Badge variant={STATUS_BADGE[contract.status]} className="capitalize">
              {contract.status.replace('_', ' ')}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div><p className="text-xs text-muted-foreground">Employee</p><p className="font-medium">{contract.employeeName}</p></div>
            <div><p className="text-xs text-muted-foreground">Type</p><p className="font-medium capitalize">{contract.type.replace('_', ' ')}</p></div>
            <div><p className="text-xs text-muted-foreground">Start</p><p className="font-medium">{contract.startDate}</p></div>
            <div><p className="text-xs text-muted-foreground">End</p><p className="font-medium">{contract.endDate ?? '∞'}</p></div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Salary */}
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Compensation</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Amount</span>
              <span className="font-medium">{contract.salary.currency} {contract.salary.amount.toLocaleString()} / {contract.salary.period}</span>
            </div>
          </CardContent>
        </Card>

        {/* Risk */}
        {risk && (
          <Card className="border-warning/40 bg-warning/5">
            <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Risk Assessment</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Risk level</span>
                <span className={`font-semibold capitalize ${risk.riskLevel === 'critical' ? 'text-destructive' : risk.riskLevel === 'high' ? 'text-orange-500' : 'text-warning'}`}>
                  {risk.riskLevel} ({risk.riskScore}/100)
                </span>
              </div>
              <p className="text-muted-foreground">{risk.recommendation}</p>
              <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-0.5">
                {risk.factors.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      {contract.terms && (
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Terms</CardTitle></CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap text-sm text-muted-foreground font-sans">{contract.terms}</pre>
          </CardContent>
        </Card>
      )}

      {contract.documentUrl && (
        <Card>
          <CardContent className="pt-4 flex items-center justify-between">
            <p className="text-sm font-medium">Contract document</p>
            <Button size="sm" variant="outline" asChild>
              <a href={contract.documentUrl} target="_blank" rel="noreferrer">Download</a>
            </Button>
          </CardContent>
        </Card>
      )}

      {showRenew && <RenewDialog contractId={id!} onClose={() => setShowRenew(false)} />}
    </div>
  );
}
