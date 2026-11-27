import { Montserrat } from "next/font/google";
import "@repo/hoja/estilos.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--hoja-fuente",
});

export default function HojaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${montserrat.variable} ci-hoja-sobre-pergamino`} style={{ position: "relative", zIndex: 1 }}>
      {children}
    </div>
  );
}
