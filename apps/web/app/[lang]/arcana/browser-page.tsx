import { EDIT_PARAM, href, VIEW_PARAM, type Locale } from "@repo/i18n";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Input } from "@repo/ui/components/input";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { CARD_ORIGINS, cardParam, type CardKind, type CardOrigin, type CardSummary, type parseCardParam } from "../../../lib/cards";
import { KIND_ROUTES } from "../../../lib/library";
import type { Dictionary } from "../dictionaries";
import type { CardRow } from "./card-browser";

/**
 * Lo que comparten las páginas de Conjuros, Herbolario y Dotes, los buscadores de tarjetas (`docs/specs/user-cards.md`): los
 * parámetros, el formulario de filtros y los avisos en lugar de la lista.
 */

/** El primer valor de un parámetro de búsqueda. */
export const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Los orígenes que piden sesión: sin ella no hay nada que mostrar. */
export const NEEDS_SESSION: readonly CardOrigin[] = ["favoritos", "mios"];

/** `?origen=`; cualquier otra cosa es `todos`. */
export const parseOrigin = (raw: string | undefined): CardOrigin => CARD_ORIGINS.find((o) => o === raw) ?? "todos";

/** Un resumen de la API como fila de la lista. `detail` va a la derecha del nombre (la escuela de un conjuro). */
export const toRow = ({ id, name, mine, published, favorites, favorite }: CardSummary, detail?: string): CardRow => ({
  id,
  name,
  mine,
  published,
  favorites,
  favorite,
  ...(detail ? { detail } : {}),
});

type CardParam = ReturnType<typeof parseCardParam>;

/**
 * La página de una tarjeta de este mismo tipo, para un tipo que reparte sus tarjetas en varias (la Forja: una pestaña
 * por categoría): la ruta canónica si va en otra página, o `undefined` si va en esta o no se sabe.
 */
export type OwnPage = (param: NonNullable<CardParam>) => string | undefined;

/**
 * Un `?ver=` o `?editar=` del otro tipo se abre en el tomo que le toca: un link viejo `/arcana?editar=feat-3` termina en
 * `/dotes?editar=feat-3`, y un `/dotes?ver=spell-21`, en Arcana. Manda `?editar=` si los dos están fuera de lugar.
 *
 * Un parámetro de este tipo se queda en esta página, salvo que `ownPage` diga otra: así un tipo con varias páginas
 * lleva una tarjeta a la suya (con la tarjeta ya leída, para saber su categoría).
 */
export function redirectMisplacedParam(kind: CardKind, locale: Locale, wanted: CardParam, viewed: CardParam, ownPage?: OwnPage) {
  const pageOf = (p: CardParam) => (!p ? undefined : p.kind !== kind ? KIND_ROUTES[p.kind].page : ownPage?.(p));
  const wantedPage = pageOf(wanted);
  const [misplaced, page] = wantedPage !== undefined ? [wanted, wantedPage] : [viewed, pageOf(viewed)];
  if (!misplaced || page === undefined) return;
  const param = misplaced === wanted ? EDIT_PARAM : VIEW_PARAM;
  redirect(`${href(locale, page)}?${param[locale]}=${cardParam(misplaced.kind, misplaced.id)}`);
}

/** Los textos del formulario: los cumplen `dict.spells`, `dict.feats` y `dict.herbarium`. */
type FilterLabels = Pick<Dictionary["spells"], "search" | "searchPlaceholder" | "originLabel" | "origins" | "apply" | "clear">;

/**
 * El formulario GET de filtros: nombre y origen, más los propios de cada tomo (`children`). Sin JS también anda, y la
 * lista filtrada se puede compartir.
 */
export function FilterForm({
  action,
  idPrefix,
  q,
  origin,
  filtered,
  labels,
  children,
}: {
  /** La URL de la página, ya en su idioma. */
  action: string;
  /** Prefijo de los `id` de los campos (`spells`, `feats`). */
  idPrefix: string;
  q: string;
  origin: CardOrigin;
  /** Hay algún filtro puesto: se ofrece limpiarlos. */
  filtered: boolean;
  labels: FilterLabels;
  children: ReactNode;
}) {
  return (
    <form method="get" action={action} role="search" className="mb-9 flex flex-wrap items-end gap-4">
      <div className="flex min-w-[min(260px,100%)] flex-1 flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-q`}>{labels.search}</Label>
        <Input id={`${idPrefix}-q`} name="q" type="search" defaultValue={q} placeholder={labels.searchPlaceholder} maxLength={80} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-origin`}>{labels.originLabel}</Label>
        <NativeSelect id={`${idPrefix}-origin`} name="origen" defaultValue={origin}>
          {CARD_ORIGINS.map((o) => (
            <NativeSelectOption key={o} value={o}>
              {labels.origins[o]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {children}
      <Button type="submit">{labels.apply}</Button>
      {filtered && (
        <Link href={action} className={buttonVariants({ variant: "outline" })}>
          {labels.clear}
        </Link>
      )}
    </form>
  );
}

/** En lugar de la lista: «Mis favoritos» y «Míos» sin sesión. */
export function SignInNotice({ locale, text, dict }: { locale: Locale; text: string; dict: Dictionary["cards"] }) {
  return (
    <Card surface="wash">
      <CardContent className="px-[clamp(20px,4.5vw,56px)] py-12">
        <h2 className="display ci-h2">{dict.signInTitle}</h2>
        <p className="m-0 max-w-[52ch] text-[19px]">{text}</p>
        <Link href={href(locale, "/sign-in")} className={buttonVariants({ size: "lg" })}>
          {dict.signIn}
        </Link>
      </CardContent>
    </Card>
  );
}

/** En lugar de la lista: la API no responde. «Reintentar» vuelve a la página sin filtros. */
export function ApiDownNotice({ text, retry, retryHref }: { text: string; retry: string; retryHref: string }) {
  return (
    <Card surface="wash">
      <CardContent className="px-[clamp(20px,4.5vw,56px)] py-10">
        <p role="alert" className="m-0 text-[19px]">
          {text}
        </p>
        <Link href={retryHref} className={buttonVariants({ variant: "outline" })}>
          {retry}
        </Link>
      </CardContent>
    </Card>
  );
}
