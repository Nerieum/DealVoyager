import {
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  PermissionFlagsBits,
  REST,
  Routes,
  Team,
  type ChatInputCommandInteraction,
} from "discord.js";
import prisma from "../lib/prisma";

const token = process.env.DISCORD_BOT_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;

export const discordClient = new Client({
  intents: [GatewayIntentBits.Guilds],
});

interface Command {
  description: string;
  /** Le bot est public : les pannes ne regardent que la personne qui l'héberge. */
  ownerOnly?: boolean;
  run: (interaction: ChatInputCommandInteraction, channel: { guildId: string; channelId: string }) => Promise<string>;
}

const commands: Record<string, Command> = {
  "deal-setup": {
    description: "Reçois dans ce salon les nouveaux forfaits et les changements de prix",
    run: async (_, { guildId, channelId }) => {
      await prisma.discordSubscription.upsert({
        where: { guildId_channelId: { guildId, channelId } },
        update: {},
        create: { guildId, channelId },
      });
      return "✅ Ce salon recevra les nouveaux forfaits et les changements de prix. `/deal-stop` pour arrêter.";
    },
  },
  "deal-stop": {
    description: "Arrête les alertes de forfaits dans ce salon",
    run: async (_, { guildId, channelId }) => {
      const { count } = await prisma.discordSubscription.deleteMany({ where: { guildId, channelId } });
      return count > 0 ? "✅ Ce salon ne recevra plus les alertes." : "Ce salon ne recevait pas les alertes.";
    },
  },
  "pannes-setup": {
    description: "Signale dans ce salon les opérateurs que le site n'arrive plus à lire",
    ownerOnly: true,
    run: async (interaction, { channelId }) => {
      // Le message public prouve que le bot peut écrire ici, avant toute vraie panne.
      const { channel } = interaction;
      if (!channel?.isSendable()) return "❌ Je ne peux pas écrire dans ce type de salon.";
      try {
        await channel.send("Les pannes de collecte seront signalées ici.");
      } catch {
        return "❌ Je n'ai pas le droit d'écrire dans ce salon. Donne-moi « Voir le salon » et « Envoyer des messages », puis relance la commande.";
      }
      await prisma.outageChannel.upsert({ where: { channelId }, update: {}, create: { channelId } });
      return "✅ C'est réglé. Tu seras prévenu après 3 collectes ratées d'affilée, puis au rétablissement. `/pannes-stop` pour arrêter.";
    },
  },
  "pannes-stop": {
    description: "Arrête les alertes de pannes dans ce salon",
    ownerOnly: true,
    run: async (_, { channelId }) => {
      const { count } = await prisma.outageChannel.deleteMany({ where: { channelId } });
      return count > 0 ? "✅ Les pannes ne seront plus signalées ici." : "Les pannes n'étaient pas signalées ici.";
    },
  },
};

async function isBotOwner(userId: string): Promise<boolean> {
  const { owner } = (await discordClient.application?.fetch()) ?? {};
  return owner instanceof Team ? owner.members.has(userId) : owner?.id === userId;
}

async function handleCommand(interaction: ChatInputCommandInteraction) {
  const command = commands[interaction.commandName];
  if (!command) return;
  const { guildId, channelId } = interaction;

  // Discord attend une réponse en 3 secondes : on la réserve avant toute requête.
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  if (!guildId) {
    await interaction.editReply("Cette commande doit être utilisée sur un serveur.");
    return;
  }
  try {
    const allowed = !command.ownerOnly || await isBotOwner(interaction.user.id);
    await interaction.editReply(allowed
      ? await command.run(interaction, { guildId, channelId })
      : "Cette commande est réservée à la personne qui héberge le bot.");
  } catch (error) {
    console.error(`[Discord] /${interaction.commandName} a échoué :`, error);
    await interaction.editReply("❌ Une erreur est survenue. Réessaie dans un instant.");
  }
}

export const initDiscordBot = async () => {
  if (!token || !clientId || token === "ton_token_ici") {
    console.log(
      "Discord Bot ignoré : DISCORD_BOT_TOKEN non configuré ou par défaut.",
    );
    return;
  }

  try {
    await new REST({ version: "10" }).setToken(token).put(Routes.applicationCommands(clientId), {
      body: Object.entries(commands).map(([name, { description }]) => ({
        name,
        description,
        default_member_permissions: PermissionFlagsBits.ManageGuild.toString(),
      })),
    });
    console.log(`[Discord] Commandes enregistrées : ${Object.keys(commands).map((name) => `/${name}`).join(", ")}`);
  } catch (error) {
    console.error("[Discord] Enregistrement des commandes impossible :", error);
  }

  discordClient.once(Events.ClientReady, (client) => {
    console.log(`📡 Discord Bot connecté en tant que ${client.user.tag}`);
  });
  discordClient.on(Events.InteractionCreate, (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    handleCommand(interaction).catch((error) => {
      console.error("[Discord] Réponse à une commande impossible :", error);
    });
  });
  // Sans écouteur, une erreur réseau du client arrêterait le processus.
  discordClient.on(Events.Error, (error) => {
    console.error("[Discord Client] Erreur non gérée :", error);
  });

  try {
    await discordClient.login(token);
  } catch (error) {
    console.error("Impossible de se connecter au bot Discord :", error);
  }
};
