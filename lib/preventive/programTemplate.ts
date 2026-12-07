import * as XLSX from "xlsx";
import { createThemedDataSheet, createThemedInstructionsSheet } from "@/lib/xlsx/lifeOnWorkbookTheme";

/** Official work-program template (sheets INSTRUCCIONES and PROGRAMA). */
export function downloadProgramTemplateXlsx(): void {
  const wb = XLSX.utils.book_new();

  // HOJA 1: INSTRUCCIONES
  const wsInstructions = createThemedInstructionsSheet({
    title: "PLANTILLA OFICIAL DE PROGRAMA DE TRABAJO EN GESTIÓN DE RIESGOS",
    subtitle: "Planificación anual de actividades, responsabilidades, cronogramas y metas de cumplimiento (DS 44 / Mutualidades).",
    legendNotes: [
      "La hoja 'INSTRUCCIONES' es informativa y no se importa a la plataforma.",
      "La hoja 'PROGRAMA' contiene las actividades y tareas que serán importadas.",
      "Los campos 'Centro de Trabajo', 'Área', 'Responsable' y 'Cargo Responsable' deben existir previamente en Estructura Organizacional.",
      "No inserte archivos como evidencias en el Excel; las evidencias se adjuntan directamente en LifeOn.",
    ],
    sections: [
      {
        title: "1. RELACIONES CON ESTRUCTURA ORGANIZACIONAL",
        items: [
          "Centro de Trabajo: Sede u obra física registrada en tu organización.",
          "Área: Departamento operativo donde se ejecuta la actividad.",
          "Responsable: Nombre del usuario registrado en LifeOn a cargo de reportar o ejecutar.",
          "Cargo Responsable: Cargo organizacional responsable del cumplimiento.",
          "Debe indicar al menos un Responsable o Cargo Responsable válido.",
        ],
      },
      {
        title: "2. CRONOGRAMA Y FORMATO DE FECHAS",
        items: [
          "Las fechas de Inicio y Término deben seguir el formato AAAA-MM-DD (ej: 2026-03-15).",
          "La Fecha de Término debe ser igual o posterior a la Fecha de Inicio.",
        ],
      },
      {
        title: "3. PERIODICIDAD Y ESTADOS ADMITIDOS",
        items: [
          "Periodicidades válidas: 'Una vez', 'Mensual', 'Bimestral', 'Trimestral', 'Semestral', 'Anual', 'Según necesidad'.",
          "Estados válidos: 'Pendiente', 'En curso', 'Cumplida', 'Atrasada'. Por defecto: 'Pendiente'.",
        ],
      },
    ],
  });

  // HOJA 2: PROGRAMA
  const wsPrograma = createThemedDataSheet({
    sheetTitle: "PROGRAMA DE TRABAJO",
    columns: [
      { header: "Código", key: "code", mandatory: false, width: 16 },
      { header: "Categoría", key: "category", mandatory: false, width: 26 },
      { header: "Actividad", key: "name", mandatory: true, width: 40 },
      { header: "Descripción", key: "description", mandatory: false, width: 45 },
      { header: "Objetivo", key: "objective", mandatory: false, width: 38 },
      { header: "Centro de Trabajo", key: "workCenter", mandatory: false, width: 32 },
      { header: "Área", key: "area", mandatory: false, width: 28 },
      { header: "Responsable", key: "responsible", mandatory: true, width: 30 },
      { header: "Cargo Responsable", key: "position", mandatory: true, width: 30 },
      { header: "Fecha Inicio", key: "startDate", mandatory: true, width: 18 },
      { header: "Fecha Término", key: "endDate", mandatory: true, width: 18 },
      { header: "Periodicidad", key: "periodicity", mandatory: true, width: 20 },
      { header: "Aplicabilidad", key: "applicability", mandatory: false, width: 20 },
      { header: "Estado", key: "status", mandatory: true, width: 18 },
      { header: "Porcentaje de Avance", key: "progress", mandatory: false, width: 22 },
      { header: "Observaciones", key: "observations", mandatory: false, width: 45 },
    ],
    data: [
      {
        code: "PLN-01",
        category: "Planificación y Gestión",
        name: "Elaboración y Aprobación del Programa Anual de Trabajo en Gestión de Riesgos",
        description: "Definición formal de objetivos, metas, recursos y cronograma para el período 2026",
        objective: "Establecer directrices estratégicas de SST según DS 44",
        workCenter: "Obra Edificio Santiago Centro",
        area: "Operaciones y Montaje",
        responsible: "Carlos Mendoza Riquelme",
        position: "Jefe de Terreno / Administrador de Obra",
        startDate: "2026-01-05",
        endDate: "2026-01-25",
        periodicity: "Anual",
        applicability: "Obligatoria",
        status: "Cumplida",
        progress: 100,
        observations: "Aprobado formalmente por Gerencia General",
      },
      {
        code: "RSK-01",
        category: "Gestión de Riesgos",
        name: "Revisión y Actualización Periódica de Matrices IPER",
        description: "Reevaluación de peligros, probabilidad, severidad y controles existentes",
        objective: "Mantener actualizada la identificación de peligros en todos los procesos",
        workCenter: "Obra Edificio Santiago Centro",
        area: "Operaciones y Montaje",
        responsible: "Carlos Mendoza Riquelme",
        position: "Experto en Prevención de Riesgos",
        startDate: "2026-02-01",
        endDate: "2026-03-15",
        periodicity: "Trimestral",
        applicability: "Obligatoria",
        status: "En curso",
        progress: 60,
        observations: "Matriz de Montaje revisada en terreno",
      },
    ],
  });

  XLSX.utils.book_append_sheet(wb, wsInstructions, "INSTRUCCIONES");
  XLSX.utils.book_append_sheet(wb, wsPrograma, "PROGRAMA");

  XLSX.writeFile(wb, "Plantilla_Programa_Trabajo_LifeOn.xlsx");
}
