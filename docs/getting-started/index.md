---
title: Compendios Infinitos
sidebar_label: Introducción
sidebar_position: 1
description: Qué es Compendios Infinitos, para quién es esta documentación y cómo está organizada.
---

Compendios Infinitos es una app web para quienes dirigen o juegan D&D con las reglas de 2024 (SRD 5.2). Reúne en un
solo compendio lo que necesita una partida: personajes generados con IA y con su hoja calculada, conjuros y dotes,
armas y equipo (la Forja), plantas y venenos (el Herbolario) y, más adelante, criaturas (el Bestiario). La interfaz está en español, inglés y portugués, con rutas traducidas (`/es/personajes`,
`/en/characters`, `/pt/personagens`).

El código vive en un monorepo de Turborepo con pnpm:

- `apps/web`: Next.js 16 (App Router, segmento `app/[lang]`, `proxy.ts`). Es lo que ve el usuario.
- `apps/api`: FastAPI + SQLModel + Alembic sobre Postgres en Neon. Guarda personajes, sirve el catálogo de la SRD y
  lleva las cuentas y el cupo diario.
- `packages/*`: el motor de reglas (`@repo/rules`), la hoja de personaje (`@repo/character-sheet`), los idiomas
  (`@repo/i18n`), los componentes compartidos (`@repo/ui`) y la configuración de ESLint y TypeScript.

Las cuentas las maneja Neon Auth (email y contraseña). Web y API se despliegan en Vercel como dos proyectos
(`compendios-web` y `compendios-api`).

## Qué funciona hoy y qué falta

| Funciona | Falta (futuro) |
| --- | --- |
| Interfaz en `es`, `en` y `pt` con rutas traducidas | El tomo del Bestiario: hoy muestra la página genérica «próximamente» (`_compendium/tome-page.tsx`) |
| Generación con IA: `POST /personajes/generar` con `gpt-6-luna` de OpenAI, por SSE. En el paso de conjuros, los más afines a la historia (por embeddings) van primero en cada casillero. `GENERATOR=mock` usa el generador falso (`characters/mock.ts`) para no gastar tokens ni cupo | Cargar `OPENAI_API_KEY` en el environment `production` de GitHub: sin ese secreto, `migrate-production.yml` saltea `db:embed` |
| Hoja de personaje completa, calculada con `@repo/rules` | Cobros del plan Pro: hoy `pro` se asigna a mano |
| Guardar (`POST`/`PUT /personajes`), abrir (`characters/[id]`), listar y borrar personajes (la Biblioteca, `library/`) | Ingreso con Google u otros proveedores: hoy solo email y contraseña |
| Links para compartir, publicar en la comunidad, favoritos y «personajes parecidos» por embeddings | Tests e2e en CI y previews de la web con su propia API |
| Retratos de personajes (Gemini por defecto, con cupo mensual aparte) | |
| Catálogo de la SRD 5.2: conjuros, dotes, la Forja y el Herbolario, más cartas propias del usuario | |
| Cuentas con Neon Auth y cupo diario de planillas (3 en free, 50 en pro) | |
| CI, previews con branch de Neon por PR y migración automática de producción | |

## Para quién es esta documentación

- **Quien se suma al proyecto:** empezá por esta sección (Primeros pasos). En una tarde tenés web y API levantadas,
  una cuenta creada y un personaje guardado en tu base.
- **Quien va a tocar una funcionalidad:** la sección Arquitectura sigue cada pedido de punta a punta, archivo por
  archivo y función por función. Antes de cambiar un flujo, leé el suyo.
- **Quien despliega o migra la base:** la sección Operaciones explica los workflows, los ambientes y el
  procedimiento de migraciones.

## Cómo está organizado el sitio

**Primeros pasos** (esta sección):

- [Entorno local](./local-setup.md): requisitos, variables de entorno, cómo levantar todo y problemas comunes.
- [Comandos](./commands.md): todos los scripts del repo, de turbo, uv, Alembic, Playwright y Vitest.
- [Monorepo](./monorepo.md): estructura de carpetas, workspaces, dependencias entre paquetes, `turbo.json` y
  convenciones de idioma.

**Arquitectura**: vista general y flujos de punta a punta.

- [Vista general](../architecture/index.md): componentes, responsabilidades y decisiones clave.
- [Navegación e idiomas](../architecture/flow-navigation-i18n.md): un pedido de página, del navegador al HTML.
- [Autenticación](../architecture/flow-auth.md): ingreso, cookies de sesión, JWT y verificación en FastAPI.
- [Generar un personaje](../architecture/flow-generate-character.md): `POST /personajes/generar`, del formulario al
  stream SSE, con el modelo de OpenAI, los dados y el botín.
- [Guardar un personaje](../architecture/flow-save-character.md): de la hoja a la fila en Postgres.
- [Modelo de datos](../architecture/flow-data-model.md): todas las tablas y sus relaciones.
- [Cupo diario](../architecture/flow-quota.md): el contador atómico, el plan efectivo y el 429.
- [Retratos](../architecture/flow-portrait.md): el grafo de LangGraph que dibuja el retrato.
- [Biblioteca y links compartidos](../architecture/flow-library-and-sharing.md): la lista, publicar y compartir.
- [Personajes parecidos](../architecture/flow-similar-characters.md): embeddings y búsqueda por vector.

**Operaciones**:

- [CI/CD](../operations/ci-cd.md): los workflows de GitHub Actions, Vercel y la protección de `main`.
- [Ambientes](../operations/environments.md): local, preview, producción, CI y test, pieza por pieza.
- [Migraciones](../operations/migrations.md): de un cambio de modelo a producción sin romper nada.

**Otras secciones del sitio**: hay secciones propias para la web (`apps/web`), la API (`apps/api`), cada paquete de
`packages/` y la generación con IA, que documentan cada archivo por separado. Esta sección y Arquitectura las unen.

**Documentos de referencia** que ya existían en el repo:

- [Base de datos](../database.md): Neon, branches, tablas, rutas de la API y migraciones.
- [Ambientes, CI y deploy](../deployment.md): secretos y variables por ambiente.
- [Internacionalización](../i18n.md): el contrato de idiomas y rutas traducidas.
- [Glosario](../glossary.md): los términos de reglas en es, en y pt, y cómo se nombran en el código.
- Specs (registros de decisión, con su estado arriba de todo): [cuentas y cupos](../specs/auth-and-limits.md),
  [conjuros y dotes](../specs/spells-and-feats.md), [cartas de usuario](../specs/user-cards.md),
  [Forja](../specs/forge.md), [Herbolario](../specs/herbarium.md), [web contra la API](../specs/characters-web-api.md)
  (reemplazada) y [motor de reglas en Python](../specs/rules-engine-python.md) (propuesta).

:::note Licencia
El código se distribuye bajo MIT. El contenido de reglas deriva del System Reference Document 5.2 de Wizards of the
Coast, bajo CC-BY-4.0 (ver `LICENSE`). Es un proyecto de fans, no oficial.
:::
