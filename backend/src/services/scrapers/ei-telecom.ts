import type { Page } from 'playwright';
import type { ScrapedPlan } from './types';

/**
 * NRJ Mobile, Auchan Telecom et Cdiscount Mobile partagent la même plateforme
 * (EI Telecom) et la même structure de carte :
 *   [Carte SIM à 1€] · 200 [Go] · [5G] · 13 · €99 · /mois · … · Voir le détail
 */
export interface EiTelecomBrand {
  operator: string;
  planPrefix: string;
  /** Cdiscount affiche « Carte SIM à 1€ » après la carte, les autres avant. */
  simPosition: 'before' | 'after';
}

// Prix mensuel d'une carte : « 9 €99 /mois », « 13 99 /mois » ou « 9,99 € /mois ».
const MONTHLY_PRICE = /(?:^|\s)(\d{1,3})\s*(?:€\s*(\d{2})|[,.](\d{2})\s*€|\s(\d{2}))\s*\/\s*mois/i;
const SIM_PRICE = /sim\s*(?:à|:)?\s*(\d{1,2}(?:[,.]\d{1,2})?)\s*€/i;

interface Heading { start: number; end: number; dataGb: number; label: string }

function readHeading(lines: string[], index: number): Heading | null {
  const inline = lines[index].match(/^(\d{1,4})\s*(Go|Mo)$/i);
  const split = /^\d{1,4}$/.test(lines[index]) && /^(Go|Mo)$/i.test(lines[index + 1] ?? '');
  if (inline || split) {
    const raw = Number.parseInt(inline ? inline[1] : lines[index], 10);
    const unit = (inline ? inline[2] : lines[index + 1]).toLowerCase() === 'mo' ? 'Mo' : 'Go';
    if (raw <= 0) return null;
    return { start: index, end: index + (inline ? 1 : 2), dataGb: unit === 'Mo' ? raw / 1000 : raw, label: `${raw} ${unit}` };
  }
  if (/^illimit[ée]$/i.test(lines[index])) return { start: index, end: index + 1, dataGb: 9999, label: 'Illimité' };
  return null;
}

/** Prix de la SIM dans les mentions légales : « … à 13,99€/mois. Offre valable sur … Carte SIM 1€ ». */
function readLegalSimPrice(legalText: string, dataGb: number, price: number): number | undefined {
  const monthly = price.toFixed(2).replace('.', ',');
  const match = legalText.replace(/\s+/g, ' ')
    .match(new RegExp(`\\b${dataGb} ?Go\\b[^€]{0,200}à ${monthly} ?€ ?/ ?mois\\.? ?Offre valable[^€]{0,120}?Carte SIM (\\d{1,2}(?:,\\d{1,2})?) ?€`, 'i'));
  return match ? Number.parseFloat(match[1].replace(',', '.')) : undefined;
}

export function parseEiTelecomText(text: string, brand: EiTelecomBrand, legalText = ''): ScrapedPlan[] {
  const lines = text.replace(/[\u00a0\u202f]/g, ' ').split('\n').map((line) => line.trim()).filter(Boolean);
  const headings = lines.map((_, index) => readHeading(lines, index)).filter((heading) => heading !== null);
  const plans: ScrapedPlan[] = [];

  headings.forEach((heading, position) => {
    const nextStart = headings[position + 1]?.start ?? lines.length;
    const block = lines.slice(heading.end, nextStart);
    // Le bouton « Voir le détail » ferme la carte : au-delà, on lirait la suivante
    // ou une publicité pour un smartphone.
    const detailIndex = block.findIndex((line) => /^voir le détail/i.test(line));
    if (detailIndex < 0 || detailIndex > 20) return;
    const card = block.slice(0, detailIndex);

    const priceMatch = card.slice(0, 6).join(' ').match(MONTHLY_PRICE);
    if (!priceMatch) return;
    const price = Number.parseFloat(`${priceMatch[1]}.${priceMatch[2] ?? priceMatch[3] ?? priceMatch[4]}`);

    const cardText = card.join('\n');
    const euMatch = cardText.match(/\+\s*(\d{1,3})\s*Go[^\n]*/i);
    const simSource = brand.simPosition === 'before'
      ? lines.slice(Math.max(0, heading.start - 2), heading.start)
      : block.slice(detailIndex + 1, detailIndex + 2);
    const simMatch = simSource.join('\n').match(SIM_PRICE);

    if (plans.some((plan) => plan.dataGb === heading.dataGb && plan.price === price)) return;
    plans.push({
      operator: brand.operator,
      planName: `${brand.planPrefix} ${heading.label}`,
      dataGb: heading.dataGb,
      price,
      calls: 'Illimités',
      network: 'Bouygues Telecom',
      networkGeneration: /\b5G\b/i.test(cardText) ? '5G' : '4G',
      dataEuGb: euMatch ? Number.parseInt(euMatch[1], 10) : undefined,
      simPrice: simMatch ? Number.parseFloat(simMatch[1].replace(',', '.')) : readLegalSimPrice(legalText, heading.dataGb, price),
    });
  });

  return plans;
}

export async function scrapeEiTelecom(page: Page, brand: EiTelecomBrand): Promise<ScrapedPlan[]> {
  try {
    // Les cartes sont rendues côté client : on attend la première.
    await page.getByText(/voir le détail/i).first().waitFor({ state: 'attached', timeout: 20_000 }).catch(() => undefined);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(2000);
    const [text, legalText] = await page.evaluate(() => [document.body.innerText, document.body.textContent ?? '']);
    return parseEiTelecomText(text, brand, legalText);
  } catch (error) {
    console.error(`Erreur dans la collecte ${brand.operator}:`, error);
    return [];
  }
}
