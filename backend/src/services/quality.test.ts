import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFairplayBody, parseFeesBody } from '../controllers/validation';
import { FailureTracker, freshSince, readPending, stabilizePlan, type StabilizableValues } from './quality';

const plan = (overrides: Partial<StabilizableValues> = {}): StabilizableValues => ({
  price: 10, simPrice: null, activationPrice: null, cancellationPrice: null, dataEuGb: 20, networkGeneration: '5G', ...overrides,
});

test('un prix qui varie de plus de 40 % attend trois collectes identiques', () => {
  const existing = plan();
  const first = stabilizePlan(existing, plan({ price: 29.99 }), {});
  assert.equal(first.values.price, 10);
  assert.equal(first.warnings.length, 1);
  const second = stabilizePlan(existing, plan({ price: 29.99 }), first.pending);
  assert.equal(second.values.price, 10);
  assert.equal(stabilizePlan(existing, plan({ price: 29.99 }), second.pending).values.price, 29.99);
  // Une lecture normale entre-temps remet le compteur à zéro.
  assert.deepEqual(stabilizePlan(existing, plan(), second.pending).pending, {});
});

test('un changement de prix ordinaire passe tout de suite', () => {
  assert.equal(stabilizePlan(plan(), plan({ price: 12 }), {}).values.price, 12);
});

test('RED : une SIM lue à 0 € une seule fois ne remplace pas « inconnu »', () => {
  const once = stabilizePlan(plan(), plan({ simPrice: 0 }), {});
  assert.equal(once.values.simPrice, null);
  assert.deepEqual(stabilizePlan(plan(), plan(), once.pending).pending, {});
});

test('un frais connu n’est jamais effacé par une lecture ratée', () => {
  let pending = {};
  for (let run = 0; run < 5; run += 1) {
    const result = stabilizePlan(plan({ simPrice: 10 }), plan(), pending);
    assert.equal(result.values.simPrice, 10);
    pending = result.pending;
  }
});

test('la fraîcheur part de la dernière offre vue et le JSON inattendu est ignoré', () => {
  assert.equal(freshSince(new Date('2026-12-24T12:00:00Z')).toISOString(), '2026-12-24T06:00:00.000Z');
  assert.deepEqual(readPending('x'), {});
  assert.deepEqual(readPending({ price: { value: 1, count: 2 }, faux: 3 }), { price: { value: 1, count: 2 } });
});

test('une panne est signalée une fois, puis son rétablissement', () => {
  const tracker = new FailureTracker();
  assert.deepEqual([false, false, false, false, true, true].map((ok) => tracker.record('X', ok)), [null, null, 'down', null, 'recovered', null]);
});

test('l’API admin refuse les corps invalides', () => {
  assert.deepEqual(parseFeesBody({ simPrice: '10', activationPrice: '', cancellationPrice: null }), { simPrice: 10, activationPrice: null, cancellationPrice: null });
  assert.equal(parseFeesBody({ simPrice: -1 }), null);
  assert.equal(parseFeesBody({ simPrice: 'abc' }), null);
  assert.equal(parseFairplayBody({ isFairplay: 'true' }), null);
  assert.equal(parseFairplayBody(undefined), null);
});
