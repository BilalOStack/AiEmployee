import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateEmployeeInput,
  DepartmentDoc,
  DepartmentInput,
  EmployeeDoc,
  EmployeeDocument,
  EmployeeListQuery,
  EmploymentHistoryEntry,
  UpdateEmployeeInput,
} from '@worksphere/shared';
import { api, type Paginated } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

// ── Employees ────────────────────────────────────────────────────────────────

export function useEmployees(params: Partial<EmployeeListQuery> = {}) {
  return useQuery({
    queryKey: queryKeys.employees.list(params as Record<string, unknown>),
    queryFn: () =>
      api.getPaginated<EmployeeDoc[]>('/employees', params as Record<string, unknown>),
  });
}

export function useEmployee(id: string) {
  return useQuery({
    queryKey: queryKeys.employees.detail(id),
    queryFn: () => api.get<EmployeeDoc>(`/employees/${id}`),
    enabled: !!id,
  });
}

export function useCreateEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateEmployeeInput) =>
      api.post<EmployeeDoc>('/employees', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.employees.all }),
  });
}

export function useUpdateEmployee(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateEmployeeInput) =>
      api.patch<EmployeeDoc>(`/employees/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.employees.all });
      qc.invalidateQueries({ queryKey: queryKeys.employees.detail(id) });
    },
  });
}

export function useDeleteEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/employees/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.employees.all }),
  });
}

// ── History ───────────────────────────────────────────────────────────────────

export function useEmployeeHistory(employeeId: string) {
  return useQuery({
    queryKey: queryKeys.employees.history(employeeId),
    queryFn: () => api.get<EmploymentHistoryEntry[]>(`/employees/${employeeId}/history`),
    enabled: !!employeeId,
  });
}

// ── Documents ─────────────────────────────────────────────────────────────────

export function useEmployeeDocuments(employeeId: string) {
  return useQuery({
    queryKey: queryKeys.employees.documents(employeeId),
    queryFn: () => api.get<EmployeeDocument[]>(`/employees/${employeeId}/documents`),
    enabled: !!employeeId,
  });
}

export function useUploadDocument(employeeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) =>
      api.upload<EmployeeDocument>(`/employees/${employeeId}/documents`, formData),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.employees.documents(employeeId) }),
  });
}

export function useDeleteDocument(employeeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (docId: string) =>
      api.delete(`/employees/${employeeId}/documents/${docId}`),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.employees.documents(employeeId) }),
  });
}

// ── Departments ───────────────────────────────────────────────────────────────

export function useDepartments() {
  return useQuery({
    queryKey: queryKeys.departments.all,
    queryFn: () => api.get<DepartmentDoc[]>('/departments'),
    staleTime: 5 * 60_000,
  });
}

export function useCreateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: DepartmentInput) => api.post<DepartmentDoc>('/departments', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.departments.all }),
  });
}

export function useUpdateDepartment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: DepartmentInput) => api.patch<DepartmentDoc>(`/departments/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.departments.all }),
  });
}

export function useDeleteDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/departments/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.departments.all }),
  });
}

// Re-export Paginated so pages can type it
export type { Paginated };
