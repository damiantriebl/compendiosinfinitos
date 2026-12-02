"use client";

/**
 * Selector de idioma de la cabecera: un menú desplegable (hay que poder sumar idiomas sin rehacer la cabecera).
 *
 * La cabecera vive en el layout (Server Component, sin acceso a la ruta actual), así que este pedacito lee la
 * URL con `usePathname()` y arma, con `parsePath` + `alternates`, el link a la misma página en cada idioma.
 * Sirve tanto con la URL traducida (`/es/personajes`) como con la canónica: las dos dan la misma ruta canónica.
 *
 * Cada opción es un link de verdad (`<a>` vía `Menu.LinkItem` de Base UI): navega sin JS propio. El menú
 * resuelve el teclado: Enter/Espacio abre, flechas recorren, Escape cierra y devuelve el foco al disparador.
 */
import { alternates, HTML_LANG, LOCALE_NAMES, LOCALES, parsePath, type Locale } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname();
  const links = alternates(parsePath(pathname)?.canonical ?? "/");
  const code = locale.toUpperCase();
  return (
    <DropdownMenu>
      {/* Se ve el código; el nombre accesible es «Idioma (ES)», que contiene lo visible. */}
      <DropdownMenuTrigger
        aria-label={`${label} (${code})`}
        className={buttonVariants({
          variant: "outline",
          className: "gap-1.5 px-3 font-mono text-[13px] font-bold tracking-[0.14em] data-popup-open:bg-paper",
        })}
      >
        {code}
        <ChevronDown aria-hidden="true" className="transition-transform in-data-popup-open:rotate-180" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {LOCALES.map((l) => {
          const current = l === locale;
          return (
            <DropdownMenuLinkItem
              key={l}
              closeOnClick
              render={
                <Link
                  href={links[l]}
                  lang={HTML_LANG[l]}
                  hrefLang={HTML_LANG[l]}
                  aria-current={current ? "page" : undefined}
                />
              }
            >
              <Check aria-hidden="true" className={current ? "text-oxblood" : "invisible"} />
              {LOCALE_NAMES[l]}
            </DropdownMenuLinkItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
