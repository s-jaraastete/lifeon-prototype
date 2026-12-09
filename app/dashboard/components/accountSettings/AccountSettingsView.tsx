"use client";

import { useState, type ChangeEvent, type ReactNode } from "react";
import clsx from "clsx";
import { LuPencil } from "react-icons/lu";
import { useAccountProfile } from "@/hooks/useAccountProfile";
import { useLifeOnPreferences } from "@/hooks/useLifeOnPreferences";
import { DEFAULT_AVATAR, PRESET_AVATARS, type PersonalInfoValues } from "@/lib/profile/accountProfile";
import { buttonClass, PlanningToast, type ToastState } from "../shared/ui";
import EditPersonalInfoModal from "./EditPersonalInfoModal";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const NOT_SET = "No registrado";

function SectionDescription({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 lg:w-[300px] lg:shrink-0">
      <h2 className="text-lg font-medium text-neutral-primary">{title}</h2>
      <p className="text-sm text-neutral-secondary">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

function ReadField({ label, value, note }: { label: string; value?: string | null; note?: string }) {
  return (
    <div className="flex flex-col gap-0.5 break-words">
      <p className="text-sm text-neutral-tertiary">{label}</p>
      <p className={clsx("text-base", value ? "text-neutral-primary" : "text-neutral-tertiary")}>{value || NOT_SET}</p>
      {note && <p className="text-xs text-neutral-tertiary">{note}</p>}
    </div>
  );
}

function Section({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-4 py-6 lg:flex-row lg:gap-10">{children}</section>;
}

export default function AccountSettingsView({
  userDisplayName,
  userEmail,
}: {
  userDisplayName: string;
  userEmail: string;
}) {
  const { preferences, currentUser } = useLifeOnPreferences();
  const { profile, savePersonalInfo, uploadPhoto, chooseAvatar } = useAccountProfile();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  const data = profile.data;
  const [fallbackFirstName = "", ...fallbackLastName] = userDisplayName.split(" ");
  const personal: PersonalInfoValues = {
    firstName: data?.firstName || fallbackFirstName,
    lastName: data?.lastName || fallbackLastName.join(" "),
    phone: data?.phone || "",
  };
  const email = data?.email || userEmail;
  const photo = preferences.profilePhoto || data?.avatarUrl || DEFAULT_AVATAR;
  const photoBusy = uploadPhoto.isPending || chooseAvatar.isPending;

  const notifyError = (err: Error) => setToast({ tone: "error", message: err.message });
  const notifySaved = () => setToast({ tone: "success", message: "Cambios guardados" });

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg)$/i.test(file.type)) {
      setToast({ tone: "error", message: "Formato no compatible. Usa JPG o PNG." });
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setToast({ tone: "error", message: "La imagen supera el tamaño máximo de 2 MB." });
      return;
    }
    uploadPhoto.mutate(file, { onSuccess: notifySaved, onError: notifyError });
  };

  const handleSave = (values: PersonalInfoValues) =>
    savePersonalInfo.mutate(values, {
      onSuccess: () => {
        setIsEditOpen(false);
        notifySaved();
      },
      onError: notifyError,
    });

  return (
    <div className="flex flex-col rounded-2xl bg-white p-5 drop-shadow-[0px_6px_8px_#00000005] sm:p-[30px]">
      <header className="pb-3">
        <h1 className="text-2xl font-semibold text-neutral-primary">Cuenta</h1>
        <p className="text-base text-neutral-secondary">Tu información personal y laboral en LifeOn.</p>
      </header>

      <Section>
        <SectionDescription
          title="Foto de perfil"
          description="Se mostrará junto a tus actividades, registros y comentarios."
        />
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <div className="flex items-center gap-5">
            {/* eslint-disable-next-line @next/next/no-img-element -- URL de Storage o avatar SVG local */}
            <img src={photo} alt={userDisplayName} className="size-[72px] shrink-0 rounded-full object-cover" />
            <div className="flex flex-col gap-2">
              <label className={clsx(buttonClass("outline"), "w-fit", photoBusy && "pointer-events-none opacity-50")}>
                {uploadPhoto.isPending ? "Subiendo…" : "Subir foto"}
                <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={handlePhotoChange} disabled={photoBusy} />
              </label>
              <p className="text-xs text-neutral-tertiary">JPG o PNG. Tamaño máximo 2 MB.</p>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-neutral-secondary">O elige uno de nuestros avatares</p>
            <div className="flex flex-wrap gap-2">
              {PRESET_AVATARS.map((src, i) => {
                const selected = photo === src;
                return (
                  <button
                    key={src}
                    type="button"
                    disabled={photoBusy}
                    aria-pressed={selected}
                    aria-label={`Avatar ${i + 1}`}
                    onClick={() => !selected && chooseAvatar.mutate(src, { onSuccess: notifySaved, onError: notifyError })}
                    className={clsx(
                      "cursor-pointer rounded-full border-2 p-1 transition disabled:cursor-wait",
                      selected ? "border-teal-600" : "border-transparent hover:border-grey-300"
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- SVG local de 50px */}
                    <img src={src} alt="" className="size-[50px]" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Section>

      <hr className="border-grey-300" />

      <Section>
        <SectionDescription
          title="Información personal"
          description="Datos básicos con los que te identificas en LifeOn."
          action={
            <button type="button" onClick={() => setIsEditOpen(true)} className={buttonClass("outline")}>
              <LuPencil className="size-4" aria-hidden />
              Editar información
            </button>
          }
        />
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <ReadField label="Nombre" value={personal.firstName} />
          <ReadField label="Apellidos" value={personal.lastName} />
          <ReadField label="RUT" value={data?.rut} />
          <ReadField label="Teléfono" value={personal.phone} />
          <ReadField
            label="Correo electrónico"
            value={email}
            note="Para cambiarlo, contacta al administrador de tu empresa."
          />
        </div>
      </Section>

      <hr className="border-grey-300" />

      <Section>
        <SectionDescription
          title="Organización"
          description="La organización a la que perteneces y tu rol en ella. Solo el propietario principal o un administrador puede modificarla."
        />
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <ReadField label="Organización" value={preferences.organizationName || currentUser?.orgName} />
          <ReadField label="Área" value={data?.areaName} />
          <ReadField label="Cargo" value={data?.jobTitle} />
          <ReadField label="Rol en LifeOn" value={data?.role} />
        </div>
      </Section>

      {isEditOpen && (
        <EditPersonalInfoModal
          initial={personal}
          rut={data?.rut ?? ""}
          email={email}
          saving={savePersonalInfo.isPending}
          onClose={() => setIsEditOpen(false)}
          onSave={handleSave}
        />
      )}
      <PlanningToast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
