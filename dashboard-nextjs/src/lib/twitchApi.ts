/**
 * Server-side Twitch Helix API helpers for the dashboard.
 *
 * Uses the Client Credentials OAuth flow (app access token) to call
 * the Twitch Helix API directly via fetch — no @twurple dependency needed.
 *
 * Rate limits (Twitch Helix):
 *  - App access tokens: 800 requests / 60 seconds (shared across all calls)
 *  - Headers: Ratelimit-Limit, Ratelimit-Remaining, Ratelimit-Reset
 *  - On 429: retry once when the reset is within 2 s
 */

const TWITCH_TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const TWITCH_HELIX_URL = 'https://api.twitch.tv/helix';
export const MAX_TWITCH_USER_LOGINS = 100;
const REQUEST_TIMEOUT_MS = 4000;

let _appToken: string | null = null;
let _tokenExpiresAt = 0;

/** Obtain or refresh an app access token via Client Credentials. */
async function getAppToken(clientId: string, clientSecret: string): Promise<string> {
  if (_appToken && Date.now() < _tokenExpiresAt) return _appToken;

  const res = await fetch(TWITCH_TOKEN_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
    }),
  });

  if (!res.ok) {
    throw new Error(`Twitch token error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json() as { access_token: string; expires_in: number };
  _appToken = data.access_token;
  // Refresh 5 minutes before actual expiry
  _tokenExpiresAt = Date.now() + (data.expires_in - 300) * 1000;
  return _appToken;
}

export interface TwitchUserInfo {
  id: string;
  login: string;
  display_name: string;
  profile_image_url: string;
}

/**
 * Validate that a Twitch user exists.
 * Returns user info or `null` if not found.
 * Handles rate limits with a single retry after the reset window.
 */
export async function validateTwitchUser(
  login: string,
): Promise<TwitchUserInfo | null> {
  const [user] = await fetchTwitchUsers([login]);
  return user ?? null;
}

export async function fetchTwitchUsers(logins: readonly string[]): Promise<TwitchUserInfo[]> {
  const { TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET } = process.env;
  const useDashboardCredentials = Boolean(TWITCH_CLIENT_ID && TWITCH_CLIENT_SECRET);
  const clientId = useDashboardCredentials ? TWITCH_CLIENT_ID : process.env.TWITCH_BOT_CLIENT_ID;
  const clientSecret = useDashboardCredentials ? TWITCH_CLIENT_SECRET : process.env.TWITCH_BOT_CLIENT_SECRET;
  if (!clientId) throw new Error('Twitch client ID is missing');
  if (!clientSecret) throw new Error('Twitch client secret is missing');

  const query = new URLSearchParams();
  for (const login of new Set(logins.map((value) => value.toLowerCase().trim()))) {
    if (login) query.append('login', login);
  }
  if (query.size === 0) return [];
  if (query.size > MAX_TWITCH_USER_LOGINS) throw new Error('Too many Twitch logins in one request');
  const url = `${TWITCH_HELIX_URL}/users?${query}`;
  const fetchUser = async () => {
    const token = await getAppToken(clientId, clientSecret);
    return fetch(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${token}`,
        'Client-Id': clientId,
      },
    });
  };

  let response = await fetchUser();
  if (response.status === 401) {
    _appToken = null;
    _tokenExpiresAt = 0;
    response = await fetchUser();
  } else if (response.status === 429) {
    const resetAt = Number(response.headers.get('Ratelimit-Reset')) * 1000;
    const waitMs = Number.isFinite(resetAt) && resetAt > 0
      ? Math.max(0, resetAt - Date.now()) + 100
      : 1000;
    if (waitMs <= 2000) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      response = await fetchUser();
    }
  }

  if (!response.ok) throw new Error(`Twitch API error: ${response.status}`);

  const body = await response.json() as { data?: TwitchUserInfo[] };
  if (!Array.isArray(body?.data) || body.data.some((user) => !user?.id || !user.login)) {
    throw new Error('Invalid Twitch user response');
  }
  return body.data;
}

export interface TwitchGame {
  id: string;
  name: string;
  boxArt: string | null;
}

const gameSearchCache = new Map<string, { at: number; games: TwitchGame[] }>();

/** Wyszukiwanie gier po nazwie (Twitch Helix search/categories) - podpowiedzi „Gra roku” w GameZone Awards. */
export async function searchTwitchGames(query: string): Promise<TwitchGame[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const cached = gameSearchCache.get(q);
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.games;

  const { TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET } = process.env;
  const useDashboardCredentials = Boolean(TWITCH_CLIENT_ID && TWITCH_CLIENT_SECRET);
  const clientId = useDashboardCredentials ? TWITCH_CLIENT_ID : process.env.TWITCH_BOT_CLIENT_ID;
  const clientSecret = useDashboardCredentials ? TWITCH_CLIENT_SECRET : process.env.TWITCH_BOT_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error('Twitch credentials are missing');

  const token = await getAppToken(clientId, clientSecret);
  const res = await fetch(`${TWITCH_HELIX_URL}/search/categories?first=8&query=${encodeURIComponent(q)}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: { 'Client-Id': clientId, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Twitch search error: ${res.status}`);
  const json = (await res.json()) as { data?: { id: string; name: string; box_art_url?: string }[] };
  const games = (json.data ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    boxArt: g.box_art_url ? g.box_art_url.replace('{width}', '52').replace('{height}', '72') : null,
  }));
  gameSearchCache.set(q, { at: Date.now(), games });
  if (gameSearchCache.size > 500) gameSearchCache.clear();
  return games;
}
