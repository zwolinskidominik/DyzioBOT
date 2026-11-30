import { getGuildLanguage } from '../../i18n/guildLanguage';
import { suggestionMessages } from '../../i18n/messages/suggestions';
import { ButtonInteraction, TextChannel, MessageFlags } from 'discord.js';
import { vote, getSuggestion, getSuggestionConfig } from '../../services/suggestionService';
import { formatResults } from '../../utils/embedHelpers';
import logger from '../../utils/logger';

export default async function run(interaction: ButtonInteraction): Promise<void> {
  if (!interaction.isButton() || !interaction.customId) return;

  try {
    const [type, suggestionId, action] = interaction.customId.split('.');
    if (type !== 'suggestion' || !suggestionId || !action) return;
    if (action !== 'upvote' && action !== 'downvote') return;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const lang = await getGuildLanguage(interaction.guildId);
    const messages = suggestionMessages[lang];

    // Fetch the suggestion via service to get the messageId for embed update
    const suggestionResult = await getSuggestion(suggestionId);
    if (!suggestionResult.ok) {
      await interaction.editReply(messages.notFound);
      return;
    }
    const targetSuggestion = suggestionResult.data;

    if (!interaction.channel || !('messages' in interaction.channel)) {
      await interaction.editReply(messages.channelUnavailable);
      return;
    }
    const textChannel = interaction.channel as TextChannel;
    const targetMessage = await textChannel.messages.fetch(targetSuggestion.messageId);
    if (!targetMessage || targetMessage.embeds.length === 0) {
      await interaction.editReply(messages.noEmbed);
      return;
    }

    const result = await vote({
      suggestionId,
      odId: interaction.user.id,
      username: interaction.user.username,
      direction: action,
    });

    if (!result.ok) {
      const errorMessage = lang === 'pl' ? result.message :
        result.code === 'ALREADY_VOTED' ? messages.alreadyVoted : messages.notFound;
      await interaction.editReply(errorMessage);
      return;
    }

    await interaction.editReply(action === 'upvote' ? messages.votedYes : messages.votedNo);

    let votingFormat: 'counts' | 'percent' | 'bar' = 'bar';
    if (interaction.guildId) {
      const configResult = await getSuggestionConfig(interaction.guildId);
      if (configResult.ok) {
        votingFormat = configResult.data.votingFormat;
      }
    }

    const targetMessageEmbed = targetMessage.embeds[0];
    targetMessageEmbed.fields[0].name = messages.suggestion;
    targetMessageEmbed.fields[1].name = messages.votes;
    targetMessageEmbed.fields[1].value = formatResults(
      interaction.client.user!.id,
      result.data.upvotes,
      result.data.downvotes,
      votingFormat,
      lang
    );

    await targetMessage.edit({ embeds: [targetMessageEmbed] });
  } catch (error) {
    logger.error(`Error in handleSuggestion: ${error}`);
  }
}
