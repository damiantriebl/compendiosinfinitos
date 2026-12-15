"use client";

import {
  Dnd2024Sheet,
  type CatalogFilter,
  type CatalogForgeInfo,
  type CatalogInfo,
  type CatalogKind,
  type CatalogPicker,
  type CatalogViewer,
  type SheetValues,
} from "@repo/character-sheet";
import { href, type Locale } from "@repo/i18n";
import {
  ABILITIES,
  Character,
  GENDERS,
  SHEET_GENDER_KEY,
  SHEET_SCORING_KEY,
  idByName,
  sheetAbilityScores,
  withAbilityScores,
  sheetOptions,
  spellRowId,
  type Catalog,
  type Ability,
  type FeatInfo,
  type ForgeInfo,
  type SpellInfo,
} from "@repo/rules";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/sheet";
import { Textarea } from "@repo/ui/components/textarea";
import { CircleHelp, Sparkles } from "lucide-react";
import Link from "next/link";
import { startTransition as startQuietTransition, useEffect, useId, useMemo, useRef, useState, useTransition, type SubmitEvent } from "react";
import { unknownKind } from "../../../lib/cards";
import { WavyRule } from "../_compendium/decorations";
import { fill } from "../_compendium/fill";
import { readCard, readCatalogEntry, searchCatalog } from "../arcana/actions";
import { CardDialog, type CardRequest, type SavedCard } from "../arcana/card-editor";
import type { CardPreset } from "../arcana/card-forms/shared";
import { CardViewDialog, sheetClass, type CardLoader, type CardTarget } from "../arcana/card-view";
import type { Dictionary } from "../dictionaries";
import { portraitUrl, type Portrait } from "../../../lib/portraits";
import { SheetPortrait } from "../_compendium/sheet-portrait";
import { AbilityMethodsDialog } from "./ability-methods-dialog";
import { CharacterPortrait, PortraitNote } from "./character-portrait";
import { ExportPdfButton } from "./export-pdf-button";
import { hasSpellRows, PrintSpellsButton } from "./spell-deck";
import {
  ABILITY_METHODS,
  AGES,
  BACKSTORY_LENGTHS,
  DISPOSITIONS,
  EQUIPMENT_LEVELS,
  filledValues,
  isBlankSheet,
  MAX_TONES,
  SETTINGS,
  TONES,
  type GeneratedCharacter,
  type GenerationStage,
  type Tone,
} from "./contract";
import { PointBuy } from "./point-buy-dialog";
import { saveCharacter } from "./actions";
import { fetchQuota, type Quota } from "./generate";
import { streamCharacter } from "./stream";

/**
 * Selects del drawer: `name` es la clave del JSON y del diccionario (rótulo y opciones).
 * Solo cosas que no están en la ficha: especie, oficio, nombre o nivel se escriben directo en la hoja.
 */
const PARAMETERS = [
  { name: "setting", options: SETTINGS },
  { name: "disposition", options: DISPOSITIONS },
  { name: "age", options: AGES },
] as const;

/**
 * Cuánto equipo y cuánta historia. Siempre tienen un valor (sin «Que lo decida la IA»): el default es lo de siempre,
 * equipo de partida y una historia que entra en la página 2.
 */
const OUTFIT = [
  { name: "equipment", options: EQUIPMENT_LEVELS, defaultValue: "basic" },
  { name: "backstory", options: BACKSTORY_LENGTHS, defaultValue: "medium" },
] as const;

/**
 * Las puntuaciones de la hoja como texto («15,14,13,12,10,8»), o `null` si no se armó con compra de puntos. Es texto
 * para que guardarlo en el estado en cada tecla no vuelva a dibujar la página si no cambió nada.
 */
function pointBuyKey(values: SheetValues): string | null {
  if (values[SHEET_SCORING_KEY] !== "points") return null;
  const scores = sheetAbilityScores(values);
  return ABILITIES.map((a) => scores[a]).join(",");
}

const scoresOf = (key: string) =>
  Object.fromEntries(key.split(",").map((n, i) => [ABILITIES[i], Number(n)])) as Record<Ability, number>;

interface CharactersProps {
  initialOpen?: boolean;
  locale: Locale;
  /** Textos de la página y del drawer, ya en el idioma de la ruta. */
  dict: Dictionary["characters"];
  /** Textos de las tarjetas de conjuros y dotes (el modal que abre «+ Crear» desde la hoja). */
  cardsDict: Dictionary["cards"];
  /** El nombre del sitio: la marca de agua del retrato impreso. */
  siteName: string;
  /** Hay sesión: «+ Crear» abre la tarjeta. Sin sesión, invita a ingresar (la búsqueda igual anda, con la SRD). */
  signedIn: boolean;
  /**
   * Personaje guardado que se abre (`/personajes/{id}`): su hoja ya calculada, su resumen, su id en la base, el
   * catálogo de sus conjuros y dotes (para que guardar conserve los ids), su nombre y el estado de su retrato.
   */
  saved?: { id: string; values: SheetValues; summary: string; catalog: Catalog; name: string; portrait: Portrait | null };
}

/**
 * Un objeto de la Forja elegido en el buscador, como lo guarda el catálogo: el nombre para el equipo, y la categoría,
 * la sección y los `stats` con los que las reglas calculan el ataque de un arma o la CA de una armadura. La hoja lo
 * trae como `CatalogForgeInfo` (con `stats` sin tipo): es lo que dio `cardInfo("forge", …)`, con la forma de `ForgeInfo`.
 */
function asForgeInfo(info: CatalogInfo): ForgeInfo {
  const { name, category, section, stats } = info as CatalogForgeInfo;
  return { name, category, section, stats: stats as ForgeInfo["stats"] };
}

/**
 * «+ Crear» de la Forja sin filtro: es el del Equipo, donde lo natural es un objeto no mágico (la tabla de armas y la
 * armadura mandan su categoría).
 */
const GEAR_PRESET: CatalogFilter = { category: "gear" };

/** El catálogo con `id` de la Forja apuntando a `info`. */
const withForge = (catalog: Catalog, id: number, info: CatalogInfo): Catalog => ({
  ...catalog,
  forge: { ...catalog.forge, [id]: asForgeInfo(info) },
});

export function Characters({ initialOpen = false, locale, dict, cardsDict, siteName, signedIn, saved }: CharactersProps) {
  const [open, setOpen] = useState(initialOpen);
  const [values, setValues] = useState<SheetValues>(saved?.values ?? {});
  // Cambiar la key remonta la hoja con los valores nuevos como estado inicial.
  const [version, setVersion] = useState(0);
  const [summary, setSummary] = useState<string | null>(saved?.summary ?? null);
  // El error del último intento; `signIn` si fue por falta de sesión (venció mientras se llenaba el drawer): junto
  // al mensaje va el link para ingresar.
  const [error, setError] = useState<{ message: string; signIn: boolean } | null>(null);
  // En qué anda el generador; `null` si no está generando. Mientras genera, la hoja es de solo lectura.
  const [stage, setStage] = useState<GenerationStage | null>(null);
  const generating = stage !== null;
  // Lo que el generador lleva escrito, ya calculado como hoja: reemplaza lo que se ve sin remontarla.
  const [liveValues, setLiveValues] = useState<SheetValues>();
  // Para cortar el stream si se desmonta la página (se va a otra ruta a mitad de camino).
  const generationRef = useRef<AbortController | null>(null);
  // La vista previa que espera el próximo cuadro: llegan más pedazos que cuadros, y solo vale el último.
  const previewRef = useRef<{ frame: number; payload: unknown } | null>(null);
  const [tones, setTones] = useState<Tone[]>([]);
  // Lo que hay escrito en la hoja ahora mismo. Es un ref: leerlo solo hace falta al generar.
  const sheetRef = useRef<SheetValues>(saved?.values ?? {});
  // Sin nada escrito no se guarda: deshabilita los dos «Guardar». Es estado (no sale del ref) para que se re-rendericen.
  const [blank, setBlank] = useState(() => isBlankSheet(saved?.values ?? {}));
  // Con compra de puntos, las puntuaciones de la hoja: el rótulo de arriba de los atributos y el editor las usan.
  const [pointBuy, setPointBuy] = useState(() => pointBuyKey(saved?.values ?? {}));
  // Si la hoja tiene conjuros: sin ninguno, «Imprimir conjuros» queda deshabilitado.
  const [spellRows, setSpellRows] = useState(() => hasSpellRows(saved?.values ?? {}));
  // «¿Cómo funciona?» de las puntuaciones, en el drawer.
  const [methodsOpen, setMethodsOpen] = useState(false);
  const formId = useId();
  const blankHintId = `${formId}-blank`;
  // Id en la base del personaje abierto: sin id, "Guardar" crea; con id, reemplaza.
  const [savedId, setSavedId] = useState<string | null>(saved?.id ?? null);
  // El nombre con el que quedó guardado: va en el texto alternativo del retrato.
  const [savedName, setSavedName] = useState<string | null>(saved?.name ?? null);
  // El retrato listo y de qué personaje es: va en la hoja mientras ese personaje siga abierto.
  const [plate, setPlate] = useState<{ id: string; version: number } | null>(
    saved?.portrait?.status === "ready" ? { id: saved.id, version: saved.portrait.version } : null,
  );
  const sheetPlate = plate && plate.id === savedId ? plate : null;
  // Se terminó de dibujar recién: la hoja lo trae a la vista una vez.
  const [revealPlate, setRevealPlate] = useState(false);
  // Conjuros, dotes, entradas del herbolario y objetos de la Forja que la hoja conoce: los del personaje guardado y
  // los que se eligen en el buscador. Solo crece (también con una hoja nueva): al guardar, las filas que apuntan a uno
  // de estos van como id; si se vaciara, una fila ya elegida pasaría a copia en línea. Las entradas de más no hacen
  // daño.
  const [catalog, setCatalog] = useState<Catalog>(saved?.catalog ?? {});
  // El catálogo de ahora, para `recompute`: el picker se arma una vez por idioma y no ve el estado nuevo.
  const catalogRef = useRef(catalog);
  useEffect(() => {
    catalogRef.current = catalog;
  }, [catalog]);
  // El modal de «+ Crear» del buscador: la promesa que espera `create` se resuelve al guardar o al cerrar.
  const [cardAsk, setCardAsk] = useState<{ request: CardRequest; resolve: (r: { id: number; info: CatalogInfo } | null) => void } | null>(
    null,
  );
  // Lo que buscaba la hoja en la Forja al pedir «+ Crear» (un arma, una armadura; desde el Equipo, sin filtro, un
  // objeto no mágico): el formulario arranca en esa categoría. No se borra al cerrar: si cambiara, el formulario se
  // rearmaría mientras el modal se va.
  const [cardPreset, setCardPreset] = useState<CardPreset>();
  const picker = useMemo<CatalogPicker>(() => {
    const remember = (kind: CatalogKind, id: number, info: CatalogInfo) =>
      setCatalog((c) => {
        switch (kind) {
          case "spell":
            return { ...c, spells: { ...c.spells, [id]: info as SpellInfo } };
          case "feat":
            return { ...c, feats: { ...c.feats, [id]: info as FeatInfo } };
          // Del herbolario solo hace falta el nombre: al guardar, la línea del equipo vuelve a ser `{ herb: id }`.
          case "herb":
            return { ...c, herbs: { ...c.herbs, [id]: { name: info.name } } };
          // De la Forja también los `stats`: con ellos las reglas calculan el ataque de la fila y la CA.
          case "forge":
            return withForge(c, id, info);
          default:
            return unknownKind(kind);
        }
      });
    return {
      search: (kind, query, filter) => searchCatalog(kind, query, locale, filter),
      pick: async (kind, id) => {
        const info = await readCatalogEntry(kind, id, locale);
        if (info) remember(kind, id, info);
        return info;
      },
      create: (kind, name, filter) =>
        new Promise((resolve) => {
          setCardPreset(kind === "forge" ? { ...(filter ?? GEAR_PRESET) } : undefined);
          setCardAsk({
            request: { kind, name },
            resolve: (result) => {
              if (result) remember(kind, result.id, result.info);
              resolve(result);
            },
          });
        }),
      // La CA y el ataque de las armas salen de las reglas, que la hoja no conoce. Lo recién elegido todavía no está
      // en el catálogo (`setCatalog` llega después), así que se suma acá.
      recompute: (values, chosen) => {
        const current = catalogRef.current;
        const cat = chosen?.kind === "forge" ? withForge(current, chosen.id, chosen.info) : current;
        return Character.fromSheetValues(values, locale, cat).toSheetValues({ catalog: cat, locale });
      },
    };
  }, [locale]);

  // La tarjeta que se está leyendo (el «Ver» de una fila de conjuros).
  const [viewing, setViewing] = useState<CardTarget | null>(null);
  // La clase escrita en la hoja al abrirla, para el pie de la carta. Se lee de `sheetRef` (lo que hay en la hoja
  // ahora), no de `values`, que solo cambia al montarla.
  const [viewingClass, setViewingClass] = useState<string | undefined>(undefined);
  // La fila apunta al mismo id con el que se guardaría: su referencia si el nombre sigue siendo ese, o el nombre.
  const viewer = useMemo<CatalogViewer>(() => {
    const byName = idByName(catalog.spells);
    const named: Record<CatalogKind, Readonly<Record<number, { name: string }>> | undefined> = {
      spell: catalog.spells,
      feat: catalog.feats,
      herb: catalog.herbs,
      forge: catalog.forge,
    };
    return {
      spellId: (name, ref) => spellRowId(catalog.spells, ref, name, byName),
      open: (kind, id) => {
        setViewingClass(sheetClass(sheetRef.current));
        setViewing({ kind, id, name: named[kind]?.[id]?.name });
      },
    };
  }, [catalog]);
  const loadCard: CardLoader = (kind, id) => readCard(kind, id, locale);

  function finishCard(saved: SavedCard | null) {
    cardAsk?.resolve(saved && { id: saved.id, info: saved.info });
    setCardAsk(null);
  }
  // Listas de la SRD para la hoja: clases, subclases, especies, trasfondos (se puede escribir otra: homebrew),
  // y tamaño, alineamiento y atributo de lanzamiento (cerradas).
  const options = useMemo(() => sheetOptions(locale), [locale]);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [saving, startSaving] = useTransition();
  // Planillas que le quedan hoy (`GET /cuenta`). Se pide al abrir el panel y después de un error.
  const [quota, setQuota] = useState<Quota>(null);

  function refreshQuota() {
    startQuietTransition(async () => setQuota(await fetchQuota()));
  }

  useEffect(() => {
    if (open) refreshQuota();
  }, [open]);

  useEffect(() => {
    const generation = generationRef;
    return () => generation.current?.abort();
  }, []);

  /** Remonta la hoja con `next`. La vista previa se descarta: si no, la hoja nueva arrancaría con ella. */
  function remount(next: SheetValues) {
    cancelPreview();
    sheetRef.current = next;
    setBlank(isBlankSheet(next));
    setPointBuy(pointBuyKey(next));
    setSpellRows(hasSpellRows(next));
    setValues(next);
    setLiveValues(undefined);
    setVersion((n) => n + 1);
  }

  /**
   * Pone `next` en la hoja, con su resumen. Sigue siendo el mismo personaje: si estaba guardado, conserva el id (y con
   * él su retrato) y «Guardar» lo reemplaza. Lo que cambia es que la hoja ya no es lo guardado, así que el aviso de
   * guardado se va.
   */
  function show(next: SheetValues, text: string | null) {
    remount(next);
    setSummary(text);
    setSaveStatus(null);
    setJustSaved(false);
  }

  /** «Hoja en blanco»: otro personaje. Sin id, «Guardar» crea uno nuevo (el catálogo se queda: ver arriba). */
  function startBlank() {
    show({}, null);
    setSavedId(null);
  }

  function save() {
    if (isBlankSheet(sheetRef.current)) return;
    setSaveStatus(null);
    setJustSaved(false);
    startSaving(async () => {
      const result = await saveCharacter(filledValues(sheetRef.current), locale, savedId ?? undefined, catalog);
      if (!result.ok) {
        setSaveStatus(result.error);
        return;
      }
      setSavedId(result.id);
      const name = sheetRef.current.name;
      setSavedName(typeof name === "string" && name.trim() ? name.trim() : null);
      setSaveStatus(dict.saved);
      setJustSaved(true);
    });
  }

  function toggleTone(tone: Tone) {
    setTones((current) =>
      current.includes(tone)
        ? current.filter((t) => t !== tone)
        : current.length < MAX_TONES
          ? [...current, tone]
          : current,
    );
  }

  function cancelPreview() {
    if (previewRef.current) cancelAnimationFrame(previewRef.current.frame);
    previewRef.current = null;
  }

  /** Muestra lo que el generador lleva escrito, como mucho una vez por cuadro. */
  function showPreview(payload: unknown, filled: SheetValues) {
    if (previewRef.current) {
      previewRef.current.payload = payload;
      return;
    }
    const preview = { frame: 0, payload };
    preview.frame = requestAnimationFrame(() => {
      previewRef.current = null;
      try {
        // `fromPayload` tolera lo que falta (avisa, no tira): lo que todavía no llegó sale con su valor por defecto.
        const character = Character.fromPayload(preview.payload);
        setLiveValues({ ...character.toSheetValues({ catalog, locale }), ...filled });
      } catch {
        // Una vista previa que no se puede leer se saltea: llega otra enseguida, o el personaje final.
      }
    });
    previewRef.current = preview;
  }

  /** Carga el personaje terminado. `false` si su payload no se puede leer. */
  function showCharacter(generated: GeneratedCharacter, filled: SheetValues): boolean {
    try {
      // El servidor manda el JSON compacto; acá se calcula todo lo demás (pericias, CA, PG, ataques…).
      const character = Character.fromPayload(generated.payload);
      if (character.warnings.length && process.env.NODE_ENV !== "production") console.warn("[characters] warnings:", character.warnings);
      // El catálogo solo crece: se suman los conjuros y dotes que eligió el generador. Lo que ya estaba en la hoja
      // no se vuelve a generar y conserva su id.
      const grow = (c: Catalog): Catalog => ({
        spells: { ...c.spells, ...generated.catalog?.spells },
        feats: { ...c.feats, ...generated.catalog?.feats },
        // Sin esto, el equipo del herbolario y de la Forja (y las armas y la armadura de la Forja) que ya estaban en la
        // hoja se perderían al generar encima.
        herbs: { ...c.herbs, ...generated.catalog?.herbs },
        forge: { ...c.forge, ...generated.catalog?.forge },
      });
      // Generar sobre un personaje abierto es modificarlo, no crear otro: lo ya escrito gana y el id se queda.
      show({ ...character.toSheetValues({ catalog: grow(catalog), locale }), ...filled }, character.summary(locale));
      setCatalog(grow);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Lee el stream del generador: la hoja se llena mientras el modelo escribe. Si falla, la hoja vuelve a como estaba
   * (`before`) y el drawer se reabre con el error.
   */
  async function generate(data: Record<string, unknown>, before: SheetValues, filled: SheetValues, signal: AbortSignal) {
    let failure: { message: string; signIn: boolean } | null = null;
    for await (const event of streamCharacter(data, locale, signal)) {
      if (event.type === "stage") setStage(event.stage);
      else if (event.type === "partial") showPreview(event.payload, filled);
      else {
        // Lo último que llega: una vista previa pendiente ya no vale.
        cancelPreview();
        if (event.type === "done") {
          failure = showCharacter(event.character, filled) ? null : { message: dict.drawer.invalidSheet, signIn: false };
        } else failure = { message: event.error, signIn: event.status === 401 };
      }
    }
    if (signal.aborted) return;
    setStage(null);
    if (failure) {
      remount(before);
      setError(failure);
      setOpen(true);
    }
    refreshQuota();
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (generating) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const before = sheetRef.current;
    // Lo ya cargado viaja en el pedido y además se vuelve a poner encima de cada vista previa y del resultado: siempre
    // gana.
    const filled = filledValues(before);
    const controller = new AbortController();
    generationRef.current = controller;
    setError(null);
    setStage("thinking");
    // El drawer se cierra enseguida: lo que importa ahora es ver la hoja llenarse.
    setOpen(false);
    void generate({ ...data, tones, sheet: filled, seed: Math.floor(Math.random() * 2 ** 31) }, before, filled, controller.signal);
  }

  return (
    <>
      <div className="ci-container flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-12 pb-8">
        <div className="flex max-w-[60ch] flex-col items-start gap-3">
          <h1 className="display ci-h2">{dict.title}</h1>
          <p className="m-0 text-[19px] leading-snug text-pretty">{dict.lede}</p>
          {/* Mientras genera, en qué anda; después, el resumen del personaje. */}
          <p role="status" className="typed-label m-0 min-h-[1lh] text-oxblood">
            {stage ? dict.drawer.stages[stage] : summary}
          </p>
          <div className="flex min-h-[1lh] flex-wrap items-baseline gap-x-2">
            <p role="status" className="m-0 text-ink-soft">
              {saveStatus}
            </p>
            {/* Por qué «Guardar» está apagado; los dos botones lo apuntan con aria-describedby. */}
            {blank && !generating && (
              <p id={blankHintId} className="m-0 text-ink-soft">
                {dict.blankCantSave}
              </p>
            )}
            {justSaved && (
              <Link href={href(locale, "/library")} className="text-oxblood">
                {dict.viewInLibrary}
              </Link>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* El género no está en la hoja impresa, pero el retrato lo usa: `{gender}` en la descripción. */}
          <NativeSelect
            id={`${formId}-gender`}
            aria-label={dict.gender.label}
            value={typeof values[SHEET_GENDER_KEY] === "string" ? (values[SHEET_GENDER_KEY] as string) : ""}
            disabled={generating}
            onChange={(event) => {
              const next = { ...sheetRef.current };
              if (event.target.value) next[SHEET_GENDER_KEY] = event.target.value;
              else delete next[SHEET_GENDER_KEY];
              remount(next);
            }}
          >
            <NativeSelectOption value="">
              {dict.gender.label}: {dict.gender.unset}
            </NativeSelectOption>
            {GENDERS.map((gender) => (
              <NativeSelectOption key={gender} value={gender}>
                {dict.gender[gender]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {Object.keys(values).length > 0 && (
            <Button variant="outline" onClick={startBlank} disabled={generating}>
              {dict.blankSheet}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={save}
            disabled={saving || generating || blank}
            aria-describedby={blank && !generating ? blankHintId : undefined}
          >
            {saving ? dict.saving : dict.save}
          </Button>
          <ExportPdfButton
            // El nombre escrito en la hoja al tocar el botón, aunque todavía no esté guardado.
            name={() => {
              const name = sheetRef.current.name;
              return typeof name === "string" && name.trim() ? name : savedName;
            }}
            disabled={generating || blank}
          >
            {dict.exportPdf}
          </ExportPdfButton>
          <PrintSpellsButton
            // Los conjuros de la hoja de ahora, como se guardarían: id del catálogo o la fila escrita a mano.
            spells={() => Character.fromSheetValues(sheetRef.current, locale, catalogRef.current).spells}
            load={(id) => readCard("spell", id, locale)}
            ownerClass={() => sheetClass(sheetRef.current)}
            name={() => {
              const name = sheetRef.current.name;
              return typeof name === "string" && name.trim() ? name : savedName;
            }}
            disabled={generating || !spellRows}
            locale={locale}
            dict={dict.spellDeck}
            cardsDict={cardsDict}
            siteName={siteName}
          />
          <Button size="lg" onClick={() => setOpen(true)} disabled={generating}>
            <Sparkles aria-hidden="true" />
            {dict.generateWithAi}
          </Button>
        </div>
      </div>

      {/* El retrato es de un personaje guardado. Hasta que está, acá va el aviso: guardar para poder ilustrarlo,
          el botón «Ilustrar personaje» o que se está dibujando. Cuando está, va dentro de la hoja, junto a la historia
          completa (más abajo). `key`: otro personaje, otro estado. Lo que trajo la página solo vale para el personaje
          con el que se abrió. */}
      {savedId ? (
        <CharacterPortrait
          key={savedId}
          characterId={savedId}
          initial={savedId === saved?.id ? saved.portrait : undefined}
          locale={locale}
          dict={dict.portrait}
          onReady={(portraitVersion, fresh) => {
            setPlate({ id: savedId, version: portraitVersion });
            setRevealPlate(fresh);
          }}
        />
      ) : (
        <PortraitNote
          title={dict.portrait.inviteTitle}
          action={
            <Button
              variant="outline"
              onClick={save}
              disabled={saving || generating || blank}
              aria-describedby={blank && !generating ? blankHintId : undefined}
            >
              {saving ? dict.saving : dict.save}
            </Button>
          }
        >
          <p>{dict.portrait.inviteBody}</p>
        </PortraitNote>
      )}

      {/* Pestaña fija en el borde derecho: el generador queda a mano aunque se baje por la hoja. */}
      <Button
        variant="default"
        onClick={() => setOpen(true)}
        disabled={generating}
        className="fixed top-1/2 right-0 z-40 hidden -translate-y-1/2 rounded-l-2xl rounded-r-none px-3 py-6 [writing-mode:vertical-rl] md:inline-flex"
      >
        <Sparkles aria-hidden="true" className="rotate-90" />
        {dict.generateWithAi}
      </Button>

      <main className="ci-container pb-6">
        <div className="ci-sheet-stage">
        <Dnd2024Sheet
          key={version}
          initial={values}
          liveValues={liveValues}
          // Mientras genera no se edita: lo que llega del generador pisaría lo escrito.
          readOnly={generating}
          locale={locale}
          options={options}
          catalogPicker={picker}
          catalogViewer={viewer}
          portrait={
            sheetPlate && (
              <SheetPortrait
                src={portraitUrl(sheetPlate.id, sheetPlate.version)}
                alt={savedName ? fill(dict.portrait.alt, { name: savedName }) : dict.portrait.title}
                labels={{
                  open: dict.portrait.zoom,
                  zoomIn: dict.portrait.zoomIn,
                  zoomOut: dict.portrait.zoomOut,
                  close: dict.portrait.close,
                }}
                watermark={siteName}
                reveal={revealPlate}
                onRevealed={() => setRevealPlate(false)}
              />
            )
          }
          abilitiesAction={
            pointBuy && (
              <PointBuy
                scores={scoresOf(pointBuy)}
                locale={locale}
                readOnly={generating}
                dict={dict.pointBuy}
                // Las puntuaciones nuevas y lo que depende de ellas (modificadores, salvaciones, skills, PG…).
                onApply={(scores) => remount(withAbilityScores(sheetRef.current, scores, { locale, catalog: catalogRef.current }))}
              />
            )
          }
          onValuesChange={(next) => {
            sheetRef.current = next;
            setBlank(isBlankSheet(next));
            setPointBuy(pointBuyKey(next));
            setSpellRows(hasSpellRows(next));
          }}
          style={{ display: "flex", flexDirection: "column", gap: 32 }}
        />
        </div>
      </main>

      <CardDialog
        request={cardAsk?.request ?? null}
        preset={cardPreset}
        locale={locale}
        dict={cardsDict}
        signedIn={signedIn}
        onSaved={finishCard}
        onClose={() => finishCard(null)}
      />
      <AbilityMethodsDialog open={methodsOpen} onOpenChange={setMethodsOpen} dict={dict} />
      <CardViewDialog
        target={viewing}
        load={loadCard}
        ownerClass={viewingClass}
        onClose={() => setViewing(null)}
        locale={locale}
        dict={cardsDict}
      />

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>{dict.drawer.title}</SheetTitle>
            <SheetDescription>{signedIn ? dict.drawer.description : dict.drawer.signInTitle}</SheetDescription>
          </SheetHeader>
          <div className="px-6 pt-3">
            <WavyRule />
          </div>

          {signedIn ? (
            <>
              <form id={formId} onSubmit={submit} className="flex flex-col gap-5 px-6 py-4">
                {/* Trozo de papiro rasgado: la capa .surface-torn pone el papel y el borde roto, el texto va encima. */}
                <aside className="ci-papyrus">
                  <span aria-hidden="true" className="surface-torn ci-papyrus__paper" />
                  <strong>{dict.drawer.keepTitle}</strong> {dict.drawer.keepBody}
                </aside>

                <div className="flex flex-col gap-2">
                  <Label htmlFor={`${formId}-description`}>{dict.drawer.descriptionLabel}</Label>
                  <Textarea
                    id={`${formId}-description`}
                    name="description"
                    maxLength={500}
                    rows={5}
                    className="min-h-40 px-5 py-4 text-[18px] leading-relaxed"
                    placeholder={dict.drawer.descriptionPlaceholder}
                  />
                </div>

                <WavyRule />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {PARAMETERS.map((p) => (
                    <div key={p.name} className="flex flex-col gap-2">
                      <Label htmlFor={`${formId}-${p.name}`}>{dict.drawer[p.name]}</Label>
                      <NativeSelect id={`${formId}-${p.name}`} name={p.name} defaultValue="">
                        <NativeSelectOption value="">{dict.drawer.letAiDecide}</NativeSelectOption>
                        {p.options.map((id) => (
                          <NativeSelectOption key={id} value={id}>
                            {(dict.options[p.name] as Record<string, string>)[id]}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {OUTFIT.map((p) => (
                      <div key={p.name} className="flex flex-col gap-2">
                        <Label htmlFor={`${formId}-${p.name}`}>{dict.drawer[p.name]}</Label>
                        <NativeSelect
                          id={`${formId}-${p.name}`}
                          name={p.name}
                          defaultValue={p.defaultValue}
                          aria-describedby={`${formId}-extended`}
                        >
                          {p.options.map((id) => (
                            <NativeSelectOption key={id} value={id}>
                              {(dict.options[p.name] as Record<string, string>)[id]}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </div>
                    ))}
                  </div>
                  <p id={`${formId}-extended`} className="m-0 text-[15px] text-ink-soft">
                    {dict.drawer.extendedHint}
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor={`${formId}-scoring`}>{dict.drawer.scoring}</Label>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setMethodsOpen(true)}>
                      <CircleHelp aria-hidden="true" />
                      {dict.drawer.scoringHelp}
                    </Button>
                  </div>
                  <NativeSelect id={`${formId}-scoring`} name="scoring" defaultValue="standard" aria-describedby={`${formId}-scoring-hint`}>
                    {ABILITY_METHODS.map((id) => (
                      <NativeSelectOption key={id} value={id}>
                        {dict.options.scoring[id]}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <p id={`${formId}-scoring-hint`} className="m-0 text-[15px] text-ink-soft">
                    {dict.drawer.scoringHint}
                  </p>
                </div>

                <WavyRule />

                <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
                  {/* Mismo estilo que <Label>, pero como leyenda del grupo de botones. */}
                  <legend className="typed-label mb-2 p-0 leading-none text-ink-medium">
                    {dict.drawer.tone}
                  </legend>
                  <p className="m-0 text-[15px] text-ink-soft">{dict.drawer.toneHint}</p>
                  {/* Estilos en globals.css (.ci-chip): los estados salen de aria-pressed y :disabled. */}
                  <div className="ci-chips">
                    {TONES.map((tone) => {
                      const selected = tones.includes(tone);
                      return (
                        <button
                          key={tone}
                          type="button"
                          aria-pressed={selected}
                          disabled={!selected && tones.length >= MAX_TONES}
                          onClick={() => toggleTone(tone)}
                          className="ci-chip"
                        >
                          {dict.options.tone[tone]}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </form>

              {/* Sin el borde recto del pie: el filete ondulado queda montado sobre el borde de arriba. */}
              <SheetFooter className="border-t-0">
                <WavyRule className="absolute inset-x-0 top-0 -translate-y-1/2" />
                {/* En el pie y no al final del formulario: el drawer se reabre arriba y el error quedaría fuera de la vista. */}
                {error && (
                  <p role="alert" className="m-0 text-center text-oxblood">
                    {error.message}{" "}
                    {error.signIn && (
                      <Link href={href(locale, "/sign-in")} className="font-semibold underline">
                        {dict.drawer.signIn}
                      </Link>
                    )}
                  </p>
                )}
                <Button type="submit" form={formId} size="lg" disabled={generating}>
                  <Sparkles aria-hidden="true" />
                  {generating ? dict.drawer.generating : dict.drawer.submit}
                </Button>
                {quota && (
                  <p aria-live="polite" className="m-0 text-center text-[15px] text-ink-medium">
                    {fill(dict.drawer.quota, quota)}
                  </p>
                )}
                <p className="m-0 text-center text-[15px] text-ink-soft">{dict.drawer.trialNotice}</p>
              </SheetFooter>
            </>
          ) : (
            // Sin sesión no se muestra el formulario: generar daría 401 y se perdería lo elegido. La hoja anda igual.
            <div className="flex flex-col items-start gap-4 px-6 py-4">
              <p className="m-0 text-[17px] leading-relaxed">{dict.drawer.signInText}</p>
              <Link href={href(locale, "/sign-in")} className={buttonVariants({ size: "lg" })}>
                {dict.drawer.signIn}
              </Link>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
