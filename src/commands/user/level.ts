import { SlashCommandBuilder, ChatInputCommandInteraction, AttachmentBuilder } from 'discord.js';
import { xpForLevel, deltaXp } from '../../utils/levelMath';
import { getUserRank, getCurrentXp, getConfig } from '../../services/xpService';
import { CanvasRankCard } from '../../utils/canvasRankCard';
import { getGuildLanguage } from '../../i18n/guildLanguage';

export const data = new SlashCommandBuilder()
  .setName('level')
  .setDescription('Check your level and progress to the next one').setDescriptionLocalizations({ pl: 'Sprawdź swój poziom i postęp do kolejnego' })
  .addUserOption((o) => o.setName('user').setDescription('Defaults to you').setDescriptionLocalizations({ pl: 'Domyślnie Ty' }).setRequired(false));

export const options = {
  guildOnly: true,
};

export async function run({ interaction }: { interaction: ChatInputCommandInteraction }) {
  await interaction.deferReply();

  const target = interaction.options.getUser('user') ?? interaction.user;
  const gid = interaction.guildId!;
  const lang = await getGuildLanguage(gid);
  const cachedData = await getCurrentXp(gid, target.id);
  const level = cachedData.level;
  const xp = cachedData.xp;
  const need = deltaXp(level + 1);
  const total = xpForLevel(level) + xp;
  const rankResult = await getUserRank(gid, target.id);
  const userRank = rankResult.ok ? rankResult.data.rank : 1;
  const cfg = await getConfig(gid);

  const rankCard = new CanvasRankCard({
    username: target.username,
    level: level,
    currentXP: xp,
    requiredXP: need,
    totalXP: total,
    rank: userRank,
    avatarURL: target.displayAvatarURL({ extension: 'png', size: 1024 }),
    themeColor: cfg?.cardThemeColor,
    showRank: cfg?.showRankBadge ?? true,
    lang,
  });

  const cardBuffer = await rankCard.build();
  const file = new AttachmentBuilder(cardBuffer, { name: 'level.png' });
  await interaction.editReply({ files: [file] });
}
