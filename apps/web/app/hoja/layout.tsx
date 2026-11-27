import { Montserrat } from "next/font/google";
import "@repo/character-sheet/styles.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--sheet-font",
});

export default function SheetLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${montserrat.variable} ci-sheet-on-parchment`} style={{ position: "relative", zIndex: 1 }}>
      {children}
    </div>
  );
}
