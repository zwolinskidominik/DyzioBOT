import { giveawayMessages, giveawayError } from '../../i18n/messages/giveaway';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Message,
  TextChannel,
  ChatInputCommandInteraction,
  MessageFlags,
} from 'discord.js';
import type { ICommandOptions } from '../../interfaces/Command';
import {
  createGiveaway,
  editGiveaway,
  deleteGiveaway,
  endGiveaway,
  listActiveGiveaways,
  rerollGiveaway,
  getAdditionalNote,
  getMultipliersNote,
} from '../../services/giveawayService';
import { createBaseEmbed, createErrorEmbed } from '../../utils/embedHelpers';
import { COLORS } from '../../config/constants/colors';
import { getBotConfig } from '../../config/bot';
import logger from '../../utils/logger';

export const data = new SlashCommandBuilder()
  .setName('giveaway')
  .setDescription('Create and manage giveaways with prizes 🎁').setDescriptionLocalizations({ pl: 'Twórz i zarządzaj konkursami z nagrodami 🎁' })
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand((subcommand) =>
    subcommand
      .setName('create')
      .setDescription('Creates a new giveaway').setDescriptionLocalizations({ pl: 'Tworzy nowy giveaway' })
      .addStringOption((option) =>
        option.setName('prize').setDescription('Giveaway prize').setDescriptionLocalizations({ pl: 'Nagroda giveawayu' }).setRequired(true)
      )
      .addStringOption((option) =>
        option.setName('description').setDescription('Giveaway text').setDescriptionLocalizations({ pl: 'Treść giveawayu' }).setRequired(true)
      )
      .addIntegerOption((option) =>
        option.setName('winners').setDescription('Number of winners').setDescriptionLocalizations({ pl: 'Liczba wygranych' }).setRequired(true)
      )
      .addStringOption((option) =>
        option
          .setName('end_date')
          .setDescription('Giveaway end date (format: DD.MM.YYYY HH:mm)').setDescriptionLocalizations({ pl: 'Data zakończenia giveawayu (format: DD.MM.YYYY HH:mm)' })
          .setRequired(true)
      )
      .addRoleOption((option) =>
        option.setName('ping').setDescription('Role to ping (optional)').setDescriptionLocalizations({ pl: 'Rola do pingowania (opcjonalnie)' }).setRequired(false)
      )
      .addRoleOption((option) =>
        option
          .setName('multiplier_role')
          .setDescription('Role with a multiplier ONLY for this giveaway (optional)').setDescriptionLocalizations({ pl: 'Rola z mnożnikiem TYLKO dla tego giveawaya (opcjonalnie)' })
          .setRequired(false)
      )
      .addIntegerOption((option) =>
        option
          .setName('multiplier')
          .setDescription('Multiplier for the role above (default 2)').setDescriptionLocalizations({ pl: 'Mnożnik dla powyższej roli (domyślnie 2)' })
          .setMinValue(2)
          .setMaxValue(10)
          .setRequired(false)
      )
      .addAttachmentOption((option) =>
        option
          .setName('image')
          .setDescription('Embed image (optional)').setDescriptionLocalizations({ pl: 'Zdjęcie do embeda (opcjonalnie)' })
          .setRequired(false)
      )
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('edit')
      .setDescription('Edits an existing giveaway').setDescriptionLocalizations({ pl: 'Edytuje istniejący giveaway' })
      .addStringOption((option) =>
        option.setName('id').setDescription('ID of the giveaway to edit').setDescriptionLocalizations({ pl: 'ID giveawayu do edycji' }).setRequired(true)
      )
      .addStringOption((option) =>
        option.setName('prize').setDescription('New giveaway prize').setDescriptionLocalizations({ pl: 'Nowa nagroda giveawayu' }).setRequired(false)
      )
      .addStringOption((option) =>
        option.setName('description').setDescription('New giveaway text').setDescriptionLocalizations({ pl: 'Nowa treść giveawayu' }).setRequired(false)
      )
      .addIntegerOption((option) =>
        option
          .setName('winners')
          .setDescription('New number of winners').setDescriptionLocalizations({ pl: 'Nowa liczba wygranych' })
          .setRequired(false)
      )
      .addStringOption((option) =>
        option
          .setName('end_date')
          .setDescription('New giveaway end date (format: DD.MM.YYYY HH:mm)').setDescriptionLocalizations({ pl: 'Nowa data zakończenia giveawayu (format: DD.MM.YYYY HH:mm)' })
          .setRequired(false)
      )
      .addRoleOption((option) =>
        option
          .setName('ping')
          .setDescription('New role to ping (optional)').setDescriptionLocalizations({ pl: 'Nowa rola do pingowania (opcjonalnie)' })
          .setRequired(false)
      )
      .addAttachmentOption((option) =>
        option
          .setName('image')
          .setDescription('New embed image (optional)').setDescriptionLocalizations({ pl: 'Nowe zdjęcie do embeda (opcjonalnie)' })
          .setRequired(false)
      )
      .addBooleanOption((option) =>
        option
          .setName('remove_image')
          .setDescription('Remove the image from the embed').setDescriptionLocalizations({ pl: 'Usuń zdjęcie z embeda' })
          .setRequired(false)
      )
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('remove')
      .setDescription('Deletes an existing giveaway').setDescriptionLocalizations({ pl: 'Usuwa istniejący giveaway' })
      .addStringOption((option) =>
        option.setName('id').setDescription('ID of the giveaway to delete').setDescriptionLocalizations({ pl: 'ID giveawayu do usunięcia' }).setRequired(true)
      )
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('end')
      .setDescription('Ends a running giveaway and draws the winners').setDescriptionLocalizations({ pl: 'Kończy działający giveaway i losuje zwycięzców' })
      .addStringOption((option) =>
        option.setName('id').setDescription('ID of the giveaway to end').setDescriptionLocalizations({ pl: 'ID giveawayu do zakończenia' }).setRequired(true)
      )
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('list').setDescription('Shows the list of active giveaways').setDescriptionLocalizations({ pl: 'Wyświetla listę aktywnych giveawayów' })
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('reroll')
      .setDescription('Draws new winners for an ended giveaway').setDescriptionLocalizations({ pl: 'Losuje nowych zwycięzców dla zakończonego giveawayu' })
      .addStringOption((option) =>
        option.setName('id').setDescription('ID of the giveaway to reroll').setDescriptionLocalizations({ pl: 'ID giveawayu do rerollu' }).setRequired(true)
      )
  );

export const options = {
  userPermissions: [PermissionFlagsBits.Administrator],
};

export async function run({ interaction }: ICommandOptions): Promise<void> {
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = giveawayMessages[lang];
  const subcommand = interaction.options.getSubcommand();

  try {
    switch (subcommand) {
      case 'create':
        await handleCreateGiveaway(interaction);
        break;
      case 'edit':
        await handleEditGiveaway(interaction);
        break;
      case 'remove':
        await handleDeleteGiveaway(interaction);
        break;
      case 'end':
        await handleEndGiveaway(interaction);
        break;
      case 'list':
        await handleListGiveaways(interaction);
        break;
      case 'reroll':
        await handleRerollGiveaway(interaction);
        break;
      default:
        await interaction.reply({
          embeds: [createErrorEmbed(messages.unknownSubcommand)],
          flags: MessageFlags.Ephemeral,
        });
    }
  } catch (error) {
    logger.error(`Błąd w komendzie giveaway (${subcommand}): ${error}`);

    try {
      const errorEmbed = createErrorEmbed(messages.operationError);

      if (interaction.deferred) {
        await interaction.editReply({ embeds: [errorEmbed] });
      } else {
        await interaction.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
      }
    } catch (replyError) {
      logger.error(`Nie można odpowiedzieć na interakcję: ${replyError}`);
    }
  }
}

function getTimestamp(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}

/**
 * Parse a date string in "DD.MM.YYYY HH:mm" format.
 * Returns a Date object or undefined if the format is invalid.
 */
function parseEndDate(input: string): Date | undefined {
  const match = input.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})$/);
  if (!match) return undefined;

  const [, dayStr, monthStr, yearStr, hourStr, minuteStr] = match;
  const day = parseInt(dayStr, 10);
  const month = parseInt(monthStr, 10) - 1; // JS months are 0-indexed
  const year = parseInt(yearStr, 10);
  const hour = parseInt(hourStr, 10);
  const minute = parseInt(minuteStr, 10);

  if (month < 0 || month > 11 || day < 1 || day > 31 || hour > 23 || minute > 59) return undefined;

  const date = new Date(year, month, day, hour, minute, 0, 0);
  // Validate that Date constructor didn't overflow (e.g. 31.02 → 03.03)
  if (date.getDate() !== day || date.getMonth() !== month || date.getFullYear() !== year) return undefined;

  return date;
}

async function handleCreateGiveaway(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = giveawayMessages[lang];

  const prize = interaction.options.getString('prize', true);
  const description = interaction.options.getString('description', true);
  const winnersCount = interaction.options.getInteger('winners', true);
  const endDateStr = interaction.options.getString('end_date', true);
  const pingRole = interaction.options.getRole('ping');
  const multiplierRole = interaction.options.getRole('multiplier_role');
  const multiplier = interaction.options.getInteger('multiplier') || 2;
  const imageAttachment = interaction.options.getAttachment('image');
  const imageUrl = imageAttachment?.url || undefined;

  const endTime = parseEndDate(endDateStr);
  if (!endTime) {
    await interaction.editReply({
      embeds: [createErrorEmbed(messages.badEndDate)],
    });
    return;
  }
  if (endTime.getTime() <= Date.now()) {
    await interaction.editReply({
      embeds: [createErrorEmbed(messages.endDateFuture)],
    });
    return;
  }

  const timestamp = getTimestamp(endTime);

  let roleMultipliers: Record<string, number> | undefined;
  if (multiplierRole && multiplier > 1) {
    roleMultipliers = { [multiplierRole.id]: multiplier };
  }

  const additionalNote = await getAdditionalNote(interaction.guild!.id);
  const multipliersNote = await getMultipliersNote(interaction.guild!.id, roleMultipliers, lang);

  // Build placeholder embed + buttons, then send message to get messageId
  const placeholderEmbed = createBaseEmbed({
    description: messages.activeDescription(prize, description, additionalNote, multipliersNote, timestamp, timestamp, interaction.user.id, winnersCount),
    footerText: `Giveaway`,
    color: COLORS.GIVEAWAY,
    image: imageUrl,
  });

  const {
    emojis: {
      giveaway: { join: joinEmoji, list: listEmoji },
    },
  } = getBotConfig(interaction.client.application!.id);

  const joinButton = new ButtonBuilder()
    .setCustomId(`giveaway_join_placeholder`)
    .setLabel(messages.joinButton)
    .setEmoji(joinEmoji)
    .setStyle(ButtonStyle.Secondary);

  const countButton = new ButtonBuilder()
    .setCustomId(`giveaway_count_placeholder`)
    .setLabel(messages.emptyList)
    .setEmoji(listEmoji)
    .setStyle(ButtonStyle.Secondary);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(joinButton, countButton);
  const content = `${pingRole ? `<@&${pingRole.id}>\n` : ''}`;

  const channel = interaction.channel as TextChannel;
  const giveawayMessage = await channel.send({
    content,
    embeds: [placeholderEmbed],
    components: [row],
    allowedMentions: { parse: [], roles: pingRole ? [pingRole.id] : [] },
  });

  const result = await createGiveaway({
    guildId: interaction.guild!.id,
    channelId: interaction.channel!.id,
    messageId: giveawayMessage.id,
    prize,
    description,
    winnersCount,
    endTime,
    hostId: interaction.user.id,
    pingRoleId: pingRole ? pingRole.id : undefined,
    imageUrl,
    roleMultipliers,
  });

  if (!result.ok) {
    await giveawayMessage.delete().catch(() => null);
    await interaction.editReply({ embeds: [createErrorEmbed(giveawayError(lang, result))] });
    return;
  }

  const ga = result.data;

  // Update message with real giveaway ID in buttons + footer
  const realEmbed = createBaseEmbed({
    description: messages.activeDescription(prize, description, additionalNote, multipliersNote, timestamp, timestamp, interaction.user.id, winnersCount),
    footerText: `Giveaway ID: ${ga.giveawayId}`,
    color: COLORS.GIVEAWAY,
    image: imageUrl,
  });

  const realJoinButton = new ButtonBuilder()
    .setCustomId(`giveaway_join_${ga.giveawayId}`)
    .setLabel(messages.joinButton)
    .setEmoji(joinEmoji)
    .setStyle(ButtonStyle.Secondary);

  const realCountButton = new ButtonBuilder()
    .setCustomId(`giveaway_count_${ga.giveawayId}`)
    .setLabel(messages.emptyList)
    .setEmoji(listEmoji)
    .setStyle(ButtonStyle.Secondary);

  const realRow = new ActionRowBuilder<ButtonBuilder>().addComponents(realJoinButton, realCountButton);
  await giveawayMessage.edit({ embeds: [realEmbed], components: [realRow] });

  const confirmEmbed = createBaseEmbed({
    title: messages.createdTitle,
    description: messages.createdDescription(prize, timestamp, ga.giveawayId),
    color: COLORS.GIVEAWAY,
  });

  await interaction.editReply({ embeds: [confirmEmbed] });
}

async function handleEditGiveaway(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = giveawayMessages[lang];

  const giveawayId = interaction.options.getString('id', true);
  const newPrize = interaction.options.getString('prize');
  const newDescription = interaction.options.getString('description');
  const newWinners = interaction.options.getInteger('winners');
  const newEndDateStr = interaction.options.getString('end_date');
  const newPingRole = interaction.options.getRole('ping');
  const newImageAttachment = interaction.options.getAttachment('image');
  const removeImage = interaction.options.getBoolean('remove_image') ?? false;
  const newImageUrl = newImageAttachment ? newImageAttachment.url : removeImage ? '' : undefined;

  let newEndTime: Date | undefined;
  if (newEndDateStr) {
    newEndTime = parseEndDate(newEndDateStr);
    if (!newEndTime) {
      await interaction.editReply({
        embeds: [createErrorEmbed(messages.badEndDate)],
      });
      return;
    }
    if (newEndTime.getTime() <= Date.now()) {
      await interaction.editReply({
        embeds: [createErrorEmbed(messages.endDateFuture)],
      });
      return;
    }
  }

  const result = await editGiveaway(giveawayId, interaction.guild!.id, {
    prize: newPrize ?? undefined,
    description: newDescription ?? undefined,
    winnersCount: newWinners ?? undefined,
    endTime: newEndTime,
    pingRoleId: newPingRole?.id,
    imageUrl: newImageUrl,
  });

  if (!result.ok) {
    await interaction.editReply({ embeds: [createErrorEmbed(giveawayError(lang, result))] });
    return;
  }

  const ga = result.data;

  // Update Discord message
  const channel = interaction.guild!.channels.cache.get(ga.channelId) as TextChannel | undefined;
  if (channel) {
    let giveawayMessage: Message | undefined;
    try {
      giveawayMessage = await channel.messages.fetch(ga.messageId);
    } catch (err) {
      logger.warn(`Nie udało się pobrać wiadomości giveaway: ${err}`);
    }

    if (giveawayMessage) {
      const additionalNote = await getAdditionalNote(interaction.guild!.id);
      const multipliersNote = await getMultipliersNote(interaction.guild!.id, ga.roleMultipliers, lang);
      const timestamp = getTimestamp(ga.endTime);
      const updatedEmbed = createBaseEmbed({
        description: messages.activeDescription(ga.prize, ga.description, additionalNote, multipliersNote, timestamp, timestamp, ga.hostId, ga.winnersCount),
        footerText: `Giveaway ID: ${ga.giveawayId}`,
        color: COLORS.GIVEAWAY,
        image: ga.imageUrl,
      });
      await giveawayMessage.edit({ embeds: [updatedEmbed] });
    }
  }

  const timestamp = getTimestamp(ga.endTime);
  const confirmEmbed = createBaseEmbed({
    title: messages.editedTitle,
    description: messages.editedDescription(ga.giveawayId, ga.prize, timestamp),
    color: COLORS.GIVEAWAY,
  });

  await interaction.editReply({ embeds: [confirmEmbed] });
  logger.info(`Zaktualizowano giveaway (ID: ${giveawayId}) przez ${interaction.user.tag}`);
}

async function handleDeleteGiveaway(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = giveawayMessages[lang];

  const giveawayId = interaction.options.getString('id', true);
  const result = await deleteGiveaway(giveawayId, interaction.guild!.id);

  if (!result.ok) {
    await interaction.editReply({ embeds: [createErrorEmbed(giveawayError(lang, result))] });
    return;
  }

  const { messageId, channelId } = result.data;

  const channel = interaction.guild!.channels.cache.get(channelId) as TextChannel | undefined;
  if (channel) {
    try {
      const message = await channel.messages.fetch(messageId);
      if (message) await message.delete();
    } catch (err) {
      logger.warn(`Nie udało się usunąć wiadomości giveawayu (ID: ${messageId}): ${err}`);
    }
  } else {
    logger.warn(`Kanał o ID ${channelId} nie został znaleziony.`);
  }

  const confirmEmbed = createBaseEmbed({
    title: messages.deletedTitle,
    description: messages.deletedDescription(giveawayId),
    color: COLORS.GIVEAWAY,
  });

  await interaction.editReply({ embeds: [confirmEmbed] });
  logger.info(`Usunięto giveaway (ID: ${giveawayId}) przez ${interaction.user.tag}`);
}

async function handleEndGiveaway(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = giveawayMessages[lang];

  const giveawayId = interaction.options.getString('id', true);
  const result = await endGiveaway(giveawayId, interaction.guild!.id);

  if (!result.ok) {
    await interaction.editReply({ embeds: [createErrorEmbed(giveawayError(lang, result))] });
    return;
  }

  const { giveaway: ga, winnerIds } = result.data;

  const channel = interaction.guild!.channels.cache.get(ga.channelId) as TextChannel | undefined;
  if (!channel) {
    await interaction.editReply({
      embeds: [createErrorEmbed(messages.channelMissing)],
    });
    return;
  }

  let giveawayMessage: Message | undefined;
  try {
    giveawayMessage = await channel.messages.fetch(ga.messageId);
  } catch (err) {
    logger.warn(`Nie udało się pobrać wiadomości giveaway: ${err}`);
    await interaction.editReply({ embeds: [createErrorEmbed(messages.messageMissing)] });
    return;
  }

  // Resolve winner mentions
  const winnersText = winnerIds.length
    ? winnerIds.map((id) => `<@${id}>`).join(', ')
    : messages.noWinners;

  const participantsCount = ga.participants.length;
  const timestamp = getTimestamp(ga.endTime);

  const updatedEmbed = createBaseEmbed({
    description: messages.endedDescription(ga.prize, ga.description, timestamp, ga.hostId, participantsCount, winnersText),
    footerText: `Giveaway ID: ${ga.giveawayId}`,
    color: COLORS.GIVEAWAY_ENDED,
    image: ga.imageUrl,
  });

  const {
    emojis: {
      giveaway: { list: listEmoji },
    },
  } = getBotConfig(interaction.client.application!.id);

  const participantsButton = new ButtonBuilder()
    .setCustomId(`giveaway_count_${ga.giveawayId}`)
    .setLabel(messages.participants(new Set(ga.participants).size))
    .setEmoji(listEmoji)
    .setStyle(ButtonStyle.Secondary);

  const endedRow = new ActionRowBuilder<ButtonBuilder>().addComponents(participantsButton);

  await giveawayMessage.edit({
    content: messages.endedAnnouncement,
    embeds: [updatedEmbed],
    components: [endedRow],
  });

  {
    const winnerContent = winnerIds.length
      ? messages.congratulate(winnerIds.map((id) => `<@${id}>`).join(', '), ga.prize)
      : messages.noEntries;
    // ga.prize to tekst wpisany przez admina - allow-list tylko realnych zwycięzców,
    // żeby "@everyone" wklejone w nazwę nagrody nie wywołało masowego pingu.
    const winnerAllowedMentions = { parse: [] as const, users: winnerIds };
    let sent = false;
    try {
      await giveawayMessage.reply({ content: winnerContent, allowedMentions: winnerAllowedMentions });
      sent = true;
    } catch (err) {
      logger.warn(`End giveaway: reply nie wysłany (spróbuję channel.send): ${err}`);
    }
    if (!sent) {
      try {
        await (channel as TextChannel).send({
          content: winnerContent,
          reply: { messageReference: giveawayMessage.id },
          allowedMentions: winnerAllowedMentions,
        });
      } catch (fallbackErr) {
        logger.error(`End giveaway: channel.send także nieudane: ${fallbackErr}`);
      }
    }
  }

  const confirmEmbed = createBaseEmbed({
    title: messages.endedTitle,
    description: messages.endedConfirmation(giveawayId, ga.prize, winnersText),
    color: COLORS.GIVEAWAY_ENDED,
  });

  await interaction.editReply({ embeds: [confirmEmbed] });
  logger.info(`Zakończono giveaway (ID: ${giveawayId}) przez ${interaction.user.tag}`);
}

async function handleListGiveaways(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = giveawayMessages[lang];

  const result = await listActiveGiveaways(interaction.guild!.id);

  if (!result.ok) {
    await interaction.editReply({ embeds: [createErrorEmbed(giveawayError(lang, result))] });
    return;
  }

  const list = result.data;
  const description = list
    .map((g) => {
      const timestamp = getTimestamp(g.endTime);
      return messages.activeListEntry(g.giveawayId, g.prize, g.winnersCount, timestamp, timestamp, g.participantsCount);
    })
    .join('\n\n');

  const embed = createBaseEmbed({
    title: messages.activeTitle,
    description,
    color: COLORS.GIVEAWAY,
    footerText: messages.activeCount(list.length),
  });

  await interaction.editReply({ embeds: [embed] });
}

async function handleRerollGiveaway(interaction: ChatInputCommandInteraction): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = giveawayMessages[lang];

  const giveawayId = interaction.options.getString('id', true);
  const result = await rerollGiveaway(giveawayId, interaction.guild!.id);

  if (!result.ok) {
    await interaction.editReply({ embeds: [createErrorEmbed(giveawayError(lang, result))] });
    return;
  }

  const { giveaway: ga, winnerIds } = result.data;

  const channel = interaction.guild!.channels.cache.get(ga.channelId) as TextChannel | undefined;
  if (!channel) {
    await interaction.editReply({
      embeds: [createErrorEmbed(messages.channelMissing)],
    });
    return;
  }

  let giveawayMessage: Message | undefined;
  try {
    giveawayMessage = await channel.messages.fetch(ga.messageId);
  } catch (err) {
    logger.warn(`Nie udało się pobrać wiadomości giveaway: ${err}`);
    await interaction.editReply({ embeds: [createErrorEmbed(messages.messageMissing)] });
    return;
  }

  const winnersText = winnerIds.length
    ? winnerIds.map((id) => `<@${id}>`).join(', ')
    : messages.noWinners;

  const timestamp = getTimestamp(ga.endTime);

  const updatedEmbed = createBaseEmbed({
    description: messages.rerollDescription(ga.prize, ga.description, timestamp, ga.hostId, ga.participants.length, winnersText),
    footerText: `Giveaway ID: ${ga.giveawayId}`,
    color: COLORS.GIVEAWAY_ENDED,
    image: ga.imageUrl,
  });

  const {
    emojis: {
      giveaway: { list: rerollListEmoji },
    },
  } = getBotConfig(interaction.client.application!.id);

  const rerollParticipantsButton = new ButtonBuilder()
    .setCustomId(`giveaway_count_${ga.giveawayId}`)
    .setLabel(messages.participants(new Set(ga.participants).size))
    .setEmoji(rerollListEmoji)
    .setStyle(ButtonStyle.Secondary);

  const rerollRow = new ActionRowBuilder<ButtonBuilder>().addComponents(rerollParticipantsButton);

  await giveawayMessage.edit({
    content: messages.endedAnnouncement,
    embeds: [updatedEmbed],
    components: [rerollRow],
  });

  {
    const winnerContent = winnerIds.length
      ? messages.congratulateReroll(winnerIds.map((id) => `<@${id}>`).join(', '), ga.prize)
      : messages.notEnoughParticipants;
    const winnerAllowedMentions = { parse: [] as const, users: winnerIds };
    let sent = false;
    try {
      await giveawayMessage.reply({ content: winnerContent, allowedMentions: winnerAllowedMentions });
      sent = true;
    } catch (err) {
      logger.warn(`Reroll giveaway: reply nie wysłany (spróbuję channel.send): ${err}`);
    }
    if (!sent) {
      try {
        await (channel as TextChannel).send({
          content: winnerContent,
          reply: { messageReference: giveawayMessage.id },
          allowedMentions: winnerAllowedMentions,
        });
      } catch (fallbackErr) {
        logger.error(`Reroll giveaway: channel.send także nieudane: ${fallbackErr}`);
      }
    }
  }

  const confirmEmbed = createBaseEmbed({
    title: messages.rerollTitle,
    description: messages.rerollConfirmation(giveawayId, ga.prize, winnersText),
    color: COLORS.GIVEAWAY_ENDED,
  });

  await interaction.editReply({ embeds: [confirmEmbed] });
}
