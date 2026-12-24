import { scrapeEiTelecom, type EiTelecomBrand } from './ei-telecom';
import type { ScraperConfig } from './types';

export const cdiscountBrand: EiTelecomBrand = {
  operator: 'Cdiscount Mobile',
  planPrefix: 'Forfait Cdiscount Mobile',
  simPosition: 'after',
};

export const cdiscountMobileScrapeLogic: ScraperConfig['scrapeFunction'] = (page) => scrapeEiTelecom(page, cdiscountBrand);
