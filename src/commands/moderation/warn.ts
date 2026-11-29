import { getGuildLanguage } from '../../i18n/guildLanguage';
import { moderationMessages } from '../../i18n/messages/moderation';
import { SlashCommandBuilder, PermissionFlagsBits, GuildMember } from 'discord.js';
import type { ICommandOptions } from '../../interfaces/Command';
import { getModFailMessage, applyTimeoutSafely } from '../../utils/moderationHelpers';
import { createBaseEmbed, createErrorEmbed, formatWarnBar } from '../../utils/embedHelpers';
import { COLORS } from '../../config/constants/colors';
import { addWarn, describeWarnStep, WarnStep } from '../../services/warnService';
import { checkCommandAccess } from '../../services/moderationConfigService';
import { logModerationAction } from '../../services/moderationLogService';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import logger from '../../utils/logger';

export const data = new SlashCommandBuilder()
  .setName('warn')
  .setDescription('Warn a user according to the server\'s punishment ladder').setDescriptionLocalizations({ pl: 'Ostrzeż użytkownika zgodnie z drabinką kar serwera' })
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  .setDMPermission(false)
  .addUserOption((option) =>
    option
      .setName('user')
      .setDescription('User you want to warn.').setDescriptionLocalizations({ pl: 'Użytkownik, któremu chcesz nadać upomnienie.' })
      .setRequired(true)
  )
  .addStringOption((option) =>
    option.setName('reason').setDescription('Reason for the warning.').setDescriptionLocalizations({ pl: 'Powód upomnienia.' }).setRequired(true)
  );

export const options = {
  // userPermissions celowo pominięte - dostęp sprawdzamy ręcznie w run() przez
  // checkCommandAccess(), bo extraRoleIds z ModerationConfig ma prawo przepuścić
  // moderatora BEZ natywnego uprawnienia Discorda. CommandHandler zablokowałby
  // taką osobę zanim ta logika w ogóle się wykona.
  botPermissions: PermissionFlagsBits.ModerateMembers,
  guildOnly: true,
};

export async function run({ interaction }: ICommandOptions): Promise<void> {
  await interaction.deferReply();
  const lang = await getGuildLanguage(interaction.guildId);
  const messages = moderationMessages[lang];

  try {
    const targetUser =
      interaction.options.getUser('user');
    if (!targetUser) {
      await interaction.editReply({ embeds: [createErrorEmbed(messages.userRequired)] });
      return;
    }

    const reason = interaction.options.getString('reason');
    if (!reason) {
      await interaction.editReply({ embeds: [createErrorEmbed(messages.reasonRequired)] });
      return;
    }

    const guild = interaction.guild!;
    const botId = interaction.client.user!.id;
    const requester = interaction.member as GuildMember;

    const access = await checkCommandAccess({
      guildId: guild.id,
      member: requester,
      commandKey: 'warn',
      lang,
      requiredPermission: PermissionFlagsBits.ModerateMembers,
    });
    if (!access.allowed) {
      await interaction.editReply({ embeds: [createErrorEmbed(access.reason ?? messages.missingPermissions)] });
      return;
    }
    const { config } = access;

    let member: GuildMember;
    try {
      member = await guild.members.fetch(targetUser.id);
    } catch {
      await interaction.editReply({ embeds: [createErrorEmbed(messages.warnMemberNotFound)] });
      return;
    }
    const failMessage = getModFailMessage(member, requester, guild.members.me ?? null, 'warn', lang);
    if (failMessage) {
      logger.debug(
        `Warn command permissions check failed for ${interaction.user.tag} trying to warn ${targetUser.tag}`
      );
      await interaction.editReply({ embeds: [createErrorEmbed(failMessage)] });
      return;
    }

    const effectiveSteps: WarnStep[] =
      config.warnMode === 'single'
        ? [{ action: config.warnSingle.action, durationMinutes: config.warnSingle.durationMinutes }]
        : config.warnSteps.map((s) => ({ action: s.action, durationMinutes: s.durationMinutes }));

    const result = await addWarn({
      guildId: guild.id,
      userId: targetUser.id,
      reason,
      moderatorId: interaction.user.id,
      moderatorTag: interaction.user.tag,
      steps: effectiveSteps,
      lang,
    });

    if (!result.ok) {
      await interaction.editReply({ embeds: [createErrorEmbed(result.message)] });
      return;
    }

    const { count, step, nextStep, isFinal, warnEntryId } = result.data;
    const limit = effectiveSteps.length;
    const shouldDm = config.warnDm;
    // Gate tylko dla ModerationLog (dashboard, zakładka "Otrzymane kary") - kanał logów Discorda
    // (sendLog niżej) ma WŁASNY, niezależny system włącz/wyłącz per event (LogConfiguration).
    const shouldWriteLog = config.warn.log;

    if (step.action === 'ban') {
      try {
        await member.ban({ reason: messages.autoBanReason(count) });

        if (shouldDm) {
          try {
            await targetUser.send({
              embeds: [createBaseEmbed({
                title: messages.bannedDm,
                description:
                  messages.dmServer(guild.name) +
                  messages.dmWarningReason(reason) +
                  messages.dmModeratorParagraph(interaction.user.id) +
                  messages.warningLimitReached(count, limit) +
                  messages.permanentBanNotice,
                color: COLORS.ERROR,
              })]
            });
          } catch {
            logger.debug(`Nie można wysłać DM do ${targetUser.tag}`);
          }
        }

        const embed = createBaseEmbed({
          title: messages.autoBanTitle(count),
          color: COLORS.ERROR,
          timestamp: false,
        }).addFields([
          { name: messages.userLabel, value: `<@!${targetUser.id}>`, inline: true },
          { name: 'Moderator', value: `<@${interaction.user.id}>`, inline: true },
          { name: messages.reasonLabel, value: reason, inline: false },
          { name: messages.punishmentLabel, value: messages.permanentBan, inline: false },
          {
            name: messages.totalPointsLabel,
            value: `Ban: ${count}p ${formatWarnBar(botId, count)} ${limit}p (100%)`,
          },
        ]);

        await interaction.editReply({ embeds: [embed] });

        await sendLog(interaction.client, guild.id, 'moderationCommand', {
          title: null,
          description: messages.autoBanLog(targetUser.id, count),
          fields: [
            { name: messages.reasonLabel, value: reason, inline: false },
            { name: messages.punishmentLabel, value: messages.permanentBan, inline: false },
            moderatorField(interaction.user.id),
          ],
          authorName: targetUser.tag,
          authorIcon: targetUser.displayAvatarURL({ size: 64 }),
        }, { userId: targetUser.id, member });

        if (shouldWriteLog) {
          await logModerationAction({
            guildId: guild.id,
            kind: 'warn',
            targetId: targetUser.id,
            targetTag: targetUser.tag,
            moderatorId: interaction.user.id,
            moderatorTag: interaction.user.tag,
            reason,
            extra: step.label,
            warnEntryId,
          });
        }

        return;
      } catch (err) {
        logger.error(`Błąd przy banowaniu ${member.id}: ${err}`);
      }
    }

    if (step.action === 'kick') {
      try {
        if (shouldDm) {
          try {
            await targetUser.send({
              embeds: [createBaseEmbed({
                title: messages.kickedDm,
                description:
                  messages.dmServer(guild.name) +
                  messages.dmWarningReason(reason) +
                  messages.dmModeratorParagraph(interaction.user.id) +
                  messages.autoKickNotice(count, limit),
                color: COLORS.ERROR,
              })]
            });
          } catch {
            logger.debug(`Nie można wysłać DM do ${targetUser.tag}`);
          }
        }

        await member.kick(reason);

        const embed = createBaseEmbed({
          title: messages.autoKickTitle(count),
          color: COLORS.ERROR,
          timestamp: false,
        }).addFields([
          { name: messages.userLabel, value: `<@!${targetUser.id}>`, inline: true },
          { name: 'Moderator', value: `<@${interaction.user.id}>`, inline: true },
          { name: messages.reasonLabel, value: reason, inline: false },
          { name: messages.punishmentLabel, value: messages.serverKick, inline: false },
        ]);

        await interaction.editReply({ embeds: [embed] });

        await sendLog(interaction.client, guild.id, 'moderationCommand', {
          title: null,
          description: messages.autoKickLog(targetUser.id, count),
          fields: [
            { name: messages.reasonLabel, value: reason, inline: false },
            { name: messages.punishmentLabel, value: messages.serverKick, inline: false },
            moderatorField(interaction.user.id),
          ],
          authorName: targetUser.tag,
          authorIcon: targetUser.displayAvatarURL({ size: 64 }),
        }, { userId: targetUser.id, member });

        if (shouldWriteLog) {
          await logModerationAction({
            guildId: guild.id,
            kind: 'warn',
            targetId: targetUser.id,
            targetTag: targetUser.tag,
            moderatorId: interaction.user.id,
            moderatorTag: interaction.user.tag,
            reason,
            extra: step.label,
            warnEntryId,
          });
        }

        return;
      } catch (err) {
        logger.error(`Błąd przy wyrzucaniu ${member.id}: ${err}`);
      }
    }

    // 'mute' lub 'none'
    const muteDurationMs = step.action === 'mute' ? step.durationMs : 0;

    const { muteEndTs, muteFailed } = await applyTimeoutSafely(member, muteDurationMs, reason);
    const muteStatusText = muteFailed
      ? messages.warnTimeoutFailed
      : messages.noTimeout;

    if (shouldDm) {
      try {
        const punishment = muteEndTs
          ? messages.timeoutPenalty(lang === 'pl' ? step.label : describeWarnStep(step, lang).label)
          : muteFailed ? messages.warnDmTimeoutFailed : messages.noTimeout;
        const consequencesText = isFinal
          ? ''
          : messages.nextWarning(lang === 'pl' ? nextStep.label : describeWarnStep(nextStep, lang).label);

        await targetUser.send({
          embeds: [createBaseEmbed({
            title: messages.warnedDm,
            description:
              messages.dmServer(guild.name) +
              messages.dmReason(reason) +
              messages.dmModeratorLine(interaction.user.id) +
              messages.dmPunishment(punishment) +
              messages.dmWarningCount(count, limit) +
              consequencesText,
            color: COLORS.WARN,
          })]
        });
      } catch {
        logger.debug(`Nie można wysłać DM do ${targetUser.tag}`);
      }
    }

    const bar = formatWarnBar(botId, count);
    const percent = Math.min(100, Math.round((count / limit) * 100));

    const embed = createBaseEmbed({
      title: messages.warningTitle(count),
      color: COLORS.WARN,
      timestamp: false,
    }).addFields([
      { name: messages.userLabel, value: `<@!${targetUser.id}>`, inline: true },
      { name: 'Moderator', value: `<@${interaction.user.id}>`, inline: true },
      { name: messages.reasonLabel, value: reason, inline: false },
      {
        name: messages.durationLabel,
        value: muteEndTs ? `<t:${muteEndTs}:F>` : muteStatusText,
        inline: false,
      },
      {
        name: messages.totalPointsLabel,
        value: `Ban: ${count}p ${bar} ${limit}p (${percent}%)`,
      },
    ]);

    await interaction.editReply({ embeds: [embed] });

    await sendLog(interaction.client, guild.id, 'moderationCommand', {
      title: null,
      description: messages.warningLog(targetUser.id),
      fields: [
        { name: messages.reasonLabel, value: reason, inline: false },
        {
          name: messages.punishmentLabel,
          value: muteEndTs ? messages.timeoutUntil(muteEndTs) : muteStatusText,
          inline: true,
        },
        { name: messages.warningsLabel, value: `${count}/${limit}`, inline: true },
        moderatorField(interaction.user.id),
      ],
      authorName: targetUser.tag,
      authorIcon: targetUser.displayAvatarURL({ size: 64 }),
    }, { userId: targetUser.id, member });

    if (shouldWriteLog) {
      await logModerationAction({
        guildId: guild.id,
        kind: 'warn',
        targetId: targetUser.id,
        targetTag: targetUser.tag,
        moderatorId: interaction.user.id,
        moderatorTag: interaction.user.tag,
        reason,
        extra: step.label,
        warnEntryId,
      });
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error(`Błąd podczas wykonywania komendy warn: ${errorMessage}`);
  }
}
