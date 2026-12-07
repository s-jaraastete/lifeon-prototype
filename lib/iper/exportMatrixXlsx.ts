import * as XLSX from "xlsx";
import type { IperMatrixItem } from "@/app/dashboard/components/IperMatrixView";
import type { IperEvaluationRow } from "@/app/dashboard/components/IperMatrixDetailView";
import { createThemedDataSheet } from "@/lib/xlsx/lifeOnWorkbookTheme";

/**
 * Descarga la matriz con las mismas columnas de la plantilla de importación,
 * para que el archivo pueda volver a importarse.
 */
export function downloadIperMatrixXlsx(matrix: IperMatrixItem, statusLabel: string, versionLabel: string): void {
  const rows: IperEvaluationRow[] = matrix.evaluations ?? [];
  const sheet = createThemedDataSheet({
    sheetTitle: "MATRIZ IPER",
    metadata: [
      { label: "Nombre de la Matriz", value: matrix.name || matrix.title || "", mandatory: true },
      { label: "Centro de Trabajo", value: matrix.workCenter || "", mandatory: false },
      { label: "Área", value: matrix.areaName || "", mandatory: false },
      { label: "Proceso", value: matrix.processName || "", mandatory: false },
      { label: "Código", value: matrix.code, mandatory: false },
      { label: "Estado", value: `${statusLabel} (${versionLabel})`, mandatory: false },
      { label: "Responsable", value: matrix.responsible || "", mandatory: false },
    ],
    columns: [
      { header: "Centro de Trabajo", key: "workCenter", mandatory: true, width: 26 },
      { header: "Área", key: "area", mandatory: true, width: 22 },
      { header: "Proceso", key: "process", mandatory: true, width: 26 },
      { header: "Tarea", key: "task", mandatory: true, width: 38 },
      { header: "Cargo", key: "cargo", mandatory: true, width: 24 },
      { header: "Peligro / Factor de Riesgo", key: "hazard", mandatory: true, width: 38 },
      { header: "Riesgo / Evento No Deseado", key: "risk", mandatory: true, width: 38 },
      { header: "Medidas de Control Existentes", key: "controls", mandatory: true, width: 45 },
      { header: "Probabilidad Inicial", key: "initProb", mandatory: true, width: 20 },
      { header: "Consecuencia Inicial", key: "initCons", mandatory: true, width: 20 },
      { header: "Probabilidad Residual", key: "resProb", mandatory: false, width: 20 },
      { header: "Consecuencia Residual", key: "resCons", mandatory: false, width: 20 },
    ],
    data: rows.map((r) => ({
      workCenter: r.workCenter || matrix.workCenter || "",
      area: r.area || matrix.areaName || "",
      process: r.process,
      task: r.task,
      cargo: r.cargo || "",
      hazard: r.hazard,
      risk: r.riskEvent,
      controls: r.controls,
      initProb: r.probInitial,
      initCons: r.sevInitial,
      resProb: r.probResidual,
      resCons: r.sevResidual,
    })),
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "MATRIZ");
  const safeCode = (matrix.code || "matriz").replace(/[^\w-]+/g, "_");
  XLSX.writeFile(wb, `Matriz_IPER_${safeCode}.xlsx`);
}

interface HistoryExportRow {
  version: string;
  status: string;
  createdAt: string;
  actorName: string;
  actorRole: string | null;
  action: string;
  event: { comment: string | null } | null;
}

export function downloadIperHistoryXlsx(code: string, name: string, rows: HistoryExportRow[]): void {
  const sheet = XLSX.utils.json_to_sheet(
    rows.map((r) => ({
      Versión: r.version,
      Estado: r.status,
      "Fecha y hora": new Date(r.createdAt).toLocaleString("es-CL"),
      Responsable: r.actorName,
      Rol: r.actorRole ?? "",
      Acción: r.action,
      Comentario: r.event?.comment ?? "",
    }))
  );
  sheet["!cols"] = [{ wch: 10 }, { wch: 18 }, { wch: 20 }, { wch: 26 }, { wch: 14 }, { wch: 40 }, { wch: 60 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Historial");
  XLSX.writeFile(wb, `Historial_${(code || name || "matriz").replace(/[^\w-]+/g, "_")}.xlsx`);
}
