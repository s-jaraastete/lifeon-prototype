import assert from "node:assert/strict";
import type { IperMatrixItem } from "../../app/dashboard/components/IperMatrixView.tsx";
import type { ProgramActivity } from "../../types/preventiveProgram.ts";
import type { TechnicalDocument } from "../../types/technicalDocs.ts";
import { buildApprovals, buildDueActivities, summarizeDocs, summarizeRisks } from "./homeOverview.ts";

const today = "2026-10-15";

const matrix = (over: Partial<IperMatrixItem>): IperMatrixItem =>
  ({ id: "m", code: "MIPER-01", name: "Faena Norte", status: "Vigente", responsible: "Diego", evaluations: [], ...over }) as IperMatrixItem;
const ev = (residualLevel: string, controls: string) => ({ initialLevel: residualLevel, residualLevel, controls });

// Riesgos: nivel residual, medidas y críticos sin medida por matriz.
const risks = summarizeRisks([
  matrix({ evaluations: [ev("Crítico", ""), ev("Crítico", "Arnés"), ev("Bajo", "")] as never }),
  matrix({ name: "Taller", evaluations: [ev("Medio", "EPP")] as never }),
]);
assert.equal(risks.total, 4);
assert.equal(risks.withControls, 2);
assert.deepEqual(risks.byLevel, { Bajo: 1, Medio: 1, Alto: 0, Crítico: 2 });
assert.equal(risks.criticalWithoutControls, 1);
assert.deepEqual(risks.matricesWithCriticalGaps, ["Faena Norte"]);

// Documentos: archivados fuera del total; revisado cuenta como en revisión.
const doc = (status: string, updatedAt = "2026-10-12T10:00:00Z") => ({ id: status, name: `Doc ${status}`, status, updatedAt }) as TechnicalDocument;
assert.deepEqual(summarizeDocs([doc("Vigente"), doc("Revisado"), doc("En Revisión"), doc("Archivado")]), { total: 3, vigentes: 1, inReview: 2 });

// Aprobaciones: solo estados pendientes, del más antiguo al más reciente, con antigüedad legible.
const approvals = buildApprovals(
  [matrix({ id: "a", status: "En aprobación", updatedAt: "2026-10-13T09:00:00Z" }), matrix({ id: "b", status: "Vigente" })],
  [doc("En Revisión", "2026-10-15T08:00:00Z"), doc("Borrador")],
  today
);
assert.deepEqual(approvals.map((a) => a.statusLabel), ["En aprobación hace 2 días", "En revisión hoy"]);
assert.equal(approvals[0].context, "Matriz IPER · Diego");

// Vencimientos: atrasadas primero, ventana de 15 días, sin cumplidas.
const act = (id: string, endDate: string, status = "En curso") => ({ id, name: id, endDate, status }) as ProgramActivity;
const due = buildDueActivities([act("lejos", "2026-11-30"), act("hecha", "2026-10-01", "Cumplida"), act("pronto", "2026-10-16"), act("tarde", "2026-10-10")], today);
assert.deepEqual(due.map((d) => [d.title, d.statusLabel, d.tone]), [
  ["tarde", "Atrasada hace 5 días", "error"],
  ["pronto", "Vence en 1 día", "warning"],
]);

console.log("homeOverview: ok");
