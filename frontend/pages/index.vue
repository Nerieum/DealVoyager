<script setup lang="ts">
import { computed, ref, watch } from "vue";
import DataSlider from "../components/DataSlider.vue";
import DealCard from "../components/DealCard.vue";
import OperatorRoster from "../components/OperatorRoster.vue";
import type { MobilePlan, OperatorSettings, DealStats } from "../types/deals";
import {
  defaultFilters,
  filterAndSortDeals,
  filtersFromQuery,
  filtersToQuery,
  getEffectiveFee,
  isFairplayOperator,
} from "../utils/deals";
import { analyzedOperatorNames } from "../utils/operators";

const [dealRequest, operatorRequest] = await Promise.all([
  useFetch<MobilePlan[]>("/api/v1/deals", {
    default: () => [],
    lazy: true,
    timeout: 10000,
  }),
  useFetch<OperatorSettings[]>("/api/v1/operators", {
    default: () => [],
    lazy: true,
    timeout: 10000,
  }),
]);
const { data: deals, status: dealStatus, error: dealError } = dealRequest;
const {
  data: operators,
  error: operatorError,
  status: operatorStatus,
} = operatorRequest;
const isLoading = computed(
  () =>
    ["idle", "pending"].includes(dealStatus.value) ||
    ["idle", "pending"].includes(operatorStatus.value),
);
const { data: stats } = useFetch<DealStats>("/api/v1/stats", {
  server: false,
  lazy: true,
  timeout: 10000,
});
const filters = ref(filtersFromQuery(useRoute().query));
const showAllDeals = ref(false);
const filteredDeals = computed(() =>
  filterAndSortDeals(deals.value, operators.value, filters.value),
);
const starOffer = computed(() => filteredDeals.value[0]);
const otherOffers = computed(() =>
  showAllDeals.value
    ? filteredDeals.value.slice(1)
    : filteredDeals.value.slice(1, 4),
);
// Seulement les opérateurs qui ont des offres à jour ; la liste complète sert
// d'attente pendant le chargement.
const analyzedOperators = computed(() => {
  const names = [...new Set(deals.value.map((deal) => deal.operator))];
  return (names.length ? names : [...analyzedOperatorNames]).sort((a, b) =>
    a.localeCompare(b, "fr"),
  );
});
const isFairplay = (operator: string) =>
  isFairplayOperator(operator, operators.value);
const updatedAt = computed(() =>
  stats.value?.lastUpdate
    ? new Date(stats.value.lastUpdate).toLocaleString("fr-FR", {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "Europe/Paris",
      })
    : null,
);
const fee = (
  deal: MobilePlan,
  field: "simPrice" | "activationPrice" | "cancellationPrice",
) => getEffectiveFee(deal, operators.value, field);
watch(
  filters,
  (value) => {
    showAllDeals.value = false;
    // Sans passer par le routeur, qui ferait défiler la page à chaque réglage.
    const query = filtersToQuery(value);
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
    );
  },
  { deep: true },
);
async function retryDeals() {
  await Promise.all([dealRequest.refresh(), operatorRequest.refresh()]);
}
function resetFilters() {
  filters.value = defaultFilters();
}
const config = useRuntimeConfig();
const discordInviteUrl = computed(() =>
  config.public.discordClientId
    ? `https://discord.com/oauth2/authorize?client_id=${config.public.discordClientId}&scope=${encodeURIComponent("bot applications.commands")}&permissions=19456`
    : null,
);
</script>

<template>
  <div class="poster-home">
    <section
      id="comparer"
      class="poster-shell poster-comparator-layout"
      aria-label="Comparer les forfaits mobiles"
    >
      <div class="poster-controls">
        <DataSlider
          v-model="filters.minimumData"
          v-model:networks="filters.networks"
          v-model:only5-g="filters.only5G"
          v-model:minimum-eu-data="filters.minimumEuData"
          v-model:hide-likely-increases="filters.hideLikelyIncreases"
        />
        <OperatorRoster :operators="analyzedOperators" />
      </div>
      <section
        class="poster-results"
        aria-labelledby="results-title"
        :aria-busy="isLoading"
      >
        <div class="poster-section-heading">
          <div class="poster-results-heading">
            <h2 id="results-title">Les forfaits mobiles</h2>
            <p v-if="updatedAt" class="poster-updated-at">
              Prix relevés le {{ updatedAt }}
            </p>
          </div>
        </div>
        <div v-if="isLoading" class="poster-state" role="status">
          <span class="poster-loading-mark" aria-hidden="true">✳</span>
          <h3>On fait les comptes.</h3>
          <p>Les offres arrivent, un instant…</p>
        </div>
        <div v-else-if="dealError" class="poster-state" role="alert">
          <span class="poster-eyebrow">PETIT CONTRETEMPS</span>
          <h3>Les offres se font attendre.</h3>
          <p>Impossible de récupérer les forfaits. Réessaie dans un instant.</p>
          <button class="poster-button" @click="retryDeals">
            Réessayer <span aria-hidden="true">↻</span>
          </button>
        </div>
        <template v-else>
          <p v-if="operatorError" class="poster-service-notice" role="status">
            Les réglages des opérateurs sont indisponibles. Les frais affichés
            proviennent des offres collectées.
          </p>
          <template v-if="starOffer">
            <DealCard
              :deal="starOffer"
              :is-fairplay="isFairplay(starOffer.operator)"
              is-star-offer
              :sim-price="fee(starOffer, 'simPrice')"
              :activation-price="fee(starOffer, 'activationPrice')"
              :cancellation-price="fee(starOffer, 'cancellationPrice')"
            />
            <div v-if="otherOffers.length" class="poster-alternatives">
              <div class="poster-alternatives-heading">
                <h3>À comparer aussi</h3>
              </div>
              <div id="other-offers" class="poster-alternatives-grid">
                <DealCard
                  v-for="deal in otherOffers"
                  :key="deal.id"
                  :deal="deal"
                  :is-fairplay="isFairplay(deal.operator)"
                  :sim-price="fee(deal, 'simPrice')"
                  :activation-price="fee(deal, 'activationPrice')"
                  :cancellation-price="fee(deal, 'cancellationPrice')"
                />
              </div>
              <div v-if="filteredDeals.length > 4" class="poster-more-offers">
                <button
                  class="poster-button poster-button-outline"
                  :aria-expanded="showAllDeals"
                  aria-controls="other-offers"
                  @click="showAllDeals = !showAllDeals"
                >
                  {{
                    showAllDeals
                      ? "Réduire la liste"
                      : "Voir les autres forfaits"
                  }}<span aria-hidden="true">{{
                    showAllDeals ? "↑" : "↓"
                  }}</span>
                </button>
              </div>
            </div>
          </template>
          <div v-else class="poster-state">
            <span class="poster-eyebrow">AUCUNE CORRESPONDANCE</span>
            <h3>
              {{
                deals.length
                  ? "Pas encore la bonne pioche."
                  : "La table est encore vide."
              }}
            </h3>
            <p>
              {{
                deals.length
                  ? "Essaie un autre volume de données ou retire un filtre."
                  : "Aucun forfait disponible pour le moment. Reviens un peu plus tard."
              }}
            </p>
            <button
              v-if="deals.length"
              class="poster-button"
              @click="resetFilters"
            >
              Réinitialiser mes critères
              <span aria-hidden="true">↻</span></button
            ><button v-else class="poster-button" @click="retryDeals">
              Actualiser les offres <span aria-hidden="true">↻</span>
            </button>
          </div>
        </template>
      </section>
    </section>

    <div class="poster-shell poster-bottom-grid">
      <section
        id="methode"
        class="poster-method"
        aria-labelledby="method-title"
      >
        <div class="poster-method-intro">
          <h2 id="method-title">Le prix,<br />frais compris.</h2>
          <p class="poster-method-independence">Aucun lien affilié.</p>
        </div>
        <div class="poster-method-content">
          <p class="poster-method-equation">
            12 mois de forfait<span
              >+ carte SIM + activation + résiliation</span
            >
          </p>
          <p>
            On additionne les frais au prix du forfait. Quand un opérateur ne
            les publie pas, on les estime : 10 € pour la carte SIM, 0 € pour
            l'activation, 5 € pour la résiliation. La carte de l'offre indique
            toujours ce qui est estimé.
          </p>
          <p>
            <NuxtLink to="/frais" class="poster-text-link"
              >Voir les frais de chaque opérateur</NuxtLink
            >
          </p>
          <details class="poster-method-details">
            <summary>
              Comment sont classées les offres ?
              <span aria-hidden="true">+</span>
            </summary>
            <p>
              De la moins chère à la plus chère sur 12 mois. À coût égal, celle
              qui offre le plus de données passe devant.
            </p>
            <p>
              Une alerte signale les opérateurs privés du label Fairplay pour
              leurs pratiques d'augmentation tarifaire. Leurs offres ne sont
              jamais placées en tête s'il existe une alternative.
            </p>
          </details>
          <p class="poster-method-note">
            Vérifie les conditions chez l'opérateur avant de souscrire.
          </p>
        </div>
      </section>

      <section
        id="discord"
        class="poster-discord"
        aria-labelledby="discord-title"
      >
        <div class="poster-discord-inner">
          <div class="poster-discord-copy">
            <h2 id="discord-title">
              Les alertes,<br /><span>dans ton Discord.</span>
            </h2>
            <p>
              Baisses de prix, nouveaux forfaits : le bot publie les alertes
              directement dans ton salon Discord.
            </p>
            <a
              v-if="discordInviteUrl"
              :href="discordInviteUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="poster-button"
              >Inviter le bot <span aria-hidden="true">↗</span></a
            >
            <p v-else class="poster-discord-unavailable">
              L'invitation du bot est indisponible.
            </p>
          </div>
          <img
            class="poster-discord-image"
            src="/images/discord.png"
            width="800"
            height="450"
            loading="lazy"
            alt="Exemple d'alerte du bot Discord Deal Voyager : opérateur, données et prix du forfait"
          />
        </div>
      </section>
    </div>
  </div>
</template>
