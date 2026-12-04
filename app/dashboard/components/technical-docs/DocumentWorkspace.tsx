"use client";

import type { Editor } from "@tiptap/react";
import clsx from "clsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LuArrowLeft, LuCheck, LuCloudOff, LuLoader, LuPanelLeft, LuPanelRight, LuTriangleAlert } from "react-icons/lu";
import Modal, { ModalActionButtons, ModalBody, ModalTitle } from "@/components/reusable/Modal";
import { useDocumentSignatures } from "@/hooks/useDocumentSignatures";
import { useDocumentWorkspace } from "@/hooks/useDocumentWorkspace";
import { useLifeOnPreferences } from "@/hooks/useLifeOnPreferences";
import type { GuardedSaveOutcome } from "@/lib/repositories/technicalDocumentsRepository";
import { postGenerateTechnicalDocument } from "@/lib/ai/aprVirtualClient";
import { appendRich, richFromAiText } from "@/lib/technicalDocs/aiText";
import { guidanceFor } from "@/lib/technicalDocs/guidance";
import { originalBody, templateNodeFor } from "@/lib/technicalDocs/instantiate";
import { articleBeforeInsertion, computeLabels, parseArticleNumber, proposeArticleLabel } from "@/lib/technicalDocs/numbering";
import { listPending, pendingByNode as countPendingByNode, summarize } from "@/lib/technicalDocs/progress";
import { isRichEmpty, replaceNodeWithText } from "@/lib/technicalDocs/richText";
import { KIND_LABELS, type Zone } from "@/lib/technicalDocs/schema";
import { addNode, allNodes, findNode, moveBy, removeNode, setBody, setExcluded, updateNode } from "@/lib/technicalDocs/tree";
import { autofillVariables, setVariable, variablesUsed, type OrgAutofill } from "@/lib/technicalDocs/variables";
import { canObserve, canReopen, isLocked, signErrorMessage, signStep } from "@/lib/technicalDocs/workflow";
import type {
  DocNode,
  DocNodeKind,
  RichDoc,
  StructuredDocumentV2,
  TechnicalDocument,
  TemplateV2File,
} from "@/types/technicalDocs";
import ActionButton from "./ActionButton";
import AiNodeModal, { type AiNodeState } from "./AiNodeModal";
import AssistPanel from "./AssistPanel";
import DocumentCanvas from "./DocumentCanvas";
import EditorToolbar from "./EditorToolbar";
import FieldPopover, { type FieldEditTarget } from "./FieldPopover";
import type { NodeActions } from "./NodeBlock";
import NodeEditor from "./NodeEditor";
import OutlinePanel from "./OutlinePanel";
import DocumentPreview from "./DocumentPreview";
import ObserveDocumentModal from "./ObserveDocumentModal";
import { printTechnicalDocument } from "./printDocument";
import SignDocumentModal from "./SignDocumentModal";
import { STATUS_STYLES } from "./typeStyles";

interface DocumentWorkspaceProps {
  document: TechnicalDocument;
  initial: StructuredDocumentV2;
  template: TemplateV2File | null;
  typeLabel: string;
  orgId: string;
  autofill: OrgAutofill;
  save: (docId: string, updates: Partial<TechnicalDocument>, options?: { force?: boolean }) => Promise<GuardedSaveOutcome>;
  reload: (docId: string) => Promise<StructuredDocumentV2 | null>;
  onClose: () => void;
  /** El estado cambió por una firma, observación o nueva edición: el padre recarga el documento. */
  onWorkflowChange: (message: string) => void;
}

interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel: string;
  run: () => void;
}

interface ActiveFieldEdit {
  target: FieldEditTarget;
  apply: (value: string) => void;
}

const STATUS_TEXT: Record<string, string> = {
  saved: "Guardado",
  dirty: "Cambios sin guardar",
  saving: "Guardando…",
  error: "No se pudo guardar. Reintentando…",
  conflict: "Conflicto de edición",
};

function zoneOf(doc: StructuredDocumentV2, id: string | null): Zone {
  if (!id) return "body";
  return findNode(doc, id)?.zone ?? "body";
}

export default function DocumentWorkspace({
  document,
  initial,
  template,
  typeLabel,
  orgId,
  autofill,
  save,
  reload,
  onClose,
  onWorkflowChange,
}: DocumentWorkspaceProps) {
  const ws = useDocumentWorkspace({ document, initial, orgId, save, reload });
  const { preferences } = useLifeOnPreferences();
  const flow = useDocumentSignatures(document.id, orgId);
  const locked = isLocked(document.status);
  const step = signStep(document.status);
  const canSignStep = Boolean(step && flow.roles[step.permission]);
  const printExtras = { status: document.status, logoUrl: preferences.organizationLogo, signatures: flow.workflow.signatures };
  const [signOpen, setSignOpen] = useState(false);
  const [observeOpen, setObserveOpen] = useState(false);
  const [flowError, setFlowError] = useState<string | null>(null);
  const { doc, change } = ws;

  const [activeId, setActiveId] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [fieldEdit, setFieldEdit] = useState<ActiveFieldEdit | null>(null);
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // Lo que está en revisión o vigente se lee como documento final: no se edita.
  const [previewing, setPreviewing] = useState(locked);
  const [ai, setAi] = useState<AiNodeState | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // --- derivados del documento
  const labels = useMemo(() => computeLabels(doc), [doc]);
  const pending = useMemo(() => listPending(doc), [doc]);
  const pendingByNode = useMemo(() => countPendingByNode(doc), [doc]);
  const summary = useMemo(() => summarize(doc), [doc]);
  const uses = useMemo(() => variablesUsed(doc), [doc]);
  const nodesById = useMemo(() => new Map(allNodes(doc).map((n) => [n.id, n])), [doc]);
  const resolve = useCallback((key: string) => doc.variables[key]?.value ?? "", [doc.variables]);
  const variableValues = useMemo(
    () => Object.fromEntries(Object.entries(doc.variables).map(([key, v]) => [key, v.value])),
    [doc.variables]
  );
  const variableInfo = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(doc.variables).map(([key, v]) => [key, { label: v.label, options: v.options, uses: uses.get(key) ?? 0 }])
      ),
    [doc.variables, uses]
  );
  const guidance = useMemo(() => guidanceFor(doc, activeId), [doc, activeId]);
  const canAutofill = Boolean(autofill.organizationName || autofill.legalName || autofill.rut || autofill.workCenters?.length);

  const docRef = useRef(doc);
  const usesRef = useRef(uses);
  useEffect(() => {
    docRef.current = doc;
    usesRef.current = uses;
  }, [doc, uses]);

  // --- navegación
  const goTo = useCallback((id: string) => {
    setActiveId(id);
    setLeftOpen(false);
    setRightOpen(false);
    requestAnimationFrame(() => {
      globalThis.document.getElementById(`node-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, []);

  // --- acciones sobre nodos (estables: leen el documento vía `change`)
  const actions = useMemo<NodeActions>(() => {
    const insert = (kind: DocNodeKind, parentId: string | null, zone: Zone, index: number | undefined, referenceId: string) => {
      let createdId: string | null = null;
      change(
        (current) => {
          const result = addNode(current, { kind, parentId, zone, index });
          if (!result.ok) {
            setMessage(result.error);
            return current;
          }
          createdId = result.id ?? null;
          if (kind === "article" && current.templateId === "RIOHS" && result.id) {
            const label = proposeArticleLabel(current, articleBeforeInsertion(current, referenceId));
            return updateNode(result.doc, result.id, {
              label,
              meta: { number: parseArticleNumber(label) ?? undefined, bis: /bis|ter|quáter|quinquies/i.test(label) },
            });
          }
          return result.doc;
        },
        { structural: true }
      );
      if (createdId) goTo(createdId);
    };
    return {
      activate: (id) => setActiveId(id),
      addChild: (parentId, kind) => {
        const zone = zoneOf(docRef.current, parentId);
        insert(kind, parentId, zone, undefined, parentId);
      },
      addAfter: (id, kind) => {
        const loc = findNode(docRef.current, id);
        if (!loc) return;
        insert(kind, loc.parent?.id ?? null, loc.zone, loc.index + 1, id);
      },
      move: (id, delta) =>
        change(
          (current) => {
            const result = moveBy(current, id, delta);
            return result.ok ? result.doc : current;
          },
          { structural: true }
        ),
      toggleExclude: (id) =>
        change((current) => setExcluded(current, id, !findNode(current, id)?.node.excluded), { structural: true }),
      reset: (id) =>
        setConfirm({
          title: "Restablecer texto original",
          message: "El contenido de esta parte volverá al texto de la plantilla. Los cambios que hiciste en ella se perderán (puedes deshacerlo desde el botón de estructura).",
          confirmLabel: "Restablecer",
          run: () =>
            change(
              (current) => {
                const node = findNode(current, id)?.node;
                const ref = node?.templateRef?.nodeId;
                const body = ref && template ? originalBody(template, ref) : null;
                if (!node || !ref || !body) return current;
                const original = templateNodeFor(template!, ref);
                return updateNode(setBody(current, id, body), id, { title: original?.title ?? node.title, excluded: false });
              },
              { structural: true }
            ),
        }),
      remove: (id) =>
        setConfirm({
          title: "Eliminar elemento",
          message: "Se eliminará esta parte con todo su contenido. Solo se pueden eliminar las partes que agregaste tú; las de la plantilla se excluyen.",
          confirmLabel: "Eliminar",
          run: () => {
            change(
              (current) => {
                const result = removeNode(current, id);
                return result.ok ? result.doc : current;
              },
              { structural: true }
            );
            setActiveId((currentId) => (currentId === id ? null : currentId));
          },
        }),
      rename: (id, patch) => change((current) => updateNode(current, id, patch)),
      fieldClick: ({ nodeId, path, node, rect }) => {
        if (node.type === "variable") {
          const key = String(node.attrs?.key ?? "");
          const variable = docRef.current.variables[key];
          setFieldEdit({
            target: {
              type: "variable",
              kind: node.attrs?.kind as FieldEditTarget["kind"],
              hint: String(node.attrs?.fallback ?? ""),
              text: String(node.attrs?.fallback ?? ""),
              options: variable?.options,
              variableKey: key,
              variableLabel: variable?.label,
              uses: usesRef.current.get(key),
              currentValue: variable?.value ?? "",
              rect,
            },
            apply: (value) => change((current) => setVariable(current, key, value)),
          });
          return;
        }
        setFieldEdit({
          target: {
            type: "field",
            kind: node.attrs?.kind as FieldEditTarget["kind"],
            hint: String(node.attrs?.hint ?? ""),
            text: String(node.attrs?.text ?? ""),
            options: (node.attrs?.options as string[] | undefined) ?? undefined,
            rect,
          },
          apply: (value) =>
            change((current) => {
              const target = findNode(current, nodeId)?.node;
              return target ? setBody(current, nodeId, replaceNodeWithText(target.body, path, value)) : current;
            }),
        });
      },
    };
    // `change` es estable; el resto se lee por refs para no recrear las acciones en cada edición.
  }, [change, goTo, template]);

  const onEditField = useCallback((target: FieldEditTarget, apply: (value: string) => void) => {
    setFieldEdit({
      target,
      apply: (value) => {
        if (target.type === "variable" && target.variableKey) change((current) => setVariable(current, target.variableKey!, value));
        else apply(value);
      },
    });
  }, [change]);

  const renderEditor = useCallback(
    (node: DocNode) => (
      <NodeEditor
        key={node.id}
        body={node.body}
        variableValues={variableValues}
        variableLabels={variableInfo}
        onChange={(body: RichDoc) => change((current) => setBody(current, node.id, body))}
        onReady={setEditor}
        onEditField={onEditField}
      />
    ),
    [change, onEditField, variableInfo, variableValues]
  );

  const addRoot = useCallback(
    (zone: Zone, kind: DocNodeKind) => {
      let createdId: string | null = null;
      change(
        (current) => {
          const result = addNode(current, { kind, parentId: null, zone });
          if (!result.ok) {
            setMessage(result.error);
            return current;
          }
          createdId = result.id ?? null;
          return result.doc;
        },
        { structural: true }
      );
      if (createdId) goTo(createdId);
    },
    [change, goTo]
  );

  const askAi = useCallback(async () => {
    const node = activeId ? nodesById.get(activeId) : undefined;
    if (!node) {
      setMessage("Selecciona primero la parte del documento que quieres redactar.");
      return;
    }
    if (node.kind === "cover" || node.kind === "record" || node.kind === "changelog" || node.kind === "approval") {
      setMessage("APR Virtual redacta textos; esta parte es un formulario de la plantilla.");
      return;
    }
    const heading = [labels.get(node.id) ?? node.label, node.title].filter(Boolean).join(" ") || KIND_LABELS[node.kind];
    const base = { nodeId: node.id, heading, hasExistingText: !isRichEmpty(node.body) };
    setAi({ ...base, status: "loading" });
    try {
      const result = await postGenerateTechnicalDocument({
        documentType: typeLabel,
        documentName: ws.name,
        sections: [{ key: node.id, label: heading, placeholder: guidance?.summary }],
      });
      setAi({ ...base, status: "ready", text: result.sections[node.id] ?? "", disclaimer: result.disclaimer });
    } catch (error) {
      setAi({ ...base, status: "error", error: error instanceof Error ? error.message : "No se pudo generar la propuesta." });
    }
  }, [activeId, guidance, labels, nodesById, typeLabel, ws.name]);

  const applyAi = useCallback(
    (mode: "replace" | "append") => {
      if (!ai?.text) return;
      const extra = richFromAiText(ai.text);
      change(
        (current) => {
          const node = findNode(current, ai.nodeId)?.node;
          if (!node) return current;
          return setBody(current, ai.nodeId, mode === "append" ? appendRich(node.body, extra) : extra);
        },
        { structural: true }
      );
      setAi(null);
    },
    [ai, change]
  );

  const handleClose = useCallback(async () => {
    const saved = await ws.flush();
    if (saved || !ws.isDirty()) onClose();
    else setConfirm({
      title: "No se pudo guardar",
      message: "Tus cambios siguen guardados como borrador en este navegador. Puedes volver al documento y reintentar, o salir y recuperarlos la próxima vez que lo abras.",
      confirmLabel: "Salir de todos modos",
      run: onClose,
    });
  }, [onClose, ws]);

  const startSigning = useCallback(async () => {
    if (step && !canSignStep) {
      const roleName = { elaborar: "Elaborador", revisar: "Revisor", aprobar: "Aprobador" }[step.permission];
      setMessage(`Para firmar esta etapa necesitas el permiso de ${roleName} en Documentación técnica. Un Administrador lo asigna en Usuarios.`);
      return;
    }
    if (step?.role === "elaborado") {
      if (pending.length > 0) {
        const n = pending.length;
        setMessage(`Completa ${n === 1 ? "el campo pendiente" : `los ${n} campos pendientes`} antes de enviar a revisión.`);
        return;
      }
      if (!(await ws.flush()) && ws.isDirty()) {
        setMessage("No se pudieron guardar los últimos cambios. Reintenta antes de firmar.");
        return;
      }
    }
    setFlowError(null);
    setSignOpen(true);
  }, [canSignStep, pending.length, step, ws]);

  const submitSignature = useCallback(
    async (method: "pin" | "password", secret: string) => {
      const result = await flow.sign.mutateAsync({ method, secret });
      if (!result.ok) {
        setFlowError(signErrorMessage(result.error, { remaining: result.remaining, lockedUntil: result.lockedUntil }));
        return;
      }
      setSignOpen(false);
      onWorkflowChange(result.status === "Vigente" ? "Documento aprobado: ahora está VIGENTE." : `Documento firmado. Estado: ${result.status}.`);
    },
    [flow.sign, onWorkflowChange]
  );

  const submitObservation = useCallback(
    async (text: string) => {
      const result = await flow.observe.mutateAsync(text);
      if (!result.ok) {
        setFlowError(signErrorMessage(result.error));
        return;
      }
      setObserveOpen(false);
      onWorkflowChange("Documento devuelto al elaborador con tu observación.");
    },
    [flow.observe, onWorkflowChange]
  );

  const askReopen = useCallback(() => {
    setConfirm({
      title: "Crear nueva edición",
      message: "El documento vuelve a borrador para editarlo y sus firmas actuales se anulan. Deberá firmarse de nuevo para quedar vigente.",
      confirmLabel: "Crear nueva edición",
      run: () =>
        void flow.reopen.mutateAsync().then((result) =>
          result.ok ? onWorkflowChange("Nueva edición creada: el documento está en borrador.") : setMessage(signErrorMessage(result.error))
        ),
    });
  }, [flow.reopen, onWorkflowChange]);

  const statusIcon =
    ws.status === "saving" ? (
      <LuLoader className="size-3.5 animate-spin" />
    ) : ws.status === "saved" ? (
      <LuCheck className="size-3.5" />
    ) : (
      <LuCloudOff className="size-3.5" />
    );

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#EDF7F5] font-[family-name:var(--font-poppins)]">
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-gray-200 bg-white px-4 py-2">
        <button
          type="button"
          onClick={() => void handleClose()}
          aria-label="Volver al listado"
          className="flex size-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100"
        >
          <LuArrowLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <input
            value={ws.name}
            onChange={(event) => ws.setName(event.target.value)}
            readOnly={locked}
            aria-label="Nombre del documento"
            className="w-full truncate rounded-md border border-transparent bg-transparent px-1 text-base font-semibold text-gray-900 outline-none hover:border-gray-300 focus:border-secondary"
          />
          <p className="flex items-center gap-2 px-1 text-[11px] text-gray-500">
            {typeLabel}
            <span className={clsx("rounded-full border px-2 py-px text-[10px] font-semibold", STATUS_STYLES[document.status])}>{document.status}</span>
          </p>
        </div>
        <span
          role="status"
          className={clsx(
            "flex items-center gap-1.5 text-xs",
            ws.status === "saved" ? "text-emerald-700" : ws.status === "error" || ws.status === "conflict" ? "text-red-700" : "text-gray-500"
          )}
        >
          {statusIcon}
          {STATUS_TEXT[ws.status]}
        </span>
        <button
          type="button"
          onClick={() => setLeftOpen((v) => !v)}
          aria-label="Mostrar estructura"
          className="flex size-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 lg:hidden"
        >
          <LuPanelLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => setRightOpen((v) => !v)}
          aria-label="Mostrar ayuda"
          className="flex size-9 items-center justify-center rounded-lg border border-gray-300 text-gray-700 xl:hidden"
        >
          <LuPanelRight className="size-4" />
        </button>
        {!locked && (
          <ActionButton
            tone="outline"
            size="sm"
            onClick={() => {
              setActiveId(null);
              setPreviewing((value) => !value);
            }}
          >
            {previewing ? "Volver a editar" : "Vista previa"}
          </ActionButton>
        )}
        <ActionButton
          tone="outline"
          size="sm"
          onClick={() => {
            try {
              printTechnicalDocument(doc, ws.name, typeLabel, printExtras);
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "No se pudo preparar la impresión.");
            }
          }}
        >
          Descargar PDF
        </ActionButton>
        {!locked && (
          <ActionButton
            tone={canSignStep ? "outline" : "primary"}
            size="sm"
            onClick={() => void ws.flush()}
            disabled={ws.status === "saving" || ws.status === "saved"}
          >
            Guardar borrador
          </ActionButton>
        )}
        {canObserve(document.status, flow.roles) && (
          <ActionButton
            tone="outline"
            size="sm"
            onClick={() => {
              setFlowError(null);
              setObserveOpen(true);
            }}
          >
            Observar
          </ActionButton>
        )}
        {canReopen(document.status, flow.roles) && (
          <ActionButton tone="outline" size="sm" onClick={askReopen}>
            Crear nueva edición
          </ActionButton>
        )}
        {step && (
          <ActionButton size="sm" onClick={() => void startSigning()}>
            {step.action}
          </ActionButton>
        )}
      </header>

      {document.status === "Observado" && flow.workflow.observation && (
        <div role="alert" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <span className="font-semibold">Observación de la revisión:</span> {flow.workflow.observation}
        </div>
      )}
      {locked && (
        <div role="status" className="border-b border-gray-200 bg-white px-4 py-1.5 text-xs text-gray-600">
          {document.status === "Vigente"
            ? "Documento vigente: se muestra tal como quedó firmado. Para modificarlo, crea una nueva edición."
            : `Documento ${document.status.toLowerCase()}: se muestra tal como fue enviado y no se puede editar.`}
        </div>
      )}

      {ws.draft && !locked && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <span>Encontramos cambios que no alcanzaron a guardarse la última vez que abriste este documento.</span>
          <span className="flex gap-3 font-semibold">
            <button type="button" onClick={ws.restoreDraft} className="underline">Recuperar</button>
            <button type="button" onClick={ws.discardDraft} className="underline">Descartar</button>
          </span>
        </div>
      )}
      {ws.status === "conflict" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-900">
          <span className="flex items-center gap-1.5">
            <LuTriangleAlert className="size-4" /> Otra persona o pestaña guardó este documento mientras lo editabas.
          </span>
          <span className="flex gap-3 font-semibold">
            <button type="button" onClick={() => void ws.resolveConflict("reload")} className="underline">Cargar la versión guardada</button>
            <button type="button" onClick={() => void ws.resolveConflict("overwrite")} className="underline">Sobrescribir con mi versión</button>
          </span>
        </div>
      )}
      {message && (
        <div role="status" className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-1.5 text-xs text-gray-700">
          {message}
          <button type="button" onClick={() => setMessage(null)} className="font-semibold underline">Cerrar</button>
        </div>
      )}

      {!previewing && (
      <EditorToolbar
        editor={editor}
        onUndoStructure={ws.undo}
        onRedoStructure={ws.redo}
        canUndoStructure={ws.canUndo}
        canRedoStructure={ws.canRedo}
      />
      )}

      <div className="relative flex min-h-0 flex-1">
        {!previewing && <aside
          className={clsx(
            "w-72 shrink-0 border-r border-gray-200 bg-white",
            "max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-20 max-lg:shadow-xl",
            leftOpen ? "max-lg:block" : "max-lg:hidden"
          )}
        >
          <OutlinePanel doc={doc} labels={labels} activeId={activeId} pendingByNode={pendingByNode} onSelect={goTo} onAddRoot={addRoot} />
        </aside>}

        <main ref={scrollRef} className="min-w-0 flex-1 overflow-y-auto px-3 py-6 sm:px-6">
          {previewing ? (
            <DocumentPreview scrollRef={scrollRef} doc={doc} name={ws.name} typeLabel={typeLabel} {...printExtras} />
          ) : (
            <DocumentCanvas
              doc={doc}
              labels={labels}
              activeId={activeId}
              pendingByNode={pendingByNode}
              resolve={resolve}
              actions={actions}
              renderEditor={renderEditor}
            />
          )}
        </main>

        {!previewing && <aside
          className={clsx(
            "w-80 shrink-0 overflow-y-auto border-l border-gray-200 bg-[#EDF7F5] p-3",
            "max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-20 max-xl:bg-white max-xl:shadow-xl",
            rightOpen ? "max-xl:block" : "max-xl:hidden"
          )}
        >
          <AssistPanel
            summary={summary}
            pending={pending}
            nodesById={nodesById}
            labels={labels}
            variableUses={uses}
            variables={doc.variables}
            guidance={guidance}
            onSetVariable={(key, value) => change((current) => setVariable(current, key, value))}
            onAutofill={() => change((current) => autofillVariables(current, autofill))}
            canAutofill={canAutofill}
            onSelect={goTo}
            onAskAi={() => void askAi()}
          />
        </aside>}
      </div>

      {signOpen && (
        <SignDocumentModal
          open
          step={step}
          documentName={ws.name}
          hasPin={flow.hasPin}
          busy={flow.sign.isPending}
          error={flowError}
          onClose={() => setSignOpen(false)}
          onSubmit={(method, secret) => void submitSignature(method, secret)}
        />
      )}
      {observeOpen && (
        <ObserveDocumentModal
          open
          busy={flow.observe.isPending}
          error={flowError}
          onClose={() => setObserveOpen(false)}
          onSubmit={(text) => void submitObservation(text)}
        />
      )}
      <AiNodeModal state={ai} onClose={() => setAi(null)} onRetry={() => void askAi()} onApply={applyAi} />

      {fieldEdit && (
        <FieldPopover
          target={fieldEdit.target}
          onCancel={() => setFieldEdit(null)}
          onApply={(value) => {
            fieldEdit.apply(value);
            setFieldEdit(null);
          }}
        />
      )}

      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} size="xs">
        <ModalTitle>{confirm?.title}</ModalTitle>
        <ModalBody>{confirm?.message}</ModalBody>
        <ModalActionButtons>
          <ActionButton tone="outline" onClick={() => setConfirm(null)}>
            Cancelar
          </ActionButton>
          <ActionButton
            onClick={() => {
              confirm?.run();
              setConfirm(null);
            }}
          >
            {confirm?.confirmLabel}
          </ActionButton>
        </ModalActionButtons>
      </Modal>
    </div>
  );
}
