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
  title: string;
  description: string;
  emoji: string;
}

export const AWARDS_CATEGORIES: AwardsCategory[] = [
  { id: "game", emoji: "🎮", title: "Gra roku", description: "Tytuł, przy którym spędziliście najwięcej czasu w 2026 roku na GameZone." },
  { id: "caller", emoji: "📣", title: "Zwoływacz roku", description: "Osoba, bez której nie byłoby grania - zawsze zbiera skład i zwołuje ludzi." },
  { id: "mixes", emoji: "🔫", title: "Filar poniedziałkowych mixów", description: "Osoba, bez której poniedziałkowe 5v5 w CS-ie kompletnie nie ma sensu." },
  { id: "clumsy", emoji: "💣", title: "Łamaga roku", description: "Osoba, która najmniej umiejętnie korzysta z granatów w grach strzelankowych." },
  { id: "streamer", emoji: "📺", title: "Streamer roku", description: "Osoba, u której przesiedzieliście najwięcej czasu na streamie (na serwerze jak i Twitch/TikTok)." },
  { id: "talker", emoji: "🗣️", title: "Gaduła roku", description: "Osoba, której buzia się nie zamyka, słychać ją najczęściej i nakręca rozmowy na VC." },
  { id: "ninja", emoji: "🥷", title: "Ninja roku", description: "Najcichsza osoba na serwerze - siedzi na kanale, słucha wszystkiego, ale odzywa się raz na ruski rok." },
  { id: "afk", emoji: "💤", title: "AFK roku", description: "Osoba, która mówi „zaraz wracam”, wycisza się i znika na godziny." },
  { id: "rage", emoji: "😡", title: "Rage roku", description: "Osoba, której wybuchy złości i reakcje na mikrofonie zapamiętacie na długo." },
  { id: "night", emoji: "🌙", title: "Nocny Marek 2026", description: "Osoba, która najwięcej siedzi w nocy i zamyka serwer nad ranem." },
  { id: "morning", emoji: "🌅", title: "Ranny ptaszek", description: "Przeciwieństwo Nocnego Marka - wita innych, kiedy niektórzy dopiero idą spać." },
  { id: "jobless", emoji: "🛋️", title: "Bezrobotny roku", description: "Człowiek-zagadka, który jest dostępny o każdej porze dnia i nocy, niezależnie od dnia tygodnia." },
  { id: "workaholic", emoji: "💼", title: "Pracoholik roku", description: "Wiecznie w robocie, wbija na VC prosto po zmianie." },
  { id: "cook", emoji: "🍳", title: "Kucharz roku", description: "Osoba, która najczęściej wrzuca zdjęcia jedzenia i robi innym smaka." },
  { id: "drinker", emoji: "🍺", title: "Alkoholik roku", description: "Osoba, która najczęściej siedzi nietrzeźwa na serwerze." },
  { id: "absurd", emoji: "🛸", title: "Absurd roku", description: "Osoba, która ma najbardziej odklejone pomysły, dziwne rozkminy i poczucie humoru z innej planety." },
  { id: "drama", emoji: "🎭", title: "Drama Queen/King", description: "Osoba, która najbardziej lubi wsadzić kij w mrowisko i wywołać burzę." },
  { id: "mvp", emoji: "🏆", title: "MVP serwera", description: "Osoba, która poświęca najwięcej czasu i serca w rozwój oraz życie tego Discorda." },
  { id: "debut", emoji: "✨", title: "Debiut roku", description: "Osoba, która dołączyła (lub mocniej się uaktywniła) w 2026 roku." },
  { id: "duo", emoji: "👯", title: "Duo roku", description: "Nierozłączny duet, który zawsze gra i siedzi razem (wpisz 2 nicki)." },
  { id: "writer", emoji: "⌨️", title: "Pisarz roku", description: "Osoba, którą widzicie prawie codziennie na czacie tekstowym." },
  { id: "brain", emoji: "🧠", title: "Mózg roku", description: "Osoba z największą wiedzą na każdy temat, która zawsze doradzi." },
  { id: "sunshine", emoji: "☀️", title: "Promyk roku", description: "Osoba, która poprawi humor i postara się rozbawić nawet w najgorszy dzień." },
  { id: "profile", emoji: "🖼️", title: "Profil roku", description: "Osoba, która ma najbardziej estetyczny lub najciekawszy profil na Discordzie." },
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
