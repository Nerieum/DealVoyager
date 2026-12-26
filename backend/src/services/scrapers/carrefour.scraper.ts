import type { ScrapedPlan, ScraperConfig } from './types';

/**
 * Une carte Carrefour Mobile, de « Forfait Mini » au bouton « Choisir ce forfait » :
 *   Forfait Mini · 20 Go · 6,90 € · / mois · … · 20 Go depuis la France ·
 *   Réseau mobile 4G Orange · 12 Go depuis la Zone Europe et DOM
 * Le prix retenu est celui qui est prélevé : les 1 à 3 € reversés chaque mois sur
 * la cagnotte sont réservés au Club Carrefour et se dépensent en magasin.
 */
const CARD = /Forfait (\S+) (\d{1,4}) Go (\d{1,2}),(\d{2}) ?€ ?\/ ?mois\b(.*?)Choisir ce forfait/gi;

export function parseCarrefourText(text: string): ScrapedPlan[] {
  const flat = text.replace(/\s+/g, ' ');
  return [...flat.matchAll(CARD)].map(([, name, data, euros, cents, details]) => {
    const europe = details.match(/(\d{1,3}) Go depuis la Zone Europe/i);
    return {
      operator: 'Carrefour Mobile',
      planName: `Forfait ${name} ${data} Go`,
      dataGb: Number.parseInt(data, 10),
      price: Number.parseFloat(`${euros}.${cents}`),
      calls: 'Illimités',
      network: 'Orange',
      networkGeneration: /Réseau mobile[^€]{0,12}\b5G/i.test(details) ? '5G' : '4G',
      dataEuGb: europe ? Number.parseInt(europe[1], 10) : undefined,
    };
  });
}

export const carrefourMobileScrapeLogic: ScraperConfig['scrapeFunction'] = async (page) => {
  try {
    await page.getByText(/choisir ce forfait/i).first().waitFor({ state: 'attached', timeout: 20_000 });
    return parseCarrefourText(await page.evaluate(() => document.body.innerText));
  } catch (error) {
    console.error('Erreur dans la collecte Carrefour Mobile:', error);
    return [];
  }
};
