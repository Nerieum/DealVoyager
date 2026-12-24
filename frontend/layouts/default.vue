<script setup lang="ts">
import DarkModeSwitch from "../components/DarkModeSwitch.vue";

const route = useRoute();

const { umamiWebsiteId } = useRuntimeConfig().public;
useHead({
  link: [
    {
      rel: "canonical",
      href: () => `https://deal.doalo.fr${route.path}`,
    },
  ],
  // Mesure d'audience sans cookie ; absente de /admin, qui a son propre layout.
  script: umamiWebsiteId
    ? [
        {
          src: "/u/script.js",
          defer: true,
          "data-website-id": umamiWebsiteId,
          "data-do-not-track": "true",
          "data-exclude-search": "true",
        },
      ]
    : [],
});
</script>

<template>
  <div class="poster-site">
    <a href="#page-content" class="poster-skip-link">Aller au contenu</a>
    <header class="poster-masthead poster-shell">
      <NuxtLink
        to="/"
        class="poster-wordmark"
        aria-label="Deal Voyager, accueil"
        >Deal Voyager<svg viewBox="0 0 112 80" aria-hidden="true">
          <path
            class="line-ink"
            d="M2 66C30 76 62 66 72 40"
            stroke-dasharray="7 7"
          />
          <path class="fill-white" d="m56 32 45-24-14 46-13-13z" />
          <path class="fill-pink" d="m101 8-27 33-2 17 15-4z" /></svg
      ></NuxtLink>
      <nav class="poster-navigation" aria-label="Navigation principale">
        <NuxtLink to="/frais">Frais</NuxtLink>
        <NuxtLink to="/#methode">Méthode</NuxtLink>
        <NuxtLink to="/#discord">Discord</NuxtLink>
        <DarkModeSwitch inline />
      </nav>
    </header>

    <!-- Page Content -->
    <main id="page-content" class="poster-page-content">
      <slot />
    </main>

    <footer class="poster-footer">
      <div class="poster-shell">
        <NuxtLink to="/" class="poster-footer-brand"
          >Deal Voyager</NuxtLink
        >
        <nav class="poster-footer-links" aria-label="Informations du site">
          <NuxtLink to="/mentions-legales">Mentions légales</NuxtLink>
          <a
            href="https://x.com/doalou"
            target="_blank"
            rel="noopener noreferrer"
            >Signaler un problème</a
          >
        </nav>
        <div class="poster-footer-meta">
          <span>© {{ new Date().getFullYear() }} Deal Voyager par @doalou</span
          ><span>Site en bêta</span>
        </div>
      </div>
    </footer>
  </div>
</template>
