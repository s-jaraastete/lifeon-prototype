"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GuardedSaveOutcome } from "@/lib/repositories/technicalDocumentsRepository";
import { clearDraft, readDraft, writeDraft, type DocumentDraft } from "@/lib/technicalDocs/draft";
import type { StructuredDocumentV2, TechnicalDocument } from "@/types/technicalDocs";

export type SaveStatus = "saved" | "dirty" | "saving" | "error" | "conflict";

const AUTOSAVE_DELAY_MS = 2000;
const DRAFT_DELAY_MS = 800;
const RETRY_DELAY_MS = 10000;
const HISTORY_LIMIT = 50;

interface Options {
  document: TechnicalDocument;
  /** Contenido v2 de partida (el documento puede venir de un formato anterior, convertido al abrir). */
  initial: StructuredDocumentV2;
  orgId: string;
  save: (
    docId: string,
    updates: Partial<TechnicalDocument>,
    options?: { force?: boolean }
  ) => Promise<GuardedSaveOutcome>;
  reload: (docId: string) => Promise<StructuredDocumentV2 | null>;
}

/**
 * Estado de trabajo de un documento abierto: edición, autoguardado, deshacer de estructura,
 * borrador de recuperación y conflicto entre pestañas. Cerrar nunca elimina el documento.
 */
export function useDocumentWorkspace({ document, initial, orgId, save, reload }: Options) {
  const docId = document.id;
  const [doc, setDoc] = useState<StructuredDocumentV2>(initial);
  const [name, setNameState] = useState(document.name);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [history, setHistory] = useState({ past: 0, future: 0 });
  const [draft, setDraft] = useState<DocumentDraft | null>(() => {
    if (typeof window === "undefined") return null;
    const found = readDraft(orgId, docId);
    if (!found) return null;
    // Un borrador más nuevo que lo guardado indica que la pestaña anterior se cerró sin guardar.
    const newer = new Date(found.savedAt).getTime() > new Date(document.updatedAt).getTime();
    return newer && JSON.stringify(found.content) !== JSON.stringify(initial) ? found : null;
  });

  const docRef = useRef(doc);
  const nameRef = useRef(name);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const queuedRef = useRef(false);
  const conflictRef = useRef(false);
  const pastRef = useRef<StructuredDocumentV2[]>([]);
  const futureRef = useRef<StructuredDocumentV2[]>([]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(save);
  const flushRef = useRef<(force?: boolean) => Promise<boolean>>(async () => true);
  const baseRevisionRef = useRef(document.revision ?? 1);
  useEffect(() => {
    saveRef.current = save;
    baseRevisionRef.current = document.revision ?? baseRevisionRef.current;
  }, [save, document.revision]);

  const syncHistory = () => setHistory({ past: pastRef.current.length, future: futureRef.current.length });

  const writeDraftNow = useCallback(() => {
    if (!dirtyRef.current) return;
    writeDraft(orgId, docId, {
      name: nameRef.current,
      content: docRef.current,
      baseRevision: baseRevisionRef.current,
      savedAt: new Date().toISOString(),
    });
  }, [orgId, docId]);

  const flush = useCallback(
    async (force = false): Promise<boolean> => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (!dirtyRef.current) return true;
      if (conflictRef.current && !force) return false;
      if (savingRef.current) {
        queuedRef.current = true;
        return false;
      }
      savingRef.current = true;
      setStatus("saving");
      const snapshot = docRef.current;
      const snapshotName = nameRef.current;
      let outcome: GuardedSaveOutcome;
      try {
        outcome = await saveRef.current(docId, { name: snapshotName, content: snapshot }, { force });
      } catch {
        outcome = { ok: false, conflict: false };
      }
      savingRef.current = false;
      if (outcome.ok) {
        conflictRef.current = false;
        setLastSavedAt(Date.now());
        if (docRef.current === snapshot && nameRef.current === snapshotName) {
          dirtyRef.current = false;
          clearDraft(orgId, docId);
          setStatus("saved");
        } else {
          setStatus("dirty");
          saveTimer.current = setTimeout(() => void flushRef.current(), AUTOSAVE_DELAY_MS);
        }
        return true;
      }
      if (outcome.conflict) {
        conflictRef.current = true;
        writeDraftNow();
        setStatus("conflict");
        return false;
      }
      writeDraftNow();
      setStatus("error");
      saveTimer.current = setTimeout(() => void flushRef.current(), RETRY_DELAY_MS);
      return false;
    },
    [docId, orgId, writeDraftNow]
  );
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    if (!conflictRef.current) setStatus((current) => (current === "saving" ? current : "dirty"));
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(writeDraftNow, DRAFT_DELAY_MS);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (!conflictRef.current) saveTimer.current = setTimeout(() => void flushRef.current(), AUTOSAVE_DELAY_MS);
  }, [writeDraftNow]);

  /** Aplica un cambio al documento. Los cambios de estructura entran a la pila de deshacer. */
  const change = useCallback(
    (updater: (current: StructuredDocumentV2) => StructuredDocumentV2, options: { structural?: boolean } = {}) => {
      const next = updater(docRef.current);
      if (next === docRef.current) return;
      if (options.structural) {
        pastRef.current = [...pastRef.current, docRef.current].slice(-HISTORY_LIMIT);
        futureRef.current = [];
        syncHistory();
      }
      docRef.current = next;
      setDoc(next);
      markDirty();
    },
    [markDirty]
  );

  const undo = useCallback(() => {
    const previous = pastRef.current[pastRef.current.length - 1];
    if (!previous) return;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [...futureRef.current, docRef.current];
    docRef.current = previous;
    setDoc(previous);
    syncHistory();
    markDirty();
  }, [markDirty]);

  const redo = useCallback(() => {
    const next = futureRef.current[futureRef.current.length - 1];
    if (!next) return;
    futureRef.current = futureRef.current.slice(0, -1);
    pastRef.current = [...pastRef.current, docRef.current];
    docRef.current = next;
    setDoc(next);
    syncHistory();
    markDirty();
  }, [markDirty]);

  const setName = useCallback(
    (value: string) => {
      nameRef.current = value;
      setNameState(value);
      markDirty();
    },
    [markDirty]
  );

  const resolveConflict = useCallback(
    async (choice: "overwrite" | "reload") => {
      if (choice === "overwrite") {
        conflictRef.current = false;
        return flush(true);
      }
      const fresh = await reload(docId);
      if (!fresh) return false;
      conflictRef.current = false;
      dirtyRef.current = false;
      pastRef.current = [];
      futureRef.current = [];
      docRef.current = fresh;
      setDoc(fresh);
      syncHistory();
      clearDraft(orgId, docId);
      setStatus("saved");
      return true;
    },
    [docId, flush, orgId, reload]
  );

  // Un borrador obsoleto o idéntico a lo guardado no sirve: se limpia al abrir.
  useEffect(() => {
    if (!draft) clearDraft(orgId, docId);
    // Solo al abrir el documento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, docId]);

  const restoreDraft = useCallback(() => {
    if (!draft) return;
    nameRef.current = draft.name;
    setNameState(draft.name);
    change(() => draft.content, { structural: true });
    setDraft(null);
  }, [change, draft]);

  const discardDraft = useCallback(() => {
    clearDraft(orgId, docId);
    setDraft(null);
  }, [orgId, docId]);

  // Guardar al ocultar la pestaña y avisar al cerrarla con cambios pendientes.
  useEffect(() => {
    const onHide = () => {
      if (window.document.visibilityState === "hidden") {
        writeDraftNow();
        void flush();
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      writeDraftNow();
      event.preventDefault();
    };
    window.document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [flush, writeDraftNow]);

  // Al cerrar el espacio de trabajo se intenta guardar lo pendiente; el borrador local cubre un fallo.
  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (draftTimer.current) clearTimeout(draftTimer.current);
      writeDraftNow();
      void flush();
    },
    [flush, writeDraftNow]
  );

  return useMemo(
    () => ({
      doc,
      name,
      setName,
      change,
      undo,
      redo,
      canUndo: history.past > 0,
      canRedo: history.future > 0,
      status,
      lastSavedAt,
      flush,
      resolveConflict,
      draft,
      restoreDraft,
      discardDraft,
      isDirty: () => dirtyRef.current,
    }),
    [doc, name, setName, change, undo, redo, history, status, lastSavedAt, flush, resolveConflict, draft, restoreDraft, discardDraft]
  );
}
