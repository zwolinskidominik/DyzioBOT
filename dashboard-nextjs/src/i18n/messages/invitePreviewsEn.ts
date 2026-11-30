export const invitePreviewsEn: Record<'join' | 'leave', Record<string, { title: string; body: string }>> = {
  "join": {
    "normal": {
      "title": "🎉 New member",
      "body": "**{memberMention}** was invited by **{inviterName}**, who now has **{inviteCount} invites**!"
    },
    "selfInvite": {
      "title": "🔗 Self-invite",
      "body": "**{memberName}** used their own invite."
    },
    "unknown": {
      "title": "❓ Unknown inviter",
      "body": "I could not determine who invited **{memberName}**. They may have used a temporary invite."
    },
    "vanity": {
      "title": "✨ Custom invite",
      "body": "**{memberName}** joined using the custom invite **{inviteCode}**."
    },
    "botAdd": {
      "title": "🤖 Bot added",
      "body": "**{memberMention}** 🤖 was added to the server by **{inviterName}**."
    }
  },
  "leave": {
    "normal": {
      "title": "😢 Member left",
      "body": "**{memberName}** left the server. They were invited by **{inviterName}**."
    },
    "unknown": {
      "title": "❓ Member left - unknown inviter",
      "body": "**{memberName}** left the server. I do not know who invited them."
    },
    "vanity": {
      "title": "✨ Member left - custom invite",
      "body": "**{memberName}** left the server. They joined using the custom invite **{inviteCode}**."
    },
    "botRemove": {
      "title": "🤖 Bot removed",
      "body": "**{memberName}** 🤖 was removed from the server."
    }
  }
};
