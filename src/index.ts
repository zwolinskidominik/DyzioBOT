import { Client, Partials, GatewayIntentBits } from 'discord.js';
import { CommandHandler } from './handlers/CommandHandler';
import { EventHandler } from './handlers/EventHandler';
import flushXp, { startXpFlushScheduler } from './events/clientReady/xpFlush';
import { startMonthlyStatsFlushScheduler } from './events/clientReady/monthlyStatsFlush';
import xpCache from './cache/xpCache';
import { flushMonthlyStats } from './cache/monthlyStatsCache';
import logger from './utils/logger';
import { env } from './config';
import mongoose from 'mongoose';
import 'reflect-metadata';
import { setLogger as setCronLogger } from 'node-cron';
import { ErrorCollectorTransport } from './utils/errorCollector';

// node-cron 4 domyślnie pisze na konsolę (np. o pominiętych wykonaniach) - kierujemy to do Winstona.
setCronLogger({
  info: (message) => logger.info(`[cron] ${message}`),
  warn: (message) => logger.warn(`[cron] ${message}`),
  error: (message, err) => logger.error(`[cron] ${message instanceof Error ? message.message : message}`, { err }),
  debug: (message) => logger.debug(`[cron] ${message instanceof Error ? message.message : message}`),
});

const { TOKEN, MONGODB_URI, DEV_GUILD_IDS, DEV_USER_IDS, DEV_ROLE_IDS } = env();

const client = new Client({
  // Bez GuildPresences: bot nie używa statusów ani aktywności członków (w co grają, Spotify).
  // To uprzywilejowana intencja - mniej danych o użytkownikach i prostsza weryfikacja bota.
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildInvites,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

new CommandHandler(client, {
  devGuildIds: DEV_GUILD_IDS,
  devUserIds: DEV_USER_IDS,
  devRoleIds: DEV_ROLE_IDS,
  bulkRegister: false,
});

new EventHandler(client);

// Blokuje NoSQL injection - operatory Mongo ($where, $gt, $ne, itp.) w obiektach
// filtrujących pochodzących z niezaufanego inputu są odrzucane zamiast wykonane.
mongoose.set('sanitizeFilter', true);

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    logger.info('Połączono z bazą.');
    // Błędy do sekcji „Zdrowie” w Deezy HQ (zbiorczo, raz na minutę).
    logger.add(new ErrorCollectorTransport());

    client
      .login(TOKEN)
      .then(async () => {
        if (!client.user) return;
        await xpCache.setClient(client);
        startXpFlushScheduler();
        startMonthlyStatsFlushScheduler();
        logger.info(`${client.user.tag} jest online.`);
      })
      .catch((err) => logger.error(`❌ Nie udało się zalogować: ${err}`));
  })
  .catch((err) => logger.error(`❌ Błąd połączenia z MongoDB:, ${err}`));

process.on('unhandledRejection', (reason, promise) => {
  logger.warn('Unhandled Rejection Error');
  logger.warn(`Powód: ${reason}`, promise);
});

process.on('uncaughtException', (err, origin) => {
  logger.error('Uncaught Exception Error!');
  logger.error(`Błąd: ${err}\nPochodzenie: ${origin}`);
});

async function gracefulShutdown() {
  logger.info('⚙️  Received shutdown signal - flushing caches…');
  
  try {
    await flushXp();
    logger.info('✅ XP cache flushed');
  } catch (err) {
    logger.error(`❌ Błąd podczas ostatniego flushu XP: ${err}`);
  }

  try {
    await flushMonthlyStats();
    logger.info('✅ Monthly stats cache flushed');
  } catch (err) {
    logger.error(`❌ Błąd podczas ostatniego flushu monthly stats: ${err}`);
  }

  if (client && client.isReady()) {
    logger.info('Wylogowywanie klienta Discord...');
    await client.destroy();
  }

  if (mongoose.connection.readyState) {
    logger.info('Zamykanie połączenia z bazą danych...');
    await mongoose.connection.close();
  }

  process.exit(0);
}

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

process.on('beforeExit', gracefulShutdown);
