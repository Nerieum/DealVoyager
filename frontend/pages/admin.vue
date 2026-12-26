<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  LoaderCircle,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
  X,
} from '@lucide/vue'

import { analyzedOperatorNames } from '../utils/operators'

definePageMeta({ middleware: 'auth', layout: 'admin' })

type OutcomeStatus = 'success' | 'partial' | 'failed' | 'blocked'
type ViewName = 'catalogue' | 'execution'
type OperatorFilter = 'all' | 'fairplay' | 'flagged'

interface MobilePlan {
  id: number
  operator: string
  planName: string
  price: number
  dataGb: number
  network: string | null
  networkGeneration: string | null
  dataEuGb: number | null
  simPrice: number | null
  activationPrice: number | null
  cancellationPrice: number | null
  score: number | null
}

interface ScrapeOutcome {
  operator: string
  status: OutcomeStatus
  offers: number
  durationMs: number
  mode: 'http' | 'browser'
  attempts: number
  error?: string
  purgeSkipped?: boolean
  warnings?: string[]
}

interface ScrapeSummary {
  success: boolean
  startedAt: string
  finishedAt: string
  durationMs: number
  outcomes: ScrapeOutcome[]
}

interface Stats {
  totalOffers: number
  isScraping: boolean
  lastUpdate: string | null
  lastScrape: ScrapeSummary | null
}

interface OperatorSettings {
  operatorName: string
  isFairplay: boolean
  simPrice: number | null
  activationPrice: number | null
  cancellationPrice: number | null
}

interface FeeDraft {
  simPrice: string
  activationPrice: string
  cancellationPrice: string
}

const authToken = useState<string | null>('authToken')
const authHeaders = computed(() => authToken.value ? { Authorization: authToken.value } : {})

const { data: stats, error: statsError, refresh: refreshStats } = useFetch<Stats>('/api/v1/scrape', {
  headers: authHeaders,
  default: () => ({ totalOffers: 0, isScraping: false, lastUpdate: null, lastScrape: null }),
  server: false,
  lazy: true,
})
const { data: deals, status: dealsStatus, error: dealsError, refresh: refreshDeals } = useFetch<MobilePlan[]>('/api/v1/deals', {
  default: () => [],
  server: false,
  lazy: true,
})
const { data: operators, refresh: refreshOperators } = useFetch<OperatorSettings[]>('/api/v1/operators', {
  default: () => [],
  server: false,
  lazy: true,
})

const activeView = ref<ViewName>('catalogue')
const operatorFilter = ref<OperatorFilter>('all')
const searchQuery = ref('')
const expandedOperators = ref(new Set<string>())
const editingOperator = ref<string | null>(null)
const feeDrafts = ref<Record<string, FeeDraft>>({})
const savingOperator = ref<string | null>(null)
const togglingOperator = ref<string | null>(null)
const isScrapingAction = ref(false)
const isRefreshing = ref(false)
const isClearingAction = ref(false)
const clearDialog = ref<HTMLDialogElement | null>(null)
const clearConfirmation = ref('')
const notification = ref<{ show: boolean; message: string; type: 'success' | 'error' }>({
  show: false,
  message: '',
  type: 'success',
})

let pollingInterval: ReturnType<typeof setInterval> | null = null
let notificationTimeout: ReturnType<typeof setTimeout> | null = null
const wasScraping = ref(false)

const settingsByOperator = computed(() => new Map(
  (operators.value ?? []).map(operator => [operator.operatorName, operator]),
))

const groupedDeals = computed(() => {
  const groups = new Map<string, MobilePlan[]>()
  for (const deal of deals.value ?? []) {
    const group = groups.get(deal.operator) ?? []
    group.push(deal)
    groups.set(deal.operator, group)
  }
  for (const group of groups.values()) {
    group.sort((left, right) => left.dataGb - right.dataGb || left.price - right.price)
  }
  return groups
})

const visibleOperators = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase('fr')
  return [...groupedDeals.value.entries()]
    .filter(([name]) => {
      const isFairplay = settingsByOperator.value.get(name)?.isFairplay !== false
      if (operatorFilter.value === 'fairplay' && !isFairplay) return false
      if (operatorFilter.value === 'flagged' && isFairplay) return false
      return !query || name.toLocaleLowerCase('fr').includes(query)
    })
    .sort(([left], [right]) => left.localeCompare(right, 'fr'))
})

const { version } = useRuntimeConfig().public
useHead({ title: 'Administration - Deal Voyager' })
const expectedOperators = computed(() => stats.value.lastScrape?.outcomes.length ?? analyzedOperatorNames.length)
const operatorCount = computed(() => groupedDeals.value.size)
const flaggedCount = computed(() => [...groupedDeals.value.keys()].filter(name => !isOperatorFairplay(name)).length)
const averagePrice = computed(() => {
  const catalog = deals.value ?? []
  if (catalog.length === 0) return 0
  return catalog.reduce((sum, deal) => sum + deal.price, 0) / catalog.length
})
const outcomeCounts = computed(() => {
  const counts: Record<OutcomeStatus, number> = { success: 0, partial: 0, failed: 0, blocked: 0 }
  for (const outcome of stats.value.lastScrape?.outcomes ?? []) counts[outcome.status] += 1
  return counts
})
const sortedOutcomes = computed(() => [...(stats.value.lastScrape?.outcomes ?? [])].sort((left, right) => {
  const order: Record<OutcomeStatus, number> = { failed: 0, blocked: 1, partial: 2, success: 3 }
  return order[left.status] - order[right.status] || left.operator.localeCompare(right.operator, 'fr')
}))

const serverStatus = computed(() => {
  if (statsError.value) return 'Serveur injoignable'
  return stats.value.isScraping ? 'Collecte en cours' : 'Service disponible'
})
const emptyCatalogue = computed(() => {
  if (groupedDeals.value.size > 0) return 'Aucun opérateur ne correspond à cette recherche.'
  if (dealsError.value) return 'Le serveur ne répond pas, le catalogue ne peut pas s’afficher.'
  if (dealsStatus.value !== 'success') return 'Chargement du catalogue…'
  return 'Le catalogue est vide. Lance une collecte pour le remplir.'
})

const formattedDate = computed(() => formatDate(stats.value.lastUpdate))
const clearIsConfirmed = computed(() => clearConfirmation.value.trim().toUpperCase() === 'SUPPRIMER')

function isOperatorFairplay(operatorName: string) {
  return settingsByOperator.value.get(operatorName)?.isFairplay !== false
}

function operatorFees(operatorName: string) {
  return settingsByOperator.value.get(operatorName) ?? {
    operatorName,
    isFairplay: true,
    simPrice: null,
    activationPrice: null,
    cancellationPrice: null,
  }
}

const feeLabels = { simPrice: 'SIM', activationPrice: 'Activation', cancellationPrice: 'Résiliation' } as const
type FeeField = keyof typeof feeLabels
const feeFields = Object.keys(feeLabels) as FeeField[]

function scrapedFees(operatorDeals: MobilePlan[], field: FeeField) {
  return [...new Set(operatorDeals.map(deal => deal[field]).filter(value => value != null))].sort((left, right) => left - right)
}

function scrapedFeeLabel(operatorDeals: MobilePlan[], field: FeeField) {
  return scrapedFees(operatorDeals, field).map(formatMoney).join(' ou ') || 'Inconnu'
}

/** Un frais saisi à la main remplace la valeur lue : on signale quand les deux divergent. */
function feeConflicts(operatorName: string, operatorDeals: MobilePlan[]) {
  const settings = operatorFees(operatorName)
  return feeFields.flatMap((field) => {
    const manual = settings[field]
    const scraped = scrapedFees(operatorDeals, field)
    if (manual == null || scraped.length === 0 || scraped.includes(manual)) return []
    return [`${feeLabels[field]} : ${formatMoney(manual)} saisi ici, ${scraped.map(formatMoney).join(' ou ')} chez l’opérateur`]
  })
}

function toggleOperator(operatorName: string) {
  const next = new Set(expandedOperators.value)
  next.has(operatorName) ? next.delete(operatorName) : next.add(operatorName)
  expandedOperators.value = next
}

function formatDate(value: string | null | undefined) {
  if (!value) return 'Aucune donnée'
  return new Date(value).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
}

function formatDuration(milliseconds: number) {
  if (milliseconds < 1000) return `${milliseconds} ms`
  const seconds = Math.round(milliseconds / 1000)
  if (seconds < 60) return `${seconds} s`
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`
}

function formatData(dataGb: number) {
  if (dataGb >= 9999) return 'Illimité'
  return dataGb < 1 ? `${Math.round(dataGb * 1000)} Mo` : `${dataGb} Go`
}

function formatMoney(value: number | null | undefined) {
  return value == null ? 'Inconnu' : `${value.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })} €`
}

function statusLabel(status: OutcomeStatus) {
  return { success: 'Réussi', partial: 'Partiel', failed: 'Échec', blocked: 'Bloqué' }[status]
}

function showNotification(message: string, type: 'success' | 'error' = 'success') {
  if (notificationTimeout) clearTimeout(notificationTimeout)
  notification.value = { show: true, message, type }
  notificationTimeout = setTimeout(() => { notification.value.show = false }, 5000)
}

async function refreshAll(silent = false) {
  if (!silent) isRefreshing.value = true
  try {
    await Promise.all([refreshStats(), refreshDeals(), refreshOperators()])
    // useFetch range l’erreur au lieu de la lever.
    if (!silent && (statsError.value || dealsError.value)) showNotification('Le serveur ne répond pas, les données n’ont pas été actualisées.', 'error')
  } finally {
    isRefreshing.value = false
  }
}

async function triggerScrape() {
  if (isScrapingAction.value || stats.value.isScraping) return
  isScrapingAction.value = true
  try {
    const response = await $fetch<{ message: string }>('/api/v1/scrape', {
      method: 'POST',
      headers: authHeaders.value,
    })
    showNotification(response.message)
    await refreshStats()
  } catch {
    showNotification('Le lancement de la collecte a échoué.', 'error')
  } finally {
    isScrapingAction.value = false
  }
}

async function toggleFairplay(operatorName: string) {
  if (togglingOperator.value) return
  togglingOperator.value = operatorName
  const isFairplay = !isOperatorFairplay(operatorName)
  try {
    await $fetch(`/api/v1/operators/${encodeURIComponent(operatorName)}/fairplay`, {
      method: 'PUT',
      headers: authHeaders.value,
      body: { isFairplay },
    })
    await refreshOperators()
    showNotification(`${operatorName} ${isFairplay ? 'est de nouveau fairplay' : 'est signalé'}.`)
  } catch {
    showNotification(`Le statut de ${operatorName} n’a pas été modifié.`, 'error')
  } finally {
    togglingOperator.value = null
  }
}

function startEditFees(operatorName: string) {
  const settings = operatorFees(operatorName)
  feeDrafts.value[operatorName] = {
    simPrice: settings.simPrice?.toString() ?? '',
    activationPrice: settings.activationPrice?.toString() ?? '',
    cancellationPrice: settings.cancellationPrice?.toString() ?? '',
  }
  editingOperator.value = operatorName
}

function cancelEditFees() {
  editingOperator.value = null
}

function parseFee(value: string) {
  if (value.trim() === '') return null
  const parsed = Number.parseFloat(value.replace(',', '.'))
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

async function saveFees(operatorName: string) {
  const draft = feeDrafts.value[operatorName]
  if (!draft || savingOperator.value) return
  if (Object.values(draft).some(value => value.trim() !== '' && parseFee(value) === null)) {
    showNotification('Un frais doit être un nombre positif, ou rester vide.', 'error')
    return
  }
  savingOperator.value = operatorName
  try {
    await $fetch(`/api/v1/operators/${encodeURIComponent(operatorName)}/simprice`, {
      method: 'PUT',
      headers: authHeaders.value,
      body: {
        simPrice: parseFee(draft.simPrice),
        activationPrice: parseFee(draft.activationPrice),
        cancellationPrice: parseFee(draft.cancellationPrice),
      },
    })
    await refreshOperators()
    editingOperator.value = null
    showNotification(`Les frais de ${operatorName} sont enregistrés.`)
  } catch {
    showNotification(`Les frais de ${operatorName} n’ont pas été enregistrés.`, 'error')
  } finally {
    savingOperator.value = null
  }
}

function openClearDialog() {
  clearConfirmation.value = ''
  clearDialog.value?.showModal()
}

function closeClearDialog() {
  if (!isClearingAction.value) clearDialog.value?.close()
}

async function clearDatabase() {
  if (!clearIsConfirmed.value || isClearingAction.value) return
  isClearingAction.value = true
  try {
    await $fetch('/api/v1/clear', { method: 'DELETE', headers: authHeaders.value })
    await refreshAll(true)
    clearDialog.value?.close()
    showNotification('Le catalogue a été vidé.')
  } catch {
    showNotification('La suppression du catalogue a échoué.', 'error')
  } finally {
    isClearingAction.value = false
  }
}

watch(() => stats.value.isScraping, async (isScraping) => {
  if (wasScraping.value && !isScraping) {
    await refreshAll(true)
    showNotification('Collecte terminée, le catalogue est à jour.')
  }
  wasScraping.value = isScraping
})

onMounted(() => {
  pollingInterval = setInterval(async () => {
    await refreshStats()
    if (stats.value.isScraping) await refreshDeals()
  }, 5000)
})

onUnmounted(() => {
  if (pollingInterval) clearInterval(pollingInterval)
  if (notificationTimeout) clearTimeout(notificationTimeout)
})
</script>

<template>
  <div>
    <header class="admin-header">
      <div class="poster-shell">
        <NuxtLink to="/" class="admin-back"><ArrowLeft aria-hidden="true" />Le site</NuxtLink>
        <h1>Administration</h1>
        <span class="admin-version">Version {{ version }}</span>
        <span class="admin-status"><LoaderCircle v-if="stats.isScraping" class="admin-spin" aria-hidden="true" /><AlertTriangle v-else-if="statsError" aria-hidden="true" />{{ serverStatus }}</span>
        <DarkModeSwitch />
      </div>
    </header>

    <div class="poster-shell">
      <dl class="admin-figures">
        <div><dt>Offres publiées</dt><dd>{{ stats.totalOffers }}</dd></div>
        <div><dt>Opérateurs publiés</dt><dd>{{ operatorCount }} <small>sur {{ expectedOperators }}</small></dd></div>
        <div><dt>Prix moyen par mois</dt><dd>{{ formatMoney(averagePrice) }}</dd></div>
        <div><dt>Dernière mise à jour</dt><dd class="admin-figure-date">{{ formattedDate }}</dd></div>
      </dl>
    </div>

    <div class="poster-paper">
      <div class="poster-shell">
        <section class="admin-collector" aria-labelledby="collector-title">
          <div>
            <h2 id="collector-title">{{ stats.isScraping ? 'Collecte en cours' : 'Collecte en veille' }}</h2>
            <p>{{ stats.isScraping ? 'Le catalogue se met à jour au fur et à mesure.' : 'Elle se lance toute seule à chaque heure pile.' }}</p>
          </div>
          <div class="admin-actions">
            <button type="button" class="poster-button" :disabled="stats.isScraping || isScrapingAction" @click="triggerScrape">
              <LoaderCircle v-if="stats.isScraping || isScrapingAction" class="admin-spin" aria-hidden="true" /><Play v-else aria-hidden="true" />Lancer la collecte
            </button>
            <button type="button" class="admin-link" :disabled="isRefreshing" @click="refreshAll()"><RefreshCw :class="{ 'admin-spin': isRefreshing }" aria-hidden="true" />Actualiser</button>
            <button type="button" class="admin-link" @click="openClearDialog"><Trash2 aria-hidden="true" />Vider le catalogue</button>
          </div>
        </section>

        <div class="admin-views" role="group" aria-label="Choisir une vue">
          <button type="button" :aria-pressed="activeView === 'catalogue'" @click="activeView = 'catalogue'">Catalogue</button>
          <button type="button" :aria-pressed="activeView === 'execution'" @click="activeView = 'execution'">Dernière exécution</button>
        </div>

        <section v-if="activeView === 'catalogue'" aria-label="Catalogue">
          <div class="admin-toolbar">
            <input v-model="searchQuery" class="admin-input" type="search" placeholder="Rechercher un opérateur" aria-label="Rechercher un opérateur" />
            <div class="admin-filters" role="group" aria-label="Filtrer les opérateurs">
              <button v-for="[value, label] in ([['all', 'Tous'], ['fairplay', 'Fairplay'], ['flagged', `Signalés (${flaggedCount})`]] as const)" :key="value" type="button" :aria-pressed="operatorFilter === value" @click="operatorFilter = value">{{ label }}</button>
            </div>
          </div>

          <p v-if="visibleOperators.length === 0" class="admin-empty">{{ emptyCatalogue }}</p>

          <ul class="admin-operators">
            <li v-for="[operatorName, operatorDeals] in visibleOperators" :key="operatorName" class="admin-operator">
              <div class="admin-operator-row">
                <h3>
                  <button type="button" :aria-expanded="expandedOperators.has(operatorName)" @click="toggleOperator(operatorName)">
                    <ChevronDown class="admin-chevron" aria-hidden="true" />
                    <OperatorLogo :name="operatorName" />
                    <span>{{ operatorName }}<small>{{ operatorDeals.length }} {{ operatorDeals.length > 1 ? 'offres' : 'offre' }}, dont {{ operatorDeals.filter(deal => deal.networkGeneration === '5G').length }} en 5G</small></span>
                  </button>
                </h3>

                <form v-if="editingOperator === operatorName" class="admin-fees admin-fees-form" @submit.prevent="saveFees(operatorName)">
                  <label v-for="field in feeFields" :key="field">{{ feeLabels[field] }}<input v-model="feeDrafts[operatorName][field]" class="admin-input" inputmode="decimal" :placeholder="scrapedFeeLabel(operatorDeals, field)" /></label>
                  <p>En euros. Laisse vide pour garder la valeur lue chez l’opérateur.</p>
                  <button type="submit" class="poster-button" :disabled="savingOperator === operatorName">Enregistrer</button>
                  <button type="button" class="admin-link" @click="cancelEditFees">Annuler</button>
                </form>
                <template v-else>
                  <dl class="admin-fees">
                    <div v-for="field in feeFields" :key="field">
                      <dt>{{ feeLabels[field] }}</dt>
                      <dd v-if="operatorFees(operatorName)[field] != null">{{ formatMoney(operatorFees(operatorName)[field]) }} <small>saisi</small></dd>
                      <dd v-else>{{ scrapedFeeLabel(operatorDeals, field) }}</dd>
                    </div>
                  </dl>
                  <div class="admin-operator-actions">
                    <button type="button" class="admin-link" :aria-label="`Modifier les frais de ${operatorName}`" @click="startEditFees(operatorName)"><Pencil aria-hidden="true" />Frais</button>
                    <button type="button" role="switch" class="admin-fairplay" :aria-checked="isOperatorFairplay(operatorName)" :aria-label="`${operatorName} est fairplay`" :disabled="togglingOperator === operatorName" title="Un opérateur signalé porte la mention « Augmentation probable » sur le site" @click="toggleFairplay(operatorName)">
                      <LoaderCircle v-if="togglingOperator === operatorName" class="admin-spin" aria-hidden="true" /><Check v-else-if="isOperatorFairplay(operatorName)" aria-hidden="true" /><AlertTriangle v-else aria-hidden="true" />{{ isOperatorFairplay(operatorName) ? 'Fairplay' : 'Signalé' }}
                    </button>
                  </div>
                </template>
              </div>
              <p v-for="conflict in feeConflicts(operatorName, operatorDeals)" :key="conflict" class="admin-warning"><AlertTriangle aria-hidden="true" />{{ conflict }}</p>

              <table v-if="expandedOperators.has(operatorName)" class="admin-plans">
                <thead><tr><th scope="col">Forfait</th><th scope="col">Réseau</th><th scope="col">Data</th><th scope="col">Europe</th><th scope="col">SIM</th><th scope="col">Prix au Go</th><th scope="col">Prix par mois</th></tr></thead>
                <tbody>
                  <tr v-for="deal in operatorDeals" :key="deal.id">
                    <th scope="row">{{ deal.planName }}</th>
                    <td data-label="Réseau">{{ deal.network || 'Inconnu' }} {{ deal.networkGeneration }}</td>
                    <td data-label="Data">{{ formatData(deal.dataGb) }}</td>
                    <td data-label="Europe">{{ deal.dataEuGb != null ? formatData(deal.dataEuGb) : 'Inconnu' }}</td>
                    <td data-label="SIM">{{ formatMoney(deal.simPrice) }}</td>
                    <td data-label="Prix au Go">{{ deal.score != null ? `${deal.score.toLocaleString('fr-FR', { maximumFractionDigits: 3 })} €` : 'Inconnu' }}</td>
                    <td data-label="Prix par mois"><strong>{{ formatMoney(deal.price) }}</strong></td>
                  </tr>
                </tbody>
              </table>
            </li>
          </ul>
        </section>

        <section v-else aria-label="Dernière exécution">
          <p v-if="!stats.lastScrape" class="admin-empty">Aucune collecte depuis le démarrage du serveur.</p>
          <template v-else>
            <div class="admin-run">
              <p>Terminée le {{ formatDate(stats.lastScrape.finishedAt) }}, en {{ formatDuration(stats.lastScrape.durationMs) }}.</p>
              <dl>
                <div><dt>Réussis</dt><dd>{{ outcomeCounts.success }}</dd></div>
                <div><dt>Partiels</dt><dd>{{ outcomeCounts.partial }}</dd></div>
                <div><dt>Bloqués</dt><dd>{{ outcomeCounts.blocked }}</dd></div>
                <div><dt>Échecs</dt><dd>{{ outcomeCounts.failed }}</dd></div>
              </dl>
            </div>
            <table class="admin-plans admin-outcomes">
              <thead><tr><th scope="col">Opérateur</th><th scope="col">Résultat</th><th scope="col">Offres</th><th scope="col">Lecture</th><th scope="col">Tentatives</th><th scope="col">Durée</th></tr></thead>
              <tbody>
                <tr v-for="outcome in sortedOutcomes" :key="outcome.operator">
                  <th scope="row">{{ outcome.operator }}<small v-if="outcome.error">{{ outcome.error }}</small><small v-for="warning in outcome.warnings" :key="warning">{{ warning }}</small></th>
                  <td data-label="Résultat"><span class="admin-outcome" :data-status="outcome.status"><Check v-if="outcome.status === 'success'" aria-hidden="true" /><AlertTriangle v-else aria-hidden="true" />{{ statusLabel(outcome.status) }}</span></td>
                  <td data-label="Offres">{{ outcome.offers }}</td>
                  <td data-label="Lecture">{{ outcome.mode === 'browser' ? 'Navigateur' : 'HTTP' }}</td>
                  <td data-label="Tentatives">{{ outcome.attempts }}</td>
                  <td data-label="Durée">{{ formatDuration(outcome.durationMs) }}</td>
                </tr>
              </tbody>
            </table>
          </template>
        </section>
      </div>
    </div>

    <dialog ref="clearDialog" class="admin-dialog" aria-labelledby="clear-title" @cancel="isClearingAction && $event.preventDefault()">
      <form @submit.prevent="clearDatabase">
        <h2 id="clear-title">Vider le catalogue</h2>
        <p>Les {{ stats.totalOffers }} offres disparaîtront du site jusqu’à la prochaine collecte.</p>
        <label for="clear-confirmation">Écris SUPPRIMER pour confirmer</label>
        <input id="clear-confirmation" v-model="clearConfirmation" class="admin-input" autocomplete="off" />
        <div class="admin-actions">
          <button type="submit" class="poster-button" :disabled="!clearIsConfirmed || isClearingAction"><LoaderCircle v-if="isClearingAction" class="admin-spin" aria-hidden="true" />Vider le catalogue</button>
          <button type="button" class="admin-link" @click="closeClearDialog">Annuler</button>
        </div>
      </form>
    </dialog>

    <div class="admin-notification" role="status">
      <p v-if="notification.show" :data-type="notification.type">
        <AlertTriangle v-if="notification.type === 'error'" aria-hidden="true" /><Check v-else aria-hidden="true" />
        <span>{{ notification.message }}</span>
        <button type="button" aria-label="Fermer" @click="notification.show = false"><X aria-hidden="true" /></button>
      </p>
    </div>
  </div>
</template>
