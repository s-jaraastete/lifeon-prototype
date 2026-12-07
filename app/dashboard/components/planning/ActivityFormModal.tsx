"use client";

import { useState, type ReactNode } from "react";
import { LuPencil, LuPlus } from "react-icons/lu";
import Modal from "@/components/reusable/Modal";
import { todayYmd } from "@/lib/preventive/activityStatus";
import type { ActivityCategory, ActivityPeriodicity, ProgramActivity } from "@/types/preventiveProgram";
import { buttonClass, ConfirmDialog, ModalHeader } from "../shared/ui";

export const ACTIVITY_CATEGORIES: ActivityCategory[] = [
  "Planificación y Gestión",
  "Gestión de Riesgos",
  "Información de Riesgos Laborales (IRL)",
  "Capacitación y Difusión",
  "Reglamentación (RIOHS)",
  "Emergencias y Evacuación",
  "Vigilancia y Salud Ocupacional",
  "Gestión de Incidentes",
  "Participación y CPHS",
  "Inspecciones y Verificaciones",
  "Documentación y Registros",
  "Cierre y Evaluación Anual",
];

const PERIODICITIES: ActivityPeriodicity[] = [
  "Una vez",
  "Mensual",
  "Bimestral",
  "Trimestral",
  "Semestral",
  "Anual",
  "Según necesidad",
];

interface Option {
  id: string;
  name: string;
}

export type ActivityFormValues = Pick<
  ProgramActivity,
  | "name"
  | "objective"
  | "category"
  | "periodicity"
  | "description"
  | "observations"
  | "areaId"
  | "areaName"
  | "responsiblePositionId"
  | "responsiblePositionName"
  | "responsibleUserId"
  | "responsibleUserName"
  | "startDate"
  | "endDate"
>;

interface Props {
  open: boolean;
  activity: ProgramActivity | null;
  areas: Option[];
  positions: Option[];
  users: Option[];
  onClose: () => void;
  onSubmit: (values: ActivityFormValues) => void;
}

const inputClass =
  "w-full rounded-lg border border-grey-300 bg-white px-3 text-base text-neutral-primary outline-none transition placeholder:text-neutral-tertiary focus:border-secondary";

function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-medium text-neutral-primary">{label}</span>
      {children}
      {error && <span className="text-xs text-red-error-600">{error}</span>}
    </label>
  );
}

function initialValues(activity: ProgramActivity | null, areas: Option[], positions: Option[], users: Option[]) {
  const start = todayYmd();
  const end = new Date();
  end.setDate(end.getDate() + 30);
  return {
    name: activity?.name ?? "",
    objective: activity?.objective ?? "",
    category: activity?.category ?? ACTIVITY_CATEGORIES[0],
    periodicity: activity?.periodicity ?? "Mensual",
    description: activity?.description ?? "",
    areaId: activity?.areaId || areas.find((a) => a.name === activity?.areaName)?.id || "",
    positionId:
      activity?.responsiblePositionId || positions.find((p) => p.name === activity?.responsiblePositionName)?.id || "",
    userId: activity?.responsibleUserId || users.find((u) => u.name === activity?.responsibleUserName)?.id || "",
    startDate: activity?.startDate ?? start,
    endDate: activity?.endDate ?? todayYmd(end),
  };
}

/** Two-step form ("Agregar actividad" / "Editar actividad"). Mount it with a fresh key per opening. */
export default function ActivityFormModal({ open, activity, areas, positions, users, onClose, onSubmit }: Props) {
  const [initial] = useState(() => initialValues(activity, areas, positions, users));
  const [values, setValues] = useState(initial);
  const [step, setStep] = useState<1 | 2>(1);
  const [confirmExit, setConfirmExit] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = Boolean(activity);
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const set = (key: keyof typeof values) => (value: string) => setValues((v) => ({ ...v, [key]: value }));

  const requestClose = () => (dirty ? setConfirmExit(true) : onClose());

  const goNext = () => {
    if (!values.name.trim()) {
      setErrors({ name: "Ingresa el nombre de la actividad." });
      return;
    }
    setErrors({});
    setStep(2);
  };

  const submit = () => {
    if (!values.startDate || !values.endDate || values.endDate < values.startDate) {
      setErrors({ endDate: "La fecha de término debe ser igual o posterior a la de inicio." });
      return;
    }
    const area = areas.find((a) => a.id === values.areaId);
    const position = positions.find((p) => p.id === values.positionId);
    const user = users.find((u) => u.id === values.userId);
    onSubmit({
      name: values.name.trim(),
      objective: values.objective.trim() || undefined,
      category: values.category,
      periodicity: values.periodicity,
      description: values.description.trim(),
      observations: activity?.observations,
      areaId: area?.id,
      areaName: area?.name,
      responsiblePositionId: position?.id,
      responsiblePositionName: position?.name,
      responsibleUserId: user?.id,
      responsibleUserName: user?.name,
      startDate: values.startDate,
      endDate: values.endDate,
    });
  };

  const title = isEdit ? "Editar actividad" : "Agregar actividad";

  return (
    <>
      <Modal open={open && !confirmExit} onClose={requestClose} size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 1) goNext();
            else submit();
          }}
        >
          <ModalHeader icon={isEdit ? <LuPencil /> : <LuPlus />} title={title} onClose={requestClose} />
          <div className="flex flex-col gap-5 px-6 py-6">
            {step === 1 ? (
              <>
                <Field label="Nombre de la actividad" error={errors.name}>
                  <input
                    value={values.name}
                    onChange={(e) => set("name")(e.target.value)}
                    placeholder="Ej: Inspección mensual de extintores"
                    className={`${inputClass} h-12`}
                    autoFocus
                  />
                </Field>
                <Field label="Objetivo de la actividad">
                  <textarea
                    value={values.objective}
                    onChange={(e) => set("objective")(e.target.value)}
                    rows={2}
                    placeholder="¿Qué busca lograr esta actividad?"
                    className={`${inputClass} resize-none py-2.5`}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Categoría">
                    <select value={values.category} onChange={(e) => set("category")(e.target.value)} className={`${inputClass} h-12 cursor-pointer`}>
                      {ACTIVITY_CATEGORIES.concat(
                        ACTIVITY_CATEGORIES.includes(values.category as ActivityCategory) ? [] : [values.category as ActivityCategory]
                      ).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Periodicidad">
                    <select value={values.periodicity} onChange={(e) => set("periodicity")(e.target.value)} className={`${inputClass} h-12 cursor-pointer`}>
                      {PERIODICITIES.concat(
                        PERIODICITIES.includes(values.periodicity as ActivityPeriodicity) ? [] : [values.periodicity as ActivityPeriodicity]
                      ).map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="Descripción u observaciones">
                  <textarea
                    value={values.description}
                    onChange={(e) => set("description")(e.target.value)}
                    rows={2}
                    placeholder="Detalles para ejecutar la actividad"
                    className={`${inputClass} resize-none py-2.5`}
                  />
                </Field>
              </>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Área">
                    <select value={values.areaId} onChange={(e) => set("areaId")(e.target.value)} className={`${inputClass} h-12 cursor-pointer`}>
                      <option value="">Sin área</option>
                      {areas.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Cargo responsable">
                    <select value={values.positionId} onChange={(e) => set("positionId")(e.target.value)} className={`${inputClass} h-12 cursor-pointer`}>
                      <option value="">Sin cargo</option>
                      {positions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="Usuario asignado">
                  <select value={values.userId} onChange={(e) => set("userId")(e.target.value)} className={`${inputClass} h-12 cursor-pointer`}>
                    <option value="">Sin asignar</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Fecha de inicio">
                    <input type="date" value={values.startDate} onChange={(e) => set("startDate")(e.target.value)} className={`${inputClass} h-12`} required />
                  </Field>
                  <Field label="Fecha de término" error={errors.endDate}>
                    <input type="date" value={values.endDate} onChange={(e) => set("endDate")(e.target.value)} className={`${inputClass} h-12`} required />
                  </Field>
                </div>
              </>
            )}
          </div>
          <div className="flex justify-end gap-4 px-6 pb-6">
            {step === 1 ? (
              <>
                <button type="button" onClick={requestClose} className={buttonClass("outline", "lg")}>
                  Cancelar
                </button>
                <button type="submit" className={buttonClass("teal", "lg")}>
                  Siguiente
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setStep(1)} className={buttonClass("outline", "lg")}>
                  Volver
                </button>
                <button type="submit" className={buttonClass("teal", "lg")}>
                  {isEdit ? "Guardar cambios" : "Agregar actividad"}
                </button>
              </>
            )}
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={open && confirmExit}
        title="¿Salir sin guardar la actividad?"
        description="Tienes información ingresada en esta actividad. Si sales ahora, se perderán los datos."
        cancelLabel="Salir sin guardar"
        confirmLabel="Seguir editando"
        tone="teal"
        onCancel={onClose}
        onConfirm={() => setConfirmExit(false)}
        onDismiss={() => setConfirmExit(false)}
      />
    </>
  );
}
