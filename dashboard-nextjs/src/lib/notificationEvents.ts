/**
 * Zdarzenia przeglądarki łączące dzwonek w górnym pasku z widżetem Pomoc i Skrzynką Deezy HQ
 * (różne drzewa komponentów, więc bez wspólnego kontekstu).
 */
export const OPEN_HELP_EVENT = "deezy:open-help";
export const NOTIFICATIONS_CHANGED_EVENT = "deezy:notifications-changed";

export function openHelpWidget(): void {
  window.dispatchEvent(new Event(OPEN_HELP_EVENT));
}

export function notifyNotificationsChanged(): void {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}
