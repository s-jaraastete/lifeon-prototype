"use client";

import { useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { LuCircleCheck, LuCloudUpload, LuInfo, LuPlus, LuTrash2 } from "react-icons/lu";
import FileTypeIcon from "../planning/FileTypeIcon";
import { formatBytes } from "./ui";

interface Props {
  /** Extensiones aceptadas, sin punto. */
  extensions: string[];
  maxBytes: number;
  files: File[];
  onChange: (files: File[]) => void;
  /** Filas de archivos ya guardados, mostradas antes de los nuevos. */
  existing?: ReactNode;
  hasExisting?: boolean;
  /** Con archivos cargados, reemplaza el área grande por "Agregar más archivos". */
  compactWhenFilled?: boolean;
}

export function FileRow({ name, size, status = "Listo para guardar", onRemove }: { name: string; size: string; status?: string; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-4 rounded-xl border border-grey-300 px-4 py-3">
      <FileTypeIcon name={name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-base text-neutral-primary">{name}</p>
        <p className="text-xs text-neutral-secondary">{size ? `${size} · ` : ""}{status}</p>
      </div>
      <LuCircleCheck className="size-5 shrink-0 text-green-600" aria-hidden />
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Quitar ${name}`}
        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-secondary hover:bg-grey-100"
      >
        <LuTrash2 className="size-4" />
      </button>
    </li>
  );
}

/** Área para arrastrar o elegir archivos, con validación de formato y tamaño. */
export default function FileDropzone({ extensions, maxBytes, files, onChange, existing, hasExisting, compactWhenFilled }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const accept = extensions.map((e) => `.${e}`).join(",");
  const compact = compactWhenFilled && (files.length > 0 || hasExisting);

  const add = (list: FileList | null) => {
    if (!list) return;
    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const f of Array.from(list)) {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      if (!extensions.includes(ext) || f.size > maxBytes) rejected.push(f.name);
      else accepted.push(f);
    }
    onChange([...files, ...accepted]);
    setError(rejected.length ? `No se pudo agregar: ${rejected.join(", ")}. Revisa el formato y el tamaño.` : null);
  };

  const input = (
    <input
      ref={inputRef}
      type="file"
      multiple
      accept={accept}
      className="hidden"
      onChange={(e) => {
        add(e.target.files);
        e.target.value = "";
      }}
    />
  );

  return (
    <div className="flex flex-col gap-2">
      <ul className={clsx("flex flex-col gap-2", !existing && files.length === 0 && "hidden")}>
        {existing}
        {files.map((f, i) => (
          <FileRow
            key={`${f.name}-${i}`}
            name={f.name}
            size={formatBytes(f.size)}
            onRemove={() => onChange(files.filter((x) => x !== f))}
          />
        ))}
      </ul>
      {compact ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-grey-300 text-sm text-neutral-secondary hover:bg-grey-100"
        >
          <LuPlus className="size-4" />
          Agregar más archivos
          {input}
        </button>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            add(e.dataTransfer.files);
          }}
          className={clsx(
            "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition",
            dragging ? "border-secondary bg-teal-50" : "border-grey-300"
          )}
        >
          <LuCloudUpload className="size-7 text-secondary" />
          <p className="text-base font-medium text-neutral-primary">Arrastra tus archivos aquí</p>
          <p className="text-sm text-neutral-secondary">
            o{" "}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="cursor-pointer text-secondary underline underline-offset-2"
            >
              haz clic para buscar en tu computador
            </button>
          </p>
          {input}
        </div>
      )}
      <p className="text-center text-xs text-neutral-tertiary">
        Formatos soportados: {extensions.map((e) => `.${e}`).join(", ")} · Tamaño máximo {Math.round(maxBytes / 1024 / 1024)} MB
      </p>
      {error && (
        <p className="flex items-start gap-1.5 text-xs text-red-error-600">
          <LuInfo className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
