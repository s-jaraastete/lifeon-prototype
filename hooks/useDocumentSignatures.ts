"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchDocumentWorkflow,
  fetchHasSignaturePin,
  fetchSigningRoles,
  observeTechnicalDocument,
  reopenTechnicalDocument,
  setSignaturePin,
  signTechnicalDocument,
  type DocumentWorkflowData,
  type SignMethod,
} from "@/lib/repositories/technicalDocSignaturesRepository";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { NO_SIGNING_ROLES } from "@/lib/technicalDocs/workflow";

export const signatureKeys = {
  document: (documentId: string) => ["technical-docs", "workflow", documentId] as const,
  roles: (orgId: string) => ["technical-docs", "signing-roles", orgId] as const,
  pin: ["signature", "has-pin"] as const,
};

const EMPTY: DocumentWorkflowData = { signatures: [], observation: null };

/** Firmas y observación de un documento, permisos de firma del usuario y si tiene PIN. */
export function useDocumentSignatures(documentId: string | null, orgId: string) {
  const enabled = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const workflow = useQuery({
    queryKey: signatureKeys.document(documentId ?? ""),
    queryFn: () => fetchDocumentWorkflow(documentId!),
    enabled: enabled && Boolean(documentId),
  });
  const roles = useQuery({
    queryKey: signatureKeys.roles(orgId),
    queryFn: () => fetchSigningRoles(orgId),
    enabled: enabled && Boolean(orgId),
    staleTime: 60 * 1000,
  });
  const pin = useQuery({ queryKey: signatureKeys.pin, queryFn: fetchHasSignaturePin, enabled, staleTime: 60 * 1000 });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: signatureKeys.document(documentId ?? "") });

  const sign = useMutation({
    mutationFn: ({ method, secret }: { method: SignMethod; secret: string }) => signTechnicalDocument(documentId!, method, secret),
    onSuccess: (result) => {
      if (result.ok) void invalidate();
    },
  });
  const observe = useMutation({
    mutationFn: (observation: string) => observeTechnicalDocument(documentId!, observation),
    onSuccess: (result) => {
      if (result.ok) void invalidate();
    },
  });
  const reopen = useMutation({
    mutationFn: () => reopenTechnicalDocument(documentId!),
    onSuccess: (result) => {
      if (result.ok) void invalidate();
    },
  });

  return {
    workflow: workflow.data ?? EMPTY,
    roles: roles.data ?? NO_SIGNING_ROLES,
    hasPin: pin.data ?? false,
    sign,
    observe,
    reopen,
  };
}

/** PIN de firma del usuario actual (Mi cuenta). */
export function useSignaturePin() {
  const queryClient = useQueryClient();
  const pin = useQuery({ queryKey: signatureKeys.pin, queryFn: fetchHasSignaturePin, enabled: isSupabaseConfigured() });
  const save = useMutation({
    mutationFn: ({ pin: value, password }: { pin: string; password: string }) => setSignaturePin(value, password),
    onSuccess: (result) => {
      if (result.ok) void queryClient.invalidateQueries({ queryKey: signatureKeys.pin });
    },
  });
  return { hasPin: pin.data ?? false, loading: pin.isLoading, save };
}
