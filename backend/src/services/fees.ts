import type { Page } from 'playwright';
import { load } from 'cheerio';
import type { OperatorFees } from './scrapers/types';
import { fetchDocument } from './scrapers/utils';

/**
 * Frais de chaque opérateur, lus dans la phrase exacte de sa source officielle.
 *
 * Aucune recherche générique : « frais d'activation : 10 € » peut concerner une
 * option montre connectée, et « sans engagement » ne veut pas dire « résiliation
 * gratuite ». Une phrase introuvable donne `null` (non publié), jamais 0.
 * Les 10 € qui couvrent à la fois la SIM et l'activation ne sont comptés qu'une fois.
 */
export interface FeeContext {
  /** HTML de la page des offres, déjà téléchargé par la collecte. */
  html: string;
  url: string;
  /** Télécharge une page ou un PDF et en renvoie le texte. */
  read: (url: string) => Promise<string>;
  page?: Page;
}

type FeeReader = (context: FeeContext) => Promise<OperatorFees>;

const NO_FEES: OperatorFees = { simPrice: null, activationPrice: null, cancellationPrice: null };

export const normalizeText = (text: string) => text
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/\s+/g, ' ')
  .trim();

export function htmlToText(html: string): string {
  const $ = load(html);
  $('script, style, noscript, template').remove();
  return normalizeText($('body').find('*').contents()
    .filter((_, node) => node.type === 'text')
    .map((_, node) => $(node).text())
    .get()
    .join(' '));
}

/** Montant capturé par la phrase attendue, ou `null` si elle a disparu. */
function amount(text: string, sentence: RegExp): number | null {
  const value = Number.parseFloat(text.match(sentence)?.[1].replace(',', '.') ?? '');
  return Number.isFinite(value) && value <= 100 ? value : null;
}

const freeIf = (text: string, sentence: RegExp) => (sentence.test(text) ? 0 : null);

const ACTIVATION_FEE = /frais (?:d'activation|d'ouverture|de mise en service|de souscription)/i;
const CANCELLATION_FEE = /frais (?:de |d')?(?:résiliation|clôture|fermeture)/i;

/**
 * Un document tarifaire doit lister tous les frais : 0 s'il n'en cite aucun de ce
 * type. `proof` vérifie d'abord que l'on a bien lu le document attendu.
 */
const freeIfUnlisted = (text: string, proof: RegExp, fee: RegExp) =>
  (proof.test(text) && !fee.test(text) ? 0 : null);

/** Première adresse de la page des offres qui correspond au motif. */
function findLink({ html, url }: FeeContext, pattern: RegExp): string {
  const link = html.match(pattern)?.[0];
  if (!link) throw new Error(`lien introuvable (${pattern.source})`);
  return new URL(link, url).href;
}

/** NRJ, Auchan et Cdiscount : la SIM est lue sur chaque offre, le reste dans la brochure commune. */
const eiTelecomFees = (brochureUrl: string): FeeReader => async ({ read }) => {
  const brochure = await read(brochureUrl);
  const cancellation = /frais de résiliation \(offres sans engagement\) : (\d+(?:,\d+)?) ?€/i;
  return {
    simPrice: null,
    activationPrice: freeIfUnlisted(brochure, cancellation, ACTIVATION_FEE),
    cancellationPrice: amount(brochure, cancellation),
  };
};

export const feeReaders: Readonly<Record<string, FeeReader>> = {
  Sosh: async (context) => {
    const summary = await context.read(findLink(context, /https:\/\/documentscontractuels\.orange\.fr\/les-offres-sosh_rc_\d+\.pdf/));
    const activation = /(\d+(?:,\d+)?) ?€ de frais d'activation de la carte SIM/i;
    return {
      simPrice: freeIf(summary, activation),
      activationPrice: amount(summary, activation),
      cancellationPrice: freeIfUnlisted(summary, activation, CANCELLATION_FEE),
    };
  },

  'RED by SFR': async (context) => {
    const brochure = await context.read(findLink(context, /https:\/\/static\.s-sfr\.fr\/media\/BROCHURE\/[\w-]+\.pdf/));
    // Les offres box, à la suite, ont leurs propres frais ; l'option montre aussi.
    const boxStart = brochure.search(/frais d'ouverture de service/i);
    const mobile = boxStart < 0 ? '' : brochure.slice(0, boxStart)
      .replace(/option à \d+(?:,\d+)? ?€\/mois\. frais d'activation : \d+ ?€/gi, '');
    return {
      simPrice: freeIf(htmlToText(context.html), /nous vous offrons l'envoi de votre carte SIM/i),
      activationPrice: freeIfUnlisted(mobile, /les offres mobiles/i, ACTIVATION_FEE),
      cancellationPrice: freeIfUnlisted(mobile, /les offres mobiles/i, CANCELLATION_FEE),
    };
  },

  'B&You': async ({ html }) => {
    // Phrase portée par le JSON de la page, où les retours à la ligne sont écrits « \n ».
    const text = normalizeText(html.replace(/\\n/g, ' '));
    const block = text.match(/carte SIM à \d+(?:,\d+)?€ frais d'activation à .{0,100}?frais de résiliation : \d+(?:,\d+)?€/i)?.[0] ?? '';
    return {
      simPrice: amount(block, /carte SIM à (\d+(?:,\d+)?)€/i),
      activationPrice: amount(block, /frais d'activation à (\d+(?:,\d+)?)€/i),
      cancellationPrice: amount(block, /frais de résiliation : (\d+(?:,\d+)?)€/i),
    };
  },

  'Free Mobile': async ({ read }) => {
    const summary = await read('https://mobile.free.fr/docs/Recapitulatif_contractuel.pdf');
    const sim = /carte SIM\/eSIM est facturée (\d+(?:,\d+)?) ?€/i;
    return {
      simPrice: amount(summary, sim),
      activationPrice: freeIfUnlisted(summary, sim, ACTIVATION_FEE),
      cancellationPrice: freeIfUnlisted(summary, sim, CANCELLATION_FEE),
    };
  },

  YouPrice: async ({ page, read }) => {
    const answers = await read('https://www.youprice.fr/tarifs/');
    return {
      ...(page ? await readYouPriceCart(page) : {}),
      cancellationPrice: freeIf(answers, /sans engagement.{0,120}sans frais de résiliation/i),
    } as OperatorFees;
  },

  Coriolis: async ({ html }) => {
    // Montant réglé à la commande, « Frais d'activation » dans le panier.
    const $ = load(html);
    const amounts = $('[data-ga*="add_to_cart"]')
      .map((_, element) => Number(JSON.parse($(element).attr('data-ga') ?? '{}').value))
      .get();
    const known = amounts.length > 0 && amounts.every((value) => Number.isFinite(value) && value === amounts[0]);
    return { simPrice: known ? 0 : null, activationPrice: known ? amounts[0] : null, cancellationPrice: null };
  },

  'La Poste Mobile': async ({ read }) => {
    const base = 'https://medias.lapostemobile.fr/portail_mobile/pdf/portail_web/';
    const [guide, summary] = await Promise.all([read(`${base}LPM_GT.pdf`), read(`${base}LPM-Recapitulatif-contractuel-SIM.pdf`)]);
    return {
      // 14,90 € en bureau de poste : on retient le prix en ligne.
      simPrice: amount(guide, /carte SIM forfaits .{0,140}?(\d+(?:,\d+)?) ?€ auprès d'un conseiller/i),
      activationPrice: freeIfUnlisted(summary, /carte SIM forfaits/i, ACTIVATION_FEE),
      cancellationPrice: freeIf(summary, /la résiliation intervient sans pénalités/i),
    };
  },

  'NRJ Mobile': eiTelecomFees('https://www.nrjmobile.fr/pdf/nrj-mobile-cgs.pdf'),
  'Auchan Telecom': eiTelecomFees('https://www.auchantelecom.fr/pdf/auchan-telecom-cgs.pdf'),
  'Cdiscount Mobile': eiTelecomFees('https://cdiscountmobile.cdiscount.com/pdf/cdiscount-mobile-cgs.pdf'),

  'Carrefour Mobile': async ({ read }) => {
    const summary = await read('https://app.forfait-mobile.carrefour.fr/static/files/Recapitulatif_contractuel_Carrefour_Mobile_MINI_MAXI_MEGA.pdf');
    // L'envoi postal de la SIM est en plus, sans montant publié ; l'eSIM et l'achat en magasin l'évitent.
    const activation = /(\d+(?:,\d+)?) ?€ de frais d'activation de la carte SIM\/eSIM/i;
    return {
      simPrice: freeIf(summary, activation),
      activationPrice: amount(summary, activation),
      cancellationPrice: freeIfUnlisted(summary, activation, CANCELLATION_FEE),
    };
  },

  'Syma Mobile': async ({ read }) => {
    const brochure = await read('https://api.symamobile.com/fr_FR/docs/legal/dl/brochure-tarifaire-forfaits-sans-engagement-symamobile.pdf');
    const sim = /livraison ou retrait de SIM ?: (\d+(?:,\d+)?) ?€/i;
    return {
      simPrice: amount(brochure, sim),
      // Le panier appelle ces mêmes 10 € « frais d'activation ».
      activationPrice: freeIf(brochure, sim),
      cancellationPrice: freeIfUnlisted(brochure, sim, CANCELLATION_FEE),
    };
  },

  Lebara: async (context) => {
    const text = htmlToText(context.html);
    const summary = await context.read(findLink(context, /\/content\/dam\/[^"'\s]+Recapitulatif[^"'\s]+\.pdf/i)).catch(() => '');
    return {
      simPrice: freeIf(text, /carte SIM physique comme l'eSIM sont offertes/i),
      activationPrice: freeIf(text, /sans frais d'activation ni d'envoi/i),
      cancellationPrice: freeIfUnlisted(summary, /le client peut résilier le contrat, à tout moment/i, CANCELLATION_FEE),
    };
  },

  Lycamobile: async ({ html }) => {
    // Conditions de chaque offre, dans les données de la page.
    const activation = /sans engagement[^.]{0,60}frais d.activation de l[^:]{1,30}offre : (\d+(?:,\d+)?) ?€/i;
    const text = normalizeText(html);
    return { simPrice: freeIf(text, activation), activationPrice: amount(text, activation), cancellationPrice: null };
  },

  Prixtel: async (context) => {
    const guide = await context.read(findLink(context, /https:\/\/cdn\.prixtel\.com\/[^"'\s]+_gt_\d+\.pdf/));
    const activation = /frais d'activation : (\d+(?:,\d+)?) ?€/i;
    return {
      simPrice: freeIf(guide, activation),
      activationPrice: amount(guide, activation),
      cancellationPrice: freeIf(guide, /sans engagement, ni frais de résiliation/i),
    };
  },

  TeleCoop: async (context) => {
    const cart = await context.read(findLink(context, /\/commande\/add\?products=\w+/));
    const sim = /carte SIM frais mise en service - livraison offerte (\d+(?:,\d+)?) ?€/i;
    return { simPrice: amount(cart, sim), activationPrice: freeIf(cart, sim), cancellationPrice: null };
  },

  Nordnet: async ({ read }) => {
    const summary = await read('https://www.nordnet.com/fis/fis-forfaits-mobile');
    const sim = /frais initiaux : si vous ne disposez pas encore d'une carte SIM nordnet, elle vous sera alors facturée (\d+(?:,\d+)?) ?€/i;
    return {
      simPrice: amount(summary, sim),
      activationPrice: freeIfUnlisted(summary, sim, ACTIVATION_FEE),
      cancellationPrice: freeIfUnlisted(summary, sim, CANCELLATION_FEE),
    };
  },

  'France Téléphone': async ({ read }) => {
    const tariffs = await read('https://www.france-telephone.com/tarifs-bleutel');
    const activation = /frais d'activation carte SIM physique ou eSIM\..{0,80}? (\d+(?:,\d+)?) € une fois par ligne/i;
    return {
      simPrice: freeIf(tariffs, activation),
      activationPrice: amount(tariffs, activation),
      cancellationPrice: amount(tariffs, /frais de clôture facturés à la résiliation de la ligne\. (\d+(?:,\d+)?) € une fois par ligne/i),
    };
  },
};

export function parseYouPriceCart(text: string): Pick<OperatorFees, 'simPrice' | 'activationPrice'> {
  const cart = normalizeText(text);
  return {
    // YouPrice ne vend pas la SIM : seul son envoi est facturé.
    simPrice: amount(cart, /frais de livraison (\d+(?:,\d+)?) ?€/i),
    activationPrice: amount(cart, /\+ frais d'activation (\d+(?:,\d+)?) ?€/i),
  };
}

/** Le panier YouPrice n'existe qu'après un clic : c'est le seul à demander le navigateur. */
async function readYouPriceCart(page: Page) {
  // Événement direct : le bandeau de cookies recouvre le bouton et on n'y répond pas.
  await page.getByText(/^\s*profiter de l'offre/i).first().dispatchEvent('click', undefined, { timeout: 10_000 });
  await page.getByText(/frais de livraison/i).first().waitFor({ timeout: 20_000 });
  return parseYouPriceCart(await page.evaluate(() => document.body.innerText));
}

/**
 * Opérateurs dont la source à montrer est la page des offres, et non le premier
 * document lu : lien d'ajout au panier chez TeleCoop, simple complément chez Lebara
 * et YouPrice, dont le panier s'ouvre depuis la page des offres.
 */
const SHOW_OFFERS_PAGE = new Set(['TeleCoop', 'Lebara', 'YouPrice']);

/** Une source en panne ne doit pas empêcher d'enregistrer les prix : les frais connus restent en base. */
export async function readOperatorFees(operator: string, context: Omit<FeeContext, 'read'>): Promise<OperatorFees & { sourceUrl: string | null }> {
  const reader = feeReaders[operator];
  if (!reader) return { ...NO_FEES, sourceUrl: null };
  let sourceUrl = SHOW_OFFERS_PAGE.has(operator) ? context.url : null;
  try {
    const fees = { ...NO_FEES, ...await reader({
      ...context,
      read: (url) => {
        sourceUrl ??= url;
        return readDocument(url);
      },
    }) };
    console.log(`[${operator}] Frais officiels : SIM ${fees.simPrice ?? '?'} €, activation ${fees.activationPrice ?? '?'} €, résiliation ${fees.cancellationPrice ?? '?'} €`);
    const found = Object.values(fees).some((fee) => fee != null);
    return { ...fees, sourceUrl: found ? sourceUrl ?? context.url : null };
  } catch (error) {
    console.warn(`[${operator}] Source des frais illisible : ${error instanceof Error ? error.message : error}`);
    return { ...NO_FEES, sourceUrl: null };
  }
}

async function readDocument(url: string): Promise<string> {
  const document = await fetchDocument(url);
  return document.isPdf ? normalizeText(document.text) : htmlToText(document.text);
}
