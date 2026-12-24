<script setup lang="ts">
import { computed } from "vue";
import CargoPlane from "./components/CargoPlane.vue";

const props = defineProps<{ error: { statusCode?: number } }>();
const isNotFound = computed(() => props.error?.statusCode === 404);
useHead({
  title: () =>
    isNotFound.value
      ? "Page introuvable - Deal Voyager"
      : "Erreur - Deal Voyager",
  meta: [{ name: "robots", content: "noindex" }],
});
const goHome = () => clearError({ redirect: "/" });
</script>

<template>
  <NuxtLayout name="default">
    <section class="poster-shell poster-hero poster-error">
      <div>
        <h1 class="poster-headline">
          {{ isNotFound ? "Perdu dans le réseau ?" : "Petit contretemps." }}
        </h1>
        <p>
          {{
            isNotFound
              ? "Cette page n'existe pas ou a été résiliée sans préavis."
              : "Le site a rencontré un problème. Réessaie dans un instant."
          }}
        </p>
        <button class="poster-button" @click="goHome">
          Comparer les forfaits
        </button>
      </div>
      <CargoPlane :go="0" />
    </section>
  </NuxtLayout>
</template>
