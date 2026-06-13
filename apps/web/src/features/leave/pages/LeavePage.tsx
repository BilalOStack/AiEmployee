import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2, Plus, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  createLeaveRequestSchema,
  PERMISSIONS,
  type CreateLeaveRequestInput,
  type LeaveRequestDoc,
  type LeaveStatus,
  type ReviewLeaveInput,
} from '@worksphere/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore, usePermissions } from '@/stores/auth-store';
import {
  useCancelLeave,
  useCreateLeaveRequest,
  useLeaveBalance,
  useLeaveRequests,
  useReviewLeave,
} from '../api';

const STATUS_BADGE: Record<LeaveStatus, 'default' | 'secondary' | 'warning' | 'destructive'> = {
  approved: 'default',
  pending: 'warning',
  rejected: 'destructive',
  cancelled: 'secondary',
};

function RequestDialog({ onClose }: { onClose: () => void }) {
  const createMutation = useCreateLeaveRequest();
  const form = useForm<CreateLeaveRequestInput>({
    resolver: zodResolver(createLeaveRequestSchema),
    defaultValues: { type: 'annual', startDate: '', endDate: '', reason: '' },
  });

  const onSubmit = form.handleSubmit(async (data) => {
    await createMutation.mutateAsync(data);
    toast.success('Leave request submitted');
    onClose();
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Request leave</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4">
            <FormField control={form.control} name="type" render={({ field }) => (
              <FormItem>
                <FormLabel>Leave type</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    <SelectItem value="annual">Annual</SelectItem>
                    <SelectItem value="sick">Sick</SelectItem>
                    <SelectItem value="unpaid">Unpaid</SelectItem>
                    <SelectItem value="maternity">Maternity</SelectItem>
                    <SelectItem value="paternity">Paternity</SelectItem>
                    <SelectItem value="bereavement">Bereavement</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="startDate" render={({ field }) => (
                <FormItem>
                  <FormLabel>From</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="endDate" render={({ field }) => (
                <FormItem>
                  <FormLabel>To</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            <FormField control={form.control} name="reason" render={({ field }) => (
              <FormItem>
                <FormLabel>Reason</FormLabel>
                <FormControl><Textarea placeholder="Brief reason for this request…" rows={3} {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Submit request
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function ReviewDialog({ leave, onClose }: { leave: LeaveRequestDoc; onClose: () => void }) {
  const reviewMutation = useReviewLeave(leave.id);
  const [note, setNote] = useState('');
  const decide = async (decision: ReviewLeaveInput['decision']) => {
    await reviewMutation.mutateAsync({ decision, note: note || undefined });
    toast.success(decision === 'approved' ? 'Leave approved' : 'Leave rejected');
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Review leave request</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm">
          <p><span className="text-muted-foreground">Employee:</span> <strong>{leave.employeeName}</strong></p>
          <p><span className="text-muted-foreground">Type:</span> <span className="capitalize">{leave.type}</span></p>
          <p><span className="text-muted-foreground">Dates:</span> {leave.startDate} – {leave.endDate} ({leave.days} days)</p>
          <p><span className="text-muted-foreground">Reason:</span> {leave.reason}</p>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Review note (optional)</label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="mt-1" placeholder="Note to the employee…" />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="destructive" disabled={reviewMutation.isPending} onClick={() => decide('rejected')}>
            <XCircle className="mr-1.5 h-4 w-4" /> Reject
          </Button>
          <Button disabled={reviewMutation.isPending} onClick={() => decide('approved')}>
            <CheckCircle2 className="mr-1.5 h-4 w-4" /> Approve
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function LeavePage() {
  const user = useAuthStore((s) => s.user);
  const { can } = usePermissions();
  const year = new Date().getFullYear();
  const [showRequest, setShowRequest] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<LeaveRequestDoc | null>(null);
  const [page, setPage] = useState(1);

  const { data: requests, isLoading } = useLeaveRequests({ page, pageSize: 20 });
  const { data: balance } = useLeaveBalance(user?.employeeId ?? '', year);
  const cancelMutation = useCancelLeave();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leave</h1>
          <p className="text-sm text-muted-foreground">Manage time off requests</p>
        </div>
        <Button onClick={() => setShowRequest(true)}>
          <Plus className="mr-2 h-4 w-4" /> Request leave
        </Button>
      </div>

      {/* Balance cards */}
      {balance && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(Object.entries(balance.balances) as [string, { entitled: number; used: number; pending: number }][]).map(([type, b]) => (
            <Card key={type}>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs font-medium capitalize text-muted-foreground">{type}</p>
                <p className="mt-1 text-2xl font-bold">{b.entitled - b.used}</p>
                <p className="text-xs text-muted-foreground">{b.used} used · {b.pending} pending</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Requests table */}
      <div className="rounded-lg border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Employee</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Type</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">From</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">To</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Days</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="border-b">
                      {Array.from({ length: 7 }).map((__, j) => (
                        <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                      ))}
                    </tr>
                  ))
                : requests?.items.map((req) => (
                    <tr key={req.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">{req.employeeName}</td>
                      <td className="px-4 py-3 capitalize text-muted-foreground">{req.type}</td>
                      <td className="px-4 py-3">{req.startDate}</td>
                      <td className="px-4 py-3">{req.endDate}</td>
                      <td className="px-4 py-3 text-right">{req.days}</td>
                      <td className="px-4 py-3">
                        <Badge variant={STATUS_BADGE[req.status]} className="capitalize">{req.status}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {req.status === 'pending' && (can(PERMISSIONS.LEAVE_APPROVE_TEAM) || can(PERMISSIONS.LEAVE_APPROVE_ALL)) && (
                            <Button size="sm" variant="outline" onClick={() => setReviewTarget(req)}>Review</Button>
                          )}
                          {req.status === 'pending' && req.employeeId === user?.employeeId && (
                            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive"
                              onClick={() => cancelMutation.mutate(req.id)}>
                              Cancel
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        {requests && requests.meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t px-4 py-3">
            <p className="text-sm text-muted-foreground">Page {requests.meta.page} of {requests.meta.totalPages}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= requests.meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </div>

      {showRequest && <RequestDialog onClose={() => setShowRequest(false)} />}
      {reviewTarget && <ReviewDialog leave={reviewTarget} onClose={() => setReviewTarget(null)} />}
    </div>
  );
}
