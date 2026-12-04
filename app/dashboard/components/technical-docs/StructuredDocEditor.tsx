"use client";

import { useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  LuArrowDown,
  LuArrowUp,
  LuDownload,
  LuPlus,
  LuPrinter,
  LuRotateCcw,
  LuTrash2,
  LuX,
} from "react-icons/lu";
import type { DocumentStatus, StructuredDocument, TechnicalTemplateFile } from "@/types/technicalDocs";
import {
  addBlock,
  addListItem,
  addSection,
  addSubsection,
  addTableRow,
  applyKnownAutofill,
  buildExportHtml,
  descendantCount,
  findPlaceholders,
  listPendingFields,
  moveBlock,
  moveSection,
  personalizationStats,
  removeBlock,
  removeListItem,
  removeSection,
  removeTableRow,
  renameSection,
  replacePlaceholderInBlock,
  resetSectionFromTemplate,
  sectionPlaceholderCount,
  setListItem,
  setParagraphText,
  setTableCell,
  suggestionsForPlaceholder,
  type AutofillContext,
} from "@/lib/technicalDocs/documentModel";

const STATUS_OPTIONS: DocumentStatus[] = ["Borrador", "En Revisión", "Vigente", "Archivado"];

interface StructuredDocEditorProps {
  docName: string;
  typeLabel: string;
  icon: ReactNode;
  body: StructuredDocument;
  template: TechnicalTemplateFile | null;
  context: AutofillContext;
  status: DocumentStatus;
  onStatusChange: (status: DocumentStatus) => void;
  onChange: (body: StructuredDocument) => void;
  onClose: () => void;
  onSave: () => void;
}

type EditorDialog =
  | { kind: "delete"; sectionId: string }
  | { kind: "reset"; sectionId: string }
  | { kind: "export"; mode: "print" | "download" }
  | null;

function PlaceholderAssist({
  labels,
  context,
  onUse,
}: {
  labels: string[];
  context: AutofillContext;
  onUse: (label: string, value: string) => void;
}) {
  if (labels.length === 0) return null;
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {labels.map((label, index) => {
        const options = suggestionsForPlaceholder(label, context);
        const groups = [...new Set(options.map((option) => option.group))];
        return (
          <div key={`${label}-${index}`} className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              Personalización requerida
            </span>
            <span className="text-[10px] text-amber-950 break-all">{label}</span>
            {options.length > 0 && (
              <select
                aria-label={`Completar ${label} con un dato de LifeOn`}
                defaultValue=""
                onChange={(event) => {
                  if (event.target.value) onUse(label, event.target.value);
                  event.currentTarget.value = "";
                }}
                className="max-w-full px-2 py-1 text-[10px] border border-gray-200 rounded-lg bg-white"
              >
                <option value="">Usar dato de LifeOn</option>
                {groups.map((group) => (
                  <optgroup key={group} label={group}>
                    {options
                      .filter((option) => option.group === group)
                      .map((option) => (
                        <option key={`${group}-${option.value}`} value={option.value}>
                          {option.value}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function StructuredDocEditor({
  docName,
  typeLabel,
  icon,
  body,
  template,
  context,
  status,
  onStatusChange,
  onChange,
  onClose,
  onSave,
}: StructuredDocEditorProps) {
  const [activeId, setActiveId] = useState(body.sections[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<EditorDialog>(null);
  const [acceptNormativeDelete, setAcceptNormativeDelete] = useState(false);
  const [focusedCell, setFocusedCell] = useState<{ blockId: string; row: number; column: number } | null>(null);

  const stats = useMemo(() => personalizationStats(body), [body]);
  const pending = useMemo(() => listPendingFields(body), [body]);
  const active = body.sections.find((section) => section.id === activeId) ?? body.sections[0];
  const visibleSections = body.sections.filter((section) =>
    section.title.toLowerCase().includes(query.trim().toLowerCase())
  );
  const outdated = template ? body.templateVersion < template.version : false;

  const openFresh = (next: StructuredDocument, previousIds: Set<string>) => {
    const created = next.sections.find((section) => !previousIds.has(section.id));
    onChange(next);
    if (created) setActiveId(created.id);
  };

  const exportDocument = (mode: "print" | "download") => {
    const html = buildExportHtml(docName, typeLabel, body);
    if (mode === "download") {
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${docName.replace(/[^\w.-]+/g, "_") || "documento"}.html`;
      link.click();
      URL.revokeObjectURL(url);
      return;
    }
    // Sin "noopener": con esa opción window.open devuelve null y la impresión nunca arrancaba.
    const popup = window.open("", "_blank");
    if (!popup) {
      window.alert("El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para este sitio.");
      return;
    }
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  const requestExport = (mode: "print" | "download") => {
    if (stats.pending > 0) {
      setDialog({ kind: "export", mode });
      return;
    }
    exportDocument(mode);
  };

  const deleteTarget = dialog?.kind === "delete" ? body.sections.find((section) => section.id === dialog.sectionId) : null;
  const removedChildren = deleteTarget ? descendantCount(body, deleteTarget.id) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-6xl my-4 shadow-lg border border-gray-100 flex flex-col max-h-[94vh]">
        <div className="border-b border-gray-100 px-4 sm:px-6 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center flex-shrink-0">
              {icon}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-gray-900 truncate">{docName}</p>
              <p className="text-[11px] text-gray-500">{typeLabel} · plantilla base v{body.templateVersion}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <select
              value={status}
              onChange={(event) => onStatusChange(event.target.value as DocumentStatus)}
              className="px-3 py-1.5 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <button type="button" onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer">
              <LuX className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3 border-b border-gray-100 bg-gray-50/70 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-gray-900">
                Personalización {stats.percent}% · {stats.pending} campos pendientes · {stats.sectionsPending} secciones por revisar
              </p>
              <p className="text-[10px] text-gray-500">
                Este porcentaje muestra cuántos datos de la plantilla siguen sin adaptar. No mide cumplimiento normativo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChange(applyKnownAutofill(body, context))}
              className="px-3 py-1.5 text-[11px] font-bold text-teal-800 bg-white border border-teal-200 rounded-xl cursor-pointer"
            >
              Completar datos conocidos
            </button>
          </div>
          <div className="flex gap-0.5" aria-hidden="true">
            {Array.from({ length: 20 }, (_, index) => (
              <span
                key={index}
                className={clsx(
                  "h-1.5 flex-1 rounded-full",
                  index < Math.round(stats.percent / 5) ? "bg-teal-600" : "bg-gray-200"
                )}
              />
            ))}
          </div>
          {outdated && (
            <p className="text-[11px] text-gray-600">
              Hay una versión más nueva de la plantilla base. Este documento conserva la versión {body.templateVersion} con la que fue creado.
            </p>
          )}
          {stats.instructionNotes > 0 && (
            <p className="text-[11px] text-gray-600">
              Las notas de elaboración se ven solo mientras editas. La exportación las omite.
            </p>
          )}
          {pending.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {pending.slice(0, 8).map((field, index) => (
                <button
                  key={`${field.sectionId}-${field.label}-${index}`}
                  type="button"
                  onClick={() => setActiveId(field.sectionId)}
                  className="shrink-0 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[10px] text-amber-900 cursor-pointer"
                >
                  {field.sectionTitle}: {field.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[280px_1fr]">
          <aside className="border-b md:border-b-0 md:border-r border-gray-100 overflow-y-auto max-h-52 md:max-h-none p-3 flex flex-col gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar sección"
              className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl"
            />
            {visibleSections.map((section) => {
              const count = sectionPlaceholderCount(section);
              const selected = section.id === active?.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveId(section.id)}
                  className={clsx(
                    "text-left rounded-xl border px-3 py-2 cursor-pointer",
                    section.level === 2 && "ml-3",
                    selected ? "border-teal-500 bg-teal-50" : "border-gray-200 bg-white hover:border-teal-200"
                  )}
                >
                  <span className="block text-[11px] font-bold text-gray-800">{section.title}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {section.optional && (
                      <span className="text-[9px] font-semibold text-gray-500 bg-gray-100 rounded px-1">Opcional</span>
                    )}
                    {count > 0 && (
                      <span className="text-[9px] font-semibold text-amber-800 bg-amber-50 rounded px-1">
                        {count} por completar
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </aside>

          <main className="overflow-y-auto p-4 sm:p-5">
            {active && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={active.title}
                    onChange={(event) => onChange(renameSection(body, active.id, event.target.value))}
                    className="flex-1 min-w-[180px] px-3 py-2 text-sm font-bold border border-gray-200 rounded-xl"
                  />
                  <button type="button" title="Subir" onClick={() => onChange(moveSection(body, active.id, -1))} className="p-2 rounded-lg border border-gray-200 cursor-pointer">
                    <LuArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" title="Bajar" onClick={() => onChange(moveSection(body, active.id, 1))} className="p-2 rounded-lg border border-gray-200 cursor-pointer">
                    <LuArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openFresh(addSubsection(body, active.id), new Set(body.sections.map((section) => section.id)))}
                    className="px-2.5 py-1.5 text-[11px] font-bold text-gray-700 border border-gray-200 rounded-lg cursor-pointer"
                  >
                    Subsección
                  </button>
                  {active.templateSectionId && template && (
                    <button
                      type="button"
                      onClick={() => setDialog({ kind: "reset", sectionId: active.id })}
                      className="p-2 rounded-lg border border-gray-200 text-teal-700 cursor-pointer"
                      title="Restablecer sección"
                    >
                      <LuRotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAcceptNormativeDelete(false);
                      setDialog({ kind: "delete", sectionId: active.id });
                    }}
                    className="p-2 rounded-lg border border-red-100 text-red-600 cursor-pointer"
                    title="Eliminar sección"
                  >
                    <LuTrash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {active.normative && active.normativeNote && (
                  <p className="text-[11px] text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
                    {active.normativeNote}
                  </p>
                )}

                {active.blocks.length === 0 && (
                  <p className="text-xs text-gray-500">Esta sección agrupa el contenido de sus subsecciones. Puedes agregar texto propio aquí.</p>
                )}

                {active.blocks.map((block) => (
                  <div key={block.id} className="border border-gray-200 rounded-2xl p-3">
                    <div className="flex justify-end gap-1 mb-2">
                      <button type="button" onClick={() => onChange(moveBlock(body, active.id, block.id, -1))} className="p-1 text-gray-400 cursor-pointer">
                        <LuArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onChange(moveBlock(body, active.id, block.id, 1))} className="p-1 text-gray-400 cursor-pointer">
                        <LuArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onChange(removeBlock(body, active.id, block.id))} className="p-1 text-red-400 cursor-pointer">
                        <LuTrash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {block.type === "instruction" && (
                      <div className="rounded-xl bg-gray-50 border border-dashed border-gray-300 px-3 py-2">
                        <p className="text-[10px] font-bold text-gray-500 mb-1">Nota de elaboración · no se exporta</p>
                        <p className="text-xs text-gray-600 whitespace-pre-line">{block.text}</p>
                        <button
                          type="button"
                          onClick={() => onChange(removeBlock(body, active.id, block.id))}
                          className="mt-2 text-[11px] font-bold text-gray-600 cursor-pointer"
                        >
                          Quitar nota
                        </button>
                      </div>
                    )}

                    {block.type === "p" && (
                      <>
                        <textarea
                          value={block.text ?? ""}
                          onChange={(event) => onChange(setParagraphText(body, active.id, block.id, event.target.value))}
                          rows={Math.min(12, Math.max(3, (block.text ?? "").split("\n").length + 1))}
                          className={clsx(
                            "w-full px-3 py-2 text-xs border rounded-xl resize-y",
                            findPlaceholders(block.text ?? "").length > 0 ? "border-amber-300 bg-amber-50/40" : "border-gray-200"
                          )}
                        />
                        <PlaceholderAssist
                          labels={findPlaceholders(block.text ?? "")}
                          context={context}
                          onUse={(label, value) =>
                            onChange(replacePlaceholderInBlock(body, active.id, block.id, label, value))
                          }
                        />
                      </>
                    )}

                    {block.type === "list" && (
                      <div className="flex flex-col gap-2">
                        {(block.items ?? []).map((item, itemIndex) => (
                          <div key={`${block.id}-${itemIndex}`}>
                            <div className="flex gap-2">
                              <textarea
                                value={item}
                                onChange={(event) =>
                                  onChange(setListItem(body, active.id, block.id, itemIndex, event.target.value))
                                }
                                rows={2}
                                className={clsx(
                                  "flex-1 px-3 py-2 text-xs border rounded-xl resize-y",
                                  findPlaceholders(item).length > 0 ? "border-amber-300 bg-amber-50/40" : "border-gray-200"
                                )}
                              />
                              <button
                                type="button"
                                onClick={() => onChange(removeListItem(body, active.id, block.id, itemIndex))}
                                className="p-2 text-red-400 cursor-pointer"
                              >
                                <LuTrash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <PlaceholderAssist
                              labels={findPlaceholders(item)}
                              context={context}
                              onUse={(label, value) =>
                                onChange(
                                  replacePlaceholderInBlock(body, active.id, block.id, label, value, { itemIndex })
                                )
                              }
                            />
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => onChange(addListItem(body, active.id, block.id))}
                          className="self-start text-[11px] font-bold text-teal-700 cursor-pointer"
                        >
                          Agregar ítem
                        </button>
                      </div>
                    )}

                    {block.type === "table" && (
                      <div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs border-collapse">
                            <tbody>
                              {(block.rows ?? []).map((row, rowIndex) => (
                                <tr key={`${block.id}-r${rowIndex}`}>
                                  {row.map((cell, columnIndex) => {
                                    const pendingCell = findPlaceholders(cell).length > 0;
                                    const headerCell = block.header && rowIndex === 0;
                                    return (
                                      <td key={`${block.id}-c${rowIndex}-${columnIndex}`} className="border border-gray-200 p-1 align-top">
                                        <textarea
                                          value={cell}
                                          onFocus={() => setFocusedCell({ blockId: block.id, row: rowIndex, column: columnIndex })}
                                          onChange={(event) =>
                                            onChange(
                                              setTableCell(body, active.id, block.id, rowIndex, columnIndex, event.target.value)
                                            )
                                          }
                                          rows={headerCell ? 2 : 3}
                                          className={clsx(
                                            "w-full min-w-[140px] px-2 py-1 text-[11px] rounded-lg border resize-y",
                                            headerCell && "font-bold",
                                            pendingCell ? "border-amber-300 bg-amber-50" : "border-transparent bg-white"
                                          )}
                                          title={pendingCell ? "Personalización requerida" : undefined}
                                        />
                                      </td>
                                    );
                                  })}
                                  <td className="p-1">
                                    <button
                                      type="button"
                                      onClick={() => onChange(removeTableRow(body, active.id, block.id, rowIndex))}
                                      className="p-1 text-red-400 cursor-pointer"
                                      title="Eliminar fila"
                                    >
                                      <LuTrash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {focusedCell?.blockId === block.id && block.rows?.[focusedCell.row]?.[focusedCell.column] && (
                          <PlaceholderAssist
                            labels={findPlaceholders(block.rows[focusedCell.row][focusedCell.column])}
                            context={context}
                            onUse={(label, value) =>
                              onChange(
                                replacePlaceholderInBlock(body, active.id, block.id, label, value, {
                                  row: focusedCell.row,
                                  column: focusedCell.column,
                                })
                              )
                            }
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => onChange(addTableRow(body, active.id, block.id))}
                          className="mt-2 text-[11px] font-bold text-teal-700 cursor-pointer"
                        >
                          Agregar fila
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => onChange(addBlock(body, active.id, "p"))} className="px-3 py-1.5 text-[11px] font-bold border border-gray-200 rounded-lg cursor-pointer">
                    Párrafo
                  </button>
                  <button type="button" onClick={() => onChange(addBlock(body, active.id, "list"))} className="px-3 py-1.5 text-[11px] font-bold border border-gray-200 rounded-lg cursor-pointer">
                    Listado
                  </button>
                  <button type="button" onClick={() => onChange(addBlock(body, active.id, "table"))} className="px-3 py-1.5 text-[11px] font-bold border border-gray-200 rounded-lg cursor-pointer">
                    Tabla
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>

        <div className="border-t border-gray-100 px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openFresh(addSection(body, active?.id ?? null), new Set(body.sections.map((section) => section.id)))}
              className="inline-flex items-center gap-1 px-3 py-2 text-[11px] font-bold text-gray-700 border border-gray-200 rounded-xl cursor-pointer"
            >
              <LuPlus className="w-3.5 h-3.5" />
              Sección
            </button>
            <button type="button" onClick={() => requestExport("print")} className="inline-flex items-center gap-1 px-3 py-2 text-[11px] font-bold text-gray-700 border border-gray-200 rounded-xl cursor-pointer">
              <LuPrinter className="w-3.5 h-3.5" />
              Imprimir
            </button>
            <button type="button" onClick={() => requestExport("download")} className="inline-flex items-center gap-1 px-3 py-2 text-[11px] font-bold text-gray-700 border border-gray-200 rounded-xl cursor-pointer">
              <LuDownload className="w-3.5 h-3.5" />
              Exportar
            </button>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold text-gray-500 hover:bg-gray-100 rounded-xl cursor-pointer">
              Cancelar
            </button>
            <button type="button" onClick={onSave} className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl cursor-pointer">
              Guardar documento
            </button>
          </div>
        </div>
      </div>

      {dialog?.kind === "delete" && deleteTarget && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-gray-100 shadow-lg">
            <h3 className="text-base font-bold text-gray-900">Eliminar sección</h3>
            <p className="text-xs text-gray-600 mt-2">
              Se eliminará «{deleteTarget.title}»
              {removedChildren > 0 ? ` y ${removedChildren} subsección(es)` : ""}. El resto del documento no cambia.
            </p>
            {deleteTarget.normative && (
              <div className="mt-3 text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p>{deleteTarget.normativeNote || "Esta sección suele ser exigida por el tipo de documento."}</p>
                <label className="mt-2 flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptNormativeDelete}
                    onChange={(event) => setAcceptNormativeDelete(event.target.checked)}
                    className="mt-0.5"
                  />
                  <span>Confirmo que no aplica a esta organización y quiero eliminarla de este documento.</span>
                </label>
              </div>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDialog(null)} className="px-4 py-2 text-xs font-semibold text-gray-500 cursor-pointer">
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleteTarget.normative && !acceptNormativeDelete}
                onClick={() => {
                  const next = removeSection(body, deleteTarget.id);
                  onChange(next);
                  setActiveId(next.sections[0]?.id ?? "");
                  setDialog(null);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 rounded-xl disabled:opacity-40 cursor-pointer"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {dialog?.kind === "reset" && template && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-gray-100 shadow-lg">
            <h3 className="text-base font-bold text-gray-900">Restablecer sección</h3>
            <p className="text-xs text-gray-600 mt-2">
              Esta sección volverá al texto de la plantilla base. Los cambios que hayas hecho en ella se perderán. Las demás secciones no se modifican.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDialog(null)} className="px-4 py-2 text-xs font-semibold text-gray-500 cursor-pointer">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(resetSectionFromTemplate(body, template, dialog.sectionId));
                  setDialog(null);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-teal-600 rounded-xl cursor-pointer"
              >
                Restablecer
              </button>
            </div>
          </div>
        </div>
      )}

      {dialog?.kind === "export" && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-gray-100 shadow-lg">
            <h3 className="text-base font-bold text-gray-900">Todavía hay campos por completar</h3>
            <p className="text-xs text-gray-600 mt-2">
              La exportación no incluye etiquetas ni notas de elaboración, pero sí conserva los marcadores que aún no reemplazaste. No lo uses como documento definitivo.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDialog(null)} className="px-4 py-2 text-xs font-semibold text-gray-500 cursor-pointer">
                Volver
              </button>
              <button
                type="button"
                onClick={() => {
                  exportDocument(dialog.mode);
                  setDialog(null);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-teal-600 rounded-xl cursor-pointer"
              >
                Exportar de todos modos
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
