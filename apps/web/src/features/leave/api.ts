import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdjustBalanceInput,
  CreateLeaveRequestInput,
  LeaveBalanceDoc,
  LeaveListQuery,
  LeaveRequestDoc,
  ReviewLeaveInput,
  TeamCalendarEntry,
} from '@worksphere/shared';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useLeaveRequests(params: Partial<LeaveListQuery> = {}) {
  return useQuery({
    queryKey: queryKeys.leave.list(params as Record<string, unknown>),
    queryFn: () =>
      api.getPaginated<LeaveRequestDoc[]>('/leave/requests', params as Record<string, unknown>),
  });
}

export function useLeaveBalance(employeeId?: string | null, year?: number) {
  const currentYear = new Date().getFullYear();
  return useQuery({
    queryKey: queryKeys.leave.balance(employeeId ?? '', year ?? currentYear),
    queryFn: () =>
      api.get<LeaveBalanceDoc>('/leave/balance', {
        employeeId,
        year: year ?? currentYear,
      } as Record<string, unknown>),
    enabled: !!employeeId,
  });
}

export function useTeamCalendar(month: string, departmentId?: string) {
  return useQuery({
    queryKey: queryKeys.leave.calendar({ month, departmentId }),
    queryFn: () =>
      api.get<TeamCalendarEntry[]>('/leave/calendar', { month, departmentId } as Record<string, unknown>),
    enabled: !!month,
  });
}

export function useCreateLeaveRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateLeaveRequestInput) =>
      api.post<LeaveRequestDoc>('/leave/requests', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.leave.all }),
  });
}

export function useReviewLeave(leaveId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ReviewLeaveInput) =>
      api.post<LeaveRequestDoc>(`/leave/requests/${leaveId}/review`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.leave.all }),
  });
}

export function useCancelLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/leave/requests/${id}/cancel`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.leave.all }),
  });
}

export function useAdjustBalance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AdjustBalanceInput) => api.put('/leave/balance', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.leave.all }),
  });
}
