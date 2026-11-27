/**
 * Filtros SVG del design system (bordes rasgados, aguada, grano, manchas). Las superficies `rasgado` y
 * `aguada` de `Card` los referencian por id, así que la app los renderiza una vez en el layout raíz.
 */
export function FiltrosPergamino() {
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute", width: 0, height: 0 }}>
      <defs>
        <filter id="ci-wash-edge" x="-6%" y="-10%" width="112%" height="120%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves={3} seed={4} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={34} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="ci-deckle" x="-5%" y="-25%" width="110%" height="150%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves={4} seed={9} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={10} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="ci-grain" filterUnits="userSpaceOnUse" x="0" y="0" width="320" height="320" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={3} stitchTiles="stitch" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.26  0 0 0 0 0.18  0 0 0 0 0.09  0 0 0 0.55 -0.2" />
        </filter>
        <filter id="ci-stain" filterUnits="userSpaceOnUse" x="0" y="0" width="1200" height="1200" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.004" numOctaves={3} seed={21} stitchTiles="stitch" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.71  0 0 0 0 0.6  0 0 0 0 0.4  2.2 0 0 0 -1.05" />
        </filter>
      </defs>
    </svg>
  );
}
