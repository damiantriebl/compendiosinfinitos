import { HTML_LANG, LOCALES } from "@repo/i18n";
import type { Metadata } from "next";
import { Bodoni_Moda, Courier_Prime, EB_Garamond } from "next/font/google";
import { ParchmentFilters } from "@repo/ui/components/parchment-filters";
import { Texture } from "./_compendium/decorations";
import { ForeignServiceWorkerCleanup } from "./_compendium/foreign-service-worker";
import { Footer, Header } from "./_compendium/frame";
import { getDictionary, getLocale } from "./dictionaries";
import "./globals.css";

const bodoni = Bodoni_Moda({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--typeface-bodoni",
});
const garamond = EB_Garamond({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--typeface-garamond",
});
const courier = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--typeface-courier",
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
    <html lang={HTML_LANG[locale]} className={`${bodoni.variable} ${garamond.variable} ${courier.variable}`}>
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
