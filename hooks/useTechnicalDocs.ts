"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  TechnicalDocument,
  TechnicalDocumentContent,
  DocumentType,
  DocumentTypeDefinition,
  TechnicalDocsStorageData,
} from "@/types/technicalDocs";
import { useLifeOnPreferences } from "./useLifeOnPreferences";
import { getScopedStorageKey } from "@/lib/auth/authService";
import {
  deleteTechnicalDocument,
  fetchTechnicalDocuments,
  fetchTechnicalDocumentById,
  fetchTechnicalDocumentRevision,
  saveTechnicalDocumentGuarded,
  upsertTechnicalDocument,
  type GuardedSaveOutcome,
} from "@/lib/repositories/technicalDocumentsRepository";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { getSupabaseAuthUserId } from "@/lib/auth/lifeonAuth";

export const TECHNICAL_DOCS_STORAGE_KEY = "lifeon_technical_docs";
export const TECH_DOCS_CHANGE_EVENT = "lifeon-technical-docs-change";

export const DOCUMENT_TYPE_DEFINITIONS: DocumentTypeDefinition[] = [
  {
    type: "RIOHS",
    label: "Reglamento Interno (RIOHS)",
    description: "Reglamento Interno de Orden, Higiene y Seguridad de la organización.",
    colorClass: "red",
    sections: [
      { key: "identificacion", label: "Identificación del Empleador", required: true, multiline: true, rows: 3, placeholder: "Razón social, RUT, dirección, representante legal..." },
      { key: "objetivo", label: "Objetivo del Reglamento", required: true, multiline: true, rows: 3, placeholder: "Describir el propósito del reglamento..." },
      { key: "disposiciones", label: "Disposiciones Generales", required: true, multiline: true, rows: 5, placeholder: "Normas generales de comportamiento y convivencia..." },
      { key: "obligaciones_empleador", label: "Obligaciones del Empleador", required: true, multiline: true, rows: 5, placeholder: "Listado de obligaciones del empleador en materia de higiene y seguridad..." },
      { key: "obligaciones_trabajador", label: "Obligaciones del Trabajador", required: true, multiline: true, rows: 5, placeholder: "Listado de obligaciones y responsabilidades del trabajador..." },
      { key: "prohibiciones", label: "Prohibiciones", required: false, multiline: true, rows: 4, placeholder: "Conductas y acciones prohibidas en el lugar de trabajo..." },
      { key: "orden", label: "Normas de Orden Interno", required: false, multiline: true, rows: 4, placeholder: "Horarios, uso de instalaciones, procedimientos internos..." },
      { key: "higiene", label: "Normas de Higiene", required: false, multiline: true, rows: 4, placeholder: "Requisitos de higiene personal y del entorno de trabajo..." },
      { key: "seguridad", label: "Normas de Seguridad", required: false, multiline: true, rows: 5, placeholder: "Uso de EPP, procedimientos de seguridad, señalética..." },
      { key: "sanciones", label: "Sanciones y Procedimiento de Reclamación", required: false, multiline: true, rows: 4, placeholder: "Escala de sanciones y proceso para presentar reclamaciones..." },
      { key: "firma", label: "Vigencia y Firmas", required: false, multiline: false, placeholder: "Fecha de vigencia y responsable de aprobación..." },
    ],
  },
  {
    type: "PTS",
    label: "Procedimiento de Trabajo Seguro",
    description: "Define de forma estructurada cómo ejecutar una tarea de manera segura.",
    colorClass: "blue",
    sections: [
      { key: "nombre", label: "Nombre del Procedimiento", required: true, multiline: false, placeholder: "Ej: PTS-001 Trabajo en Altura con Arnés" },
      { key: "objetivo", label: "Objetivo", required: true, multiline: true, rows: 3, placeholder: "Describir el propósito del procedimiento y qué se pretende lograr..." },
      { key: "alcance", label: "Alcance", required: true, multiline: true, rows: 2, placeholder: "Áreas, procesos o trabajadores a los que aplica este procedimiento..." },
      { key: "responsables", label: "Responsables", required: true, multiline: true, rows: 3, placeholder: "Cargos o personas responsables de ejecutar y supervisar este procedimiento..." },
      { key: "definiciones", label: "Definiciones y Abreviaciones", required: false, multiline: true, rows: 3, placeholder: "Términos técnicos relevantes utilizados en este procedimiento..." },
      { key: "epp", label: "Elementos de Protección Personal (EPP)", required: true, multiline: true, rows: 4, placeholder: "Lista de EPP requerido para ejecutar la tarea de forma segura..." },
      { key: "riesgos", label: "Riesgos Asociados", required: true, multiline: true, rows: 4, placeholder: "Identificar los principales riesgos involucrados en la actividad..." },
      { key: "controles", label: "Medidas Preventivas y Controles", required: true, multiline: true, rows: 5, placeholder: "Controles de ingeniería, administrativos y EPP para cada riesgo identificado..." },
      { key: "secuencia", label: "Secuencia de Trabajo (Paso a Paso)", required: true, multiline: true, rows: 8, placeholder: "Paso 1: ...\nPaso 2: ...\nPaso 3: ..." },
      { key: "emergencias", label: "Procedimiento ante Emergencias", required: false, multiline: true, rows: 3, placeholder: "Acciones a tomar en caso de accidente o emergencia durante la ejecución..." },
      { key: "registros", label: "Registros y Control", required: false, multiline: true, rows: 2, placeholder: "Formularios, listas de asistencia u otros registros asociados..." },
    ],
  },
  {
    type: "Instructivo",
    label: "Instructivo de Trabajo Seguro",
    description: "Guía práctica para la ejecución segura de una tarea específica.",
    colorClass: "teal",
    sections: [
      { key: "nombre", label: "Nombre del Instructivo", required: true, multiline: false, placeholder: "Ej: ITS-001 Uso correcto de amoladora angular" },
      { key: "objetivo", label: "Objetivo", required: true, multiline: true, rows: 2, placeholder: "Propósito del instructivo..." },
      { key: "aplicacion", label: "Campo de Aplicación", required: true, multiline: true, rows: 2, placeholder: "Trabajadores, equipos o situaciones donde aplica..." },
      { key: "epp", label: "EPP Requerido", required: true, multiline: true, rows: 3, placeholder: "Lista de elementos de protección personal necesarios..." },
      { key: "pasos", label: "Pasos de Trabajo Seguro", required: true, multiline: true, rows: 8, placeholder: "1. ...\n2. ...\n3. ..." },
      { key: "prohibiciones", label: "Prohibiciones Específicas", required: false, multiline: true, rows: 3, placeholder: "Acciones que no se deben realizar durante esta tarea..." },
      { key: "emergencias", label: "Ante Emergencias", required: false, multiline: true, rows: 2, placeholder: "Qué hacer si ocurre un incidente..." },
    ],
  },
  {
    type: "PlanEmergencia",
    label: "Plan de Emergencia",
    description: "Organiza responsabilidades y acciones frente a situaciones de emergencia.",
    colorClass: "orange",
    sections: [
      { key: "objetivo", label: "Objetivo del Plan", required: true, multiline: true, rows: 3, placeholder: "Propósito y alcance del plan de emergencias..." },
      { key: "alcance", label: "Alcance", required: true, multiline: true, rows: 2, placeholder: "Faenas, instalaciones y personal cubierto por este plan..." },
      { key: "organizacion", label: "Organización de Emergencias", required: true, multiline: true, rows: 4, placeholder: "Estructura del comité o brigada de emergencias..." },
      { key: "roles", label: "Roles y Responsabilidades", required: true, multiline: true, rows: 5, placeholder: "Jefe de Emergencia: ...\nBrigadistas: ...\nTrabajadores: ..." },
      { key: "tipos", label: "Tipos de Emergencia Contemplados", required: true, multiline: true, rows: 4, placeholder: "Incendio, sismo, derrame, accidente grave..." },
      { key: "evacuacion", label: "Procedimiento de Evacuación", required: true, multiline: true, rows: 5, placeholder: "Señal de alarma → Vías de evacuación → Punto de encuentro..." },
      { key: "punto_encuentro", label: "Punto de Encuentro", required: true, multiline: false, placeholder: "Ubicación del punto de encuentro designado..." },
      { key: "comunicaciones", label: "Comunicaciones", required: true, multiline: true, rows: 3, placeholder: "Números de emergencia, protocolo de notificación..." },
      { key: "brigadas", label: "Brigadas y Equipos", required: false, multiline: true, rows: 4, placeholder: "Brigada de primeros auxilios, brigada contra incendios..." },
      { key: "simulacros", label: "Simulacros", required: false, multiline: true, rows: 2, placeholder: "Frecuencia y registro de simulacros planificados..." },
    ],
  },
  {
    type: "PoliticaSST",
    label: "Política de SST",
    description: "Declaración formal de la organización sobre Seguridad y Salud en el Trabajo.",
    colorClass: "purple",
    sections: [
      { key: "declaracion", label: "Declaración de la Alta Dirección", required: true, multiline: true, rows: 6, placeholder: "La organización [nombre] se compromete a...\n\nNuestra política reconoce que la seguridad y salud de nuestros trabajadores es un valor fundamental..." },
      { key: "compromisos", label: "Compromisos", required: true, multiline: true, rows: 6, placeholder: "1. Prevenir lesiones y enfermedades laborales.\n2. Cumplir con la legislación vigente.\n3. Proporcionar recursos suficientes.\n4. Mejorar continuamente..." },
      { key: "objetivos", label: "Objetivos Generales de SST", required: false, multiline: true, rows: 4, placeholder: "Reducir accidentabilidad, mejorar condiciones de trabajo..." },
      { key: "difusion", label: "Difusión y Revisión", required: false, multiline: true, rows: 2, placeholder: "Esta política será comunicada a todos los trabajadores y revisada anualmente..." },
      { key: "firma", label: "Firma y Fecha", required: true, multiline: false, placeholder: "Nombre del Gerente / Director / Responsable — Fecha de emisión" },
    ],
  },
];

export function useTechnicalDocs() {
  const { currentUser } = useLifeOnPreferences();
  const [documents, setDocuments] = useState<TechnicalDocument[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Fuente síncrona de verdad para las mutaciones: evita cierres obsoletos entre guardados consecutivos.
  const documentsRef = useRef<TechnicalDocument[]>([]);
  // Se incrementa en cada mutación local; una carga remota anterior a ella no puede pisar el estado.
  const mutationRef = useRef(0);

  const orgId = currentUser?.orgId || "org_demo";
  const storageKey = useMemo(() => getScopedStorageKey(TECHNICAL_DOCS_STORAGE_KEY, orgId), [orgId]);

  const commit = useCallback(
    (next: TechnicalDocument[]) => {
      documentsRef.current = next;
      setDocuments(next);
      try {
        if (typeof window !== "undefined") {
          const data: TechnicalDocsStorageData = { documents: next, lastUpdated: new Date().toISOString() };
          window.localStorage.setItem(storageKey, JSON.stringify(data));
        }
      } catch {
        // shortcut: cuota de localStorage excedida se ignora (Supabase es la fuente de verdad); se reemplaza con el borrador de recuperación de la etapa 3.
      }
    },
    [storageKey]
  );

  const loadDocs = useCallback(() => {
    let local: TechnicalDocument[] = [];
    try {
      const stored = typeof window !== "undefined" ? window.localStorage.getItem(storageKey) : null;
      if (stored) {
        const parsed: TechnicalDocsStorageData = JSON.parse(stored);
        local = parsed.documents || [];
      }
    } catch {
      local = [];
    }
    documentsRef.current = local;
    setDocuments(local);

    if (isSupabaseConfigured()) {
      const versionAtStart = mutationRef.current;
      void fetchTechnicalDocuments(orgId).then((cloudDocs) => {
        if (cloudDocs.length === 0 || mutationRef.current !== versionAtStart) return;
        commit(cloudDocs);
      });
    }

    setIsLoaded(true);
  }, [storageKey, orgId, commit]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  // Solo señales externas (cierre de sesión, reinicio de cuenta de prueba). El hook ya no se emite a sí mismo.
  useEffect(() => {
    const handler = () => loadDocs();
    window.addEventListener(TECH_DOCS_CHANGE_EVENT, handler);
    return () => window.removeEventListener(TECH_DOCS_CHANGE_EVENT, handler);
  }, [loadDocs]);

  const syncDocument = useCallback(
    async (doc: TechnicalDocument, isNew: boolean) => {
      if (!isSupabaseConfigured()) return;
      // created_by solo se envía al crear; en actualizaciones queda intacto en la base.
      const authId = isNew ? await getSupabaseAuthUserId() : undefined;
      const ok = await upsertTechnicalDocument(orgId, doc, authId);
      if (!ok) {
        setSaveError(
          "No se pudo guardar el documento en el servidor. Tus cambios siguen en este navegador; revisa tu conexión y tus permisos e inténtalo de nuevo."
        );
      }
    },
    [orgId]
  );

  const createDocument = useCallback(
    (documentType: DocumentType, name: string, createdBy?: string, content: TechnicalDocumentContent = {}) => {
      const now = new Date().toISOString();
      const newDoc: TechnicalDocument = {
        id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        organizationId: orgId,
        documentType,
        name,
        status: "Borrador",
        content,
        createdBy,
        createdAt: now,
        updatedAt: now,
      };
      mutationRef.current += 1;
      commit([...documentsRef.current, newDoc]);
      void syncDocument(newDoc, true);
      return newDoc;
    },
    [commit, syncDocument, orgId]
  );

  const updateDocument = useCallback(
    (docId: string, updates: Partial<TechnicalDocument>) => {
      const current = documentsRef.current.find((d) => d.id === docId);
      if (!current) return;
      const updatedDoc: TechnicalDocument = { ...current, ...updates, updatedAt: new Date().toISOString() };
      mutationRef.current += 1;
      commit(documentsRef.current.map((d) => (d.id === docId ? updatedDoc : d)));
      void syncDocument(updatedDoc, false);
    },
    [commit, syncDocument]
  );

  /**
   * Guardado del espacio de trabajo: control de revisión, sin disparar la sincronización masiva.
   * `force` toma la revisión actual del servidor (el usuario decidió sobrescribir tras un conflicto).
   */
  const saveDocument = useCallback(
    async (
      docId: string,
      updates: Partial<TechnicalDocument>,
      options: { force?: boolean } = {}
    ): Promise<GuardedSaveOutcome> => {
      const current = documentsRef.current.find((d) => d.id === docId);
      if (!current) return { ok: false, conflict: false };
      const candidate: TechnicalDocument = { ...current, ...updates, updatedAt: new Date().toISOString() };
      let expected = current.revision ?? 1;
      if (options.force && isSupabaseConfigured()) {
        expected = (await fetchTechnicalDocumentRevision(orgId, docId)) ?? expected;
      }
      const outcome = isSupabaseConfigured()
        ? await saveTechnicalDocumentGuarded(orgId, candidate, expected)
        : ({ ok: true, revision: expected + 1 } as GuardedSaveOutcome);
      if (outcome.ok) {
        const saved: TechnicalDocument = {
          ...candidate,
          revision: outcome.revision,
          ...(outcome.summary ? { summary: outcome.summary } : {}),
        };
        mutationRef.current += 1;
        commit(documentsRef.current.map((d) => (d.id === docId ? saved : d)));
      }
      return outcome;
    },
    [commit, orgId]
  );

  /** Trae la versión del servidor (tras un conflicto) y la deja como estado local. */
  const reloadDocument = useCallback(
    async (docId: string): Promise<TechnicalDocument | null> => {
      const fresh = await fetchTechnicalDocumentById(orgId, docId);
      if (!fresh) return null;
      mutationRef.current += 1;
      commit(documentsRef.current.map((d) => (d.id === docId ? fresh : d)));
      return fresh;
    },
    [commit, orgId]
  );

  const deleteDocument = useCallback(
    (docId: string) => {
      mutationRef.current += 1;
      commit(documentsRef.current.filter((d) => d.id !== docId));
      if (isSupabaseConfigured()) {
        void deleteTechnicalDocument(orgId, docId).then((ok) => {
          if (!ok) setSaveError("No se pudo eliminar el documento en el servidor. Verifica tus permisos.");
        });
      }
    },
    [commit, orgId]
  );

  const clearSaveError = useCallback(() => setSaveError(null), []);

  const getTypeDefinition = useCallback((type: DocumentType) => {
    return DOCUMENT_TYPE_DEFINITIONS.find((d) => d.type === type);
  }, []);

  const totalDocsCount = documents.length;
  const draftCount = useMemo(() => documents.filter((d) => d.status === "Borrador").length, [documents]);
  const vigentCount = useMemo(() => documents.filter((d) => d.status === "Vigente").length, [documents]);

  return {
    documents,
    isLoaded,
    saveError,
    clearSaveError,
    createDocument,
    updateDocument,
    saveDocument,
    reloadDocument,
    deleteDocument,
    getTypeDefinition,
    documentTypeDefinitions: DOCUMENT_TYPE_DEFINITIONS,
    totalDocsCount,
    draftCount,
    vigentCount,
  };
}
