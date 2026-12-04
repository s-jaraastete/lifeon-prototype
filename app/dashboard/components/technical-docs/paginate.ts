/**
 * Reparte un flujo HTML en hojas de alto fijo, como lo haría un procesador de texto.
 *
 * Recorre el flujo y copia cada bloque (párrafo, ítem de lista, fila de tabla…) a la hoja actual.
 * Si el bloque no cabe, abre una hoja nueva y vuelve a abrir ahí los contenedores que quedaron a
 * medias (sección, lista, tabla), repitiendo las filas de encabezado de las tablas y la numeración
 * de las listas ordenadas.
 *
 * Marcas que entiende el flujo:
 * - `data-force-break`: lo que sigue empieza en una hoja nueva.
 * - `data-break-before`: el elemento empieza en una hoja nueva.
 * - `data-keep-next`: el bloque no queda solo al pie de la hoja (títulos, rótulos de artículo).
 * - `data-atom`: el elemento no se divide.
 */

const CONTAINER_TAGS = new Set(["SECTION", "DIV", "NAV", "UL", "OL", "LI", "TABLE", "TBODY"]);

function isContainer(el: Element): boolean {
  if (!CONTAINER_TAGS.has(el.tagName) || el.children.length === 0) return false;
  if (el.hasAttribute("data-atom") || el.hasAttribute("data-box")) return false;
  // Un ítem de lista solo se divide si tiene una lista anidada.
  if (el.tagName === "LI" && !el.querySelector(":scope > ul, :scope > ol")) return false;
  // Texto suelto dentro del contenedor se perdería al recorrer solo sus elementos.
  return !Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
}

/** Posición del hijo directo de `parent` que contiene a `el`. */
function childIndex(parent: Element, el: Element): number {
  return Array.from(parent.children).findIndex((child) => child === el || child.contains(el));
}

/** Filas iniciales de la tabla formadas solo por celdas de encabezado, a repetir antes de `next`. */
function headerRows(tbody: Element, next: Element): Element[] {
  const head: Element[] = [];
  for (const row of Array.from(tbody.children)) {
    if (row.children.length && Array.from(row.children).every((cell) => cell.tagName === "TH")) head.push(row);
    else break;
  }
  // Solo se repiten si la tabla sigue desde la hoja anterior: no si lo que pasa a la hoja nueva es el propio encabezado o algo previo a la tabla.
  return childIndex(tbody, next) < head.length ? [] : head;
}

/**
 * @param source flujo a repartir (no se modifica).
 * @param newPage crea una hoja y devuelve su área de contenido, de alto fijo y `overflow: hidden`.
 * @returns el área de contenido de cada hoja creada.
 */
export function paginate(source: Element, newPage: () => HTMLElement): HTMLElement[] {
  const pages: HTMLElement[] = [];
  const stack: { src: Element; dst: Element }[] = [];
  let content: HTMLElement = newPage();
  pages.push(content);
  let count = 0;
  let forceNext = false;
  let keep: { src: Element; clone: Element }[] = [];

  const current = () => stack.at(-1)?.dst ?? content;
  const overflows = () => content.scrollHeight > content.clientHeight + 1;

  const open = (pending: Element) => {
    content = newPage();
    pages.push(content);
    count = 0;
    keep = [];
    let parent: Element = content;
    stack.forEach((entry, i) => {
      const shell = entry.src.cloneNode(false) as Element;
      const next = stack[i + 1]?.src ?? pending;
      if (entry.src.tagName === "OL") {
        const before = Array.from(entry.src.children).slice(0, childIndex(entry.src, next)).filter((c) => c.tagName === "LI").length;
        (shell as HTMLOListElement).start = ((entry.src as HTMLOListElement).start || 1) + before;
      }
      if (entry.src.tagName === "TBODY") headerRows(entry.src, next).forEach((row) => shell.appendChild(row.cloneNode(true)));
      parent.appendChild(shell);
      entry.dst = shell;
      parent = shell;
    });
  };

  const place = (el: Element) => {
    if (forceNext && count > 0) open(el);
    forceNext = false;
    const clone = el.cloneNode(true) as Element;
    current().appendChild(clone);
    // shortcut: un bloque más alto que una hoja entera se recorta; dividirlo por líneas si aparece en una plantilla real.
    if (overflows() && count > keep.length) {
      clone.remove();
      const moving = keep;
      moving.forEach((k) => k.clone.remove());
      open(moving[0]?.src ?? el);
      keep = moving.map((k) => {
        const depth = stack.findIndex((entry) => entry.src === k.src.parentElement);
        const parent = depth >= 0 ? stack[depth].dst : content;
        const moved = k.src.cloneNode(true) as Element;
        parent.insertBefore(moved, stack[depth + 1]?.dst ?? null);
        count++;
        return { src: k.src, clone: moved };
      });
      current().appendChild(clone);
    }
    count++;
    if (el.hasAttribute("data-keep-next")) keep.push({ src: el, clone });
    else keep = [];
  };

  const visit = (src: Element) => {
    for (const child of Array.from(src.children)) {
      if (child.hasAttribute("data-force-break")) {
        forceNext = true;
        continue;
      }
      if (child.hasAttribute("data-break-before")) forceNext = true;
      if (!isContainer(child)) {
        place(child);
        continue;
      }
      if (forceNext && count > 0) open(child);
      forceNext = false;
      const shell = child.cloneNode(false) as Element;
      current().appendChild(shell);
      stack.push({ src: child, dst: shell });
      visit(child);
      stack.pop();
    }
  };

  visit(source);
  return pages;
}
