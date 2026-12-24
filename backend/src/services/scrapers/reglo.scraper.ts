import type { ScrapedPlan, ScraperConfig } from './types';

/** Une carte Réglo : « 9 · € · ,90 · / MOIS · 100 Go · Appels illimités ». La 4G/5G n'est que dans une icône. */
export function parseRegloCard({ text, html }: { text: string; html: string }): ScrapedPlan | null {
  const flat = text.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ');
  const price = flat.match(/(\d{1,2})\s*€\s*[,.]?\s*(\d{2})\s*\/\s*mois/i);
  const data = flat.match(/(\d{1,4})\s*(Go|Mo)\b/i);
  if (!price || !data) return null;
  const raw = Number.parseInt(data[1], 10);
  const unit = data[2].toLowerCase() === 'mo' ? 'Mo' : 'Go';
  return {
    operator: 'Réglo Mobile',
    planName: `Forfait Réglo Mobile ${raw} ${unit}`,
    dataGb: unit === 'Mo' ? raw / 1000 : raw,
    price: Number.parseFloat(`${price[1]}.${price[2]}`),
    calls: 'Illimités',
    network: 'SFR',
    networkGeneration: /aria-label="5G"/i.test(html) ? '5G' : '4G',
  };
}

export const regloMobileScrapeLogic: ScraperConfig['scrapeFunction'] = async (page) => {
  try {
    const cards = page.locator('.blue-sim-card');
    await cards.first().waitFor({ state: 'attached', timeout: 20_000 });
    const contents = await cards.evaluateAll((elements) => elements.map((element) => ({
      text: (element as HTMLElement).innerText,
      html: element.outerHTML,
    })));
    return contents.map(parseRegloCard).filter((plan) => plan !== null);
  } catch (error) {
    console.error('Erreur dans la collecte Réglo Mobile:', error);
    return [];
  }
};
