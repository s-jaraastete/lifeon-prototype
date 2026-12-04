"use client";

import { useEffect, useState } from "react";
import CreateDocumentModal from "@/app/dashboard/components/technical-docs/CreateDocumentModal";
import DocumentsTable from "@/app/dashboard/components/technical-docs/DocumentsTable";
import DocumentWorkspace from "@/app/dashboard/components/technical-docs/DocumentWorkspace";
import { instantiateV2 } from "@/lib/technicalDocs/instantiate";
import { loadTemplateV2 } from "@/lib/technicalDocs/loadTemplateV2";
import type { DocumentType, StructuredDocumentV2, TechnicalDocument, TemplateV2File } from "@/types/technicalDocs";

export default function DevWorkspace() {
  const [state, setState] = useState<{ doc: TechnicalDocument; initial: StructuredDocumentV2; template: TemplateV2File } | null>(null);

  const view = typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("view");

  useEffect(() => {
    const type = (new URLSearchParams(window.location.search).get("type") ?? "RIOHS") as DocumentType;
    void loadTemplateV2(type).then((template) => {
      const initial = instantiateV2(template, { org: { organizationName: "Acme SpA" } });
      const now = new Date().toISOString();
      setState({
        template,
        initial,
        doc: { id: "dev", organizationId: "dev", documentType: type, name: "Documento de prueba", status: "Borrador", content: initial, createdAt: now, updatedAt: now },
      });
    });
  }, []);

  if (view === "list" && state) {
    const docs: TechnicalDocument[] = [
      { ...state.doc, id: "a", name: "RIOHS 2027", status: "Vigente" },
      { ...state.doc, id: "b", name: "PTS-001 Trabajo en altura", documentType: "PTS", status: "Borrador" },
      { ...state.doc, id: "c", name: "Plan de emergencia norte", documentType: "PlanEmergencia", status: "En Revisión" },
    ];
    const summaries = new Map(docs.map((d) => [d.id, { fieldsTotal: 7, fieldsPending: 3, percent: 57, nodes: 10, issues: 0 }]));
    const noop = () => undefined;
    return (
      <div className="min-h-screen bg-white p-6">
        <DocumentsTable documents={docs} summaries={summaries} onView={noop} onEdit={noop} onDownload={noop} onSend={noop} onDelete={noop} onStatus={noop} />
        <CreateDocumentModal open busy={false} error={null} onClose={noop} onCreate={noop} />
      </div>
    );
  }

  if (!state) return <p>Cargando…</p>;
  return (
    <DocumentWorkspace
      document={state.doc}
      initial={state.initial}
      template={state.template}
      typeLabel="Prueba"
      orgId="dev"
      autofill={{ organizationName: "Acme SpA" }}
      save={async (_id, updates) => {
        const w = window as unknown as { __saves?: unknown[] };
        (w.__saves ??= []).push(updates);
        return { ok: true, revision: 2 };
      }}
      reload={async () => null}
      onClose={() => undefined}
    />
  );
}
