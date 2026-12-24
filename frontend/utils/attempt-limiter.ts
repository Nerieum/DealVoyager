const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED = 10_000;

/** Bloque une adresse après dix mots de passe faux en quinze minutes. */
export class AttemptLimiter {
  private failures = new Map<string, { count: number; resetAt: number }>();

  /** Secondes d'attente restantes, 0 si l'adresse peut essayer. */
  retryAfter(key: string, now = Date.now()): number {
    const entry = this.failures.get(key);
    if (!entry || entry.resetAt <= now || entry.count < MAX_FAILURES) return 0;
    return Math.ceil((entry.resetAt - now) / 1000);
  }

  recordFailure(key: string, now = Date.now()) {
    const entry = this.failures.get(key);
    if (entry && entry.resetAt > now) {
      entry.count += 1;
      return;
    }
    if (this.failures.size >= MAX_TRACKED) {
      for (const [tracked, { resetAt }] of this.failures)
        if (resetAt <= now) this.failures.delete(tracked);
    }
    this.failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  }

  reset(key: string) {
    this.failures.delete(key);
  }
}
