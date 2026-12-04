"use client";

import clsx from "clsx";
import { LuDownload, LuEye, LuPencil, LuSend, LuTrash2 } from "react-icons/lu";
import GenericMenu, { MenuGroup, MenuItem } from "@/components/reusable/GenericMenu";
import type { DocumentStatus, DocumentSummary, TechnicalDocument } from "@/types/technicalDocs";
import { STATUS_STYLES, TYPE_STYLES } from "./typeStyles";

interface DocumentsTableProps {
  documents: TechnicalDocument[];
  summaries: Map<string, DocumentSummary | null>;
  onView: (doc: TechnicalDocument) => void;
  onEdit: (doc: TechnicalDocument) => void;
  onDownload: (doc: TechnicalDocument) => void;
  onSend: (doc: TechnicalDocument) => void;
  onDelete: (doc: TechnicalDocument) => void;
  onStatus: (doc: TechnicalDocument, status: DocumentStatus) => void;
}

function versionOf(doc: TechnicalDocument): string {
  const content = doc.content as { format?: string; meta?: { version?: string } };
  const value = content.format === "structured-v2" ? content.meta?.version : undefined;
  return value ? `V${value}` : "—";
}

export default function DocumentsTable({ documents, summaries, onView, onEdit, onDownload, onSend, onDelete, onStatus }: DocumentsTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
          <tr>
            <th className="px-4 py-3">Documento</th>
            <th className="px-4 py-3">Tipo</th>
            <th className="px-4 py-3">Versión</th>
            <th className="px-4 py-3">Últ. actualización</th>
            <th className="px-4 py-3">Estado</th>
            <th className="w-12 px-4 py-3">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {documents.map((doc) => {
            const summary = summaries.get(doc.id) ?? null;
            const style = TYPE_STYLES[doc.documentType];
            return (
              <tr key={doc.id} className="transition-colors hover:bg-gray-50">
                <td className="px-4 py-3">
                  <button type="button" onClick={() => onEdit(doc)} className="text-left">
                    <span className="block font-semibold text-gray-900 hover:underline">{doc.name}</span>
                    <span className="block text-xs text-gray-500">
                      {summary ? `${summary.percent}% completo · ${summary.fieldsPending} campos pendientes` : "Formato anterior: se actualiza al editar"}
                    </span>
                  </button>
                </td>
                <td className="px-4 py-3">
                  <span className={clsx("rounded-full border px-2.5 py-0.5 text-[11px] font-bold", style.chip)}>{style.short}</span>
                </td>
                <td className="px-4 py-3 text-gray-700">{versionOf(doc)}</td>
                <td className="px-4 py-3 text-gray-600">
                  {new Date(doc.updatedAt).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" })}
                </td>
                <td className="px-4 py-3">
                  <span className={clsx("rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", STATUS_STYLES[doc.status])}>
                    {doc.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <GenericMenu>
                    <MenuGroup>
                      <MenuItem icon={<LuEye />} onClick={() => onView(doc)}>
                        Ver detalles
                      </MenuItem>
                      <MenuItem icon={<LuPencil />} onClick={() => onEdit(doc)}>
                        Editar
                      </MenuItem>
                      <MenuItem icon={<LuDownload />} onClick={() => onDownload(doc)}>
                        Descargar PDF
                      </MenuItem>
                      {doc.status === "Vigente" && (
                        <MenuItem icon={<LuSend />} onClick={() => onSend(doc)}>
                          Enviar a trabajadores
                        </MenuItem>
                      )}
                    </MenuGroup>
                    <MenuGroup>
                      {/* Revisión, aprobación y vigencia solo se asignan firmando desde el documento. */}
                      {doc.status === "Archivado" ? (
                        <MenuItem onClick={() => onStatus(doc, "Borrador")}>Restaurar como borrador</MenuItem>
                      ) : (
                        <MenuItem onClick={() => onStatus(doc, "Archivado")}>Archivar</MenuItem>
                      )}
                    </MenuGroup>
                    <MenuGroup>
                      <MenuItem icon={<LuTrash2 />} className="text-red-700" onClick={() => onDelete(doc)}>
                        Eliminar
                      </MenuItem>
                    </MenuGroup>
                  </GenericMenu>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
