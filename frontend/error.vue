<script setup lang="ts">
import { computed } from "vue";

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
    <section class="poster-shell poster-error">
      <div class="poster-state">
        <span class="poster-eyebrow"
          >ERREUR {{ error?.statusCode ?? 500 }}</span
        >
        <h1>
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
          Comparer les forfaits <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  </NuxtLayout>
</template>
