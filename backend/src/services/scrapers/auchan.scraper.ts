import { scrapeEiTelecom, type EiTelecomBrand } from './ei-telecom';
import type { ScraperConfig } from './types';

export const auchanBrand: EiTelecomBrand = {
  operator: 'Auchan Telecom',
  planPrefix: 'Forfait Auchan Telecom',
  simPosition: 'before',
};

export const auchanTelecomScrapeLogic: ScraperConfig['scrapeFunction'] = (page) => scrapeEiTelecom(page, auchanBrand);
