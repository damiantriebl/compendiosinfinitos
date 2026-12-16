import { HTML_LANG, LOCALES } from "@repo/i18n";
import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { ParchmentFilters } from "@repo/ui/components/parchment-filters";
import { Texture } from "./_compendium/decorations";
import { ForeignServiceWorkerCleanup } from "./_compendium/foreign-service-worker";
import { Footer, Header } from "./_compendium/frame";
import { getDictionary, getLocale } from "./dictionaries";
import "./globals.css";

// Una sola letra en todo el sitio (texto, títulos, rótulos, la hoja y las cartas para imprimir): Manrope. No tiene
// itálica: el navegador inclina la normal.
const site = Manrope({
  subsets: ["latin", "latin-ext"],
  variable: "--typeface-site",
});

/** Los tres idiomas se generan en el build. */
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    title: { default: dict.site.name, template: `%s · ${dict.site.name}` },
    description: dict.site.description,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  return (
    <html lang={HTML_LANG[locale]} className={site.variable}>
      <body>
        <ForeignServiceWorkerCleanup />
        <div className="ci-frame">
          <ParchmentFilters />
          <Texture layer="stains" />
          <Header />
          {children}
          <Footer />
          <Texture layer="grain" />
        </div>
      </body>
    </html>
  );
}
