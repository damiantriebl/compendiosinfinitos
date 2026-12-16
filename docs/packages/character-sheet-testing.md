---
title: "Hoja de personaje: tests"
sidebar_label: "Hoja: tests"
sidebar_position: 14
description: Qué cubre cada test de @repo/character-sheet (codegen, idiomas, medidas, primitivas y secciones), cómo se corren y qué protege cada uno.
---

`@repo/character-sheet` tiene 18 archivos de test con Vitest (144 tests al 2026-12-13), todos en jsdom con Testing
Library. No hay snapshots de HTML: los tests buscan controles por `name`, rol o nombre accesible y leen el estado de
la hoja. El e2e de Playwright que comprueba que cada control queda sobre su bbox está en `apps/web` (ver
[la página del paquete](./character-sheet.md#cómo-lo-usa-appsweb)).

## Cómo se usa

```bash
# Todo el paquete (lo mismo que corre turbo en `pnpm test`)
pnpm --filter @repo/character-sheet test

# Un archivo
pnpm --filter @repo/character-sheet exec vitest run src/sections/forge-fields.test.tsx

# Un test por nombre
pnpm --filter @repo/character-sheet exec vitest run src/generated/fields.test.ts -t "multiline rule"
```

`vitest.config.ts` usa el plugin de React, el entorno `jsdom` y toma `src/**/*.test.{ts,tsx}`. En `turbo.json`, la
tarea `test` depende de `^check-types` (los tipos de los paquetes de los que depende), ver [Tooling](./tooling.md).

## El flujo paso a paso

```mermaid
flowchart LR
  MAP["source/dnd-2024-sheet.map.json + source/i18n"] --> GEN["scripts/gen.mjs: generate()"]
  GEN -->|"en memoria"| CMP{"¿igual a lo commiteado?"}
  COMMIT["src/generated/*.gen.ts, sheet.schema.json, fields.py"] --> CMP
  CMP -->|"fields.test.ts"| OK1["codegen al día"]
  FIELDS["FIELDS"] --> SEC["sections/*.test.tsx: cada campo tiene su control"]
  SEC --> OK2["ningún campo cae en el control genérico"]
  WS["WithSheet + StateSpy (test-utils)"] --> PRIM["primitives/*.test.tsx"]
  WS --> SEC
```

1. **Codegen**: `src/generated/fields.test.ts` importa `generate`, `readMap` y `readCheckboxes` de `scripts/gen.mjs`,
   regenera en memoria y compara texto contra texto con lo commiteado.
2. **Idiomas**: `src/localization.test.ts` valida las traducciones con `checkTranslations` y las funciones de
   `localization.ts`; `sections/locale.test.tsx` mide que los textos de la decoración entren en su lugar.
3. **Primitivas**: cada control se monta dentro de `WithSheet` (`primitives/test-utils.tsx`), un `SheetProvider` que
   además vuelca el estado en un `<pre data-testid="state">`. Los tests leen ese JSON para verificar qué se escribió.
4. **Secciones**: recorren `FIELDS` y comprueban que cada `renderXxx` devuelve un control para sus campos y
   `undefined` para los demás, con `name` y `data-pdf-id` correctos.
5. **Catálogo y Forja**: usan pickers falsos (`CatalogPicker` con `search`, `pick`, `create` y `recompute` de
   prueba) y esperan con `waitFor` a que la hoja escriba.

## Qué cubre cada archivo

| Archivo | Qué protege |
|---|---|
| `src/generated/fields.test.ts` | 414 campos con `key`, `pdfId` y nombre accesible únicos (también por idioma); claves de tabla y formas; la regla de multilínea (`equipment` y `chronicle` sí, las notas de armas y conjuros no); que la página 3 tenga `pdf_id` sintéticos (`textarea_p3_<clave>`) y no entre en `fields.py`; y que regenerar dé **exactamente** lo commiteado: `fields.gen.ts` y `sheet.schema.json` siempre, `fields.py` y `__init__.py` solo si hay Python con `pypdf` (`test.skipIf(!hasPypdf)`). |
| `src/localization.test.ts` | Que cada idioma de `LOCALES` menos `es` tenga su JSON; que `en` y `pt` cubran todas las claves; que `checkTranslations` reporte lo que falta y lo que sobra; 414 labels y nombres únicos por idioma; que el español sea el mapa; terminología oficial (`Deslocamento`, `PL (platina)`); y el respaldo de un campo fuera del mapa (`extra.custom` → su label o su clave). |
| `src/measurements.test.ts` | `pt(12)` es `calc(12 * var(--sheet-pt))` y `position` usa esa unidad. |
| `src/primitives/controls.test.tsx` | `TextField` (atributos, estado, variante numérica, `aria-label` propio), solo lectura (texto `readonly`, casillas que no cambian), marca de desborde de `TextArea`, `Marker` con clic y con Espacio, y el ciclo triestado 0 → 1 → 2 → 0 que escribe la casilla y `extra.expertise.<clave>`. |
| `src/primitives/decoration.test.tsx` | `beveledPath` corta las cuatro esquinas; las piezas SVG son decorativas y `Heading` usa `<text>`. |
| `src/primitives/combo-field.test.tsx` | Tramos «Guerrero 3 / Mago 2» (`lastSegment`, `replaceLastSegment`, `appendSegment`), lista con filtro sin tildes, homebrew, teclado, botón «+», sin opciones = input común, solo lectura y opciones tomadas del `SheetProvider`. |
| `src/primitives/number-field.test.tsx` | Funciones de `number-format.ts` (qué se acepta al escribir, normalizar al salir, pasos); `NumberField` (no entran letras, flechas y Shift, signo, velocidad de a 1,5 m o 5 ft según idioma, solo lectura); `SelectField` (valor corto en la hoja, nombre largo en la lista, valor viejo conservado, deshabilitado en solo lectura). |
| `src/primitives/markdown-area.test.tsx` | Vista formateada con el texto crudo en el textarea; foco = edición cruda; solo lectura = siempre formateado; vacío = textarea; marca de desborde; el recuadro `inset` (retrato) se dibuja una vez y sobrevive al pasar de leer a editar. |
| `src/primitives/live-values.test.tsx` | Cada `liveValues` nuevo reemplaza el estado; el mismo objeto no deshace lo que se escribió después. |
| `src/sections/page1/header.test.tsx` | `renderHeader` cubre las 5 secciones de la cabecera y solo esas; el escudo (`extra.shield`) es una casilla **sin** `data-pdf-id`; la decoración rotula cada línea. |
| `src/sections/page1/abilities.test.tsx` | `renderAbilities` cubre las 8 secciones y solo esas; formas de las casillas; las 8 tarjetas y los nombres de skills; el lugar de `abilitiesAction` arriba de las columnas (y nada si no hay qué dibujar). |
| `src/sections/page1/right-column.test.tsx` | Ningún campo de la página 1 cae en el control genérico; cada `render` cubre solo sus secciones (con la cuenta de campos de la columna derecha y del pie); tipo de cada control; títulos y encabezados. |
| `src/sections/page1/class-editor.test.tsx` | Conversión filas ↔ hoja (`readClassRows`, `classRowsToValues`), errores (fila vacía, nivel fuera de rango, más de 20, más de 2 salvaciones), el panel de clases (abrir, «Listo», subclase que sigue a la clase, multiclase, clase homebrew en `extra.class_data`, Escape, solo lectura). |
| `src/sections/page2/page2.test.tsx` | Ningún campo de la página 2 cae en el control genérico; atributos y formas; títulos y rótulos. |
| `src/sections/page3/page3.test.tsx` | Cada campo de la página 3 tiene su control (`<textarea>` con su `data-pdf-id`) y ninguno de otra página; la historia en Markdown; los cuatro títulos; cuándo aparece la página (con texto, con retrato, o el botón para agregarla; nada en solo lectura) y que no desaparezca al vaciarse. |
| `src/sections/catalog-fields.test.tsx` | Nombre de conjuro con picker: búsqueda, mis tarjetas primero, elegir llena la fila y guarda el id en `extra.spell_refs`, crear, cancelar, teclado, lista hacia arriba en las filas de abajo, búsqueda que falla. Botón «Ver» con `catalogViewer` (también en solo lectura). Dotes: «Agregar dote», panel hacia arriba. Equipo: herbolario y Forja lado a lado, referencias con tipo en `extra.gear_refs`, el mismo nombre de las dos tablas y la referencia vieja de una línea borrada. |
| `src/sections/forge-fields.test.tsx` | Tabla de armas: busca solo armas, llena la primera fila vacía y guarda `extra.weapon_refs`; con `recompute` aplica solo ataque, daño y notas de esa fila; sin él, solo nombre y referencia; con las 6 filas llenas el botón se deshabilita. Armadura: busca ligeras, medias y pesadas, escribe `extra.armor` y `extra.armor_name` y recalcula la CA; «Sin armadura»; el escudo también recalcula; solo lectura muestra el nombre sin botón. |
| `src/sections/locale.test.tsx` | Que ningún texto de la decoración sea más ancho que su lugar en ningún idioma (con `data-max-width` o, si no hay, comparando con el texto español más cercano); términos oficiales en inglés y portugués; `Dnd2024Sheet` rotula controles y páginas en el idioma pedido, español por defecto. |

`src/primitives/test-utils.tsx` no es un test: exporta `testField(partial)` (un `Field` de prueba) y `WithSheet`.

## Por qué así

### Comparar lo generado con lo commiteado

- **Por qué:** `fields.gen.ts`, `sheet.schema.json` y `fields.py` salen del mapa y de las traducciones. Si alguien
  edita el mapa y se olvida de correr `gen`, la hoja dibujaría campos viejos sin que nada se queje. El test regenera
  en memoria con la función pura `generate()` y falla ante cualquier diferencia de texto.
- **Qué se descartó:** generar en el build (el paquete no tiene build: se consume como TypeScript) o confiar en la
  revisión a mano.
- **Consecuencia o costo:** cambiar el formato de salida de `gen.mjs` obliga a regenerar y commitear los cuatro
  archivos juntos.

### Saltear `fields.py` sin Python

- **Por qué:** leer las casillas del PDF necesita `pypdf`, que vive en el entorno de `apps/api` (lo maneja `uv`).
  Quien trabaja solo en la web no tiene por qué tenerlo. `hasPypdf()` (`scripts/python.mjs`) prueba
  `python -I -c "import pypdf"` con `uv` o con el `python3` del sistema.
- **Qué se descartó:** exigir `uv` para correr los tests de un paquete de TypeScript.
- **Consecuencia o costo:** el job `web` de `ci.yml` no instala `uv`, así que ahí la comparación de `fields.py` corre
  solo si el `python3` del runner trae `pypdf`. La parte de TypeScript y el JSON Schema se comparan siempre.

### Ningún campo en el control genérico

- **Por qué:** `ControlLayer` usa un control genérico cuando `render` devuelve `undefined`. Funciona, pero se ve
  distinto y no tiene el formato del campo (número, lista…). Los tests de cada página recorren `FIELDS` para que
  agregar un campo al mapa sin control propio falle enseguida.
- **Qué se descartó:** revisar a ojo en las páginas de desarrollo.
- **Consecuencia o costo:** un campo nuevo en el mapa obliga a tocar la sección y, a veces, la cuenta de campos del
  test (`right-column.test.tsx` fija `4 + 6 * 4 + 2 + 1 + 1`).

### Medir los textos en vez de mirarlos

- **Por qué:** las traducciones al inglés y al portugués suelen ser más largas, y la hoja tiene lugares muy
  ajustados. `locale.test.tsx` estima el ancho de cada `<text>` con las mismas fórmulas que las primitivas
  (`textWidth`) y lo compara con su `data-max-width` o con el español, que se verificó contra la hoja oficial.
- **Qué se descartó:** capturas de pantalla comparadas píxel a píxel.
- **Consecuencia o costo:** son estimaciones (jsdom no mide texto); un texto nuevo conviene revisarlo a ojo.

## Qué se hizo

- `a273599` (i18n): `localization.test.ts`, `locale.test.tsx` y nombres accesibles únicos por idioma.
- `c1379f2`: `number-field`, `combo-field` y `class-editor` con sus tests.
- `3650798`: `catalog-fields.test.tsx` (tarjetas del usuario).
- `7e215b3`: `live-values.test.tsx`.
- `ea438eb`: la página 3, `MarkdownArea` y sus tests.
- `33842d0` y `c5726a4`: equipo con herbolario y Forja, `forge-fields.test.tsx`.
- `ab95e76`: retrato (`inset` de `MarkdownArea`, página 3 con retrato) y `abilitiesAction`.

## Trampas

- **Los tests importan `scripts/gen.mjs` directamente** (tipado con `scripts/gen.d.mts`). Si se agrega un export a
  `gen.mjs` y se lo usa desde un test, hay que declararlo en `gen.d.mts` o `check-types` falla.
- **Las cuentas fijas** (414 campos, `4 + 6 * 4 + 2 + 1 + 1`, 8 secciones de atributos, 5 de cabecera) cambian si
  cambia el mapa: no es un error del test, es el aviso de que el mapa cambió.
- **El e2e de bbox no corre en CI** (Playwright todavía no está en CI): un control que se corre de lugar no lo detecta
  Vitest.

## Archivos

| Archivo | Rol |
|---|---|
| `vitest.config.ts` | Plugin de React, `jsdom`, `src/**/*.test.{ts,tsx}`. |
| `src/primitives/test-utils.tsx` | `testField` y `WithSheet` (provider + volcado del estado). |
| `scripts/python.mjs` | `hasPypdf()` para saltear la comparación de `fields.py`. |
| `src/**/*.test.ts(x)` | Ver la tabla de arriba. |
