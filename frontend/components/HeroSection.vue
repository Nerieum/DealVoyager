<script setup lang="ts">
import CargoPlane from "./CargoPlane.vue";
import { MAX_DATA_SLIDER } from "../utils/deals";

const go = defineModel<number>({ required: true });
</script>

<template>
  <section class="poster-shell poster-hero">
    <div class="poster-hero-question">
      <h1 class="poster-headline">
        <label for="data-range">Il te faut combien de Go&nbsp;?</label>
      </h1>
      <div class="poster-hero-answer">
        <output for="data-range">{{ go ? `${go} Go` : "Peu importe" }}</output>
        <a href="#filtres">Plus de filtres</a>
      </div>
      <input
        id="data-range"
        v-model.number="go"
        type="range"
        min="0"
        :max="MAX_DATA_SLIDER"
        step="10"
        :aria-valuetext="go ? `${go} Go minimum` : 'Peu importe'"
        class="poster-range"
        :style="{
          '--range-progress': `${Math.min(go / MAX_DATA_SLIDER, 1) * 100}%`,
        }"
      />
    </div>
    <CargoPlane :go="go" />
  </section>
</template>
