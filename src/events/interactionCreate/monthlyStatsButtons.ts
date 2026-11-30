import { monthlyStatsMessages, getMonthlyStatsMonth } from '../../i18n/messages/monthlyStats';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import { intlLocale } from '../../i18n';
import { ButtonInteraction, MessageFlags } from 'discord.js';
import { getBotConfig } from '../../config/bot';
import { createBaseEmbed } from '../../utils/embedHelpers';
import { COLORS } from '../../config/constants/colors';
import {
  getPersonalStats,
  getMonthString,
  formatVoiceTime,
} from '../../services/monthlyStatsService';
import logger from '../../utils/logger';

export default async function run(interaction: ButtonInteraction): Promise<void> {
  if (!interaction.isButton()) return;
  if (!interaction.customId.startsWith('monthly_stats:')) return;

  const [, action, monthStr] = interaction.customId.split(':');
  const guildId = interaction.guildId!;
  const userId = interaction.user.id;

  if (action === 'details') {
    await handleDetails(interaction, guildId, userId, monthStr);
  }
}

async function handleDetails(
  interaction: ButtonInteraction,
  guildId: string,
  userId: string,
  monthStr: string
): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const lang = await getGuildLanguage(guildId);
  const messages = monthlyStatsMessages[lang];

  try {
    const [year, monthNum] = monthStr.split('-');
    const monthName = getMonthlyStatsMonth(monthNum, lang);

    const prevMonthStr = getMonthString(new Date(monthStr + '-01'), 1);
    const [prevYear, prevMonthNum] = prevMonthStr.split('-');
    const prevMonthName = getMonthlyStatsMonth(prevMonthNum, lang);

    const [currentResult, prevResult] = await Promise.all([
      getPersonalStats(guildId, userId, monthStr),
      getPersonalStats(guildId, userId, prevMonthStr),
    ]);

    if (!currentResult.ok) {
      await interaction.editReply({
        content: messages.noStats(monthName, year),
      });
      return;
    }

    const current = currentResult.data;
    const prev = prevResult.ok ? prevResult.data : null;

    const currentMessageRank = current.messageRank;
    const prevMessageRank = prev ? prev.messageRank : 0;

    const currentVoiceRank = current.voiceRank;
    const prevVoiceRank = prev ? prev.voiceRank : 0;

    const messageDiff = prev ? current.messageCount - prev.messageCount : current.messageCount;
    const voiceDiff = prev ? current.voiceMinutes - prev.voiceMinutes : current.voiceMinutes;

    const rankDiffMsg = prevMessageRank > 0 ? prevMessageRank - currentMessageRank : 0;
    const rankDiffVoice = prevVoiceRank > 0 ? prevVoiceRank - currentVoiceRank : 0;

    const messagePercentage = ((current.messageCount / current.totalMessages) * 100).toFixed(2);

    const botCfg = getBotConfig(interaction.client.user.id);

    const getRankEmoji = (diff: number) => {
      if (diff > 0) return botCfg.emojis.monthlyStats.upvote;
      if (diff < 0) return botCfg.emojis.monthlyStats.downvote;
      return botCfg.emojis.monthlyStats.whitedash;
    };

    const formatDiff = (diff: number, prefix: string = '') => {
      if (diff > 0) return `+${diff.toLocaleString(intlLocale(lang))}${prefix}`;
      if (diff < 0) return `${diff.toLocaleString(intlLocale(lang))}${prefix}`;
      return `${diff}${prefix}`;
    };

    const formatVoiceDiff = (minutes: number) => {
      const absDiff = Math.abs(minutes);
      const sign = minutes > 0 ? '+' : minutes < 0 ? '-' : '';
      
      if (absDiff >= 60) {
        const hours = Math.floor(absDiff / 60);
        const mins = Math.floor(absDiff % 60);
        const timeStr = mins > 0 ? `${hours}:${mins.toString().padStart(2, '0')}h` : `${hours}h`;
        return `${sign}${timeStr}`;
      }
      
      return `${sign}${absDiff} min`;
    };

    const embed = createBaseEmbed({
      color: COLORS.GIVEAWAY,
      title: messages.statsTitle(monthName, year),
      description: `<@${userId}>`,
      footerText: `\u200b\nvs ${prevMonthName} ${prevYear}`,
    }).addFields(
        {
          name: messages.messagesLabel,
          value: prev
            ? messages.rankWithChange(current.messageCount.toLocaleString(intlLocale(lang)), formatDiff(messageDiff), rankDiffMsg !== 0 ? `${getRankEmoji(rankDiffMsg)} ` : '', currentMessageRank, rankDiffMsg !== 0 ? ` (${formatDiff(rankDiffMsg)})` : '')
            : messages.newMessageRank(current.messageCount.toLocaleString(intlLocale(lang)), currentMessageRank),
          inline: true,
        },
        {
          name: messages.voiceLabel,
          value: prev
            ? messages.rankWithChange(formatVoiceTime(current.voiceMinutes), formatVoiceDiff(voiceDiff), rankDiffVoice !== 0 ? `${getRankEmoji(rankDiffVoice)} ` : '', currentVoiceRank, rankDiffVoice !== 0 ? ` (${formatDiff(rankDiffVoice)})` : '')
            : messages.newVoiceRank(formatVoiceTime(current.voiceMinutes), currentVoiceRank),
          inline: true,
        },
        {
          name: messages.share,
          value: messages.messageShare(messagePercentage),
          inline: false,
        }
      );

    await interaction.editReply({ embeds: [embed] });
  } catch (error) {
    logger.error(`Error in handleDetails: ${error}`);
    await interaction.editReply({
      content: messages.detailsError,
    });
  }
}