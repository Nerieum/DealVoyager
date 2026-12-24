/**
 * Garde-fous entre la collecte et la base : une lecture isolée et douteuse ne
 * doit ni changer le classement, ni déclencher d'alerte Discord.
 */
export const CONFIRMATIONS_REQUIRED = 3;
export const MAX_PRICE_CHANGE = 0.4;
/** Au-delà, une offre qui n'est plus revue disparaît du site. */
export const STALE_AFTER_MS = 6 * 60 * 60 * 1000;
export const DELETE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

const CONFIRMED_FIELDS = ['simPrice', 'activationPrice', 'cancellationPrice', 'dataEuGb', 'networkGeneration'] as const;

type FieldValue = number | string | null;
export type PendingChanges = Record<string, { value: FieldValue; count: number }>;

export interface StabilizableValues {
  price: number;
  simPrice: number | null;
  activationPrice: number | null;
  cancellationPrice: number | null;
  dataEuGb: number | null;
  networkGeneration: string | null;
}

export interface StabilizedPlan<T> {
  values: T;
  pending: PendingChanges;
  warnings: string[];
}

export function stabilizePlan<T extends StabilizableValues>(
  existing: StabilizableValues,
  incoming: T,
  previousPending: PendingChanges,
): StabilizedPlan<T> {
  const values = { ...incoming };
  const pending: PendingChanges = {};
  const warnings: string[] = [];

  const isConfirmed = (field: string, value: FieldValue) => {
    const previous = previousPending[field];
    const count = previous && previous.value === value ? previous.count + 1 : 1;
    if (count >= CONFIRMATIONS_REQUIRED) return true;
    pending[field] = { value, count };
    return false;
  };

  if (Math.abs(incoming.price - existing.price) / existing.price > MAX_PRICE_CHANGE && !isConfirmed('price', incoming.price)) {
    values.price = existing.price;
    warnings.push(`prix ${existing.price} € → ${incoming.price} € en attente de confirmation`);
  }

  for (const field of CONFIRMED_FIELDS) {
    const before = existing[field];
    const after = incoming[field];
    if (after === before) continue;
    // Une valeur absente est une lecture ratée, pas une information.
    if (after == null || !isConfirmed(field, after)) Object.assign(values, { [field]: before });
  }

  return { values, pending, warnings };
}

/** Lit la colonne JSON sans faire confiance à son contenu. */
export function readPending(value: unknown): PendingChanges {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, change]) =>
    !!change && typeof change === 'object' && Number.isInteger((change as { count?: unknown }).count),
  )) as PendingChanges;
}

/**
 * Seuil de fraîcheur, calculé depuis la dernière offre vue : une panne complète
 * du serveur ne vide pas le site d'un coup.
 */
export const freshSince = (latestSeenAt: Date) => new Date(latestSeenAt.getTime() - STALE_AFTER_MS);

/** Signale un opérateur au troisième échec d'affilée, puis à son rétablissement. */
export class FailureTracker {
  private failures = new Map<string, number>();

  record(operator: string, ok: boolean): 'down' | 'recovered' | null {
    const count = this.failures.get(operator) ?? 0;
    if (ok) {
      this.failures.delete(operator);
      return count >= CONFIRMATIONS_REQUIRED ? 'recovered' : null;
    }
    this.failures.set(operator, count + 1);
    return count + 1 === CONFIRMATIONS_REQUIRED ? 'down' : null;
  }
}
