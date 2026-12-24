import 'dotenv/config';
import prisma from '../lib/prisma';
import { scrapeOffers } from '../services/scraper.service';

// Lance une vraie collecte, par le même chemin que la production, dans la base
// de DATABASE_URL, puis affiche ce qui a changé.
const key = (plan: { operator: string; planName: string }) => `${plan.operator} · ${plan.planName}`;
const describe = (plan: { price: number; dataEuGb: number | null; networkGeneration: string | null; simPrice: number | null; activationPrice: number | null; cancellationPrice: number | null }) =>
  `${plan.price} € | ${plan.networkGeneration ?? '?'} | UE ${plan.dataEuGb ?? '?'} | frais ${plan.simPrice ?? '?'}/${plan.activationPrice ?? '?'}/${plan.cancellationPrice ?? '?'}`;

const before = new Map((await prisma.mobilePlan.findMany()).map((plan) => [key(plan), describe(plan)]));
const summary = await scrapeOffers();
const after = new Map((await prisma.mobilePlan.findMany({ orderBy: [{ operator: 'asc' }, { dataGb: 'asc' }] })).map((plan) => [key(plan), describe(plan)]));

console.table(summary.outcomes.map(({ operator, status, offers, mode, durationMs, error }) => ({ operator, status, offers, mode, s: Math.round(durationMs / 1000), error: error?.slice(0, 80) })));
for (const [name, value] of after) {
  if (before.get(name) !== value) console.log(before.has(name) ? `~ ${name} : ${before.get(name)} → ${value}` : `+ ${name} : ${value}`);
}
for (const name of before.keys()) if (!after.has(name)) console.log(`- ${name}`);

await prisma.$disconnect();
process.exit(summary.outcomes.every((outcome) => outcome.offers > 0) ? 0 : 1);
