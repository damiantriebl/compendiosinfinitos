# Compendios Infinitos

Personajes, forja, herbolario, arcana y bestiario para tu mesa de rol, en un solo compendio.

Compendios Infinitos es una app web para quienes dirigen o juegan D&D 5e (reglas 2024, SRD 5.2). Te ayuda a
preparar lo que necesita una partida: personajes con su hoja completa y, más adelante, armas, plantas y venenos,
conjuros y criaturas. Está en español, inglés y portugués.

## La idea

El compendio se organiza en cinco **tomos**:

| Tomo | Qué tiene | Estado |
| --- | --- | --- |
| **Personajes** | Personajes de cualquier clase (herreras, posaderos, guerreros, druidas…) con su hoja de personaje calculada | Tomo principal, en desarrollo |
| **Forja** | Armas, armaduras y herrajes | En preparación |
| **Herbolario** | Hierbas, raíces, venenos, ungüentos y plasmas | En preparación |
| **Arcana** | Conjuros, rituales y objetos encantados | En preparación (ya está el catálogo de conjuros y dotes) |
| **Bestiario** | Criaturas, espíritus y bestias, con su ficha y su lámina | En preparación |

Un personaje se crea con IA a partir de una descripción o desde una hoja en blanco. La base guarda solo el
**payload compacto** (las decisiones: especie, clases, características, conjuros…). Todo lo que se puede calcular
(CA, puntos de golpe, salvaciones, CD de conjuros) lo calculan las reglas al leer el personaje, así que un cambio en
una regla actualiza solo los personajes guardados.

### Qué funciona hoy

- Interfaz en `es` · `en` · `pt`, con rutas traducidas (`/es/personajes`, `/en/characters`, `/pt/personagens`).
- Hoja de personaje completa, calculada con el motor de reglas de `@repo/rules`.
- Guardar, listar, editar y borrar personajes contra Postgres (`/personajes` en la API).
- Catálogo de conjuros y dotes de la SRD 5.2 (`/conjuros`, `/dotes`).
- Cuentas con Neon Auth (email y contraseña): cada usuario ve solo sus personajes y tiene un cupo diario de
  planillas generadas (3 en free, 50 en pro). Ver [docs/specs/auth-and-limits.md](docs/specs/auth-and-limits.md).

### Qué falta

- Generación con IA real: hoy la web usa un mock (`apps/web/app/[lang]/characters/mock.ts`).
- Cobros del plan Pro (Mercado Pago y un procesador internacional): hoy `pro` se asigna a mano.
- Los tomos de Forja, Herbolario y Bestiario.
- Tests e2e en CI, y previews con su propia base (ver [docs/deployment.md](docs/deployment.md)).

## Stack

| Capa | Tecnología |
| --- | --- |
| Monorepo | [Turborepo](https://turborepo.dev) 2 · pnpm 11 · Node ≥ 24 · TypeScript 7 |
| Web (`apps/web`) | Next.js 16 (App Router, segmento `app/[lang]`, `proxy.ts`) · React 19.2 · Tailwind CSS 4 · lucide-react |
| API (`apps/api`) | Python ≥ 3.13 con [uv](https://docs.astral.sh/uv/) · FastAPI · SQLModel · Alembic · jsonschema |
| Base de datos | Postgres 18 en [Neon](https://neon.tech), con branches `main`, `dev` y `test` |
| Tests | Vitest (paquetes) · pytest (API) · Playwright (e2e de la web) |
| Deploy | Vercel (`compendios-web` y `compendios-api`) · GitHub Actions (CI y migraciones) |

La web llama a la API **solo desde el servidor** (Server Components y Server Actions, con `API_URL`). El navegador no
conoce la URL de la API.

## Estructura

```text
apps/
  web/                 Next.js: los tomos, la hoja de personaje y el i18n de la interfaz
  api/                 FastAPI: CRUD de personajes, catálogo, modelos SQLModel y migraciones Alembic
packages/
  rules/               Motor de reglas de D&D 2024 y esquema del payload (fuente de character.schema.json)
  character-sheet/     Componente de la hoja de personaje y sus campos
  i18n/                Idiomas soportados, translate() y negociación de idioma
  ui/                  Componentes y estilos compartidos
  eslint-config/       Configuración de ESLint
  typescript-config/   tsconfig compartidos
docs/                  Base de datos, deploy, i18n, glosario y specs
scripts/dev.ps1        Levanta web + API juntas
```

## Requisitos

- **Node.js 24** o superior y **pnpm 11** (`corepack enable` alcanza: la versión está fijada en `package.json`).
- **Python 3.13** o superior y **uv**.
- **PowerShell 7** (`pwsh`) para `pnpm dev:all`. En macOS/Linux también se instala, o se puede usar `pnpm dev`.
- Una base **Postgres**. El proyecto usa Neon (branches `dev` y `test`), pero sirve cualquier Postgres 16+ para
  desarrollo local.
- Opcional: una API key de Neon para ensayar migraciones en branches efímeros (`pnpm db:rehearse`).

## Cómo usarlo

### 1. Instalar

```sh
git clone https://github.com/damiantriebl/compendiosinfinitos.git
cd compendiosinfinitos
pnpm install
cd apps/api && uv sync && cd ../..
```

### 2. Configurar las variables

Copiá `apps/api/.env.example` a `apps/api/.env` y completá los connection strings:

| Variable | Para qué |
| --- | --- |
| `DATABASE_URL` | Branch `dev` **con pooler**: la usa la app |
| `DATABASE_URL_UNPOOLED` | Branch `dev` **directa**: la usa Alembic |
| `TEST_DATABASE_URL` | Branch `test` directa: la usa pytest (sin ella, los tests con base se saltean) |
| `NEON_API_KEY` | Opcional: para `pnpm db:rehearse` |

La web necesita `apps/web/.env.local` con `API_URL=http://127.0.0.1:8000`. `pnpm dev:all` lo crea si falta.

El detalle de las dos URLs (con y sin pooler) está en [docs/database.md](docs/database.md).

### 3. Preparar la base

```sh
pnpm --filter @repo/api db:migrate   # aplica las migraciones de Alembic
pnpm --filter @repo/api db:seed      # carga el catálogo de conjuros y dotes
```

El seed se niega a correr si `DATABASE_URL` no apunta al branch `dev` del proyecto de Neon, para no sembrar
producción por error. Con una base propia, agregá `--force`: `pnpm --filter @repo/api db:seed --force`.

### 4. Levantar todo

```sh
pnpm dev:all
```

- Web: <http://localhost:3000> (redirige al idioma del navegador)
- API: <http://127.0.0.1:8000>, con la documentación interactiva en <http://127.0.0.1:8000/docs>

`pnpm dev` hace lo mismo sin el script de PowerShell. Para levantar una sola app:
`pnpm dev --filter web` o `pnpm --filter @repo/api dev`.

## Comandos

Desde la raíz (turbo los corre en todos los paquetes):

| Comando | Qué hace |
| --- | --- |
| `pnpm dev:all` | Web + API, libera los puertos 3000 y 8000 y prepara lo que falte |
| `pnpm build` | Build de producción |
| `pnpm lint` | ESLint, sin warnings permitidos |
| `pnpm check-types` | Chequeo de tipos de TypeScript |
| `pnpm test` | Vitest en los paquetes y pytest en la API |
| `pnpm format` | Prettier sobre `ts`, `tsx` y `md` |
| `pnpm --filter web e2e` | Tests e2e con Playwright (necesita web y API levantadas) |

De la API (`pnpm --filter @repo/api <comando>`):

| Comando | Qué hace |
| --- | --- |
| `db:revision "mensaje"` | Genera una migración comparando los modelos con `dev`. **Revisala a mano** |
| `db:rehearse` | Ensaya la migración en un branch efímero de Neon (upgrade, check, downgrade, upgrade) |
| `db:migrate` | Aplica las migraciones pendientes |
| `db:seed` | Carga el catálogo con un upsert idempotente (solo en `dev`, salvo `--force`) |

## API

| Ruta | Qué hace |
| --- | --- |
| `POST/GET /personajes` | Crea (valida el payload contra el esquema) y lista con filtros por nombre, clase y especie |
| `GET/PUT/DELETE /personajes/{id}` | Lee, reemplaza o borra un personaje |
| `GET /conjuros`, `GET /conjuros/{id}` | Conjuros por clase y nivel, en el idioma pedido |
| `GET /dotes`, `GET /dotes/{id}` | Dotes por categoría, en el idioma pedido |

La referencia completa está en [docs/database.md](docs/database.md#api-personajes).

## Flujo de trabajo

- `main` está protegida: todo entra por PR con squash, con los checks `Web y paquetes (Node)` y `API (Python)` en verde.
- Cada PR tiene preview en Vercel. Si toca `apps/api/**`, CI crea un branch de Neon `preview/pr-N`, migra y corre los
  tests contra él.
- Al mergear, Vercel despliega y GitHub Actions migra la base de producción en paralelo, así que **toda migración tiene
  que ser compatible hacia atrás** (expand/contract).

Más detalle en [docs/deployment.md](docs/deployment.md).

## Convenciones

- **Código en inglés** (nombres, tipos, archivos, claves de datos).
- **Comentarios, commits y documentación en español.**
- **Texto de interfaz y rutas públicas en el idioma del usuario** (`/personajes`).
- Términos de reglas con los nombres de la SRD 2024 en inglés: _ability_, _saving throw_, _proficiency_…

Ver [AGENTS.md](AGENTS.md) y el [glosario](docs/glossary.md).

## Documentación

- [docs/database.md](docs/database.md): Neon, tablas, rutas de la API y migraciones.
- [docs/deployment.md](docs/deployment.md): ambientes, CI, deploy y secretos.
- [docs/i18n.md](docs/i18n.md): cómo funcionan los idiomas y las rutas traducidas.
- [docs/glossary.md](docs/glossary.md): glosario de términos de reglas en es · en · pt.
- [docs/specs/](docs/specs/): specs de funcionalidades (motor de reglas en Python, web contra la API, conjuros y dotes).

## Licencia

- El **código** se distribuye bajo la licencia **MIT**.
- El **contenido de reglas** deriva del System Reference Document 5.2 de Wizards of the Coast LLC, bajo
  [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/).

Compendios Infinitos es un proyecto de fans, no oficial, y no está afiliado a Wizards of the Coast. Ver [LICENSE](LICENSE).
