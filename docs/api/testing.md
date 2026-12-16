---
title: Tests de la API (pytest)
sidebar_label: Tests
sidebar_position: 11
description: Cómo están armados los tests de apps/api — el branch test de Neon, la transacción que se deshace en cada test, el fixture client, qué se saltea sin base y qué cubre cada archivo.
---

Los tests de `apps/api` son pytest. Hay dos clases: los **puros**, que corren siempre (también en `ci.yml`), y los
**de base**, que necesitan el branch `test` de Neon (`TEST_DATABASE_URL`) y se saltean si no está. Todo el armado
vive en `apps/api/tests/conftest.py`. Ningún test llama a un modelo de IA ni manda trazas.

## Cómo se usa

```powershell
pnpm --filter @repo/api test                              # todo (uv run pytest)
cd apps/api; uv run pytest tests/test_loot.py             # un archivo
cd apps/api; uv run pytest tests/test_loot.py -k recipe   # los tests cuyo nombre contiene «recipe»
cd apps/api; uv run pytest -x -q                          # cortar en el primer fallo
```

Para los tests de base, poné en `apps/api/.env` la URL **directa** del branch `test`:

```text
TEST_DATABASE_URL=postgresql://USER:PASSWORD@ep-YYYY.c-2.sa-east-1.aws.neon.tech/neondb?channel_binding=require&sslmode=require
```

Sin esa variable, pytest muestra los de base como `skipped` con el motivo «Falta TEST_DATABASE_URL (branch `test` de
Neon)». Si ves casi todo salteado, es eso.

## El flujo paso a paso

```mermaid
sequenceDiagram
  autonumber
  participant P as pytest
  participant C as conftest.py
  participant N as Neon test
  participant A as app (FastAPI)
  P->>C: importar conftest
  C->>C: DATABASE_URL = TEST_DATABASE_URL o relleno (si no está en el entorno)
  P->>C: fixture engine (una vez por sesión)
  C->>N: alembic upgrade head con la misma conexión
  loop cada test
    C->>N: connection.begin() (transacción externa)
    C->>C: Session(join_transaction_mode="create_savepoint")
    C->>A: dependency_overrides: sesión, usuario, embedder
    P->>A: TestClient → rutas (sus commit son savepoints)
    C->>N: transaction.rollback()
  end
```

1. **Al importar `conftest.py`**: `settings` exige `DATABASE_URL` y casi todo el código lo importa. Si el entorno no la
   trae, `conftest.py` la fija con `os.environ.setdefault` en `TEST_DATABASE_URL` o, si tampoco hay, en una URL de
   relleno (`postgresql+psycopg://ci@localhost/ci`). SQLAlchemy no se conecta hasta el primer pedido, así que el
   relleno alcanza para importar. Como el entorno le gana al `.env`, durante pytest `db.engine` apunta al branch
   `test`, no a `dev`.
2. **`no_tracing`** (autouse): pone `settings.langsmith_tracing = False`, fuerza en `false` las variables
   `LANGSMITH_TRACING`/`LANGCHAIN_TRACING*` y borra `LANGSMITH_AGENT_ID`, `LANGSMITH_AGENT_ENVIRONMENT` y
   `LANGSMITH_PROJECT` del entorno. Los tests de `test_observability.py` las prenden a mano, con un cliente falso.
3. **`engine`** (scope `session`): si no hay `TEST_DATABASE_URL`, llama a `pytest.skip`, y con eso se saltea todo test
   que dependa de `engine`, `session` o `client`. Si hay, crea un engine con `NullPool` y corre
   `alembic upgrade head` pasándole la conexión en `config.attributes["connection"]` (la receta «sharing a connection»
   que `migrations/env.py` reconoce). Pasa una sola vez por corrida.
4. **`session`**: abre una conexión, empieza una transacción y crea una `Session` con
   `join_transaction_mode="create_savepoint"`. Cada `session.commit()` del código se convierte en un savepoint; al
   terminar el test, `transaction.rollback()` deshace todo.
5. **`client`**: un `TestClient` de la app con `app.dependency_overrides` para `get_session` (la sesión del test),
   `get_current_user` y `get_optional_user` (el usuario de `current_user`), `get_embedder` (`FakeEmbedder`) y
   `get_session_factory` (la misma sesión, para las tareas de fondo). Al salir, limpia los overrides.
6. **`current_user` y `login_as`**: el usuario de los pedidos es un `AuthUser` con un uuid nuevo por test.
   `login_as()` cambia a otro usuario nuevo y `login_as(user_id)` a uno conocido, para probar que A no ve lo de B.
7. **`FakeEmbedder`**: una bolsa de palabras determinista (sha256 de cada palabra → una posición de 1536). Dos textos
   con palabras en común quedan cerca, y `calls` cuenta lo que se embebió.
8. **`valid_payload`**: el payload mínimo válido (una clase con nivel en la raíz), para no repetirlo.

## Qué cubre cada archivo

| Archivo | Qué cubre | Base |
| --- | --- | --- |
| `test_auth.py` | Verificación de los JWT de Neon Auth, con claves generadas en el test | No |
| `test_payloads.py` | Validación contra `character.schema.json` completo | No |
| `test_summary.py` | Columnas derivadas del payload, iguales a `@repo/rules` | No |
| `test_character.py` | Paso 1 del generador: proyección del esquema, tiradas, validación y reintentos, con un agente falso | No |
| `test_choices.py` | Paso 2 (conjuros y dotes) con candidatos falsos y modelo falso; el embedder apagado salvo donde se prende a mano | No |
| `test_progression.py` | Tablas de progresión SRD 5.2: cuántos conjuros y dotes tocan por clase y nivel | No |
| `test_loot.py` | Tesoro en las tablas A–E: receta por nivel, salto 91–100, agrupado | No |
| `test_partial.py` | `PartialJson`: de los tokens a snapshots mostrables | No |
| `test_observability.py` | Trazas de LangSmith con un cliente que graba lo que mandaría | No |
| `test_generation_route.py` | `POST /personajes/generar` en JSON y SSE: cuándo cobra cupo, reembolsos, cortes por tiempo, desconexión | Casi todo |
| `test_quota.py` | Plan efectivo y cupo diario atómico | Casi todo |
| `test_portraits.py` | Retratos: grafo, una generación por personaje, cupo mensual, recuperación de fallas | La mitad |
| `test_similar_characters.py` | Vectores al guardar, `GET /personajes/{id}/parecidos` y publicar | Casi todo |
| `test_spell_embeddings.py` | `spell_embedding_text`, `refresh_spell_embeddings` y `rank_spells` | Casi todo |
| `test_characters_api.py` | CRUD de `/personajes` | Sí |
| `test_library_api.py` | `/biblioteca`, compartir y `/compartidos/{token}` | Sí |
| `test_catalog_api.py` | `/conjuros`, `/dotes` y el seed | Sí |
| `test_user_cards_api.py` | Tarjetas de conjuros y dotes del usuario | Sí |
| `test_community_cards_api.py` | Tarjetas publicadas y favoritos | Sí |
| `test_herbarium_api.py` | `/herbolario`, su seed y `{"herb": id}` en el equipo | Casi todo |
| `test_forge_api.py` | `/forja`, su seed y `{"forge": id}` en equipo, armas y armadura | Casi todo |

«Base» indica si los tests piden `engine`, `session` o `client`. En `ci.yml` (sin base) corre más o menos la mitad de
las funciones de test; el resto corre en `neon-preview.yml`, contra `preview/pr-N` (ver [CI/CD](../operations/ci-cd.md)).

## Cómo se reemplazan los modelos

- **Generación**: `test_generation_route.py` reemplaza `agents.routes.generate_character` y `add_choices` con
  `monkeypatch`, y fija `settings.openai_api_key` en un valor falso para pasar el chequeo de 503.
- **Paso 1 y paso 2**: `test_character.py` y `test_choices.py` le pasan al código un agente falso cuyo `ainvoke` devuelve
  una respuesta armada. `test_choices.py` pone `get_embedder` en `None` por defecto (autouse `no_embedder`), porque con
  `OPENAI_API_KEY` en el `.env` devolvería el embedder de OpenAI.
- **Retratos**: `test_portraits.py` reemplaza `get_provider` y `get_storage` con `app.dependency_overrides` y
  `translate_look` con `monkeypatch`.
- **Embeddings**: `FakeEmbedder`, inyectado por el fixture `client`.

## Por qué así

### Branch de Neon real en vez de una base falsa

- **Por qué**: la API usa JSONB, `pgvector`, `unaccent`, `INSERT … ON CONFLICT` para los cupos e identidades de
  Postgres. SQLite o mocks de sesión no prueban nada de eso.
- **Qué se descartó**: no hay un Postgres local ni SQLite en los tests; la base es la misma versión de Neon que en
  producción.
- **Consecuencia o costo**: los tests de base necesitan red y una URL de Neon; sin ella se saltean (por eso `ci.yml`
  corre solo los puros).

### Una transacción por test, con los commits como savepoints

- **Por qué**: las rutas hacen `session.commit()` de verdad. Con `join_transaction_mode="create_savepoint"`, esos
  commits quedan dentro de la transacción externa y el `rollback` final deja el branch `test` como estaba, sin truncar
  tablas ni recrear la base.
- **Qué se descartó**: borrar las tablas entre tests, que es más lento y obliga a resembrar.
- **Consecuencia o costo**: el código que abre su **propia** conexión (`Session(engine)` directo) escribiría fuera de
  la transacción. Por eso las tareas de fondo usan `get_session_factory`, que el fixture `client` reemplaza.

### Migrar a `head` una vez por corrida

- **Por qué**: así cada corrida prueba también las migraciones nuevas sobre el branch `test`, y nadie tiene que
  acordarse de migrarlo.
- **Consecuencia o costo**: la migración **no** se deshace (corre con `engine.begin()`, que hace commit). Si editás una
  migración ya aplicada en `test`, reseteá el branch desde `main` en Neon.

### Sin red de IA y sin trazas

- **Por qué**: un test que llama a OpenAI o a Gemini gasta plata, es lento y no es determinista. Un test que manda
  trazas ensucia LangSmith.
- **Consecuencia o costo**: lo que se prueba es el código alrededor del modelo (validación, reintentos, cupo,
  streaming), no la calidad de la respuesta. Eso va en [tests y evals de IA](../ai/testing-and-evals.md).

## Qué se hizo

- `a58ebd2`: `conftest.py` con el branch `test`, la transacción que se deshace y los primeros tests de la API.
- `26aaf53` (PR #11): usuario falso y `login_as`.
- `ab95e76`: `FakeEmbedder`, `no_tracing` y `get_session_factory` en el `client`.
- `0d28f92`: el job de Neon pasa a 30 minutos por los tests de retratos.

## Trampas

- **Una tarea de fondo con `Session(engine)`**: en los tests escribe en el branch `test` fuera de la transacción y deja
  datos. Usá la dependencia `get_session_factory`.
- **Un cliente nuevo que lee la clave del entorno**: con `OPENAI_API_KEY` en el `.env`, un test podría terminar
  llamando a OpenAI. Reemplazalo con `dependency_overrides` o `monkeypatch`, como `get_embedder`.
- **Override sin limpiar**: si un test agrega un override fuera del fixture `client`, tiene que sacarlo
  (`test_portraits.py` hace `pop` al final); si no, contamina los tests siguientes.
- **`DATABASE_URL` en el entorno**: si tu shell la tiene exportada, `conftest.py` no la pisa, y `db.engine` usa esa
  base, no `test`.

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/tests/conftest.py` | `engine`, `session`, `client`, `current_user`, `login_as`, `FakeEmbedder`, `no_tracing`, `valid_payload` |
| `apps/api/tests/test_*.py` | Los tests (ver la tabla) |
| `apps/api/pyproject.toml` | `[tool.pytest.ini_options]`: `pythonpath = ["."]`, `testpaths = ["tests"]` |
| `apps/api/migrations/env.py` | Acepta la conexión que le pasa `engine` |
| `.github/workflows/ci.yml` | pytest sin base |
| `.github/workflows/neon-preview.yml` | pytest con base en `preview/pr-N` |
