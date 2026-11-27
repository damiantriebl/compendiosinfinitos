/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@repo/character-sheet", "@repo/i18n", "@repo/rules", "@repo/ui"],
  async redirects() {
    // La hoja de personaje ahora vive en el tomo de Civiles. Las páginas /hoja/dev/* y /hoja/primitivas siguen.
    return [{ source: "/hoja", destination: "/civiles", permanent: false }];
  },
};

export default nextConfig;
