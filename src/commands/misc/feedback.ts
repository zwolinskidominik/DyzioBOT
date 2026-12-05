import {
  ActionRowBuilder,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  SlashCommandBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Client,
} from 'discord.js';
import type { ICommandOptions } from '../../interfaces/Command';
import { FEEDBACK_CATEGORIES, FEEDBACK_TEXT_MAX, type FeedbackCategory } from '../../models/FeedbackThread';
import { createFeedbackThread, FEEDBACK_MIN_LENGTH } from '../../services/feedbackService';
import { feedbackMessages } from '../../i18n/messages/feedback';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import { SUPPORT_STAFF_CHANNEL_ID } from '../../config/constants/supportServer';
import { OWNER_IDS } from '../../config/constants/owner';
import { createErrorEmbed } from '../../utils/embedHelpers';
import logger from '../../utils/logger';

/** /feedback - zgłoszenie do zespołu Deezy. Trafia do skrzynki w Deezy HQ (deezy.cc/admin/inbox). */
const MODAL_TIMEOUT = 10 * 60_000;
const TEXT_ID = 'feedback-text';

export const data = new SlashCommandBuilder()
  .setName('feedback')
  .setDescription('Report a bug, suggest something or ask the Deezy team')
  .setDescriptionLocalizations({ pl: 'Zgłoś błąd, zaproponuj coś albo zapytaj zespół Deezy' })
  .addStringOption((o) =>
    o
      .setName('type')
      .setDescription('What is it about?')
      .setDescriptionLocalizations({ pl: 'Czego dotyczy?' })
      .setRequired(true)
      .addChoices(
        { name: '🐛 Bug', name_localizations: { pl: '🐛 Błąd' }, value: 'bug' },
        { name: '💡 Suggestion', name_localizations: { pl: '💡 Propozycja' }, value: 'suggestion' },
        { name: '❓ Question', name_localizations: { pl: '❓ Pytanie' }, value: 'question' },
        { name: '⚠️ Abuse report', name_localizations: { pl: '⚠️ Zgłoszenie nadużycia' }, value: 'abuse' },
        { name: '🔒 Personal data', name_localizations: { pl: '🔒 Dane osobowe' }, value: 'privacy' }
      )
  );

export const options = { cooldown: 30 };

function isCategory(value: string): value is FeedbackCategory {
  return (FEEDBACK_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Powiadomienie dla zespołu: #staff-chat na serwerze wsparcia + DM do właścicieli bota
 * (bez pingów, treść jako zwykły tekst w embedzie). Błąd jednego odbiorcy nie blokuje reszty.
 */
async function notifyStaff(client: Client, threadId: string, category: FeedbackCategory, userId: string, guildName: string | null, text: string) {
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`📬 ${feedbackMessages.pl.categories[category]} (/feedback)`)
    .setDescription(text.slice(0, 1500))
    .addFields(
      { name: 'Od', value: `<@${userId}>`, inline: true },
      { name: 'Serwer', value: guildName ?? 'DM', inline: true }
    )
    .setURL(`https://deezy.cc/admin/inbox?thread=${threadId}`)
    .setTimestamp();
  const payload = { embeds: [embed], allowedMentions: { parse: [] } };

  const channel = await client.channels.fetch(SUPPORT_STAFF_CHANNEL_ID).catch(() => null);
  const sends: Promise<unknown>[] = channel?.isSendable() ? [channel.send(payload)] : [];
  for (const ownerId of OWNER_IDS) {
    sends.push(client.users.fetch(ownerId).then((owner) => owner.send(payload)));
  }
  const failed = (await Promise.allSettled(sends)).filter((r) => r.status === 'rejected').length;
  if (failed) logger.warn(`[Feedback] Nie dostarczono ${failed} powiadomień o zgłoszeniu ${threadId}`);
}

export async function run({ interaction, client }: ICommandOptions): Promise<void> {
  const lang = await getGuildLanguage(interaction.guild?.id);
  const t = feedbackMessages[lang];
  const rawCategory = interaction.options.getString('type', true);
  const category: FeedbackCategory = isCategory(rawCategory) ? rawCategory : 'question';

  const modalId = `feedback-modal:${interaction.id}`;
  const modal = new ModalBuilder()
    .setCustomId(modalId)
    .setTitle(t.modalTitle)
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId(TEXT_ID)
          .setLabel(t.textLabel)
          .setPlaceholder(t.textPlaceholder)
          .setStyle(TextInputStyle.Paragraph)
          .setMinLength(FEEDBACK_MIN_LENGTH)
          .setMaxLength(FEEDBACK_TEXT_MAX)
          .setRequired(true)
      )
    );
  await interaction.showModal(modal);

  const submit = await interaction
    .awaitModalSubmit({ time: MODAL_TIMEOUT, filter: (i) => i.customId === modalId && i.user.id === interaction.user.id })
    .catch(() => null);
  if (!submit) return;

  const text = submit.fields.getTextInputValue(TEXT_ID);
  const result = await createFeedbackThread({
    userId: interaction.user.id,
    username: interaction.user.username,
    source: 'discord',
    category,
    guildId: interaction.guildId,
    lang,
    text,
  });
  if (!result.ok) {
    const message = result.code === 'RATE_LIMIT' ? t.rateLimited : result.code === 'TOO_SHORT' ? t.tooShort : t.error;
    await submit.reply({ embeds: [createErrorEmbed(message)], flags: MessageFlags.Ephemeral });
    return;
  }
  await submit.reply({ content: t.sent, flags: MessageFlags.Ephemeral });
  await notifyStaff(client, result.data.id, category, interaction.user.id, interaction.guild?.name ?? null, text).catch((err: unknown) =>
    logger.warn(`[Feedback] Nie powiadomiono zespołu: ${err}`)
  );
}
