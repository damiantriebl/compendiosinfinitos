# Conjuros, dotes y herbolario de la SRD

Arman `seeds/spells.json`, `seeds/feats.json` y `seeds/herbs.json` desde los PDF oficiales de Wizards of the Coast, publicados bajo
CC-BY-4.0. La atribución está en el pie de la web.

- SRD 5.2.1 en inglés: https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
- SRD 5.1 en español, solo para los nombres oficiales: https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1_ES.pdf

```sh
pdftotext -enc UTF-8 SRD_CC_v5.2.1.pdf en.txt
python parse_spells_en.py en.txt en_spells.json        # 338 conjuros con stats, texto y clases
pdftotext -enc UTF-8 SRD_CC_v5.1_ES.pdf es.txt
python parse_spell_names_es.py es.txt es_names.json    # para revisar spell_names.tsv
python build_spell_seed.py en_spells.json spell_names.tsv spell_texts_es.json ../../seeds/spells.json
pnpm --filter @repo/api db:seed
```

## `spell_names.tsv`

Tiene una fila por conjuro: inglés, español y portugués.

- **Español:** el nombre oficial de la SRD 5.1 cuando el conjuro existe ahí (317 de 338). Los 21 conjuros nuevos de
  2024 llevan una traducción propia.
- **Portugués:** traducción propia, porque no hay una SRD oficial en portugués.
- **Los conjuros que ya estaban en el seed:** conservan su id y su nombre (la traducción 2024 que eligió el proyecto),
  porque los personajes guardados apuntan a esos ids.

## `spell_texts_es.json`

La traducción al español de los textos de los 338 conjuros. La clave es el nombre en inglés, y cada entrada trae los
campos que el inglés tiene:

- `description`;
- `higher_levels`;
- `material_text`;
- `casting_time` y `duration`, solo donde el patrón de `short()` no alcanza: los 8 tiempos de lanzamiento largos
  («1 reacción, que hacés cuando…») y una duración.

Si una entrada falta, el script conserva lo que ya tenía el seed.

Criterios de la traducción:

- Voseo, como el resto del sitio.
- Los términos de `docs/glossary.md` («puntos de golpe», «tirada de salvación», «acción adicional», «acción de
  Magia», «asalto», «criatura voluntaria», «el DM»).
- Pies a metros (5 pies = 1,5 m), libras a kilos y monedas en po/pp/pc.
- Los nombres de otros conjuros, como en `spell_names.tsv`.
- Párrafos: los mismos que el inglés, separados por una línea en blanco.
- Dados: exactamente los mismos que el inglés.

**Telekinesis:** el PDF de la SRD 5.2.1 corta la descripción a mitad de frase («such as manipulating a simple tool,»).
El español la completa como el texto de Mage Hand, de la misma SRD. El inglés queda como viene en el PDF.

## Qué queda en inglés

La API cae al inglés para lo que no tiene traducción. El español está completo. En portugués falta:

- Las descripciones, salvo las de los 23 conjuros originales, que tienen un resumen.
- El texto de «a niveles superiores».
- Los componentes materiales.
- Los 8 tiempos de lanzamiento largos y una duración.

En los dos idiomas, el tiempo de lanzamiento, el alcance (en metros: 5 pies = 1,5 m) y la duración se traducen por
patrones.

## Dotes

```sh
python build_feat_seed.py en.txt ../../seeds/feats.json   # usa el mismo en.txt de arriba
pnpm --filter @repo/api db:seed
```

- Las 17 dotes de la SRD 5.2.1 ya estaban en el seed, con resúmenes. El script reemplaza solo el inglés: la descripción
  completa (un párrafo por beneficio) y el requisito.
- Conserva los ids, los nombres y los textos en español y portugués. Esas descripciones siguen siendo resúmenes.
- Verifica que estén las 17 y que la categoría, el requisito y «Repeatable» coincidan con el seed. Si la SRD cambia,
  falla en lugar de escribir algo a medias.

## Herbolario

```sh
python build_herb_seed.py en.txt herb_names.tsv herb_texts.json ../../seeds/herbs.json   # el mismo en.txt
python build_herb_seed.py en.txt herb_names.tsv - -                                       # solo muestra el inglés
pnpm --filter @repo/api db:seed
```

Son 40 entradas (`docs/specs/herbarium.md`):

- **Venenos:** los 14 de muestra de Gameplay Toolbox › Poison, más el veneno básico del equipo («Poison, Basic» en el
  PDF; en el seed, «Basic Poison», como dice su propio texto). El PDF no dice de qué tipo es el veneno básico: queda
  como `injury`, porque se aplica a un arma.
- **Pociones:** la antitoxina del equipo y los objetos mágicos de categoría *Potion*. Los tres aceites (afilado,
  etereidad, resbaladizo) van como ungüentos (`ointment`). Las pociones de curación y de fuerza de gigante son una
  sola entrada, con sus variantes en la descripción.
- **`herb_names.tsv`:** fija el id, la categoría, el precio, el tipo de veneno, la rareza y los nombres. **Los ids no
  cambian**: los personajes los guardan en el equipo (`{"herb": 3}`). El español es el nombre oficial de la SRD 5.1
  cuando la entrada existe ahí; si no (el elixir de salud, la picadura de araña, el veneno básico y las pociones de
  invulnerabilidad, longevidad y vitalidad), una traducción propia. El portugués es traducción propia.
- **`herb_texts.json`:** las descripciones en español y portugués, completas, con los mismos criterios que los
  conjuros (voseo, glosario, metros, mismos párrafos y dados). Las tablas del PDF (fuerza de gigante, curación,
  resistencia) salen desordenadas del `pdftotext`: el script las escribe a mano, una fila por párrafo.
- **Lo que revisa el script:** que estén las 40; que el precio, el tipo y la rareza del TSV coincidan con el PDF; que
  cada traducción tenga los mismos párrafos, dados y CD que el inglés, sin palabras en inglés ni pies; y que ningún
  nombre tenga `,`, `;` ni saltos de línea, porque el equipo de la hoja se separa con esos. Si algo no cierra, no
  escribe.
