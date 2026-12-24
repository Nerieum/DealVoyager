const MAX_FEE = 100;

export interface Fees {
  simPrice: number | null;
  activationPrice: number | null;
  cancellationPrice: number | null;
}

const asRecord = (body: unknown): Record<string, unknown> =>
  body && typeof body === 'object' ? body as Record<string, unknown> : {};

export const parseFairplayBody = (body: unknown): boolean | null => {
  const { isFairplay } = asRecord(body);
  return typeof isFairplay === 'boolean' ? isFairplay : null;
};

/** `null` si l'un des frais est invalide ; un frais absent ou vide vaut « non défini ». */
export const parseFeesBody = (body: unknown): Fees | null => {
  const record = asRecord(body);
  const fees: Fees = { simPrice: null, activationPrice: null, cancellationPrice: null };
  for (const field of ['simPrice', 'activationPrice', 'cancellationPrice'] as const) {
    const value = record[field];
    if (value === null || value === undefined || value === '') continue;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > MAX_FEE) return null;
    fees[field] = parsed;
  }
  return fees;
};
