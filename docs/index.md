---
slug: /
title: Compendios Infinitos
sidebar_label: Inicio
sidebar_position: 0
description: Portada y guía de lectura de la documentación técnica de Compendios Infinitos.
---

Compendios Infinitos es un compendio de D&D 2024 (SRD 5.2) que genera personajes con IA: una web en Next.js, una API
en FastAPI sobre Postgres (Neon) y un motor de reglas en TypeScript compartido, todo en un monorepo de Turborepo con
pnpm. La API le pide las _decisiones_ del personaje a un modelo de OpenAI (`gpt-6-luna`) y el motor de reglas calcula
todo lo demás; los retratos salen de Gemini.

Si recién llegás al proyecto, empezá por [Primeros pasos](./getting-started/index.md): en una tarde tenés web y API
levantadas.

## Cómo funciona: leé los flujos en este orden

Cada página de flujo sigue un pedido de punta a punta, archivo por archivo, y explica por qué se decidió así. Están
ordenadas para que cada una se apoye en las anteriores.

1. [Vista general](./architecture/index.md): las piezas del sistema y las decisiones que las atan.
2. [Navegación e idiomas](./architecture/flow-navigation-i18n.md): un pedido de página, del navegador al HTML, con
   las rutas traducidas.
3. [Autenticación](./architecture/flow-auth.md): ingreso con Neon Auth, cookies de sesión, JWT y verificación en
   FastAPI.
4. [Generar un personaje](./architecture/flow-generate-character.md): `POST /personajes/generar`, el modelo, los
   dados, el botín y el stream SSE.
5. [Guardar un personaje](./architecture/flow-save-character.md): de la hoja a la fila en Postgres, y vuelta.
6. [Modelo de datos](./architecture/flow-data-model.md): las tablas y sus relaciones.
7. [Cupo diario](./architecture/flow-quota.md): el contador atómico, los reembolsos y el 429.
8. [Retratos](./architecture/flow-portrait.md): el grafo de LangGraph que dibuja el retrato y el busto.
9. [Biblioteca y links compartidos](./architecture/flow-library-and-sharing.md): la lista de tus cosas, publicar y
   compartir.
10. [Personajes parecidos](./architecture/flow-similar-characters.md): embeddings y búsqueda por vector con pgvector.

## Secciones

- [Primeros pasos](./getting-started/index.md): qué es el proyecto, cómo levantarlo en local, los comandos y cómo
  está organizado el repo.
- [Arquitectura](./architecture/index.md): componentes del sistema y los flujos de punta a punta (la lista de arriba).
- [API (apps/api)](./api/index.md): FastAPI, SQLModel, autenticación, personajes, catálogo, retratos y cupos.
- [Web (apps/web)](./web/index.md): rutas, idiomas, páginas, el generador y los componentes de layout.
- [Paquetes](./packages/rules.md): el motor de reglas (`@repo/rules`) y la
  [hoja de personaje](./packages/character-sheet.md) (`@repo/character-sheet`).
- [IA y LangChain](./ai/index.md): la generación de personajes con OpenAI, paso por paso.

## Referencia

- Operaciones: [Ambientes](./operations/environments.md), [CI/CD](./operations/ci-cd.md) y
  [Migraciones](./operations/migrations.md).
- [Ambientes, CI y deploy](./deployment.md): secretos y variables por ambiente.
- [Base de datos](./database.md)
- [Internacionalización](./i18n.md)
- [Glosario](./glossary.md)
- Specs (registros de decisión): [cuentas y cupos](./specs/auth-and-limits.md),
  [conjuros y dotes](./specs/spells-and-feats.md), [Forja](./specs/forge.md), [Herbolario](./specs/herbarium.md),
  [cartas de usuario](./specs/user-cards.md), [web contra la API](./specs/characters-web-api.md) (reemplazada) y
  [motor de reglas en Python](./specs/rules-engine-python.md) (propuesta).
