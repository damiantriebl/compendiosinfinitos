---
slug: /
title: Compendios Infinitos
sidebar_label: Inicio
sidebar_position: 0
description: Portada de la documentación técnica de Compendios Infinitos.
---

Documentación técnica de Compendios Infinitos, el compendio de D&D 2024 (SRD 5.2): una web en Next.js, una API en
FastAPI y un motor de reglas compartido, todo en un monorepo de Turborepo con pnpm.

Si recién llegás al proyecto, empezá por [Primeros pasos](./getting-started/index.md).

## Secciones

- [Primeros pasos](./getting-started/index.md): qué es el proyecto, cómo levantarlo en local y cómo está organizado el
  repo.
- [Arquitectura](./architecture/index.md): componentes del sistema y los flujos de punta a punta.
- [API (apps/api)](./api/index.md): FastAPI, SQLModel, autenticación, personajes y cupo diario.
- [Web (apps/web)](./web/index.md): rutas, idiomas, páginas y componentes de layout.
- [Paquetes](./packages/rules.md): el motor de reglas (`@repo/rules`) y la
  [hoja de personaje](./packages/character-sheet.md) (`@repo/character-sheet`).
- [IA y LangChain](./ai/index.md): la generación de personajes con Claude.

## Referencia

- [Ambientes, CI y deploy](./deployment.md)
- [Base de datos](./database.md)
- [Internacionalización](./i18n.md)
- [Glosario](./glossary.md)
