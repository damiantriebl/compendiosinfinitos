# Compendios Infinitos

**English** · [Español](README.es.md)

**An AI character generator for Dungeons & Dragons (2024 rules).** Describe who you need ("a grumpy dwarf
blacksmith who used to be a soldier") and the app writes a complete, rules-valid character sheet. The sheet fills in
live while the model writes it.

This is a side project. I use it to practice **production-style AI engineering and backend work in Python**:

- structured LLM output with a hard schema contract;
- streaming;
- constrained choices against a database catalog;
- cost and abuse controls;
- an API that is tested, migrated and deployed like a real one.

The web frontend (Next.js) is part of the repo, but the main work is in [`apps/api`](apps/api).

> Code is in English. Code comments, commit messages and the in-depth docs in [`docs/`](docs) are in Spanish,
> because Spanish is the product's primary language. The UI ships in Spanish, English and Portuguese.

---

## The tomes

The compendium is split into six tomes:

| Tome           | What's in it                                                                           | Status                                                         |
| -------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Characters** | Characters of any class (blacksmiths, innkeepers, fighters, druids…) with a full sheet | Working: AI generation, blank sheet, library and share links   |
| **Arcana**     | Spells, cantrips and rituals                                                           | Working: the 338 SRD spells, plus your own and community cards |
| **Feats**      | Origin and general feats, fighting styles and epic boons                               | Working: the 17 SRD feats, plus your own and community cards   |
| **Forge**      | Weapons, armor and gear                                                                | Planned                                                        |
| **Herbarium**  | Herbs, roots, poisons, salves and plasmas                                              | Planned                                                        |
| **Bestiary**   | Creatures, spirits and beasts, with their stat block and plate                         | Planned                                                        |

---

## Everything that uses AI

A map of every part of the project that calls a model, prepares data with one, or tests it.

### Generation in the API ([`apps/api/agents/`](apps/api/agents))

| File                                               | What it does                                                                             |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [`character.py`](apps/api/agents/character.py)     | Step 1: the agent that writes the character, its middleware, retry policy and time limit |
| [`schemas.py`](apps/api/agents/schemas.py)         | The JSON Schema projection that OpenAI's strict mode accepts                             |
| [`partial.py`](apps/api/agents/partial.py)         | Partial-JSON snapshots for streaming                                                     |
| [`choices.py`](apps/api/agents/choices.py)         | Step 2: the model picks spells and feats by id, from a list built from the database      |
| [`progression.py`](apps/api/agents/progression.py) | The SRD class tables that decide how many cantrips, spells and feats a character gets    |
| [`loot.py`](apps/api/agents/loot.py)               | Treasure, rolled in code with a seed on d100 tables                                      |
| [`models.py`](apps/api/agents/models.py)           | The `ChatOpenAI` subclass that cleans up a provider quirk                                |
| [`routes.py`](apps/api/agents/routes.py)           | The SSE endpoint, quota refunds and cancellation                                         |
| [`accounts/quota.py`](apps/api/accounts/quota.py)  | The daily quota of generated sheets, atomic in Postgres                                  |
| [`settings.py`](apps/api/settings.py)              | The model and its limits: `LLM_MODEL`, `LLM_EFFORT`, `LLM_MAX_TOKENS`                    |

### Generation in the web app ([`apps/web`](apps/web))

| File                                                                                    | What it does                                                                       |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [`app/api/characters/generate/route.ts`](apps/web/app/api/characters/generate/route.ts) | The route handler that calls the API from the server and passes the stream through |
| [`app/[lang]/characters/stream.ts`](apps/web/app/[lang]/characters/stream.ts)           | The client that reads the SSE stream and turns it into typed events                |
| [`app/[lang]/characters/contract.ts`](apps/web/app/[lang]/characters/contract.ts)       | The contract: the generator's input and the stream's events                        |
| [`app/[lang]/characters/characters.tsx`](apps/web/app/[lang]/characters/characters.tsx) | The "Generate with AI" drawer and the sheet that fills in live                     |
| [`app/[lang]/characters/mock-stream.ts`](apps/web/app/[lang]/characters/mock-stream.ts) | The fake generator (`GENERATOR=mock`), so Playwright and local dev spend no quota  |

### Data prepared with AI

- **The Spanish translation of all 338 spells**
  ([`apps/api/scripts/srd/spell_texts_es.json`](apps/api/scripts/srd/spell_texts_es.json)).
  - It was done with an LLM and checked automatically: same paragraphs, same dice expressions, and no English left
    over.
  - The translation rules (voseo, the project glossary, feet to meters) are in
    [`apps/api/scripts/srd/README.md`](apps/api/scripts/srd/README.md).

### Design docs ([`docs/ai/`](docs/ai), in Spanish)

| Page                                                        | What it covers                                                                               |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [Overview](docs/ai/index.md)                                | What the model decides and what the code decides, the "ladder", and the stage of each piece  |
| [Generation endpoint](docs/ai/generation-endpoint.md)       | `POST /personajes/generar` step by step: quota, errors, streaming and the sequence diagram   |
| [Schema for the LLM](docs/ai/llm-schema.md)                 | Why the model doesn't get the full schema, and how the answer is validated afterwards        |
| [Equipment, backstory and treasure](docs/ai/loot-tables.md) | Equipment level, backstory length and treasure tables A–E                                    |
| [Future stages](docs/ai/stages.md)                          | The four stages: character, spells and feats by id, a village with LangGraph, an assistant   |
| [Claude rules](docs/ai/claude-rules.md)                     | The pitfalls of using Claude from LangChain (the original design, before the move to OpenAI) |
| [Spells and feats](docs/specs/spells-and-feats.md)          | The spec of the catalog with integer ids, which is what step 2 offers the model              |
| [Accounts and limits](docs/specs/auth-and-limits.md)        | The spec of accounts, plans and the daily generation quota                                   |

### Tests

- **API** ([`apps/api/tests/`](apps/api/tests)):
  - [`test_character.py`](apps/api/tests/test_character.py): step 1, with the model replaced by a fake;
  - [`test_choices.py`](apps/api/tests/test_choices.py) and [`test_progression.py`](apps/api/tests/test_progression.py):
    step 2 and the class tables;
  - [`test_partial.py`](apps/api/tests/test_partial.py): partial-JSON snapshots;
  - [`test_loot.py`](apps/api/tests/test_loot.py): treasure rolls;
  - [`test_generation_route.py`](apps/api/tests/test_generation_route.py): the endpoint, SSE and quota refunds;
  - [`test_quota.py`](apps/api/tests/test_quota.py): the daily quota.
- **Web:** [`apps/web/e2e/characters.spec.ts`](apps/web/e2e/characters.spec.ts), end to end with the fake generator.

None of them spend tokens: model calls are replaced by fakes.

### For coding agents

[`AGENTS.md`](AGENTS.md) holds the repo's conventions (code in English, explanations in Spanish, SRD terms) for the
agents that work on the code.

---

## What this project shows

### AI engineering (LangChain v1, OpenAI)

- **Two-step generation pipeline:**
  1. one structured call writes the character;
  2. a second call picks spells and feats **by id**, from a list built from the database.
  - The model can't invent a spell, because the ids it may return are a JSON Schema `enum`.
- **Strict structured output:** `create_agent` with `ProviderStrategy(strict=True)`.
  - The model doesn't see the full JSON Schema. It gets a **projection** made for OpenAI's strict mode: optional fields
    become nullable, the validation keywords strict mode can't take are stripped, and free-text class names are cut to
    a closed `enum`.
  - The result is then validated against the **full** schema with `jsonschema`.
- **"The model chooses and narrates; the code rolls, computes and validates":**
  - Ability scores are rolled in code with a seeded RNG. The model only ranks which ability should get the highest roll.
  - Treasure (magic items, potions, scrolls) is rolled in code from the same seed on d100 loot tables. The tables are
    shared with the TypeScript side through a generated JSON file. Loot uses its own RNG stream, so adding treasure
    never changes the ability scores.
  - Derived numbers (AC, HP, save DCs) are never generated. A rules engine computes them.
- **Live streaming over SSE.**
  - A partial-JSON parser shows only _finished_ keys, plus free text while it grows. A half-written id (`"dw"` of
    `"dwarf"`) or a cut number (`1` of `12`) never reaches the UI.
  - The schema's property order is tuned so the sheet fills top to bottom.
- **A retry policy that fits each kind of failure:**
  - temporary provider errors are retried once (middleware);
  - invalid JSON gets one more attempt;
  - **refusals are never retried**, because retrying only pays for another "no";
  - every model call has a hard cap.
  - The SDK's own retries are turned off, so the two retry layers never multiply.
- **Cost and abuse controls:**
  - a daily per-user quota, enforced atomically in Postgres;
  - failed generations are refunded, with a daily cap, because a user could cause refusals on purpose to burn tokens
    for free;
  - a client disconnect cancels the model call and is not refunded;
  - one shared time budget (80 s) stays under the frontend's 90 s cutoff, so the API is the one that times out and
    refunds the user.
- **Prompt-injection hygiene:**
  - user input goes in as _material_, never as instructions;
  - pre-filled sheets are truncated to cap the cost per request;
  - the second step sees only ids and names.
- **A provider quirk handled at the right layer:** sometimes the model sends an extra `commentary` message with
  structured output, and it breaks JSON parsing. A small `ChatOpenAI` subclass removes those blocks in both the
  non-streaming and the streaming paths, before LangChain parses anything.

### Backend engineering (FastAPI, SQLModel, Postgres)

- **Auth:** JWTs from Neon Auth, checked in the API.
  - EdDSA only, against a cached JWKS, so tokens with `alg: none` or `HS256` are rejected.
  - Issuer and audience are pinned.
  - When Neon rotates its keys, the API fetches the JWKS again.
- **Race-free quota on serverless:** one `INSERT … ON CONFLICT DO UPDATE … WHERE count < limit RETURNING`.
  - It needs no locks in the app.
  - Two concurrent requests can't both pass the limit, which a `SELECT` followed by an `UPDATE` could allow.
- **One schema shared by TypeScript and Python:** the character JSON Schema is generated from TypeScript
  (`packages/rules`).
  - The Python API checks against the same file what it stores _and_ what the LLM returns.
  - The database stores only a compact payload of _decisions_. Everything derivable is computed when the character is
    read, so a rules fix updates every saved character.
- **Data pipeline from the official SRD:** the official SRD 5.2.1 PDF (CC-BY-4.0) becomes a seed of **338 spells and
  17 feats**.
  - It goes through `pdftotext` and parsers that rebuild paragraphs and drop page furniture.
  - Ids stay stable across rebuilds, so saved characters keep pointing at the same spells.
  - All 338 spells are fully translated into Spanish (see [Data prepared with AI](#data-prepared-with-ai)).
  - Lookups that miss a language fall back to English.
- **User content:** users can write their own spell and feat cards and publish them to the community. Other users can
  star them.
  - There is a cap of 500 cards per type and per user.
  - When a card is deleted, characters that used it keep an inline copy.
- **Migrations:** Alembic on Neon Postgres.
  - Every migration is rehearsed on a throwaway database branch: upgrade, check, downgrade, upgrade.
  - CI creates a Neon branch for each pull request, migrates it and runs the tests there.
  - Production migrates on merge, so migrations are written expand/contract.
- **Tests:**
  - **214 pytest tests.** Each test runs inside a transaction that is rolled back, with routes' commits turned into
    savepoints.
  - LLM calls are replaced by fakes, so the suite spends no tokens.
  - **Playwright** end-to-end tests run against a mock generator.

---

## Architecture

```mermaid
flowchart LR
    B["Browser"] -->|"POST"| W["Next.js route handler<br/>/api/characters/generate"]
    W -->|"Bearer JWT<br/>Accept: text/event-stream"| A["FastAPI<br/>POST /personajes/generar"]
    A --> Q[("Daily quota<br/>Postgres")]
    A --> S1["Step 1: character<br/>create_agent + strict schema"]
    S1 --> V["Seeded dice rolls<br/>+ jsonschema validation"]
    V --> S2["Step 2: spells and feats<br/>ids from an enum"]
    S2 --> C[("SRD catalog<br/>338 spells, 17 feats")]
    A -.->|"SSE: stage, partial, done / error"| W
    W -.->|"stream passthrough"| B
```

- Only the Next.js server talks to the API, from Server Components, Server Actions and one route handler. The
  browser never sees the API URL or the token.
- The API is a stateless FastAPI app on Vercel. Postgres runs on Neon, with separate `main`, `dev` and `test`
  branches.

### The generation pipeline, step by step

`POST /personajes/generar` (see [`apps/api/agents/`](apps/api/agents)):

1. **Before any token is spent:**
   - The API checks the session (401) and the request body (422).
   - Without an API key it returns 503.
   - Then it charges one sheet from the daily quota (429 if none are left).
   - The quota is charged in the handler, not in a FastAPI dependency. FastAPI resolves dependencies _before_ it
     validates the body, so a 422 would otherwise cost the user a sheet.
2. **Step 1, the character** ([`character.py`](apps/api/agents/character.py)):
   - A LangChain `create_agent` with no tools.
   - A dynamic system prompt for each locale (three fixed variants, so they can be cached).
   - `ModelRetryMiddleware` for temporary errors and `ModelCallLimitMiddleware` as a hard cap.
   - The output is checked against the full JSON Schema.
   - Then the seeded rolls replace the model's ability scores: its highest score gets the highest roll, and so on.
   - The request sets an **equipment level** (`basic`, `intermediate`, `full`) and a **backstory length** (`short`,
     `medium`, `long`). The model writes gear and story to match. As soon as the character's level is known, the code
     rolls the treasure ([`loot.py`](apps/api/agents/loot.py)), so the live preview already shows the final items.
3. **Step 2, spells and feats** ([`choices.py`](apps/api/agents/choices.py)). It runs only for adventurers;
   townsfolk have no spells.
   - **Candidate lists:** the code builds them from the database, using the class tables of the SRD
     ([`progression.py`](apps/api/agents/progression.py)): how many cantrips, how many prepared spells, the highest
     spell level, origin and general feats, fighting styles, and feat prerequisites.
   - **No LLM call when nothing needs choosing:** if a list has no more options than the character gets, everything
     is assigned without calling the model.
   - **Cleaning the answer:** ids outside the list are dropped, duplicates are removed, and the count is capped.
     Booleans are filtered out too, because `True` is an `int` in Python.
   - **If step 2 fails,** the character is still returned without spells. It's better to degrade than to waste a
     valid character.
4. **Response:**
   - with `Accept: text/event-stream`, a stream of SSE events;
   - otherwise, one JSON object at the end.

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

Every `partial` event is a full snapshot, not a delta: if the model retries, the next snapshot simply replaces the
last one. The scores already come with the final rolls (same seed), so the numbers don't change when `done` arrives.

### Where to look in the code

| Topic                                             | File                                                           |
| ------------------------------------------------- | -------------------------------------------------------------- |
| Agent setup, middleware, retry policy, timeout    | [`apps/api/agents/character.py`](apps/api/agents/character.py) |
| JSON Schema → strict-mode projection              | [`apps/api/agents/schemas.py`](apps/api/agents/schemas.py)     |
| Partial-JSON snapshots for streaming              | [`apps/api/agents/partial.py`](apps/api/agents/partial.py)     |
| Constrained choice of spells and feats by id      | [`apps/api/agents/choices.py`](apps/api/agents/choices.py)     |
| Seeded treasure rolls on loot tables              | [`apps/api/agents/loot.py`](apps/api/agents/loot.py)           |
| Provider quirk workaround (`ChatOpenAI` subclass) | [`apps/api/agents/models.py`](apps/api/agents/models.py)       |
| SSE endpoint, quota refunds, cancellation         | [`apps/api/agents/routes.py`](apps/api/agents/routes.py)       |
| Atomic daily quota                                | [`apps/api/accounts/quota.py`](apps/api/accounts/quota.py)     |
| JWT verification (EdDSA + JWKS)                   | [`apps/api/auth/tokens.py`](apps/api/auth/tokens.py)           |
| SRD PDF → seed pipeline                           | [`apps/api/scripts/srd/`](apps/api/scripts/srd)                |
| Test fixtures (transaction rollback per test)     | [`apps/api/tests/conftest.py`](apps/api/tests/conftest.py)     |
| Design notes on the AI (Spanish)                  | [`docs/ai/`](docs/ai)                                          |

---

## Tech stack

| Layer            | Technology                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| API (`apps/api`) | Python 3.13 with [uv](https://docs.astral.sh/uv/) · FastAPI · SQLModel · Alembic · psycopg 3 · PyJWT · jsonschema                           |
| AI               | LangChain v1 (`create_agent`, middleware, `ProviderStrategy`) · `langchain-openai` (Responses API). The model is configurable (`LLM_MODEL`) |
| Database         | Postgres on [Neon](https://neon.tech) (branches for dev, test, each PR and production) · Neon Auth                                          |
| Web (`apps/web`) | Next.js 16 (App Router, Server Actions) · React 19 · Tailwind CSS 4 · i18n with translated routes                                           |
| Shared packages  | `@repo/rules` (D&D 2024 rules engine and the JSON Schema source) · `@repo/character-sheet` · `@repo/i18n`                                   |
| Tests            | pytest · Vitest · Playwright                                                                                                                |
| Infra            | Turborepo + pnpm monorepo · Vercel (web and API) · GitHub Actions (CI, Neon branches per PR, production migrations)                         |

## Repository layout

```text
apps/
  api/                  FastAPI service
    agents/             LLM pipeline: character, spells and feats, streaming, model setup
    accounts/           Plans and daily generation quota
    auth/               Neon Auth JWT verification
    catalog/            SRD spells and feats, user cards, community, favorites
    characters/         Character CRUD and share links
    library/            A user's saved items
    migrations/         Alembic
    schemas/            JSON Schemas (generated from packages/rules)
    scripts/            Seeding, migration rehearsal, SRD import
    seeds/              spells.json, feats.json
    tests/
  web/                  Next.js app (the "tomes": Characters, Arcana, Feats, Library...)
  docs/                 Docusaurus documentation site (Spanish)
packages/
  rules/                D&D 2024 rules engine (TypeScript) and payload schema
  character-sheet/      Character sheet component
  i18n/                 Locales, translated routes, translate()
  ui/, eslint-config/, typescript-config/
docs/                   Design notes, specs, API reference (Spanish)
```

---

## Getting started

### Prerequisites

- **Node.js 24+** and **pnpm 11**. Running `corepack enable` is enough: the pnpm version is pinned in `package.json`.
- **Python 3.13+** and **[uv](https://docs.astral.sh/uv/)**.
- **Postgres:**
  - The project uses [Neon](https://neon.tech), with a `dev` branch and a `test` branch.
  - Any Postgres 16+ works for the database itself.
  - Signing in needs **Neon Auth**. Without it you can browse the site and the catalog, but you can't sign in,
    generate or save.
- An **OpenAI API key**, to generate characters. Without one, the generation endpoint returns 503 and charges no quota.
- Optional: **PowerShell 7** (`pwsh`) for `pnpm dev:all`.

### 1. Install

```sh
git clone https://github.com/damiantriebl/compendiosinfinitos.git
cd compendiosinfinitos
corepack enable
pnpm install
cd apps/api && uv sync && cd ../..
```

### 2. Configure environment variables

**API:** copy `apps/api/.env.example` to `apps/api/.env`.

| Variable                                          | Required       | What it's for                                                                             |
| ------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                    | Yes            | Postgres, pooled connection. Used by the app                                              |
| `DATABASE_URL_UNPOOLED`                           | Recommended    | Direct connection. Used by Alembic                                                        |
| `TEST_DATABASE_URL`                               | For DB tests   | A separate database for pytest. Without it, the database tests are skipped                |
| `NEON_AUTH_BASE_URL`                              | For sign-in    | Neon Auth URL (`https://ep-….neonauth…/neondb/auth`). The API downloads the JWKS from it  |
| `OPENAI_API_KEY`                                  | For generation | Without it, `POST /personajes/generar` returns 503                                        |
| `LLM_MODEL`, `LLM_EFFORT`, `LLM_MAX_TOKENS`       | No             | Model id, reasoning effort and max output tokens (defaults: `gpt-6-luna`, `low`, `16000`) |
| `FREE_DAILY_GENERATIONS`, `PRO_DAILY_GENERATIONS` | No             | Daily quota per plan (defaults: 3 and 50)                                                 |
| `DAILY_GENERATION_REFUNDS`                        | No             | Failed generations refunded per user per day (default: 3)                                 |
| `NEON_API_KEY`                                    | No             | Only for `db:rehearse` (temporary Neon branches)                                          |

Neon connection strings can be pasted as they are: `settings.py` rewrites them to use the psycopg 3 driver.

**Web:** copy `apps/web/.env.example` to `apps/web/.env.local`.

| Variable                  | What it's for                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| `API_URL`                 | `http://127.0.0.1:8000`. Read only by the Next.js server                                     |
| `NEON_AUTH_BASE_URL`      | The **same** Neon Auth URL as the API. The API rejects tokens issued by a different instance |
| `NEON_AUTH_COOKIE_SECRET` | 32+ characters, for example the output of `openssl rand -base64 32`                          |
| `GENERATOR=mock`          | Optional: use a fake generator instead of the API, which spends no tokens or quota           |

### 3. Prepare the database

```sh
pnpm --filter @repo/api db:migrate   # alembic upgrade head
pnpm --filter @repo/api db:seed      # load the SRD catalog (idempotent upsert)
```

As a safety guard, the seed refuses to run against anything but the project's Neon `dev` branch. With your own
database, add `--force`:

```sh
pnpm --filter @repo/api db:seed --force
```

### 4. Run

```sh
pnpm dev:all        # Windows / PowerShell: frees ports 3000 and 8000, creates missing env files, starts both apps
# or
pnpm dev            # web + API through Turborepo
```

| URL                            | What it is                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------- |
| <http://localhost:3000>        | The web app. It redirects to your browser's language (`/es`, `/en` or `/pt`) |
| <http://127.0.0.1:8000/docs>   | Interactive API docs (Swagger UI)                                            |
| <http://127.0.0.1:8000/health> | Health check                                                                 |

To run one app only: `pnpm dev --filter web` or `pnpm --filter @repo/api dev`.

---

## Usage

### In the browser

1. **Create an account:** go to `/en/sign-in`, enter an email and a password, and choose **Create account**.
2. **Generate a character:** open **Characters** (`/en/characters`) and choose **Generate with AI**.
   - Describe the character, and optionally set the setting, disposition, age, up to three tones, equipment level and
     backstory length.
   - A long backstory or full equipment adds a third page to the sheet, with the full chronicle and the treasure.
   - Fields you already typed on the sheet are kept: the model builds the character around them.
   - The sheet fills in live. Spellcasters get spells and feats in a second pass.
3. **Save, edit and share:** save the character to your **Library**, edit any field, or create a read-only share
   link.
4. **Browse the catalog:**
   - **Arcana** (`/en/arcana`) lists the 338 SRD spells, community cards, your favorites and your own cards, with
     filters by class, level and source.
   - **Feats** (`/en/feats`) does the same for feats.
   - You can write your own cards and publish them.

The free plan allows 3 generated sheets per day. The UI shows how many are left and when the limit resets.

### Calling the API directly

The catalog is public:

```sh
# Level 0-1 wizard spells, in English
curl "http://127.0.0.1:8000/conjuros?clase=wizard&nivel_max=1&locale=en"

# One spell, full card (Spanish by default; fields without a translation fall back to English)
curl "http://127.0.0.1:8000/conjuros/21?locale=es"

# Feats in one category
curl "http://127.0.0.1:8000/dotes?categoria=origin&locale=en"
```

Everything else needs a Neon Auth JWT as `Authorization: Bearer <token>`.

| Method and path                                                    | What it does                                                                                    |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `POST /personajes/generar`                                         | Generates a character. JSON, or SSE with `Accept: text/event-stream`                            |
| `GET /cuenta`                                                      | Plan and today's quota                                                                          |
| `POST`, `GET /personajes`                                          | Create a character (the payload is validated against the schema) or list yours                  |
| `GET`, `PUT`, `DELETE /personajes/{id}`                            | Read, replace or delete a character                                                             |
| `POST`, `DELETE /personajes/{id}/compartir`                        | Create or revoke a share link                                                                   |
| `GET /compartidos/{token}`                                         | Read a shared character, no account needed                                                      |
| `GET /biblioteca`                                                  | Everything you saved                                                                            |
| `GET`, `POST /conjuros` and `/dotes`                               | Search the catalog (`origen=srd`, `comunidad`, `favoritos`, `mios` or `todos`) or create a card |
| `PUT`, `DELETE /conjuros/{id}` and `/dotes/{id}`                   | Edit or delete your card                                                                        |
| `PUT`, `DELETE /conjuros/{id}/favorito` and `/dotes/{id}/favorito` | Star or unstar a card                                                                           |

The API paths are in Spanish (the product's primary language). JSON keys and ids are in English. The full reference,
with every status code, is in [`docs/api/endpoints.md`](docs/api/endpoints.md).

---

## Development

| Command                                         | What it does                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm test`                                     | Vitest in the packages and pytest in the API                                               |
| `pnpm --filter @repo/api test`                  | API tests only. The database tests need `TEST_DATABASE_URL`                                |
| `pnpm --filter web e2e`                         | Playwright end-to-end tests. They need the API running; the web runs with `GENERATOR=mock` |
| `pnpm lint` / `pnpm check-types`                | ESLint (no warnings allowed) and TypeScript                                                |
| `pnpm --filter @repo/api db:revision "message"` | Autogenerate an Alembic migration. **Review it by hand**                                   |
| `pnpm --filter @repo/api db:rehearse`           | Rehearse the pending migration on a throwaway Neon branch                                  |
| `pnpm --filter docs dev`                        | The documentation site on <http://localhost:3200>                                          |

To rebuild the spell and feat seeds from the official SRD PDF, see
[`apps/api/scripts/srd/README.md`](apps/api/scripts/srd/README.md).

**Workflow:**

- `main` is protected. Changes come in through squash-merged pull requests, and the Node and Python checks must pass.
- Every pull request gets a Vercel preview.
- A pull request that touches `apps/api/**` also gets its own Neon branch, where CI runs the migrations and the tests.

---

## Roadmap

The AI design follows a simple rule: **use the lowest rung of the ladder that solves the problem.** A single structured
call is cheaper, faster and more predictable than an agent.

| Stage | What                                              | Rung                                                    | Status   |
| ----- | ------------------------------------------------- | ------------------------------------------------------- | -------- |
| 1     | One character                                     | One structured call                                     | Done     |
| 2     | Spells and feats by id                            | Fixed two-step workflow                                 | Done     |
| 3     | A whole village of N characters that fit together | LangGraph orchestrator–workers with `Send` (parallel)   | Designed |
| 4     | A conversational assistant for the Dungeon Master | Supervisor with subagents as tools, memory per campaign | Designed |

Stages 3 and 4 are designed in [`docs/ai/stages.md`](docs/ai/stages.md).

Other planned work:

- Port the rules engine to Python, with golden fixtures that prove it gives the same results as the TypeScript one
  ([`docs/specs/rules-engine-python.md`](docs/specs/rules-engine-python.md)).
- Monster generation, with the same pattern and its own schema.
- Payments for the Pro plan.
- The remaining tomes: Forge, Herbarium and Bestiary.

---

## License

- **Code:** [MIT](LICENSE).
- **Rules content:** derived from the System Reference Document 5.2.1 by Wizards of the Coast LLC, licensed under
  [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/).

Compendios Infinitos is unofficial fan content. It is not approved by or affiliated with Wizards of the Coast.
