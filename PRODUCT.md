# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Dos públicos con el mismo peso (confirmado por el dueño del producto el 2026-12-12):

- **Quien dirige la partida.** Prepara la sesión y necesita personajes, conjuros, objetos y criaturas rápido; después
  los consulta durante la partida.
- **Jugadores.** Arman su personaje, lo guardan, lo mantienen entre sesiones y lo llevan a la mesa.

Ninguno de los dos manda sobre el otro al decidir qué se diseña y cómo.

Además, quien recibe un link compartido ve una hoja de solo lectura sin tener cuenta.

## Product Purpose

Compendios Infinitos es un compendio web de Dungeons & Dragons 2024 (SRD 5.2). Describís a quien necesitás («un
herrero enano gruñón que fue soldado») y la app escribe una hoja de personaje completa y válida según las reglas, que
se llena en vivo. Alrededor de la hoja están los tomos de consulta y la biblioteca de lo que guardó cada cuenta.

Hoy es un proyecto de portfolio con intención de producto (confirmado): muestra ingeniería de IA y de backend, pero se
diseña como un producto real que la gente pueda usar en sus mesas. El éxito es que sirva de verdad para preparar y
jugar una partida, no solo que se vea bien en una demo.

## Positioning

«El modelo elige y narra; el código tira, calcula y valida» (del README). La hoja que sale es válida por
construcción: los atributos y el tesoro se tiran en código, los números derivados los calcula un motor de reglas, y
los conjuros y dotes se eligen por id de un catálogo, así que el modelo no puede inventar uno.

## Operating Context

- **Antes de la sesión y en la mesa.** La portada lo dice así: «Creá tu personaje y consultá los tomos durante la
  partida».
- **En papel.** La hoja de personaje y las láminas se imprimen y se usan en la mesa.
- **Los tomos.** Personajes, Forja, Arcana, Dotes, Herbolario y Bestiario, más la Biblioteca de cada cuenta. El estado
  de cada tomo cambia seguido: se mira en el README, no acá.
- **Cuentas.** El catálogo se recorre sin cuenta. Generar con IA, guardar e ilustrar piden una cuenta.
- **Idiomas.** La interfaz está en español, inglés y portugués, con rutas traducidas (`/es/personajes`…).

## Capabilities and Constraints

- **Generación con IA de un personaje**, con cupo diario por plan (por defecto, 3 en el plan gratuito y 50 en Pro). La
  interfaz muestra cuántas quedan y cuándo se renueva.
- **Retrato ilustrado**, opcional, de un personaje ya guardado: se dibuja una sola vez, a pedido del dueño, con cupo
  mensual (por defecto, 100 por cuenta).
- **Biblioteca, edición y links compartidos** de solo lectura.
- **Tarjetas propias** de conjuros y dotes, que se pueden publicar para la comunidad.
- **Términos de reglas.** En el código se usan los nombres de la SRD en inglés; el glosario está en
  `docs/glossary.md`.
- **Licencia del contenido.** Las reglas derivan de la SRD 5.2.1 (CC-BY-4.0). El pie del sitio lleva la atribución y
  el aviso de que es contenido no oficial, sin afiliación con Wizards of the Coast.
- **El plan Pro existe en el modelo de datos, pero no se cobra:** los cobros no están hechos.

Sin decidir (se preguntaron y no se confirmaron como obligatorios):

- Si el español rioplatense es el idioma de origen obligatorio de todo texto nuevo. Hoy la interfaz está escrita así,
  con voseo.
- Si el producto se limita para siempre al contenido de la SRD 5.2.

## Brand Commitments

- **Nombre:** Compendios Infinitos.
- **Vocabulario del producto:** compendio, tomos, biblioteca, hoja de personaje, lámina. Las secciones se llaman por su
  tomo (Arcana, Forja, Herbolario, Bestiario), no por nombres genéricos.
- **Fuente visual de `apps/web`:** un lienzo de Claude Design que mantiene el dueño del producto.

## Evidence on Hand

- **Catálogo real:** los 338 conjuros y las 17 dotes de la SRD, con los conjuros traducidos al español
  (`apps/api/seeds/`, `apps/api/scripts/srd/`).
- **Láminas de referencia de los retratos:** `apps/api/portraits/assets/references/` y
  `docs/art/portrait-reference/`.
- **Textos de muestra de la portada** (la Farolera, el Cenizo, Elia del Fresno): `apps/web/app/[lang]/dictionaries/`.
- **Documentación técnica:** `README.es.md` y `docs/`.

No hay testimonios, métricas de uso, prensa ni precios. No se inventan.

## Product Principles

1. **Máster y jugador pesan igual.** Una pantalla que le sirve a uno no puede dejar afuera al otro.
2. **Tiene que andar en la mesa y en papel.** Lo que se lleva a la partida (la hoja, las láminas) se imprime bien.
3. **La IA es opcional y su costo se ve antes del clic.** Toda función con IA muestra cuánto gasta del cupo y tiene un
   tope.
4. **Lo que se muestra es válido según las reglas.** El modelo narra; los números los pone el código.
5. **Se diseña como un producto real**, aunque hoy sea un portfolio.
