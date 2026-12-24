<script setup lang="ts">
import CheckMark from "./CheckMark.vue";
import OperatorLogo from "./OperatorLogo.vue";

defineProps<{ operators: string[] }>();
/** Vide : tous les opérateurs. */
const selected = defineModel<string[]>({ required: true });

function toggle(operator: string) {
  selected.value = selected.value.includes(operator)
    ? selected.value.filter((name) => name !== operator)
    : [...selected.value, operator];
}
</script>

<template>
  <section class="poster-operator-filter" aria-labelledby="operators-title">
    <div class="poster-operator-filter-heading">
      <h2 id="operators-title">Mini-opérateurs</h2>
      <button v-if="selected.length" type="button" @click="selected = []">
        Tout effacer
      </button>
    </div>
    <ul v-if="operators.length">
      <li v-for="operator in operators" :key="operator">
        <button
          type="button"
          class="operator-chip"
          :aria-pressed="selected.includes(operator)"
          @click="toggle(operator)"
        >
          <OperatorLogo :name="operator" /><span>{{ operator }}</span
          ><CheckMark />
        </button>
      </li>
    </ul>
    <p v-else>Aucun sur les réseaux choisis.</p>
  </section>
</template>
