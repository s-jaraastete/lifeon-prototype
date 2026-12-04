"use client";

import clsx from "clsx";
import { useCallback, useMemo, useState } from "react";
import { LuBookOpen, LuDownload, LuPlus, LuSearch, LuX } from "react-icons/lu";
import Modal, { ModalActionButtons, ModalBody, ModalTitle } from "@/components/reusable/Modal";
import Toast from "@/components/reusable/Toast";
import { DOCUMENT_TYPE_DEFINITIONS, useTechnicalDocs } from "@/hooks/useTechnicalDocs";
import { useLifeOnPreferences } from "@/hooks/useLifeOnPreferences";
import { useOrganizationLegalData } from "@/hooks/useOrganizationLegalData";
import { useOrgStructure } from "@/hooks/useOrgStructure";
import { useUsers } from "@/hooks/useUsers";
import { getActiveUser } from "@/lib/auth/authService";
import { assignDocumentDelivery } from "@/lib/repositories/documentDeliveriesRepository";
import { isStructuredV2Content } from "@/lib/technicalDocs/documentModel";
import { instantiateV2 } from "@/lib/technicalDocs/instantiate";
import { toV2 } from "@/lib/technicalDocs/legacy";
import { loadTemplateV2 } from "@/lib/technicalDocs/loadTemplateV2";
import { listPending, summarize } from "@/lib/technicalDocs/progress";
import type { OrgAutofill } from "@/lib/technicalDocs/variables";
import type {
  DocumentStatus,
  DocumentSummary,
  DocumentType,
  StructuredDocumentV2,
  TechnicalDocument,
  TemplateV2File,
} from "@/types/technicalDocs";
import ActionButton from "./technical-docs/ActionButton";
import CreateDocumentModal, { type CreateDocumentInput } from "./technical-docs/CreateDocumentModal";
import DocumentWorkspace from "./technical-docs/DocumentWorkspace";
import DocumentsTable from "./technical-docs/DocumentsTable";
import { printTechnicalDocument } from "./technical-docs/printDocument";
import { STATUS_STYLES, TYPE_STYLES } from "./technical-docs/typeStyles";

type StatusTab = "all" | DocumentStatus;

const TABS: { value: StatusTab; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "Vigente", label: "Vigentes" },
  { value: "En Revisión", label: "En revisión" },
  { value: "Borrador", label: "Borradores" },
  { value: "Archivado", label: "Archivados" },
];

interface OpenWorkspace {
  document: TechnicalDocument;
  initial: StructuredDocumentV2;
  template: TemplateV2File | null;
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export default function TechnicalDocsView() {
  const { documents, createDocument, saveDocument, reloadDocument, deleteDocument, saveError, clearSaveError } = useTechnicalDocs();
  const { currentUser, preferences } = useLifeOnPreferences();
  const orgId = currentUser?.orgId || "org_demo";
  const { workCenters } = useOrgStructure();
  const { users } = useUsers();
  const legal = useOrganizationLegalData(orgId);

  const [tab, setTab] = useState<StatusTab>("all");
  const [typeFilter, setTypeFilter] = useState<DocumentType | "all">("all");
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<OpenWorkspace | null>(null);
  const [detailDoc, setDetailDoc] = useState<TechnicalDocument | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TechnicalDocument | null>(null);
  const [blocker, setBlocker] = useState<{ doc: TechnicalDocument; pending: number } | null>(null);
  const [sendDoc, setSendDoc] = useState<TechnicalDocument | null>(null);
  const [sendSelected, setSendSelected] = useState<Set<string>>(new Set());
  const [sendBusy, setSendBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const autofill = useMemo<OrgAutofill>(
    () => ({
      organizationName: currentUser?.orgName?.trim() || undefined,
      legalName: legal.legalName ?? undefined,
      rut: legal.rut ?? undefined,
      workCenters: workCenters
        .filter((center) => center.status !== "Inactivo")
        .map((center) => ({ name: center.name, address: center.address })),
    }),
    [currentUser?.orgName, legal.legalName, legal.rut, workCenters]
  );

  const activeWorkers = useMemo(() => users.filter((u) => u.status === "Activo"), [users]);

  const summaries = useMemo(() => {
    const map = new Map<string, DocumentSummary | null>();
    for (const doc of documents) {
      map.set(doc.id, isStructuredV2Content(doc.content) ? doc.summary ?? summarize(doc.content) : null);
    }
    return map;
  }, [documents]);

  const counts = useMemo(
    () => ({
      total: documents.length,
      vigente: documents.filter((d) => d.status === "Vigente").length,
      review: documents.filter((d) => d.status === "En Revisión").length,
      draft: documents.filter((d) => d.status === "Borrador").length,
    }),
    [documents]
  );

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return documents.filter(
      (d) =>
        (tab === "all" || d.status === tab) &&
        (typeFilter === "all" || d.documentType === typeFilter) &&
        (!q || normalize(d.name).includes(q))
    );
  }, [documents, tab, typeFilter, query]);

  const typeLabel = (type: DocumentType) => DOCUMENT_TYPE_DEFINITIONS.find((d) => d.type === type)?.label ?? type;

  const toEditable = useCallback((doc: TechnicalDocument): StructuredDocumentV2 => {
    const sections = DOCUMENT_TYPE_DEFINITIONS.find((d) => d.type === doc.documentType)?.sections ?? [];
    return toV2(doc.content, doc.documentType, sections);
  }, []);

  const openWorkspace = useCallback(
    async (doc: TechnicalDocument, initial?: StructuredDocumentV2) => {
      let template: TemplateV2File | null = null;
      try {
        template = await loadTemplateV2(doc.documentType);
      } catch {
        template = null;
      }
      setWorkspace({ document: doc, initial: initial ?? toEditable(doc), template });
    },
    [toEditable]
  );

  const handleCreate = async (input: CreateDocumentInput) => {
    setCreateBusy(true);
    setCreateError(null);
    try {
      const template = await loadTemplateV2(input.type);
      const content = instantiateV2(template, { version: input.version, mode: input.mode, org: autofill });
      const doc = createDocument(input.type, input.name, undefined, content);
      setCreateOpen(false);
      setWorkspace({ document: doc, initial: content, template });
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "No se pudo preparar la plantilla.");
    } finally {
      setCreateBusy(false);
    }
  };

  const handleStatus = async (doc: TechnicalDocument, status: DocumentStatus) => {
    if (status === "Vigente") {
      const pending = listPending(toEditable(doc)).length;
      if (pending > 0) {
        setBlocker({ doc, pending });
        return;
      }
    }
    const result = await saveDocument(doc.id, { status });
    setToast(
      result.ok
        ? `Estado actualizado: ${status}`
        : result.conflict
          ? "El documento cambió en otra sesión. Ábrelo para ver la versión más reciente."
          : "No se pudo actualizar el estado."
    );
  };

  const handleConfirmSend = async () => {
    if (!sendDoc || sendSelected.size === 0) return;
    setSendBusy(true);
    const activeOrgId = getActiveUser().orgId;
    let errors = 0;
    for (const memberId of sendSelected) {
      const result = await assignDocumentDelivery({
        organizationId: activeOrgId,
        sourceType: "technical_document",
        sourceId: sendDoc.id,
        assigneeMemberId: memberId,
      });
      if (result.error) errors += 1;
    }
    setSendBusy(false);
    setSendDoc(null);
    setToast(errors > 0 ? `Envío completado con ${errors} error(es). Verifica permisos.` : "Documento enviado a los trabajadores seleccionados.");
  };

  const handleDownload = (doc: TechnicalDocument) => {
    try {
      printTechnicalDocument(toEditable(doc), doc.name, typeLabel(doc.documentType), { status: doc.status, logoUrl: preferences.organizationLogo });
    } catch (error) {
      setToast(error instanceof Error ? error.message : "No se pudo preparar la impresión.");
    }
  };

  const handleExportList = () => {
    const rows = [
      ["Documento", "Tipo", "Versión", "Estado", "Última actualización"],
      ...visible.map((d) => [
        d.name,
        typeLabel(d.documentType),
        isStructuredV2Content(d.content) ? d.content.meta.version ?? "" : "",
        d.status,
        new Date(d.updatedAt).toLocaleDateString("es-CL"),
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: "documentacion-tecnica.csv" });
    link.click();
    URL.revokeObjectURL(url);
  };

  const kpis: { label: string; value: number; hint: string }[] = [
    { label: "Total", value: counts.total, hint: "Documentos registrados" },
    { label: "Vigentes", value: counts.vigente, hint: "Aprobados y vigentes" },
    { label: "En revisión", value: counts.review, hint: "Esperando revisión" },
    { label: "Borradores", value: counts.draft, hint: "En elaboración" },
  ];

  return (
    <div className="flex flex-col gap-4 font-[family-name:var(--font-poppins)]">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-gray-100 text-gray-600">
            <LuBookOpen className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">Documentación Técnica</h1>
            <p className="text-xs text-gray-500 sm:text-sm">Administra los documentos técnicos de SST de tu organización.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <ActionButton tone="outline" icon={<LuDownload />} onClick={handleExportList} disabled={visible.length === 0}>
            Exportar
          </ActionButton>
          <ActionButton icon={<LuPlus />} onClick={() => setCreateOpen(true)}>
            Agregar Documento
          </ActionButton>
        </div>
      </section>

      {saveError && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          <span>{saveError}</span>
          <button type="button" onClick={clearSaveError} aria-label="Cerrar aviso">
            <LuX className="size-4" />
          </button>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-gray-500">{kpi.label}</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{kpi.value}</p>
            <p className="text-[11px] text-gray-500">{kpi.hint}</p>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs">
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-3">
          <div className="relative w-full sm:w-72">
            <LuSearch className="pointer-events-none absolute left-3 top-3 size-4 text-gray-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar documento"
              aria-label="Buscar documento"
              className="h-10 w-full rounded-lg border border-gray-300 pl-9 pr-3 text-sm outline-none focus:border-secondary"
            />
          </div>
          <div role="tablist" aria-label="Estado" className="flex gap-1 overflow-x-auto">
            {TABS.map((item) => (
              <button
                key={item.value}
                role="tab"
                type="button"
                aria-selected={tab === item.value}
                onClick={() => setTab(item.value)}
                className={clsx(
                  "shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
                  tab === item.value ? "bg-secondary-50 text-secondary-800" : "text-gray-500 hover:bg-gray-100"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value as DocumentType | "all")}
            aria-label="Tipo de documento"
            className="ml-auto h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-secondary"
          >
            <option value="all">Todos los tipos</option>
            {DOCUMENT_TYPE_DEFINITIONS.map((def) => (
              <option key={def.type} value={def.type}>
                {def.label}
              </option>
            ))}
          </select>
        </div>

        {visible.length === 0 ? (
          <div className="p-16 text-center">
            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-gray-100 text-gray-500">
              <LuBookOpen className="size-7" />
            </div>
            <h2 className="mb-1 text-sm font-bold text-gray-900">{documents.length === 0 ? "Aún no hay documentos" : "Sin resultados"}</h2>
            <p className="mx-auto mb-4 max-w-sm text-xs text-gray-500">
              {documents.length === 0
                ? "Crea tu primer documento técnico a partir de las plantillas de LifeOn."
                : "Prueba con otro filtro o con otra búsqueda."}
            </p>
            {documents.length === 0 && (
              <ActionButton icon={<LuPlus />} onClick={() => setCreateOpen(true)}>
                Agregar Documento
              </ActionButton>
            )}
          </div>
        ) : (
          <DocumentsTable
            documents={visible}
            summaries={summaries}
            onView={setDetailDoc}
            onEdit={(doc) => void openWorkspace(doc)}
            onDownload={handleDownload}
            onSend={(doc) => {
              setSendDoc(doc);
              setSendSelected(new Set());
            }}
            onDelete={setDeleteTarget}
            onStatus={(doc, status) => void handleStatus(doc, status)}
          />
        )}
      </section>

      <CreateDocumentModal
        key={createOpen ? "open" : "closed"}
        open={createOpen}
        busy={createBusy}
        error={createError}
        onClose={() => setCreateOpen(false)}
        onCreate={(input) => void handleCreate(input)}
      />

      {workspace && (
        <DocumentWorkspace
          key={workspace.document.id}
          document={workspace.document}
          initial={workspace.initial}
          template={workspace.template}
          typeLabel={typeLabel(workspace.document.documentType)}
          orgId={orgId}
          autofill={autofill}
          save={saveDocument}
          reload={async (id) => {
            const fresh = await reloadDocument(id);
            return fresh ? toEditable(fresh) : null;
          }}
          onClose={() => setWorkspace(null)}
        />
      )}

      <Modal open={Boolean(detailDoc)} onClose={() => setDetailDoc(null)} size="xs">
        <ModalTitle>Detalle del documento</ModalTitle>
        <ModalBody>
          {detailDoc && (
            <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-gray-500">Nombre</dt>
              <dd className="font-semibold text-gray-900">{detailDoc.name}</dd>
              <dt className="text-gray-500">Tipo</dt>
              <dd>
                <span className={clsx("rounded-full border px-2.5 py-0.5 text-[11px] font-bold", TYPE_STYLES[detailDoc.documentType].chip)}>
                  {typeLabel(detailDoc.documentType)}
                </span>
              </dd>
              <dt className="text-gray-500">Estado</dt>
              <dd>
                <span className={clsx("rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", STATUS_STYLES[detailDoc.status])}>
                  {detailDoc.status}
                </span>
              </dd>
              <dt className="text-gray-500">Avance</dt>
              <dd>
                {summaries.get(detailDoc.id)
                  ? `${summaries.get(detailDoc.id)!.percent}% · ${summaries.get(detailDoc.id)!.fieldsPending} campos pendientes`
                  : "Formato anterior: se actualiza al editar"}
              </dd>
              {summaries.get(detailDoc.id)?.issues ? (
                <>
                  <dt className="text-gray-500">Por revisar</dt>
                  <dd>{summaries.get(detailDoc.id)!.issues} punto(s) marcados en la plantilla</dd>
                </>
              ) : null}
              <dt className="text-gray-500">Creado</dt>
              <dd>{new Date(detailDoc.createdAt).toLocaleDateString("es-CL")}</dd>
              <dt className="text-gray-500">Actualizado</dt>
              <dd>{new Date(detailDoc.updatedAt).toLocaleString("es-CL")}</dd>
            </dl>
          )}
        </ModalBody>
        <ModalActionButtons>
          <ActionButton
            tone="outline"
            onClick={() => {
              const doc = detailDoc;
              setDetailDoc(null);
              if (doc) void openWorkspace(doc);
            }}
          >
            Editar
          </ActionButton>
          <ActionButton onClick={() => setDetailDoc(null)}>Cerrar</ActionButton>
        </ModalActionButtons>
      </Modal>

      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} size="xs">
        <ModalTitle>Eliminar documento</ModalTitle>
        <ModalBody>
          Se eliminará «{deleteTarget?.name}». Esta acción no se puede deshacer.
        </ModalBody>
        <ModalActionButtons>
          <ActionButton tone="outline" onClick={() => setDeleteTarget(null)}>
            Cancelar
          </ActionButton>
          <ActionButton
            tone="danger"
            onClick={() => {
              if (deleteTarget) deleteDocument(deleteTarget.id);
              setDeleteTarget(null);
            }}
          >
            Eliminar
          </ActionButton>
        </ModalActionButtons>
      </Modal>

      <Modal open={Boolean(blocker)} onClose={() => setBlocker(null)} size="xs">
        <ModalTitle>Faltan datos para marcarlo como vigente</ModalTitle>
        <ModalBody>
          «{blocker?.doc.name}» todavía tiene {blocker?.pending} campo(s) por completar. Complétalos desde el editor y vuelve a intentarlo.
        </ModalBody>
        <ModalActionButtons>
          <ActionButton tone="outline" onClick={() => setBlocker(null)}>
            Cerrar
          </ActionButton>
          <ActionButton
            onClick={() => {
              const doc = blocker?.doc;
              setBlocker(null);
              if (doc) void openWorkspace(doc);
            }}
          >
            Abrir el documento
          </ActionButton>
        </ModalActionButtons>
      </Modal>

      <Modal open={Boolean(sendDoc)} onClose={() => setSendDoc(null)} size="xs">
        <ModalTitle>Enviar documento a trabajadores</ModalTitle>
        <ModalBody>
          <p className="mb-3 text-xs text-gray-600">{sendDoc?.name}</p>
          <div className="max-h-72 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-100">
            {activeWorkers.map((u) => (
              <label key={u.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 text-xs hover:bg-gray-50">
                <input
                  type="checkbox"
                  checked={sendSelected.has(u.id)}
                  onChange={(event) =>
                    setSendSelected((prev) => {
                      const next = new Set(prev);
                      if (event.target.checked) next.add(u.id);
                      else next.delete(u.id);
                      return next;
                    })
                  }
                />
                <span className="font-semibold text-gray-900">
                  {u.firstName} {u.lastName}
                </span>
                <span className="text-gray-500">{u.email}</span>
              </label>
            ))}
          </div>
        </ModalBody>
        <ModalActionButtons>
          <ActionButton tone="outline" onClick={() => setSendDoc(null)}>
            Cancelar
          </ActionButton>
          <ActionButton loading={sendBusy} disabled={sendSelected.size === 0} onClick={() => void handleConfirmSend()}>
            Enviar a {sendSelected.size} trabajador(es)
          </ActionButton>
        </ModalActionButtons>
      </Modal>

      <Toast open={Boolean(toast)} onClose={() => setToast(null)} duration={4000}>
        <p className="text-sm text-gray-800">{toast}</p>
      </Toast>
    </div>
  );
}
