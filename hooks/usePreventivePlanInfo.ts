"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchPreventivePlanInfo,
  savePreventivePlanInfo,
  type PreventivePlanInfo,
} from "@/lib/repositories/planningRepository";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

export const preventivePlanInfoKey = (orgId: string) => ["preventive-plan", "info", orgId] as const;

export function usePreventivePlanInfo(orgId: string) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: preventivePlanInfoKey(orgId),
    queryFn: () => fetchPreventivePlanInfo(orgId),
    enabled: isSupabaseConfigured() && Boolean(orgId),
    staleTime: 5 * 60 * 1000,
  });

  const mutation = useMutation({
    mutationFn: async (info: PreventivePlanInfo) => {
      if (!(await savePreventivePlanInfo(orgId, info))) throw new Error("No se pudo guardar la información.");
      return info;
    },
    onSuccess: (info) => queryClient.setQueryData(preventivePlanInfoKey(orgId), info),
  });

  return { info: data ?? null, isLoading, saveInfo: mutation.mutateAsync, isSaving: mutation.isPending };
}

export default usePreventivePlanInfo;
