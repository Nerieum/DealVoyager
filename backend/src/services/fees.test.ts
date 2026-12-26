import assert from 'node:assert/strict';
import test from 'node:test';
import { feeReaders, normalizeText, parseYouPriceCart } from './fees';
import { operatorDefinitions } from './scraper.service';

/** Exécute le lecteur d'un opérateur sur des extraits réels relevés le 24/12/2026. */
const readFees = (operator: string, document: string, html = '') =>
  feeReaders[operator]({ html, url: 'https://operateur.test/', read: async () => normalizeText(document) });

test('chaque opérateur a une source de frais, sauf ceux qui n’en publient pas', () => {
  const withoutSource = operatorDefinitions.map((definition) => definition.name).filter((name) => !feeReaders[name]);
  // Akeo ne publie que le prix d'une SIM de remplacement ; Réglo refuse la collecte.
  assert.deepEqual(withoutSource, ['Réglo Mobile', 'Akeo Telecom']);
  assert.equal(Object.keys(feeReaders).length, operatorDefinitions.length - 2);
});

test('RED : les frais de l’option montre et des box ne sont pas ceux du forfait', async () => {
  const html = '<p>Nous vous offrons l’envoi de votre carte SIM</p><a href="https://static.s-sfr.fr/media/BROCHURE/43390145-b42f.pdf">Brochure</a>';
  const mobile = 'LES OFFRES MOBILES Connectée par ligne. Option à 5€/mois. Frais d’activation : 10€. REMPLACEMENT DE CARTE SIM 10€ ';
  const box = 'FRAIS D’OUVERTURE DE SERVICE Frais d’ouverture de Service de 39€ Frais de fermeture de l’accès = 59€ TTC.';
  assert.deepEqual(await readFees('RED by SFR', mobile + box, html), { simPrice: 0, activationPrice: 0, cancellationPrice: 0 });
  // De vrais frais sur le forfait ne doivent pas passer pour gratuits.
  const changed = await readFees('RED by SFR', `${mobile} Frais d’activation : 5€ ${box}`, html);
  assert.equal(changed.activationPrice, null);
});

test('France Téléphone : la clôture est payante malgré « sans engagement »', async () => {
  assert.deepEqual(await readFees('France Téléphone', `Sans engagement : aucune durée minimale, résiliable à tout moment.
    Frais d’activation Carte SIM physique ou eSIM. Réglés par carte bancaire lors d’une commande en ligne. 10,00 € une fois par ligne
    Duplicata de carte SIM ou d’eSIM Remplacement d’une carte perdue, volée ou endommagée. 10,00 € par duplicata
    Frais de clôture Facturés à la résiliation de la ligne. 49,00 € une fois par ligne`),
  { simPrice: 0, activationPrice: 10, cancellationPrice: 49 });
});

test('Free : la SIM offerte aux abonnés Freebox reste payante pour les autres', async () => {
  assert.deepEqual(await readFees('Free Mobile', 'La Carte SIM/eSIM est facturée 10€ (paiement à la commande). SIM/eSIM offerte (au lieu de 10€) réservée aux abonnés Freebox.'),
    { simPrice: 10, activationPrice: 0, cancellationPrice: 0 });
});

test('TeleCoop : le prix vient du panier, pas de la bannière de réduction', async () => {
  const html = '<p>Profitez de 10€ de réduction sur votre SIM</p><a href="/commande/add?products=Pnqan3ZkNr5dcpny">Choisir</a>';
  assert.deepEqual(await readFees('TeleCoop', "A payer aujourd'hui 15€ Article Prix Carte SIM Frais mise en service - Livraison offerte 15€", html),
    { simPrice: 15, activationPrice: 0, cancellationPrice: null });
});

test('les 10 € de Sosh, Coriolis, Lycamobile et Prixtel ne sont comptés qu’une fois', async () => {
  const sosh = '<a href="https://documentscontractuels.orange.fr/les-offres-sosh_rc_4736.pdf?webview_action=pdf">1Go</a>';
  assert.deepEqual(await readFees('Sosh', '10 € de frais d’activation de la carte SIM/eSIM (paiement à la commande)', sosh),
    { simPrice: 0, activationPrice: 10, cancellationPrice: 0 });
  assert.deepEqual(await readFees('Coriolis', '', '<button data-ga="{&quot;event&quot;:&quot;add_to_cart&quot;,&quot;value&quot;:10}">Ajouter</button>'),
    { simPrice: 0, activationPrice: 10, cancellationPrice: null });
  assert.deepEqual(await readFees('Lycamobile', '', String.raw`Offre sans engagement au-delà du mois en cours, Frais d’activation de l\u0026#039;offre : 10€ appliqués`),
    { simPrice: 0, activationPrice: 10, cancellationPrice: null });
  const prixtel = '<a href="https://cdn.prixtel.com/offers/prixtel/docs/prixtel_2027_gt_20261210145051.pdf">Guide</a>';
  assert.deepEqual(await readFees('Prixtel', 'Offre sans engagement, ni frais de résiliation ● Frais d’activation : 10€ TTC ● Remplacement de la carte SIM : 10€ TTC', prixtel),
    { simPrice: 0, activationPrice: 10, cancellationPrice: 0 });
});

test('La Poste, B&You et YouPrice : le bon montant parmi plusieurs', async () => {
  const laPoste = await readFees('La Poste Mobile', 'soumis à l’achat préalable d’une Carte SIM Forfaits (i) à 14,90€ en bureau de poste, La Poste Agence Communale ou (ii) à 9,90€ auprès d’un conseiller bancaire');
  assert.equal(laPoste.simPrice, 9.9);
  assert.deepEqual(await readFees('B&You', '', String.raw`Frais de mise en service : 48€ Carte SIM à 1€\nFrais d’activation à 1€ (à payer sur la 1ère facture seulement)\nFrais de résiliation : 5€.`),
    { simPrice: 1, activationPrice: 1, cancellationPrice: 5 });
  assert.deepEqual(parseYouPriceCart("Courrier suivi (Facturé 2.99€TTC) + Frais d'activation 5€ TTC + Abonnement 11.99€ TTC/mois Supprimer Frais de livraison 1,99€ À payer"),
    { simPrice: 1.99, activationPrice: 5 });
});

test('Carrefour : 5 € d’activation, SIM comprise', async () => {
  assert.deepEqual(await readFees('Carrefour Mobile', `Frais d’activation 5 € de frais d'activation de la carte SIM/eSIM (paiement à la commande) pour la souscription d'un forfait seul.
    Pour la carte SIM expédiée par voie postale, des frais d'envoi s'ajoutent aux frais d'activation. Les offres Carrefour Mobile sont sans engagement de durée.`),
    { simPrice: 0, activationPrice: 5, cancellationPrice: 0 });
});

test('une phrase disparue donne « inconnu », jamais 0', async () => {
  for (const operator of ['Free Mobile', 'La Poste Mobile', 'NRJ Mobile', 'Carrefour Mobile', 'Syma Mobile', 'Nordnet', 'France Téléphone', 'B&You', 'Lycamobile', 'Coriolis']) {
    assert.deepEqual(await readFees(operator, 'Page en maintenance', '<p>Page en maintenance</p>'),
      { simPrice: null, activationPrice: null, cancellationPrice: null }, operator);
  }
});
