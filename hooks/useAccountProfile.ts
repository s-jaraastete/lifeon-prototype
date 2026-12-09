"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  applyProfilePhotoLocally,
  fetchAccountProfile,
  saveAccountPersonalInfo,
  setProfileAvatar,
  uploadProfilePhoto,
  type PersonalInfoValues,
} from "@/lib/profile/accountProfile";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { useLifeOnPreferences } from "@/hooks/useLifeOnPreferences";

export const accountProfileKeys = {
  me: ["account", "profile"] as const,
};

/** Perfil real del usuario autenticado y sus acciones de edición. */
export function useAccountProfile() {
  const queryClient = useQueryClient();
  const { updatePreferences, currentUser } = useLifeOnPreferences();

  const profile = useQuery({
    queryKey: accountProfileKeys.me,
    queryFn: fetchAccountProfile,
    enabled: isSupabaseConfigured(),
    staleTime: 60 * 1000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: accountProfileKeys.me });

  const applyPhoto = (url: string | null) => {
    updatePreferences({ profilePhoto: url });
    applyProfilePhotoLocally(url, currentUser?.id);
    void invalidate();
  };

  const savePersonalInfo = useMutation({
    mutationFn: (values: PersonalInfoValues) =>
      saveAccountPersonalInfo(values, currentUser?.orgId, profile.data?.memberId ?? null),
    onSettled: () => void invalidate(),
  });

  const uploadPhoto = useMutation({
    mutationFn: async (file: File) => {
      const result = await uploadProfilePhoto(file);
      if ("error" in result) throw new Error(result.error);
      return result.url;
    },
    onSuccess: applyPhoto,
  });

  const chooseAvatar = useMutation({
    mutationFn: async (url: string) => {
      if (!(await setProfileAvatar(url))) {
        throw new Error("No pudimos guardar los cambios. Por favor vuelve a intentarlo.");
      }
      return url;
    },
    onSuccess: applyPhoto,
  });

  return { profile, savePersonalInfo, uploadPhoto, chooseAvatar };
}
