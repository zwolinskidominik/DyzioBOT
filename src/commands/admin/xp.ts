import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from 'discord.js';
import { modifyXp, setXp, setLevel, flush } from '../../services/xpService';
import { notifyLevelUp } from '../../services/levelNotifier';
import { createErrorEmbed } from '../../utils/embedHelpers';
import logger from '../../utils/logger';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import { levelMessages } from '../../i18n/messages/levels';

export const data = new SlashCommandBuilder()
  .setName('xp')
  .setDescription('Manage users\' XP and levels').setDescriptionLocalizations({ pl: 'Zarządzaj XP i poziomami użytkowników' })
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand((s) =>
    s
      .setName('add')
      .setDescription('Adds XP').setDescriptionLocalizations({ pl: 'Dodaje XP' })
      .addUserOption((o) => o.setName('user').setDescription('User').setDescriptionLocalizations({ pl: 'Użytkownik' }).setRequired(true))
      .addIntegerOption((o) =>
        o.setName('amount').setDescription('Amount of XP').setDescriptionLocalizations({ pl: 'Ilość XP' }).setRequired(true).setMinValue(1)
      )
  )
  .addSubcommand((s) =>
    s
      .setName('remove')
      .setDescription('Removes XP').setDescriptionLocalizations({ pl: 'Usuwa XP' })
      .addUserOption((o) => o.setName('user').setDescription('User').setDescriptionLocalizations({ pl: 'Użytkownik' }).setRequired(true))
      .addIntegerOption((o) =>
        o.setName('amount').setDescription('Amount of XP').setDescriptionLocalizations({ pl: 'Ilość XP' }).setRequired(true).setMinValue(1)
      )
  )
  .addSubcommand((s) =>
    s
      .setName('set')
      .setDescription('Sets an exact XP or level value').setDescriptionLocalizations({ pl: 'Ustawia konkretną wartość XP lub poziomu' })
      .addUserOption((o) => o.setName('user').setDescription('User').setDescriptionLocalizations({ pl: 'Użytkownik' }).setRequired(true))
      .addStringOption((o) =>
        o
          .setName('value')
          .setDescription('XP value or level with an L suffix (e.g. 1000 or 5L)').setDescriptionLocalizations({ pl: 'Wartość XP lub poziom z suffixem L (np. 1000 lub 5L)' })
          .setRequired(true)
      )
  );

export const options = {
  guildOnly: true,
};

export async function run({ interaction }: { interaction: ChatInputCommandInteraction }) {
  await interaction.deferReply();
  const gid = interaction.guildId!;
  const lang = await getGuildLanguage(gid);
  const messages = levelMessages[lang];

  try {
    const subcommand = interaction.options.getSubcommand();
    const user = interaction.options.getUser('user', true);

    if (subcommand === 'set') {
      const valueStr = interaction.options.getString('value', true);

      const isLevelSet = valueStr.toLowerCase().endsWith('l');
      const numericValue = parseInt(valueStr.replace(/[lL]$/, ''), 10);

      if (isNaN(numericValue) || numericValue < 0) {
        return interaction.editReply({
          embeds: [createErrorEmbed(messages.invalidValue)],
        });
      }

      if (isLevelSet) {
        const result = await setLevel(gid, user.id, numericValue, lang);
        if (!result.ok) {
          return interaction.editReply({ embeds: [createErrorEmbed(result.message)] });
        }

        await flush();
        await notifyLevelUp(interaction.client, gid, user.id, result.data.level).catch(() => null);

        return interaction.editReply({
          content: messages.levelSet(result.data.level, user.id),
        });
      } else {
        const result = await setXp(gid, user.id, numericValue, lang);
        if (!result.ok) {
          return interaction.editReply({ embeds: [createErrorEmbed(result.message)] });
        }

        await flush();
        await notifyLevelUp(interaction.client, gid, user.id, result.data.level).catch(() => null);

        return interaction.editReply({
          content: messages.xpSet(numericValue, user.id),
        });
      }
    }

    const amt = interaction.options.getInteger('amount', true);
    const delta = subcommand === 'add' ? amt : -amt;

    await modifyXp(interaction.client, gid, user.id, delta);
    const sign = delta > 0 ? '+' : '−';

    return interaction.editReply({
      content: messages.xpChanged(sign, Math.abs(delta), user.id),
    });
  } catch (error) {
    logger.error(`[xp] Błąd wykonania komendy: ${error}`);
    return interaction.editReply({ embeds: [createErrorEmbed(messages.xpError)] });
  }
}
