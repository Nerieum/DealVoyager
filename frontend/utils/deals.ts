import type { MobilePlan, OperatorSettings } from "../types/deals";

export type FeeField = "simPrice" | "activationPrice" | "cancellationPrice";
export const feeFields: FeeField[] = [
  "simPrice",
  "activationPrice",
  "cancellationPrice",
];

export function getEffectiveFee(
  deal: MobilePlan,
  operators: OperatorSettings[],
  field: FeeField,
): number | null {
  return (
    operators.find((operator) => operator.operatorName === deal.operator)?.[
      field
    ] ??
    deal[field] ??
    null
  );
}

/** Montant retenu quand un opérateur ne publie pas un frais (valeurs courantes du marché). */
export const ESTIMATED_FEES: Record<FeeField, number> = {
  simPrice: 10,
  activationPrice: 0,
  cancellationPrice: 5,
};

export type DealFees = Record<FeeField, number | null>;

export const getDealFees = (
  deal: MobilePlan,
  operators: OperatorSettings[],
): DealFees => ({
  simPrice: getEffectiveFee(deal, operators, "simPrice"),
  activationPrice: getEffectiveFee(deal, operators, "activationPrice"),
  cancellationPrice: getEffectiveFee(deal, operators, "cancellationPrice"),
});

export interface AnnualCost {
  total: number;
  /** Frais inconnus, remplacés par leur estimation. */
  estimated: FeeField[];
}

export function getAnnualCost(
  monthlyPrice: number,
  fees: DealFees,
): AnnualCost {
  return {
    total:
      monthlyPrice * 12 +
      feeFields.reduce(
        (total, field) => total + (fees[field] ?? ESTIMATED_FEES[field]),
        0,
      ),
    estimated: feeFields.filter((field) => fees[field] == null),
  };
}

export interface FeeRange {
  min: number;
  max: number;
}

export interface OperatorFeeRow extends Record<FeeField, FeeRange | null> {
  operator: string;
  /** Somme des frais publiés, `null` s'il n'y en a aucun. */
  total: FeeRange | null;
  /** Faux s'il manque au moins un frais : le total est alors un minimum. */
  isComplete: boolean;
  sourceUrl: string | null;
}

const toRange = (values: number[]): FeeRange | null =>
  values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;

/** Frais réels de chaque opérateur, sans estimation, du moins cher au plus cher. */
export function getOperatorFeeRows(
  deals: MobilePlan[],
  operators: OperatorSettings[],
): OperatorFeeRow[] {
  const names = [...new Set(deals.map((deal) => deal.operator))];
  const rows = names.map((operator): OperatorFeeRow => {
    const plans = deals.filter((deal) => deal.operator === operator);
    const fees = plans.map((deal) =>
      feeFields.map((field) => getEffectiveFee(deal, operators, field)),
    );
    const settings = operators.find((item) => item.operatorName === operator);
    const range = (index: number) =>
      toRange(fees.flatMap((values) => values[index] ?? []));
    return {
      operator,
      simPrice: range(0),
      activationPrice: range(1),
      cancellationPrice: range(2),
      total: toRange(
        fees
          .filter((values) => values.some((value) => value != null))
          .map((values) =>
            values.reduce<number>((total, value) => total + (value ?? 0), 0),
          ),
      ),
      isComplete: fees.every((values) => values.every((value) => value != null)),
      // Un montant saisi dans l'administration ne vient pas de cette source.
      sourceUrl: feeFields.some((field) => settings?.[field] != null)
        ? null
        : (plans.find((deal) => deal.feeSourceUrl)?.feeSourceUrl ?? null),
    };
  });
  return rows.sort(
    (a, b) =>
      Number(b.isComplete) - Number(a.isComplete) ||
      (a.total?.max ?? Infinity) - (b.total?.max ?? Infinity) ||
      a.operator.localeCompare(b.operator, "fr"),
  );
}

export const isFairplayOperator = (
  operatorName: string,
  operators: OperatorSettings[],
) =>
  operators.find((operator) => operator.operatorName === operatorName)
    ?.isFairplay ?? true;

export interface DealFilters {
  minimumData: number;
  networks: string[];
  /** Vide : tous les opérateurs. */
  operators: string[];
  only5G: boolean;
  minimumEuData: number;
  hideLikelyIncreases: boolean;
}

export const allNetworks = ["Orange", "Bouygues", "SFR", "Free"];
/** Au-delà, il ne reste que l'illimité ou presque. */
export const MAX_DATA_SLIDER = 350;
export const euDataSteps = [0, 10, 20, 30];

export const defaultFilters = (): DealFilters => ({
  minimumData: 20,
  networks: [...allNetworks],
  operators: [],
  only5G: false,
  minimumEuData: 0,
  hideLikelyIncreases: false,
});

/** Lit les filtres d'une adresse partagée ; toute valeur inattendue est ignorée. */
export function filtersFromQuery(query: Record<string, unknown>): DealFilters {
  const filters = defaultFilters();
  const minimumData = Number(query.go);
  if (
    typeof query.go === "string" &&
    query.go !== "" &&
    Number.isInteger(minimumData) &&
    minimumData >= 0 &&
    minimumData <= 500
  )
    filters.minimumData = minimumData;
  if (typeof query.reseaux === "string") {
    const requested = query.reseaux.toLowerCase().split(",");
    const networks = allNetworks.filter((network) =>
      requested.includes(network.toLowerCase()),
    );
    if (networks.length) filters.networks = networks;
  }
  if (typeof query.operateurs === "string")
    filters.operators = query.operateurs.split(",").filter(Boolean);
  filters.only5G = query["5g"] === "1";
  if (euDataSteps.includes(Number(query.ue)))
    filters.minimumEuData = Number(query.ue);
  filters.hideLikelyIncreases = query["sans-hausse"] === "1";
  return filters;
}

/** N'écrit que les filtres modifiés, pour garder une adresse courte. */
export function filtersToQuery(filters: DealFilters): string {
  const defaults = defaultFilters();
  const query: string[] = [];
  if (filters.minimumData !== defaults.minimumData)
    query.push(`go=${filters.minimumData}`);
  if (filters.networks.length && filters.networks.length < allNetworks.length)
    query.push(`reseaux=${filters.networks.join(",").toLowerCase()}`);
  if (filters.operators.length)
    query.push(
      `operateurs=${filters.operators.map(encodeURIComponent).join(",")}`,
    );
  if (filters.only5G) query.push("5g=1");
  if (filters.minimumEuData) query.push(`ue=${filters.minimumEuData}`);
  if (filters.hideLikelyIncreases) query.push("sans-hausse=1");
  return query.join("&");
}

export const isOnNetworks = (deal: MobilePlan, networks: string[]) =>
  networks.some((network) =>
    deal.network?.toLowerCase().includes(network.toLowerCase()),
  );

export function filterAndSortDeals(
  deals: MobilePlan[],
  operators: OperatorSettings[],
  filters: DealFilters,
): MobilePlan[] {
  const isFairplay = (deal: MobilePlan) =>
    isFairplayOperator(deal.operator, operators);
  const annualCost = (deal: MobilePlan) =>
    getAnnualCost(deal.price, getDealFees(deal, operators)).total;

  const ranked = deals
    .filter(
      (deal) =>
        deal.dataGb >= filters.minimumData &&
        isOnNetworks(deal, filters.networks) &&
        (!filters.operators.length ||
          filters.operators.includes(deal.operator)) &&
        (!filters.only5G || deal.networkGeneration === "5G") &&
        (deal.dataEuGb ?? 0) >= filters.minimumEuData &&
        (!filters.hideLikelyIncreases || isFairplay(deal)),
    )
    .sort((a, b) => annualCost(a) - annualCost(b) || b.dataGb - a.dataGb);

  // Une offre dont le prix risque d'augmenter n'est jamais recommandée en
  // premier s'il existe une alternative ; sinon elle garde son rang de prix.
  const leader = ranked.findIndex(isFairplay);
  if (leader > 0) ranked.unshift(...ranked.splice(leader, 1));
  return ranked;
}

export const formatMoney = (value: number) =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  }).format(value);

export const formatData = (value: number) =>
  value >= 9999
    ? "Illimité"
    : value < 1
      ? `${Math.round(value * 1000)} Mo`
      : `${value} Go`;
