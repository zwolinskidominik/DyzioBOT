import { Client, Guild } from 'discord.js';
import { snapshotOf, upsertBotGuild } from '../../services/botGuildService';
import logger from '../../utils/logger';

/** Nowy (albo powracający) serwer trafia od razu na listę serwerów w dashboardzie. */
export default async function run(guild: Guild, _client: Client): Promise<void> {
  const result = await upsertBotGuild(snapshotOf(guild));
  if (!result.ok) logger.warn(`[BotGuilds] Nie zapisano serwera ${guild.id}: ${result.message}`);
}
