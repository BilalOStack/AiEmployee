import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdjustAttendanceInput,
  AttendanceDoc,
  AttendanceListQuery,
  AttendanceSummary,
  CheckInInput,
  CheckOutInput,
} from '@worksphere/shared';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useAttendanceToday() {
  return useQuery({
    queryKey: queryKeys.attendance.today,
    queryFn: () => api.get<AttendanceDoc | null>('/attendance/today'),
    staleTime: 60_000,
  });
}

export function useAttendanceList(params: Partial<AttendanceListQuery> = {}) {
  return useQuery({
    queryKey: queryKeys.attendance.list(params as Record<string, unknown>),
    queryFn: () =>
      api.getPaginated<AttendanceDoc[]>('/attendance', params as Record<string, unknown>),
  });
}

export function useMonthlyReport(params: { month: string; departmentId?: string; employeeId?: string }) {
  return useQuery({
    queryKey: queryKeys.attendance.report(params as Record<string, unknown>),
    queryFn: () =>
      api.get<AttendanceSummary[]>('/attendance/report', params as Record<string, unknown>),
    enabled: !!params.month,
  });
}

export function useCheckIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CheckInInput) => api.post<AttendanceDoc>('/attendance/check-in', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.attendance.all }),
  });
}

export function useCheckOut() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CheckOutInput) => api.post<AttendanceDoc>('/attendance/check-out', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.attendance.all }),
  });
}

export function useAdjustAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AdjustAttendanceInput) => api.post<AttendanceDoc>('/attendance/adjust', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.attendance.all }),
  });
}
