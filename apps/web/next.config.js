/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@repo/character-sheet", "@repo/i18n", "@repo/rules", "@repo/ui"],
};

export default nextConfig;
