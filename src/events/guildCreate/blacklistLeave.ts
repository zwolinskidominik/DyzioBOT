import { Client, Guild } from 'discord.js';
import { BotBlacklistModel } from '../../models/BotControl';
import logger from '../../utils/logger';

/** Serwer z czarnej listy (Deezy HQ → Narzędzia) - bot od razu go opuszcza. */
export default async function run(guild: Guild, _client: Client): Promise<void> {
  try {
    const blocked = await BotBlacklistModel.exists({ type: 'guild', targetId: guild.id });
    if (!blocked) return;
    logger.info(`[HQ] Serwer ${guild.id} jest na czarnej liście - bot go opuszcza.`);
    await guild.leave();
  } catch (err) {
    logger.warn(`[HQ] Nie udało się sprawdzić czarnej listy dla ${guild.id}: ${err}`);
  }
}
