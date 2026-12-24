import { Request, Response } from 'express';
import { getLatestScrapeSummary, isScrapeRunning, scrapeOffers } from '../services/scraper.service';
import prisma from '../lib/prisma';
import { freshSince } from '../services/quality';
import { parseFairplayBody, parseFeesBody } from './validation';

const getSingleParam = (value: string | string[] | undefined): string | null => {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value;
  }
  return null;
};

export const handleScrapeRequest = async (req: Request, res: Response): Promise<void> => {
  if (isScrapeRunning()) {
    res.status(429).json({ message: 'Un scraping est déjà en cours. Veuillez patienter.' });
    return;
  }

  console.log('Requête de scraping reçue...');
  // On lance en arrière-plan
  scrapeOffers()
    .then((summary) => {
      console.log(`Scraping job finished (${summary.success ? 'succès' : 'partiel/échoué'}).`);
    })
    .catch((err) => {
      console.error('Scraping job failed:', err);
    })

  res.status(202).json({ message: 'Le scraping a été lancé en arrière-plan.' });
};

export const handleGetDealsRequest = async (req: Request, res: Response) => {
  try {
    const { _max: { lastSeenAt } } = await prisma.mobilePlan.aggregate({ _max: { lastSeenAt: true } });
    const deals = lastSeenAt
      ? await prisma.mobilePlan.findMany({
          where: { lastSeenAt: { gte: freshSince(lastSeenAt) } },
          omit: { pending: true },
          orderBy: { score: 'asc' }, // Plus petit = meilleur
        })
      : [];
    res.status(200).json(deals);
  } catch (error) {
    console.error("Erreur lors de la récupération des offres :", error);
    res.status(500).json({ message: "Erreur interne du serveur." });
  }
};

const readStats = async () => {
  const { _max: { lastSeenAt } } = await prisma.mobilePlan.aggregate({ _max: { lastSeenAt: true } });
  return {
    totalOffers: lastSeenAt
      ? await prisma.mobilePlan.count({ where: { lastSeenAt: { gte: freshSince(lastSeenAt) } } })
      : 0,
    lastUpdate: lastSeenAt,
  };
};

export const handleGetStatsRequest = async (req: Request, res: Response) => {
  try {
    res.status(200).json(await readStats());
  } catch (error) {
    console.error("Erreur stats :", error);
    res.status(500).json({ message: "Erreur lors de la récupération des statistiques." });
  }
};

/** Réservé à l'admin : le détail des collectes contient des erreurs internes. */
export const handleGetScrapeStatusRequest = async (req: Request, res: Response) => {
  try {
    res.status(200).json({
      ...await readStats(),
      isScraping: isScrapeRunning(),
      lastScrape: getLatestScrapeSummary(),
    });
  } catch (error) {
    console.error("Erreur stats :", error);
    res.status(500).json({ message: "Erreur lors de la récupération des statistiques." });
  }
};

export const handleClearDealsRequest = async (req: Request, res: Response) => {
  try {
    const deleted = await prisma.mobilePlan.deleteMany({});
    console.log(`[CLEAR] ${deleted.count} offres supprimées de la base.`);
    res.status(200).json({ message: `${deleted.count} offres supprimées.`, count: deleted.count });
  } catch (error) {
    console.error("Erreur lors du vidage :", error);
    res.status(500).json({ message: "Erreur lors du vidage de la base." });
  }
};

export const handleGetOperatorsRequest = async (req: Request, res: Response) => {
  try {
    const operators = await prisma.operatorSettings.findMany();
    res.status(200).json(operators);
  } catch (error) {
    console.error("Erreur opérateurs :", error);
    res.status(500).json({ message: "Erreur lors de la récupération des opérateurs." });
  }
};

export const handleToggleFairplayRequest = async (req: Request, res: Response) => {
  const name = getSingleParam(req.params.name);
  const isFairplay = parseFairplayBody(req.body);

  if (!name) {
    res.status(400).json({ message: "Nom d'opérateur invalide." });
    return;
  }
  if (isFairplay === null) {
    res.status(400).json({ message: 'isFairplay doit être un booléen.' });
    return;
  }

  try {
    const operator = await prisma.operatorSettings.upsert({
      where: { operatorName: name },
      update: { isFairplay },
      create: { operatorName: name, isFairplay },
    });
    console.log(`[FAIRPLAY] ${name} mis à jour : fairplay=${isFairplay}`);
    res.status(200).json(operator);
  } catch (error) {
    console.error("Erreur maj fairplay :", error);
    res.status(500).json({ message: "Erreur lors de la mise à jour du statut." });
  }
};

export const handleUpdateOperatorSimPriceRequest = async (req: Request, res: Response) => {
  const name = getSingleParam(req.params.name);
  const fees = parseFeesBody(req.body);

  if (!name) {
    res.status(400).json({ message: "Nom d'opérateur invalide." });
    return;
  }

  if (!fees) {
    res.status(400).json({ message: 'Chaque frais doit être vide ou compris entre 0 et 100 €.' });
    return;
  }

  try {
    const operator = await prisma.operatorSettings.upsert({
      where: { operatorName: name },
      update: fees,
      create: { operatorName: name, ...fees },
    });
    console.log(`[FEES] ${name} mis à jour : sim=${fees.simPrice}€ act=${fees.activationPrice}€ résil=${fees.cancellationPrice}€`);
    res.status(200).json(operator);
  } catch (error) {
    console.error("Erreur maj fees :", error);
    res.status(500).json({ message: "Erreur lors de la mise à jour des frais de l'opérateur." });
  }
}; 
