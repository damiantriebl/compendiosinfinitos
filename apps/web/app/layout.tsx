import type { Metadata } from "next";
import { Bodoni_Moda, Courier_Prime, EB_Garamond } from "next/font/google";
import { ParchmentFilters } from "@repo/ui/components/parchment-filters";
import { Texture } from "./_compendium/decorations";
import { Footer, Header } from "./_compendium/frame";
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

export const metadata: Metadata = {
  title: { default: "Compendios Infinitos", template: "%s · Compendios Infinitos" },
  description: "Civiles, forja, herbolario, arcana y bestiario para tu mesa de rol, en un solo compendio.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${bodoni.variable} ${garamond.variable} ${courier.variable}`}>
      <body>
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
