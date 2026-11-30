import { monthlyStatsMessages, getMonthlyStatsMonth } from '../../i18n/messages/monthlyStats';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import { intlLocale } from '../../i18n';
import { Client, TextChannel, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import cron from 'node-cron';
import { CRON } from '../../config/constants/cron';
import { getBotConfig } from '../../config/bot';
import logger from '../../utils/logger';
import {
  getConfig,
  generateLeaderboard,
  getUserRank,
  isNewUser,
  getTrendEmoji,
  formatVoiceTime,
  getMonthString,
} from '../../services/monthlyStatsService';

/**
 * Wyłączone - zastąpione przez `monthlyStatsV3.ts` (grafika, wspólny ranking wiadomości+głos).
 * Plik zostaje w repo w pełni sprawny na wypadek powrotu do starego, tekstowego formatu:
 * wystarczy zmienić `ENABLED` na `true` (i wyłączyć/usunąć monthlyStatsV3.ts, żeby uniknąć
 * podwójnej wysyłki co miesiąc).
 */
const ENABLED = false;

export default function run(client: Client) {
  if (!ENABLED) return;

  cron.schedule(CRON.MONTHLY_STATS_GENERATE, async () => {
    for (const guild of client.guilds.cache.values()) {
      try {
        const cfgResult = await getConfig(guild.id);
        if (!cfgResult.ok || !cfgResult.data.enabled || !cfgResult.data.channelId) continue;
        const config = cfgResult.data;
        
        const channel = guild.channels.cache.get(config.channelId!) as TextChannel | undefined;
        if (!channel?.send) continue;
        const lang = await getGuildLanguage(guild.id);
        const messages = monthlyStatsMessages[lang];
        
        const botCfg = getBotConfig(guild.client.user.id);
        const emojis = botCfg.emojis.monthlyStats;
        
        const now = new Date();
        const monthStr = getMonthString(now, 1);
        const [year, monthNum] = monthStr.split('-');
        const monthName = getMonthlyStatsMonth(monthNum, lang);
        
        const lbResult = await generateLeaderboard(guild.id, monthStr, config.topCount);
        if (!lbResult.ok) continue;
        const { topMessages, topVoice, totalMessages } = lbResult.data;
        
        if (topMessages.length === 0 && topVoice.length === 0) {
          continue;
        }
        
        const prevMonthStr = getMonthString(now, 2);
        
        let message = messages.headingLine(monthName, year);
        
        if (topMessages.length > 0) {
          message += messages.monthlyMessages;
          message += `## ${totalMessages.toLocaleString(intlLocale(lang))} ✉️\n\n`;
          message += messages.topText(config.topCount);
          
          for (let i = 0; i < topMessages.length; i++) {
            const stat = topMessages[i];
            const prevRank = await getUserRank(guild.id, stat.userId, prevMonthStr, 'messages');
            const isNew_ = await isNewUser(guild.id, stat.userId);
            const emoji = getTrendEmoji(i + 1, prevRank, isNew_, emojis);
            message += `${emoji} <@${stat.userId}> - ${stat.messageCount.toLocaleString(intlLocale(lang))} ✉️\n`;
          }
        }
        
        if (topVoice.length > 0) {
          message += messages.topVoice(config.topCount);
          
          for (let i = 0; i < topVoice.length; i++) {
            const stat = topVoice[i];
            const prevRank = await getUserRank(guild.id, stat.userId, prevMonthStr, 'voice');
            const isNew_ = await isNewUser(guild.id, stat.userId);
            const emoji = getTrendEmoji(i + 1, prevRank, isNew_, emojis);
            const timeStr = formatVoiceTime(stat.voiceMinutes);
            message += `${emoji} <@${stat.userId}> - ${timeStr} ⌛\n`;
          }
          message += '\u200b\n';
        }
        
        const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`monthly_stats:details:${monthStr}`)
            .setLabel(messages.detailsButton)
            .setEmoji('📊')
            .setStyle(ButtonStyle.Primary)
        );
        
        await channel.send({ 
          content: message,
          components: [buttons]
        });
        
      } catch (error) {
        logger.error(`Błąd generowania statystyk miesięcznych dla guild=${guild.id}: ${error}`);
      }
    }
  });
}
