---
title: Arquitectura
sidebar_label: Vista general
sidebar_position: 1
description: Componentes del sistema, qué hace cada uno y las decisiones de arquitectura que los atan.
---

Compendios Infinitos son dos aplicaciones desplegadas en Vercel (la web en Next.js y la API en FastAPI), una base
Postgres en Neon con un branch por ambiente, y Neon Auth para las cuentas. Para generar personajes, la API llama a
gpt-6-luna (OpenAI) a través de LangChain y le pasa a la web lo que el modelo va escribiendo, por SSE.

## Componentes

```mermaid
flowchart LR
  user(["Navegador"])

  subgraph vercelWeb["Vercel: compendios-web"]
    proxy["proxy.ts (idioma y rutas traducidas)"]
    rsc["Server Components (app/[lang])"]
    actions["Server Actions (generate.ts, actions.ts, sign-in/actions.ts)"]
    genRoute["Route Handler /api/characters/generate (SSE)"]
    authProxy["Route Handler /api/auth/[...path]"]
  end

  subgraph vercelApi["Vercel: compendios-api"]
    fastapi["FastAPI (app.py)"]
  end

  subgraph neon["Neon (proyecto compendios-infinitos)"]
    pg[("Postgres: branches main, dev, test, preview/pr-N")]
    neonAuth["Neon Auth (un servidor por branch, esquema neon_auth)"]
  end

  llm["gpt-6-luna (OpenAI) vía LangChain"]
  gha["GitHub Actions"]

  user -->|"HTML, navegación"| proxy
  proxy --> rsc
  user -->|"POST de Server Action"| actions
  user -->|"POST JSON, lee el stream SSE"| genRoute
  user -->|"GET /api/auth/get-session"| authProxy
  authProxy -->|"reenvía"| neonAuth
  actions -->|"sign-in, sign-up, GET /token"| neonAuth
  actions -->|"fetch con Bearer JWT (API_URL)"| fastapi
  genRoute -->|"GET /token"| neonAuth
  genRoute -->|"fetch con Bearer JWT, Accept text/event-stream"| fastapi
  fastapi -->|"JWKS"| neonAuth
  fastapi -->|"SQL (pooler)"| pg
  fastapi -->|"POST /personajes/generar (streaming)"| llm
  gha -->|"alembic upgrade head (directa)"| pg
```

## Responsabilidades

| Pieza | Dónde | Qué hace | Qué **no** hace |
| --- | --- | --- | --- |
| Navegador | — | Renderiza la hoja, edita valores, calcula la hoja con `@repo/rules` al recibir un payload generado (también cada vista previa mientras se genera), pide la sesión a `/api/auth/get-session` para el botón de cuenta | No conoce la URL de la API ni ve ningún JWT |
| `proxy.ts` | `apps/web/proxy.ts` | Elige el idioma, redirige las URLs sin prefijo o sin traducir, reescribe la URL traducida a la carpeta canónica y recuerda el idioma en la cookie `NEXT_LOCALE` | No toca `/api`, `/_next` ni archivos con extensión |
| Server Components | `apps/web/app/[lang]/` | Arman el HTML en el idioma de la ruta, con los diccionarios cargados en el servidor | No leen cookies de sesión en el layout (así las páginas siguen estáticas) |
| Server Actions | `characters/generate.ts`, `characters/actions.ts`, `sign-in/actions.ts` | Junto con la ruta de generación, son el único punto donde la web habla con Neon Auth y con la API. Convierten la hoja en payload antes de guardar | — |
| Ruta de generación | `apps/web/app/api/characters/generate/route.ts` | Pide el personaje a la API con `Accept: text/event-stream` y le pasa el stream SSE al navegador tal cual, para que la hoja se llene mientras el modelo escribe. Es un Route Handler porque una Server Action devuelve un solo valor al final | No lee ni traduce los eventos: eso lo hace `stream.ts` en el cliente |
| Proxy de Auth | `apps/web/app/api/auth/[...path]/route.ts` | Reenvía `/api/auth/*` al Neon Auth del branch y deja las cookies en el dominio de la web | — |
| FastAPI | `apps/api/` | Verifica el JWT, crea la cuenta la primera vez, valida el payload contra el esquema, deriva columnas, guarda y lista personajes, sirve el catálogo y lleva el cupo diario | Hoy no calcula la hoja (lo hace `@repo/rules` en TypeScript) |
| Neon Postgres | Proyecto `compendios-infinitos` | Tablas propias (`characters`, `accounts`, `generation_usage`, `spells`, `spell_classes`, `feats`) | — |
| Neon Auth | Uno por branch de Neon | Usuarios, contraseñas, sesiones (esquema `neon_auth`), JWT EdDSA y JWKS | Alembic no lo administra |
| gpt-6-luna vía LangChain | `apps/api/agents/` | Generar el payload compacto de un personaje a partir de la descripción, en streaming ([endpoint de generación](../ai/generation-endpoint.md)) | — |
| GitHub Actions | `.github/workflows/` | Validar PRs, ensayar migraciones en un branch efímero y migrar producción al mergear | No despliega: lo hace la integración Git de Vercel |

## Decisiones clave

### 1. La web llama a la API solo desde el servidor

Todas las llamadas a FastAPI salen de Server Actions, de la ruta de generación (`app/api/characters/generate`, un Route
Handler que reenvía el stream SSE) y, a futuro, de Server Components, a través de `apiFetch` (`apps/web/lib/api.ts`),
que lee `API_URL` del entorno del servidor. El navegador no recibe ni la URL de la API ni el JWT.

- **Por qué:** el JWT de Neon Auth es una credencial de 15 minutos; si viviera en el navegador habría que protegerlo
  de XSS. Además, la API no necesita CORS.
- **Consecuencia:** cada llamada autenticada hace dos saltos desde el servidor de Next: `GET <NEON_AUTH_BASE_URL>/token`
  para conseguir el JWT y después el `fetch` a la API. Ver [Autenticación](./flow-auth.md).

### 2. Una sola fuente del esquema del payload

`packages/rules/src/schema.ts` genera `apps/api/schemas/character.schema.json` desde las tablas de reglas
(`pnpm --filter @repo/rules schema`). FastAPI valida con ese archivo (`payloads.validation_errors`, usado por
`CharacterCreate`) y el generador con IA va a usar el mismo esquema para su salida estructurada.

- **Por qué:** los `enum` del esquema salen de las tablas (clases, especies, armas, pericias). Si se suma una clase en
  TypeScript, el esquema y la validación en Python cambian juntos.
- **Cómo se protege:** `src/schema.test.ts` falla si el JSON commiteado no coincide con lo que genera `schema.ts`.

### 3. Se guarda el payload compacto, no la hoja

La base guarda solo las decisiones del personaje (`CharacterPayload`: especie, clases, puntuaciones, competencias,
equipo, conjuros por id, narrativa) en `characters.payload` (JSONB). Todo lo calculable (CA, puntos de golpe,
modificadores, salvaciones, CD) se calcula al leer con `Character.fromPayload(…).toSheetValues(…)`.

- **Por qué:** si cambia una regla, los personajes guardados se actualizan solos. El payload también es lo que va a
  devolver el modelo, y cuanto más chico, menos tokens.
- **Columnas derivadas:** `name`, `species`, `class_ids` y `level` se calculan en el servidor
  (`characters/summary.py`, `summarize`) para listar y filtrar sin abrir el JSON. El cliente nunca las manda.

### 4. Ids enteros fijos en el catálogo

Conjuros y dotes tienen ids enteros que vienen del archivo de datos (`apps/api/seeds/*.json`), sin secuencia
(`autoincrement=False`) y sin reusarse. El payload los referencia (`spells: [3, 18]`).

- **Por qué:** un payload guardado tiene que apuntar al mismo conjuro en `dev`, `test` y `main`. Y para el modelo,
  elegir de un `enum` de enteros cuesta menos tokens que escribir nombres.
- **Consecuencia:** no hay clave foránea desde `characters` (los ids viven dentro del JSONB). El orden de
  `GET /conjuros` (`level`, `id`) es parte del contrato.

### 5. Cuentas en Neon Auth, datos propios en `accounts`

Los usuarios, contraseñas y sesiones viven en Neon Auth (esquema `neon_auth`, administrado por Neon). La API guarda
solo lo suyo en `accounts` (plan y vencimiento) y `generation_usage` (cupo diario), con `user_id` igual al `sub` del
JWT y **sin** clave foránea hacia `neon_auth`.

- **Por qué:** Alembic no debe tocar un esquema que no es nuestro, y cambiar de proveedor de auth no debería pedir una
  migración.
- **Cómo se crea:** `ensure_account` hace un `INSERT … ON CONFLICT DO NOTHING` en el primer pedido autenticado que lo
  necesita (guardar un personaje, `GET /cuenta`, el futuro generar).

### 6. Todo pedido autenticado se verifica sin consultar a Neon Auth

FastAPI verifica la firma del JWT con las claves públicas del JWKS (`<NEON_AUTH_BASE_URL>/.well-known/jwks.json`),
cacheadas por proceso. No consulta la sesión en cada pedido. El costo es que un JWT revocado sigue valiendo hasta que
vence (15 minutos).

### 7. El cupo diario vive en Postgres

La API corre en funciones serverless de Vercel: cada instancia tiene su propia memoria. El contador de generaciones es
una fila por usuario y día UTC, y se incrementa con una sola sentencia atómica. Ver [Cupo diario](./flow-quota.md).

## Por dónde seguir

- [Navegación e idiomas](./flow-navigation-i18n.md)
- [Autenticación](./flow-auth.md)
- [Generar un personaje](./flow-generate-character.md)
- [Guardar un personaje](./flow-save-character.md)
- [Cupo diario](./flow-quota.md)
- [Modelo de datos](./flow-data-model.md)

Para los ambientes y el deploy, mirá [Ambientes](../operations/environments.md) y [CI/CD](../operations/ci-cd.md).
