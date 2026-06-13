import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ContractDoc,
  ContractListQuery,
  ContractRiskAssessment,
  CreateContractInput,
  RenewContractInput,
  UpdateContractInput,
} from '@worksphere/shared';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useContracts(params: Partial<ContractListQuery> = {}) {
  return useQuery({
    queryKey: queryKeys.contracts.list(params as Record<string, unknown>),
    queryFn: () =>
      api.getPaginated<ContractDoc[]>('/contracts', params as Record<string, unknown>),
  });
}

export function useContract(id: string) {
  return useQuery({
    queryKey: queryKeys.contracts.detail(id),
    queryFn: () => api.get<ContractDoc>(`/contracts/${id}`),
    enabled: !!id,
  });
}

export function useContractRisk() {
  return useQuery({
    queryKey: queryKeys.contracts.risk,
    queryFn: () => api.get<ContractRiskAssessment[]>('/contracts/insights/risk'),
    staleTime: 5 * 60_000,
  });
}

export function useCreateContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateContractInput) =>
      api.post<ContractDoc>('/contracts', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.contracts.all }),
  });
}

export function useUpdateContract(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateContractInput) =>
      api.patch<ContractDoc>(`/contracts/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.contracts.all });
      qc.invalidateQueries({ queryKey: queryKeys.contracts.detail(id) });
    },
  });
}

export function useRenewContract(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: RenewContractInput) =>
      api.post<ContractDoc>(`/contracts/${id}/renew`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.contracts.all }),
  });
}

export function useDeleteContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/contracts/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.contracts.all }),
  });
}
