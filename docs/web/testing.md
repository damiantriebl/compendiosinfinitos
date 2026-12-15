---
title: Tests de la web
sidebar_label: Tests
sidebar_position: 9
description: Los tests end-to-end de apps/web con Playwright, la cuenta de prueba en Neon Auth, el generador falso y qué cubre cada spec.
---

## Qué es y para qué

`apps/web` no tiene tests unitarios propios: no hay Vitest ni archivos `*.test.ts` en la app (la lógica pura vive en
los paquetes, que sí tienen Vitest; ver [Paquetes](../packages/rules.md)). La web se prueba de punta a punta con
**Playwright**, en `apps/web/e2e/`: un navegador de verdad contra `next dev`, con una cuenta real de Neon Auth y,
para las specs que lo necesitan, la API y la base de `dev`.

## Cómo se usa

Antes: la API corriendo (`pnpm --filter @repo/api dev`) y `apps/web/.env.local` con el Neon Auth del mismo branch que
la API (ver [Configuración](./configuration.md)).

```powershell
# Toda la suite (levanta next dev en :3100 con GENERATOR=mock si no está corriendo)
pnpm --filter web e2e

# Una spec
pnpm --filter web exec playwright test e2e/characters.spec.ts

# Un test por nombre
pnpm --filter web exec playwright test -g "the sheet fills in live"
```

Para la spec de retratos, la API tiene que arrancar con `PORTRAITS_BACKEND=mock` (y `PORTRAIT_STORAGE_DIR=.portraits`)
en `apps/api/.env`.

## El flujo paso a paso

```mermaid
flowchart TD
    A[playwright test] --> B[webServer: pnpm exec next dev --port 3100<br/>env GENERATOR=mock]
    B --> C[proyecto setup: auth.setup.ts]
    C --> D[crea e2e-…@example.com en Neon Auth<br/>desde /es/ingresar]
    D --> E[guarda e2e/.auth/user.json]
    E --> F[proyecto chromium: todas las specs<br/>con storageState = user.json]
    F --> G{¿la spec usa la API?}
    G -- no --> H[corre siempre]
    G -- sí --> I[GET API_URL/health]
    I -- no responde --> J[test.skip]
    I -- ok --> K[corre contra la base de dev]
    I -- portraits != mock --> L[portrait.spec se saltea]
```

1. **Servidor.** `playwright.config.ts` → `webServer` corre `pnpm exec next dev --port 3100` con
   `env: { GENERATOR: "mock" }` y espera a que responda `http://localhost:3100/es` (hasta 120 s).
   `reuseExistingServer: true`: si ya hay algo en :3100, lo usa tal cual.
2. **Cuenta de prueba.** El proyecto `setup` corre `e2e/auth.setup.ts`: entra a `/es/ingresar`, crea una cuenta
   `e2e-<timestamp>-<azar>@example.com` con una contraseña al azar, espera volver a `/es` con «Mi cuenta» en la
   cabecera, borra la cookie `NEXT_LOCALE` y guarda la sesión en `e2e/.auth/user.json` (en `.gitignore`).
3. **Specs.** El proyecto `chromium` depende de `setup` y arranca cada test con ese `storageState`. Las specs que
   prueban lo que ve alguien sin cuenta lo vacían (`test.use({ storageState: { cookies: [], origins: [] } })` en
   `auth.spec.ts`) o abren un contexto nuevo con `browser.newContext()`.
4. **API.** Las specs que tocan la base leen `process.env.API_URL` (por defecto `http://127.0.0.1:8000`), piden
   `/health` en un `beforeEach` y se saltean si no responde. `portrait.spec.ts` además exige que
   `/health` diga `"portraits": "mock"`.

## Qué cubre cada spec

| Spec | API | Qué cubre |
| --- | --- | --- |
| `auth.setup.ts` | — | Crea la cuenta de prueba y guarda la sesión |
| `auth.spec.ts` | No | Sin sesión: el drawer pide ingresar (sin formulario), la cabecera ofrece «Ingresar», contraseña incorrecta da el error traducido |
| `ability-scores.spec.ts` | No | «¿Cómo funciona?» de los tres métodos; compra de puntos (el generador gasta 27 y el editor redistribuye); el método heroico nunca baja de 6 |
| `character-sheet.spec.ts` | No | La hoja contra el mapa de `@repo/character-sheet`: 410 controles con `name` y `data-pdf-id` únicos, cada uno en su bbox (±1 pt), la página 3 con sus 4 controles, sin imágenes raster, escribir el nombre y marcar una salvación de muerte |
| `characters.spec.ts` | No | La portada abre el generador; `/es/hoja` redirige; generar llena la hoja y cierra el drawer; la hoja se llena en vivo y queda en solo lectura; conserva lo escrito; clase desde la descripción o desde la hoja; tonos (hasta 3); en inglés; equipo básico/intermedio/completo e historia larga (página 3 y tesoro) |
| `characters-blank.spec.ts` | No | Una hoja en blanco no se guarda; con algo escrito se habilita «Guardar» |
| `characters-save.spec.ts` | Sí | Generar → guardar crea el personaje; guardar de nuevo lo reemplaza (PUT) |
| `sheet-inputs.spec.ts` | En parte | Campos numéricos; tamaño y alineamiento cerrados, especie con la lista de la SRD; multiclase; una clase homebrew conserva su dado de golpe al guardar y reabrir (este último, con API) |
| `library.spec.ts` | Sí | «Biblioteca» en la cabecera con sesión; guardar → biblioteca → abrir y editar → compartir → link de solo lectura → dejar de compartir → borrar; sin sesión pide ingresar |
| `similar-characters.spec.ts` | Sí | Dos personajes del mismo concepto → la tira «Personajes parecidos» aparece en el segundo → publicar y despublicar desde la biblioteca → borrar. **Sin trackear en git todavía** |
| `portrait.spec.ts` | Sí, con `PORTRAITS_BACKEND=mock` | Ilustrar una vez: el retrato aparece en la hoja, en la biblioteca y en el link compartido. Se saltea si la cuenta agotó el cupo del mes |
| `cards.spec.ts` | Sí | Tarjetas de conjuros y dotes: escribir en Arcana y encontrarla en la hoja y la biblioteca; «+ Crear conjuro» y «Agregar dote» desde la hoja; dotes de la SRD en una línea; tomo de dotes; sin sesión; «Ver» en una fila; abrir y editar; la hoja compartida abre la tarjeta del dueño sin sesión |
| `spells.spec.ts` | Sí | Arcana: lista por nivel, filtros, en inglés, favoritos con la estrella |
| `feats.spec.ts` | Sí | Dotes: categorías, filtros por fuente y categoría, texto completo en inglés, favoritos |
| `herbarium.spec.ts` | En parte | La ruta vieja del tomo redirige a la pestaña de Arcana (sin API); selector Conjuros/Herbolario, filtros, nombre con coma rechazado, una entrada va al equipo por id (con API) |
| `forge.spec.ts` | Sí | La Forja: cinco pestañas, filtros por sección y rareza, `?ver=forge-1019` (Greatsword), una armadura redirige a su pestaña, objeto mágico propio (crear, publicar, estrella, biblioteca, visto por otros), alcance en pies |
| `forge-sheet.spec.ts` | Sí | La Forja en la hoja: equipo, arma con su ataque y armadura que mueve la CA sobreviven a guardar y compartir; tarjetas propias creadas desde la hoja sobreviven a ser borradas |
| `i18n.spec.ts` | No | Redirecciones del proxy (Accept-Language, cookie `NEXT_LOCALE`, ruta sin prefijo, ruta canónica no traducida, links viejos de Civiles), `/en` y `/pt`, `hreflang` y canonical, el selector de idioma conserva la página, rutas traducidas de los tomos |
| `stars.ts` | — | Helper `starAndWait`: marca la estrella y espera la respuesta de la Server Action |

## Por qué así

### Una cuenta nueva por corrida, en el Neon Auth de verdad

- **Por qué:** generar, guardar y la biblioteca piden sesión, y la web obtiene el JWT de Neon Auth
  (`/token`). Simular eso dejaría afuera justo lo que más se rompe (cookie, proxy `/api/auth`, JWT que la API
  verifica). `auth.setup.ts` crea una cuenta con email único y la guarda como `storageState`.
- **Qué se descartó:** mockear Auth o reusar una cuenta fija.
- **Consecuencia o costo:** cada corrida deja una cuenta `e2e-…@example.com` en el Neon Auth del branch (en local,
  `dev`). Hace falta red y las variables de Auth en `.env.local`.

### `GENERATOR=mock` en el servidor de pruebas

- **Por qué:** con el generador falso los tests no llaman al modelo ni gastan el cupo diario de la cuenta de prueba.
  `mock-stream.ts` imita el stream de la API, así igual se prueba la hoja llenándose en vivo. Ver [Generador de personajes](./characters-generator.md#el-mock-imita-el-stream-no-solo-el-resultado).
- **Qué se descartó:** generar con el modelo real.
- **Consecuencia o costo:** el contrato real de `/personajes/generar` no se prueba en E2E; lo cubren los tests de la
  API. El mock igual pide sesión (el Route Handler la chequea antes).

### Puerto 3100, separado del dev

- **Por qué:** el `next dev` de trabajo corre en :3000 sin `GENERATOR=mock`. Playwright levanta el suyo en :3100 con
  el mock, así no se mezclan.
- **Qué se descartó:** reusar :3000.
- **Consecuencia o costo:** con `reuseExistingServer: true`, si ya hay un servidor en :3100 levantado **sin**
  `GENERATOR=mock`, los tests generan con el modelo real y gastan cupo.

### Saltear en vez de fallar cuando falta la API

- **Por qué:** muchas specs (hoja, i18n, generador) no necesitan FastAPI. Las que sí piden `/health` y se saltean con
  un mensaje claro si no responde. El retrato real costaría una imagen por corrida, así que `portrait.spec.ts` solo
  corre si `/health` informa `portraits: "mock"`.
- **Qué se descartó:** exigir todo levantado siempre.
- **Consecuencia o costo:** una corrida «verde» puede tener muchas specs salteadas; hay que mirar el resumen.

### E2E todavía no corre en CI

- **Por qué:** necesita Neon Auth, la API y una base con el seed. `ci.yml` corre
  `turbo run lint check-types test build --filter=!@repo/api`, y `apps/web` no tiene script `test`: Playwright solo
  corre a mano con `pnpm --filter web e2e`.
- **Qué se descartó:** por ahora, nada; está pendiente.
- **Consecuencia o costo:** una regresión de la web se detecta solo si alguien corre la suite antes de mergear.

## Qué se hizo

- `4e5f3f2`: `playwright.config.ts`. Las specs de la hoja y del generador tomaron su nombre actual en `9966aac`
  (identificadores en inglés) y `2555bb5` (Civiles pasa a Personajes). `a273599`: `i18n.spec.ts`.
- `aa8001a`: `characters-save.spec.ts`.
- `26aaf53` (#11): `auth.setup.ts`, el proyecto `setup` y `auth.spec.ts`.
- `7e215b3` (#18): la hoja en vivo con el stream falso.
- `b0c4ac8` (#21), `c8d2ce9`, `9824b29`: Arcana, dotes, herbolario y la Forja.
- `ee30225`, `222bb05`: más margen donde `next dev` compila la página de destino y el aviso de guardado buscado por
  texto.
- `3a73b4e`: `portrait.spec.ts`. `ab95e76`: `ability-scores.spec.ts`. `similar-characters.spec.ts` está sin commitear.

## Trampas

- **`next dev` compila al primer pedido:** varias specs usan `timeout: 20_000` o `test.slow()` y reintentan clics
  hasta que React hidrata (un clic antes de hidratar se pierde). No bajar esos márgenes.
- **La cookie `NEXT_LOCALE`:** `auth.setup.ts` la borra antes de guardar la sesión; si no, le ganaría a
  `Accept-Language` en `i18n.spec.ts`.
- **`e2e/.auth/user.json` es una sesión real:** está en `.gitignore`; no la commitees.
- **Mismo Neon Auth en web y API:** si no, el setup crea la cuenta pero todo lo que va a la API da 401.
- **Textos de la UI en los selectores:** las specs buscan por rol y por texto en español («Generar personaje»,
  «Guardado en el compendio.»). Cambiar un texto del diccionario `es.json` puede romper una spec.
- **`similar-characters.spec.ts`** depende de que la API tenga `OPENAI_API_KEY` para calcular el vector; sin clave la
  tira no aparece y el test falla en ese paso.

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/web/playwright.config.ts` | `baseURL` :3100, proyectos `setup` y `chromium`, `webServer` con `GENERATOR=mock` |
| `apps/web/e2e/auth.setup.ts` | Crea la cuenta de prueba y guarda `e2e/.auth/user.json` |
| `apps/web/e2e/*.spec.ts` | Las 17 specs de la tabla de arriba |
| `apps/web/e2e/stars.ts` | Helper para marcar favoritos |
| `apps/web/.gitignore` | Ignora `/e2e/.auth/` |
| `apps/web/package.json` | Script `e2e` (`playwright test`) |
