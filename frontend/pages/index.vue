<script setup lang="ts">
import { computed, ref, watch } from "vue";
import HeroSection from "../components/HeroSection.vue";
import NetworkFilter from "../components/NetworkFilter.vue";
import DealCard from "../components/DealCard.vue";
import OperatorFilter from "../components/OperatorFilter.vue";
import type { MobilePlan, OperatorSettings, DealStats } from "../types/deals";
import {
  defaultFilters,
  filterAndSortDeals,
  filtersFromQuery,
  filtersToQuery,
  formatData,
  formatMoney,
  getAnnualCost,
  getDealFees,
  isFairplayOperator,
  isOnNetworks,
} from "../utils/deals";
import { miniOperatorNames } from "../utils/operators";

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
// Un opérateur inconnu dans une adresse partagée ne doit pas vider la page.
filters.value.operators = filters.value.operators.filter((name) =>
  miniOperatorNames.includes(name),
);
const visibleDeals = 4;
const showAllDeals = ref(false);
const filteredDeals = computed(() =>
  filterAndSortDeals(deals.value, operators.value, filters.value),
);
const starOffer = computed(() => filteredDeals.value[0]);
const visibleOffers = computed(() =>
  showAllDeals.value
    ? filteredDeals.value
    : filteredDeals.value.slice(0, visibleDeals),
);
// Seulement les mini-opérateurs qui ont une offre sur les réseaux choisis ; la
// liste complète sert d'attente pendant le chargement.
const miniOperators = computed(() => {
  const names = deals.value.length
    ? new Set(
        deals.value
          .filter((deal) => isOnNetworks(deal, filters.value.networks))
          .map((deal) => deal.operator),
      )
    : new Set(miniOperatorNames);
  return [...names]
    .filter((name) => name !== "Free Mobile")
    .sort((a, b) => a.localeCompare(b, "fr"));
});
// Un opérateur qui n'est plus proposé ne doit pas continuer à filtrer en secret.
watch(miniOperators, (names) => {
  if (filters.value.operators.some((name) => !names.includes(name)))
    filters.value.operators = filters.value.operators.filter((name) =>
      names.includes(name),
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
const fees = (deal: MobilePlan) => getDealFees(deal, operators.value);
const bestCost = computed(() =>
  starOffer.value
    ? getAnnualCost(starOffer.value.price, fees(starOffer.value)).total
    : 0,
);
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
  <div>
    <HeroSection v-model="filters.minimumData" />
    <div class="poster-paper">
    <section
      id="comparer"
      class="poster-shell poster-comparator-layout"
      aria-label="Comparer les forfaits mobiles"
    >
      <div id="filtres" class="poster-controls">
        <NetworkFilter
          v-model:networks="filters.networks"
          v-model:only5-g="filters.only5G"
          v-model:minimum-eu-data="filters.minimumEuData"
          v-model:hide-likely-increases="filters.hideLikelyIncreases"
        />
        <OperatorFilter v-model="filters.operators" :operators="miniOperators" />
      </div>
      <section
        class="poster-results"
        aria-labelledby="results-title"
        :aria-busy="isLoading"
      >
        <h2 id="results-title" class="sr-only">Les forfaits mobiles</h2>
        <div v-if="isLoading" class="poster-state" role="status">
          <h3>On fait les comptes.</h3>
          <p>Les offres arrivent, un instant…</p>
        </div>
        <div v-else-if="dealError" class="poster-state" role="alert">
          <h3>Les offres se font attendre.</h3>
          <p>Impossible de récupérer les forfaits. Réessaie dans un instant.</p>
          <button class="poster-button" @click="retryDeals">
            Réessayer
          </button>
        </div>
        <template v-else>
          <p v-if="operatorError" class="poster-service-notice" role="status">
            Les réglages des opérateurs sont indisponibles. Les frais affichés
            proviennent des offres collectées.
          </p>
          <template v-if="starOffer">
            <ol id="offers" class="poster-offers">
              <li v-for="(deal, index) in visibleOffers" :key="deal.id">
                <DealCard
                  :deal="deal"
                  :is-fairplay="isFairplay(deal.operator)"
                  :is-star-offer="index === 0"
                  :best-cost="bestCost"
                  v-bind="fees(deal)"
                />
              </li>
            </ol>
            <div class="poster-offers-end">
              <button
                v-if="filteredDeals.length > visibleDeals"
                class="poster-button"
                :aria-expanded="showAllDeals"
                aria-controls="offers"
                @click="showAllDeals = !showAllDeals"
              >
                {{
                  showAllDeals
                    ? "Réduire la liste"
                    : `Voir les autres forfaits (${filteredDeals.length - visibleDeals})`
                }}
              </button>
              <p v-if="updatedAt">Prix relevés le {{ updatedAt }}</p>
            </div>
          </template>
          <div v-else class="poster-state">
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
              Réinitialiser mes critères</button
            ><button v-else class="poster-button" @click="retryDeals">
              Actualiser les offres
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
          <h2 id="method-title">Le prix, frais compris</h2>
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
              Les alertes dans ton Discord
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
              >Inviter le bot</a
            >
            <p v-else class="poster-discord-unavailable">
              L'invitation du bot est indisponible.
            </p>
          </div>
          <!-- Même format que formatChange() dans le bot. -->
          <figure v-if="starOffer" class="poster-discord-message">
            <figcaption>Exemple d'alerte</figcaption>
            <strong>Un forfait a bougé</strong>
            <p>
              🆕 <span>{{ starOffer.planName }}</span> chez
              <b>{{ starOffer.operator }}</b> :
              <b>{{ formatMoney(starOffer.price) }}/mois</b>,
              {{ formatData(starOffer.dataGb) }}, {{ starOffer.network }}
              {{ starOffer.networkGeneration }}
            </p>
          </figure>
        </div>
      </section>
    </div>
    </div>
  </div>
</template>
