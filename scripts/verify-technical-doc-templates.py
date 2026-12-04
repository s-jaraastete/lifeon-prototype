"""Verifica que las plantillas `template-v2` representan fielmente los .docx originales.

Lee los .docx de forma independiente (sin reutilizar el extractor) y compara:
  - texto: multiconjunto de párrafos normalizados (cero faltantes, cero duplicados);
  - tablas, filas, celdas y filas de encabezado;
  - elementos de lista y su tipo (ordenada / viñetas);
  - imágenes del cuerpo, notas de instrucción y texto resaltado;
  - jerarquía (RIOHS: capítulos > títulos > artículos), orden de numeración y anomalías;
  - registro de entrega al final y encabezados/pies presentes.

Uso:  python scripts/verify-technical-doc-templates.py [Tipo ...]
Código de salida distinto de cero si algún chequeo falla.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
MC = "{http://schemas.openxmlformats.org/markup-compatibility/2006}"
V = "{urn:schemas-microsoft-com:vml}"

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "resources" / "Plantillas Doc Preventiva"
TEMPLATES = ROOT / "data" / "technicalDocTemplates" / "v2"
PUBLIC = ROOT / "public"

FILES = {
    "Instructivo": "Instructivo de Seguridad - Plantilla.docx",
    "PlanEmergencia": "Plan de Emergencias - Plantilla.docx",
    "PoliticaSST": "Politica SST - Plantilla DS44.docx",
    "PTS": "Procedimiento de Trabajo Seguro - Plantilla.docx",
    "RIOHS": "REGLAMENTO INTERNO DE ORDEN, HIGIENE Y SEGURIDAD (RIOHS) 2026 DS 44 V6.docx",
}
TOC_STYLES = {"TDC1", "TDC2", "TDC3", "TOC1", "TOC2", "TOC3", "TtuloTDC", "TOCHeading"}


def norm(text: str) -> str:
    return re.sub(r"\s+", "", text.replace(" ", " "))


# --------------------------------------------------------------------------- lado .docx


class Source:
    def __init__(self, path: Path):
        self.zip = zipfile.ZipFile(path)
        self.root = ET.fromstring(self.zip.read("word/document.xml"))
        self.body = self.root.find(f"{W}body")
        self.numbering = self._numbering()

    def _numbering(self) -> dict[tuple[str, str], str]:
        """(numId, ilvl) -> numFmt."""
        root = ET.fromstring(self.zip.read("word/numbering.xml"))
        abstract: dict[str, dict[str, str]] = {}
        for a in root.findall(f"{W}abstractNum"):
            levels = {}
            for lvl in a.findall(f"{W}lvl"):
                fmt = lvl.find(f"{W}numFmt")
                levels[lvl.get(f"{W}ilvl", "0")] = fmt.get(f"{W}val") if fmt is not None else "decimal"
            abstract[a.get(f"{W}abstractNumId", "")] = levels
        out = {}
        for n in root.findall(f"{W}num"):
            ref = n.find(f"{W}abstractNumId")
            if ref is not None:
                for ilvl, fmt in abstract.get(ref.get(f"{W}val", ""), {}).items():
                    out[(n.get(f"{W}numId", ""), ilvl)] = fmt
        return out

    def paragraphs(self):
        """Párrafos en orden de documento, sin MC:Fallback."""

        def visit(node):
            for child in node:
                if child.tag == f"{MC}Fallback":
                    continue
                if child.tag == f"{W}p":
                    yield child
                yield from visit(child)

        yield from visit(self.body)

    @staticmethod
    def style(p: ET.Element) -> str:
        s = p.find(f"{W}pPr/{W}pStyle")
        return s.get(f"{W}val", "") if s is not None else ""

    @staticmethod
    def own_text(p: ET.Element) -> list[str]:
        """Texto propio del párrafo (sin cajas anidadas), partido por saltos de página."""
        parts, current = [], []

        def visit(node):
            for child in node:
                tag = child.tag
                if tag in (f"{MC}Fallback", f"{W}txbxContent", f"{W}del", f"{W}instrText"):
                    continue
                if tag == f"{W}t":
                    current.append(child.text or "")
                elif tag == f"{W}tab":
                    current.append(" ")
                elif tag == f"{W}br":
                    if child.get(f"{W}type") == "page":
                        parts.append("".join(current))
                        current.clear()
                    else:
                        current.append("\n")
                else:
                    visit(child)

        visit(p)
        parts.append("".join(current))
        return parts

    def texts(self) -> Counter:
        counter: Counter = Counter()
        for p in self.paragraphs():
            if self.style(p) in TOC_STYLES:
                continue
            for part in self.own_text(p):
                if norm(part):
                    counter[norm(part)] += 1
        return counter

    def counts(self) -> dict:
        tbls = [t for t in self.root.iter(f"{W}tbl")]
        rows = [r for r in self.root.iter(f"{W}tr")]
        cells = [c for c in self.root.iter(f"{W}tc")]
        header_rows = 0
        for t in tbls:
            for tr in t.findall(f"{W}tr"):
                if tr.find(f"{W}trPr/{W}tblHeader") is None:
                    break
                header_rows += 1
        ordered = bullets = 0
        highlighted_chars = instruction_paras = 0
        images = set()
        for p in self.paragraphs():
            if self.style(p) in TOC_STYLES:
                continue
            num = p.find(f"{W}pPr/{W}numPr/{W}numId")
            if num is not None and num.get(f"{W}val") != "0":
                lvl = p.find(f"{W}pPr/{W}numPr/{W}ilvl")
                ilvl = lvl.get(f"{W}val", "0") if lvl is not None else "0"
                fmt = self.numbering.get((num.get(f"{W}val", ""), ilvl)) or self.numbering.get((num.get(f"{W}val", ""), "0"))
                if fmt == "bullet":
                    bullets += 1
                else:
                    ordered += 1
            runs = [r for r in p.iter(f"{W}r") if not self._in_box(p, r)]
            visible = [r for r in runs if "".join(t.text or "" for t in r.findall(f"{W}t")).strip()]
            if visible and all(self._is_note(r) for r in visible):
                instruction_paras += 1
                continue
            for r in visible:
                if r.find(f"{W}rPr/{W}highlight") is not None:
                    highlighted_chars += len("".join(t.text or "" for t in r.findall(f"{W}t")))
        def blips(node):
            for child in node:
                if child.tag == f"{MC}Fallback":
                    continue
                if child.tag == f"{A}blip" and child.get(f"{R}embed"):
                    images.add(("blip", id(child)))
                if child.tag == f"{V}imagedata" and child.get(f"{R}id"):
                    images.add(("vml", id(child)))
                blips(child)
        blips(self.body)
        return {
            "tables": len(tbls),
            "rows": len(rows),
            "cells": len(cells),
            "headerRows": header_rows,
            "ordered": ordered,
            "bullets": bullets,
            "instruction": instruction_paras,
            "highlightedChars": highlighted_chars,
            "images": len(images),
        }

    @staticmethod
    def _in_box(p: ET.Element, r: ET.Element) -> bool:
        return False  # las cajas de texto contienen sus propios párrafos; se evalúan allí

    @staticmethod
    def _is_note(r: ET.Element) -> bool:
        props = r.find(f"{W}rPr")
        if props is None:
            return False
        italic = props.find(f"{W}i")
        if italic is None or italic.get(f"{W}val", "true") in ("0", "false"):
            return False
        color = props.find(f"{W}color")
        return props.find(f"{W}highlight") is not None or (
            color is not None and (color.get(f"{W}val") or "").upper() == "595959"
        )

    def labels(self, pattern: str, styles: set[str] | None = None) -> list[str]:
        rx = re.compile(pattern, re.I)
        out = []
        for p in self.paragraphs():
            if self.style(p) in TOC_STYLES or (styles and self.style(p) not in styles):
                continue
            text = self.own_text(p)[0].strip()
            m = rx.match(text)
            if m:
                out.append(m.group(1))
        return out


# --------------------------------------------------------------------------- lado JSON


def walk(nodes):
    for node in nodes:
        yield node
        yield from walk(node["children"])


def block_texts(blocks):
    for block in blocks:
        t = block["type"]
        if t == "paragraph":
            yield "".join(r["text"] for r in block["runs"])
        elif t == "list":
            for entry in block["items"]:
                yield "".join(r["text"] for r in entry["runs"])
                yield from block_texts(entry.get("children", []))
        elif t == "table":
            for row in block["rows"]:
                for cell in row["cells"]:
                    yield from block_texts(cell["blocks"])
        elif t == "box":
            yield from block_texts(block["blocks"])


def block_stats(blocks, stats):
    for block in blocks:
        t = block["type"]
        if t == "list":
            for entry in block["items"]:
                stats["ordered" if block["ordered"] else "bullets"] += 1
                runs_fields(entry["runs"], stats)
                block_stats(entry.get("children", []), stats)
        elif t == "paragraph":
            runs_fields(block["runs"], stats)
        elif t == "image":
            stats["images"] += 1
        elif t == "table":
            stats["tables"] += 1
            stats["headerRows"] += block["headerRows"]
            for row in block["rows"]:
                stats["rows"] += 1
                for cell in row["cells"]:
                    stats["cells"] += 1
                    block_stats(cell["blocks"], stats)
        elif t == "box":
            block_stats(block["blocks"], stats)


def runs_fields(runs, stats):
    for run in runs:
        field = run.get("field")
        if field and field["kind"] in ("required", "review", "example"):
            stats["fieldChars"] += len(run["text"])


def template_texts(template) -> Counter:
    counter: Counter = Counter()

    def add(text: str):
        if norm(text):
            counter[norm(text)] += 1

    for text in template["meta"].get("guidance", []):
        add(text)
    for node in walk(template["front"] + template["body"] + template["back"]):
        body_texts = list(block_texts(node["body"]))
        if node.get("inlineLabel") and node["body"] and node["body"][0]["type"] == "paragraph":
            first = "".join(r["text"] for r in node["body"][0]["runs"])
            add(f'{node["label"]} {first}')
            for text in list(block_texts(node["body"][1:])):
                add(text)
        else:
            head = f'{node["label"]} {node["title"]}'
            if node["kind"] == "cover" and norm(node["title"]) in {norm(t) for t in body_texts}:
                head = ""
            add(head)
            for text in body_texts:
                add(text)
        for text in node.get("guidance", []):
            add(text)
    return counter


def template_stats(template) -> dict:
    stats = Counter()
    for node in walk(template["front"] + template["body"] + template["back"]):
        block_stats(node["body"], stats)
    return dict(stats)


# --------------------------------------------------------------------------- chequeos


class Report:
    def __init__(self, name: str):
        self.name, self.failures, self.passed = name, [], 0

    def check(self, ok: bool, message: str) -> None:
        if ok:
            self.passed += 1
        else:
            self.failures.append(message)


def parent_map(template) -> dict[str, dict | None]:
    parents: dict[str, dict | None] = {}

    def visit(nodes, parent):
        for node in nodes:
            parents[node["id"]] = parent
            visit(node["children"], node)

    visit(template["front"] + template["body"] + template["back"], None)
    return parents


def verify(doc_type: str) -> Report:
    report = Report(doc_type)
    path = SOURCE / FILES[doc_type]
    template_path = TEMPLATES / f"{doc_type}.json"
    if not template_path.exists():
        report.check(False, f"No existe {template_path}")
        return report
    template = json.loads(template_path.read_text(encoding="utf-8"))
    source = Source(path)

    report.check(template["source"]["sha256"] == hashlib.sha256(path.read_bytes()).hexdigest(), "El JSON no corresponde a la versión actual del .docx (sha256).")

    # Texto: cero faltantes y cero duplicados.
    expected, actual = source.texts(), template_texts(template)
    missing, extra = expected - actual, actual - expected
    report.check(not missing, f"Texto faltante o con menos repeticiones ({sum(missing.values())}): " + " | ".join(list(missing)[:3]))
    report.check(not extra, f"Texto sobrante o duplicado ({sum(extra.values())}): " + " | ".join(list(extra)[:3]))

    # Tablas, listas, imágenes, notas y resaltado.
    src, got = source.counts(), template_stats(template)
    for key in ("tables", "rows", "cells", "headerRows", "ordered", "bullets", "images"):
        report.check(src[key] == got.get(key, 0), f"{key}: .docx={src[key]} JSON={got.get(key, 0)}")
    guidance = len(template["meta"].get("guidance", [])) + sum(len(n.get("guidance", [])) for n in walk(template["front"] + template["body"] + template["back"]))
    report.check(src["instruction"] == guidance, f"notas de instrucción: .docx={src['instruction']} JSON={guidance}")
    if doc_type != "RIOHS":
        report.check(src["highlightedChars"] == got.get("fieldChars", 0), f"texto resaltado: .docx={src['highlightedChars']} caracteres, campos JSON={got.get('fieldChars', 0)}")

    # Encabezado y pie.
    report.check(bool(template["meta"].get("header")) and bool(template["meta"].get("footer")), "Faltan encabezado o pie en meta.")
    if doc_type != "RIOHS":
        report.check(all(template["meta"].get(k) for k in ("code", "version", "date")), "Faltan código, versión o fecha del encabezado.")

    # Imágenes publicadas existen.
    def srcs(nodes):
        found = []
        for text in json.dumps(nodes, ensure_ascii=False).split('"src": "')[1:]:
            found.append(text.split('"', 1)[0])
        return found
    for image in set(srcs(template)):
        report.check((PUBLIC / image.lstrip("/")).exists(), f"Imagen no publicada: {image}")

    nodes = list(walk(template["front"] + template["body"] + template["back"]))
    kinds = Counter(n["kind"] for n in nodes)
    ids = [n["id"] for n in nodes]
    report.check(len(ids) == len(set(ids)), "Hay ids de nodo repetidos.")
    report.check(not any("normative" in n or "optional" in n for n in nodes), "Quedaron indicadores normativos u opcionales inventados.")

    if doc_type == "RIOHS":
        verify_riohs(report, template, source, nodes, kinds)
    else:
        verify_generic(report, doc_type, template, nodes, kinds)
    return report


def verify_riohs(report: Report, template, source: Source, nodes, kinds) -> None:
    parents = parent_map(template)
    report.check(kinds["chapter"] == 2, f"capítulos: {kinds['chapter']} (esperado 2)")
    report.check(kinds["title"] == 96, f"títulos: {kinds['title']} (esperado 96)")
    report.check(kinds["preamble"] == 1 and kinds["record"] == 1, "Falta el preámbulo o el registro de entrega.")
    # Los artículos y títulos del .docx, en el mismo orden y con el mismo rótulo.
    doc_articles = source.labels(r"^\s*((?:ART[ÍI]CULO|Art[íi]culo)\s*(?:N[º°o]\.?\s*)?\d+\s*[º°]?\s*(?:bis)?)")
    tree_articles = [n["label"].rstrip(":.-– ") for n in nodes if n["kind"] == "article"]
    report.check(
        [norm(x) for x in doc_articles] == [norm(x) for x in tree_articles],
        f"orden/rótulo de artículos: .docx={len(doc_articles)} JSON={len(tree_articles)}",
    )
    doc_titles = source.labels(r"^\s*(T[ÍI]TULO\s+(?:\d+|[IVXLC]+)(?:\s*\(?\s*BIS\s*\)?)?)", {"Ttulo2", "Heading2"})
    tree_titles = [n["label"].rstrip(": ") for n in nodes if n["kind"] == "title"]
    report.check([norm(x) for x in doc_titles] == [norm(x) for x in tree_titles], f"orden de títulos: .docx={len(doc_titles)} JSON={len(tree_titles)}")
    # Jerarquía: todo artículo cuelga de un título o capítulo; los títulos de un capítulo.
    for n in nodes:
        parent = parents[n["id"]]
        if n["kind"] == "article":
            report.check(parent is not None and parent["kind"] in ("title", "chapter"), f"{n['label']} no cuelga de un título o capítulo")
        if n["kind"] == "title":
            report.check(parent is not None and parent["kind"] == "chapter", f"{n['label']} no cuelga de un capítulo")
        if n["kind"] == "chapter":
            report.check(parent is None, f"{n['label']} debe ser raíz")
    by_label = {n["label"].rstrip(": "): n for n in nodes if n["kind"] in ("title", "article")}
    art93 = by_label.get("Artículo Nº 93")
    report.check(art93 is not None and parents[art93["id"]]["kind"] == "chapter", "El Art. 93 debe colgar directamente del Capítulo II.")
    title93 = next((n for n in nodes if n["kind"] == "title" and n["label"].startswith("TÍTULO 93")), None)
    arts_t93 = {int(a["meta"]["number"]) for a in (title93["children"] if title93 else []) if a["kind"] == "article"}
    report.check(arts_t93 >= {379, 380, 381, 382, 383}, f"Arts. 379–383 deben ser artículos del Título 93 (hay {sorted(arts_t93)}).")
    title38 = next((n for n in nodes if n["kind"] == "title" and n["label"].startswith("TÍTULO 38")), None)
    subs = [c["title"][:2] for c in (title38["children"] if title38 else []) if c["kind"] == "subheading"]
    report.check(subs == ["a)", "b)", "c)", "d)", "e)"], f"Título 38: subencabezados a)–e) = {subs}")
    chapters = [n for n in nodes if n["kind"] == "chapter"]
    report.check(
        [sum(1 for c in ch["children"] if c["kind"] == "title") for ch in chapters] == [25, 71],
        "Títulos por capítulo distintos de 25 y 71.",
    )
    # Registro de entrega al final y sin guiones del firmante marcados como pendientes.
    report.check(template["back"][-1]["kind"] == "record", "El registro de entrega debe ser el último nodo.")
    blanks = [run for run in iter_runs(template["back"][-1]["body"]) if run.get("field") and "_" in run["text"]]
    report.check(not blanks, "Las líneas de firma/fecha del registro no deben contarse como campos a personalizar.")
    # La guía contextual solo apunta a nodos que existen.
    guidance = json.loads((TEMPLATES.parent / "guidance.json").read_text(encoding="utf-8"))
    node_ids = {n["id"] for n in nodes}
    for node_id in guidance["templates"].get("RIOHS", {}).get("nodes", {}):
        report.check(node_id in node_ids, f"guidance.json apunta a un nodo inexistente: {node_id}")
    requirements = json.loads((TEMPLATES.parent / "legalRequirements.json").read_text(encoding="utf-8"))
    report.check(all(r.get("source") for r in requirements["requirements"]), "Hay requisitos legales sin fuente citada.")
    # Anomalías de la fuente señaladas, no corregidas.
    codes = Counter((i["code"]) for n in nodes for i in n.get("issues", []))
    for code, minimum in (("ARTICLE_DUPLICATED", 1), ("ARTICLE_NUMBER_SUSPECT", 1), ("TITLE_GAP", 2), ("TITLE_LABEL_DUPLICATED", 1), ("SPELLING", 3), ("ANNEX_NOT_ATTACHED", 2)):
        report.check(codes[code] >= minimum, f"Anomalía {code} no señalada (hay {codes[code]}, mínimo {minimum}).")
    # Campos esperados del RIOHS.
    fields = Counter(run["field"]["kind"] for node in nodes for run in iter_runs(node["body"]) if run.get("field"))
    # 8 "XXXX" + 2 líneas en blanco del texto + 1 fecha "xx de xxx"; el registro no cuenta sus guiones.
    report.check(
        fields["review"] == 2 and fields["required"] == 11 and fields["choice"] == 4,
        f"Campos RIOHS inesperados: {dict(fields)} (esperado review=2, required=11, choice=4)",
    )


def iter_runs(blocks):
    for block in blocks:
        t = block["type"]
        if t == "paragraph":
            yield from block["runs"]
        elif t == "list":
            for entry in block["items"]:
                yield from entry["runs"]
                yield from iter_runs(entry.get("children", []))
        elif t == "table":
            for row in block["rows"]:
                for cell in row["cells"]:
                    yield from iter_runs(cell["blocks"])
        elif t == "box":
            yield from iter_runs(block["blocks"])


EXPECTED_GENERIC = {
    "PoliticaSST": {"section": 5, "approval": 1, "changelog": 0, "annex": 0},
    "Instructivo": {"section": 8, "subsection": 3, "changelog": 1, "approval": 1, "annex": 1, "cover": 1},
    "PTS": {"section": 14, "subsection": 3, "changelog": 1, "approval": 1, "annex": 1, "cover": 1},
    "PlanEmergencia": {"section": 15, "subsection": 10, "subheading": 13, "changelog": 1, "approval": 1, "annex": 5},
}


def verify_generic(report: Report, doc_type: str, template, nodes, kinds) -> None:
    for kind, expected in EXPECTED_GENERIC[doc_type].items():
        report.check(kinds[kind] == expected, f"{kind}: {kinds[kind]} (esperado {expected})")
    order = [n["kind"] for n in template["front"] + template["body"] + template["back"]]
    report.check(order.index("approval") > max(i for i, k in enumerate(order) if k == "section"), "La aprobación debe ir después de las secciones.")
    if doc_type == "PlanEmergencia":
        frames = [t for n in nodes for t in n["body"] if t["type"] == "table" and t.get("role") == "frame"]
        report.check(len(frames) == 1, f"La tabla marco del Anexo 1 debe conservarse (hay {len(frames)}).")
    if doc_type == "PoliticaSST":
        lists = [b for n in nodes for b in n["body"] if b["type"] == "list"]
        report.check(len(lists) == 1 and lists[0]["ordered"] and len(lists[0]["items"]) == 12, "Los 12 compromisos deben ser una lista ordenada.")


def main(argv: list[str]) -> int:
    failed = 0
    for doc_type in argv or list(FILES):
        report = verify(doc_type)
        status = "OK " if not report.failures else "FALLA"
        print(f"[{status}] {doc_type}: {report.passed} chequeos correctos, {len(report.failures)} con falla")
        for failure in report.failures:
            print(f"    - {failure}")
        failed += len(report.failures)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
