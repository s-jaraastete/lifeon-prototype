"""Convierte las plantillas Word de Documentación Técnica en JSON `template-v2`.

Fuente de verdad: los .docx de `resources/Plantillas Doc Preventiva/`. El script no resume ni
reescribe texto: lo lee del XML (document, header/footer, numbering) y lo organiza en un árbol
de nodos (front / body / back) con bloques de contenido (párrafos con marcas, listas ordenadas o
con viñetas, tablas con filas de encabezado, imágenes, saltos de página).

Reglas de honestidad:
- No se inventan indicadores normativos. Lo único que se marca son mecánicas de la plantilla
  (campos a completar, ejemplos, notas de instrucción) y anomalías detectadas en el propio texto
  de la fuente (`issues`); las anomalías se CONSERVAN tal cual y solo se señalan.
- Las notas de instrucción (cursiva gris resaltada) pasan a `guidance` y nunca al contenido.

Uso:  python scripts/extract-technical-doc-templates.py [Tipo ...]
Salida: data/technicalDocTemplates/v2/<Tipo>.json y public/technical-doc-templates/<Tipo>/*
Verificación: python scripts/verify-technical-doc-templates.py
"""

from __future__ import annotations

import hashlib
import json
import re
import shutil
import sys
import unicodedata
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
MC = "{http://schemas.openxmlformats.org/markup-compatibility/2006}"
WP = "{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}"
V = "{urn:schemas-microsoft-com:vml}"
REL = "{http://schemas.openxmlformats.org/package/2006/relationships}"

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "resources" / "Plantillas Doc Preventiva"
OUT = ROOT / "data" / "technicalDocTemplates" / "v2"
PUBLIC = ROOT / "public" / "technical-doc-templates"
TEMPLATE_VERSION = 2

FILES = {
    "Instructivo": "Instructivo de Seguridad - Plantilla.docx",
    "PlanEmergencia": "Plan de Emergencias - Plantilla.docx",
    "PoliticaSST": "Politica SST - Plantilla DS44.docx",
    "PTS": "Procedimiento de Trabajo Seguro - Plantilla.docx",
    "RIOHS": "REGLAMENTO INTERNO DE ORDEN, HIGIENE Y SEGURIDAD (RIOHS) 2026 DS 44 V6.docx",
}

H1_STYLES = {"Heading1", "Ttulo1"}
H2_STYLES = {"Heading2", "Ttulo2"}
H4_STYLES = {"Heading4", "Ttulo4"}
TOC_STYLES = {"TDC1", "TDC2", "TDC3", "TOC1", "TOC2", "TOC3", "TtuloTDC", "TOCHeading"}

NOTE_COLOR = "595959"


# --------------------------------------------------------------------------- paquete docx


class Package:
    def __init__(self, path: Path):
        self.path = path
        self.zip = zipfile.ZipFile(path)
        self._rels: dict[str, dict[str, str]] = {}
        self.numbering = self._load_numbering()
        self.media_used: dict[str, str] = {}  # nombre original -> ruta pública

    def xml(self, name: str) -> ET.Element:
        return ET.fromstring(self.zip.read(name))

    def has(self, name: str) -> bool:
        return name in self.zip.namelist()

    def rels(self, part: str) -> dict[str, str]:
        if part in self._rels:
            return self._rels[part]
        folder, _, file = part.rpartition("/")
        rel_name = f"{folder}/_rels/{file}.rels" if folder else f"_rels/{file}.rels"
        mapping: dict[str, str] = {}
        if self.has(rel_name):
            for rel in self.xml(rel_name):
                mapping[rel.get("Id", "")] = rel.get("Target", "")
        self._rels[part] = mapping
        return mapping

    def _load_numbering(self) -> dict[str, dict[int, dict]]:
        """numId -> {ilvl: {"fmt": numFmt, "start": int}}"""
        if not self.has("word/numbering.xml"):
            return {}
        root = self.xml("word/numbering.xml")
        abstracts: dict[str, dict[int, dict]] = {}
        for abstract in root.findall(f"{W}abstractNum"):
            levels: dict[int, dict] = {}
            for lvl in abstract.findall(f"{W}lvl"):
                fmt = lvl.find(f"{W}numFmt")
                start = lvl.find(f"{W}start")
                levels[int(lvl.get(f"{W}ilvl", "0"))] = {
                    "fmt": fmt.get(f"{W}val") if fmt is not None else "decimal",
                    "start": int(start.get(f"{W}val", "1")) if start is not None else 1,
                }
            abstracts[abstract.get(f"{W}abstractNumId", "")] = levels
        result: dict[str, dict[int, dict]] = {}
        for num in root.findall(f"{W}num"):
            ref = num.find(f"{W}abstractNumId")
            if ref is not None:
                result[num.get(f"{W}numId", "")] = abstracts.get(ref.get(f"{W}val", ""), {})
        return result

    def list_level(self, num_id: str, ilvl: int) -> dict:
        levels = self.numbering.get(num_id, {})
        return levels.get(ilvl) or levels.get(0) or {"fmt": "decimal", "start": 1}

    def publish_media(self, part: str, rid: str, doc_type: str) -> str | None:
        target = self.rels(part).get(rid)
        if not target:
            return None
        member = target.lstrip("/") if target.startswith("/") else f"word/{target}"
        if not self.has(member):
            return None
        name = member.rsplit("/", 1)[-1]
        dest = PUBLIC / doc_type
        dest.mkdir(parents=True, exist_ok=True)
        (dest / name).write_bytes(self.zip.read(member))
        src = f"/technical-doc-templates/{doc_type}/{name}"
        self.media_used[name] = src
        return src


# --------------------------------------------------------------------------- lectura de párrafos


def on(prop: ET.Element | None) -> bool:
    return prop is not None and prop.get(f"{W}val", "true") not in ("0", "false", "off", "none")


def read_run_attrs(run: ET.Element) -> dict:
    props = run.find(f"{W}rPr")
    attrs: dict = {}
    if props is None:
        return attrs
    if on(props.find(f"{W}b")):
        attrs["bold"] = True
    if on(props.find(f"{W}i")):
        attrs["italic"] = True
    under = props.find(f"{W}u")
    if under is not None and under.get(f"{W}val", "single") != "none":
        attrs["underline"] = True
    hl = props.find(f"{W}highlight")
    if hl is not None and hl.get(f"{W}val") not in (None, "none"):
        attrs["_hl"] = hl.get(f"{W}val")
    color = props.find(f"{W}color")
    if color is not None and color.get(f"{W}val") not in (None, "auto"):
        attrs["_color"] = (color.get(f"{W}val") or "").upper()
    return attrs


class ParaReader:
    """Lee párrafos y tablas de una parte del paquete (document, header o footer)."""

    def __init__(self, pkg: Package, part: str, doc_type: str):
        self.pkg = pkg
        self.part = part
        self.doc_type = doc_type

    # ---- párrafo
    def paragraph(self, p: ET.Element) -> dict:
        tokens: list[dict] = []
        images: list[dict] = []
        boxes: list[list[dict]] = []
        field_stack: list[dict] = []

        def suppressed() -> bool:
            return any(f.get("suppress") for f in field_stack)

        def add_text(text: str, attrs: dict) -> None:
            if not text or suppressed():
                return
            if tokens and tokens[-1].get("attrs") == attrs and "text" in tokens[-1]:
                tokens[-1]["text"] += text
            else:
                tokens.append({"text": text, "attrs": dict(attrs)})

        def media(node: ET.Element) -> None:
            if node.tag == f"{MC}AlternateContent":
                for child in node:
                    if child.tag == f"{MC}Choice":
                        media(child)
                if not any(c.tag == f"{MC}Choice" for c in node):
                    for child in node:
                        media(child)
                return
            if node.tag == f"{W}txbxContent":
                boxes.append(self.container(node))
                return
            if node.tag == f"{A}blip":
                rid = node.get(f"{R}embed")
                if rid:
                    src = self.pkg.publish_media(self.part, rid, self.doc_type)
                    if src:
                        images.append({"src": src})
                return
            if node.tag == f"{V}imagedata":
                rid = node.get(f"{R}id")
                if rid:
                    src = self.pkg.publish_media(self.part, rid, self.doc_type)
                    if src:
                        images.append({"src": src})
                return
            for child in node:
                if child.tag != f"{MC}Fallback":
                    media(child)

        def run(r: ET.Element) -> None:
            attrs = read_run_attrs(r)
            for child in r:
                tag = child.tag
                if tag == f"{W}t":
                    add_text(child.text or "", attrs)
                elif tag == f"{W}tab":
                    add_text(" ", attrs)
                elif tag == f"{W}br":
                    if child.get(f"{W}type") == "page":
                        tokens.append({"pageBreak": True})
                    elif not suppressed():
                        add_text("\n", attrs)
                elif tag == f"{W}instrText":
                    if field_stack:
                        field_stack[-1]["instr"] += child.text or ""
                elif tag == f"{W}fldChar":
                    kind = child.get(f"{W}fldCharType")
                    if kind == "begin":
                        field_stack.append({"instr": "", "suppress": False})
                    elif kind == "separate" and field_stack:
                        word = field_stack[-1]["instr"].strip().split(" ")[0].upper()
                        if word in ("PAGE", "NUMPAGES"):
                            tokens.append({"text": "{" + word + "}", "attrs": dict(attrs)})
                            field_stack[-1]["suppress"] = True
                    elif kind == "end" and field_stack:
                        field_stack.pop()
                elif tag in (f"{W}drawing", f"{W}pict", f"{MC}AlternateContent", f"{W}object"):
                    media(child)

        def walk(node: ET.Element) -> None:
            for child in node:
                tag = child.tag
                if tag == f"{MC}Fallback" or tag == f"{W}del":
                    continue
                if tag == f"{W}r":
                    run(child)
                elif tag in (
                    f"{W}hyperlink", f"{W}smartTag", f"{W}ins", f"{W}sdt",
                    f"{W}sdtContent", f"{W}fldSimple", f"{MC}AlternateContent",
                ):
                    walk(child)

        walk(p)

        ppr = p.find(f"{W}pPr")
        style, num_id, ilvl, align, page_before = "", None, 0, None, False
        if ppr is not None:
            ps = ppr.find(f"{W}pStyle")
            style = ps.get(f"{W}val", "") if ps is not None else ""
            num = ppr.find(f"{W}numPr")
            if num is not None:
                nid = num.find(f"{W}numId")
                lv = num.find(f"{W}ilvl")
                if nid is not None and nid.get(f"{W}val") not in (None, "0"):
                    num_id = nid.get(f"{W}val")
                    ilvl = int(lv.get(f"{W}val", "0")) if lv is not None else 0
            jc = ppr.find(f"{W}jc")
            if jc is not None:
                align = {"center": "center", "right": "right", "both": "justify", "distribute": "justify"}.get(
                    jc.get(f"{W}val", "")
                )
            page_before = ppr.find(f"{W}pageBreakBefore") is not None
        return {
            "kind": "p",
            "style": style,
            "num": (num_id, ilvl) if num_id else None,
            "tokens": tokens,
            "images": images,
            "boxes": boxes,
            "align": align,
            "pageBreakBefore": page_before,
        }

    # ---- tabla
    def table(self, tbl: ET.Element) -> dict:
        grid = [int(c.get(f"{W}w", "0")) for c in tbl.findall(f"{W}tblGrid/{W}gridCol")]
        rows = []
        for tr in tbl.findall(f"{W}tr"):
            trpr = tr.find(f"{W}trPr")
            header = trpr is not None and trpr.find(f"{W}tblHeader") is not None
            height = None
            if trpr is not None:
                th = trpr.find(f"{W}trHeight")
                if th is not None and th.get(f"{W}val"):
                    height = int(th.get(f"{W}val"))
            cells = []
            for tc in tr.findall(f"{W}tc"):
                tcpr = tc.find(f"{W}tcPr")
                span, shade, vmerge = 1, None, None
                if tcpr is not None:
                    gs = tcpr.find(f"{W}gridSpan")
                    if gs is not None:
                        span = int(gs.get(f"{W}val", "1"))
                    sh = tcpr.find(f"{W}shd")
                    if sh is not None and sh.get(f"{W}fill") not in (None, "auto"):
                        shade = (sh.get(f"{W}fill") or "").upper()
                    vm = tcpr.find(f"{W}vMerge")
                    if vm is not None:
                        vmerge = vm.get(f"{W}val", "continue")
                cells.append({"items": self.container(tc), "span": span, "shade": shade, "vmerge": vmerge})
            rows.append({"header": header, "height": height, "cells": cells})
        return {"kind": "tbl", "grid": grid, "rows": rows}

    # ---- contenedor (cuerpo, celda, caja de texto, sdt)
    def container(self, node: ET.Element) -> list[dict]:
        items: list[dict] = []
        for child in node:
            if child.tag == f"{W}p":
                items.append(self.paragraph(child))
            elif child.tag == f"{W}tbl":
                items.append(self.table(child))
            elif child.tag == f"{W}sdt":
                content = child.find(f"{W}sdtContent")
                if content is not None:
                    items.append({"kind": "sdt", "items": self.container(content)})
        return items


# --------------------------------------------------------------------------- campos y marcas

RE_X = re.compile(r"X{5,}")
RE_BLANK = re.compile(r"_{3,}")
RE_DATE = re.compile(r"xx de xxx del año 20xx", re.I)
RE_CHOICE = re.compile(r"\(?ACHS[,\s-]+IST[,\s-]+MUTUAL\)?", re.I)
RE_COMPANY = re.compile(r"NOMBRE DE LA EMPRESA", re.I)


class Ctx:
    def __init__(self, doc_type: str):
        self.doc_type = doc_type
        # En el RIOHS el resaltado marca "ajustar / revisar"; en las otras 4 plantillas, "completar".
        self.highlight_kind = "review" if doc_type == "RIOHS" else "required"
        self.patterns = doc_type == "RIOHS"
        self.skip_blanks = False  # en el registro de entrega los guiones son para quien firma


def field_run(text: str, kind: str, **extra) -> dict:
    hint = text.strip()
    if hint.startswith("[") and hint.endswith("]"):
        hint = hint[1:-1].strip()
    field = {"kind": kind, "hint": hint}
    field.update({k: v for k, v in extra.items() if v})
    return {"text": text, "field": field}


def split_plain(text: str, attrs: dict, ctx: Ctx) -> list[dict]:
    """Divide texto sin resaltar en tramos normales y campos (solo patrones del RIOHS)."""
    patterns = [(RE_X, "required", {"variable": "empresa"}), (RE_DATE, "required", {})]
    if not ctx.skip_blanks:
        patterns.append((RE_BLANK, "required", {}))
    patterns.append((RE_CHOICE, "choice", {"options": ["ACHS", "IST", "MUTUAL"]}))
    spans: list[tuple[int, int, str, dict]] = []
    for regex, kind, extra in patterns:
        for m in regex.finditer(text):
            if not any(s < m.end() and m.start() < e for s, e, _, _ in spans):
                spans.append((m.start(), m.end(), kind, extra))
    spans.sort()
    out, cursor = [], 0
    for start, end, kind, extra in spans:
        if start > cursor:
            out.append({"text": text[cursor:start], **attrs})
        piece = field_run(text[start:end], kind, **extra)
        piece.update(attrs)
        out.append(piece)
        cursor = end
    if cursor < len(text):
        out.append({"text": text[cursor:], **attrs})
    return out


def clean_attrs(attrs: dict) -> dict:
    return {k: v for k, v in attrs.items() if not k.startswith("_")}


def build_runs(tokens: list[dict], ctx: Ctx) -> list[dict]:
    runs: list[dict] = []
    for tok in tokens:
        if "text" not in tok:
            continue
        attrs = tok["attrs"]
        marks = clean_attrs(attrs)
        text = tok["text"]
        if attrs.get("_hl"):
            kind = "example" if re.match(r"^\s*\[\s*Ej", text, re.I) else ctx.highlight_kind
            extra = {"variable": "empresa"} if RE_COMPANY.search(text) else {}
            piece = field_run(text, kind, **extra)
            piece.update(marks)
            runs.append(piece)
        elif ctx.patterns:
            runs.extend(split_plain(text, marks, ctx))
        else:
            runs.append({"text": text, **marks})
    merged: list[dict] = []
    for run in runs:
        prev = merged[-1] if merged else None
        if prev and "field" not in run and "field" not in prev and {k: v for k, v in prev.items() if k != "text"} == {
            k: v for k, v in run.items() if k != "text"
        }:
            prev["text"] += run["text"]
        else:
            merged.append(run)
    return merged


def plain(tokens: list[dict]) -> str:
    return "".join(t.get("text", "") for t in tokens)


def is_instruction(para: dict) -> bool:
    texts = [t for t in para["tokens"] if t.get("text", "").strip()]
    if not texts:
        return False
    return all(
        t["attrs"].get("italic") and (t["attrs"].get("_hl") or t["attrs"].get("_color") == NOTE_COLOR) for t in texts
    )


def is_all_bold(para: dict) -> bool:
    texts = [t for t in para["tokens"] if t.get("text", "").strip()]
    return bool(texts) and all(t["attrs"].get("bold") for t in texts)


# --------------------------------------------------------------------------- bloques


def paragraph_blocks(para: dict, ctx: Ctx) -> list[dict]:
    """Párrafo -> [párrafo, imágenes, cajas, saltos de página]."""
    blocks: list[dict] = []
    segments: list[list[dict]] = [[]]
    for tok in para["tokens"]:
        if tok.get("pageBreak"):
            segments.append([])
        else:
            segments[-1].append(tok)
    if para["pageBreakBefore"]:
        blocks.append({"type": "pageBreak"})
    for index, seg in enumerate(segments):
        if index > 0:
            blocks.append({"type": "pageBreak"})
        if plain(seg).strip():
            block: dict = {"type": "paragraph", "runs": build_runs(seg, ctx)}
            if para["align"]:
                block["align"] = para["align"]
            blocks.append(block)
    for image in para["images"]:
        blocks.append({"type": "image", **image})
    for box in para["boxes"]:
        inner, _ = build_blocks(box, ctx, allow_guidance=False)
        if inner:
            blocks.append({"type": "box", "blocks": inner})
    return blocks


def table_block(tbl: dict, ctx: Ctx) -> dict:
    rows = []
    for row in tbl["rows"]:
        cells = []
        for cell in row["cells"]:
            blocks, _ = build_blocks(cell["items"], ctx, allow_guidance=False)
            out: dict = {"blocks": blocks}
            if cell["span"] > 1:
                out["colSpan"] = cell["span"]
            if cell["vmerge"]:
                out["vMerge"] = cell["vmerge"]
            if cell["shade"]:
                out["shade"] = cell["shade"]
            cells.append(out)
        out_row: dict = {"cells": cells}
        if row["height"]:
            out_row["minHeight"] = row["height"]
        rows.append(out_row)
    header_rows = 0
    for row in tbl["rows"]:
        if not row["header"]:
            break
        header_rows += 1
    block: dict = {"type": "table", "headerRows": header_rows, "rows": rows}
    if tbl["grid"]:
        block["colWidths"] = tbl["grid"]
    only = rows[0]["cells"] if len(rows) == 1 else []
    if len(rows) == 1 and len(only) == 1 and not only[0]["blocks"]:
        block["role"] = "frame"
    elif header_rows == 0 and rows and all(r["cells"] and r["cells"][0].get("shade") for r in rows):
        block["role"] = "keyvalue"
    return block


def build_blocks(items: list[dict], ctx: Ctx, allow_guidance: bool = True) -> tuple[list[dict], list[str]]:
    """Convierte ítems leídos en bloques. Devuelve (bloques, notas de instrucción)."""
    blocks: list[dict] = []
    guidance: list[str] = []
    stack: list[dict] = []  # pila de listas abiertas: {"block", "num", "ilvl", "last"}
    counters: dict[tuple[str, int], int] = {}

    def close_lists() -> None:
        stack.clear()

    for item in items:
        if item["kind"] == "sdt":
            close_lists()
            inner, inner_guidance = build_blocks(item["items"], ctx, allow_guidance)
            blocks.extend(inner)
            guidance.extend(inner_guidance)
            continue
        if item["kind"] == "tbl":
            close_lists()
            blocks.append(table_block(item, ctx))
            continue
        para = item
        if para["style"] in TOC_STYLES:
            continue
        if para["num"]:
            num_id, ilvl = para["num"]
            info = ctx_pkg_list_level(num_id, ilvl)
            ordered = info["fmt"] != "bullet"
            runs = build_runs(para["tokens"], ctx)
            if not runs and not para["images"]:
                continue
            for key in [k for k in counters if k[0] == num_id and k[1] > ilvl]:
                counters.pop(key)
            counters[(num_id, ilvl)] = counters.get((num_id, ilvl), info["start"] - 1) + 1
            while stack and (stack[-1]["ilvl"] > ilvl or (stack[-1]["ilvl"] == ilvl and stack[-1]["num"] != num_id)):
                stack.pop()
            entry = {"runs": runs}
            if stack and stack[-1]["ilvl"] == ilvl and stack[-1]["num"] == num_id:
                stack[-1]["block"]["items"].append(entry)
                stack[-1]["last"] = entry
            elif stack and ilvl > stack[-1]["ilvl"]:
                nested = {"type": "list", "ordered": ordered, "items": [entry]}
                if ordered and counters[(num_id, ilvl)] > 1:
                    nested["start"] = counters[(num_id, ilvl)]
                stack[-1]["last"].setdefault("children", []).append(nested)
                stack.append({"block": nested, "num": num_id, "ilvl": ilvl, "last": entry})
            else:
                new_list = {"type": "list", "ordered": ordered, "items": [entry]}
                if ordered and counters[(num_id, ilvl)] > 1:
                    new_list["start"] = counters[(num_id, ilvl)]
                blocks.append(new_list)
                stack.append({"block": new_list, "num": num_id, "ilvl": ilvl, "last": entry})
            for image in para["images"]:
                entry.setdefault("children", []).append({"type": "image", **image})
            continue
        close_lists()
        if allow_guidance and is_instruction(para):
            guidance.append(plain(para["tokens"]).strip())
            continue
        blocks.extend(paragraph_blocks(para, ctx))
    return blocks, guidance


_PKG: Package | None = None


def ctx_pkg_list_level(num_id: str, ilvl: int) -> dict:
    assert _PKG is not None
    return _PKG.list_level(num_id, ilvl)


# --------------------------------------------------------------------------- nodos


class IdMaker:
    def __init__(self) -> None:
        self.seen: dict[str, int] = {}

    def make(self, kind: str, label: str, title: str, hint: str | None = None) -> str:
        raw = hint or f"{kind} {label or title}"
        decomposed = unicodedata.normalize("NFD", raw.lower().replace("º", "").replace("°", ""))
        ascii_text = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
        base = re.sub(r"-{2,}", "-", re.sub(r"[^a-z0-9]+", "-", ascii_text)).strip("-")[:60] or kind
        count = self.seen.get(base, 0) + 1
        self.seen[base] = count
        return base if count == 1 else f"{base}-{count}"


def new_node(ids: IdMaker, kind: str, label: str, title: str, numbering: str, hint: str | None = None, **extra) -> dict:
    node = {
        "id": ids.make(kind, label, title, hint),
        "kind": kind,
        "label": label,
        "numbering": numbering,
        "title": title,
        "body": [],
        "children": [],
    }
    node.update(extra)
    return node


def flush(node: dict | None, items: list[dict], ctx: Ctx, sink: list[str]) -> None:
    if not items:
        return
    blocks, guidance = build_blocks(items, ctx)
    if node is None:
        sink.extend(guidance)
        return
    node["body"].extend(blocks)
    if guidance:
        node.setdefault("guidance", []).extend(guidance)


def strip_accents(text: str) -> str:
    table = str.maketrans("ÁÉÍÓÚáéíóúÑñ", "AEIOUaeiouNn")
    return text.translate(table)


# ---- documentos con secciones numeradas (Política, Instructivo, PTS, Plan de Emergencias)

NUM_HEAD = re.compile(r"^(\d+(?:\.\d+)*)\.?\s+(\S.*)$")
ANNEX_HEAD = re.compile(r"^(Anexo\s+\d+\.?)\s*(.*)$", re.I)


def heading_level(para: dict) -> int:
    if para["style"] in H1_STYLES:
        return 1
    if para["style"] in H2_STYLES:
        return 2
    text = plain(para["tokens"]).strip()
    if not para["style"] and not para["num"] and is_all_bold(para) and NUM_HEAD.match(text) and len(text) <= 90:
        return 1
    return 0


def build_generic(items: list[dict], ctx: Ctx, doc_guidance: list[str]) -> list[dict]:
    ids = IdMaker()
    top: list[dict] = []
    section: dict | None = None
    sub: dict | None = None
    target: dict | None = None
    buffer: list[dict] = []
    preface: list[dict] = []

    def close() -> None:
        nonlocal buffer
        if target is None:
            preface.extend(buffer)
        else:
            flush(target, buffer, ctx, doc_guidance)
        buffer = []

    for item in items:
        if item["kind"] != "p":
            buffer.append(item)
            continue
        text = plain(item["tokens"]).strip()
        level = heading_level(item)
        if level and text:
            close()
            annex = ANNEX_HEAD.match(text)
            numbered = NUM_HEAD.match(text)
            if level == 1:
                if annex:
                    node = new_node(ids, "annex", annex.group(1), annex.group(2), "fixed")
                elif numbered:
                    label, title = numbered.group(1) + ".", numbered.group(2)
                    key = strip_accents(title).lower()
                    kind = (
                        "changelog" if key.startswith("control de cambios")
                        else "approval" if key.startswith("aprobacion")
                        else "section"
                    )
                    node = new_node(ids, kind, label, title, "auto")
                else:
                    node = new_node(ids, "cover", "", text, "fixed")
                top.append(node)
                section, sub, target = node, None, node
            else:
                numbered = NUM_HEAD.match(text)
                label, title = (numbered.group(1), numbered.group(2)) if numbered else ("", text)
                node = new_node(ids, "subsection", label, title, "auto")
                (section["children"] if section else top).append(node)
                sub, target = node, node
            continue
        if (
            target is not None
            and not item["style"]
            and not item["num"]
            and is_all_bold(item)
            and 0 < len(text) <= 60
            and not text.endswith((".", ":"))
        ):
            close()
            node = new_node(ids, "subheading", "", text, "fixed")
            (sub or section)["children"].append(node)
            target = node
            continue
        buffer.append(item)
    close()

    # Lo anterior al primer encabezado: notas (guidance del documento) y fichas de identificación.
    if preface:
        blocks, guidance = build_blocks(preface, ctx)
        doc_guidance.extend(guidance)
        if blocks:
            top.insert(0, new_node(ids, "cover", "", "", "fixed", body=blocks))
    return top


def partition_generic(nodes: list[dict]) -> dict:
    back_kinds = {"changelog", "approval", "annex"}
    front = [n for n in nodes if n["kind"] == "cover"]
    back = [n for n in nodes if n["kind"] in back_kinds]
    body = [n for n in nodes if n["kind"] not in back_kinds and n["kind"] != "cover"]
    return {"front": front, "body": body, "back": back}


# ---- RIOHS

ART_RE = re.compile(
    r"^\s*(?P<label>(?:ART[ÍI]CULO|Art[íi]culo)\s*(?:N[º°o]\.?\s*)?(?P<num>\d+)\s*[º°]?\s*(?P<bis>bis)?\s*[:.\-–])\s*",
    re.I,
)
# Sin separador: la fuente tiene "Artículo Nº 1957 Definición general" (falta el ":"). Solo se acepta
# cuando el rótulo va en negrita, para no confundir referencias dentro de un párrafo.
ART_LOOSE_RE = re.compile(
    r"^\s*(?P<label>(?:ART[ÍI]CULO|Art[íi]culo)\s*(?:N[º°o]\.?\s*)?(?P<num>\d+)\s*[º°]?\s*(?P<bis>bis)?)\s+(?=\S)",
    re.I,
)
TITLE_RE = re.compile(
    r"^\s*(?P<label>T[ÍI]TULO\s+(?P<num>\d+|[IVXLC]+)(?:\s*\(?\s*(?P<bis>BIS)\s*\)?)?\s*:?)\s*(?P<title>.*)$", re.I
)
CHAPTER_RE = re.compile(r"^\s*(?P<label>CAP[ÍI]TULO\s+[IVXLC]+\s*:?)\s*(?P<title>.*)$", re.I)


def cut_runs(runs: list[dict], count: int) -> list[dict]:
    """Quita los primeros `count` caracteres (y espacios siguientes) de una lista de runs."""
    out: list[dict] = []
    remaining = count
    for run in runs:
        text = run["text"]
        if remaining >= len(text):
            remaining -= len(text)
            continue
        if remaining:
            text = text[remaining:]
            remaining = 0
        if not out:
            text = text.lstrip()
        if text:
            out.append({**run, "text": text})
    return out


def issue(code: str, message: str) -> dict:
    return {"code": code, "message": message}


def flatten_texts(blocks: list[dict]) -> list[str]:
    lines: list[str] = []
    for block in blocks:
        if block["type"] == "paragraph":
            lines.append("".join(r["text"] for r in block["runs"]))
        elif block["type"] == "box":
            lines.extend(flatten_texts(block["blocks"]))
        elif block["type"] == "table":
            for row in block["rows"]:
                for cell in row["cells"]:
                    lines.extend(flatten_texts(cell["blocks"]))
    return lines


def build_riohs(items: list[dict], ctx: Ctx, doc_guidance: list[str]) -> dict:
    ids = IdMaker()
    front: list[dict] = []
    body: list[dict] = []
    back: list[dict] = []

    state = {"chapter": None, "title": None, "article": None, "target": None, "in_preamble": False}
    buffer: list[dict] = []
    record_items: list[dict] = []
    in_record = False
    seen_toc = False

    def close() -> None:
        nonlocal buffer
        if state["target"] is None:
            buffer = []
            return
        flush(state["target"], buffer, ctx, doc_guidance)
        buffer = []

    def open_node(node: dict, parent_list: list[dict]) -> None:
        close()
        parent_list.append(node)
        state["target"] = node

    for item in items:
        if item["kind"] == "sdt" and not front:
            blocks, _ = build_blocks(item["items"], ctx)
            title = ""
            for line in flatten_texts(blocks):
                if "REGLAMENTO INTERNO" in line.upper():
                    title = line
            front.append(new_node(ids, "cover", "", title, "fixed", body=blocks))
            in_record = True
            continue
        if item["kind"] == "p" and item["style"] in TOC_STYLES:
            seen_toc = True
            in_record = False
            continue
        if in_record:
            record_items.append(item)
            continue
        if not seen_toc and state["target"] is None:
            continue
        if item["kind"] != "p":
            buffer.append(item)
            continue

        raw = plain(item["tokens"])  # los offsets de cut_runs son relativos al texto sin recortar
        text = raw.strip()
        style = item["style"]

        if style in H2_STYLES and re.match(r"^PRE[ÁA]MBULO", text, re.I):
            node = new_node(ids, "preamble", "", text, "fixed")
            open_node(node, body)
            state.update(chapter=None, title=None, in_preamble=True, preamble=node)
            continue
        m = CHAPTER_RE.match(text) if style in H1_STYLES else None
        if m:
            roman = re.search(r"CAP[ÍI]TULO\s+([IVXLC]+)", m.group("label"), re.I).group(1).lower()
            node = new_node(ids, "chapter", m.group("label"), m.group("title"), "fixed", hint=f"cap-{roman}")
            open_node(node, body)
            state.update(chapter=node, title=None, in_preamble=False)
            continue
        m = TITLE_RE.match(text) if style in H2_STYLES else None
        if m:
            node = new_node(
                ids, "title", m.group("label").strip(), m.group("title").strip(), "fixed",
                hint=f"tit-{m.group('num')}{'-bis' if m.group('bis') else ''}",
            )
            node["meta"] = {"number": m.group("num"), "bis": bool(m.group("bis"))}
            open_node(node, state["chapter"]["children"] if state["chapter"] else body)
            state["title"] = node
            continue
        m = ART_RE.match(raw)
        if not m and item["tokens"] and item["tokens"][0]["attrs"].get("bold"):
            m = ART_LOOSE_RE.match(raw)
        if m and style not in TOC_STYLES:
            runs = build_runs(item["tokens"], ctx)
            node = new_node(
                ids, "article", m.group("label").strip(), "", "fixed",
                hint=f"art-{m.group('num')}{'-bis' if m.group('bis') else ''}", inlineLabel=True,
            )
            node["meta"] = {"number": int(m.group("num")), "bis": bool(m.group("bis"))}
            node["body"] = [{"type": "paragraph", "runs": cut_runs(runs, m.end())}] if cut_runs(runs, m.end()) else []
            if item["align"] and node["body"]:
                node["body"][0]["align"] = item["align"]
            parent = state["title"] or state["chapter"]
            close()
            (parent["children"] if parent else body).append(node)
            state["article"], state["target"] = node, node
            for image in item["images"]:
                node["body"].append({"type": "image", **image})
            continue
        if style in H4_STYLES and text:
            parent = state["title"] or state["chapter"]
            node = new_node(ids, "subheading", "", text, "fixed")
            close()
            (parent["children"] if parent else body).append(node)
            state["article"], state["target"] = None, node
            continue
        if state["in_preamble"] and not style and not item["num"] and 0 < len(text) <= 60 and not text.endswith((".", ":", ";")):
            node = new_node(ids, "subheading", "", text, "fixed")
            close()
            state["preamble"]["children"].append(node)
            state["target"] = node
            continue
        if re.match(r"^DISTRIBUCI[ÓO]N\s*:?$", text) and not style:
            node = new_node(ids, "section", "", text, "fixed")
            close()
            back.append(node)
            state["target"] = node
            state["title"] = state["article"] = None
            continue
        buffer.append(item)
    close()

    # Registro de entrega: en la fuente va al inicio; en LifeOn va AL FINAL, independiente de la estructura.
    ctx.skip_blanks = True
    blocks, _ = build_blocks(record_items, ctx, allow_guidance=False)
    ctx.skip_blanks = False
    record_title = ""
    if blocks and blocks[0]["type"] == "paragraph":
        record_title = "".join(r["text"] for r in blocks[0]["runs"])
        blocks = blocks[1:]
    back.append(new_node(ids, "record", "", record_title, "fixed", body=blocks))
    return {"front": front, "body": body, "back": back}


# ---- anomalías de la fuente (se conservan; solo se señalan)

SPELLING = [("HIGENE", "HIGIENE"), ("PREAMBULO", "PREÁMBULO")]


def node_text(node: dict) -> str:
    parts = [node.get("label", ""), node.get("title", "")]

    def blocks_text(blocks: list[dict]) -> None:
        for block in blocks:
            if block["type"] == "paragraph":
                parts.append("".join(r["text"] for r in block["runs"]))
            elif block["type"] == "list":
                for entry in block["items"]:
                    parts.append("".join(r["text"] for r in entry["runs"]))
                    blocks_text(entry.get("children", []))
            elif block["type"] == "table":
                for row in block["rows"]:
                    for cell in row["cells"]:
                        blocks_text(cell["blocks"])
            elif block["type"] == "box":
                blocks_text(block["blocks"])

    blocks_text(node["body"])
    return "\n".join(parts)


def walk_nodes(nodes: list[dict]):
    for node in nodes:
        yield node
        yield from walk_nodes(node["children"])


def annotate_riohs(tree: dict) -> None:
    def add(node: dict, code: str, message: str) -> None:
        node.setdefault("issues", []).append(issue(code, message))

    prev_title_main = 0
    expected_article = 1
    last_article = 0
    for node in walk_nodes(tree["body"] + tree["back"]):
        kind = node["kind"]
        head = f"{node.get('label', '')} {node.get('title', '')}"
        for wrong, right in SPELLING:
            if wrong in head.upper():
                add(node, "SPELLING", f'La fuente escribe "{wrong}"; probablemente es "{right}".')
        if kind == "title":
            if re.match(r"^T[ÍI]TULO\b", node["title"], re.I):
                add(node, "TITLE_LABEL_DUPLICATED", f'El rótulo se repite en el texto del título: "{node["title"][:60]}".')
            if node["label"].upper().startswith("TITULO"):
                add(node, "SPELLING", 'La fuente escribe "TITULO" sin tilde.')
            number = node["meta"]["number"]
            if number.isdigit() and not node["meta"]["bis"]:
                value = int(number)
                if value > prev_title_main + 1 and prev_title_main:
                    missing = ", ".join(str(n) for n in range(prev_title_main + 1, value))
                    add(node, "TITLE_GAP", f"Faltan en la numeración original los títulos: {missing}.")
                prev_title_main = max(prev_title_main, value)
        if kind == "article":
            number, bis = node["meta"]["number"], node["meta"]["bis"]
            if not bis:
                if number == expected_article:
                    expected_article += 1
                elif number == last_article:
                    add(node, "ARTICLE_DUPLICATED", f"El artículo {number} aparece más de una vez en la fuente.")
                elif 0 < number - expected_article <= 5:
                    add(node, "ARTICLE_GAP", f"Salta de {expected_article - 1} a {number}.")
                    expected_article = number + 1
                else:
                    add(node, "ARTICLE_NUMBER_SUSPECT", f"Número inesperado ({number}); se esperaba {expected_article}.")
                    expected_article += 1
                last_article = number
        text = node_text(node)
        if re.search(r"Anexo de Horarios|como ANEXO", text):
            add(node, "ANNEX_NOT_ATTACHED", "El texto remite a un anexo que no está incluido en la plantilla.")


# --------------------------------------------------------------------------- encabezados y pies


def header_footer(pkg: Package, doc_type: str, ctx: Ctx) -> dict:
    root = pkg.xml("word/document.xml")
    refs: dict[str, str] = {}
    for sect in root.iter(f"{W}sectPr"):
        for ref in list(sect.findall(f"{W}headerReference")) + list(sect.findall(f"{W}footerReference")):
            if ref.get(f"{W}type") == "default":
                refs[("header" if ref.tag.endswith("headerReference") else "footer")] = ref.get(f"{R}id", "")
    rels = pkg.rels("word/document.xml")
    meta: dict = {}
    parts: dict[str, list[dict]] = {}
    for name in sorted(n for n in pkg.zip.namelist() if re.match(r"word/(header|footer)\d+\.xml$", n)):
        reader = ParaReader(pkg, name, doc_type)
        blocks, _ = build_blocks(reader.container(pkg.xml(name)), ctx, allow_guidance=False)
        if blocks:
            parts[name.rsplit("/", 1)[-1].replace(".xml", "")] = blocks
    for role in ("header", "footer"):
        target = rels.get(refs.get(role, ""), "")
        key = target.rsplit("/", 1)[-1].replace(".xml", "")
        if key in parts:
            meta[role] = parts[key]
    meta["parts"] = parts
    flat = "\n".join(flatten_texts(meta.get("header", [])))
    for key, label in (("code", "Código"), ("version", "Versión"), ("date", "Fecha")):
        m = re.search(label + r":\s*\[?([^\]\n]+)\]?", flat)
        if m:
            meta[key] = m.group(1).strip()
    return meta


# --------------------------------------------------------------------------- principal


def extract(doc_type: str) -> dict:
    global _PKG
    path = SOURCE / FILES[doc_type]
    pkg = Package(path)
    _PKG = pkg
    shutil.rmtree(PUBLIC / doc_type, ignore_errors=True)
    ctx = Ctx(doc_type)
    reader = ParaReader(pkg, "word/document.xml", doc_type)
    root = pkg.xml("word/document.xml")
    items = reader.container(root.find(f"{W}body"))

    doc_guidance: list[str] = []
    if doc_type == "RIOHS":
        tree = build_riohs(items, ctx, doc_guidance)
        annotate_riohs(tree)
    else:
        tree = partition_generic(build_generic(items, ctx, doc_guidance))

    meta = header_footer(pkg, doc_type, ctx)
    if doc_guidance:
        meta["guidance"] = doc_guidance
    return {
        "format": "template-v2",
        "documentType": doc_type,
        "templateVersion": TEMPLATE_VERSION,
        "source": {"file": FILES[doc_type], "sha256": hashlib.sha256(path.read_bytes()).hexdigest()},
        "meta": meta,
        "front": tree["front"],
        "body": tree["body"],
        "back": tree["back"],
    }


def summarize(template: dict) -> str:
    nodes = list(walk_nodes(template["front"] + template["body"] + template["back"]))
    kinds: dict[str, int] = {}
    for node in nodes:
        kinds[node["kind"]] = kinds.get(node["kind"], 0) + 1
    issues = sum(len(n.get("issues", [])) for n in nodes)
    return f"{kinds} issues={issues}"


def main(argv: list[str]) -> int:
    wanted = argv or list(FILES)
    OUT.mkdir(parents=True, exist_ok=True)
    for doc_type in wanted:
        template = extract(doc_type)
        (OUT / f"{doc_type}.json").write_text(
            json.dumps(template, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
        print(f"{doc_type}: {summarize(template)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
