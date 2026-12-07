"use client";

import { Dnd2024Sheet, type CatalogInfo, type CatalogKind, type CatalogPicker, type SheetValues } from "@repo/character-sheet";
import { href, type Locale } from "@repo/i18n";
import { Character, sheetOptions, type Catalog, type FeatInfo, type SpellInfo } from "@repo/rules";
import { Button } from "@repo/ui/components/button";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/sheet";
import { Textarea } from "@repo/ui/components/textarea";
import { Sparkles } from "lucide-react";
import Link from "next/link";
import { startTransition as startQuietTransition, useEffect, useId, useMemo, useRef, useState, useTransition, type SubmitEvent } from "react";
import { WavyRule } from "../_compendium/decorations";
import { fill } from "../_compendium/fill";
import { readCatalogEntry, searchCatalog } from "../arcana/actions";
import { CardDialog, type CardRequest, type SavedCard } from "../arcana/card-editor";
import type { Dictionary } from "../dictionaries";
import { AGES, DISPOSITIONS, filledValues, MAX_TONES, SETTINGS, TONES, type Tone } from "./contract";
import { handwriting } from "./fonts";
import { saveCharacter } from "./actions";
import { fetchQuota, generateCharacter, type Quota } from "./generate";

/**
 * Selects del drawer: `name` es la clave del JSON y del diccionario (rótulo y opciones).
 * Solo cosas que no están en la ficha: especie, oficio, nombre o nivel se escriben directo en la hoja.
 */
const PARAMETERS = [
  { name: "setting", options: SETTINGS },
  { name: "disposition", options: DISPOSITIONS },
  { name: "age", options: AGES },
] as const;

interface CharactersProps {
  initialOpen?: boolean;
  locale: Locale;
  /** Textos de la página y del drawer, ya en el idioma de la ruta. */
  dict: Dictionary["characters"];
  /** Textos de las tarjetas de conjuros y dotes (el modal que abre «+ Crear» desde la hoja). */
  cardsDict: Dictionary["cards"];
  /** Hay sesión: «+ Crear» abre la tarjeta. Sin sesión, invita a ingresar (la búsqueda igual anda, con la SRD). */
  signedIn: boolean;
  /**
   * Personaje guardado que se abre (`/personajes/{id}`): su hoja ya calculada, su resumen, su id en la base y el
   * catálogo de sus conjuros y dotes (para que guardar conserve los ids).
   */
  saved?: { id: string; values: SheetValues; summary: string; catalog: Catalog };
}

export function Characters({ initialOpen = false, locale, dict, cardsDict, signedIn, saved }: CharactersProps) {
  const [open, setOpen] = useState(initialOpen);
  const [values, setValues] = useState<SheetValues>(saved?.values ?? {});
  // Cambiar la key remonta la hoja con los valores nuevos como estado inicial.
  const [version, setVersion] = useState(0);
  const [summary, setSummary] = useState<string | null>(saved?.summary ?? null);
  const [error, setError] = useState<string | null>(null);
  const [generating, startTransition] = useTransition();
  const [tones, setTones] = useState<Tone[]>([]);
  // Lo que hay escrito en la hoja ahora mismo. Es un ref: leerlo solo hace falta al generar.
  const sheetRef = useRef<SheetValues>(saved?.values ?? {});
  const formId = useId();
  // Id en la base del personaje abierto: sin id, "Guardar" crea; con id, reemplaza.
  const [savedId, setSavedId] = useState<string | null>(saved?.id ?? null);
  // Conjuros y dotes de la base que la hoja conoce: los del personaje guardado y los que se eligen en el buscador.
  // Solo crece (también con una hoja nueva): al guardar, las filas que apuntan a uno de estos van como id; si se
  // vaciara, una fila ya elegida pasaría a copia en línea. Las entradas de más no hacen daño.
  const [catalog, setCatalog] = useState<Catalog>(saved?.catalog ?? {});
  // El modal de «+ Crear» del buscador: la promesa que espera `create` se resuelve al guardar o al cerrar.
  const [cardAsk, setCardAsk] = useState<{ request: CardRequest; resolve: (r: { id: number; info: CatalogInfo } | null) => void } | null>(
    null,
  );
  const picker = useMemo<CatalogPicker>(() => {
    const remember = (kind: CatalogKind, id: number, info: CatalogInfo) =>
      setCatalog((c) =>
        kind === "spell"
          ? { ...c, spells: { ...c.spells, [id]: info as SpellInfo } }
          : { ...c, feats: { ...c.feats, [id]: info as FeatInfo } },
      );
    return {
      search: (kind, query) => searchCatalog(kind, query, locale),
      pick: async (kind, id) => {
        const info = await readCatalogEntry(kind, id, locale);
        if (info) remember(kind, id, info);
        return info;
      },
      create: (kind, name) =>
        new Promise((resolve) =>
          setCardAsk({
            request: { kind, name },
            resolve: (result) => {
              if (result) remember(kind, result.id, result.info);
              resolve(result);
            },
          }),
        ),
    };
  }, [locale]);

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

  function load(next: SheetValues, text: string | null) {
    sheetRef.current = next;
    setValues(next);
    setVersion((n) => n + 1);
    setSummary(text);
    // Una hoja nueva es otro personaje (el catálogo se queda: ver arriba).
    setSavedId(null);
    setSaveStatus(null);
    setJustSaved(false);
  }

  function save() {
    setSaveStatus(null);
    setJustSaved(false);
    startSaving(async () => {
      const result = await saveCharacter(filledValues(sheetRef.current), locale, savedId ?? undefined, catalog);
      if (!result.ok) {
        setSaveStatus(result.error);
        return;
      }
      setSavedId(result.id);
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

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    // Lo ya cargado viaja en el pedido y además se vuelve a poner encima del resultado: siempre gana.
    const filled = filledValues(sheetRef.current);
    setError(null);
    startTransition(async () => {
      const result = await generateCharacter(
        {
          ...data,
          tones,
          sheet: filled,
          seed: Math.floor(Math.random() * 2 ** 31),
        },
        locale,
      );
      if (!result.ok) {
        setError(result.error);
        setQuota(await fetchQuota());
        return;
      }
      try {
        // El servidor manda el JSON compacto; acá se calcula todo lo demás (pericias, CA, PG, ataques…).
        const character = Character.fromPayload(result.character.payload);
        if (character.warnings.length && process.env.NODE_ENV !== "production") console.warn("[characters] warnings:", character.warnings);
        // El catálogo solo crece: se suman los conjuros y dotes que eligió el generador. Lo que ya estaba en la hoja
        // no se vuelve a generar y conserva su id.
        const generated = result.character.catalog;
        const grow = (c: Catalog): Catalog => ({
          spells: { ...c.spells, ...generated?.spells },
          feats: { ...c.feats, ...generated?.feats },
        });
        load({ ...character.toSheetValues({ catalog: grow(catalog), locale }), ...filled }, character.summary(locale));
        setCatalog(grow);
      } catch {
        setError(dict.drawer.invalidSheet);
        return;
      }
      setOpen(false);
    });
  }

  return (
    <>
      <div className="ci-container flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-12 pb-8">
        <div className="flex max-w-[60ch] flex-col items-start gap-3">
          <span className="eyebrow text-ink-soft">{dict.eyebrow}</span>
          <h1 className="display ci-h2">{dict.title}</h1>
          <p className="m-0 text-[19px] leading-snug text-pretty">{dict.lede}</p>
          <p aria-live="polite" className="eyebrow m-0 min-h-[1lh] text-oxblood">
            {summary}
          </p>
          <div className="flex min-h-[1lh] flex-wrap items-baseline gap-x-2">
            <p role="status" className="m-0 text-ink-soft">
              {saveStatus}
            </p>
            {justSaved && (
              <Link href={href(locale, "/library")} className="text-oxblood">
                {dict.viewInLibrary}
              </Link>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {Object.keys(values).length > 0 && (
            <Button variant="outline" onClick={() => load({}, null)}>
              {dict.blankSheet}
            </Button>
          )}
          <Button variant="outline" onClick={save} disabled={saving}>
            {saving ? dict.saving : dict.save}
          </Button>
          <Button size="lg" onClick={() => setOpen(true)}>
            <Sparkles aria-hidden="true" />
            {dict.generateWithAi}
          </Button>
        </div>
      </div>

      {/* Pestaña fija en el borde derecho: el generador queda a mano aunque se baje por la hoja. */}
      <Button
        variant="default"
        onClick={() => setOpen(true)}
        className="fixed top-1/2 right-0 z-40 hidden -translate-y-1/2 rounded-l-2xl rounded-r-none px-3 py-6 [writing-mode:vertical-rl] md:inline-flex"
      >
        <Sparkles aria-hidden="true" className="rotate-90" />
        {dict.generateWithAi}
      </Button>

      <main className="mx-auto max-w-[1500px] px-4 pb-6">
        <Dnd2024Sheet
          key={version}
          initial={values}
          locale={locale}
          options={options}
          catalogPicker={picker}
          onValuesChange={(next) => {
            sheetRef.current = next;
          }}
          style={{ display: "flex", flexDirection: "column", gap: 32 }}
        />
      </main>

      <CardDialog
        request={cardAsk?.request ?? null}
        locale={locale}
        dict={cardsDict}
        signedIn={signedIn}
        onSaved={finishCard}
        onClose={() => finishCard(null)}
      />

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <span className="eyebrow text-ink-soft">{dict.drawer.eyebrow}</span>
            <SheetTitle>{dict.drawer.title}</SheetTitle>
            <SheetDescription>{dict.drawer.description}</SheetDescription>
          </SheetHeader>
          <div className="px-6 pt-3">
            <WavyRule />
          </div>

          <form id={formId} onSubmit={submit} className="flex flex-col gap-5 px-6 py-4">
            {/* Trozo de papiro rasgado: la capa .surface-torn pone el papel y el borde roto, el texto va encima. */}
            <aside className={`ci-papyrus ${handwriting.className}`}>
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

            <WavyRule />

            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              {/* Mismo estilo que <Label>, pero como leyenda del grupo de botones. */}
              <legend className="mb-2 p-0 font-mono text-[12px] leading-none font-bold tracking-[0.16em] text-ink-medium uppercase">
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

            {error && (
              <p role="alert" className="m-0 text-oxblood">
                {error}
              </p>
            )}
          </form>

          {/* Sin el borde recto del pie: el filete ondulado queda montado sobre el borde de arriba. */}
          <SheetFooter className="border-t-0">
            <WavyRule className="absolute inset-x-0 top-0 -translate-y-1/2" />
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
        </SheetContent>
      </Sheet>
    </>
  );
}
