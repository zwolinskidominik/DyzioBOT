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

let _appToken: string | null = null;
let _tokenExpiresAt = 0;

/** Obtain or refresh an app access token via Client Credentials. */
async function getAppToken(): Promise<string> {
  if (_appToken && Date.now() < _tokenExpiresAt) return _appToken;

  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('Brak TWITCH_CLIENT_ID lub TWITCH_CLIENT_SECRET w zmiennych środowiskowych.');
  }

  const res = await fetch(TWITCH_TOKEN_URL, {
    method: 'POST',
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
  const clientId = process.env.TWITCH_CLIENT_ID;
  if (!clientId) throw new Error('Twitch client ID is missing');

  const url = `${TWITCH_HELIX_URL}/users?login=${encodeURIComponent(login.toLowerCase().trim())}`;
  const fetchUser = async () => {
    const token = await getAppToken();
    return fetch(url, {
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
  if (!Array.isArray(body?.data)) throw new Error('Invalid Twitch user response');
  if (body.data.length === 0) return null;
  const user = body.data[0];
  if (!user?.id) throw new Error('Invalid Twitch user response');
  return user;
}
