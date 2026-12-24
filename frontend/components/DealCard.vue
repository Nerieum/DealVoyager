<script setup lang="ts">
import { computed } from "vue";
import OperatorBadge from "./OperatorBadge.vue";
import type { MobilePlan } from "../types/deals";
import {
  ESTIMATED_FEES,
  formatData,
  formatMoney,
  getAnnualCost,
  type FeeField,
} from "../utils/deals";

const props = defineProps<{
  deal: MobilePlan;
  isFairplay: boolean;
  isStarOffer?: boolean;
  simPrice: number | null;
  activationPrice: number | null;
  cancellationPrice: number | null;
}>();
const annualCost = computed(() =>
  getAnnualCost(props.deal.price, {
    simPrice: props.simPrice,
    activationPrice: props.activationPrice,
    cancellationPrice: props.cancellationPrice,
  }),
);
const hasEstimatedFees = computed(() => annualCost.value.estimated.length > 0);
const feeLabels: Record<FeeField, string> = {
  simPrice: "carte SIM",
  activationPrice: "activation",
  cancellationPrice: "résiliation",
};
const estimatedLabel = computed(() =>
  annualCost.value.estimated.map((field) => feeLabels[field]).join(", "),
);
const priceParts = computed(() => props.deal.price.toFixed(2).split("."));
const formatFee = (value: number | null, field: FeeField) =>
  value == null
    ? `Non publié, estimé à ${formatMoney(ESTIMATED_FEES[field])}`
    : formatMoney(value);
</script>

<template>
  <article
    class="poster-ticket"
    :class="{ 'poster-ticket-star': isStarOffer }"
    :aria-labelledby="`offer-${deal.id}`"
  >
    <div class="poster-ticket-main">
      <div v-if="isStarOffer" class="poster-ticket-topline">
        <span class="poster-ranking">En tête du classement</span>
      </div>
      <OperatorBadge
        :name="deal.operator"
        :network="deal.network || 'Non renseigné'"
        :network-generation="deal.networkGeneration || undefined"
      />
      <h3 :id="`offer-${deal.id}`">{{ deal.planName }}</h3>
      <div class="poster-plan-features">
        <span class="poster-data-amount"
          >{{ formatData(deal.dataGb) }}<small>en France</small></span
        >
        <span
          v-if="deal.dataEuGb != null && deal.dataEuGb > 0"
          class="poster-eu-data"
          >{{ formatData(deal.dataEuGb) }}<small>Europe / DOM</small></span
        >
      </div>
      <p v-if="!isFairplay" class="poster-price-warning">
        <span aria-hidden="true">!</span> Augmentation probable
      </p>
    </div>
    <div class="poster-ticket-price">
      <div
        class="poster-monthly-price"
        :aria-label="`${formatMoney(deal.price)} par mois`"
      >
        <span
          >{{ priceParts[0]
          }}<span class="poster-price-decimals"
            >,{{ priceParts[1] }}</span
          ></span
        ><span class="poster-price-unit">€<small>/ mois</small></span>
      </div>
      <p class="poster-annual-price">
        <span>{{
          hasEstimatedFees ? "Estimation sur 12 mois" : "Total sur 12 mois"
        }}</span
        ><strong>{{ formatMoney(annualCost.total) }}</strong>
      </p>
      <p v-if="hasEstimatedFees" class="poster-unknown-fees">
        Frais estimés : {{ estimatedLabel }}.
      </p>
      <p v-else class="poster-known-fees">Carte SIM et frais compris.</p>
      <a
        v-if="deal.url"
        :href="deal.url"
        target="_blank"
        rel="noopener noreferrer"
        class="poster-button poster-offer-link"
        data-umami-event="Voir chez l'opérateur"
        :data-umami-event-operateur="deal.operator"
        >Voir chez l'opérateur <span aria-hidden="true">↗</span></a
      ><span v-else class="poster-link-unavailable"
        >Lien opérateur indisponible</span
      >
    </div>
    <details class="poster-ticket-details">
      <summary>
        Détails du forfait et des frais <span aria-hidden="true">+</span>
      </summary>
      <dl>
        <div v-if="deal.calls">
          <dt>Appels</dt>
          <dd>{{ deal.calls }}</dd>
        </div>
        <div v-if="deal.sms">
          <dt>SMS/MMS</dt>
          <dd>{{ deal.sms }}</dd>
        </div>
        <div>
          <dt>Carte SIM</dt>
          <dd>{{ formatFee(simPrice, "simPrice") }}</dd>
        </div>
        <div>
          <dt>Activation</dt>
          <dd>{{ formatFee(activationPrice, "activationPrice") }}</dd>
        </div>
        <div>
          <dt>Résiliation</dt>
          <dd>{{ formatFee(cancellationPrice, "cancellationPrice") }}</dd>
        </div>
        <div v-if="deal.score != null && deal.score > 0 && deal.dataGb < 9999">
          <dt>Prix par Go</dt>
          <dd>{{ deal.score.toFixed(3).replace(".", ",") }} €/Go</dd>
        </div>
      </dl>
      <p>
        12 × {{ formatMoney(deal.price) }} + carte SIM + activation +
        résiliation.{{
          hasEstimatedFees
            ? " Les frais que l'opérateur ne publie pas sont estimés."
            : ""
        }}
      </p>
    </details>
  </article>
</template>
