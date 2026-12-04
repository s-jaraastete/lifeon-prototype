import type { DocumentType, TechnicalTemplateFile } from "@/types/technicalDocs";
import { parseTemplateFile } from "@/lib/technicalDocs/documentModel";

const loaders: Record<DocumentType, () => Promise<unknown>> = {
  RIOHS: () => import("@/data/technicalDocTemplates/RIOHS.json"),
  PTS: () => import("@/data/technicalDocTemplates/PTS.json"),
  Instructivo: () => import("@/data/technicalDocTemplates/Instructivo.json"),
  PlanEmergencia: () => import("@/data/technicalDocTemplates/PlanEmergencia.json"),
  PoliticaSST: () => import("@/data/technicalDocTemplates/PoliticaSST.json"),
};

export async function loadTechnicalTemplate(type: DocumentType): Promise<TechnicalTemplateFile> {
  const loaded = await loaders[type]();
  const raw =
    loaded && typeof loaded === "object" && "default" in loaded
      ? (loaded as { default: unknown }).default
      : loaded;
  return parseTemplateFile(raw);
}
