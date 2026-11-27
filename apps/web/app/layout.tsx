import type { Metadata } from "next";
import { Bodoni_Moda, Courier_Prime, EB_Garamond } from "next/font/google";
import { FiltrosPergamino } from "@repo/ui/components/filtros-pergamino";
import { Textura } from "./_compendio/FiltrosPergamino";
import { Cabecera, Pie } from "./_compendio/Marco";
import "./globals.css";

const bodoni = Bodoni_Moda({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--fuente-bodoni",
});
const garamond = EB_Garamond({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--fuente-garamond",
});
const courier = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--fuente-courier",
});

export const metadata: Metadata = {
  title: { default: "Compendios Infinitos", template: "%s · Compendios Infinitos" },
  description: "Civiles, forja, herbolario, arcana y bestiario para tu mesa de rol, en un solo compendio.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${bodoni.variable} ${garamond.variable} ${courier.variable}`}>
      <body>
        <div className="ci-marco">
          <FiltrosPergamino />
          <Textura capa="manchas" />
          <Cabecera />
          {children}
          <Pie />
          <Textura capa="grano" />
        </div>
      </body>
    </html>
  );
}
