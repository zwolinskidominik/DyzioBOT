import { Client, Guild } from 'discord.js';
import { markBotGuildLeft } from '../../services/botGuildService';
import logger from '../../utils/logger';

/** Bot usunięty z serwera - na liście w dashboardzie zostaje jako „opuszczony”. */
export default async function run(guild: Guild, _client: Client): Promise<void> {
  const result = await markBotGuildLeft(guild.id);
  if (!result.ok) logger.warn(`[BotGuilds] Nie oznaczono wyjścia z serwera ${guild.id}: ${result.message}`);
}
