---
title: Autenticación en la web
sidebar_label: Autenticación
sidebar_position: 7
description: Cómo la web inicia sesión con Neon Auth, cómo consigue el JWT para FastAPI y por qué el layout sigue estático.
---

## Qué es y para qué

La web usa **Neon Auth** (Better Auth por debajo) con email y contraseña. Hace tres cosas: inicia y cierra la sesión
(cookie en el dominio de la web), le consigue a FastAPI un **JWT** de esa sesión para mandarlo como `Bearer`, y le
dice a la interfaz si hay alguien adentro. Esta página cubre la parte de Next; la vista de punta a punta, con la
verificación del lado de la API, está en [Flujo de autenticación](../architecture/flow-auth.md).

## Cómo se usa

- **Pantalla:** `/es/ingresar` (`/en/sign-in`, `/pt/entrar`). Un solo formulario: «Ingresar» o «Crear cuenta» según el
  botón que se toque. Con sesión, la misma página muestra quién sos, el plan, el cupo de hoy y «Cerrar sesión».
- **Desde un Server Component** (para decidir qué mostrar):

  ```ts
  const user = await getSessionUser(); // { id, email, name } | null
  ```

- **Para llamar a la API** (Server Components, Server Actions, Route Handlers): `apiFetch("/biblioteca?limit=25")`.
  El JWT se agrega solo. Para una ruta pública, `apiFetch(path, {}, { anonymous: true })`.
- **Desde un componente de cliente:** `useSignedIn()` de `lib/auth/client.ts` (solo un booleano).

## El flujo paso a paso

```mermaid
sequenceDiagram
    autonumber
    participant B as Navegador
    participant N as Next (servidor)
    participant A as Neon Auth
    participant F as FastAPI

    B->>N: Server Action authenticate(formData)
    N->>A: signIn.email / signUp.email
    A-->>N: Set-Cookie session_token (opaca)
    N-->>B: { redirectTo } + cookies en el dominio de la web
    B->>B: window.location.assign(redirectTo) (recarga completa)
    B->>N: /api/auth/* (useSession de useSignedIn)
    N->>A: reenvía
    A-->>B: { user } → el header dice «Mi cuenta»
    B->>N: abre una página que llama a apiFetch
    N->>A: GET {NEON_AUTH_BASE_URL}/token con la cookie
    A-->>N: { token } (JWT EdDSA, 15 min)
    N->>F: Authorization: Bearer <jwt>
    F-->>N: 200 / 401
```

1. **Formulario.** `sign-in/sign-in-form.tsx` → `SignInForm` usa `useActionState(authenticate)`. El botón manda
   `intent=sign-in` o `intent=sign-up`; un `input` oculto manda el `locale` para traducir los errores.
2. **Server Action.** `sign-in/actions.ts` → `authenticate` valida que haya email y contraseña, llama a
   `signInWithEmail` o `signUpWithEmail` (`lib/auth/server.ts`; sin nombre usa la parte del email antes de la `@`) y
   traduce el `error.code` del SDK (`invalid_credentials`, `user_already_exists`, `weak_password`) a un mensaje en
   el idioma de la página. Si sale bien devuelve `{ redirectTo: href(lang) }`; el SDK ya dejó las cookies en la
   respuesta.
3. **Recarga completa.** `useFullReloadOnSuccess` ve `redirectTo` y hace `window.location.assign`. `signOut` termina
   igual.
4. **Proxy de Auth.** El cliente de Neon Auth (`lib/auth/client.ts`, `createAuthClient()`) habla con `/api/auth/*`.
   `app/api/auth/[...path]/route.ts` exporta `GET`/`POST`/`PUT`/`PATCH`/`DELETE` con `authRoute(method)`, que
   reenvía al servidor de Auth del branch con `getAuth().handler()`. Así las cookies quedan en el dominio de la web.
   `proxy.ts` excluye `/api` en su `matcher`, así que el i18n no toca estas rutas.
5. **¿Hay sesión?** En el servidor, `getSessionUser()` (`lib/auth/server.ts`) devuelve `{ id, email, name }` o `null`.
   En el cliente, `useSignedIn()` lee `authClient.useSession()` una vez por carga de página.
6. **JWT para la API.** `apiFetch` (`lib/api.ts`) llama a `getApiToken()`, que lee la cookie
   `__Secure-neon-auth.session_token` tal como vino en el pedido y la reenvía a `GET <NEON_AUTH_BASE_URL>/token`
   (timeout de 5 s, `cache: "no-store"`). Con el `token` arma `Authorization: Bearer <jwt>` y hace el `fetch` a
   `${API_URL}${path}`.
7. **Errores.** Si Neon Auth no responde (o responde 5xx), `getApiToken` tira `AuthUnreachable` y `apiFetch` lo
   convierte en `ApiUnreachable`: la página muestra «probá de nuevo», no «iniciá sesión». Sin cookie, o si `/token`
   responde 4xx, el token es `null` y el pedido sale igual sin `Authorization`.

## Por qué así

### Dos tokens: la cookie no sirve para la API

- **Por qué:** Better Auth usa una cookie `session_token` **opaca**, que solo entiende el servidor de Neon Auth. Para
  backends que no le pueden preguntar a ese servidor, expone `/token`, que devuelve un JWT EdDSA de 15 minutos. Ese
  es el que FastAPI verifica contra el JWKS (`apps/api/auth/tokens.py`). `session.token` de `getSession()` es el
  opaco: mandarlo a la API da 401.
- **Qué se descartó:** reenviar la cookie a FastAPI y que la API consulte a Neon Auth en cada pedido (una vuelta de
  red más por pedido y un acoplamiento al formato de la sesión).
- **Consecuencia o costo:** cada `apiFetch` con sesión hace un `fetch` extra a `/token`. Además, la página puede creer
  que hay sesión (la cookie firmada guarda una copia hasta 5 minutos) cuando `/token` ya no la reconoce; en dev,
  `warnNoToken` lo avisa en la consola para que no se confunda con «no ingresé».

### Un solo lugar decide qué rutas piden cuenta

- **Por qué:** `apiFetch` pide el token siempre y, si no hay, manda el pedido igual. La API responde 401 donde hace
  falta cuenta. Así la regla vive en FastAPI y la web no la duplica.
- **Qué se descartó:** que cada página o acción chequee la sesión antes de llamar.
- **Consecuencia o costo:** quien llama tiene que manejar el 401 (`read()` de `lib/library.ts` lo convierte en
  `reason: "signed-out"`, y las páginas privadas redirigen a `/ingresar`). Las rutas públicas pasan `anonymous: true`
  para no depender de Neon Auth (la hoja compartida anda aunque Auth esté caído). La excepción es generar: el Route
  Handler chequea el token antes de llamar a la API para no ir hasta FastAPI sin sesión (ver
  [Generador de personajes](./characters-generator.md)).

### Instancia perezosa de Neon Auth

- **Por qué:** `createNeonAuth` valida la configuración y tira si faltan `NEON_AUTH_BASE_URL` o
  `NEON_AUTH_COOKIE_SECRET`. `next build` importa todos los módulos aunque no los ejecute, y en el build de CI esas
  variables no están. `getAuth()` crea la instancia la primera vez que se usa; `authRoute` resuelve el handler en
  cada llamada por lo mismo.
- **Qué se descartó:** crear la instancia al importar el módulo (rompe el build sin secretos).
- **Consecuencia o costo:** un error de configuración aparece en el primer pedido, no al arrancar
  (`Falta NEON_AUTH_BASE_URL: ver docs/deployment.md.`). `getSessionUser()` devuelve `null` sin tirar si faltan las
  variables, para que las páginas que lo usan se puedan prerenderizar en CI.

### `connection()` antes de leer la sesión

- **Por qué:** `getSessionUser()` llama a `connection()` antes del SDK. Eso pasa la página a dinámica en ese punto. Si
  no, el SDK atrapa el aviso de Next al leer cookies durante el prerender y lo registra como «Cookie validation
  error».
- **Qué se descartó:** dejar que el SDK lea cookies directamente.
- **Consecuencia o costo:** toda página que llame a `getSessionUser()` es dinámica.

### El SDK no sale de `lib/auth`

- **Por qué:** `lib/auth/server.ts` y `lib/auth/client.ts` no exportan la instancia ni el cliente: exportan funciones
  chicas con tipos propios (`SessionUser`, `AuthError`, `useSignedIn`). Cambiar de proveedor toca solo esa carpeta.
- **Qué se descartó:** usar `authClient` o `createNeonAuth` directo en páginas y componentes.
- **Consecuencia o costo:** cada capacidad nueva del SDK (otro método de ingreso, datos extra del usuario) necesita su
  función en `lib/auth`.

### Recarga completa en vez de `redirect()`

- **Por qué:** después de ingresar o salir no tiene que quedar en memoria nada de la sesión anterior. El botón de
  cuenta del header, que lee la sesión en el cliente, no se entera de un `redirect()` de Server Action. Con
  `window.location.assign` el navegador vuelve a pedir todo, incluida la sesión.
- **Qué se descartó:** `redirect()` en la Server Action y `router.refresh()`.
- **Consecuencia o costo:** se pierde la transición suave del router en ese único paso. Por eso `useSignedIn()` puede
  leer la sesión una sola vez por carga.

### El header lee la sesión en el cliente

- **Por qué:** `_compendium/account-link.tsx` («Ingresar» o «Mi cuenta») y `_compendium/nav-links.tsx` (el link a
  «Biblioteca» tiene `signedInOnly: true` en `frame.tsx`) son componentes de cliente que usan `useSignedIn()`. Leer
  cookies en el layout sacaría del prerender a **todas** las páginas.
- **Qué se descartó:** `getSessionUser()` en el layout.
- **Consecuencia o costo:** mientras carga la sesión, `useSignedIn()` da `false`: el header muestra «Ingresar» un
  instante y la «Biblioteca» aparece después.

### CSRF a mano en los Route Handlers

- **Por qué:** las Server Actions traen la defensa contra CSRF de fábrica; un Route Handler no.
  `lib/same-origin.ts` → `isSameOriginJson` exige `Content-Type: application/json` (un pedido de otro sitio con ese
  tipo obliga al navegador a hacer un preflight de CORS, que falla) y, si viene `Origin`, que su host sea el de
  `x-forwarded-host` o `host`. Lo usan los handlers que cambian algo: `POST /api/characters/generate` y
  `POST /api/characters/[id]/portrait`; si no pasa, 403.
- **Qué se descartó:** tokens CSRF propios.
- **Consecuencia o costo:** esos handlers solo aceptan JSON. Un pedido sin `Origin` pasa (lo mandan clientes que no
  son navegadores, que de todos modos no tienen la cookie).

## Qué se hizo

- `26aaf53` (#11): cuentas con Neon Auth, `lib/auth/*`, el proxy `/api/auth`, `/ingresar`, el botón de cuenta y
  `auth.setup.ts` para Playwright. Ahí ya estaba la recarga completa después de ingresar.
- `7e215b3` (#18): el Route Handler de generación, con la verificación de mismo origen dentro de la ruta.
- `3a73b4e`: la verificación pasa a `lib/same-origin.ts` para compartirla con la ruta de retratos.
- `ab95e76`: el link a «Biblioteca» solo con sesión (`signedInOnly`).

## Trampas

- **Mismo Neon Auth en web y API.** Si `NEON_AUTH_BASE_URL` de la web apunta a otro branch que el de la API, el JWT
  no verifica y todo da 401.
- **No mandar `session.token` a la API**: es la cookie opaca. Siempre `getApiToken()` (o `apiFetch`).
- **No leer la sesión en el layout** ni en `frame.tsx`: vuelve dinámicas todas las páginas.
- **No crear la instancia de Auth al importar**: rompe `next build` en CI.
- **Nombre de la cookie.** `SESSION_COOKIE` es `__Secure-neon-auth.session_token` (el prefijo vale también en
  localhost). Si el SDK lo cambia, `getApiToken` devuelve `null` siempre y todo parece «sin sesión».
- **Un Route Handler nuevo que escriba algo** tiene que llamar a `isSameOriginJson`.
- Lo protegen `e2e/auth.setup.ts` (crear cuenta → «Mi cuenta» en el header) y `e2e/auth.spec.ts` (sin sesión el
  generador pide ingresar, el header ofrece «Ingresar», contraseña incorrecta con error traducido). Ver
  [Tests de la web](./testing.md).

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/web/lib/auth/server.ts` | Instancia perezosa de Neon Auth, `authRoute`, `signInWithEmail`/`signUpWithEmail`/`signOutSession`, `getSessionUser`, `getApiToken` |
| `apps/web/lib/auth/client.ts` | Cliente del navegador (no exportado) y `useSignedIn()` |
| `apps/web/lib/api.ts` | `apiFetch`: `API_URL` + `Bearer`, timeout (15 s por defecto), `anonymous`, `ApiUnreachable` |
| `apps/web/lib/same-origin.ts` | `isSameOriginJson`: defensa CSRF de los Route Handlers |
| `apps/web/app/api/auth/[...path]/route.ts` | Proxy `/api/auth/*` hacia Neon Auth |
| `apps/web/app/[lang]/sign-in/page.tsx` | Ingresar/crear cuenta; con sesión, plan y cupo (`lib/account.ts`) |
| `apps/web/app/[lang]/sign-in/actions.ts` | Server Actions `authenticate` y `signOut`, mensajes traducidos |
| `apps/web/app/[lang]/sign-in/sign-in-form.tsx` | `SignInForm`, `SignOutForm` y la recarga completa |
| `apps/web/app/[lang]/_compendium/account-link.tsx` | Botón «Ingresar» / «Mi cuenta» del header |
| `apps/web/app/[lang]/_compendium/nav-links.tsx` | Menú de tomos; filtra los `signedInOnly` |
| `apps/web/lib/account.ts` | `getAccount()` (`GET /cuenta`) y `hoursUntil` |
