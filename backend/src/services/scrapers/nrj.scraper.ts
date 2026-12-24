import { scrapeEiTelecom, type EiTelecomBrand } from './ei-telecom';
import type { ScraperConfig } from './types';

export const nrjBrand: EiTelecomBrand = {
  operator: 'NRJ Mobile',
  planPrefix: 'Forfait NRJ Mobile',
  simPosition: 'before',
};

export const nrjMobileScrapeLogic: ScraperConfig['scrapeFunction'] = (page) => scrapeEiTelecom(page, nrjBrand);
