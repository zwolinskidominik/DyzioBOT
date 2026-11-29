export const logPreviewsEn: Record<string, { heading: string; body?: string }> = {
  memberBan: {
    heading: "✈️ <@ExampleUser> was banned from the server.",
  },
  memberUnban: {
    heading: "🛬 <@ExampleUser> was unbanned.",
  },
  memberKick: {
    heading: "👋 <@ExampleUser> was kicked.",
  },
  memberTimeout: {
    heading: "🔇 <@ExampleUser> was timed out for 15 minutes.",
  },
  moderationCommand: {
    heading: "⚖️ /warn was used on <@ExampleUser>.",
  },
  antiSpam: {
    heading: "🛡️ Messages sent too quickly",
    body: "**User:** <@ExampleUser> (ExampleUser#0001)\n**Channel:** <#general>\n**Detected:** 8 messages in 5s\n**Action:** Timed out for 5 min",
  },
  messageDelete: {
    heading: "🗑️ A message by <@ExampleUser> was deleted in <#general>.",
    body: "Hey, does anyone know when the event starts? 🎉",
  },
  messageEdit: {
    heading: "✏️ A message by <@ExampleUser> was edited in <#general>. Jump to message",
  },
  memberJoin: {
    heading: "📥 <@ExampleUser> joined the server.",
  },
  memberLeave: {
    heading: "📤 <@ExampleUser> left the server.",
  },
  memberNicknameChange: {
    heading: "📝 <@ExampleUser> changed their nickname.",
  },
  memberRoleAdd: {
    heading: "➕ Roles updated for <@ExampleUser>.",
  },
  memberRoleRemove: {
    heading: "➖ Roles updated for <@ExampleUser>.",
  },
  voiceJoin: {
    heading: "🔊 <@ExampleUser> joined voice channel <#General>.",
  },
  voiceLeave: {
    heading: "🔇 <@ExampleUser> left voice channel <#General>.",
  },
  voiceMove: {
    heading: "🔀 <@ExampleUser> switched from <#General> to <#Music>.",
  },
  voiceDisconnect: {
    heading: "⚡ <@ExampleUser> was disconnected from voice channel <#General>.",
  },
  voiceMemberMove: {
    heading: "👉 <@ExampleUser> was moved from <#General> to <#Music>.",
  },
  voiceStateChange: {
    heading: "🎤 <@ExampleUser> changed their voice state in <#General>.",
    body: "• 🔇 Muted their microphone",
  },
  channelCreate: {
    heading: "📁 Created channel <#announcements>.",
  },
  channelDelete: {
    heading: "🗑️ Deleted channel `announcements`.",
  },
  channelUpdate: {
    heading: "✏️ Renamed channel <#important-announcements>.",
  },
  channelPermissionUpdate: {
    heading: "🔐 Updated permissions for <#general>",
    body: "**Permissions:**\n↘️ <@&Moderators>\n✅ Manage Messages\n❌ Mention Everyone",
  },
  threadCreate: {
    heading: "🧵 Created thread <#bot-help>.",
  },
  threadDelete: {
    heading: "🗑️ Deleted thread `bot-help`.",
  },
  threadUpdate: {
    heading: "✏️ Renamed thread <#help-new>.",
  },
  roleCreate: {
    heading: "🎭 Created role <@&VIP>.",
  },
  roleDelete: {
    heading: "🗑️ Deleted role `VIP`.",
  },
  roleUpdate: {
    heading: "✏️ Renamed role <@&VIP>.",
  },
  guildUpdate: {
    heading: "🏠 Renamed the server.",
  },
  inviteCreate: {
    heading: "📨 Created an invite.",
  },
};

export const logPreviewLabelsEn: Record<string, string> = {
  "Powód:": "Reason:",
  "Powód": "Reason",
  "Kara": "Punishment",
  "Ostrzeżenia": "Warnings",
  "Stare": "Before",
  "Nowe": "After",
  "👤 Konto utworzone": "👤 Account created",
  "🔢 Liczba członków": "🔢 Member count",
  "⏱️ Czas na serwerze": "⏱️ Time on server",
  "Stary": "Before",
  "Nowy": "After",
  "Role": "Roles",
  "Nazwa": "Name",
  "Typ": "Type",
  "Stara nazwa": "Old name",
  "Nowa nazwa": "New name",
  "Kanał nadrzędny": "Parent channel",
  "Kolor": "Color",
  "🔗 Kod": "🔗 Code",
  "📁 Kanał": "📁 Channel",
  "⏰ Wygasa": "⏰ Expires",
  "🔢 Maksymalne użycia": "🔢 Maximum uses",
  "Zaproszający": "Inviter"
};

export const logPreviewValuesEn: Record<string, string> = {
  "spam w <#general>": "spam in <#general>",
  "Wyciszenie do 18:45": "Timed out until 18:45",
  "Najgorzej że to pewnie kawa z cukrem :/": "I bet they put sugar in the coffee :/",
  "Najgorzej że to pewnie kawa z cukrem 🥺": "I bet they put sugar in the coffee 🥺",
  "3 dni temu": "3 days ago",
  "2 miesiące temu": "2 months ago",
  "Brak": "None",
  "PrzykladowyUser :D": "ExampleUser :D",
  "ogłoszenia": "announcements",
  "Tekstowy": "Text",
  "ogloszenia-wazne": "important-announcements",
  "pomoc-z-userbotem": "bot-help",
  "<#pomoc>": "<#help>",
  "pomoc-stara": "help-old",
  "pomoc-nowa": "help-new",
  "Czlonek": "Member",
  "Moj Serwer": "My Server",
  "Super Serwer": "Cool Server",
  "<#ogólny>": "<#general>",
  "za 7 dni": "in 7 days",
  "Nielimitowane": "Unlimited"
};
