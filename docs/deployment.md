# Ambientes, CI y deploy

Hay dos ambientes: **preview** (uno por PR) y **production** (`main`).

| Pieza | Preview (cada PR) | Production (`main`) |
| --- | --- | --- |
| Web (`apps/web`) | Vercel `compendios-web`, URL de preview por PR | Vercel `compendios-web` |
| API (`apps/api`) | Vercel `compendios-api`, URL de preview por PR | `https://compendios-api.vercel.app` |
| Base de datos de la API desplegada | Neon branch `dev` | Neon branch `main` |
| Base de datos de CI | Neon branch efímero `preview/pr-N` | — |

El deploy lo hace la **integración de Git de Vercel**: cada push a un PR crea previews y cada merge a
`main` despliega producción. GitHub Actions solo valida y migra.

## Workflows (`.github/workflows/`)

- **`ci.yml`**: en cada PR y en `main`. Corre lint, tipos, tests y build de todo el monorepo con turbo,
  y los tests de la API con `uv`.
- **`neon-preview.yml`**: en PRs que tocan `apps/api/**`. Crea el branch `preview/pr-N` a partir de `main`,
  aplica las migraciones de Alembic y corre los tests de la API contra esa base. Al cerrar el PR lo borra.
- **`migrate-production.yml`**: al mergear a `main` cambios en `apps/api/migrations/**` o `apps/api/seeds/**`
  (o a mano desde Actions). Corre `alembic upgrade head` y carga el catálogo (`scripts/seed.py --force`, un
  upsert idempotente) sobre Neon `main` usando el environment `production` de GitHub.

`main` está protegida con el ruleset **Proteger main**: solo entra por PR con squash, con los checks
`Web y paquetes (Node)` y `API (Python)` en verde y la rama al día; sin force push ni borrado.

Vercel y la migración de producción corren en paralelo, así que **toda migración tiene que ser compatible
hacia atrás** (expand/contract): primero se agrega, después se deja de usar y recién en otro PR se borra.

## Secretos y variables

GitHub (Settings → Secrets and variables → Actions):

- `NEON_API_KEY` (secreto del repo) y `NEON_PROJECT_ID` (variable del repo): los usa `neon-preview.yml`.
- Environment `production`: `DATABASE_URL` y `DATABASE_URL_UNPOOLED` de Neon `main`.

Vercel:

- `compendios-api`: `DATABASE_URL` y `DATABASE_URL_UNPOOLED` (production → Neon `main`, preview → Neon `dev`).
- `compendios-web`: `API_URL` (production y preview → API de producción).

## Pendientes conocidos

- Las previews de la web apuntan a la API de **producción**, así que lo que se guarde en una preview
  termina en la base real. Para aislarlas hay que instalar la integración Neon ↔ Vercel (un branch de Neon
  por deploy de preview) y que la web calcule la URL de la API de su misma rama.
- Los tests e2e de Playwright todavía no corren en CI.
