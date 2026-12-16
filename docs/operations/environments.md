---
title: Ambientes (Neon y Vercel)
sidebar_label: Ambientes
sidebar_position: 1
description: Qué branches de Neon y qué proyectos de Vercel hay, a qué apunta cada variable en local, preview y producción, y por qué las previews de la web llaman a la API de producción.
---

Compendios Infinitos corre en tres ambientes: **local** (tu máquina), **preview** (uno por PR) y **production**
(`main`). Cada uno combina un branch de Neon (la base y su Neon Auth) con un deploy de Vercel. Esta página explica qué
pieza va con cuál y por qué, para que sepas a qué base estás escribiendo cuando probás algo.

## Cómo se usa

- **Local**: `apps/api/.env` apunta a Neon `dev`, `apps/web/.env.local` apunta a la API local y al Neon Auth de
  `dev`. `pnpm dev:all` levanta las dos (ver [entorno local](../getting-started/local-setup.md)).
- **Preview**: abrís un PR. Vercel despliega una preview de `compendios-web` y otra de `compendios-api`; si el PR toca
  `apps/api/**`, GitHub Actions crea el branch de Neon `preview/pr-N` y corre ahí migraciones y tests
  (ver [CI/CD](./ci-cd.md)).
- **Production**: mergeás a `main`. Vercel despliega los dos proyectos y, si hay migraciones o seeds nuevos, el
  workflow `migrate-production.yml` los aplica en Neon `main` y después recalcula los vectores (solo con
  `OPENAI_API_KEY` en el environment `production`).

## El mapa

```mermaid
flowchart LR
  subgraph local["Local"]
    WL["next dev :3000"] --> AL["uvicorn :8000"]
  end
  subgraph preview["Preview (cada PR)"]
    WP["compendios-web<br/>preview"]
    AP["compendios-api<br/>preview"]
    CI["GitHub Actions<br/>neon-preview.yml"]
  end
  subgraph prod["Production (main)"]
    WM["compendios-web"] --> AM["compendios-api<br/>compendios-api.vercel.app"]
  end
  AL --> DEV[("Neon dev<br/>+ Neon Auth dev")]
  WL -. sesión .-> DEV
  WP -->|API_URL| AM
  WP -. sesión .-> MAIN
  AP --> DEV
  CI --> PR[("Neon preview/pr-N")]
  AM --> MAIN[("Neon main<br/>+ Neon Auth main")]
  WM -. sesión .-> MAIN
  T["pytest local"] --> TEST[("Neon test")]
```

1. La web nunca habla con la base: la sesión la maneja Neon Auth (líneas punteadas) y los datos pasan por la API
   (`apps/web/lib/api.ts` → `apiFetch`, con el JWT como `Bearer`).
2. La API verifica ese JWT contra el JWKS de `NEON_AUTH_BASE_URL` (`auth/tokens.py`) y lee y escribe en la base de
   `DATABASE_URL` (`db.py` → `engine`).
3. Por eso **web y API tienen que usar el mismo Neon Auth**, y ese Auth tiene que ser el del branch de la base de la
   API: los usuarios de Neon Auth viven en el esquema `neon_auth` de cada branch (`accounts/models.py`), y
   `accounts.user_id` es el `sub` del JWT.

## Branches de Neon

Proyecto `compendios-infinitos` (`rapid-grass-60597969`), Postgres 18, región `aws-sa-east-1`.

| Branch | Padre | Para qué | Quién lo crea |
| --- | --- | --- | --- |
| `main` | — (default) | Producción. Solo recibe migraciones ya ensayadas. | Consola de Neon |
| `dev` | `main` | Desarrollo local y la API de las previews de Vercel. `db:seed` solo corre acá sin `--force`. | Consola de Neon |
| `test` | `main` | pytest local (`TEST_DATABASE_URL`). Cada test deshace lo suyo, así que no acumula datos de prueba. | Consola de Neon |
| `preview/pr-N` | `main` | CI: migraciones y pytest contra una copia de producción. Se borra al cerrar el PR. | `neon-preview.yml` |
| `rehearsal-<fecha>` | `dev` (o `main` con `--parent main`) | Ensayo de una migración. Se borra al terminar, salvo `--keep`. | `pnpm db:rehearse` |

Cada branch tiene su propio Neon Auth, con su propia URL (`https://ep-….neonauth…/neondb/auth`) y sus propios
usuarios. Una cuenta creada en `dev` no existe en `main`.

## Proyectos de Vercel

| Proyecto | Carpeta | Producción | Preview |
| --- | --- | --- | --- |
| `compendios-web` | `apps/web` | Dominio de producción | Una URL por push |
| `compendios-api` | `apps/api` | `https://compendios-api.vercel.app` | Una URL por push |

`apps/api/vercel.json` fija `framework: fastapi`, `installCommand: uv sync --locked --no-dev` y un `buildCommand`
vacío (`echo sin build`).

## Qué variable apunta a qué

| Variable | Local | Preview | Production |
| --- | --- | --- | --- |
| API `DATABASE_URL` / `DATABASE_URL_UNPOOLED` | Neon `dev` | Neon `dev` | Neon `main` |
| API `NEON_AUTH_BASE_URL` | Auth de `dev` | Auth de `dev` | Auth de `main` |
| API `TEST_DATABASE_URL` | Neon `test` | (CI: `preview/pr-N`) | — |
| Web `API_URL` | `http://127.0.0.1:8000` | **API de producción** | API de producción |
| Web `NEON_AUTH_BASE_URL` | Auth de `dev` | **Auth de `main`** | Auth de `main` |
| Web `NEON_AUTH_COOKIE_SECRET` | uno propio | uno por ambiente | uno por ambiente |

Las claves de proveedores (`OPENAI_API_KEY`, `GEMINI_API_KEY`, LangSmith) y el resto de la configuración de la API
están en [configuración de la API](../api/configuration.md). Los secretos de GitHub Actions, en
[CI/CD](./ci-cd.md#secretos-de-github).

## Por qué así

### Un branch de Neon por ambiente, hijos de `main`

- **Por qué**: un branch de Neon es una copia barata (copy-on-write) del padre. `dev`, `test` y cada `preview/pr-N`
  arrancan con el esquema y los datos de producción sin duplicar almacenamiento, y se pueden resetear desde el padre
  si se ensucian.
- **Qué se descartó**: no hay base local (Docker o Postgres instalado). Todo, incluso pytest, corre contra branches
  de Neon: así se prueba con la misma versión de Postgres y las mismas extensiones (`vector`, `unaccent`) que
  producción.
- **Consecuencia o costo**: cada branch tiene su propio Neon Auth, así que hay que cuidar que las URLs de Auth y de
  base coincidan (la tabla de arriba).

### Las previews de la web llaman a la API de producción

- **Por qué**: cada push crea una preview de la API con una URL distinta, y la web no tiene cómo saber cuál es la de
  su misma rama. Con un `API_URL` fijo por ambiente, lo único estable es la API de producción. Como el Auth tiene que
  ser el de la API a la que se llama, las previews de la web usan el Neon Auth de `main`: con el de `dev`, todo daría
  401.
- **Qué se descartó (por ahora)**: la integración Neon ↔ Vercel, que crea un branch de Neon por deploy de preview, más
  calcular en la web la URL de la API de su misma rama. Está anotado como pendiente en [deployment](../deployment.md).
- **Consecuencia o costo**: lo que guardás en una preview de la web termina en la base de **producción**; generar o
  ilustrar desde una preview gasta tokens, saldo y cupo reales. Las previews de `compendios-api` (con Neon `dev`)
  existen, pero ninguna web las llama.

### Dos URLs por base: con pooler y directa

- **Por qué**: el pooler de Neon (PgBouncer en modo transacción) aguanta muchas conexiones cortas, que es lo que hace
  la app; Alembic necesita una sesión estable durante toda la migración. `settings.migration_url` usa
  `DATABASE_URL_UNPOOLED` y, si falta, cae en `DATABASE_URL`.
- **Qué se descartó**: una sola URL para todo. La directa no pasa por el pooler (la app abre muchas conexiones
  cortas) y la del pooler no le asegura a Alembic la misma sesión.
- **Consecuencia o costo**: hay que cargar las dos en cada ambiente. Detalle en
  [base y migraciones](../api/database-and-migrations.md).

### `vercel.json` con install y build explícitos

- **Por qué**: Vercel detectaba Turborepo y reemplazaba la instalación por `pnpm install` + `turbo run build`, y la
  función salía sin `fastapi`. Con `uv sync --locked --no-dev` y un build vacío, el builder de Python instala desde
  `uv.lock` (commit `1f069cb`, PR #2).
- **Qué se descartó**: dejar que Vercel infiera los comandos.
- **Consecuencia o costo**: una dependencia de Python nueva tiene que estar en `uv.lock` (`uv add`), no solo en
  `pyproject.toml`; `--locked` falla si el lock no está al día.

## Qué se hizo

- `a58ebd2`: proyecto de Neon con `main`, `dev` y `test`; la app usa la URL con pooler y Alembic la directa.
- `1f069cb` (PR #2): ambientes preview y production, workflows de GitHub Actions, `vercel.json` y
  `docs/deployment.md`.
- `26aaf53` (PR #11): Neon Auth, con la regla de usar el mismo Auth en web y API.

## Trampas

- **Auth de otro branch**: si la web y la API usan Auth distintos, todo pedido con sesión da 401. Si la API no tiene
  `NEON_AUTH_BASE_URL`, las rutas con sesión responden 503 («La autenticación no está configurada.»).
- **Dominios confiables**: Neon Auth (consola → Auth → Domains) solo acepta pedidos de dominios conocidos. Sin el
  dominio de producción y el patrón de las previews en el Auth de `main`, ingresar falla con `Invalid origin`.
- **Sembrar `main` por error**: `scripts/seed.py` compara el host con el endpoint de `dev` y se niega si no coincide;
  `--force` lo saltea (lo usa el workflow de producción).
- **Branches que quedan**: si el job `cleanup` de `neon-preview.yml` no corre, el branch `preview/pr-N` queda vivo. Al
  2026-12-13 seguían `preview/pr-24`, `preview/pr-25` y un `rehearsal-2026-12-01-spells-and-feats` creado a mano: se
  borran desde la consola de Neon.
- **Variables cargadas en Vercel**: al 2026-12-13, `vercel env ls` muestra en `compendios-api` solo `DATABASE_URL` y
  `DATABASE_URL_UNPOOLED`, y en `compendios-web` solo `API_URL`. Sin `NEON_AUTH_BASE_URL`, `OPENAI_API_KEY`,
  `GEMINI_API_KEY`, `NEON_AUTH_COOKIE_SECRET` ni un store de Blob conectado, producción responde 503 en las rutas con
  sesión, en generar y en ilustrar. Las variables se ven con el CLI (`vercel env ls --project compendios-api`).

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/.env.example` | Plantilla de la API: branch `dev`, `test`, Neon Auth y proveedores |
| `apps/web/.env.example` | Plantilla de la web: `API_URL`, Neon Auth y `GENERATOR` |
| `apps/api/settings.py` | Lee las variables de la API y reescribe las URLs de Neon |
| `apps/api/vercel.json` | Install y build de la API en Vercel |
| `apps/api/scripts/seed.py` | `DEV_ENDPOINT`: el control que impide sembrar fuera de `dev` |
| `apps/api/scripts/rehearse_migration.py` | Branches `rehearsal-<fecha>` |
| `.github/workflows/neon-preview.yml` | Branches `preview/pr-N` |
| `.github/workflows/migrate-production.yml` | Migraciones, seed y vectores en `main` |
