import type { DocumentType, TemplateV2File } from "@/types/technicalDocs";
import { parseTemplateV2 } from "@/lib/technicalDocs/instantiate";

const loaders: Record<DocumentType, () => Promise<unknown>> = {
  RIOHS: () => import("@/data/technicalDocTemplates/v2/RIOHS.json"),
  PTS: () => import("@/data/technicalDocTemplates/v2/PTS.json"),
  Instructivo: () => import("@/data/technicalDocTemplates/v2/Instructivo.json"),
  PlanEmergencia: () => import("@/data/technicalDocTemplates/v2/PlanEmergencia.json"),
  PoliticaSST: () => import("@/data/technicalDocTemplates/v2/PoliticaSST.json"),
};

export async function loadTemplateV2(type: DocumentType): Promise<TemplateV2File> {
  const loaded = await loaders[type]();
  const raw =
    loaded && typeof loaded === "object" && "default" in loaded ? (loaded as { default: unknown }).default : loaded;
  return parseTemplateV2(raw);
}
