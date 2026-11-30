import { fetchWithAuth } from './fetchWithAuth';

export async function fetchGuildBotLanguage(guildId: string): Promise<'pl' | 'en'> {
  try {
    const response = await fetchWithAuth(`/api/guild/${guildId}/settings/general`);
    if (!response.ok) return 'pl';
    const settings = await response.json();
    return settings?.language === 'en' ? 'en' : 'pl';
  } catch {
    return 'pl';
  }
}
