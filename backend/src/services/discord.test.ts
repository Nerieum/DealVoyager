import assert from 'node:assert/strict';
import test from 'node:test';
import { DiscordAPIError } from 'discord.js';
import { formatChange, isUnreachableChannel, type DealChange } from './discord.service';

type Plan = DealChange['plan'];
const plan = (overrides: Partial<Plan> = {}): Plan => ({
  id: 1, operator: 'NRJ Mobile', planName: 'Forfait NRJ', price: 17.49, dataGb: 9999, calls: null, sms: null,
  network: 'Bouygues Telecom', networkGeneration: '5G', dataEuGb: 42, score: null, simPrice: null, activationPrice: null,
  cancellationPrice: null, url: 'https://exemple.test', createdAt: new Date(), updatedAt: new Date(), lastSeenAt: new Date(),
  pending: null, feeSourceUrl: null, ...overrides,
});

test('les alertes disent « Illimité » et montrent l’ancien et le nouveau prix', () => {
  assert.equal(formatChange({ type: 'NEW', plan: plan() }), '🆕 [Forfait NRJ](https://exemple.test) chez **NRJ Mobile** : **17,49 €/mois**, Illimité, Bouygues Telecom 5G');
  assert.equal(formatChange({ type: 'UPDATE', plan: plan({ price: 15.99 }), previous: plan() }), '📉 [Forfait NRJ](https://exemple.test) chez **NRJ Mobile** : 17,49 € → **15,99 €/mois**');
});

test('seuls les salons supprimés ou inaccessibles sont désabonnés', () => {
  const error = (code: number) => new DiscordAPIError({ code, message: 'x' }, code, 403, 'GET', '', {});
  assert.equal(isUnreachableChannel(error(10003)), true);
  assert.equal(isUnreachableChannel(error(50001)), true);
  assert.equal(isUnreachableChannel(error(50013)), false);
  assert.equal(isUnreachableChannel(new Error('réseau')), false);
});
