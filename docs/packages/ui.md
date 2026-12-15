---
title: "@repo/ui: el design system de pergamino y tinta"
sidebar_label: "@repo/ui"
sidebar_position: 17
description: Componentes de shadcn sobre base-ui con la paleta del compendio, los tokens de Tailwind 4, las superficies de pergamino y el modal Dialog.
---

`@repo/ui` (`packages/ui`) es el design system de la web: los tokens de color y tipografía de "pergamino y tinta",
las superficies con borde rasgado y una docena de componentes de shadcn reescritos con esa paleta. No lo usa la
hoja de personaje, que tiene su propio sistema en `@repo/character-sheet` (ver
[Componentes de la hoja](./character-sheet-components.md)); lo usan las páginas de `apps/web`.

## Cómo se usa

Los estilos se importan una vez, desde el CSS global de la web (`apps/web/app/[lang]/globals.css`):

```css
@import "@repo/ui/globals.css";
```

Los filtros SVG de las superficies se dibujan una vez en el layout raíz (`apps/web/app/[lang]/layout.tsx`):

```tsx
import { ParchmentFilters } from "@repo/ui/components/parchment-filters";

<ParchmentFilters />;
```

Y cada componente se importa por su ruta:

```tsx
import { Button } from "@repo/ui/components/button";
import { Card } from "@repo/ui/components/card";
import { Dialog, DialogContent, DialogTitle } from "@repo/ui/components/dialog";

<Card surface="torn">…</Card>
<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent closeLabel={t.close}>
    <DialogTitle>{t.title}</DialogTitle>
  </DialogContent>
</Dialog>
```

Los componentes nuevos se agregan con el CLI de shadcn: `components.json` dice dónde va cada cosa.

## El flujo paso a paso

```mermaid
flowchart LR
  G["src/styles/globals.css: paleta, @theme, utilidades, superficies"] --> W["apps/web/app/[lang]/globals.css (@import)"]
  PF["ParchmentFilters: filtros SVG ci-deckle, ci-wash-edge, ci-grain, ci-stain"] --> L["apps/web/app/[lang]/layout.tsx"]
  C["src/components/*.tsx (base-ui + cva + cn)"] --> P["páginas de apps/web"]
  U["src/lib/utils.ts: cn()"] --> C
  G -. "@source ../components" .-> C
  L -. "url(#ci-deckle)" .-> CARD["Card surface=torn / wash"]
```

1. `src/styles/globals.css` importa `tailwindcss` y `tw-animate-css`, y le dice a Tailwind que escanee
   `../components` con `@source`: así las clases que usan los componentes del paquete se generan aunque la app no
   las mencione.
2. En `:root` define la paleta con los nombres del lienzo de diseño (`--parchment`, `--paper`, `--wash`, `--ink`,
   `--ink-soft`, `--sepia`, `--oxblood`, `--cream`…) y mapea los roles semánticos de shadcn a esa paleta
   (`--background: var(--parchment)`, `--primary: var(--ink-soft)`, `--destructive: var(--oxblood)`…).
3. `@theme inline` convierte todo en utilidades de Tailwind (`bg-paper`, `text-ink`, `border-sepia`,
   `shadow-lifted`, `font-display`…). Las fuentes salen de variables que define cada app con `next/font`
   Hoy los cuatro roles (`--font-display`, `--font-serif`, `--font-mono`, `--font-sans`) apuntan a la misma letra, Manrope
   (`--typeface-site`). Se mantienen separados para poder volver a distinguirlos sin tocar los componentes.
4. Agrega tres utilidades propias (`typed-label`, `typed`, `display`), estilos base (cuerpo en Manrope de 18 px,
   foco visible con `--ring`, selección teñida de oxblood) y las superficies `.surface-torn`, `.surface-torn--bottom` y
   `.surface-wash`, que usan los filtros de `ParchmentFilters` por id.
5. Cada componente combina el primitivo de `@base-ui/react` (cuando lo hay) con variantes de
   `class-variance-authority` y `cn()` (`clsx` + `tailwind-merge`), y marca su raíz con `data-slot`.

## Componentes (`src/components/`)

| Archivo | Exports | Base | Qué tiene de propio | Dónde se usa |
|---|---|---|---|---|
| `button.tsx` | `Button`, `buttonVariants` | `@base-ui/react/button` | Manrope sin mayúsculas. Variantes `default` (tinta), `outline`, `secondary`, `ghost`, `destructive` (oxblood), `link` y `nav` (subrayado en hover y en `aria-current=page`, color de `--link-hover`); tamaños con 44 px de alto táctil como mínimo. Para links se usa `buttonVariants` sobre `<Link>`, no `<Button render>`. | Casi todas las páginas. |
| `card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `cardVariants` | — | `surface`: `torn` (por defecto, papel con borde rasgado), `wash` (aguada) o `plain` (papel liso con filete). Las dos primeras dibujan una capa `-z-10` con `.surface-torn` o `.surface-wash`. | Tomos, biblioteca, ficha, inicio. |
| `dialog.tsx` | `Dialog`, `DialogTrigger`, `DialogClose`, `DialogContent`, `DialogTitle`, `DialogDescription` | `@base-ui/react/dialog` | Modal centrado con el mismo fondo y sombra (`shadow-lifted`) que `Sheet`. `closeLabel` es el texto del botón de cerrar para lectores de pantalla, ya traducido; sin él no hay botón (Esc y el fondo igual cierran). | Editor y vista de tarjetas (`arcana/card-editor.tsx`, `card-view.tsx`), compra de puntos, métodos de puntuación, retrato de la hoja. |
| `sheet.tsx` | `Sheet`, `SheetTrigger`, `SheetClose`, `SheetContent`, `SheetHeader`, `SheetFooter`, `SheetTitle`, `SheetDescription` | `@base-ui/react/dialog` | Panel que entra desde un borde (`side`: `top`, `right` por defecto, `bottom`, `left`). No confundir con la hoja de personaje. | `characters/characters.tsx`. |
| `dropdown-menu.tsx` | `DropdownMenu*` (contenido, grupo, ítem, submenú, casilla, radio, separador, atajo) y `DropdownMenuLinkItem` | `@base-ui/react/menu` | `DropdownMenuLinkItem` es un `<a>` que navega sin JS propio (para un `<Link>` de Next, por `render`). | Selector de idioma. |
| `input.tsx` | `Input` | `@base-ui/react/input` | Papel translúcido, filete sepia, 44 px de alto. | Arcana, biblioteca, ingreso. |
| `textarea.tsx` | `Textarea` | — | Mismo estilo que `Input`. | Formularios de tarjetas, personajes. |
| `label.tsx` | `Label` | — | | Formularios. |
| `native-select.tsx` | `NativeSelect`, `NativeSelectOption`, `NativeSelectOptGroup` | — | `<select>` nativo con chevron de `lucide-react`; `size` `sm` o `default`. | Filtros y formularios. |
| `separator.tsx` | `Separator` | `@base-ui/react/separator` | Filete de tinta horizontal o vertical. | Tomos, inicio. |
| `parchment-filters.tsx` | `ParchmentFilters` | — | Un `<svg>` de 0 × 0 con cuatro filtros: `ci-wash-edge` (borde de aguada), `ci-deckle` (borde rasgado), `ci-grain` (grano) y `ci-stain` (manchas). | Una vez, en `app/[lang]/layout.tsx`. |

`src/lib/utils.ts` exporta `cn(...inputs)` = `twMerge(clsx(inputs))`: une clases condicionales y resuelve los
choques de Tailwind (la clase que llega por `className` pisa a la del componente).

### Archivos heredados sin uso

`src/button.tsx`, `src/card.tsx` y `src/code.tsx` vienen de la plantilla de `create-turbo` (commit `46e3c9c`): un
botón que hace `alert("Hello from your … app!")`, una tarjeta con un link de `utm_source=create-turbo` y un `<code>`.
Ningún archivo del monorepo los importa, pero el export comodín `"./*": "./src/*.tsx"` de `package.json` todavía los
expone como `@repo/ui/button`, `@repo/ui/card` y `@repo/ui/code`. No hay que confundirlos con
`@repo/ui/components/button` y `@repo/ui/components/card`.

## `package.json` y configuración

| Campo o archivo | Valor | Notas |
|---|---|---|
| `exports["./globals.css"]` | `./src/styles/globals.css` | |
| `exports["./components/*"]` | `./src/components/*.tsx` | |
| `exports["./lib/*"]` | `./src/lib/*.ts` | |
| `exports["./*"]` | `./src/*.tsx` | Solo lo usan los archivos heredados. |
| `scripts` | `lint` (`eslint . --max-warnings 0`), `check-types` (`tsc --noEmit`), `generate:component` (`turbo gen react-component`) | No tiene `test` ni `build`: se consume como TypeScript y Next lo transpila (`transpilePackages` en `apps/web/next.config.js`). |
| `dependencies` | `@base-ui/react`, `class-variance-authority`, `clsx`, `lucide-react`, `tailwind-merge`, `tw-animate-css`, `react` y `react-dom` 19.3.1 | |
| `components.json` | `style: "base-nova"`, `rsc: true`, `tsx: true`, `baseColor: "neutral"`, `cssVariables: true`, `iconLibrary: "lucide"`, CSS en `src/styles/globals.css` y alias `@repo/ui/components`, `@repo/ui/lib/utils`, `@repo/ui/hooks`, `@repo/ui/lib` | Le dice al CLI de shadcn dónde escribir los componentes nuevos. |
| `tsconfig.json` | Extiende `@repo/typescript-config/react-library.json` y suma `strictNullChecks` y `outDir: "dist"` | Ver [Tooling](./tooling.md). |
| `eslint.config.mjs` | Reexporta `config` de `@repo/eslint-config/react-internal` | Ver [Tooling](./tooling.md). |

Los componentes se importan entre sí por el nombre del paquete (`@repo/ui/lib/utils`, `@repo/ui/components/button`),
como dicen los alias de `components.json`, y no con rutas relativas.

## Por qué así

### shadcn sobre base-ui, con la paleta adentro del paquete

- **Por qué:** shadcn da componentes accesibles que se copian al repo y se pueden reescribir; el estilo
  `base-nova` los arma sobre `@base-ui/react`. Los tokens semánticos de shadcn (`--primary`, `--accent`…) se
  mapean a la paleta del lienzo en un solo lugar, así una página nueva hereda el pergamino sin tocar nada.
- **Qué se descartó:** escribir los componentes desde cero o dejar los colores de shadcn por defecto.
- **Consecuencia o costo:** hay dos vocabularios de color. El comentario de `globals.css` avisa de la trampa más
  común: en shadcn `accent` es la superficie de hover, no el color de marca (ese es `oxblood`).

### Las superficies de pergamino son filtros SVG compartidos

- **Por qué:** el borde rasgado y la aguada salen de `feTurbulence` + `feDisplacementMap`. Si cada tarjeta trajera
  su propio `<filter>`, el DOM tendría el mismo id repetido una vez por tarjeta. Por eso `ParchmentFilters` va una
  vez en el layout y las clases `.surface-*` lo referencian con `url(#ci-deckle)` o `url(#ci-wash-edge)`.
- **Qué se descartó:** un `<filter>` dentro de cada `Card`.
- **Consecuencia o costo:** una página que no pase por el layout de `[lang]` muestra las tarjetas `torn` y `wash`
  sin borde.

### `Dialog` aparte de `Sheet`

- **Por qué:** el editor de tarjetas de conjuros y dotes (`docs/specs/user-cards.md`, commit `3650798`) necesitaba un
  modal centrado, y `Sheet` solo abre desde un borde. Comparte el primitivo (`@base-ui/react/dialog`), el fondo y la
  sombra. El paquete no tiene diccionarios, así que el texto del botón de cerrar llega traducido por `closeLabel`.
- **Qué se descartó:** reusar `Sheet`, que siempre abre pegado a un borde.
- **Consecuencia o costo:** dos componentes casi iguales que hay que mantener parejos.

## Qué se hizo

- `46e3c9c` plantilla de `create-turbo` (los archivos heredados).
- `4e5f3f2` design system de pergamino: `globals.css`, `components.json` y los componentes de shadcn.
- `9966aac` `ParchmentFilters`.
- `a273599` `dropdown-menu.tsx` para el selector de idioma.
- `3650798` `dialog.tsx` para el editor de tarjetas.
- `100ccbe` rediseño de la portada, la cabecera y los rótulos.

## Trampas

- **Los filtros van por id.** Renombrar `ci-deckle` o `ci-wash-edge` en `parchment-filters.tsx` sin tocar
  `globals.css` deja las tarjetas sin borde, sin error.
- **`@source "../components"` es relativo a `globals.css`.** Si se mueve el archivo, Tailwind deja de ver las clases de
  los componentes: las clases que solo usan ellos dejan de generarse.
- **No hay tests en este paquete.** Lo cubren el lint y `check-types`; los e2e de la web lo ejercitan de rebote,
  pero todavía no corren en CI.

## Archivos

| Archivo | Rol |
|---|---|
| `package.json` | Exports por carpeta, scripts y dependencias. |
| `components.json` | Configuración del CLI de shadcn. |
| `tsconfig.json`, `eslint.config.mjs` | Ver [Tooling](./tooling.md). |
| `src/styles/globals.css` | Paleta, tokens de `@theme`, utilidades, estilos base y superficies. |
| `src/lib/utils.ts` | `cn()`. |
| `src/components/*.tsx` | Los componentes de la tabla de arriba. |
| `src/button.tsx`, `src/card.tsx`, `src/code.tsx` | Heredados de `create-turbo`, sin uso. |
