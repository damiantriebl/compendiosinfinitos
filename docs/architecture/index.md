---
title: Arquitectura
sidebar_label: Vista general
sidebar_position: 1
description: Componentes del sistema, qué hace cada uno y las decisiones de arquitectura que los atan.
---

Compendios Infinitos son dos aplicaciones desplegadas en Vercel (la web en Next.js y la API en FastAPI), una base
Postgres en Neon con un branch por ambiente, y Neon Auth para las cuentas. Para generar personajes, la API llama a
gpt-6-luna (OpenAI) a través de LangChain y le pasa a la web lo que el modelo va escribiendo, por SSE. Los retratos
los dibuja Gemini (o MAI), y los vectores de «personajes parecidos» salen de los embeddings de OpenAI.

## Componentes

```mermaid
flowchart LR
  user(["Navegador"])

  subgraph vercelWeb["Vercel: compendios-web"]
    proxy["proxy.ts (idioma y rutas traducidas)"]
    rsc["Server Components (app/[lang])"]
    actions["Server Actions (characters/generate.ts, characters/actions.ts, arcana/actions.ts, library/actions.ts, sign-in/actions.ts)"]
    genRoute["Route Handler /api/characters/generate (SSE)"]
    portraitRoutes["Route Handlers de retratos (/api/characters/[id]/portrait, /bust, /status y /api/shared/[token]/portrait)"]
    authProxy["Route Handler /api/auth/[...path]"]
  end

  subgraph vercelApi["Vercel: compendios-api"]
    fastapi["FastAPI (app.py)"]
  end

  subgraph neon["Neon (proyecto compendios-infinitos)"]
    pg[("Postgres + pgvector: branches main, dev, test, preview/pr-N")]
    neonAuth["Neon Auth (un servidor por branch, esquema neon_auth)"]
  end

  llm["gpt-6-luna (OpenAI) vía LangChain"]
  embeddings["Embeddings de OpenAI (text-embedding-3-small)"]
  images["Retratos: Gemini o MAI"]
  blob[("Vercel Blob (imágenes de retratos)")]
  gha["GitHub Actions"]

  user -->|"HTML, navegación"| proxy
  proxy --> rsc
  user -->|"POST de Server Action"| actions
  user -->|"POST JSON, lee el stream SSE"| genRoute
  user -->|"POST, consulta el estado, pide la imagen"| portraitRoutes
  user -->|"GET /api/auth/get-session"| authProxy
  authProxy -->|"reenvía"| neonAuth
  actions -->|"sign-in, sign-up, GET /token"| neonAuth
  rsc -->|"GET /token"| neonAuth
  genRoute -->|"GET /token"| neonAuth
  portraitRoutes -->|"GET /token (salvo el link compartido)"| neonAuth
  actions -->|"fetch con Bearer JWT (API_URL)"| fastapi
  rsc -->|"fetch con Bearer JWT (API_URL)"| fastapi
  genRoute -->|"fetch con Bearer JWT, Accept text/event-stream"| fastapi
  portraitRoutes -->|"fetch con Bearer JWT o anónimo"| fastapi
  fastapi -->|"JWKS"| neonAuth
  fastapi -->|"SQL (pooler)"| pg
  fastapi -->|"POST /personajes/generar (streaming)"| llm
  fastapi -->|"vector al guardar (tarea de fondo)"| embeddings
  fastapi -->|"POST /personajes/{id}/retrato"| images
  fastapi -->|"guarda y lee las imágenes"| blob
  gha -->|"alembic upgrade head (directa)"| pg
```

## Responsabilidades

| Pieza | Dónde | Qué hace | Qué **no** hace |
| --- | --- | --- | --- |
| Navegador | — | Renderiza la hoja, edita valores, calcula la hoja con `@repo/rules` al recibir un payload generado (también cada vista previa mientras se genera), pide la sesión a `/api/auth/get-session` para el botón de cuenta | No conoce la URL de la API ni ve ningún JWT |
| `proxy.ts` | `apps/web/proxy.ts` | Elige el idioma, redirige las URLs sin prefijo o sin traducir, reescribe la URL traducida a la carpeta canónica y recuerda el idioma en la cookie `NEXT_LOCALE` | No toca `/api`, `/_next` ni archivos con extensión |
| Server Components | `apps/web/app/[lang]/` | Arman el HTML en el idioma de la ruta, con los diccionarios cargados en el servidor. Las páginas con datos del usuario (un personaje guardado, la biblioteca, un link compartido) leen la API con `apiFetch` (`lib/library.ts`, `lib/account.ts`) y calculan la hoja con `@repo/rules` | No leen cookies de sesión en el layout (así las páginas siguen estáticas) |
| Server Actions | `characters/generate.ts`, `characters/actions.ts`, `arcana/actions.ts`, `library/actions.ts`, `sign-in/actions.ts` | Ingresar y salir, leer el cupo que queda (`fetchQuota`, lo único que queda en `generate.ts`: generar ya no es una Server Action), guardar personajes (convierten la hoja en payload antes de mandarla), buscar y guardar tarjetas del catálogo y marcar favoritos (Arcana, Dotes, Forja, Herbolario), y compartir, publicar y borrar desde la biblioteca | No sirven streams ni imágenes: eso lo hacen los Route Handlers |
| Ruta de generación | `apps/web/app/api/characters/generate/route.ts` | Pide el personaje a la API con `Accept: text/event-stream` y le pasa el stream SSE al navegador tal cual, para que la hoja se llene mientras el modelo escribe. Es un Route Handler porque una Server Action devuelve un solo valor al final | No lee ni traduce los eventos: eso lo hace `stream.ts` en el cliente |
| Rutas de retratos | `apps/web/app/api/characters/[id]/portrait/` (`route.ts`, `bust/`, `status/`) y `apps/web/app/api/shared/[token]/portrait/route.ts` | Piden el retrato (`POST`), consultan su estado mientras se dibuja y pasan la imagen y el busto con sus cabeceras de caché (`lib/portrait-proxy.ts`). La del link compartido va sin sesión. Son Route Handlers porque Next corre las Server Actions de a una, y pedir un retrato tarda varios segundos | No guardan imágenes: las sirve la API |
| Proxy de Auth | `apps/web/app/api/auth/[...path]/route.ts` | Reenvía `/api/auth/*` al Neon Auth del branch y deja las cookies en el dominio de la web | — |
| FastAPI | `apps/api/` | Verifica el JWT, crea la cuenta la primera vez, valida el payload contra el esquema, deriva columnas, guarda y lista personajes, sirve el catálogo y las tarjetas, lleva los cupos, genera personajes y retratos, y calcula los vectores de «personajes parecidos» | Hoy no calcula la hoja (lo hace `@repo/rules` en TypeScript) |
| Neon Postgres | Proyecto `compendios-infinitos` | Tablas propias: `characters`, `character_embeddings`, `character_portraits`, `accounts`, `generation_usage`, `portrait_usage`, `spells`, `spell_classes`, `spell_embeddings`, `feats`, `herbs`, `forge_items` y `spell_favorites`, `feat_favorites`, `herb_favorites`, `forge_favorites` ([Modelo de datos](./flow-data-model.md)). La extensión `vector` (pgvector) para los vectores | — |
| Neon Auth | Uno por branch de Neon | Usuarios, contraseñas, sesiones (esquema `neon_auth`), JWT EdDSA y JWKS | Alembic no lo administra |
| gpt-6-luna vía LangChain | `apps/api/agents/` | Generar el payload compacto de un personaje a partir de la descripción, en streaming, y elegir sus conjuros y dotes por id ([Generar un personaje](./flow-generate-character.md)) | No calcula nada derivable (CA, PV, CD) ni tira los dados |
| Embeddings de OpenAI | `apps/api/embedder.py` | Vectores de 1536 dimensiones (`text-embedding-3-small`) para personajes, al guardar, y para los conjuros de la SRD, con `db:embed`. En el paso 2 de la generación, `related_spells` (`agents/choices.py`) embebe el personaje y ordena los conjuros de cada casillero por cercanía a su historia ([Personajes parecidos](./flow-similar-characters.md), [Embeddings y RAG](../ai/embeddings-and-rag.md)) | No eligen los conjuros: los afines van en el mensaje y elige el modelo. En `main` los calcula `migrate-production.yml`, solo si el environment tiene `OPENAI_API_KEY` |
| Gemini o MAI | `apps/api/portraits/` | Dibujar el retrato de un personaje (`PORTRAITS_BACKEND`: `gemini` por defecto, `mai` o `mock`) ([Generar un retrato](./flow-portrait.md)) | — |
| Vercel Blob | Store privado | Guardar las imágenes de los retratos en los ambientes desplegados (en dev pueden ir a disco, `PORTRAIT_STORAGE_DIR`) | No se sirve directo al navegador: pasa por la API y la web |
| GitHub Actions | `.github/workflows/` | Validar PRs, ensayar migraciones en un branch efímero y migrar producción al mergear | No despliega: lo hace la integración Git de Vercel |

## Decisiones clave

### 1. La web llama a la API solo desde el servidor

Todas las llamadas a FastAPI salen de Server Actions, de Server Components (`lib/library.ts`, `lib/account.ts`) y de
los Route Handlers de generación y de retratos, a través de `apiFetch` (`apps/web/lib/api.ts`), que lee `API_URL` del
entorno del servidor. El navegador no recibe ni la URL de la API ni el JWT.

- **Por qué:** el JWT de Neon Auth es una credencial de 15 minutos; si viviera en el navegador habría que protegerlo
  de XSS. Además, la API no necesita CORS.
- **Consecuencia:** cada llamada autenticada hace dos saltos desde el servidor de Next: `GET <NEON_AUTH_BASE_URL>/token`
  para conseguir el JWT y después el `fetch` a la API. Ver [Autenticación](./flow-auth.md).

### 2. Una sola fuente del esquema del payload

`packages/rules/src/schema.ts` genera `apps/api/schemas/character.schema.json` desde las tablas de reglas
(`pnpm --filter @repo/rules schema`). FastAPI valida con ese archivo (`payloads.validation_errors`, usado por
`CharacterCreate`), y el generador con IA usa una proyección del mismo esquema para la salida estructurada del modelo
(`agents/schemas.py`) y valida la respuesta contra el esquema completo.

- **Por qué:** los `enum` del esquema salen de las tablas (clases, especies, armas, pericias). Si se suma una clase en
  TypeScript, el esquema y la validación en Python cambian juntos.
- **Cómo se protege:** `src/schema.test.ts` falla si el JSON commiteado no coincide con lo que genera `schema.ts`.

### 3. Se guarda el payload compacto, no la hoja

La base guarda solo las decisiones del personaje (`CharacterPayload`: especie, clases, puntuaciones, competencias,
equipo, conjuros por id, narrativa) en `characters.payload` (JSONB). Todo lo calculable (CA, puntos de golpe,
modificadores, salvaciones, CD) se calcula al leer con `Character.fromPayload(…).toSheetValues(…)`.

- **Por qué:** si cambia una regla, los personajes guardados se actualizan solos. El payload también es lo que
  devuelve el modelo, y cuanto más chico, menos tokens.
- **Columnas derivadas:** `name`, `species`, `class_ids` y `level` se calculan en el servidor
  (`characters/summary.py`, `summarize`) para listar y filtrar sin abrir el JSON. El cliente nunca las manda. Ver
  [Guardar un personaje](./flow-save-character.md).

### 4. Ids enteros fijos en el catálogo

Conjuros, dotes, entradas del herbolario y objetos de la Forja tienen ids enteros. Los de la SRD vienen del archivo
de datos (`apps/api/seeds/*.json`), quedan por debajo de 1 000 000 y no se reusan; las tarjetas de los usuarios toman
el suyo de una secuencia que arranca en 1 000 000 (`Identity(always=False)`), y un `CHECK` impide que los rangos se
mezclen. El payload los referencia (`spells: [3, 18]`, `{ "forge": 7 }`).

- **Por qué:** un payload guardado tiene que apuntar al mismo conjuro en `dev`, `test` y `main`. Y para el modelo,
  elegir de un `enum` de enteros cuesta menos tokens que escribir nombres.
- **Consecuencia:** no hay clave foránea desde `characters` (los ids viven dentro del JSONB). El orden de
  `GET /conjuros` (`level`, `id`) es parte del contrato. Ver [Modelo de datos](./flow-data-model.md).

### 5. Cuentas en Neon Auth, datos propios en `accounts`

Los usuarios, contraseñas y sesiones viven en Neon Auth (esquema `neon_auth`, administrado por Neon). La API guarda
solo lo suyo en `accounts` (plan y vencimiento), `generation_usage` y `portrait_usage` (cupos), con `user_id` igual
al `sub` del JWT y **sin** clave foránea hacia `neon_auth`.

- **Por qué:** Alembic no debe tocar un esquema que no es nuestro, y cambiar de proveedor de auth no debería pedir una
  migración.
- **Cómo se crea:** `ensure_account` hace un `INSERT … ON CONFLICT DO NOTHING` en el primer pedido autenticado que lo
  necesita (guardar un personaje, `GET /cuenta`, generar, crear una tarjeta o marcar un favorito).

### 6. Todo pedido autenticado se verifica sin consultar a Neon Auth

FastAPI verifica la firma del JWT con las claves públicas del JWKS (`<NEON_AUTH_BASE_URL>/.well-known/jwks.json`),
cacheadas por proceso. No consulta la sesión en cada pedido. El costo es que un JWT revocado sigue valiendo hasta que
vence (15 minutos).

### 7. Los cupos viven en Postgres

La API corre en funciones serverless de Vercel: cada instancia tiene su propia memoria. El contador de generaciones es
una fila por usuario y día UTC, el de retratos una por usuario y mes, y los dos se incrementan con una sola sentencia
atómica. Ver [Cupos](./flow-quota.md).

### 8. Los vectores viven en Postgres, con pgvector

Los vectores de «personajes parecidos» (`character_embeddings`) y de los conjuros de la SRD (`spell_embeddings`) son
columnas `vector(1536)` en la misma base, cada una en su tabla aparte.

- **Por qué:** la búsqueda filtra por dueño y por publicado, cosas que ya están en Postgres. Con pgvector es un join y
  un `ORDER BY embedding <=> …` con índice HNSW. La tabla aparte evita que cada
  listado de `characters` cargue unos 6 KB por fila, y `content_hash` + `model` evitan volver a embeber lo que no
  cambió.
- **Qué se descartó:** la columna del vector dentro de `characters`.
- **Consecuencia:** el vector se calcula en una tarea de fondo después de guardar y puede faltar unos segundos (o hasta
  el próximo `db:embed`, si OpenAI falló). Cambiar de modelo no pide migración, pero sí reembeber todo. Ver
  [Personajes parecidos](./flow-similar-characters.md).

### 9. Retratos con estado en la base y consulta de estado

`POST /personajes/{id}/retrato` reclama la generación en `character_portraits` (una fila por personaje), reserva el
cupo y dibuja la imagen en el mismo pedido. La ficha consulta `GET …/retrato/estado` mientras tanto, y cada consulta
corre `reconcile`, que da por fallida una generación abandonada y devuelve la reserva.

- **Por qué:** dibujar tarda varios segundos y la función serverless puede morir a mitad de camino (timeout,
  despliegue). Con el estado en la base, un doble clic, otra pestaña o una recarga ven la misma generación, y una
  generación huérfana se cierra sola en la próxima consulta.
- **Qué se descartó:** una Server Action que espere la imagen: Next corre las acciones de a una y, mientras se
  dibuja, no se podría guardar la ficha.
- **Consecuencia:** cada cambio de estado es una sentencia con condición (`WHERE status = … AND attempt = …`), para
  que dos pedidos simultáneos no se pisen. Ver [Generar un retrato](./flow-portrait.md).

### 10. Compartir por token, no por id

Un personaje se comparte con un token al azar (`secrets.token_urlsafe(16)`, en `share_token`) y se abre
en `/compartidos/{token}` sin sesión. El id del personaje nunca sale en el link.

- **Por qué:** el token es imposible de adivinar, y dejar de compartir lo borra: volver a compartir crea otro, así un
  link viejo no revive. Las rutas por id siguen pidiendo dueño (un personaje ajeno es 404).
- **Qué se descartó:** un token fijo por personaje, que haría revivir un link revocado al volver a compartir.
- **Consecuencia:** la API revisa el token en cada pedido, también el de la imagen del retrato, y la web no guarda esa
  respuesta sin revalidar: cuando el dueño deja de compartir, el retrato deja de verse. Publicar en «personajes
  parecidos» exige link (lo crea si falta). Ver [Biblioteca y links compartidos](./flow-library-and-sharing.md).

## Por dónde seguir

- [Navegación e idiomas](./flow-navigation-i18n.md)
- [Autenticación](./flow-auth.md)
- [Generar un personaje](./flow-generate-character.md)
- [Guardar un personaje](./flow-save-character.md)
- [Modelo de datos](./flow-data-model.md)
- [Cupos](./flow-quota.md)
- [Generar un retrato](./flow-portrait.md)
- [Biblioteca y links compartidos](./flow-library-and-sharing.md)
- [Personajes parecidos](./flow-similar-characters.md)

Para los ambientes y el deploy, mirá [Ambientes](../operations/environments.md) y [CI/CD](../operations/ci-cd.md).
