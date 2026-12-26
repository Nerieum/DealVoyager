import { DiscordAPIError, EmbedBuilder, RESTJSONErrorCodes, type TextChannel } from "discord.js";
import { discordClient } from "../discord";
import prisma from "../lib/prisma";
import type { Prisma } from "../generated/prisma/client.js";
import type { ScrapeOutcome } from "./scrapers/types";

type Plan = Prisma.MobilePlanGetPayload<{}>;

export type DealChange =
  | { type: "NEW"; plan: Plan }
  | { type: "UPDATE"; plan: Plan; previous: Plan };

const SITE_URL = "https://deal.doalo.fr";
const EMBED_COLOR = 0xffd60a;
const OUTAGE_COLOR = 0xdf1160;
const RECOVERED_COLOR = 0x2e9e5b;
// Limite de Discord : 4096 caractères par description.
const MAX_LINES = 15;

const formatPrice = (value: number) => `${value.toFixed(2).replace(".", ",")} €`;

export const formatData = (value: number) => {
  if (value >= 9999) return "Illimité";
  return value >= 1 ? `${value} Go` : `${Math.round(value * 1000)} Mo`;
};

const describePlan = (plan: Plan) =>
  `[${plan.planName}](${plan.url ?? SITE_URL}) chez **${plan.operator}**`;

export function formatChange(change: DealChange): string {
  const { plan } = change;
  if (change.type === "NEW") {
    const network = [plan.network, plan.networkGeneration].filter(Boolean).join(" ");
    return `🆕 ${describePlan(plan)} : **${formatPrice(plan.price)}/mois**, ${formatData(plan.dataGb)}${network ? `, ${network}` : ""}`;
  }

  const { previous } = change;
  const details: string[] = [];
  if (previous.price !== plan.price) details.push(`${formatPrice(previous.price)} → **${formatPrice(plan.price)}/mois**`);
  if (previous.dataGb !== plan.dataGb) details.push(`${formatData(previous.dataGb)} → **${formatData(plan.dataGb)}**`);
  const icon = plan.price < previous.price ? "📉" : plan.price > previous.price ? "📈" : "🔄";
  return `${icon} ${describePlan(plan)} : ${details.join(", ")}`;
}

/** Un seul message par collecte, quel que soit le nombre de changements. */
export const broadcastChanges = async (changes: readonly DealChange[]) => {
  if (changes.length === 0 || !discordClient.isReady()) return;

  const lines = changes.slice(0, MAX_LINES).map(formatChange);
  if (changes.length > MAX_LINES) lines.push(`… et ${changes.length - MAX_LINES} autre(s) sur [le comparateur](${SITE_URL}).`);
  const embed = new EmbedBuilder()
    .setTitle(changes.length === 1 ? "Un forfait a bougé" : `${changes.length} forfaits ont bougé`)
    .setURL(SITE_URL)
    .setColor(EMBED_COLOR)
    .setDescription(lines.join("\n"))
    .setFooter({ text: "Deal Voyager" })
    .setTimestamp();

  try {
    for (const { id, channelId } of await prisma.discordSubscription.findMany()) {
      await sendToChannel(channelId, embed, () => prisma.discordSubscription.delete({ where: { id } }));
    }
  } catch (error) {
    console.error("[Discord] Lecture des abonnements impossible :", error);
  }
};

async function sendToChannel(channelId: string, embed: EmbedBuilder, unsubscribe: () => Promise<unknown>) {
  try {
    const channel = await discordClient.channels.fetch(channelId);
    if (channel?.isTextBased()) await (channel as TextChannel).send({ embeds: [embed] });
  } catch (error) {
    if (isUnreachableChannel(error)) {
      await unsubscribe();
      console.warn(`[Discord] Salon ${channelId} supprimé ou inaccessible : abonnement retiré.`);
      return;
    }
    console.error(`[Discord] Envoi impossible au salon ${channelId} :`, error);
  }
}

export const isUnreachableChannel = (error: unknown) =>
  error instanceof DiscordAPIError && (
    error.code === RESTJSONErrorCodes.UnknownChannel ||
    error.code === RESTJSONErrorCodes.MissingAccess
  );

/** Traduit l'erreur d'une collecte en phrase lisible dans Discord. */
export function describeFailure({ status, error = "" }: Pick<ScrapeOutcome, "status" | "error">): string {
  if (status === "blocked") return "son site refuse la collecte";
  if (error.startsWith("PAGE_INTROUVABLE")) return "la page des offres n'existe plus à cette adresse";
  const incomplete = error.match(/^Résultat incomplet : (\d+)\/(\d+)/);
  if (incomplete) {
    return incomplete[1] === "0"
      ? "aucune offre lue, la page a sans doute changé"
      : `${incomplete[1]} offre(s) lue(s) sur ${incomplete[2]} attendues, la page a sans doute changé`;
  }
  return error.split("\n")[0].slice(0, 200) || "cause inconnue";
}

export function buildOutageEmbed(down: readonly ScrapeOutcome[], recovered: readonly string[]): EmbedBuilder {
  const lines = [
    ...down.map((outcome) => `🔴 **${outcome.operator}** : ${describeFailure(outcome)}.`),
    ...recovered.map((operator) => `🟢 **${operator}** : la collecte refonctionne.`),
  ];
  // Seuil d'échecs et délai de masquage : voir quality.ts.
  if (down.length > 0) lines.push("", "3 collectes ratées d'affilée. Sans nouvelle lecture, ces offres quittent le site au bout de 6 h.");
  return new EmbedBuilder()
    .setTitle(down.length > 0 ? "Panne de collecte" : "Collecte rétablie")
    .setColor(down.length > 0 ? OUTAGE_COLOR : RECOVERED_COLOR)
    .setDescription(lines.join("\n"))
    .setTimestamp();
}

/** Un seul message par collecte, dans les salons réglés avec /pannes-setup. */
export const broadcastOutages = async (down: readonly ScrapeOutcome[], recovered: readonly string[]) => {
  if (down.length === 0 && recovered.length === 0) return;
  console.warn(`[Pannes] En panne : ${down.map(({ operator }) => operator).join(", ") || "aucun"}. Rétablis : ${recovered.join(", ") || "aucun"}.`);
  if (!discordClient.isReady()) return;

  const embed = buildOutageEmbed(down, recovered);
  try {
    for (const { channelId } of await prisma.outageChannel.findMany()) {
      await sendToChannel(channelId, embed, () => prisma.outageChannel.delete({ where: { channelId } }));
    }
  } catch (error) {
    console.error("[Discord] Lecture des salons de pannes impossible :", error);
  }
};
