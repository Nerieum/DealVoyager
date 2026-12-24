import type { ScrapedPlan, ScraperConfig } from './types';
import { extractVisibleTextFromHtml } from './utils';

export const telecoopScrapeLogic: ScraperConfig['scrapeFunction'] = async (page) => {
  try {
    const text = (await page.locator('body').innerText()).replace(/\u00a0|\u202f/g, ' ');
    return parseTelecoopText(text);
  } catch (error) {
    console.error('Erreur dans la collecte TeleCoop:', error);
    return [];
  }
};

/** Le forfait Engagé est dégressif : chaque palier « 14 € : jusqu'à 5 Go » devient une offre. */
export function parseTelecoopText(rawText: string): ScrapedPlan[] {
  const text = rawText.replace(/\s+/g, ' ');
  const plan = (name: string, dataGb: number, price: number, dataEuGb: number): ScrapedPlan => ({
    operator: 'TeleCoop',
    planName: `Forfait ${name} ${dataGb} Go`,
    dataGb,
    price,
    calls: 'Illimités',
    network: 'Orange',
    networkGeneration: '4G',
    dataEuGb: Math.min(dataGb, dataEuGb),
  });

  const engaged = text.match(/Forfait Engagé .{0,250}?dont (\d{1,3}) ?Go en UE/i);
  const plans = [...text.matchAll(/(\d{1,2}(?:,\d{2})?) ?€ ?: jusqu['’]à (\d{1,3}) ?Go/gi)].map((tier) =>
    plan('Engagé', Number(tier[2]), Number(tier[1].replace(',', '.')), engaged ? Number(engaged[1]) : 0));

  const transition = text.match(/Forfait Transition .{0,30}?(\d{1,3}) ?Go .{0,80}?(\d{1,2}(?:,\d{2})?) ?€ ?\/ ?Mois.{0,160}?dont (\d{1,3}) ?Go en UE/i);
  if (transition) plans.push(plan('Transition', Number(transition[1]), Number(transition[2].replace(',', '.')), Number(transition[3])));
  return plans;
}

export const telecoopHtmlScrapeLogic = (html: string) =>
  parseTelecoopText(extractVisibleTextFromHtml(html));
