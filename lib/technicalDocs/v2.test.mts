import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  DocNode,
  DocumentType,
  StructuredDocumentV2,
  TemplateBlockV2,
  TemplateV2File,
} from "../../types/technicalDocs.ts";
import { instantiateTemplate, parseTemplateFile } from "./documentModel.ts";
import { instantiateV2, originalBody, parseTemplateV2 } from "./instantiate.ts";
import { fromFlat, fromStructuredV1, toV2 } from "./legacy.ts";
import { appendRich, richFromAiText } from "./aiText.ts";
import { applyArticleRenumber, articleBeforeInsertion, computeLabels, headingText, planArticleRenumber, proposeArticleLabel } from "./numbering.ts";
import { listPending, summarize } from "./progress.ts";
import { normalizeShade, paragraphTexts, replaceNodeWithText } from "./richText.ts";
import { addableKinds, dropCoverApproval } from "./schema.ts";
import { buildIndex, searchNodes } from "./toc.ts";
import { addNode, allNodes, findNode, moveBy, moveNode, removeNode, setExcluded, setBody } from "./tree.ts";
import { autofillVariables, setVariable, variablesUsed } from "./variables.ts";
import { canObserve, canReopen, canSign, isLocked, NO_SIGNING_ROLES, signErrorMessage, signStep } from "./workflow.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const types: DocumentType[] = ["Instructivo", "PlanEmergencia", "PoliticaSST", "PTS", "RIOHS"];

function loadV2(type: DocumentType): TemplateV2File {
  const raw = JSON.parse(readFileSync(join(root, "data", "technicalDocTemplates", "v2", `${type}.json`), "utf8"));
  return parseTemplateV2(raw);
}

function templateTexts(blocks: TemplateBlockV2[]): string[] {
  const out: string[] = [];
  const visit = (block: TemplateBlockV2) => {
    if (block.type === "paragraph") out.push(block.runs.map((r) => r.text).join(""));
    else if (block.type === "list") {
      block.items.forEach((item) => {
        out.push(item.runs.map((r) => r.text).join(""));
        item.children?.forEach(visit);
      });
    } else if (block.type === "table") block.rows.forEach((row) => row.cells.forEach((cell) => cell.blocks.forEach(visit)));
    else if (block.type === "box") block.blocks.forEach(visit);
  };
  blocks.forEach(visit);
  return out;
}

function templateNodes(file: TemplateV2File) {
  const out: { id: string; label: string; body: TemplateBlockV2[] }[] = [];
  const visit = (nodes: TemplateV2File["body"]) =>
    nodes.forEach((n) => {
      out.push({ id: n.id, label: n.label, body: n.body });
      visit(n.children);
    });
  visit(file.front);
  visit(file.body);
  visit(file.back);
  return out;
}

const tests: [string, () => void][] = [];
const test = (name: string, fn: () => void) => tests.push([name, fn]);

// --------------------------------------------------------------------------- plantillas

for (const type of types) {
  test(`${type}: la instancia conserva todo el texto de la plantilla, en orden`, () => {
    const file = loadV2(type);
    const doc = instantiateV2(file);
    // Las celdas y cajas vacías llevan un párrafo vacío (lo exige ProseMirror): no son texto.
    // La aprobación que reemplazan las firmas de la portada se omite a propósito (ver dropCoverApproval).
    const kept = new Set(allNodes(doc).map((n) => n.id));
    const expected = templateNodes(file).filter((n) => kept.has(n.id)).flatMap((n) => templateTexts(n.body)).filter(Boolean);
    const actual = allNodes(doc).flatMap((n) => paragraphTexts(n.body)).filter(Boolean);
    assert.deepEqual(actual, expected);
  });

  test(`${type}: la numeración calculada reproduce los rótulos originales`, () => {
    const file = loadV2(type);
    const doc = instantiateV2(file);
    const labels = computeLabels(doc);
    const kept = new Set(allNodes(doc).map((n) => n.id));
    for (const node of templateNodes(file).filter((n) => kept.has(n.id)))
      assert.equal(labels.get(node.id), node.label, `rótulo de ${node.id}`);
  });

  test(`${type}: sobrevive a JSON y no comparte referencias con la plantilla`, () => {
    const doc = instantiateV2(loadV2(type));
    assert.deepEqual(JSON.parse(JSON.stringify(doc)), doc);
    const again = instantiateV2(loadV2(type));
    assert.deepEqual(again, doc);
  });

  test(`${type}: el avance parte en 0 % y los pendientes coinciden con el total inicial`, () => {
    const doc = instantiateV2(loadV2(type));
    assert.equal(listPending(doc).length, doc.initialFieldCount);
    const summary = summarize(doc);
    assert.equal(summary.fieldsPending, doc.initialFieldCount);
    assert.equal(summary.percent, doc.initialFieldCount === 0 ? 100 : 0);
  });

  test(`${type}: "desde cero" conserva la estructura y no los textos de artículos`, () => {
    const file = loadV2(type);
    const blank = instantiateV2(file, { mode: "blank" });
    const full = instantiateV2(file);
    assert.ok(allNodes(blank).every((n) => n.kind !== "article" && n.kind !== "subheading"));
    assert.deepEqual(
      allNodes(blank).filter((n) => n.kind === "section" || n.kind === "chapter" || n.kind === "title").map((n) => n.id),
      allNodes(full).filter((n) => n.kind === "section" || n.kind === "chapter" || n.kind === "title").map((n) => n.id)
    );
  });
}

// --------------------------------------------------------------------------- RIOHS

function riohs(): StructuredDocumentV2 {
  return instantiateV2(loadV2("RIOHS"));
}

test("RIOHS: jerarquía Capítulo → Título → Artículo y registro de entrega al final", () => {
  const doc = riohs();
  assert.deepEqual(doc.body.map((n) => n.kind), ["preamble", "chapter", "chapter"]);
  assert.equal(doc.back[doc.back.length - 1].kind, "record");
  const nodes = allNodes(doc);
  const articles = nodes.filter((n) => n.kind === "article");
  assert.ok(articles.length >= 395, `artículos: ${articles.length}`);
  for (const article of articles) {
    const parent = nodes.find((n) => n.children.includes(article));
    assert.ok(parent && (parent.kind === "title" || parent.kind === "chapter"), `padre de ${article.id}`);
  }
  assert.ok(nodes.every((n) => n.numbering === "fixed"));
});

test("RIOHS: las anomalías de la fuente se conservan como issues", () => {
  const issues = allNodes(riohs()).filter((n) => n.issues?.length);
  assert.ok(issues.length >= 5, `nodos con issues: ${issues.length}`);
});

test("RIOHS: la variable empresa aparece 8 veces y se completa una sola vez", () => {
  const doc = riohs();
  assert.equal(variablesUsed(doc).get("empresa"), 8);
  const before = listPending(doc).length;
  const next = setVariable(doc, "empresa", "Acme SpA");
  assert.equal(listPending(next).length, before - 1);
  assert.equal(next.variables.empresa.value, "Acme SpA");
  assert.equal(doc.variables.empresa.value, "");
  const text = allNodes(next).flatMap((n) => paragraphTexts(n.body, (k) => next.variables[k]?.value ?? ""));
  assert.ok(text.some((t) => t.includes("Acme SpA")));
});

test("autofill: no pisa lo escrito por el usuario ni inventa datos", () => {
  const doc = setVariable(riohs(), "empresa", "Nombre elegido", "user");
  const one = autofillVariables(doc, {
    organizationName: "Otra",
    rut: "76.000.000-0",
    workCenters: [{ name: "Planta Norte", address: "Calle 1" }],
  });
  assert.equal(one.variables.empresa.value, "Nombre elegido");
  assert.equal(one.variables.rut?.value ?? "", "76.000.000-0");
  assert.equal(one.variables.centroTrabajo?.value ?? "", "Planta Norte");
  const many = autofillVariables(riohs(), {
    organizationName: "Acme",
    workCenters: [{ name: "A" }, { name: "B" }],
  });
  assert.equal(many.variables.centroTrabajo?.value ?? "", "");
  assert.equal(many.variables.razonSocial?.value ?? "", "");
  assert.equal(many.variables.empresa.value, "Acme");
});

test("autofill desde la instanciación sube el avance sin cambiar el total", () => {
  const file = loadV2("RIOHS");
  const plain = instantiateV2(file);
  const filled = instantiateV2(file, { org: { organizationName: "Acme" } });
  assert.equal(filled.initialFieldCount, plain.initialFieldCount);
  assert.ok(summarize(filled).percent > 0);
});

test("árbol: reglas de jerarquía", () => {
  const doc = riohs();
  const chapter = doc.body.find((n) => n.kind === "chapter")!;
  const title = chapter.children.find((n) => n.kind === "title")!;
  assert.deepEqual(addableKinds("RIOHS", title, "body").sort(), ["article", "subheading"]);
  const bad = addNode(doc, { kind: "article", parentId: null, zone: "body" });
  assert.equal(bad.ok, false);
  const ok = addNode(doc, { kind: "article", parentId: title.id, zone: "body", index: 0, label: "Artículo Nº 0:" });
  assert.ok(ok.ok);
  if (!ok.ok) return;
  assert.equal(findNode(ok.doc, ok.id!)?.parent?.id, title.id);
  assert.equal(findNode(doc, ok.id!), null, "no muta el original");
  const intoSelf = moveNode(doc, chapter.id, { parentId: title.id, zone: "body" });
  assert.equal(intoSelf.ok, false);
  const titleIntoArticle = moveNode(doc, title.id, { parentId: title.children[0]?.id ?? null, zone: "body" });
  assert.equal(titleIntoArticle.ok, false);
});

test("árbol: mover, quitar y excluir sin perder el nodo", () => {
  const doc = riohs();
  const chapter = doc.body.find((n) => n.kind === "chapter")!;
  const titles = chapter.children.filter((n) => n.kind === "title");
  const [first, second] = titles;
  const moved = moveBy(doc, second.id, -1);
  assert.ok(moved.ok);
  if (!moved.ok) return;
  const ids = findNode(moved.doc, chapter.id)!.node.children.map((n) => n.id);
  assert.ok(ids.indexOf(second.id) < ids.indexOf(first.id));
  assert.equal(allNodes(moved.doc).length, allNodes(doc).length);
  const removed = removeNode(doc, first.id);
  assert.ok(removed.ok && !findNode(removed.doc, first.id));
  const excluded = setExcluded(doc, first.id, true);
  assert.ok(findNode(excluded, first.id)?.node.excluded);
  assert.ok(!buildIndex(excluded).some((e) => e.id === first.id));
  assert.ok(buildIndex(doc).some((e) => e.id === first.id));
});

test("árbol: moverse en la misma lista respeta la posición pedida", () => {
  const doc = riohs();
  const chapter = doc.body.find((n) => n.kind === "chapter")!;
  const [a, b, c] = chapter.children.filter((n) => n.kind === "title");
  const before = chapter.children.map((n) => n.id);
  const result = moveNode(doc, a.id, { parentId: chapter.id, zone: "body", index: before.indexOf(c.id) + 1 });
  assert.ok(result.ok);
  if (!result.ok) return;
  const after = findNode(result.doc, chapter.id)!.node.children.map((n) => n.id);
  assert.equal(after.indexOf(a.id), after.indexOf(c.id) + 1);
  assert.ok(after.indexOf(b.id) < after.indexOf(c.id));
});

function syntheticRiohs(): StructuredDocumentV2 {
  const para = (text: string) => ({ type: "doc" as const, content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
  const article = (n: number, text: string): DocNode => ({
    id: `a${n}`,
    kind: "article",
    label: `Artículo Nº ${n}:`,
    numbering: "fixed",
    title: "",
    inlineLabel: true,
    body: para(text),
    children: [],
    meta: { number: n, bis: false },
  });
  return {
    format: "structured-v2",
    templateId: "RIOHS",
    templateVersion: 2,
    initialFieldCount: 0,
    meta: {},
    variables: {},
    front: [],
    back: [],
    body: [
      {
        id: "cap",
        kind: "chapter",
        label: "CAPÍTULO I:",
        numbering: "fixed",
        title: "X",
        body: { type: "doc", content: [{ type: "paragraph" }] },
        children: [
          article(1, "Uno."),
          article(2, "Dos."),
          article(3, "Ver el artículo 1 de este Reglamento y el artículo 3 de este Reglamento. También el artículo 44 del Código del Trabajo."),
        ],
      },
    ],
  };
}

test("renumerar: propone etiquetas y solo reescribe referencias internas", () => {
  const base = syntheticRiohs();
  const doc = setExcluded(base, "a2", true);
  const plan = planArticleRenumber(doc);
  assert.deepEqual(plan.changes.map((c) => [c.id, c.to]), [["a3", "Artículo Nº 2:"]]);
  const internal = plan.references.filter((r) => r.internal);
  assert.equal(internal.length, 2);
  assert.equal(plan.references.find((r) => r.from === 44)?.internal, false);
  const applied = applyArticleRenumber(doc, plan, { rewriteReferences: true });
  const text = paragraphTexts(findNode(applied, "a3")!.node.body).join(" ");
  assert.ok(text.includes("artículo 1 de este Reglamento"));
  assert.ok(text.includes("artículo 2 de este Reglamento"));
  assert.ok(text.includes("artículo 44 del Código"));
  assert.equal(findNode(applied, "a3")!.node.label, "Artículo Nº 2:");
  const labelsOnly = applyArticleRenumber(doc, plan, { rewriteReferences: false });
  assert.ok(paragraphTexts(findNode(labelsOnly, "a3")!.node.body).join(" ").includes("artículo 3 de este Reglamento"));
});

test("renumerar: propone bis en medio y número siguiente al final", () => {
  const doc = syntheticRiohs();
  assert.equal(proposeArticleLabel(doc, "a3"), "Artículo Nº 4:");
  assert.equal(proposeArticleLabel(doc, null), "Artículo Nº 4:");
  assert.equal(proposeArticleLabel(doc, "a1"), "Artículo Nº 1 bis:");
});

test("el artículo previo a la inserción considera todo el contenido del nodo de referencia", () => {
  const doc = riohs();
  const title = allNodes(doc).find((n) => n.kind === "title" && n.children.length > 1)!;
  assert.equal(articleBeforeInsertion(doc, title.id), title.children[title.children.length - 1].id);
  assert.equal(articleBeforeInsertion(doc, title.children[0].id), title.children[0].id);
});

test("búsqueda e índice", () => {
  const doc = riohs();
  const found = searchNodes(doc, "jornada ordinaria");
  assert.ok(found.length > 0);
  assert.ok(searchNodes(doc, "   ").length === 0);
  const index = buildIndex(doc);
  assert.ok(index.every((e) => e.kind !== "article"));
  assert.ok(index.some((e) => e.kind === "chapter" && e.level === 1));
  assert.ok(index.some((e) => e.kind === "title" && e.level === 2));
});

// --------------------------------------------------------------------------- no RIOHS

test("PTS: excluir una sección renumera las siguientes", () => {
  const doc = instantiateV2(loadV2("PTS"));
  const excluded = setExcluded(doc, "section-3", true);
  const labels = computeLabels(excluded);
  assert.equal(labels.get("section-3"), "");
  assert.equal(labels.get("section-4"), "3.");
  assert.equal(labels.get("changelog-15"), "14.");
  assert.equal(labels.get("annex-anexo-1"), "Anexo 1.");
  const again = computeLabels(setExcluded(excluded, "section-3", false));
  assert.equal(again.get("section-4"), "4.");
});

test("PTS: agregar una sección y una subsección las numera por posición", () => {
  const doc = instantiateV2(loadV2("PTS"));
  const added = addNode(doc, { kind: "section", parentId: null, zone: "body", index: 1, title: "Nueva" });
  assert.ok(added.ok);
  if (!added.ok) return;
  const labels = computeLabels(added.doc);
  assert.equal(labels.get(added.id!), "2.");
  assert.equal(labels.get("section-2"), "3.");
  const sub = addNode(added.doc, { kind: "subsection", parentId: "section-10", zone: "body" });
  assert.ok(sub.ok);
  if (!sub.ok) return;
  const subLabels = computeLabels(sub.doc);
  assert.equal(subLabels.get(sub.id!), "11.4");
  assert.equal(headingText(findNode(sub.doc, "section-10")!.node, subLabels), "11. Desarrollo de la tarea");
  assert.equal(addNode(doc, { kind: "chapter", parentId: null, zone: "body" }).ok, false);
});

test("restablecer un nodo devuelve el contenido original de la plantilla", () => {
  const file = loadV2("PTS");
  const doc = instantiateV2(file);
  const edited = setBody(doc, "section-1", { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "otro" }] }] });
  const original = originalBody(file, "section-1")!;
  assert.deepEqual(paragraphTexts(original), paragraphTexts(doc.body[0].body));
  assert.notDeepEqual(paragraphTexts(edited.body[0].body), paragraphTexts(original));
});

// --------------------------------------------------------------------------- formatos anteriores

function textOf(doc: StructuredDocumentV2): string {
  const labels = computeLabels(doc);
  return allNodes(doc)
    .map((n) => [headingText(n, labels), ...paragraphTexts(n.body)].join(" "))
    .join(" ")
    .replace(/\s+/g, "");
}

for (const type of types) {
  test(`${type}: structured-v1 → v2 no pierde texto`, () => {
    const raw = JSON.parse(readFileSync(join(root, "data", "technicalDocTemplates", `${type}.json`), "utf8"));
    const v1 = instantiateTemplate(parseTemplateFile(raw), { workCenters: [], areas: [], processes: [], positions: [], people: [] });
    const v2 = fromStructuredV1(v1);
    const haystack = textOf(v2);
    const missing: string[] = [];
    const check = (text: string) => {
      const clean = text.replace(/\s+/g, "");
      if (clean && !haystack.includes(clean)) missing.push(text.slice(0, 60));
    };
    for (const section of v1.sections) {
      check(section.title.replace(/^\s*\d+(?:\.\d+)*\.?\s+/, ""));
      for (const block of section.blocks) {
        if (block.type === "instruction") continue;
        if (block.type === "p") check(block.text ?? "");
        if (block.type === "list") (block.items ?? []).forEach(check);
        if (block.type === "table") (block.rows ?? []).flat().forEach(check);
      }
    }
    assert.deepEqual(missing, []);
    assert.deepEqual(JSON.parse(JSON.stringify(v2)), v2);
    if (type === "RIOHS") {
      assert.equal(v2.body.filter((n) => n.kind === "chapter").length, 2);
      assert.ok(allNodes(v2).filter((n) => n.kind === "article").length > 300);
      assert.equal(v2.back[v2.back.length - 1].kind, "record");
    }
  });
}

test("formato plano → v2 y toV2 deja pasar v2 sin tocarlo", () => {
  const sections = [
    { key: "a", label: "Objetivo" },
    { key: "b", label: "Alcance" },
  ];
  const doc = fromFlat({ a: "Uno\nDos", b: "", extra: "Otro" }, "PTS", sections);
  assert.deepEqual(doc.body.map((n) => n.title), ["Objetivo", "Alcance", "extra"]);
  assert.deepEqual(paragraphTexts(doc.body[0].body), ["Uno", "Dos"]);
  assert.equal(toV2(doc, "PTS", sections), doc);
  assert.equal(toV2(undefined, "PTS", sections).body.length, 2);
});

test("completar un campo reemplaza solo ese nodo por texto", () => {
  const doc = {
    type: "doc" as const,
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Hola " },
          { type: "field", attrs: { kind: "required", hint: "NOMBRE", text: "[NOMBRE]" }, marks: [{ type: "bold" as const }] },
          { type: "text", text: "." },
        ],
      },
    ],
  };
  const next = replaceNodeWithText(doc, [0, 1], "Ana");
  assert.deepEqual(paragraphTexts(next), ["Hola Ana."]);
  assert.deepEqual(next.content[0].content?.[1], { type: "text", text: "Ana", marks: [{ type: "bold" }] });
  assert.deepEqual(paragraphTexts(doc), ["Hola [NOMBRE]."], "no muta el original");
  assert.deepEqual(paragraphTexts(replaceNodeWithText(doc, [0, 1], "")), ["Hola ."]);
});

test("los colores de celda del .docx se convierten a CSS válido", () => {
  assert.equal(normalizeShade("1F3864"), "#1F3864");
  assert.equal(normalizeShade("#ffffff"), "#ffffff");
  const file = loadV2("PTS");
  const doc = instantiateV2(file);
  const shades: string[] = [];
  const visit = (n: { type: string; attrs?: Record<string, unknown>; content?: unknown[] }) => {
    if (typeof n.attrs?.background === "string") shades.push(n.attrs.background);
    (n.content as typeof n[] | undefined)?.forEach(visit);
  };
  allNodes(doc).forEach((node) => node.body.content.forEach(visit));
  assert.ok(shades.length > 0);
  assert.ok(shades.every((s) => s.startsWith("#")), shades.join(","));
});

test("texto de la IA → párrafos, listas y campos", () => {
  const doc = richFromAiText("Introducción a [COMPLETAR].\n\n1. Primero\n2. Segundo\n\n- Uno\n- Dos\nCierre");
  assert.deepEqual(doc.content.map((n) => n.type), ["paragraph", "orderedList", "bulletList", "paragraph"]);
  assert.equal(doc.content[1].content?.length, 2);
  assert.ok(doc.content[0].content?.some((n) => n.type === "field"));
  assert.deepEqual(paragraphTexts(doc), ["Introducción a [COMPLETAR].", "Primero", "Segundo", "Uno", "Dos", "Cierre"]);
  assert.deepEqual(paragraphTexts(richFromAiText("")), [""]);
  const merged = appendRich(richFromAiText("Texto actual"), richFromAiText("Nuevo"));
  assert.deepEqual(paragraphTexts(merged), ["Texto actual", "Nuevo"]);
});

test("flujo de firmas: etapas, permisos y bloqueo", () => {
  assert.equal(signStep("Borrador")?.role, "elaborado");
  assert.equal(signStep("Observado")?.nextStatus, "En Revisión");
  assert.equal(signStep("En Revisión")?.role, "revisado");
  assert.equal(signStep("Revisado")?.nextStatus, "Vigente");
  assert.equal(signStep("Vigente"), null);
  assert.equal(signStep("Archivado"), null);
  const reviewer = { ...NO_SIGNING_ROLES, revisar: true };
  assert.equal(canSign("En Revisión", reviewer), true);
  assert.equal(canSign("Revisado", reviewer), false);
  assert.equal(canSign("Borrador", reviewer), false);
  assert.equal(canObserve("En Revisión", reviewer), true);
  assert.equal(canObserve("Revisado", reviewer), false);
  assert.equal(canObserve("Revisado", { ...NO_SIGNING_ROLES, aprobar: true }), true);
  assert.deepEqual(["Borrador", "Observado", "En Revisión", "Revisado", "Vigente", "Archivado"].map((s) => isLocked(s as never)), [false, false, true, true, true, false]);
  assert.equal(canReopen("Vigente", { ...NO_SIGNING_ROLES, elaborar: true }), true);
  assert.equal(canReopen("Vigente", reviewer), false);
  assert.match(signErrorMessage("credencial_invalida", { remaining: 1 }), /1 intento\./);
  assert.match(signErrorMessage("desconocido"), /No se pudo/);
});

test("política: la aprobación la cubren las firmas de la portada", () => {
  const politica = instantiateV2(loadV2("PoliticaSST"));
  assert.equal(allNodes(politica).some((n) => n.kind === "approval"), false);
  // Solo se omite la aprobación: el resto de la plantilla sigue completo.
  assert.equal(allNodes(politica).length, templateNodes(loadV2("PoliticaSST")).length - 1);
  assert.equal(buildIndex(politica).at(-1)?.text.startsWith("5."), true);
  const pts = instantiateV2(loadV2("PTS"));
  assert.equal(allNodes(pts).some((n) => n.kind === "approval"), true);
  assert.equal(dropCoverApproval(pts), pts);
  // Una política creada antes de la regla la pierde al abrirse.
  const legacyPolitica = { ...politica, back: [...politica.back, { ...pts.back.find((n) => n.kind === "approval")! }] };
  assert.equal(toV2(legacyPolitica, "PoliticaSST", []).back.some((n) => n.kind === "approval"), false);
});

let failed = 0;
for (const [name, fn] of tests) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}\n     ${error instanceof Error ? error.message.split("\n").slice(0, 6).join("\n     ") : error}`);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} pruebas correctas`);
if (failed) process.exit(1);
