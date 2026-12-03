/**
 * Sitio de documentación de Compendios Infinitos.
 *
 * El contenido NO vive en este paquete: sale de la carpeta `docs/` de la raíz del repo, así hay una sola fuente y los
 * enlaces que ya existen (README, comentarios del código, specs) siguen funcionando. Este paquete solo tiene la
 * configuración, el menú (`sidebars.ts`) y los estilos.
 */
import type * as Preset from "@docusaurus/preset-classic";
import type { Config } from "@docusaurus/types";
import { themes as prismThemes } from "prism-react-renderer";

const REPO = "https://github.com/damiantriebl/compendiosinfinitos";

const config: Config = {
  title: "Compendios Infinitos",
  tagline: "Documentación técnica del compendio de D&D 2024",
  favicon: "img/favicon.svg",

  // Se reemplaza al desplegar el sitio; no afecta el build local.
  url: "https://compendios-docs.vercel.app",
  baseUrl: "/",

  // TEMPORAL: hay páginas enlazadas que todavía no se escribieron, así que los enlaces rotos solo avisan. Cuando estén
  // todas, volver a "throw" acá y en `markdown.hooks` para que el CI (`turbo build`) corte con cualquier enlace roto.
  onBrokenLinks: "warn",
  onBrokenAnchors: "warn",

  i18n: { defaultLocale: "es", locales: ["es"] },

  markdown: {
    // Los .md se leen como Markdown común y solo los .mdx como MDX: un `<` o una `{` sueltos en el texto no rompen.
    format: "detect",
    mermaid: true,
    hooks: { onBrokenMarkdownLinks: "warn" },
  },
  themes: [
    "@docusaurus/theme-mermaid",
    [
      "@easyops-cn/docusaurus-search-local",
      {
        hashed: true,
        // El contenido está en `docs/` de la raíz, no en `apps/docs/docs` (el valor por defecto del plugin).
        docsDir: "../../docs",
        language: ["es"],
        docsRouteBasePath: "/",
        indexBlog: false,
        highlightSearchTermsOnTargetPage: true,
        explicitSearchResultPath: true,
      },
    ],
  ],

  presets: [
    [
      "classic",
      {
        docs: {
          path: "../../docs",
          routeBasePath: "/",
          sidebarPath: "./sidebars.ts",
          editUrl: `${REPO}/edit/main/docs/`,
          showLastUpdateTime: false,
        },
        blog: false,
        theme: { customCss: "./src/css/custom.css" },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: { respectPrefersColorScheme: true },
    navbar: {
      title: "Compendios Infinitos",
      logo: { alt: "", src: "img/logo.svg" },
      items: [
        { type: "docSidebar", sidebarId: "docs", position: "left", label: "Documentación" },
        { to: "/architecture", label: "Arquitectura", position: "left" },
        { to: "/ai", label: "IA y LangChain", position: "left" },
        { href: REPO, label: "GitHub", position: "right" },
      ],
    },
    footer: {
      style: "dark",
      copyright: "Código bajo licencia MIT. Contenido de reglas: SRD 5.2 (CC-BY-4.0).",
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ["bash", "powershell", "python", "json", "sql", "toml", "yaml"],
    },
    mermaid: { theme: { light: "neutral", dark: "dark" } },
    docs: { sidebar: { hideable: true } },
  } satisfies Preset.ThemeConfig,
};

export default config;
