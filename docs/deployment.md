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

- `compendios-api`: `DATABASE_URL` y `DATABASE_URL_UNPOOLED` (production → Neon `main`, preview → Neon `dev`), y
  `NEON_AUTH_BASE_URL`, la URL de Neon Auth **del mismo branch que su base** (production → `main`, preview → `dev`).
- `compendios-api`: `OPENAI_API_KEY`, marcada como sensitive. Sin ella, generar responde 503. Las previews de la web
  llaman a la API de producción: generar desde una preview gasta tokens y cupo reales.
- `compendios-api`: `MAI_ENDPOINT`, `MAI_API_KEY` (sensitive) y `MAI_DEPLOYMENT`, de un deployment de
  MAI-Image-2.7-Flash en Microsoft Foundry, y un **store privado de Vercel Blob** conectado al proyecto (deja
  `BLOB_STORE_ID` y usa OIDC; no hace falta cargar un token a mano). Sin las tres variables o sin el store,
  «Ilustrar personaje» responde 503 sin gastar cupo. Opcionales: `MONTHLY_PORTRAITS` (100) y
  `MONTHLY_PORTRAIT_REFUNDS` (10). Como con generar, ilustrar desde una preview gasta saldo y cupo reales. Detalle en
  [api/portraits.md](api/portraits.md).
- `compendios-web`: `API_URL` (production y preview → API de producción).
- `compendios-web`: `NEON_AUTH_BASE_URL` → Neon Auth de **`main`**, en production y en preview.
  - Tiene que ser el mismo Auth que valida la API a la que llama. Como las previews llaman a la API de producción,
    con el Auth de `dev` todo daría 401.
  - Cambia el día que las previews tengan su propia API (ver pendientes).
- `compendios-web`: `NEON_AUTH_COOKIE_SECRET`, uno distinto por ambiente (`openssl rand -base64 32`), marcado como
  sensitive.

Neon Auth (consola → Auth → Domains) solo acepta pedidos de dominios confiables. Hay que agregar el dominio de
producción de la web y el patrón de las previews de Vercel en el Auth de `main`; si no, ingresar falla con
`Invalid origin`. `localhost` ya viene permitido. Detalle de auth y cupos en
[specs/auth-and-limits.md](specs/auth-and-limits.md).

## Pendientes conocidos

- Las previews de la web apuntan a la API de **producción**, así que lo que se guarde en una preview
  termina en la base real. Para aislarlas hay que instalar la integración Neon ↔ Vercel (un branch de Neon
  por deploy de preview) y que la web calcule la URL de la API de su misma rama.
- Los tests e2e de Playwright todavía no corren en CI.
