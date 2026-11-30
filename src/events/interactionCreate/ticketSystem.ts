import { ticketMessages } from '../../i18n/messages/tickets';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import type { Lang } from '../../i18n';
import {
  ButtonBuilder,
  ActionRowBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  AttachmentBuilder,
  Interaction,
  StringSelectMenuInteraction,
  ButtonInteraction,
  GuildMember,
  TextChannel,
  CategoryChannel,
  MessageFlags,
  OverwriteType,
} from 'discord.js';
import { ITicketType } from '../../interfaces/Models';
import { createBaseEmbed } from '../../utils/embedHelpers';
import { getTicketBannerAttachment } from '../../utils/ticketBannerRenderer';
import { finalizeTicketClosure } from '../../utils/ticketClosure';
import {
  validateTicketCreation,
  takeTicket,
  registerTicketChannel,
  getStaffRoleIdsForChannel,
  getTicketState,
} from '../../services/ticketService';
import logger from '../../utils/logger';

const BUTTON_IDS = {
  TAKE_TICKET: 'zajmij-zgloszenie',
  CLOSE_TICKET: 'zamknij-zgloszenie',
  CONFIRM_CLOSE: 'potwierdz-zamkniecie',
  CANCEL_CLOSE: 'anuluj-zamkniecie',
};

const TICKET_CLOSE_DELAY = 5_000;

export default async function run(interaction: Interaction): Promise<void | boolean> {
  try {
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket-menu') {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await handleTicketCreation(interaction);
      return;
    }

    if (interaction.isButton()) {
      switch (interaction.customId) {
        case BUTTON_IDS.TAKE_TICKET:
          await interaction.deferUpdate();
          await handleTakeTicket(interaction);
          break;
        case BUTTON_IDS.CLOSE_TICKET:
          await interaction.deferUpdate();
          await handleCloseTicket(interaction);
          break;
        case BUTTON_IDS.CONFIRM_CLOSE:
          await interaction.deferUpdate();
          await handleConfirmClose(interaction);
          break;
        case BUTTON_IDS.CANCEL_CLOSE:
          await interaction.deferUpdate();
          await handleCancelClose(interaction);
          break;
      }
    }
  } catch (error) {
    logger.error(`Błąd w systemie ticketów: ${error}`);
  }
}

async function handleTicketCreation(interaction: StringSelectMenuInteraction): Promise<void> {
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = ticketMessages[lang];
  const guildId = interaction.guild?.id;
  if (!guildId) {
    await interaction.editReply({
      content: messages.guildOnly,
    });
    return;
  }

  const selectedTypeId = interaction.values[0];
  const result = await validateTicketCreation(
    guildId,
    selectedTypeId,
    interaction.user.id,
    interaction.user.username,
    lang,
  );

  if (!result.ok) {
    await interaction.editReply({ content: result.message });
    return;
  }

  const { categoryId, ticketType, channelName } = result.data;

  const categoryChannel = interaction.guild?.channels.cache.get(categoryId);
  const isCategory = categoryChannel?.type === ChannelType.GuildCategory;

  if (!isCategory) {
    await interaction.editReply({
      content: messages.categoryMissing,
    });
    return;
  }

  let ticketChannel: TextChannel | null = null;
  try {
    ticketChannel = await createTicketChannel(
      interaction,
      channelName,
      categoryChannel as CategoryChannel,
      ticketType,
    );
  } catch (error) {
    logger.error(`Błąd podczas tworzenia ticketu: ${error}`);
    await interaction.editReply({
      content: messages.creationError,
    });
    return;
  }

  await registerTicketChannel(ticketChannel.id, guildId, ticketType.id, interaction.user.id);

  try {
    await sendTicketMessages(interaction, ticketChannel, ticketType);
  } catch (error) {
    logger.warn(`Nie udało się wysłać wiadomości powitalnych dla ticketu: ${error}`);
  }

  await interaction.editReply({
    content: messages.created(String(ticketChannel)),
  });
}

function createTicketButtons(lang: Lang): ActionRowBuilder<ButtonBuilder> {
  const messages = ticketMessages[lang];
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(BUTTON_IDS.TAKE_TICKET)
      .setLabel(messages.claim)
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(BUTTON_IDS.CLOSE_TICKET)
      .setLabel(messages.close)
      .setStyle(ButtonStyle.Danger)
  );
}

function createConfirmButtons(lang: Lang): ActionRowBuilder<ButtonBuilder> {
  const messages = ticketMessages[lang];
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(BUTTON_IDS.CONFIRM_CLOSE)
      .setLabel(messages.confirmClose)
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(BUTTON_IDS.CANCEL_CLOSE)
      .setLabel(messages.cancel)
      .setStyle(ButtonStyle.Secondary)
  );
}

function hasStaffRole(member: GuildMember, roleIds: string[]): boolean {
  if (roleIds.length === 0) return false;
  return member.roles.cache.some((role) => roleIds.includes(role.id));
}

interface TicketAccess {
  isStaff: boolean;
  isCreator: boolean;
}

/**
 * Kto może zajmować / zamykać zgłoszenie.
 *
 * - Osoby z uprawnieniem „Zarządzanie kanałami" (administracja serwera) - zawsze, nawet bez roli
 *   obsługi z konfiguracji ticketów.
 * - Role obsługi i twórca z zapisu TicketState. Zgłoszenia otwarte, zanim bot zaczął ten zapis
 *   prowadzić (albo których typ usunięto z konfiguracji), nie mają go - wtedy odczytujemy to samo
 *   z uprawnień kanału, które bot ustawia przy tworzeniu zgłoszenia: role z dostępem = obsługa,
 *   członek z dostępem = twórca. Bez tego nikt nie mógł zamknąć takiego zgłoszenia przyciskiem.
 */
async function resolveTicketAccess(interaction: ButtonInteraction, channelId: string): Promise<TicketAccess> {
  const member = interaction.member as GuildMember;
  const guildId = interaction.guild!.id;

  const [staffRoleIds, stateResult] = await Promise.all([
    getStaffRoleIdsForChannel(guildId, channelId),
    getTicketState(channelId),
  ]);
  const creatorId = stateResult.ok ? stateResult.data.creatorId : null;

  const overwrites =
    interaction.channel && 'permissionOverwrites' in interaction.channel
      ? [...interaction.channel.permissionOverwrites.cache.values()].filter((o) =>
          o.allow.has(PermissionFlagsBits.ViewChannel),
        )
      : [];

  const roleIds =
    staffRoleIds.length > 0
      ? staffRoleIds
      : overwrites.filter((o) => o.type === OverwriteType.Role && o.id !== guildId).map((o) => o.id);

  const isManager = member.permissions?.has?.(PermissionFlagsBits.ManageChannels) === true;
  const isCreator = creatorId
    ? creatorId === interaction.user.id
    : overwrites.some((o) => o.type === OverwriteType.Member && o.id === interaction.user.id);

  return { isStaff: isManager || hasStaffRole(member, roleIds), isCreator };
}

function createAttachmentFromBuffer(buffer: Buffer, filename: string): AttachmentBuilder {
  return new AttachmentBuilder(buffer, { name: filename });
}

async function createTicketChannel(
  interaction: StringSelectMenuInteraction,
  channelName: string,
  categoryChannel: CategoryChannel,
  ticketType: ITicketType,
): Promise<TextChannel> {
  const roleOverwrites = ticketType.roleIds.map((roleId) => ({
    id: roleId,
    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
    type: 0 as const,
  }));

  return await interaction.guild!.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: categoryChannel.id,
    permissionOverwrites: [
      {
        id: interaction.guild!.id,
        deny: [PermissionFlagsBits.ViewChannel],
        type: 0,
      },
      {
        id: interaction.user.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
        type: 1,
      },
      ...roleOverwrites,
    ],
  });
}

async function sendTicketMessages(
  interaction: StringSelectMenuInteraction,
  channel: TextChannel,
  ticketType: ITicketType,
): Promise<void> {
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = ticketMessages[lang];
  const attachment = await getTicketBannerAttachment(ticketType, lang);
  const ticketImage = attachment ? createAttachmentFromBuffer(attachment.buffer, attachment.filename) : null;

  const description = (ticketType.description || messages.welcome).replace(
    /\{user\}/g,
    `${interaction.user}`,
  );

  const welcomeEmbed = createBaseEmbed({
    title: ticketType.name,
    description,
    color: ticketType.color,
    thumbnail: ticketType.thumbnail || interaction.guild?.iconURL() || undefined,
    ...(attachment ? { image: `attachment://${attachment.filename}` } : {}),
    footerText: messages.openedBy(interaction.user.tag),
    footerIcon: interaction.user.displayAvatarURL(),
  }).setTimestamp();

  const staffPing =
    ticketType.roleIds.length > 0
      ? `||${ticketType.roleIds.map((id) => `<@&${id}>`).join(' ')}||`
      : undefined;

  if (staffPing) {
    // ticketType.roleIds pochodzi z configu admina - allow-list tylko tych ról,
    // żeby ewentualny błąd/manipulacja przy zapisie roleId nie wywołała @everyone.
    await channel.send({
      content: staffPing,
      flags: ['SuppressEmbeds'],
      allowedMentions: { parse: [], roles: ticketType.roleIds },
    });
  }

  await channel.send({
    embeds: [welcomeEmbed],
    ...(ticketImage ? { files: [ticketImage] } : {}),
    components: [createTicketButtons(lang)],
  });
}

async function handleTakeTicket(interaction: ButtonInteraction): Promise<void> {
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = ticketMessages[lang];
  const channelId = interaction.channel?.id;
  if (!channelId) return;

  const { isStaff } = await resolveTicketAccess(interaction, channelId);

  if (!isStaff) {
    await interaction.followUp({
      content: messages.claimDenied,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  try {
    const result = await takeTicket(channelId, interaction.guild!.id, interaction.user.id, lang);

    if (!result.ok) {
      await interaction.followUp({
        content: result.message,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await updateTakeTicketButton(interaction, lang);

    await interaction.followUp({
      content: messages.claimedBy(String(interaction.user)),
    });
  } catch (error) {
    logger.error(`Błąd podczas zajmowania ticketu: ${error}`);
    await interaction.followUp({
      content: messages.claimError,
      flags: MessageFlags.Ephemeral,
    });
  }
}


async function updateTakeTicketButton(interaction: ButtonInteraction, lang: Lang): Promise<void> {
  const messages = ticketMessages[lang];
  const oldComponents = interaction.message?.components;
  if (!oldComponents?.length) return;

  const oldActionRow = oldComponents[0];
  if (!('components' in oldActionRow)) return;

  const newActionRow = new ActionRowBuilder<ButtonBuilder>();

  for (const comp of oldActionRow.components) {
    if (comp.type === 2) {
      const newButton = new ButtonBuilder()
        .setCustomId(comp.customId || '')
        .setLabel(comp.label || '')
        .setStyle(comp.style as number);

      if (comp.customId === BUTTON_IDS.TAKE_TICKET) {
        newButton.setDisabled(true).setLabel(messages.claimed);
      }

      newActionRow.addComponents(newButton);
    }
  }

  await interaction.message?.edit({ components: [newActionRow] });
}

async function handleCloseTicket(interaction: ButtonInteraction): Promise<void> {
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = ticketMessages[lang];
  const channelId = interaction.channel?.id;
  if (!channelId) return;

  const { isStaff, isCreator } = await resolveTicketAccess(interaction, channelId);

  if (!isStaff && !isCreator) {
    await interaction.followUp({
      content: messages.closeDenied,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const confirmRow = createConfirmButtons(lang);
  await interaction.followUp({
    content: messages.closePrompt,
    components: [confirmRow],
    flags: MessageFlags.Ephemeral,
  });
}

async function handleConfirmClose(interaction: ButtonInteraction): Promise<void> {
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = ticketMessages[lang];
  await interaction.followUp({
    content: messages.closingSoon,
    flags: MessageFlags.Ephemeral,
  });

  const channel = interaction.channel as TextChannel | null;
  const closedBy = interaction.user.tag;

  const closeTimer = setTimeout(async () => {
    try {
      if (channel) {
        await finalizeTicketClosure(channel, messages.manualCloseReason(closedBy));
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.warn(`Nie udało się zamknąć ticketu: ${msg}`);
    }
  }, TICKET_CLOSE_DELAY);
  // Bot i tak działa ciągle; unref tylko pozwala workerom Jesta zakończyć się po testach.
  closeTimer.unref?.();
}

async function handleCancelClose(interaction: ButtonInteraction): Promise<void> {
  await interaction.deleteReply();
}
