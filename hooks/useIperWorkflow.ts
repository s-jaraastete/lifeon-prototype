"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ALL_IPER_ROLES, type IperWorkflowAction } from "@/lib/iper/workflow";
import {
  fetchIperMatrixEvents,
  fetchIperWorkflowRoles,
  removeIperEvidence,
  transitionIperMatrix,
  uploadIperEvidence,
  type IperTransitionResult,
} from "@/lib/repositories/iperWorkflowRepository";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

export const iperWorkflowKeys = {
  roles: (orgId: string) => ["iper", "workflow-roles", orgId] as const,
  events: (matrixId: string) => ["iper", "events", matrixId] as const,
};

/** Roles del usuario en el flujo IPER. Sin base de datos (modo local) puede hacer todos los pasos. */
export function useIperWorkflowRoles(orgId: string) {
  const enabled = isSupabaseConfigured() && Boolean(orgId);
  const { data } = useQuery({
    queryKey: iperWorkflowKeys.roles(orgId),
    queryFn: () => fetchIperWorkflowRoles(orgId),
    enabled,
    staleTime: 60 * 1000,
  });
  return enabled ? data : ALL_IPER_ROLES;
}

/** Historial de una matriz guardada (id con prefijo de organización). */
export function useIperMatrixEvents(dbMatrixId: string | null) {
  return useQuery({
    queryKey: iperWorkflowKeys.events(dbMatrixId ?? ""),
    queryFn: () => fetchIperMatrixEvents(dbMatrixId!),
    enabled: isSupabaseConfigured() && Boolean(dbMatrixId),
  });
}

export function useIperTransition(orgId: string) {
  const queryClient = useQueryClient();
  return async (
    dbMatrixId: string,
    action: IperWorkflowAction,
    comment: string | null,
    files: File[]
  ): Promise<IperTransitionResult> => {
    const upload = await uploadIperEvidence(orgId, dbMatrixId, files);
    if (upload.error) return { ok: false, error: "subida" };
    const result = await transitionIperMatrix(dbMatrixId, action, comment, upload.attachments);
    if (!result.ok) {
      await removeIperEvidence(upload.attachments.map((a) => a.path));
      return result;
    }
    await queryClient.invalidateQueries({ queryKey: iperWorkflowKeys.events(dbMatrixId) });
    return result;
  };
}
