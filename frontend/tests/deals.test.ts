import assert from "node:assert/strict";
import test from "node:test";
import type { MobilePlan, OperatorSettings } from "../types/deals";
import { AttemptLimiter } from "../utils/attempt-limiter.ts";
import {
  defaultFilters,
  filterAndSortDeals,
  filtersFromQuery,
  filtersToQuery,
  getAnnualCost,
} from "../utils/deals.ts";

let id = 0;
const deal = (operator: string, price: number, overrides: Partial<MobilePlan> = {}): MobilePlan => ({
  id: (id += 1), operator, planName: operator, price, dataGb: 100, network: "SFR", networkGeneration: "5G", dataEuGb: 20,
  simPrice: null, activationPrice: null, cancellationPrice: null, calls: null, sms: null, score: null, url: null, ...overrides,
});
const flagged = (operatorName: string): OperatorSettings => ({
  operatorName, isFairplay: false, simPrice: null, activationPrice: null, cancellationPrice: null,
});
const names = (deals: MobilePlan[]) => deals.map((item) => item.operator);

test("un frais inconnu est estimé, un frais nul reste nul", () => {
  assert.deepEqual(getAnnualCost(10, { simPrice: null, activationPrice: 0, cancellationPrice: null }), {
    total: 135, estimated: ["simPrice", "cancellationPrice"],
  });
});

test("une offre moins chère aux frais inconnus passe devant une offre chère aux frais connus", () => {
  const known = { simPrice: 0, activationPrice: 0, cancellationPrice: 0 };
  assert.deepEqual(names(filterAndSortDeals([deal("Cher", 14.99, known), deal("Lycamobile", 7.99, { dataGb: 200 })], [], { ...defaultFilters(), minimumData: 100 })), ["Lycamobile", "Cher"]);
});

test("une hausse probable n'est pas en tête s'il existe une alternative", () => {
  const deals = [deal("YouPrice", 5.99), deal("B", 9.99), deal("A", 7.99)];
  assert.deepEqual(names(filterAndSortDeals(deals, [flagged("YouPrice")], defaultFilters())), ["A", "YouPrice", "B"]);
  assert.deepEqual(names(filterAndSortDeals([deals[0]], [flagged("YouPrice")], defaultFilters())), ["YouPrice"]);
  assert.deepEqual(names(filterAndSortDeals(deals, [flagged("YouPrice")], { ...defaultFilters(), hideLikelyIncreases: true })), ["A", "B"]);
});

test("les filtres 5G et Europe excluent les offres qui ne correspondent pas", () => {
  const deals = [deal("4G", 5, { networkGeneration: "4G" }), deal("UE inconnue", 6, { dataEuGb: null }), deal("OK", 7)];
  assert.deepEqual(names(filterAndSortDeals(deals, [], { ...defaultFilters(), only5G: true, minimumEuData: 20 })), ["OK"]);
});

test("les filtres survivent à un aller-retour dans l'adresse", () => {
  const filters = { minimumData: 100, networks: ["Orange", "Free"], only5G: true, minimumEuData: 20, hideLikelyIncreases: true };
  const query = filtersToQuery(filters);
  assert.equal(query, "go=100&reseaux=orange,free&5g=1&ue=20&sans-hausse=1");
  assert.deepEqual(filtersFromQuery(Object.fromEntries(new URLSearchParams(query))), filters);
  assert.equal(filtersToQuery(defaultFilters()), "");
  assert.deepEqual(filtersFromQuery({ go: "-5", reseaux: "x", ue: "7", "5g": ["1"] }), defaultFilters());
});

test("l'admin est bloqué après dix échecs, pendant quinze minutes", () => {
  const limiter = new AttemptLimiter();
  for (let attempt = 0; attempt < 9; attempt += 1) limiter.recordFailure("ip", 0);
  assert.equal(limiter.retryAfter("ip", 0), 0);
  limiter.recordFailure("ip", 0);
  assert.equal(limiter.retryAfter("ip", 0), 900);
  assert.equal(limiter.retryAfter("autre", 0), 0);
  assert.equal(limiter.retryAfter("ip", 15 * 60 * 1000), 0);
});
