import { Client } from 'discord.js';
import cron from 'node-cron';
import { CRON } from '../../config/constants/cron';
import { syncAllBotGuilds } from '../../services/botGuildService';
import logger from '../../utils/logger';

/** Lista serwerów bota dla dashboardu: pełna synchronizacja przy starcie i co godzinę (bez zapytań REST). */
async function sync(client: Client): Promise<void> {
  const result = await syncAllBotGuilds(client);
  if (!result.ok) {
    logger.warn(`[BotGuilds] ${result.message}`);
    return;
  }
  logger.debug(`[BotGuilds] Zsynchronizowano ${result.data.present} serwerów (opuszczone: ${result.data.left}).`);
}

export default function run(client: Client): void {
  void sync(client);
  cron.schedule(CRON.BOT_GUILDS_SYNC, () => void sync(client));
}
