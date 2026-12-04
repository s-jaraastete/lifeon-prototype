"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchOrganizationLegalData, type OrganizationLegalData } from "@/lib/repositories/organizationRepository";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

export function useOrganizationLegalData(orgId: string): OrganizationLegalData {
  const { data } = useQuery({
    queryKey: ["organization", "legal-data", orgId],
    queryFn: () => fetchOrganizationLegalData(orgId),
    enabled: isSupabaseConfigured() && Boolean(orgId),
    staleTime: 5 * 60 * 1000,
  });
  return data ?? { legalName: null, rut: null };
}
