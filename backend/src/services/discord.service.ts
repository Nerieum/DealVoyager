import { DiscordAPIError, EmbedBuilder, RESTJSONErrorCodes, type TextChannel } from "discord.js";
import { discordClient } from "../discord";
import prisma from "../lib/prisma";
import type { Prisma } from "../generated/prisma/client.js";

type Plan = Prisma.MobilePlanGetPayload<{}>;

export type DealChange =
  | { type: "NEW"; plan: Plan }
  | { type: "UPDATE"; plan: Plan; previous: Plan };

const SITE_URL = "https://deal.doalo.fr";
const EMBED_COLOR = 0xffd60a;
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
    for (const subscription of await prisma.discordSubscription.findMany()) {
      await sendToSubscription(subscription, embed);
    }
  } catch (error) {
    console.error("[Discord] Lecture des abonnements impossible :", error);
  }
};

async function sendToSubscription(subscription: { id: number; channelId: string }, embed: EmbedBuilder) {
  try {
    const channel = await discordClient.channels.fetch(subscription.channelId);
    if (channel?.isTextBased()) await (channel as TextChannel).send({ embeds: [embed] });
  } catch (error) {
    if (isUnreachableChannel(error)) {
      await prisma.discordSubscription.delete({ where: { id: subscription.id } });
      console.warn(`[Discord] Salon ${subscription.channelId} supprimé ou inaccessible : abonnement retiré.`);
      return;
    }
    console.error(`[Discord] Envoi impossible au salon ${subscription.channelId} :`, error);
  }
}

export const isUnreachableChannel = (error: unknown) =>
  error instanceof DiscordAPIError && (
    error.code === RESTJSONErrorCodes.UnknownChannel ||
    error.code === RESTJSONErrorCodes.MissingAccess
  );

/** Alerte d'exploitation, envoyée seulement si DISCORD_ADMIN_CHANNEL_ID est défini. */
export const sendAdminAlert = async (message: string) => {
  console.warn(`[Alerte] ${message}`);
  const channelId = process.env.DISCORD_ADMIN_CHANNEL_ID;
  if (!channelId || !discordClient.isReady()) return;
  try {
    const channel = await discordClient.channels.fetch(channelId);
    if (channel?.isTextBased()) await (channel as TextChannel).send(message.slice(0, 1900));
  } catch (error) {
    console.error("[Discord] Alerte d'exploitation non envoyée :", error);
  }
};
