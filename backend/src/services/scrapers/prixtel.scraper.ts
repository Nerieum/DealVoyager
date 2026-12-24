import type { ScrapedPlan, ScraperConfig } from './types';
import { extractFeesFromText } from './utils';

const toPrice = (euros: string, cents: string) => Number.parseFloat(`${euros}.${cents}`);

/** Lit les paliers d'une page de forfait flexible (« moins de 20 Go vous paierez 6,99€, entre… »). */
export function parsePrixtelPlanText(rawText: string, url?: string): ScrapedPlan[] {
  const text = rawText.replace(/[\u00a0\u202f]/g, ' ');
  const name = text.match(/\b(Le\s+petit|Le\s+grand|Le\s+g[ée]ant|Oxyg[eè]ne)\b/)?.[1].replace(/\s+/g, ' ');
  if (!name) return [];

  const tiers = new Map<number, number>();
  for (const match of text.matchAll(/moins\s+de\s+(\d{1,4})\s*go[^€]{0,60}?(\d{1,2})[,.](\d{2})\s*€/gi)) {
    tiers.set(Number.parseInt(match[1], 10), toPrice(match[2], match[3]));
  }
  for (const match of text.matchAll(/entre\s+\d{1,4}\s*go\s+et\s+(\d{1,4})\s*go[^€]{0,60}?(\d{1,2})[,.](\d{2})\s*€/gi)) {
    tiers.set(Number.parseInt(match[1], 10), toPrice(match[2], match[3]));
  }

  // Le résumé de l'offre précède « Voir le forfait en détail » ; plus bas, la
  // page mentionne la 5G des autres forfaits.
  const end = text.search(/voir le forfait en détail/i);
  const summary = end > 0 ? text.slice(0, end).slice(-600) : text;
  const euMatch = summary.match(/(\d{1,3})\s*go\s*depuis\s*l['’]?\s*ue/i);
  const fees = extractFeesFromText(text);

  return [...tiers].map(([dataGb, price]) => ({
    operator: 'Prixtel',
    planName: `${name} ${dataGb} Go`,
    dataGb,
    price,
    calls: 'Illimités',
    network: 'SFR',
    networkGeneration: /\b5G\b/i.test(summary) ? '5G' : '4G',
    dataEuGb: euMatch ? Number.parseInt(euMatch[1], 10) : undefined,
    simPrice: fees.simPrice ?? undefined,
    activationPrice: fees.activationPrice ?? undefined,
    cancellationPrice: fees.cancellationPrice ?? undefined,
    url,
  }));
}

export const prixtelScrapeLogic: ScraperConfig['scrapeFunction'] = async (page) => {
  try {
    const links = await page.evaluate(() => [...new Set(
      Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href*="/forfait-mobile/forfait-"]'))
        .map((anchor) => anchor.href.split(/[?#]/)[0]),
    )]);

    const plans: ScrapedPlan[] = [];
    for (const link of links) {
      try {
        await page.goto(link, { waitUntil: 'domcontentloaded', timeout: 30_000 });
        await page.waitForTimeout(1500);
        plans.push(...parsePrixtelPlanText(await page.evaluate(() => document.body.innerText), link));
      } catch (error) {
        console.warn('[Prixtel] Impossible de lire la page de forfait :', link, error);
      }
    }
    return plans;
  } catch (error) {
    console.error('Erreur dans la collecte Prixtel:', error);
    return [];
  }
};
