<script setup lang="ts">
import { computed } from "vue";
import OperatorLogo from "../components/OperatorLogo.vue";
import type { DealStats, MobilePlan, OperatorSettings } from "../types/deals";
import {
  feeFields,
  getOperatorFeeRows,
  type FeeField,
  type FeeRange,
  type OperatorFeeRow,
} from "../utils/deals";
import { getOperatorBrand } from "../utils/operators";

const title = "Frais de carte SIM, d'activation et de résiliation par opérateur";
const description =
  "Ce que chaque opérateur mobile français facture en plus du forfait, relevé sur ses documents officiels, avec le lien vers la source.";
useSeoMeta({
  title: `${title} - Deal-Voyager`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: "https://deal.doalo.fr/frais",
});

const options = { lazy: true, timeout: 10000 } as const;
const [dealRequest, operatorRequest, { data: stats }] = await Promise.all([
  useFetch<MobilePlan[]>("/api/v1/deals", { ...options, default: () => [] }),
  useFetch<OperatorSettings[]>("/api/v1/operators", {
    ...options,
    default: () => [],
  }),
  useFetch<DealStats>("/api/v1/stats", options),
]);
const { data: deals, status, error } = dealRequest;
const isLoading = computed(() => ["idle", "pending"].includes(status.value));
const rows = computed(() =>
  getOperatorFeeRows(deals.value, operatorRequest.data.value),
);
const completeRows = computed(() => rows.value.filter((row) => row.isComplete));
/** « 0 € chez Lebara et RED by SFR » : tous les ex æquo, au total le plus élevé de chacun. */
const describeTotal = (total: number | undefined) =>
  total == null
    ? null
    : `${formatAmount(total)} chez ${new Intl.ListFormat("fr").format(
        completeRows.value
          .filter((row) => row.total?.max === total)
          .map((row) => row.operator),
      )}`;
const lowest = computed(() => describeTotal(completeRows.value[0]?.total?.max));
const highest = computed(() =>
  describeTotal(completeRows.value.at(-1)?.total?.max),
);
const updatedAt = computed(() =>
  stats.value?.lastUpdate
    ? new Date(stats.value.lastUpdate).toLocaleString("fr-FR", {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "Europe/Paris",
      })
    : null,
);

const feeLabels: Record<FeeField, string> = {
  simPrice: "Carte SIM",
  activationPrice: "Activation",
  cancellationPrice: "Résiliation",
};
const amount = (value: number) =>
  Number.isInteger(value) ? `${value}` : value.toFixed(2).replace(".", ",");
const formatAmount = (value: number) => `${amount(value)}\u00a0€`;
const formatRange = ({ min, max }: FeeRange) =>
  min === max ? formatAmount(min) : `${amount(min)} à ${formatAmount(max)}`;

/**
 * France Téléphone se contredit : 49 € dans ses CGV et ses tarifs, « arrêter ne
 * coûte rien » dans sa FAQ. La note disparaît si le montant lu change.
 */
const feeNote = (row: OperatorFeeRow) =>
  row.operator === "France Téléphone" && row.cancellationPrice?.max === 49
    ? "49\u00a0€ de résiliation selon ses CGV et ses tarifs, mais sa FAQ dit qu'il n'y a pas de frais (vérifié le 24/12/2026)."
    : null;

async function retry() {
  await Promise.all([dealRequest.refresh(), operatorRequest.refresh()]);
}
</script>

<template>
  <div class="poster-shell poster-fees">
    <header class="poster-fees-intro">
      <h1>Les frais, <span>opérateur par opérateur.</span></h1>
      <p v-if="lowest && highest">
        Entre la carte SIM, l'activation et la résiliation, la note va de
        {{ lowest }} à {{ highest }}, en plus du forfait.
      </p>
      <p v-if="updatedAt" class="poster-updated-at">
        Dernier relevé le {{ updatedAt }}
      </p>
    </header>

    <div v-if="isLoading" class="poster-state" role="status">
      <span class="poster-loading-mark" aria-hidden="true">✳</span>
      <p>Les frais arrivent, un instant…</p>
    </div>
    <div v-else-if="error || !rows.length" class="poster-state" role="alert">
      <h2>Les frais se font attendre.</h2>
      <p>Impossible de les récupérer. Réessaie dans un instant.</p>
      <button class="poster-button" @click="retry">
        Réessayer <span aria-hidden="true">↻</span>
      </button>
    </div>
    <!-- Les rôles explicites gardent le tableau lisible au lecteur d'écran quand
         le CSS mobile change son affichage. -->
    <table v-else class="poster-fees-table" role="table">
      <caption class="poster-visually-hidden">
        Frais de chaque opérateur, du moins cher au plus cher
      </caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col">Opérateur</th>
          <th
            v-for="field in feeFields"
            :key="field"
            role="columnheader"
            scope="col"
          >
            {{ feeLabels[field] }}
          </th>
          <th role="columnheader" scope="col">Total</th>
          <th role="columnheader" scope="col">Source</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        <tr v-for="row in rows" :key="row.operator" role="row">
          <th role="rowheader" scope="row">
            <span
              class="poster-operator-name"
              :style="{
                '--operator-color': getOperatorBrand(row.operator).color,
              }"
              ><OperatorLogo :name="row.operator" /><span>{{
                row.operator
              }}</span></span
            >
            <small v-if="feeNote(row)" class="poster-fees-warning">{{
              feeNote(row)
            }}</small>
          </th>
          <td
            v-for="field in feeFields"
            :key="field"
            role="cell"
            :data-label="feeLabels[field]"
          >
            <template v-if="row[field]">{{ formatRange(row[field]) }}</template>
            <span v-else class="poster-fees-unknown">Non publié</span>
          </td>
          <td role="cell" class="poster-fees-total">
            <template v-if="row.total"
              ><small v-if="!row.isComplete">au moins </small
              >{{ formatRange(row.total) }}</template
            >
            <span v-else class="poster-fees-unknown">Inconnu</span>
          </td>
          <td role="cell" class="poster-fees-source">
            <a
              v-if="row.sourceUrl"
              :href="row.sourceUrl"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="`Source officielle des frais ${row.operator}`"
              >Source <span aria-hidden="true">↗</span></a
            >
          </td>
        </tr>
      </tbody>
    </table>

    <p class="poster-fees-note">
      Montants pour une commande en ligne, hors remise réservée aux abonnés
      d'une box. Quand il y en a deux, ils dépendent du forfait choisi.
      <NuxtLink to="/" class="poster-text-link"
        >Comparer les forfaits, frais compris</NuxtLink
      >
    </p>
  </div>
</template>
