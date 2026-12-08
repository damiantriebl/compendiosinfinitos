import type { ReactNode } from "react";
import { machineLabel } from "./card-parts";

/**
 * El texto de una tarjeta con el poco Markdown que traen los textos de la SRD (`docs/specs/forge.md`, «Contenido de la
 * SRD»): párrafos separados por una línea en blanco, tablas con `|`, viñetas «• », `**negrita**` y `*cursiva*`. No es
 * un parser de Markdown: lo que no entiende queda como texto, y nada se interpreta como HTML.
 */

type Paragraph = { kind: "paragraph"; lines: string[] };
type List = { kind: "list"; items: string[] };
type Table = { kind: "table"; rows: string[][] };
type Block = Paragraph | List | Table;

const BULLET = "• ";
const TABLE_ROW = /^\|.*\|$/;
/** La fila que separa el encabezado del cuerpo: `| --- | :---: |`. */
const TABLE_RULE = /^\|(\s*:?-{3,}:?\s*\|)+$/;

const cells = (row: string) =>
  row
    .slice(1, -1)
    .split("|")
    .map((c) => c.trim());

/**
 * Parte el texto en bloques. Dentro de un trozo (entre líneas en blanco), las filas de una tabla seguidas son una
 * tabla y las líneas sueltas, un párrafo con saltos de línea. Las viñetas siguen la lista de antes aunque las separe una
 * línea en blanco, como en la SRD («• Amistad con los animales», línea en blanco, «• Miedo»).
 */
function blocks(text: string): Block[] {
  const out: Block[] = [];
  for (const chunk of text.replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    let current: Block | undefined;
    for (const raw of chunk.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      if (TABLE_ROW.test(line)) {
        if (TABLE_RULE.test(line)) continue;
        let table = current?.kind === "table" ? current : undefined;
        if (!table) out.push((table = { kind: "table", rows: [] }));
        table.rows.push(cells(line));
        current = table;
      } else if (line.startsWith(BULLET)) {
        const previous = current ?? out.at(-1);
        let list = previous?.kind === "list" ? previous : undefined;
        if (!list) out.push((list = { kind: "list", items: [] }));
        list.items.push(line.slice(BULLET.length).trim());
        current = list;
      } else {
        let paragraph = current?.kind === "paragraph" ? current : undefined;
        if (!paragraph) out.push((paragraph = { kind: "paragraph", lines: [] }));
        paragraph.lines.push(line);
        current = paragraph;
      }
    }
  }
  return out;
}

/** `**negrita**` y `*cursiva*` dentro de una línea. */
function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /\*\*(.+?)\*\*|\*(\S(?:.*?\S)?)\*/g;
  let at = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > at) parts.push(text.slice(at, match.index));
    parts.push(match[1] !== undefined ? <strong key={match.index}>{match[1]}</strong> : <em key={match.index}>{match[2]}</em>);
    at = match.index + match[0].length;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

/** Una tabla de la descripción: la primera fila es el encabezado. Se desplaza en horizontal si no entra. */
function TableBlock({ rows }: { rows: string[][] }) {
  const [head, ...body] = rows;
  if (!head) return null;
  return (
    <div className="max-w-full overflow-x-auto">
      <table className="w-full border-collapse text-left text-[16px] leading-snug">
        <thead>
          <tr className="border-b border-sepia">
            {head.map((cell, i) => (
              <th key={i} scope="col" className={`${machineLabel} px-2 py-1.5 align-bottom`}>
                {inline(cell)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, r) => (
            <tr key={r} className="border-b border-ink/10">
              {row.map((cell, i) => (
                <td key={i} className="px-2 py-1.5 align-top">
                  {inline(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RichText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3 text-[17px] leading-relaxed text-pretty">
      {blocks(text).map((block, i) => {
        switch (block.kind) {
          case "table":
            return <TableBlock key={i} rows={block.rows} />;
          case "list":
            return (
              <ul key={i} className="m-0 flex list-disc flex-col gap-1 pl-6">
                {block.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ul>
            );
          default:
            return (
              <p key={i} className="m-0">
                {block.lines.map((line, j) => (
                  <span key={j}>
                    {j > 0 && <br />}
                    {inline(line)}
                  </span>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
}
