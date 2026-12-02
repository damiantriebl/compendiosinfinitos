/** Reemplaza `{clave}` en un texto del diccionario: `fill("Éxito {n}", { n: 1 })` → `"Éxito 1"`. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}
