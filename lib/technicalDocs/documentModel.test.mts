import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { TechnicalTemplateFile } from "../../types/technicalDocs.ts";
import {
  applyKnownAutofill,
  buildExportHtml,
  countPlaceholders,
  findPlaceholders,
  instantiateTemplate,
  isStructuredDocument,
  listPendingFields,
  moveSection,
  parseTemplateFile,
  personalizationStats,
  readTechnicalContent,
  removeSection,
  resetSectionFromTemplate,
  setParagraphText,
  stripInstructionNotes,
  suggestionsForPlaceholder,
} from "./documentModel.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const templateDir = join(root, "data", "technicalDocTemplates");
const types = ["Instructivo", "PlanEmergencia", "PoliticaSST", "PTS", "RIOHS"] as const;

const emptyContext = {
  workCenters: [],
  areas: [],
  processes: [],
  positions: [],
  people: [],
};

function load(type: string): TechnicalTemplateFile {
  const raw = JSON.parse(readFileSync(join(templateDir, `${type}.json`), "utf8"));
  return parseTemplateFile(raw);
}

const templates = Object.fromEntries(types.map((type) => [type, load(type)])) as Record<
  (typeof types)[number],
  TechnicalTemplateFile
>;

for (const type of types) {
  const file = templates[type];
  assert.ok(file.sections.length >= 5, `${type} debe conservar varias secciones`);
  const document = instantiateTemplate(file, emptyContext);
  assert.equal(document.origin, "template");
  assert.equal(document.templateVersion, 1);
  assert.ok(countPlaceholders(document) > 0, `${type} debe marcar campos por personalizar`);
  assert.equal(Object.hasOwn(file.sections[0].blocks[0], "id"), false);
  assert.ok(document.sections[0].blocks[0].id);
}

const instructivo = instantiateTemplate(templates.Instructivo, {
  ...emptyContext,
  organizationName: "Constructora Horizonte SpA",
  workCenters: [{ name: "Faena Norte", address: "Camino Real 120" }],
});
const originalToken = JSON.stringify(templates.Instructivo).includes("[Área, instalación o faena]");
assert.equal(originalToken, true);
const filled = JSON.stringify(instructivo);
assert.equal(filled.includes("Faena Norte"), true);
assert.equal(filled.includes("[Área, instalación o faena]"), false);
assert.equal(filled.includes("Camino Real 120"), false);

const multipleSites = instantiateTemplate(templates.PlanEmergencia, {
  ...emptyContext,
  organizationName: "Horizonte SpA",
  workCenters: [
    { name: "Faena Norte", address: "Uno 1" },
    { name: "Faena Sur", address: "Dos 2" },
  ],
});
assert.equal(JSON.stringify(multipleSites).includes("[NOMBRE DE LA EMPRESA]"), false);
assert.equal(JSON.stringify(multipleSites).includes("Horizonte SpA"), true);
assert.equal(JSON.stringify(multipleSites).includes("[NOMBRE DEL CENTRO DE TRABAJO]") || JSON.stringify(multipleSites).includes("[DIRECCIÓN]"), true);

const companyOnly = applyKnownAutofill(
  instantiateTemplate(templates.RIOHS, emptyContext),
  { ...emptyContext, organizationName: "Horizonte SpA" }
);
assert.equal(JSON.stringify(companyOnly).includes("XXXXXXXX"), false);

const edited = setParagraphText(
  instructivo,
  instructivo.sections[1].id,
  instructivo.sections[1].blocks[0].id,
  "Texto propio de la empresa"
);
assert.notEqual(JSON.stringify(templates.Instructivo).includes("Texto propio de la empresa"), true);
const restored = resetSectionFromTemplate(edited, templates.Instructivo, edited.sections[1].id);
assert.equal(restored.sections[1].title, templates.Instructivo.sections[1].title);
assert.notEqual(restored.sections[1].blocks[0].text, "Texto propio de la empresa");

const moved = moveSection(instructivo, instructivo.sections[2].id, -1);
assert.equal(moved.sections[1].id, instructivo.sections[2].id);

const instructions = instructivo.sections.find((section) => section.title.startsWith("5. Instrucciones"));
assert.ok(instructions);
const withoutChildren = removeSection(instructivo, instructions.id);
assert.equal(withoutChildren.sections.some((section) => section.title.startsWith("5.1")), false);
assert.equal(withoutChildren.sections.some((section) => section.title.startsWith("1. ")), true);

const stats = personalizationStats(instructivo);
assert.ok(stats.percent >= 0 && stats.percent <= 100);
assert.equal(stats.pending, listPendingFields(instructivo).length);
assert.ok(stats.percent < 100);

const stripped = stripInstructionNotes(instructivo);
assert.equal(JSON.stringify(stripped).includes("[Instrucción:"), false);
assert.ok(countPlaceholders(stripped) > 0);

const html = buildExportHtml("Instructivo de prueba", "Instructivo", instructivo);
assert.equal(html.includes("Personalización requerida"), false);
assert.equal(html.includes("[Instrucción:"), false);
assert.equal(html.includes("Para qué sirve"), true);

const suggestions = suggestionsForPlaceholder("[Cargos que usan el equipo o realizan la actividad]", {
  ...emptyContext,
  positions: ["Soldador"],
  people: ["Ana Pérez"],
});
assert.equal(suggestions.some((option) => option.value === "Soldador"), true);
assert.equal(suggestions.some((option) => option.group === "Empresa"), false);

assert.equal(isStructuredDocument({ objetivo: "texto" }), false);
assert.deepEqual(readTechnicalContent({ objetivo: "texto" }), { objetivo: "texto" });
assert.equal(findPlaceholders("Sr.__________ y [NOMBRE]").length, 2);

console.log("technical document template tests passed");
