import "@repo/character-sheet/styles.css";

// La letra de la hoja (`--sheet-font`) es la del sitio (Manrope): la define `globals.css`.
export default function SheetLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="ci-sheet-on-parchment" style={{ position: "relative", zIndex: 1 }}>
      {children}
    </div>
  );
}
