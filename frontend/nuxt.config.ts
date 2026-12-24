import tailwindcss from "@tailwindcss/vite";
import { version } from "./package.json";

export default defineNuxtConfig({
  compatibilityDate: "2024-04-03",
  devtools: { enabled: false },
  modules: ["@nuxtjs/color-mode"],
  css: [
    "@fontsource-variable/outfit",
    "@fontsource-variable/space-grotesk",
    "@fontsource/londrina-solid/latin-400.css",
    "@fontsource/londrina-solid/latin-900.css",
    "@fontsource-variable/atkinson-hyperlegible-next/wght.css",
    "~/assets/css/main.css",
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  runtimeConfig: {
    apiInternalUrl: "http://localhost:3001",
    // Vides par défaut : sans eux, aucune mesure d'audience n'est chargée.
    umamiUrl: "",
    public: {
      umamiWebsiteId: "",
      version,
      discordClientId: "1285307038930309122",
    },
  },
  routeRules: {
    "/**": {
      headers: {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      },
    },
    "/admin": {
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    },
  },
  colorMode: {
    classSuffix: "",
  },
  app: {
    head: {
      htmlAttrs: { lang: "fr" },
      title: "Deal-Voyager - Ton Forfait, Ton Choix",
      meta: [
        {
          name: "description",
          content:
            "Le seul comparateur de forfaits mobiles français qui classe vos offres au centime près, sans partenariat, sans pub, sans bullshit. Juste les vrais prix.",
        },
        { name: "theme-color", content: "#ffd60a" },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "Deal Voyager" },
        { property: "og:locale", content: "fr_FR" },
        { property: "og:url", content: "https://deal.doalo.fr/" },
        {
          property: "og:title",
          content: "Deal Voyager, le vrai prix des forfaits mobiles",
        },
        {
          property: "og:description",
          content:
            "Les forfaits des opérateurs français comparés sur 12 mois, frais compris, sans lien affilié.",
        },
        { property: "og:image", content: "https://deal.doalo.fr/og.png?v=2" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      link: [
        {
          rel: "icon",
          type: "image/svg+xml",
          // Le numéro force les navigateurs à oublier l'ancienne icône.
          href: "/favicon.svg?v=2",
        },
        { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      ],
    },
  },
});
