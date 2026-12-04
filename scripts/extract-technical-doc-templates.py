"""Convierte las plantillas Word de Documentación Técnica en JSON editable.

La salida es la fuente de contenido del módulo. No resume ni reescribe el texto.
"""

from __future__ import annotations

import json
import re
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "resources" / "Plantillas Doc Preventiva"
OUT = ROOT / "data" / "technicalDocTemplates"

FILES = {
    "Instructivo": "Instructivo de Seguridad - Plantilla.docx",
    "PlanEmergencia": "Plan de Emergencias - Plantilla.docx",
    "PoliticaSST": "Politica SST - Plantilla DS44.docx",
    "PTS": "Procedimiento de Trabajo Seguro - Plantilla.docx",
    "RIOHS": "REGLAMENTO INTERNO DE ORDEN, HIGIENE Y SEGURIDAD (RIOHS) 2026 DS 44 V6.docx",
}

H1 = {"Heading1", "Ttulo1"}
H2 = {"Heading2", "Ttulo2", "Ttulo4"}
LIST_STYLES = {"ListParagraph", "Prrafodelista"}
SKIP_NOISE = {
    "2026",
    "ACTUALIZADO AL DS 44",
    "REGLAMENTO INTERNO DE ORDEN, HIGIENE Y SEGURIDAD (RIOHS)",
    "REGLAMENTO INTERNO DE ORDEN, HIGIENE Y SEGURIDAD",
}

PLAIN_HEADING = re.compile(r"^(?:\d+\.\s+\S.{1,70}|Anexo\s+\d+\..{0,80})$")


def collapse_repeats(text: str) -> str:
    text = text.replace("\u00a0", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" *\n *", "\n", text).strip()
    changed = True
    while changed and len(text) >= 8:
        changed = False
        compact = re.sub(r"\s+", "", text)
        for parts in (2, 3, 4):
            if len(compact) % parts != 0:
                continue
            size = len(compact) // parts
            chunk = compact[:size]
            if len(chunk) < 4 or chunk * parts != compact:
                continue
            # Recover a readable slice from the original when the duplicate has no separator.
            if text.replace(" ", "").replace("\n", "") == compact and chunk * parts == compact:
                # Prefer the first half of the spaced string when it also duplicates.
                half = len(text) // parts
                spaced = text[:half].strip()
                if re.sub(r"\s+", "", spaced) == chunk:
                    text = spaced
                else:
                    text = chunk
                changed = True
                break
    return text.strip()


def is_noise(text: str) -> bool:
    compact = re.sub(r"\s+", " ", text).strip()
    if compact in SKIP_NOISE:
        return True
    if re.fullmatch(r"20\d{2}", compact):
        return True
    return False


def para_text(paragraph: ET.Element) -> str:
    parts: list[str] = []
    for node in paragraph.iter():
        if node.tag == f"{W}t" and node.text:
            parts.append(node.text)
        elif node.tag == f"{W}tab":
            parts.append(" ")
        elif node.tag == f"{W}br":
            parts.append("\n")
    return collapse_repeats("".join(parts))


def style_of(paragraph: ET.Element) -> str:
    style = paragraph.find(f"{W}pPr/{W}pStyle")
    if style is None:
        return ""
    return style.get(f"{W}val") or ""


def is_instruction(text: str) -> bool:
    stripped = text.strip()
    return stripped.startswith("[Instrucción") or stripped.startswith("[Instruccion")


def is_plain_heading(text: str, style: str) -> bool:
    if style:
        return False
    if len(text) > 90 or text.endswith("."):
        return False
    return bool(PLAIN_HEADING.match(text))


def cell_text(cell: ET.Element) -> str:
    lines = []
    for paragraph in cell.findall(f"{W}p"):
        text = para_text(paragraph)
        if text and not is_noise(text):
            lines.append(text)
    return "\n".join(lines).strip()


def table_block(table: ET.Element) -> dict | None:
    rows: list[list[str]] = []
    for row in table.findall(f"{W}tr"):
        cells = [cell_text(cell) for cell in row.findall(f"{W}tc")]
        if any(cells):
            rows.append(cells)
    if not rows:
        return None
    width = max(len(row) for row in rows)
    rows = [row + [""] * (width - len(row)) for row in rows]
    header = False
    if len(rows) > 1:
        first = rows[0]
        has_marker = any(re.search(r"\[[^\[\]]+\]|X{5,}|_{3,}", cell) for cell in first)
        key_value = (
            len(first) == 2
            and len(rows) >= 3
            and all(len(row[0]) <= 48 for row in rows)
        )
        header = (
            not has_marker
            and not key_value
            and all(0 < len(cell) <= 70 for cell in first)
        )
    return {"type": "table", "header": header, "rows": rows}


def classify(document_type: str, title: str, level: int) -> tuple[bool, bool, str]:
    folded = title.lower()
    if re.search(r"anexo|comprobante de recepci", folded):
        return True, False, ""
    if document_type == "PlanEmergencia" and re.match(r"11\.\d+", title.strip()):
        return (
            True,
            False,
            "Procedimiento de una amenaza específica. Elimínelo si ese escenario no existe en el centro de trabajo.",
        )
    if document_type == "RIOHS" and re.search(
        r"veh[ií]culo|sala cuna|servicio militar|paternal|postnatal|delegado del personal|ropa de trabajo",
        folded,
    ):
        return (
            True,
            False,
            "Esta sección depende de la realidad de la empresa (beneficio, instalación o figura que puede no existir). Confirme antes de mantenerla.",
        )

    notes: list[tuple[str, str]] = []
    if document_type == "Instructivo":
        notes = [
            (r"identificaci", "Sin la identificación del equipo o la actividad, el instructivo no puede asignarse a un puesto de trabajo."),
            (r"protecci[oó]n personal", "El DS 44 exige informar los riesgos del puesto y las medidas de control, incluido el EPP, antes de ejecutar la tarea."),
            (r"^5\.|instrucciones", "Las instrucciones son el contenido mínimo que justifica el instructivo de trabajo seguro."),
            (r"prohibido", "Las prohibiciones específicas forman parte de la información que la persona debe conocer antes de la tarea."),
        ]
    elif document_type == "PTS":
        notes = [
            (r"identificaci", "La identificación vincula el procedimiento con la tarea, el lugar y los cargos que lo ejecutan."),
            (r"^1\.|objetivo", "El objetivo delimita la tarea que el procedimiento regula."),
            (r"^2\.|alcance", "El alcance define a quiénes aplica el procedimiento, incluidas empresas contratistas cuando corresponda."),
            (r"responsabil", "El DS 44 exige asignar responsabilidades de la gestión preventiva. Esta sección fija quién ejecuta y quién verifica."),
            (r"peligros|riesgos y medidas", "La información de peligros y medidas de control es contenido mínimo antes de realizar la tarea (DS 44)."),
            (r"desarrollo de la tarea", "La secuencia de trabajo es el núcleo del procedimiento de trabajo seguro."),
            (r"aprobaci", "La aprobación deja constancia de quién autoriza el procedimiento."),
        ]
    elif document_type == "PlanEmergencia":
        notes = [
            (r"^1\.|objetivo", "El artículo 19 del DS 44 exige un plan de emergencias, catástrofes y desastres por centro de trabajo."),
            (r"^2\.|alcance", "El plan debe identificar el centro de trabajo y a las personas que cubre."),
            (r"organizaci[oó]n para emergencias|roles", "El plan debe definir quién dirige la respuesta y cuáles son los roles."),
            (r"evacuaci", "La evacuación es parte de la respuesta exigida por el plan de emergencias."),
            (r"^11\. procedimientos", "Debe mantenerse al menos el procedimiento de las emergencias que el diagnóstico haya identificado."),
            (r"aprobaci", "La aprobación deja constancia de la vigencia del plan."),
        ]
    elif document_type == "PoliticaSST":
        notes = [
            (r"prop[oó]sito", "La política declara el compromiso de la empresa con la vida y la salud de las personas trabajadoras (DS 44)."),
            (r"alcance", "La política debe indicar a quiénes aplica."),
            (r"compromisos", "Los compromisos son la declaración sustantiva que la alta dirección debe aprobar y difundir."),
            (r"responsabil", "La política debe distinguir las responsabilidades de la gerencia, las jefaturas y las personas trabajadoras."),
            (r"aprobaci", "La política queda vigente cuando la aprueba quien representa a la empresa."),
        ]
    elif document_type == "RIOHS":
        if re.search(r"pre[aá]mbulo|disposiciones generales|obligaciones|prohibiciones|sanciones|jornada|remuneraciones|accidentes|informaci[oó]n de los riesgos|equipos de protecci[oó]n|higiene y seguridad", folded):
            return (
                False,
                True,
                "Sección habitual del reglamento interno de orden, higiene y seguridad (Código del Trabajo, arts. 153 y siguientes, y Ley 16.744, art. 67, en relación con el DS 44). Eliminarla puede dejar incompleto el reglamento.",
            )
        if level <= 2 and re.search(r"t[ií]tulo|cap[ií]tulo|pre[aá]mbulo", folded):
            return (
                False,
                True,
                "Forma parte de la estructura del reglamento interno. Confirme que no es exigible para esta organización antes de eliminarla.",
            )

    for pattern, note in notes:
        if re.search(pattern, folded):
            return False, True, note
    return False, False, ""


def heading_level(style: str, text: str, document_type: str) -> int | None:
    if style in H1:
        return 1
    if style in H2:
        return 2
    if document_type == "PoliticaSST" and is_plain_heading(text, style):
        return 1
    if document_type != "RIOHS" and style == "" and is_plain_heading(text, style) and text.lower().startswith("anexo"):
        return 1
    return None


def flush_list(blocks: list[dict], items: list[str]) -> None:
    if items:
        blocks.append({"type": "list", "items": items.copy()})
        items.clear()


def extract(document_type: str, path: Path) -> dict:
    root = ET.fromstring(zipfile.ZipFile(path).read("word/document.xml"))
    body = root.find(f"{W}body")
    if body is None:
        raise RuntimeError(f"Sin cuerpo: {path.name}")

    sections: list[dict] = []
    current: dict | None = None
    list_items: list[str] = []
    preamble: list[dict] = []

    def target() -> list[dict]:
        if current is None:
            return preamble
        return current["blocks"]

    def ensure_section(title: str, level: int) -> None:
        nonlocal current
        flush_list(target(), list_items)
        optional, normative, note = classify(document_type, title, level)
        current = {
            "templateSectionId": f"s{len(sections)}",
            "title": title,
            "level": level,
            "optional": optional,
            "normative": normative,
            "blocks": [],
        }
        if note:
            current["normativeNote"] = note
        sections.append(current)

    for child in list(body):
        tag = child.tag
        if tag == f"{W}sdt" or tag == f"{W}sectPr":
            continue
        if tag == f"{W}tbl":
            flush_list(target(), list_items)
            block = table_block(child)
            if block:
                target().append(block)
            continue
        if tag != f"{W}p":
            continue
        style = style_of(child)
        if style.startswith("TDC"):
            continue
        text = para_text(child)
        if not text or is_noise(text):
            continue
        level = heading_level(style, text, document_type)
        if level:
            ensure_section(text, level)
            continue
        if style in LIST_STYLES:
            list_items.append(text)
            continue
        flush_list(target(), list_items)
        block = {"type": "instruction", "text": text} if is_instruction(text) else {"type": "p", "text": text}
        target().append(block)

    flush_list(target(), list_items)

    if preamble:
        only_notes = all(block["type"] == "instruction" for block in preamble)
        if only_notes and sections:
            sections[0]["blocks"] = preamble + sections[0]["blocks"]
        else:
            blob = " ".join(
                block.get("text", "") for block in preamble if block["type"] != "table"
            )
            title = "Identificación"
            if "CONTROL DE ENTREGA" in blob or "TOMA DE CONOCIMIENTO" in blob:
                title = "Comprobante de recepción"
            optional, normative, note = classify(document_type, title, 1)
            if title == "Identificación" and document_type in {"Instructivo", "PTS", "PlanEmergencia"}:
                optional, normative = False, True
                note = note or "Identifica la tarea, el lugar o el centro de trabajo al que aplica el documento."
            cover = {
                "templateSectionId": "s-cover",
                "title": title,
                "level": 1,
                "optional": optional,
                "normative": normative,
                "blocks": preamble,
            }
            if note:
                cover["normativeNote"] = note
            sections.insert(0, cover)
            for index, section in enumerate(sections):
                if section["templateSectionId"] != "s-cover":
                    section["templateSectionId"] = f"s{index}"
            sections[0]["templateSectionId"] = "s0"
            for index, section in enumerate(sections[1:], start=1):
                section["templateSectionId"] = f"s{index}"

    sections = [section for section in sections if section["title"] or section["blocks"]]
    return {
        "documentType": document_type,
        "version": 1,
        "sourceFile": path.name,
        "sections": sections,
    }


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for document_type, filename in FILES.items():
        payload = extract(document_type, SOURCE / filename)
        target = OUT / f"{document_type}.json"
        target.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        placeholders = json.dumps(payload, ensure_ascii=False)
        marker_count = len(re.findall(r"\[[^\[\]\n]{2,180}\]|X{5,}|_{3,}", placeholders))
        print(
            f"{document_type}: sections={len(payload['sections'])} "
            f"bytes={target.stat().st_size} marker_like={marker_count}"
        )


if __name__ == "__main__":
    main()
