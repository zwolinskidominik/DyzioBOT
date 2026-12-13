/**
 * GameZone Awards 2026 - głosowanie członków serwera GameZone (deezy.cc/awards).
 * Treść jest polska, bo to wewnętrzne wydarzenie GameZone (wyjątek w apiPolishLiterals).
 */

export const AWARDS_EDITION = "2026";
export const AWARDS_GUILD_ID = "881293681783623680";
/** Głosowanie do 28 grudnia 23:59 czasu polskiego. */
export const AWARDS_DEADLINE = new Date("2026-12-28T23:59:59+01:00");
export const AWARDS_ANSWER_MAX = 120;

export interface AwardsCategory {
  id: string;
  /** Kategoria o osobach - pole z podpowiedziami członków serwera. */
  people?: boolean;
  title: string;
  description: string;
  emoji: string;
}

export const AWARDS_CATEGORIES: AwardsCategory[] = [
  { id: "game", emoji: "🎮", title: "Gra roku", description: "Tytuł, przy którym spędziliście najwięcej czasu w 2026 roku na GameZone." },
  { id: "caller", people: true, emoji: "📣", title: "Zwoływacz roku", description: "Osoba, bez której nie byłoby grania - zawsze zbiera skład i zwołuje ludzi." },
  { id: "mixes", people: true, emoji: "🔫", title: "Filar poniedziałkowych mixów", description: "Osoba, bez której poniedziałkowe 5v5 w CS-ie kompletnie nie ma sensu." },
  { id: "clumsy", people: true, emoji: "💣", title: "Łamaga roku", description: "Osoba, która najmniej umiejętnie korzysta z granatów w grach strzelankowych." },
  { id: "streamer", people: true, emoji: "📺", title: "Streamer roku", description: "Osoba, u której przesiedzieliście najwięcej czasu na streamie (na serwerze jak i Twitch/TikTok)." },
  { id: "talker", people: true, emoji: "🗣️", title: "Gaduła roku", description: "Osoba, której buzia się nie zamyka, słychać ją najczęściej i nakręca rozmowy na VC." },
  { id: "ninja", people: true, emoji: "🥷", title: "Ninja roku", description: "Najcichsza osoba na serwerze - siedzi na kanale, słucha wszystkiego, ale odzywa się raz na ruski rok." },
  { id: "afk", people: true, emoji: "💤", title: "AFK roku", description: "Osoba, która mówi „zaraz wracam”, wycisza się i znika na godziny." },
  { id: "rage", people: true, emoji: "😡", title: "Rage roku", description: "Osoba, której wybuchy złości i reakcje na mikrofonie zapamiętacie na długo." },
  { id: "night", people: true, emoji: "🌙", title: "Nocny Marek 2026", description: "Osoba, która najwięcej siedzi w nocy i zamyka serwer nad ranem." },
  { id: "morning", people: true, emoji: "🌅", title: "Ranny ptaszek", description: "Przeciwieństwo Nocnego Marka - wita innych, kiedy niektórzy dopiero idą spać." },
  { id: "jobless", people: true, emoji: "🛋️", title: "Bezrobotny roku", description: "Człowiek-zagadka, który jest dostępny o każdej porze dnia i nocy, niezależnie od dnia tygodnia." },
  { id: "workaholic", people: true, emoji: "💼", title: "Pracoholik roku", description: "Wiecznie w robocie, wbija na VC prosto po zmianie." },
  { id: "cook", people: true, emoji: "🍳", title: "Kucharz roku", description: "Osoba, która najczęściej wrzuca zdjęcia jedzenia i robi innym smaka." },
  { id: "drinker", people: true, emoji: "🍺", title: "Alkoholik roku", description: "Osoba, która najczęściej siedzi nietrzeźwa na serwerze." },
  { id: "absurd", people: true, emoji: "🛸", title: "Absurd roku", description: "Osoba, która ma najbardziej odklejone pomysły, dziwne rozkminy i poczucie humoru z innej planety." },
  { id: "drama", people: true, emoji: "🎭", title: "Drama Queen/King", description: "Osoba, która najbardziej lubi wsadzić kij w mrowisko i wywołać burzę." },
  { id: "mvp", people: true, emoji: "🏆", title: "MVP serwera", description: "Osoba, która poświęca najwięcej czasu i serca w rozwój oraz życie tego Discorda." },
  { id: "debut", people: true, emoji: "✨", title: "Debiut roku", description: "Osoba, która dołączyła (lub mocniej się uaktywniła) w 2026 roku." },
  { id: "duo", people: true, emoji: "👯", title: "Duo roku", description: "Nierozłączny duet, który zawsze gra i siedzi razem (wpisz 2 nicki)." },
  { id: "writer", people: true, emoji: "⌨️", title: "Pisarz roku", description: "Osoba, którą widzicie prawie codziennie na czacie tekstowym." },
  { id: "brain", people: true, emoji: "🧠", title: "Mózg roku", description: "Osoba z największą wiedzą na każdy temat, która zawsze doradzi." },
  { id: "sunshine", people: true, emoji: "☀️", title: "Promyk roku", description: "Osoba, która poprawi humor i postara się rozbawić nawet w najgorszy dzień." },
  { id: "profile", people: true, emoji: "🖼️", title: "Profil roku", description: "Osoba, która ma najbardziej estetyczny lub najciekawszy profil na Discordzie." },
  { id: "event", emoji: "🎉", title: "Event roku", description: "Konkretne wydarzenie, turniej lub wspólny wieczór, który wspominacie najlepiej." },
];

/** Kategoria 26 - cytaty z kanału „cytaty” (wielokrotny wybór). */
export const AWARDS_QUOTES: string[] = [
  `@Pan Wojtuś: "mowa jest srebrem, a milczenie złotem" @Pan Daniel: "I am Midas"`,
  `@rozesmiana: "w wakacje podniosłam samą sztangę i się zesrałam"`,
  `@Pan Daniel: "masz tam na youtube na górze takie coś jak szukaj i wpisujesz "how to zmienić akumulator tutorial in wózek golfowy""`,
  `@JACA: "ja lubię być jebany"`,
  `@JACA do @Wojciech: "Weź mi postaw namiot" @Wojciech do @Chickenen: "Weź mu postaw namiot, ty lepiej stawiasz namioty"`,
  `@Pan Daniel: "Jebie mi się w głowie, przepraszam"`,
  `@Sandra ♡: "...kurczak szybko dochodzi, jakkolwiek to brzmi..."`,
  `@rozesmiana: "Tak cały dzień ciężko wytrzymać siedząc, można dostać płaskodupia"`,
  `@rozesmiana: "Lepiej być e-kur.ą niż kur.ą"`,
  `@Szarza: "jakbyś wyciągnął to byś zdążył"`,
  `@ProXeS: "jak jest Oreo to jestem tym w środku"`,
  `@Dominika ♡: "master chyba Ci mózg spadł i się spalił"`,
  `@Xerox: "szykuję się na dłuższe posiedzenie w kibelku" @ProXeS: "widzę "Gra o tron" będzie oglądana"`,
  `@Szarza: "możesz być młody i mądry i mądry i głupi"`,
  `@Pan Wojtuś: "Widać, że jedna osoba nie ma tu duszy hazardzisty"`,
  `@Babądź: "Ręce które leczą" ... "Ale zjadłbym leczo"`,
  `@Chester Garage: "Bierz defa i plantuj"`,
  `@SnaxIsHangry: "Nie ucz dzieci jak ojca robić"`,
  `@BhubiXD: "Nie umiem tak na dwa baty" ... "Nie mieści mi się w d*pie"`,
  `@Kiyoko: "ale malutki!!!" @Kireyy: "często to słyszę"`,
  `@BhubiXD: "Malborasek, kiedy ostatni raz miałem cię w ustach?"`,
  `@rozesmiana: "oni tam w CSa grają, skrzynkę wbijają" @Sandra ♡: "ch*ja tam wbijają, mają 1:10, przegrywają"`,
  `@BhubiXD: "ja pierdzielę, co mnie tak członek boli?"`,
  `@ZeRusR: "jak tam Roze?" @rozesmiana: "musze iść kupę 💩"`,
  `@rozesmiana : "ale ja jestem wulgarna... Sabinaaaa... siusiak w cipkę"`,
  `@damianek1234: "nie myl ch*ja z palcem kobietooo"`,
];

export function awardsOpen(now: Date = new Date()): boolean {
  return now.getTime() <= AWARDS_DEADLINE.getTime();
}

const memberCache = new Map<string, { at: number; member: { nick: string } | null }>();
const MEMBER_CACHE_MS = 5 * 60 * 1000;

/** Czy użytkownik jest na GameZone - REST z tokenem bota (bot jest na serwerze). null = nie jest. */
export async function getGameZoneMember(userId: string): Promise<{ nick: string } | null | "error"> {
  const cached = memberCache.get(userId);
  if (cached && Date.now() - cached.at < MEMBER_CACHE_MS) return cached.member;
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${AWARDS_GUILD_ID}/members/${userId}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
      cache: "no-store",
    });
    if (res.status === 404) {
      memberCache.set(userId, { at: Date.now(), member: null });
      return null;
    }
    if (!res.ok) return "error";
    const json = (await res.json()) as { nick?: string | null; user?: { global_name?: string | null; username?: string } };
    const member = { nick: json.nick || json.user?.global_name || json.user?.username || "" };
    memberCache.set(userId, { at: Date.now(), member });
    return member;
  } catch {
    return "error";
  }
}

export interface AwardsMember {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}

const searchCache = new Map<string, { at: number; members: AwardsMember[] }>();

/** Wyszukiwanie członków GameZone po nicku (REST z tokenem bota), krótki cache na zapytanie. */
export async function searchGameZoneMembers(query: string): Promise<AwardsMember[] | null> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const cached = searchCache.get(q);
  if (cached && Date.now() - cached.at < 60_000) return cached.members;
  try {
    const res = await fetch(
      `https://discord.com/api/v10/guilds/${AWARDS_GUILD_ID}/members/search?query=${encodeURIComponent(q)}&limit=8`,
      { headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }, cache: "no-store" }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      nick?: string | null;
      avatar?: string | null;
      user: { id: string; username: string; global_name?: string | null; avatar?: string | null; bot?: boolean };
    }[];
    const members = json
      .filter((m) => !m.user.bot)
      .map((m) => ({
        id: m.user.id,
        name: m.nick || m.user.global_name || m.user.username,
        username: m.user.username,
        avatar: m.user.avatar ? `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.png?size=64` : null,
      }));
    searchCache.set(q, { at: Date.now(), members });
    if (searchCache.size > 500) searchCache.clear();
    return members;
  } catch {
    return null;
  }
}
