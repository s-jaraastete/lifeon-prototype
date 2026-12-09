import axios from "axios";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { getSupabaseAuthUserId } from "@/lib/auth/lifeonAuth";
import { getActiveUser, setActiveUser } from "@/lib/auth/authService";
import { fetchProfileByAuthId, upsertProfile } from "@/lib/repositories/profileRepository";
import { fetchPlatformUserByAuthUser } from "@/lib/repositories/memberRepository";
import { removeStoragePaths, STORAGE_BUCKETS, uploadToStorage } from "@/lib/repositories/storageRepository";
import { withMediaCacheBust } from "@/lib/media/cacheBust";
import type { UserRole } from "@/types/users";

/** Datos reales de la cuenta del usuario autenticado (perfil + miembro de la organización). */
export interface AccountProfile {
  firstName: string;
  lastName: string;
  rut: string;
  phone: string;
  email: string;
  jobTitle: string;
  areaName: string;
  role: UserRole | null;
  avatarUrl: string | null;
  memberId: string | null;
}

export interface PersonalInfoValues {
  firstName: string;
  lastName: string;
  phone: string;
}

const AVATAR_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "gif"];

/** Avatares predefinidos de LifeOn (Figma › Configuración · Perfil); el primero es el por defecto. */
export const PRESET_AVATARS = [
  "lavender-light",
  "coral-light",
  "mint-light",
  "sky-light",
  "rose-light",
  "lavender-dark",
  "coral-dark",
  "mint-dark",
  "sky-dark",
  "rose-dark",
].map((name) => `/images/avatars/${name}.svg`);

export const DEFAULT_AVATAR = PRESET_AVATARS[0];

export async function fetchAccountProfile(): Promise<AccountProfile | null> {
  const authId = await getSupabaseAuthUserId();
  if (!authId) return null;
  const [profile, member] = await Promise.all([
    fetchProfileByAuthId(authId),
    fetchPlatformUserByAuthUser(authId),
  ]);
  const settings = (profile?.personal_settings ?? {}) as Record<string, unknown>;
  return {
    firstName: profile?.first_name || member?.firstName || "",
    lastName: profile?.last_name || member?.lastName || "",
    rut: member?.identificationNumber || "",
    phone: profile?.phone || member?.phone || "",
    email: member?.email || "",
    jobTitle: member?.cargoName || (typeof settings.jobTitle === "string" ? settings.jobTitle : ""),
    areaName: member?.areaName || "",
    role: member?.role ?? null,
    avatarUrl: profile?.avatar_path || null,
    memberId: member?.id ?? null,
  };
}

/** Guarda nombre, apellidos y teléfono en el perfil y los sincroniza con el módulo Usuarios. */
export async function saveAccountPersonalInfo(
  values: PersonalInfoValues,
  orgId: string | undefined,
  memberId: string | null
): Promise<void> {
  const authId = await getSupabaseAuthUserId();
  if (!authId) throw new Error("Inicia sesión para guardar tu perfil.");

  const saved = await upsertProfile(authId, {
    first_name: values.firstName,
    last_name: values.lastName || null,
    phone: values.phone || null,
  });
  if (!saved) throw new Error("No pudimos guardar los cambios. Por favor vuelve a intentarlo.");

  const active = getActiveUser();
  if (active?.email) {
    setActiveUser({ ...active, name: `${values.firstName} ${values.lastName}`.trim() });
  }

  if (!orgId || !memberId) return;
  const { data } = (await getSupabaseClient()?.auth.getSession()) ?? { data: { session: null } };
  const token = data.session?.access_token;
  if (!token) return;
  try {
    await axios.patch(
      "/api/users/update",
      {
        organizationId: orgId,
        memberId,
        updates: { firstName: values.firstName, lastName: values.lastName, phone: values.phone || undefined },
      },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    window.dispatchEvent(new CustomEvent("lifeon-platform-users-change"));
  } catch (err) {
    const detail = axios.isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined;
    throw new Error(
      `Tu perfil se guardó, pero no se sincronizó con el módulo Usuarios${detail ? `: ${detail}` : "."}`
    );
  }
}

function removeUploadedAvatars(authId: string) {
  return removeStoragePaths(
    STORAGE_BUCKETS.avatars,
    AVATAR_EXTENSIONS.map((ext) => `${authId}/avatar.${ext}`)
  );
}

/** Refleja la foto en las cachés locales que usan el resto de vistas (usuario activo, foto legacy). */
export function applyProfilePhotoLocally(url: string | null, legacyUserId?: string): void {
  try {
    const key = `lifeon_user_photo_${legacyUserId || "user_demo"}`;
    if (url) localStorage.setItem(key, url);
    else localStorage.removeItem(key);
    const active = getActiveUser();
    if (active?.email) setActiveUser({ ...active, avatarUrl: url });
  } catch {
    /* localStorage no disponible */
  }
}

/** Sube la foto al bucket de avatares y la guarda en el perfil. Devuelve la URL o un error legible. */
export async function uploadProfilePhoto(file: File): Promise<{ url: string } | { error: string }> {
  const authId = await getSupabaseAuthUserId();
  if (!authId) return { error: "Inicia sesión con Supabase Auth para guardar la foto en la nube." };
  await removeUploadedAvatars(authId);
  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const { publicUrl, error } = await uploadToStorage(STORAGE_BUCKETS.avatars, `${authId}/avatar.${ext}`, file);
  if (!publicUrl) return { error: error || "No se pudo subir la foto. Revisa permisos de Storage." };
  const url = withMediaCacheBust(publicUrl, Date.now())!;
  await upsertProfile(authId, { avatar_path: url });
  return { url };
}

/** Usa un avatar predefinido (ruta pública) o quita la foto (null); borra la foto subida si la había. */
export async function setProfileAvatar(url: string | null): Promise<boolean> {
  const authId = await getSupabaseAuthUserId();
  if (!authId) return false;
  await removeUploadedAvatars(authId);
  return upsertProfile(authId, { avatar_path: url });
}
