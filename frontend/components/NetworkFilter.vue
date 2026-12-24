<script setup lang="ts">
import CheckMark from "./CheckMark.vue";
import { allNetworks, euDataSteps } from "../utils/deals";
import { networkLogos } from "../utils/operators";

const networks = defineModel<string[]>("networks", { required: true });
const only5G = defineModel<boolean>("only5G", { required: true });
const minimumEuData = defineModel<number>("minimumEuData", { required: true });
const hideLikelyIncreases = defineModel<boolean>("hideLikelyIncreases", {
  required: true,
});

function toggleNetwork(network: string) {
  networks.value = networks.value.includes(network)
    ? networks.value.filter((selected) => selected !== network)
    : [...networks.value, network];
}
</script>

<template>
  <section class="poster-filter" aria-labelledby="networks-title">
    <h2 id="networks-title">Réseaux</h2>
    <div class="poster-network-options">
      <button
        v-for="network in allNetworks"
        :key="network"
        type="button"
        :aria-pressed="networks.includes(network)"
        @click="toggleNetwork(network)"
      >
        <span class="operator-logo"
          ><img :src="networkLogos[network]" alt="" decoding="async" /></span
        >{{ network }}<CheckMark />
      </button>
    </div>
    <label><input v-model="only5G" type="checkbox" /> 5G uniquement</label>
    <label
      ><input v-model="hideLikelyIncreases" type="checkbox" /> Masquer les
      hausses probables</label
    >
    <label class="poster-eu-filter"
      >Data en Europe<select v-model.number="minimumEuData">
        <option v-for="step in euDataSteps" :key="step" :value="step">
          {{ step ? `${step} Go minimum` : "Peu importe" }}
        </option>
      </select></label
    >
  </section>
</template>
