import { birthdayMessages } from '../../../i18n/messages/birthdays';
import { getGuildLanguage } from '../../../i18n/guildLanguage';
import { intlLocale, type Lang } from '../../../i18n';
import {
  SlashCommandBuilder,
  User,
  EmbedBuilder,
  MessageFlags,
  ChatInputCommandInteraction,
} from 'discord.js';
import type { ICommandOptions } from '../../../interfaces/Command';
import { getBirthday, getDaysForm, BirthdayData } from '../../../services/birthdayService';
import { getBotConfig } from '../../../config/bot';
import { COLORS } from '../../../config/constants/colors';
import { createBaseEmbed } from '../../../utils/embedHelpers';
import logger from '../../../utils/logger';

const REMEMBER_BIRTHDAY_COMMAND_ID = '1244599618617081864';
const SET_USER_BIRTHDAY_COMMAND_ID = '1244599618747109506';

export const data = new SlashCommandBuilder()
  .setName('birthday')
  .setDescription('Check your birthday or another user\'s 🎂').setDescriptionLocalizations({ pl: 'Sprawdź swoje urodziny lub urodziny innego użytkownika 🎂' })
  .setDMPermission(false)
  .addUserOption((option) =>
    option
      .setName('user')
      .setDescription('User whose birthday you want to check.').setDescriptionLocalizations({ pl: 'Użytkownik, którego datę urodzin chcesz sprawdzić.' })
      .setRequired(false)
  );

export const options = {};

export async function run({ interaction }: ICommandOptions): Promise<void> {
  const errorEmbed = createBaseEmbed({ isError: true });
  const successEmbed = createBaseEmbed({ color: COLORS.BIRTHDAY });
  const targetUser = interaction.options.getUser('user') || interaction.user;
  const userId = targetUser.id;
  const guildId = interaction.guild?.id;
  const lang = await getGuildLanguage(guildId);
  const botId = interaction.client.application!.id;

  if (!guildId) {
    await replyWithGuildOnlyError(interaction, errorEmbed, lang);
    return;
  }

  try {
    await interaction.deferReply();
    const result = await getBirthday({ guildId, userId });

    if (!result.ok) {
      await handleError(interaction, errorEmbed, userId, result.message, lang);
      return;
    }

    const birthday = result.data;
    if (!birthday) {
      await replyWithNoBirthdayInfo(interaction, errorEmbed, targetUser, lang);
      return;
    }

    const birthdayMessage = createBirthdayMessage(botId, birthday, targetUser, lang);
    await interaction.editReply({ embeds: [successEmbed.setDescription(birthdayMessage)] });
  } catch (error) {
    await handleError(interaction, errorEmbed, userId, error, lang);
  }
}

function createBirthdayMessage(botId: string, birthday: BirthdayData, targetUser: User, lang: Lang) {
  const messages = birthdayMessages[lang];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const birthdayDate = new Date(birthday.date);
  const yearSpecified = birthday.yearSpecified;

  let age = yearSpecified ? today.getFullYear() - birthdayDate.getFullYear() : null;

  const nextBirthday = new Date(
    today.getFullYear(),
    birthdayDate.getMonth(),
    birthdayDate.getDate()
  );

  if (nextBirthday < today) {
    nextBirthday.setFullYear(today.getFullYear() + 1);
    if (yearSpecified && age !== null) {
      age += 1;
    }
  }

  const utcToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const utcNextBirthday = Date.UTC(
    nextBirthday.getFullYear(),
    nextBirthday.getMonth(),
    nextBirthday.getDate()
  );

  const diffTime = utcNextBirthday - utcToday;
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  const fullDate = nextBirthday.toLocaleDateString(intlLocale(lang), {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const {
    emojis: { birthday: EMOJI },
  } = getBotConfig(botId);

  if (diffDays === 0) {
    return yearSpecified && age !== null
      ? messages.todayWithAge(age, String(targetUser), EMOJI)
      : messages.today(String(targetUser), EMOJI);
  } else {
    return yearSpecified && age !== null
      ? messages.upcomingWithAge(age, String(targetUser), diffDays, getDaysForm(diffDays, lang), fullDate)
      : messages.upcoming(String(targetUser), diffDays, getDaysForm(diffDays, lang), fullDate);
  }
}

async function replyWithGuildOnlyError(
  interaction: ChatInputCommandInteraction,
  errorEmbed: EmbedBuilder,
  lang: Lang
): Promise<void> {
  const messages = birthdayMessages[lang];
  await interaction.reply({
    embeds: [errorEmbed.setDescription(messages.guildOnly)],
    flags: MessageFlags.Ephemeral,
  });
}

async function replyWithNoBirthdayInfo(
  interaction: ChatInputCommandInteraction,
  errorEmbed: EmbedBuilder,
  targetUser: User,
  lang: Lang
): Promise<void> {
  const messages = birthdayMessages[lang];
  await interaction.editReply({
    embeds: [
      errorEmbed
        .setDescription(
          messages.unknownBirthday(String(targetUser), REMEMBER_BIRTHDAY_COMMAND_ID, SET_USER_BIRTHDAY_COMMAND_ID)
        )
        .addFields({
          name: messages.examples,
          value:
            `- </birthday-remember:${REMEMBER_BIRTHDAY_COMMAND_ID}> 15-04\n` +
            `- </birthday-remember:${REMEMBER_BIRTHDAY_COMMAND_ID}> 13-09-2004\n` +
            `- </birthday-set-user:${SET_USER_BIRTHDAY_COMMAND_ID}> 15-04-1994 \`@Deezy\``,
        }),
    ],
  });
}

async function handleError(
  interaction: ChatInputCommandInteraction,
  errorEmbed: EmbedBuilder,
  userId: string,
  error: unknown,
  lang: Lang
): Promise<void> {
  const messages = birthdayMessages[lang];
  logger.error(`Błąd podczas sprawdzania daty urodzin userId=${userId}: ${error}`);
  await interaction.editReply({
    embeds: [errorEmbed.setDescription(messages.lookupError)],
  });
}
