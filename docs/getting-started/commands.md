---
title: Comandos
sidebar_label: Comandos
sidebar_position: 3
description: Todos los comandos del monorepo (pnpm, turbo, uv, Alembic, Playwright y Vitest), qué hacen y cuándo usarlos.
---

Todos los comandos se corren desde la raíz del repo, salvo que la tabla diga otra cosa. `pnpm --filter <paquete>`
corre un script de un solo workspace; los nombres de los workspaces son `web`, `@repo/api`, `docs`, `@repo/rules`,
`@repo/character-sheet`, `@repo/i18n`, `@repo/ui`, `@repo/eslint-config` y `@repo/typescript-config`.

## Raíz (`package.json`)

| Comando | Qué corre | Qué hace | Cuándo usarlo |
| --- | --- | --- | --- |
| `pnpm dev:all` | `pwsh … -File scripts/dev.ps1` | Libera los puertos 3000 y 8000, crea `apps/web/.env.local` si falta, instala lo que falte y corre `turbo run dev --ui=stream` | Para trabajar todos los días, sobre todo en Windows |
| `pnpm dev` | `turbo run dev` | Web (`next dev --port 3000`), API (`uvicorn --reload --port 8000`) y el sitio de docs (`docusaurus start --port 3200`) en paralelo | Igual que el anterior, sin PowerShell |
| `pnpm build` | `turbo run build` | Build de producción. Tienen `build` la web (`next build`) y el sitio de docs (`docusaurus build`) | Antes de un PR que toque configuración de Next o imports entre paquetes |
| `pnpm lint` | `turbo run lint` | ESLint con `--max-warnings 0` en cada workspace que tenga `lint` | Antes de cada commit |
| `pnpm check-types` | `turbo run check-types` | `tsc --noEmit` en los paquetes; `next typegen && tsc --noEmit` en la web | Antes de cada commit |
| `pnpm test` | `turbo run test` | Vitest en `@repo/rules`, `@repo/character-sheet` e `@repo/i18n`, y pytest en `@repo/api` | Antes de cada PR |
| `pnpm format` | `prettier --write "**/*.{ts,tsx,md}"` | Formatea TypeScript y Markdown de todo el repo | Cuando quieras ordenar formato (no corre en CI) |

:::tip Lo mismo que CI
El job `Web y paquetes (Node)` corre `pnpm exec turbo run lint check-types test build --filter=!@repo/api`, y el job
`API (Python)` corre `uv run pytest` en `apps/api`. Si esos dos pasan en local, CI también debería pasar.
:::

## turbo

`turbo` está como dependencia de desarrollo en la raíz (`turbo@^2.11`). Se llama con `pnpm exec turbo` o a través de
los scripts de arriba. El detalle de cada tarea de `turbo.json` está en [Monorepo](./monorepo.md).

| Comando | Qué hace | Cuándo usarlo |
| --- | --- | --- |
| `pnpm exec turbo run <tarea>` | Corre la tarea en todos los workspaces que la tengan, respetando `dependsOn` | Igual que los scripts de la raíz |
| `pnpm exec turbo run <tarea> --filter=web` | Solo en `web` (y lo que pida `dependsOn` en sus dependencias) | Trabajar en una sola app |
| `pnpm exec turbo run <tarea> --filter=!@repo/api` | Todo menos la API | Lo que hace CI en el job de Node |
| `pnpm exec turbo run dev --ui=stream` | Logs de todas las tareas mezclados, sin la TUI | Cuando la TUI falla (Windows, terminales anidadas) |
| `pnpm exec turbo run build --force` | Ignora la caché y vuelve a correr | Si sospechás de una caché vieja |
| `pnpm exec turbo run build --dry=json` | Muestra qué correría y qué está en caché, sin correr nada | Para entender el grafo de tareas |

## Web (`apps/web/package.json`)

| Comando | Qué corre | Qué hace | Cuándo usarlo |
| --- | --- | --- | --- |
| `pnpm --filter web dev` | `next dev --port 3000` | Server de desarrollo | Trabajar solo en la web |
| `pnpm --filter web build` | `next build` | Build de producción (prerenderiza las páginas en los tres idiomas) | Verificar que compila como en Vercel |
| `pnpm --filter web start` | `next start` | Sirve el build de producción | Probar el build en local |
| `pnpm --filter web lint` | `eslint --max-warnings 0` | ESLint con la config `@repo/eslint-config/next-js` | Antes de commitear |
| `pnpm --filter web check-types` | `next typegen && tsc --noEmit` | Genera los tipos de rutas (`PageProps`, `LayoutProps`) y chequea tipos | Después de agregar o mover una ruta |
| `pnpm --filter web e2e` | `playwright test` | Tests e2e con Playwright | Antes de un PR que toque flujos de la web |

## Docs (`apps/docs/package.json`)

El sitio de Docusaurus que sirve esta carpeta `docs/` de la raíz. Su `turbo.json` suma `docs/**` a los `inputs` del
`build`, así que editar una página invalida la caché.

| Comando | Qué corre | Qué hace | Cuándo usarlo |
| --- | --- | --- | --- |
| `pnpm --filter docs dev` | `docusaurus start --port 3200 --no-open` | Sitio de docs en `http://localhost:3200` con recarga | Al escribir documentación |
| `pnpm --filter docs build` | `docusaurus build` | Build estático en `apps/docs/build/`. Un enlace o un ancla rotos cortan el build (`onBrokenLinks`, `onBrokenAnchors` y `onBrokenMarkdownLinks` en `"throw"`), y con él el CI | Antes de un PR que toque `docs/` |
| `pnpm --filter docs serve` | `docusaurus serve --port 3200 --no-open` | Sirve el build | Revisar el build en local |
| `pnpm --filter docs clear` | `docusaurus clear` | Borra la caché de Docusaurus | Si el sitio muestra algo viejo |

## API (`apps/api/package.json`)

`apps/api` es un workspace de pnpm solo para que turbo y pnpm puedan correr sus scripts: no tiene dependencias de
Node. Todos sus scripts delegan en `uv`.

| Comando | Qué corre | Qué hace | Cuándo usarlo |
| --- | --- | --- | --- |
| `pnpm --filter @repo/api dev` | `uv run uvicorn app:app --reload --port 8000` | Levanta FastAPI con recarga automática | Trabajar solo en la API |
| `pnpm --filter @repo/api test` | `uv run pytest` | Todos los tests (`tests/`). Los que usan base necesitan `TEST_DATABASE_URL` | Antes de cada PR que toque la API |
| `pnpm --filter @repo/api db:migrate` | `uv run alembic upgrade head` | Aplica las migraciones pendientes contra `DATABASE_URL_UNPOOLED` (o `DATABASE_URL`) | Después de un pull con migraciones nuevas, o al terminar una revisión |
| `pnpm --filter @repo/api db:revision "mensaje"` | `uv run alembic revision --autogenerate -m` | Genera `migrations/versions/<rev>_<slug>.py` comparando los modelos con la base | Después de cambiar un modelo SQLModel. **Revisá el archivo a mano** |
| `pnpm --filter @repo/api db:rehearse` | `uv run python scripts/rehearse_migration.py` | Crea un branch efímero de Neon desde `dev`, corre `upgrade head`, `check`, `downgrade -1` y `upgrade head`, y lo borra | Antes de aplicar una migración en `dev` |
| `pnpm --filter @repo/api db:rehearse --parent main` | Ídem | Ensaya sobre una copia de producción | Antes de mergear una migración que toca tablas con datos |
| `pnpm --filter @repo/api db:rehearse --keep` | Ídem | No borra el branch al terminar (hay que borrarlo a mano) | Para inspeccionar el resultado |
| `pnpm --filter @repo/api db:seed` | `uv run python scripts/seed.py` | Upsert del catálogo (`seeds/spells.json`, `seeds/feats.json`, `seeds/herbs.json` y `seeds/forge.json`, en `catalog/seed.py`). Se niega si `DATABASE_URL` no es `dev` | Después de migrar `dev` o de cambiar los seeds |
| `pnpm --filter @repo/api db:seed --force` | Ídem | Saltea el control de `dev` | Base propia o branch de ensayo |
| `pnpm --filter @repo/api db:embed` | `uv run python scripts/embed.py` | Calcula con OpenAI (`EMBEDDING_MODEL`) los vectores que faltan o quedaron viejos: personajes (`character_embeddings`) y conjuros de la SRD (`spell_embeddings`). Compara el hash del texto y el modelo, así que lo que está al día no se vuelve a pedir. Acepta `--batch N` (100 por defecto). Corre contra `DATABASE_URL` y necesita `OPENAI_API_KEY` | Después de `db:seed`, para personajes que fallaron al embeber y después de cambiar `EMBEDDING_MODEL` |
| `pnpm --filter @repo/api studio` | `uv run langgraph dev --no-browser` | Levanta el servidor de LangGraph en `127.0.0.1:2024` con los grafos `character` (el agente del paso 1) y `portrait` (el grafo del retrato), según `langgraph.json` → `studio.py`. Studio (smith.langchain.com/studio) se conecta a ese servidor | Para revisar prompts y pasos de un grafo. `portrait` no toca el cupo; con `PORTRAITS_BACKEND=mock` no gasta |

El procedimiento completo de migraciones está en [Migraciones](../operations/migrations.md).

## uv

Desde `apps/api`:

| Comando | Qué hace | Cuándo usarlo |
| --- | --- | --- |
| `uv sync` | Crea o actualiza `.venv` con las dependencias y el grupo `dev` | Al clonar y después de un pull que cambie `uv.lock` |
| `uv sync --locked` | Igual, pero falla si `uv.lock` no coincide con `pyproject.toml` | Lo usa CI. Sirve para comprobar que commiteaste el lock |
| `uv sync --locked --no-dev` | Sin el grupo `dev` | Lo usa Vercel (`vercel.json`) |
| `uv add <paquete>` | Agrega una dependencia y actualiza `uv.lock` | Sumar una librería a la API |
| `uv add --group dev <paquete>` | Agrega una dependencia de desarrollo | Herramientas de tests o scripts locales |
| `uv lock --upgrade-package <paquete>` | Sube una dependencia dentro de lo que permite `pyproject.toml` | Actualizar a mano (dependabot lo hace semanal) |
| `uv run pytest -k quota` | Corre solo los tests cuyo nombre contiene `quota` | Iterar sobre un test |
| `uv run pytest tests/test_auth.py -x` | Un archivo, cortando en el primer fallo | Iterar sobre un archivo |
| `uv run python -c "…"` | Python con el entorno del proyecto | Pruebas rápidas |

## Alembic

Desde `apps/api`. La URL sale de `settings.migration_url` (`migrations/env.py`), no de `alembic.ini`.

| Comando | Qué hace | Cuándo usarlo |
| --- | --- | --- |
| `uv run alembic upgrade head` | Aplica todas las migraciones pendientes | Es `db:migrate` |
| `uv run alembic current` | Muestra la revisión aplicada en la base (tabla `alembic_version`) | Para saber en qué estado está un branch |
| `uv run alembic history` | Lista las revisiones en orden | Para ubicar una revisión |
| `uv run alembic check` | Falla si los modelos tienen cambios sin migración | Lo corre `db:rehearse`; también sirve suelto |
| `uv run alembic downgrade -1` | Revierte la última migración | Solo en `dev` o en un branch de ensayo |
| `uv run alembic upgrade head --sql` | Escribe el SQL sin conectarse (modo offline) | Para revisar qué va a ejecutar una migración |
| `uv run alembic revision --autogenerate -m "…"` | Es `db:revision` | — |

:::danger
Nunca corras `downgrade` contra producción. Una migración que borra columnas o tablas pierde datos al revertir (por
ejemplo, `8f0c7739b06d` borra `owner_id`, `accounts` y `generation_usage`).
:::

## Paquetes de TypeScript

| Comando | Qué corre | Qué hace | Cuándo usarlo |
| --- | --- | --- | --- |
| `pnpm --filter @repo/rules test` | `vitest run` | Tests del motor de reglas, i18n de las tablas y esquemas | Después de tocar reglas o tablas |
| `pnpm --filter @repo/rules schema` | `vitest run src/schema.test.ts src/loot.test.ts -u` | Regenera `apps/api/schemas/character.schema.json` y `monster.schema.json` (desde `schema.ts`) y `loot-tables.json` (las tablas de botín) | Cuando cambia una tabla, las tablas de botín o la interfaz del payload. Commiteá los JSON |
| `pnpm --filter @repo/character-sheet gen` | `node scripts/gen.mjs` | Regenera `src/generated/fields.gen.ts`, `src/generated/sheet.schema.json` y `apps/api/character_sheet/fields.py` desde `source/dnd-2024-sheet.map.json` y el PDF | Cuando cambia el mapa de la hoja |
| `pnpm --filter @repo/character-sheet test` | `vitest run` (jsdom) | Tests de componentes de la hoja y de los archivos generados | Después de tocar la hoja |
| `pnpm --filter @repo/i18n test` | `vitest run` | Tests de idiomas, rutas traducidas y negociación | Después de tocar `SEGMENTS` o el proxy |
| `pnpm --filter <paquete> check-types` | `tsc --noEmit` | Chequeo de tipos del paquete | — |
| `pnpm --filter <paquete> lint` | `eslint . --max-warnings 0` | ESLint del paquete | — |
| `pnpm --filter @repo/ui generate:component` | `turbo gen react-component` | Generador de componentes de la plantilla de Turborepo | Ver la nota de abajo |

:::note
`generate:component` viene de la plantilla de `create-turbo`. No hay una carpeta `turbo/generators` en el repo, así
que hoy el generador no tiene plantillas propias. Los componentes de `@repo/ui` siguen el formato de shadcn
(`packages/ui/components.json`).
:::

Los tests de `@repo/rules` (`src/schema.test.ts` y `src/loot.test.ts`) fallan si los JSON commiteados en
`apps/api/schemas/` no coinciden con lo que genera el paquete. Igual con `@repo/character-sheet` (`src/generated/fields.test.ts`) y los
archivos generados. Así CI detecta un esquema desactualizado.

## Vitest

| Comando | Qué hace |
| --- | --- |
| `pnpm --filter @repo/rules exec vitest` | Modo watch en un paquete |
| `pnpm --filter @repo/rules exec vitest run src/rules.test.ts` | Un solo archivo |
| `pnpm --filter @repo/rules exec vitest run -t "multiclass"` | Solo los tests cuyo nombre contiene el texto |

Cada paquete tiene su `vitest.config.ts`: `environment: "node"` en `rules` e `i18n`, y `jsdom` con
`@vitejs/plugin-react` en `character-sheet`.

## Playwright

Desde la raíz o desde `apps/web`. Config en `apps/web/playwright.config.ts`: `baseURL` `http://localhost:3100`, un
proyecto `setup` (`e2e/auth.setup.ts`, crea una cuenta y guarda la sesión) y un proyecto `chromium` que depende de él
y arranca con esa sesión (`storageState: e2e/.auth/user.json`).

| Comando | Qué hace | Cuándo usarlo |
| --- | --- | --- |
| `pnpm --filter web exec playwright install chromium` | Baja el navegador | La primera vez |
| `pnpm --filter web e2e` | Corre todos los e2e. Levanta `next dev --port 3100` si no hay nada en ese puerto | Antes de un PR que toque flujos |
| `pnpm --filter web e2e e2e/characters-save.spec.ts` | Un solo archivo (más el `setup`) | Iterar sobre un flujo |
| `pnpm --filter web e2e --ui` | Modo interactivo | Depurar |
| `pnpm --filter web exec playwright show-report` | Abre el último reporte HTML | Ver por qué falló |

Necesitan la API levantada en el 8000 y Neon Auth configurado en `apps/web/.env.local`. El `next dev` de Playwright
arranca con `GENERATOR=mock`, así que generar no gasta tokens ni cupo. `e2e/portrait.spec.ts` además pide la API con
`PORTRAITS_BACKEND=mock` y `PORTRAIT_STORAGE_DIR=.portraits`: lo consulta en `/health` y, si no, se saltea. Mirá la
advertencia sobre dos `next dev` en [Entorno local](./local-setup.md). Los e2e todavía no corren en CI.
