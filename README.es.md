# Compendios Infinitos

[English](README.md) · **Español**

**Un generador de personajes de Dungeons & Dragons (reglas 2024) hecho con IA.** Describís a quien necesitás («un
herrero enano gruñón que fue soldado») y la app escribe una hoja de personaje completa y válida según las reglas. La
hoja se llena en vivo mientras el modelo escribe.

Es un proyecto personal. Lo uso para practicar **ingeniería de IA y backend en Python como se hace en producción**:

- salida estructurada del LLM con un contrato de esquema estricto;
- streaming;
- elecciones acotadas a un catálogo de la base de datos;
- control de costos y de abuso;
- una API con tests, migraciones y deploy, como una de verdad.

La web (Next.js) está en el repo, pero el trabajo principal está en [`apps/api`](apps/api).

> El código está en inglés. Los comentarios, los mensajes de commit y la documentación a fondo de [`docs/`](docs)
> están en español, porque es el idioma principal del producto. La interfaz está en español, inglés y portugués.

---

## Los tomos

El compendio se organiza en seis tomos:

| Tomo           | Qué tiene                                                                                     | Estado                                                                      |
| -------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Personajes** | Personajes de cualquier clase (herreras, posaderos, guerreros, druidas…) con su hoja completa | Funciona: generación con IA, hoja en blanco, biblioteca y links compartidos |
| **Arcana**     | Conjuros, trucos y rituales                                                                   | Funciona: los 338 conjuros de la SRD, tarjetas propias y de la comunidad    |
| **Dotes**      | Dotes de origen, generales, estilos de combate y dones épicos                                 | Funciona: las 17 dotes de la SRD, tarjetas propias y de la comunidad        |
| **Forja**      | Armas, armaduras y herrajes                                                                   | En preparación                                                              |
| **Herbolario** | Hierbas, raíces, venenos, ungüentos y plasmas                                                 | En preparación                                                              |
| **Bestiario**  | Criaturas, espíritus y bestias, con su ficha y su lámina                                      | En preparación                                                              |

---

## Todo lo que usa IA

El mapa de cada pieza del proyecto que llama a un modelo, lo prepara o lo prueba.

### La generación, en la API ([`apps/api/agents/`](apps/api/agents))

| Archivo                                            | Qué hace                                                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [`character.py`](apps/api/agents/character.py)     | Paso 1: el agente que escribe el personaje, el middleware, la política de reintentos y el tiempo límite |
| [`schemas.py`](apps/api/agents/schemas.py)         | La proyección del JSON Schema que acepta el modo estricto de OpenAI                                     |
| [`partial.py`](apps/api/agents/partial.py)         | Las instantáneas de JSON parcial para el streaming                                                      |
| [`choices.py`](apps/api/agents/choices.py)         | Paso 2: el modelo elige conjuros y dotes por id, de una lista armada desde la base                      |
| [`progression.py`](apps/api/agents/progression.py) | Las tablas de clase de la SRD que deciden cuántos trucos, conjuros y dotes le tocan                     |
| [`loot.py`](apps/api/agents/loot.py)               | El tesoro, tirado en código con semilla en las tablas de d100                                           |
| [`models.py`](apps/api/agents/models.py)           | La subclase de `ChatOpenAI` que limpia una rareza del proveedor                                         |
| [`routes.py`](apps/api/agents/routes.py)           | El endpoint con SSE, la devolución del cupo y la cancelación                                            |
| [`accounts/quota.py`](apps/api/accounts/quota.py)  | El cupo diario de planillas generadas, atómico en Postgres                                              |
| [`settings.py`](apps/api/settings.py)              | El modelo y sus límites: `LLM_MODEL`, `LLM_EFFORT`, `LLM_MAX_TOKENS`                                    |

### La generación, en la web ([`apps/web`](apps/web))

| Archivo                                                                                 | Qué hace                                                                         |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [`app/api/characters/generate/route.ts`](apps/web/app/api/characters/generate/route.ts) | El Route Handler que llama a la API desde el servidor y reenvía el stream        |
| [`app/[lang]/characters/stream.ts`](apps/web/app/[lang]/characters/stream.ts)           | El cliente que lee el SSE y lo devuelve como eventos tipados                     |
| [`app/[lang]/characters/contract.ts`](apps/web/app/[lang]/characters/contract.ts)       | El contrato: la entrada del generador y los eventos del stream                   |
| [`app/[lang]/characters/characters.tsx`](apps/web/app/[lang]/characters/characters.tsx) | El panel «Generar con IA» y la hoja que se llena en vivo                         |
| [`app/[lang]/characters/mock-stream.ts`](apps/web/app/[lang]/characters/mock-stream.ts) | El generador falso (`GENERATOR=mock`): Playwright y el desarrollo no gastan cupo |

### Datos preparados con IA

- **La traducción al español de los 338 conjuros**
  ([`apps/api/scripts/srd/spell_texts_es.json`](apps/api/scripts/srd/spell_texts_es.json)).
  - Se hizo con un LLM y se revisó automáticamente: los mismos párrafos, los mismos dados y nada de inglés sin
    traducir.
  - Los criterios (voseo, glosario, pies a metros) están en
    [`apps/api/scripts/srd/README.md`](apps/api/scripts/srd/README.md).

### Documentación de diseño ([`docs/ai/`](docs/ai))

| Página                                                   | Qué explica                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [Visión general](docs/ai/index.md)                       | Qué decide el modelo y qué decide el código, la «escalera» y en qué etapa está cada pieza   |
| [Endpoint de generación](docs/ai/generation-endpoint.md) | `POST /personajes/generar` paso a paso: cupo, errores, streaming y el diagrama de secuencia |
| [Esquema para el LLM](docs/ai/llm-schema.md)             | Por qué el modelo no recibe el esquema entero y cómo se valida la respuesta después         |
| [Equipo, historia y tesoro](docs/ai/loot-tables.md)      | El nivel de equipo, el largo de la historia y las tablas de tesoro A–E                      |
| [Etapas futuras](docs/ai/stages.md)                      | Las cuatro etapas: personaje, conjuros y dotes por id, pueblo con LangGraph y asistente     |
| [Reglas de Claude](docs/ai/claude-rules.md)              | Las trampas de usar Claude desde LangChain (el diseño original, antes de pasar a OpenAI)    |
| [Conjuros y dotes](docs/specs/spells-and-feats.md)       | La spec del catálogo con ids enteros, que es lo que el paso 2 le ofrece al modelo           |
| [Cuentas y límites](docs/specs/auth-and-limits.md)       | La spec de las cuentas, los planes y el cupo diario de generaciones                         |

### Tests

- **API** ([`apps/api/tests/`](apps/api/tests)):
  - [`test_character.py`](apps/api/tests/test_character.py): el paso 1, con el modelo reemplazado por uno falso;
  - [`test_choices.py`](apps/api/tests/test_choices.py) y [`test_progression.py`](apps/api/tests/test_progression.py):
    el paso 2 y las tablas de clase;
  - [`test_partial.py`](apps/api/tests/test_partial.py): las instantáneas de JSON parcial;
  - [`test_loot.py`](apps/api/tests/test_loot.py): las tiradas de tesoro;
  - [`test_generation_route.py`](apps/api/tests/test_generation_route.py): el endpoint, el SSE y las devoluciones del
    cupo;
  - [`test_quota.py`](apps/api/tests/test_quota.py): el cupo diario.
- **Web:** [`apps/web/e2e/characters.spec.ts`](apps/web/e2e/characters.spec.ts), de punta a punta con el generador
  falso.

Ninguno gasta tokens: las llamadas al modelo se reemplazan por respuestas falsas.

### Para agentes de código

[`AGENTS.md`](AGENTS.md) tiene las convenciones del repo (código en inglés, explicaciones en español, términos de la
SRD) que siguen los agentes que trabajan en el código.

---

## Qué muestra el proyecto

### Ingeniería de IA (LangChain v1, OpenAI)

- **Una generación en dos pasos:**
  1. una llamada con salida estructurada escribe el personaje;
  2. una segunda llamada elige conjuros y dotes **por id**, de una lista armada desde la base.
  - El modelo no puede inventar un conjuro, porque los ids que puede devolver son un `enum` del JSON Schema.
- **Salida estructurada estricta:** `create_agent` con `ProviderStrategy(strict=True)`.
  - El modelo no ve el JSON Schema completo. Recibe una **proyección** hecha para el modo estricto de OpenAI: los
    campos opcionales pasan a aceptar `null`, se sacan las palabras de validación que el modo estricto no acepta y los
    nombres de clase en texto libre se cierran a un `enum`.
  - Después, el resultado se valida contra el esquema **completo** con `jsonschema`.
- **«El modelo elige y narra; el código tira, calcula y valida»:**
  - Los atributos se tiran en código con un generador con semilla. El modelo solo ordena qué atributo debería llevar
    la tirada más alta.
  - El tesoro (objetos mágicos, pociones, pergaminos) se tira en código, con la misma semilla, en tablas de d100. Las
    tablas se comparten con TypeScript mediante un JSON generado. El tesoro usa su propio flujo de números al azar,
    así que agregarlo nunca cambia los atributos.
  - Los números derivados (CA, puntos de golpe, CD de salvación de conjuros) nunca se generan: los calcula un motor
    de reglas.
- **Streaming en vivo por SSE.**
  - Un parser de JSON parcial muestra solo las claves _terminadas_, más el texto libre mientras crece. Un id a medio
    escribir (`"dw"` de `"dwarf"`) o un número cortado (`1` de `12`) nunca llega a la interfaz.
  - El orden de las propiedades del esquema está pensado para que la hoja se llene de arriba hacia abajo.
- **Una política de reintentos según el tipo de falla:**
  - los errores pasajeros del proveedor se reintentan una vez (middleware);
  - un JSON inválido tiene un intento más;
  - **los rechazos nunca se reintentan**, porque reintentar solo paga otro «no»;
  - cada llamada al modelo tiene un tope fijo.
  - Los reintentos propios del SDK están apagados, para que las dos capas de reintentos nunca se multipliquen.
- **Control de costos y de abuso:**
  - un cupo diario por usuario, que se cobra de forma atómica en Postgres;
  - las generaciones que fallan se devuelven, con un tope diario, porque alguien podría provocar rechazos a propósito
    para gastar tokens gratis;
  - si el cliente se desconecta, se cancela la llamada al modelo y no se devuelve el cupo;
  - un único presupuesto de tiempo (80 s) queda por debajo del corte de 90 s de la web, así que el que corta es la API,
    y le devuelve el cupo al usuario.
- **Higiene contra la inyección de prompts:**
  - lo que escribe el usuario entra como _material_, nunca como instrucciones;
  - las hojas que ya traen datos se recortan, para acotar el costo de cada pedido;
  - el segundo paso solo ve ids y nombres.
- **Una rareza del proveedor, resuelta en la capa que corresponde:** a veces el modelo manda un mensaje `commentary`
  extra junto con la salida estructurada, y eso rompe el parseo del JSON. Una subclase chica de `ChatOpenAI` saca esos
  bloques, con streaming y sin streaming, antes de que LangChain parsee nada.

### Ingeniería de backend (FastAPI, SQLModel, Postgres)

- **Autenticación:** JWT de Neon Auth, verificados en la API.
  - Solo EdDSA, contra un JWKS en caché, así que se rechazan los tokens con `alg: none` o `HS256`.
  - El emisor (issuer) y la audiencia están fijos.
  - Cuando Neon rota sus claves, la API vuelve a bajar el JWKS.
- **Un cupo sin condiciones de carrera en serverless:** un solo `INSERT … ON CONFLICT DO UPDATE … WHERE count < limit
RETURNING`.
  - No necesita locks en la app.
  - Dos pedidos simultáneos no pueden pasar los dos el límite, cosa que un `SELECT` seguido de un `UPDATE` sí
    permitiría.
- **Un esquema compartido entre TypeScript y Python:** el JSON Schema del personaje se genera desde TypeScript
  (`packages/rules`).
  - La API de Python valida contra ese mismo archivo lo que guarda _y_ lo que devuelve el LLM.
  - La base guarda solo un payload compacto con las _decisiones_. Todo lo que se puede derivar se calcula al leer el
    personaje, así que un arreglo en las reglas actualiza todos los personajes guardados.
- **Un pipeline de datos desde la SRD oficial:** el PDF oficial de la SRD 5.2.1 (CC-BY-4.0) se convierte en un seed de
  **338 conjuros y 17 dotes**.
  - Pasa por `pdftotext` y por parsers que rearman los párrafos y sacan los encabezados y pies de página.
  - Los ids se mantienen entre reconstrucciones, así que los personajes guardados siguen apuntando a los mismos
    conjuros.
  - Los 338 conjuros están traducidos completos al español (ver [Datos preparados con IA](#datos-preparados-con-ia)).
  - Si falta un idioma, se usa el inglés.
- **Contenido de los usuarios:** cada usuario puede escribir sus propias tarjetas de conjuros y dotes y publicarlas
  para la comunidad. Los demás pueden marcarlas con una estrella.
  - Hay un tope de 500 tarjetas por tipo y por usuario.
  - Cuando se borra una tarjeta, los personajes que la usaban conservan una copia.
- **Migraciones:** Alembic sobre Postgres en Neon.
  - Cada migración se ensaya en un branch descartable de la base: upgrade, chequeo, downgrade, upgrade.
  - El CI crea un branch de Neon por cada pull request, lo migra y corre los tests ahí.
  - Producción migra al mergear, así que las migraciones se escriben en dos tiempos (expand/contract).
- **Tests:**
  - **214 tests de pytest.** Cada test corre dentro de una transacción que se deshace al final, y los commits de las
    rutas se convierten en savepoints.
  - Las llamadas al LLM se reemplazan por respuestas falsas, así que la suite no gasta tokens.
  - Los tests de punta a punta de **Playwright** corren contra un generador falso.

---

## Arquitectura

```mermaid
flowchart LR
    B["Navegador"] -->|"POST"| W["Route Handler de Next.js<br/>/api/characters/generate"]
    W -->|"JWT Bearer<br/>Accept: text/event-stream"| A["FastAPI<br/>POST /personajes/generar"]
    A --> Q[("Cupo diario<br/>Postgres")]
    A --> S1["Paso 1: el personaje<br/>create_agent + esquema estricto"]
    S1 --> V["Tiradas con semilla<br/>+ validación con jsonschema"]
    V --> S2["Paso 2: conjuros y dotes<br/>ids de un enum"]
    S2 --> C[("Catálogo de la SRD<br/>338 conjuros, 17 dotes")]
    A -.->|"SSE: stage, partial, done / error"| W
    W -.->|"reenvía el stream"| B
```

- Solo el servidor de Next.js habla con la API, desde Server Components, Server Actions y un Route Handler. El
  navegador nunca ve la URL de la API ni el token.
- La API es una app de FastAPI sin estado, en Vercel. Postgres corre en Neon, con branches separados `main`, `dev` y
  `test`.

### La generación, paso a paso

`POST /personajes/generar` (ver [`apps/api/agents/`](apps/api/agents)):

1. **Antes de gastar un solo token:**
   - La API revisa la sesión (401) y el cuerpo del pedido (422).
   - Si no hay clave de API, devuelve 503.
   - Después cobra una planilla del cupo diario (429 si no quedan).
   - El cupo se cobra en el handler y no en una dependencia de FastAPI. FastAPI resuelve las dependencias _antes_ de
     validar el cuerpo, así que un 422 le costaría una planilla al usuario.
2. **Paso 1, el personaje** ([`character.py`](apps/api/agents/character.py)):
   - Un `create_agent` de LangChain sin tools.
   - Un prompt de sistema dinámico por idioma (tres variantes fijas, para que se puedan cachear).
   - `ModelRetryMiddleware` para los errores pasajeros y `ModelCallLimitMiddleware` como tope fijo.
   - La salida se valida contra el JSON Schema completo.
   - Después, las tiradas con semilla reemplazan los atributos que puso el modelo: su atributo más alto recibe la
     tirada más alta, y así con el resto.
   - El pedido indica un **nivel de equipo** (`basic`, `intermediate`, `full`) y un **largo de historia** (`short`,
     `medium`, `long`). El modelo escribe el equipo y la historia según eso. Apenas se conoce el nivel del personaje,
     el código tira el tesoro ([`loot.py`](apps/api/agents/loot.py)), así que la vista en vivo ya muestra los objetos
     finales.
3. **Paso 2, conjuros y dotes** ([`choices.py`](apps/api/agents/choices.py)). Corre solo para aventureros: la gente
   común no tiene conjuros.
   - **Listas de candidatos:** las arma el código desde la base, con las tablas de clase de la SRD
     ([`progression.py`](apps/api/agents/progression.py)): cuántos trucos, cuántos conjuros preparados, el nivel de
     conjuro más alto, las dotes de origen y generales, los estilos de combate y los prerrequisitos de las dotes.
   - **Sin llamar al LLM cuando no hay nada que elegir:** si una lista no tiene más opciones que las que le tocan al
     personaje, se asignan todas sin llamar al modelo.
   - **Limpieza de la respuesta:** se descartan los ids que no están en la lista, se sacan los repetidos y se recorta la
     cantidad. También se filtran los booleanos, porque en Python `True` es un `int`.
   - **Si el paso 2 falla,** el personaje se devuelve igual, sin conjuros. Es mejor degradar que tirar un personaje
     válido.
4. **Respuesta:**
   - con `Accept: text/event-stream`, un stream de eventos SSE;
   - si no, un solo objeto JSON al final.

```text
event: stage
data: {"stage": "thinking"}

event: stage
data: {"stage": "writing"}

event: partial
data: {"payload": {"v": 1, "name": "Brunilda Martillo", "species": "dwarf", "cls": "fighter", ...}}

event: stage
data: {"stage": "choosing"}

event: done
data: {"payload": {...}, "catalog": {"spells": {...}, "feats": {...}}}
```

Cada evento `partial` es una instantánea completa, no una diferencia: si el modelo reintenta, la instantánea siguiente
reemplaza a la anterior. Los atributos ya vienen con las tiradas finales (la misma semilla), así que los números no
cambian cuando llega `done`.

### Dónde mirar en el código

| Tema                                                    | Archivo                                                        |
| ------------------------------------------------------- | -------------------------------------------------------------- |
| Configuración del agente, middleware, reintentos, corte | [`apps/api/agents/character.py`](apps/api/agents/character.py) |
| JSON Schema → proyección para el modo estricto          | [`apps/api/agents/schemas.py`](apps/api/agents/schemas.py)     |
| Instantáneas de JSON parcial para el streaming          | [`apps/api/agents/partial.py`](apps/api/agents/partial.py)     |
| Elección acotada de conjuros y dotes por id             | [`apps/api/agents/choices.py`](apps/api/agents/choices.py)     |
| Tiradas de tesoro con semilla                           | [`apps/api/agents/loot.py`](apps/api/agents/loot.py)           |
| La rareza del proveedor (subclase de `ChatOpenAI`)      | [`apps/api/agents/models.py`](apps/api/agents/models.py)       |
| Endpoint SSE, devoluciones del cupo, cancelación        | [`apps/api/agents/routes.py`](apps/api/agents/routes.py)       |
| Cupo diario atómico                                     | [`apps/api/accounts/quota.py`](apps/api/accounts/quota.py)     |
| Verificación de JWT (EdDSA + JWKS)                      | [`apps/api/auth/tokens.py`](apps/api/auth/tokens.py)           |
| Del PDF de la SRD al seed                               | [`apps/api/scripts/srd/`](apps/api/scripts/srd)                |
| Fixtures de los tests (rollback por test)               | [`apps/api/tests/conftest.py`](apps/api/tests/conftest.py)     |
| Notas de diseño de la IA                                | [`docs/ai/`](docs/ai)                                          |

---

## Stack

| Capa                 | Tecnología                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| API (`apps/api`)     | Python 3.13 con [uv](https://docs.astral.sh/uv/) · FastAPI · SQLModel · Alembic · psycopg 3 · PyJWT · jsonschema                           |
| IA                   | LangChain v1 (`create_agent`, middleware, `ProviderStrategy`) · `langchain-openai` (Responses API). El modelo se configura con `LLM_MODEL` |
| Base de datos        | Postgres en [Neon](https://neon.tech) (branches para dev, test, cada PR y producción) · Neon Auth                                          |
| Web (`apps/web`)     | Next.js 16 (App Router, Server Actions) · React 19 · Tailwind CSS 4 · i18n con rutas traducidas                                            |
| Paquetes compartidos | `@repo/rules` (motor de reglas de D&D 2024 y fuente del JSON Schema) · `@repo/character-sheet` · `@repo/i18n`                              |
| Tests                | pytest · Vitest · Playwright                                                                                                               |
| Infra                | Monorepo con Turborepo y pnpm · Vercel (web y API) · GitHub Actions (CI, branches de Neon por PR, migraciones de producción)               |

## Estructura del repo

```text
apps/
  api/                  Servicio de FastAPI
    agents/             Pipeline del LLM: personaje, conjuros y dotes, streaming, configuración del modelo
    accounts/           Planes y cupo diario de generaciones
    auth/               Verificación de los JWT de Neon Auth
    catalog/            Conjuros y dotes de la SRD, tarjetas de usuarios, comunidad, favoritos
    characters/         CRUD de personajes y links compartidos
    library/            Lo que guardó cada usuario
    migrations/         Alembic
    schemas/            JSON Schemas (generados desde packages/rules)
    scripts/            Seed, ensayo de migraciones, importación de la SRD
    seeds/              spells.json, feats.json
    tests/
  web/                  App de Next.js (los tomos: Personajes, Arcana, Dotes, Biblioteca…)
  docs/                 Sitio de documentación con Docusaurus (en español)
packages/
  rules/                Motor de reglas de D&D 2024 (TypeScript) y esquema del payload
  character-sheet/      Componente de la hoja de personaje
  i18n/                 Idiomas, rutas traducidas, translate()
  ui/, eslint-config/, typescript-config/
docs/                   Notas de diseño, specs, referencia de la API (en español)
```

---

## Cómo empezar

### Requisitos

- **Node.js 24+** y **pnpm 11**. Alcanza con correr `corepack enable`: la versión de pnpm está fijada en
  `package.json`.
- **Python 3.13+** y **[uv](https://docs.astral.sh/uv/)**.
- **Postgres:**
  - El proyecto usa [Neon](https://neon.tech), con un branch `dev` y uno `test`.
  - Para la base en sí sirve cualquier Postgres 16+.
  - Para ingresar hace falta **Neon Auth**. Sin eso podés recorrer el sitio y el catálogo, pero no podés ingresar,
    generar ni guardar.
- Una **clave de API de OpenAI**, para generar personajes. Sin ella, el endpoint de generación devuelve 503 y no cobra
  cupo.
- Opcional: **PowerShell 7** (`pwsh`) para `pnpm dev:all`.

### 1. Instalar

```sh
git clone https://github.com/damiantriebl/compendiosinfinitos.git
cd compendiosinfinitos
corepack enable
pnpm install
cd apps/api && uv sync && cd ../..
```

### 2. Configurar las variables de entorno

**API:** copiá `apps/api/.env.example` a `apps/api/.env`.

| Variable                                          | Obligatoria   | Para qué sirve                                                                                                 |
| ------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                    | Sí            | Postgres, conexión con pool. La usa la app                                                                     |
| `DATABASE_URL_UNPOOLED`                           | Recomendada   | Conexión directa. La usa Alembic                                                                               |
| `TEST_DATABASE_URL`                               | Para tests    | Una base aparte para pytest. Sin ella, los tests que usan la base se saltean                                   |
| `NEON_AUTH_BASE_URL`                              | Para ingresar | La URL de Neon Auth (`https://ep-….neonauth…/neondb/auth`). La API baja el JWKS de ahí                         |
| `OPENAI_API_KEY`                                  | Para generar  | Sin ella, `POST /personajes/generar` devuelve 503                                                              |
| `LLM_MODEL`, `LLM_EFFORT`, `LLM_MAX_TOKENS`       | No            | Id del modelo, esfuerzo de razonamiento y tope de tokens de salida (por defecto: `gpt-6-luna`, `low`, `16000`) |
| `FREE_DAILY_GENERATIONS`, `PRO_DAILY_GENERATIONS` | No            | Cupo diario por plan (por defecto: 3 y 50)                                                                     |
| `DAILY_GENERATION_REFUNDS`                        | No            | Generaciones fallidas que se devuelven por usuario y por día (por defecto: 3)                                  |
| `NEON_API_KEY`                                    | No            | Solo para `db:rehearse` (branches temporales de Neon)                                                          |

Las cadenas de conexión de Neon se pueden pegar tal cual: `settings.py` las reescribe para usar el driver psycopg 3.

**Web:** copiá `apps/web/.env.example` a `apps/web/.env.local`.

| Variable                  | Para qué sirve                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| `API_URL`                 | `http://127.0.0.1:8000`. Solo la lee el servidor de Next.js                                  |
| `NEON_AUTH_BASE_URL`      | La **misma** URL de Neon Auth que la API. La API rechaza los tokens que emite otra instancia |
| `NEON_AUTH_COOKIE_SECRET` | 32 caracteres o más, por ejemplo la salida de `openssl rand -base64 32`                      |
| `GENERATOR=mock`          | Opcional: usa un generador falso en vez de la API, que no gasta tokens ni cupo               |

### 3. Preparar la base

```sh
pnpm --filter @repo/api db:migrate   # alembic upgrade head
pnpm --filter @repo/api db:seed      # carga el catálogo de la SRD (upsert idempotente)
```

Por seguridad, el seed se niega a correr contra cualquier base que no sea el branch `dev` de Neon del proyecto. Con tu
propia base, agregá `--force`:

```sh
pnpm --filter @repo/api db:seed --force
```

### 4. Correrlo

```sh
pnpm dev:all        # Windows / PowerShell: libera los puertos 3000 y 8000, crea los .env que falten y levanta las dos apps
# o
pnpm dev            # web + API con Turborepo
```

| URL                            | Qué es                                                            |
| ------------------------------ | ----------------------------------------------------------------- |
| <http://localhost:3000>        | La web. Redirige al idioma de tu navegador (`/es`, `/en` o `/pt`) |
| <http://127.0.0.1:8000/docs>   | La documentación interactiva de la API (Swagger UI)               |
| <http://127.0.0.1:8000/health> | Chequeo de salud                                                  |

Para correr una sola app: `pnpm dev --filter web` o `pnpm --filter @repo/api dev`.

---

## Uso

### En el navegador

1. **Creá una cuenta:** entrá a `/es/ingresar`, escribí un email y una contraseña y elegí **Crear cuenta**.
2. **Generá un personaje:** abrí **Personajes** (`/es/personajes`) y elegí **Generar con IA**.
   - Describí al personaje y, si querés, elegí el entorno, la actitud, la edad, hasta tres tonos, el equipo y el largo
     de la historia. Lo que dejes en «Que lo decida la IA» lo inventa el modelo.
   - Una historia **Larga** o el equipo **Full equipado** suman una tercera hoja, con la crónica completa y el tesoro.
   - Lo que ya escribiste en la hoja se respeta: el modelo arma el personaje alrededor de eso.
   - La hoja se llena en vivo. Los lanzadores de conjuros reciben sus conjuros y dotes en una segunda pasada.
3. **Guardá, editá y compartí:** guardá el personaje en tu **Biblioteca** (`/es/biblioteca`), editá cualquier campo o
   creá un link de solo lectura para compartirlo.
4. **Recorré el catálogo:**
   - **Arcana** (`/es/arcana`) lista los 338 conjuros de la SRD, las tarjetas de la comunidad, tus favoritos y tus
     propias tarjetas, con filtros por clase, nivel y origen.
   - **Dotes** (`/es/dotes`) hace lo mismo con las dotes.
   - Podés escribir tus propias tarjetas y publicarlas.

El plan gratuito permite 3 planillas generadas por día. La interfaz muestra cuántas quedan y cuándo se renueva el cupo.

### Llamar a la API directamente

El catálogo es público:

```sh
# Conjuros de mago de nivel 0 y 1, en inglés
curl "http://127.0.0.1:8000/conjuros?clase=wizard&nivel_max=1&locale=en"

# Un conjuro, la tarjeta completa (en español por defecto; los campos sin traducción caen al inglés)
curl "http://127.0.0.1:8000/conjuros/21?locale=es"

# Las dotes de una categoría
curl "http://127.0.0.1:8000/dotes?categoria=origin&locale=es"
```

Todo lo demás necesita un JWT de Neon Auth en `Authorization: Bearer <token>`.

| Método y ruta                                                    | Qué hace                                                                                           |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `POST /personajes/generar`                                       | Genera un personaje. JSON, o SSE con `Accept: text/event-stream`                                   |
| `GET /cuenta`                                                    | El plan y el cupo de hoy                                                                           |
| `POST`, `GET /personajes`                                        | Crea un personaje (el payload se valida contra el esquema) o lista los tuyos                       |
| `GET`, `PUT`, `DELETE /personajes/{id}`                          | Lee, reemplaza o borra un personaje                                                                |
| `POST`, `DELETE /personajes/{id}/compartir`                      | Crea o revoca un link compartido                                                                   |
| `GET /compartidos/{token}`                                       | Lee un personaje compartido, sin cuenta                                                            |
| `GET /biblioteca`                                                | Todo lo que guardaste                                                                              |
| `GET`, `POST /conjuros` y `/dotes`                               | Busca en el catálogo (`origen=srd`, `comunidad`, `favoritos`, `mios` o `todos`) o crea una tarjeta |
| `PUT`, `DELETE /conjuros/{id}` y `/dotes/{id}`                   | Edita o borra tu tarjeta                                                                           |
| `PUT`, `DELETE /conjuros/{id}/favorito` y `/dotes/{id}/favorito` | Marca o desmarca una tarjeta con estrella                                                          |

Las rutas de la API están en español (el idioma principal del producto). Las claves del JSON y los ids están en
inglés. La referencia completa, con cada código de estado, está en [`docs/api/endpoints.md`](docs/api/endpoints.md).

---

## Desarrollo

| Comando                                         | Qué hace                                                                                             |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `pnpm test`                                     | Vitest en los paquetes y pytest en la API                                                            |
| `pnpm --filter @repo/api test`                  | Solo los tests de la API. Los que usan la base necesitan `TEST_DATABASE_URL`                         |
| `pnpm --filter web e2e`                         | Tests de punta a punta con Playwright. Necesitan la API corriendo; la web corre con `GENERATOR=mock` |
| `pnpm lint` / `pnpm check-types`                | ESLint (sin warnings permitidos) y TypeScript                                                        |
| `pnpm --filter @repo/api db:revision "mensaje"` | Genera una migración de Alembic. **Revisala a mano**                                                 |
| `pnpm --filter @repo/api db:rehearse`           | Ensaya la migración pendiente en un branch descartable de Neon                                       |
| `pnpm --filter docs dev`                        | El sitio de documentación en <http://localhost:3200>                                                 |

Para reconstruir los seeds de conjuros y dotes desde el PDF oficial de la SRD, ver
[`apps/api/scripts/srd/README.md`](apps/api/scripts/srd/README.md).

**Flujo de trabajo:**

- `main` está protegida. Los cambios entran por pull requests con squash, y tienen que pasar los checks de Node y de
  Python.
- Cada pull request tiene su preview en Vercel.
- Un pull request que toca `apps/api/**` también tiene su propio branch de Neon, donde el CI corre las migraciones y
  los tests.

---

## Hoja de ruta

El diseño de la IA sigue una regla simple: **usar el escalón más bajo que resuelva el problema.** Una sola llamada
estructurada es más barata, más rápida y más predecible que un agente.

| Etapa | Qué                                                   | Escalón                                                     | Estado   |
| ----- | ----------------------------------------------------- | ----------------------------------------------------------- | -------- |
| 1     | Un personaje                                          | Una llamada estructurada                                    | Hecha    |
| 2     | Conjuros y dotes por id                               | Workflow fijo de dos pasos                                  | Hecha    |
| 3     | Un pueblo entero de N personajes que encajan entre sí | Orquestador y workers de LangGraph con `Send` (en paralelo) | Diseñada |
| 4     | Un asistente conversacional para quien dirige         | Supervisor con subagentes como tools, memoria por partida   | Diseñada |

El diseño de las etapas 3 y 4 está en [`docs/ai/stages.md`](docs/ai/stages.md).

Otros trabajos pendientes:

- Portar el motor de reglas a Python, con fixtures de referencia que prueben que da los mismos resultados que el de
  TypeScript ([`docs/specs/rules-engine-python.md`](docs/specs/rules-engine-python.md)).
- Generar monstruos, con el mismo patrón y su propio esquema.
- Cobros del plan Pro.
- Los tomos que faltan: Forja, Herbolario y Bestiario.

---

## Licencia

- **Código:** [MIT](LICENSE).
- **Contenido de reglas:** derivado del System Reference Document 5.2.1 de Wizards of the Coast LLC, con licencia
  [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/).

Compendios Infinitos es contenido no oficial hecho por fans. No está aprobado por Wizards of the Coast ni afiliado a
ella.
