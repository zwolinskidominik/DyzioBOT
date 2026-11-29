import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { Message, PartialMessage, Client } from 'discord.js';
import { sendLog, truncate } from '../../utils/logHelpers';
import { getMessageSnapshot, storeMessageSnapshot, StoredMessage } from '../../services/messageSnapshotService';

export default async function run(
  oldMessage: Message | PartialMessage,
  newMessage: Message | PartialMessage,
  client: Client
): Promise<void> {
  if (!newMessage.guild) return;

  if (newMessage.author?.bot) return;
  const messages = logMessages[await getGuildLanguage(newMessage.guild.id)];

  // Cache discord.js obejmuje tylko to, co bot widział od swojego startu - starsze wiadomości
  // przychodzą jako partial (`content === null`). Wtedy sięgamy po kopię z bazy (patrz
  // messageSnapshotService), a dopiero bez niej piszemy, że treści nie znamy.
  let snapshot: StoredMessage | null = null;
  if (oldMessage.partial) {
    const res = await getMessageSnapshot(newMessage.guild.id, newMessage.id);
    snapshot = res.ok ? res.data : null;
  }

  const previous = oldMessage.partial ? snapshot?.content ?? null : oldMessage.content;
  // Discord wysyła messageUpdate także przy samym przegenerowaniu podglądu linku.
  if (previous !== null && previous === newMessage.content) return;

  // Kopia ma mieć najnowszą treść, żeby kolejna edycja/usunięcie pokazały aktualny stan.
  await storeMessageSnapshot(newMessage);

  const oldContent =
    previous === null ? messages.previousContentUnknown : previous || messages.noContent;
  const newContent = newMessage.content || messages.noContent;

  await sendLog(client, newMessage.guild.id, 'messageEdit', {
    title: null,
    description: messages.messageEdited(newMessage.author ? `<@${newMessage.author.id}>` : messages.unknownBold, newMessage.channelId, newMessage.url),
    fields: [
      { name: messages.oldContent, value: `\`\`\`${truncate(oldContent, 1018)}\`\`\``, inline: false },
      { name: messages.newContent, value: `\`\`\`${truncate(newContent, 1018)}\`\`\``, inline: false },
    ],
    authorName: newMessage.author?.tag || messages.unknown,
    authorIcon: newMessage.author?.displayAvatarURL(),
  }, { channelId: newMessage.channelId, userId: newMessage.author?.id });
}
