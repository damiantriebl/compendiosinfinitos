---
title: CI/CD (GitHub Actions y Vercel)
sidebar_label: CI/CD
sidebar_position: 2
description: Qué corre en cada PR y al mergear a main, por qué la API se prueba en dos workflows, cómo llegan las migraciones a producción y qué protege a main.
---

GitHub Actions **valida y migra**; el **deploy** lo hace la integración de Git de Vercel. Hay tres workflows en
`.github/workflows/`, Dependabot en `.github/dependabot.yml` y un ruleset que protege `main`. Esta página cuenta qué
hace cada pieza y por qué está armada así.

## Cómo se usa

No hay nada que correr a mano: abrís un PR y miran los checks.

| Workflow | Cuándo corre | Qué hace | Check obligatorio |
| --- | --- | --- | --- |
| `ci.yml` | Cada PR y cada push a `main` | Lint, tipos, tests y build de la web y los paquetes; pytest de la API sin base | Sí: `Web y paquetes (Node)` y `API (Python)` |
| `neon-preview.yml` | PRs que tocan `apps/api/**` (o el propio workflow) | Branch de Neon `preview/pr-N`, `alembic upgrade head` y pytest con base | No |
| `migrate-production.yml` | Push a `main` que toca `apps/api/migrations/**`, `apps/api/seeds/**`, `catalog/monsters.py`, `scripts/embed.py` o los dos `embeddings.py`, o a mano | `alembic upgrade head`, seed del catálogo y, si hay `OPENAI_API_KEY`, `scripts/embed.py` en Neon `main` | — |

Para reproducir localmente lo mismo que CI: `pnpm exec turbo run lint check-types test build --filter=!@repo/api` y
`cd apps/api; uv run pytest`.

## El flujo de un cambio

```mermaid
sequenceDiagram
  autonumber
  participant Dev as Vos
  participant GH as GitHub
  participant CI as ci.yml
  participant NP as neon-preview.yml
  participant Neon
  participant V as Vercel
  participant MP as migrate-production.yml

  Dev->>GH: push al PR
  par
    GH->>CI: job web (turbo) y job api (pytest sin base)
  and
    GH->>NP: si toca apps/api/**
    NP->>Neon: crear preview/pr-N desde main
    NP->>Neon: alembic upgrade head + pytest
  and
    GH->>V: previews de compendios-web y compendios-api
  end
  Dev->>GH: squash merge a main (checks verdes, rama al día)
  par
    GH->>V: deploy de producción
  and
    GH->>MP: si cambian migrations/, seeds/ o lo que se embebe
    MP->>Neon: alembic upgrade head en main
    MP->>Neon: scripts/seed.py --force
    MP->>Neon: scripts/embed.py (si hay OPENAI_API_KEY)
  and
    GH->>NP: PR cerrado → borrar preview/pr-N
  end
```

1. **`ci.yml` → job `web`** (15 min): `pnpm install --frozen-lockfile` con Node 24 (pnpm sale de `packageManager`
   del `package.json` raíz) y `turbo run lint check-types test build --filter=!@repo/api`. `fetch-depth: 2` deja el
   commit anterior disponible.
2. **`ci.yml` → job `api`** (10 min): `uv sync --locked` y `uv run pytest` **sin** `TEST_DATABASE_URL`. El fixture
   `engine` de `tests/conftest.py` llama a `pytest.skip`, así que solo corren los tests puros (ver
   [tests de la API](../api/testing.md)).
3. **`neon-preview.yml` → `migrate-and-test`** (30 min): `neondatabase/create-branch-action` crea
   `preview/pr-N`; como no se le pasa padre, sale del branch default, `main`. Después `alembic upgrade head` con
   `DATABASE_URL` = URL con pooler y `DATABASE_URL_UNPOOLED` = directa, y `uv run pytest` con
   `TEST_DATABASE_URL` = directa: ahí corren todos los tests, incluidos los de base.
4. **`neon-preview.yml` → `cleanup`**: al cerrar el PR, `neondatabase/delete-branch-action` borra el branch.
5. **Vercel** despliega las previews en cada push y producción en cada merge a `main`, sin pasar por Actions.
6. **`migrate-production.yml`** corre en el environment `production` de GitHub: `uv run alembic upgrade head` con las
   URLs de `main`, después `uv run python scripts/seed.py --force`, un upsert por id, y por último
   `uv run python scripts/embed.py` si el environment tiene `OPENAI_API_KEY` (ver
   [vectores](#vectores-dbembed-después-del-seed)).

## Por qué así

### La API se prueba dos veces: sin base en `ci.yml` y con base en `neon-preview.yml`

- **Por qué**: `ci.yml` corre en cada PR, incluidos los de Dependabot y los que solo tocan la web, y no necesita
  secretos. Los tests con base necesitan `NEON_API_KEY` y una base real, así que van en un workflow aparte que solo se
  dispara cuando cambia `apps/api/**`.
- **Qué se descartó**: no hay un Postgres de servicio en el runner; el branch de Neon trae `pgvector`, la misma
  versión que producción y una copia de sus datos para probar las migraciones.
- **Consecuencia o costo**: `neon-preview.yml` **no es un check obligatorio** del ruleset; un PR se puede mergear con
  ese job en rojo o sin terminar. Hay que mirarlo.

### Cada PR prueba sus migraciones contra una copia de `main`

- **Por qué**: el branch `preview/pr-N` hereda el esquema y los datos de producción, así que `alembic upgrade head`
  ahí es casi exactamente lo que va a pasar al mergear. Un `NOT NULL` sin default sobre una tabla con filas, por
  ejemplo, falla acá y no en producción.
- **Qué se descartó**: migrar sobre `dev`, que puede tener migraciones a medio probar de otras ramas.
- **Consecuencia o costo**: el timeout pasó de 15 a 30 minutos (`0d28f92`): con los tests de retratos, la corrida
  completa contra Neon pasa los 15. Si el job `cleanup` no corre, el branch queda vivo (ver
  [ambientes](./environments.md#trampas)).

### Deploy por la integración de Git de Vercel, en paralelo con la migración

- **Por qué**: Vercel ya despliega cada push sin configuración extra, con previews por PR. Actions solo hace lo que
  Vercel no puede: migrar la base.
- **Qué se descartó**: no hay un pipeline que primero migre y después despliegue (por ejemplo, con el CLI de Vercel
  desde Actions); el deploy no depende de GitHub Actions.
- **Consecuencia o costo**: **no hay orden garantizado** entre el código nuevo y el esquema nuevo. Durante un rato
  puede correr código nuevo con esquema viejo, o código viejo con esquema nuevo. Por eso **toda migración
  tiene que ser expand/contract**: primero se agrega (columna nullable o con default, tabla nueva), después se deja
  de usar lo viejo y recién en otro PR se borra. Procedimiento y ejemplos en [migraciones](./migrations.md).

### El seed corre después de cada migración y es idempotente

- **Por qué**: el catálogo (conjuros, dotes, herbolario, Forja) es contenido de referencia, no datos de usuarios.
  `catalog/seed.py` → `seed_catalog` hace un upsert por id y solo pisa las columnas que trae el archivo, así que
  correrlo en cada cambio de `seeds/` es seguro y deja el catálogo de `main` igual a los archivos.
- **Qué se descartó**: el catálogo no se carga con migraciones de datos; así, corregir un texto de `seeds/` no pide
  una migración.
- **Consecuencia o costo**: `--force` saltea el control de `scripts/seed.py` que solo deja sembrar `dev`; acá es a
  propósito.

### Vectores: `db:embed` después del seed

- **Qué hace**: el último paso del job, «Calcular vectores», corre `uv run python scripts/embed.py` contra `main`.
  Embebe los personajes y los conjuros de la SRD que no tienen vector o lo tienen viejo (compara el hash del texto y el
  modelo), así que correrlo en cada deploy solo cuesta lo que cambió.
- **Por qué importa**: el paso 2 del generador (`agents/choices.py` → `related_spells`) embebe la historia del
  personaje y ordena los conjuros de cada casillero con `catalog/embeddings.py` → `rank_spells`, que lee
  `spell_embeddings`. Esa tabla la llena **solo** `scripts/embed.py`. Por eso el workflow también se dispara con
  cambios en `scripts/embed.py` y en los dos `embeddings.py`: cambiar el texto que se embebe deja los vectores viejos.
- **Depende de un secreto**: el paso lleva `if: env.OPENAI_API_KEY != ''`, con la clave puesta en el `env` del job
  porque `secrets` no se puede usar en un `if`. Si el environment `production` no tiene `OPENAI_API_KEY`, el paso se
  saltea en lugar de fallar: `embed.py` sale con 1 sin clave, y la migración figuraría como fallida. Para activarlo:
  `gh secret set OPENAI_API_KEY --env production`. Al 2026-12-14 ese secreto **todavía no existe**, así que
  `spell_embeddings` de `main` sigue vacía hasta cargarlo y volver a correr el workflow (`workflow_dispatch`).
- **Qué pasa sin vectores**: nada se rompe. `rank_spells` solo devuelve ids que tienen vector, así que no hay afines,
  `build_choices_message` lista el casillero entero en una línea (como antes del RAG) y el modelo elige igual. Lo
  mismo con un conjuro nuevo o con texto cambiado: queda fuera de los afines hasta reembeber. Igual se hace el pedido
  de embedding de la historia cada vez que un casillero de conjuros es lo bastante largo para llevar afines
  (`related_limit`), aunque la tabla esté vacía. Detalle en
  [embeddings y RAG](../ai/embeddings-and-rag.md).
- **Qué se descartó**: correrlo a mano después de cada deploy (se olvida, y nada avisa: el generador sigue andando
  sin afines) y un job aparte (tendría que esperar al seed igual).
- **Consecuencia o costo**: los afines en producción dependen de que el environment `production` tenga
  `OPENAI_API_KEY`; si falta, el paso se saltea en silencio y el job queda verde.

### `main` protegida

El ruleset **Proteger main** exige:

- Entrar solo por PR, con **squash** como único método de merge e historia lineal.
- Los checks `Web y paquetes (Node)` y `API (Python)` en verde, con la rama **al día** con `main`.
- Hilos de revisión resueltos. No pide aprobaciones (`required_approving_review_count: 0`).
- Sin force push ni borrado de la rama.

- **Por qué**: `migrate-production.yml` y Vercel reaccionan a cada push a `main`; un push directo sin checks
  desplegaría y migraría sin red. El squash deja un commit por PR, que es lo que se revierte si algo sale mal.
- **Consecuencia o costo**: el job de Neon no está en la lista (ver arriba).

### Acciones de terceros fijadas por SHA

- **Por qué**: las acciones que reciben secretos (Neon, uv, pnpm) quedan fijadas a un commit inmutable para que un tag
  movido no ejecute código ajeno con `NEON_API_KEY`. Las oficiales de GitHub (`actions/checkout`,
  `actions/setup-node`) van por tag.
- **Consecuencia o costo**: Dependabot las actualiza una vez por mes.

### Dependabot agrupado

- npm (raíz) y uv (`apps/api`): semanal, un solo PR por ecosistema con todas las actualizaciones minor y patch.
- GitHub Actions: mensual.
- **Por qué**: «para no llenar el repo de PRs sueltos» (comentario de `dependabot.yml`). Las major siguen llegando de a
  una, para revisarlas aparte.

## Secretos de GitHub

| Dónde | Nombre | Lo usa |
| --- | --- | --- |
| Secreto del repo | `NEON_API_KEY` | `neon-preview.yml` (crear y borrar branches) |
| Variable del repo | `NEON_PROJECT_ID` | `neon-preview.yml` |
| Environment `production` | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (de Neon `main`) | `migrate-production.yml` |
| Environment `production` | `OPENAI_API_KEY` (opcional; al 2026-12-14 no está cargada) | `migrate-production.yml`, paso «Calcular vectores» |

El environment `production` guarda los secretos de producción y permite exigir una aprobación manual antes de migrar.
Las variables de Vercel están en [ambientes](./environments.md).

## Qué se hizo

- `1f069cb` (PR #2): los tres workflows, Dependabot, la plantilla de PR y `vercel.json`. Dentro del mismo PR: acciones
  fijadas a SHA y el seed después de migrar.
- `2653125`, `22dd310`, `85da138`, `0c19a6b`, `915dabe` (PRs #3 a #7): primeras subidas de acciones por Dependabot.
- `0d28f92`: 30 minutos para los tests contra Neon.

## Trampas

- **Una migración que no es expand/contract** rompe producción durante el deploy aunque todos los checks estén verdes:
  nada en CI corre la versión vieja del código contra el esquema nuevo. La checklist de
  `.github/pull_request_template.md` lo recuerda.
- **Cambiar el nombre de un job** de `ci.yml` (`Web y paquetes (Node)`, `API (Python)`) deja el ruleset esperando un
  check que ya no existe y bloquea todos los PRs.
- **`--frozen-lockfile` y `--locked`**: si cambiás dependencias sin actualizar `pnpm-lock.yaml` o `uv.lock`, CI falla
  en la instalación.
- **`migrate-production.yml` solo mira `migrations/`, `seeds/`, `scripts/embed.py` y los dos `embeddings.py`**: un
  cambio de `catalog/seed.py` sin cambio de `seeds/*.json` no vuelve a sembrar producción. Se puede correr a mano
  (`workflow_dispatch`).
- **La migración y el deploy no se esperan**: si la migración falla, el código nuevo ya está desplegado contra el
  esquema viejo.

## Archivos

| Archivo | Rol |
| --- | --- |
| `.github/workflows/ci.yml` | Lint, tipos, tests y build; pytest sin base |
| `.github/workflows/neon-preview.yml` | Branch `preview/pr-N`, migraciones y pytest con base; limpieza al cerrar |
| `.github/workflows/migrate-production.yml` | `alembic upgrade head`, seed y vectores (`embed.py`) en Neon `main` |
| `.github/dependabot.yml` | Actualizaciones agrupadas de npm, uv y Actions |
| `.github/pull_request_template.md` | Checklist: expand/contract, diccionarios, tests |
| `apps/api/vercel.json` | Install y build de la API en Vercel |
| `apps/api/scripts/seed.py` | Seed del catálogo (`--force` en producción) |
| `apps/api/scripts/embed.py` | Vectores de personajes y conjuros (en `migrate-production.yml` si hay `OPENAI_API_KEY`) |
