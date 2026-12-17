import type { Locale, Localized } from "@repo/i18n";
import {
  ABILITIES,
  ABILITY_INFO,
  ALIGNMENTS,
  CHALLENGE_RATING_LIST,
  CONDITIONS,
  CREATURE_TYPES,
  DAMAGE_TYPES,
  LANGUAGES,
  SENSES,
  SIZES,
  SKILLS,
} from "@repo/rules";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import Link from "next/link";
import { ORDERS, SOURCES, hasFilters, orderOf, type BestiaryFilters, type FilterParam, type SubtypeOption } from "../../../lib/bestiary";
import type { Dictionary } from "../dictionaries";

type Labels = Dictionary["bestiary"];
/** Una opción de un select o una casilla: el valor del parámetro y lo que se lee. */
type Option = [value: string, label: string];

/** Los filtros dentro de «Más filtros»: si alguno viene puesto, el `<details>` arranca abierto. */
const MORE_FILTERS: readonly FilterParam[] = [
  "subtipo",
  "alineamiento",
  "ca_min",
  "ca_max",
  "pg_min",
  "pg_max",
  "movimiento",
  "sentido",
  "idioma",
  "resistencia",
  "inmunidad",
  "vulnerabilidad",
  "inmune_condicion",
  "salvacion",
  "habilidad",
  "legendario",
  "guarida",
  "fuente",
];

/** Los daños y las condiciones van en minúscula en la tabla («fuego»); como opción sueltas, con mayúscula. */
const capitalize = (text: string, locale: Locale) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/** `{ id: nombre }` de una tabla de `@repo/rules`, en el idioma de la página. */
const options = (table: Record<string, { name: Localized }>, locale: Locale): Option[] =>
  Object.entries(table).map(([id, { name }]) => [id, capitalize(name[locale], locale)]);

/**
 * El formulario GET del Bestiario, como el `FilterForm` de Arcana: anda sin JavaScript y deja la URL para compartir.
 * Arriba, nombre, VD, tipo, tamaño y orden; el resto, en «Más filtros». Los nombres de los campos son los parámetros de
 * la API (`lib/bestiary.ts`).
 */
export function BestiaryFilterForm({
  action,
  filters,
  subtypes,
  locale,
  t,
}: {
  /** La URL del listado, ya en su idioma. */
  action: string;
  filters: BestiaryFilters;
  subtypes: SubtypeOption[];
  locale: Locale;
  t: Labels;
}) {
  const first = (param: FilterParam) => filters[param][0] ?? "";
  const moreOpen = MORE_FILTERS.some((param) => filters[param].length > 0);
  const crOptions = CHALLENGE_RATING_LIST.map((cr): Option => [cr, cr]);
  const damage = options(DAMAGE_TYPES, locale);

  return (
    <form method="get" action={action} role="search" className="mb-9 flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-[min(240px,100%)] flex-1 flex-col gap-1.5">
          <Label htmlFor="bestiary-q">{t.searchLabel}</Label>
          <Input id="bestiary-q" name="q" type="search" defaultValue={first("q")} placeholder={t.searchPlaceholder} maxLength={80} />
        </div>
        <Select id="bestiary-cr-min" name="vd_min" label={t.crFrom} value={first("vd_min")} any={t.any} options={crOptions} />
        <Select id="bestiary-cr-max" name="vd_max" label={t.crTo} value={first("vd_max")} any={t.any} options={crOptions} />
        <Select id="bestiary-type" name="tipo" label={t.typeLabel} value={first("tipo")} any={t.any} options={options(CREATURE_TYPES, locale)} />
        <Select id="bestiary-size" name="tamano" label={t.sizeLabel} value={first("tamano")} any={t.any} options={options(SIZES, locale)} />
        <Select
          id="bestiary-order"
          name="orden"
          label={t.orderLabel}
          value={orderOf(filters)}
          options={ORDERS.map((order): Option => [order, t.orders[order]])}
        />
        {/* Juntos: si no entran en la fila, bajan los dos. */}
        <div className="flex gap-4">
          <Button type="submit">{t.apply}</Button>
          {hasFilters(filters) && (
            <Link href={action} className={buttonVariants({ variant: "outline" })}>
              {t.clear}
            </Link>
          )}
        </div>
      </div>

      <details className="ci-more-filters" open={moreOpen}>
        <summary>{t.moreFilters}</summary>
        <div className="ci-more-filters__body">
          <div className="flex flex-wrap items-end gap-4">
            <Select
              id="bestiary-subtype"
              name="subtipo"
              label={t.subtypeLabel}
              value={first("subtipo")}
              any={t.any}
              options={subtypes.map((s): Option => [s.value, s.label])}
            />
            <Range idPrefix="bestiary-ac" label={t.acLabel} names={["ca_min", "ca_max"]} filters={filters} t={t} />
            <Range idPrefix="bestiary-hp" label={t.hpLabel} names={["pg_min", "pg_max"]} filters={filters} t={t} />
          </div>
          <Checks name="alineamiento" legend={t.alignmentLabel} options={options(ALIGNMENTS, locale)} filters={filters} />
          <Checks
            name="movimiento"
            legend={t.movementLabel}
            options={Object.entries(t.movements)}
            filters={filters}
          />
          <Checks
            name="sentido"
            legend={t.sensesLabel}
            options={Object.entries(SENSES).map(([id, name]): Option => [id, name[locale]])}
            filters={filters}
          />
          <Checks name="idioma" legend={t.languagesLabel} options={options(LANGUAGES, locale)} filters={filters} />
          <Checks name="resistencia" legend={t.resistancesLabel} options={damage} filters={filters} />
          <Checks name="inmunidad" legend={t.immunitiesLabel} options={damage} filters={filters} />
          <Checks name="vulnerabilidad" legend={t.vulnerabilitiesLabel} options={damage} filters={filters} />
          <Checks name="inmune_condicion" legend={t.conditionImmunitiesLabel} options={options(CONDITIONS, locale)} filters={filters} />
          <Checks
            name="salvacion"
            legend={t.savesLabel}
            options={ABILITIES.map((a): Option => [a, ABILITY_INFO[a].name[locale]])}
            filters={filters}
          />
          <Checks name="habilidad" legend={t.skillsLabel} options={options(SKILLS, locale)} filters={filters} />
          <Checks
            name="fuente"
            legend={t.sourceLabel}
            options={SOURCES.map((s): Option => [s, t.sources[s]])}
            filters={filters}
          />
          <div className="ci-more-filters__checks">
            <Check name="legendario" value="true" label={t.legendary} checked={filters.legendario.length > 0} />
            <Check name="guarida" value="true" label={t.lair} checked={filters.guarida.length > 0} />
          </div>
        </div>
      </details>
    </form>
  );
}

/** Un select de un valor. Con `any`, la primera opción es «Cualquiera» (sin filtro). */
function Select({
  id,
  name,
  label,
  value,
  any,
  options,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  any?: string;
  options: Option[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} name={name} defaultValue={value}>
        {any !== undefined && <NativeSelectOption value="">{any}</NativeSelectOption>}
        {options.map(([optionValue, text]) => (
          <NativeSelectOption key={optionValue} value={optionValue}>
            {text}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}

/** Un rango numérico (CA, PG): dos campos, mínimo y máximo. */
function Range({
  idPrefix,
  label,
  names,
  filters,
  t,
}: {
  idPrefix: string;
  label: string;
  names: [FilterParam, FilterParam];
  filters: BestiaryFilters;
  t: Labels;
}) {
  const [min, max] = names;
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="ci-more-filters__legend">{label}</legend>
      <div className="flex items-center gap-2">
        <Label htmlFor={`${idPrefix}-min`} className="sr-only">
          {`${label} ${t.min}`}
        </Label>
        <Input
          id={`${idPrefix}-min`}
          name={min}
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={filters[min][0] ?? ""}
          placeholder={t.min}
          className="w-24"
        />
        <span aria-hidden="true">–</span>
        <Label htmlFor={`${idPrefix}-max`} className="sr-only">
          {`${label} ${t.max}`}
        </Label>
        <Input
          id={`${idPrefix}-max`}
          name={max}
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={filters[max][0] ?? ""}
          placeholder={t.max}
          className="w-24"
        />
      </div>
    </fieldset>
  );
}

/** Casillas de un filtro repetible: marcar varias es «cualquiera de estas». */
function Checks({
  name,
  legend,
  options,
  filters,
}: {
  name: FilterParam;
  legend: string;
  options: Option[];
  filters: BestiaryFilters;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="ci-more-filters__legend">{legend}</legend>
      <div className="ci-more-filters__checks">
        {options.map(([value, label]) => (
          <Check key={value} name={name} value={value} label={label} checked={filters[name].includes(value)} />
        ))}
      </div>
    </fieldset>
  );
}

function Check({ name, value, label, checked }: { name: string; value: string; label: string; checked: boolean }) {
  return (
    <label className="ci-check">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} />
      {label}
    </label>
  );
}
