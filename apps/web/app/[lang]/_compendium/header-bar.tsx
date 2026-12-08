"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

type Layout = "inline" | "stacked";

/**
 * Fila de la cabecera: marca | menú | botones. Si el menú no entra en la fila (depende del largo de los
 * textos de cada idioma, algo que CSS no puede medir), pasa a "stacked": el menú baja a su propia fila.
 * Se mide el ancho natural de cada pieza, no si el menú ya se partió, así que también vuelve a "inline"
 * cuando hay lugar.
 */
export function HeaderBar({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout>();

  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const measure = () => {
      const [brand, nav, actions] = Array.from(bar.children) as HTMLElement[];
      if (!brand || !nav || !actions) return;
      const barStyle = getComputedStyle(bar);
      const available = bar.clientWidth - parseFloat(barStyle.paddingLeft) - parseFloat(barStyle.paddingRight);
      const navGap = parseFloat(getComputedStyle(nav).columnGap) || 0;
      const links = Array.from(nav.children) as HTMLElement[];
      const navWidth = links.reduce((sum, link) => sum + link.getBoundingClientRect().width, 0) + navGap * Math.max(0, links.length - 1);
      const columnGap = parseFloat(barStyle.columnGap) || 0;
      // La marca deja un margen a la izquierda para el sello: `getBoundingClientRect` no lo incluye y también ocupa lugar.
      const brandStyle = getComputedStyle(brand);
      const brandWidth = brand.getBoundingClientRect().width + (parseFloat(brandStyle.marginLeft) || 0) + (parseFloat(brandStyle.marginRight) || 0);
      const needed = brandWidth + navWidth + actions.getBoundingClientRect().width + 2 * columnGap;
      // 1 px de margen para que el redondeo no haga oscilar entre los dos modos.
      setLayout(needed <= available - 1 ? "inline" : "stacked");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    // Las fuentes web cambian el ancho de los textos cuando terminan de cargar.
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="ci-header__bar" data-layout={layout}>
      {children}
    </div>
  );
}
