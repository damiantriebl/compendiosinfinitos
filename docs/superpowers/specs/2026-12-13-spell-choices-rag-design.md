# Conjuros afines a la historia (RAG en el paso de conjuros y dotes)

## Para qué

Hoy el segundo paso del generador (`apps/api/agents/choices.py`) le muestra al modelo solo `id:nombre(nivel)` de cada
conjuro legal: un mago de nivel alto ve hasta 202 nombres sin descripción y termina eligiendo los famosos. Queremos que
elija conjuros que encajen con la historia del personaje, usando la búsqueda por vectores que ya existe para
«personajes parecidos». Es además el primer RAG del proyecto: buscar en la base lo que viene al caso y dárselo al
modelo como contexto.

## Objetivos

- Por cada casillero de conjuros, los más afines a la historia aparecen primero en el mensaje, con una línea de
  descripción en el idioma del pedido.
- El `enum` del esquema no cambia: el modelo puede seguir eligiendo cualquier conjuro legal.
- Si los vectores fallan (sin `OPENAI_API_KEY`, OpenAI caído, conjuros sin vector), el paso funciona exactamente como hoy.

## Fuera de alcance

- Dotes: la SRD tiene 17; no hace falta.
- Recortar la lista de candidatos (descartado: un mago astrónomo podría quedarse sin *Shield* ni *Misty Step*).
- Tarjetas de conjuros de usuarios: el modelo nunca las elige (`docs/specs/user-cards.md`), así que no se embeben.
- Botín (`loot.py`), buscador por descripción y asistente de reglas: vienen después, sobre la misma base.

## Enfoques considerados

- **A. Enriquecer (elegido por el usuario).** Mismo `enum`; en el mensaje, los afines primero con descripción y el
  resto solo con nombre. Unos tokens más; no se pierde ninguna opción.
- **B. Recortar.** El modelo solo ve los ~40 más afines. Prompt más corto, pero la búsqueda no sabe de táctica y puede
  dejar afuera conjuros básicos.

## Diseño

**Vectores de conjuros.** Tabla nueva `spell_embeddings` (`spell_id` PK con FK a `spells` y `ON DELETE CASCADE`,
`embedding vector(1536)`, `content_hash`, `model`, `updated_at`), igual que `character_embeddings`. Sin índice HNSW:
la consulta ordena como mucho ~200 candidatos ya filtrados, y un escaneo exacto alcanza. Se embebe solo la SRD
(`owner_id IS NULL`), con un texto en inglés: nombre, escuela, nivel y descripción (recortada). La SRD original está en
inglés y el modelo de embeddings es multilingüe: una historia en español o portugués encuentra igual.

**Código compartido.** `Embedder`, `OpenAIEmbedder`, `get_embedder` y `content_hash` pasan de `characters/embeddings.py`
a un módulo común (`embedder.py` en la raíz de `apps/api`) para que lo usen personajes y conjuros. Los vectores de
conjuros viven en `catalog/embeddings.py` (texto, refresco con hash, ranking).

**Backfill.** `scripts/embed_characters.py` pasa a `scripts/embed.py` y embebe personajes y conjuros
(`pnpm --filter @repo/api db:embed`). Se corre después de `db:seed` y al cambiar `EMBEDDING_MODEL`; lo que ya está al
día no se vuelve a pedir.

**En la generación.** `add_choices` recibe el embedder (inyectado desde la ruta, como en personajes). Antes de armar el
mensaje:

1. Embebe el texto del personaje recién generado con `embedding_text(payload)` de `characters/embeddings.py` (especie,
   clases, trasfondo, rasgos, aspecto, historia): una sola llamada a OpenAI.
2. Para cada casillero de conjuros, ordena sus opciones por distancia coseno a ese vector entre los ids del casillero
   (`WHERE spell_id IN (...) ORDER BY embedding <=> :query`).
3. En el mensaje, cada casillero queda así:
   ```
   spells_wizard — Conjuros de mago (elegí 6):
   Afines a la historia:
   17:Guiding Bolt(1) — Un haz de luz golpea a una criatura…
   …
   Otros: 3:Alarm(1) 8:Burning Hands(1) …
   ```
   La descripción es la primera oración de `descriptions[locale]`, recortada a ~140 caracteres.

Cuántos afines por casillero: 20 en los de conjuros con nivel y 5 en los de trucos (ninguno si el casillero tiene
menos opciones que eso). Son constantes en `choices.py`, a ajustar al medir.

**Fallas.** Cualquier error al embeber o consultar se loguea como advertencia y el mensaje sale como hoy. No cuenta como
falla del paso 2, que sigue cobrando la planilla igual que hoy.

**Migración.** Una revisión nueva de Alembic, después de `d62bec814aa5`, que crea `spell_embeddings`. Va a producción
junto con la de personajes parecidos.

## Pruebas

- Con `FakeEmbedder`: el texto del conjuro y su hash; el refresco no vuelve a pedir lo que está al día; en el mensaje,
  los afines quedan primero y con descripción; el `enum` no cambia; sin embedder, o si el embedder tira error, el
  mensaje es idéntico al de hoy.
- Medición a mano con el modelo real: tres historias bien distintas para el mismo mago de nivel 9 (astrónoma,
  nigromante, curandera de pueblo), antes y después; mirar si cambian las elecciones y si siguen siendo jugables.

## Lo que queda a criterio de quien lo construya

El formato exacto de la línea de descripción, cómo se recorta la descripción embebida y los nombres internos de las
funciones.
