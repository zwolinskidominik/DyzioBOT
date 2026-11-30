import { defineMessages } from '..';

export const greetingMessages = defineMessages({
  pl: {
    welcomeMessage: "### Witaj {user} na {server}\n\n**Witamy na pokładzie!**\nGratulacje, właśnie wbiłeś/aś do miejsca, w którym gry są poważniejsze niż życie… prawie.\n\n➔ Przeczytaj {rulesChannel}\n➔ Wybierz role {rolesChannel}\n➔ Przywitaj się z nami {chatChannel}\n\n**Rozgość się i znajdź ekipę do grania.**",
    dmMessage: "Cześć {username}, witaj na {server}!\n\nZajrzyj na {rulesChannel}, dobierz role na {rolesChannel} i śmiało wskakuj na {chatChannel}.",
    welcomeTitle: "Witaj na {server}",
    goodbyeMessage: "Dziękujemy za wspólnie spędzony czas. Do zobaczenia!",
    goodbyeTitle: "Do zobaczenia, {username}",
    rulesChannel: "kanał regulaminu",
    rolesChannel: "kanał ról",
    chatChannel: "kanał czatu",
  },
  en: {
    welcomeMessage: "### Welcome to {server}, {user}!\n\n**Glad to have you here!**\n\n➔ Read {rulesChannel}\n➔ Choose your roles in {rolesChannel}\n➔ Say hello in {chatChannel}\n\n**Make yourself at home and find someone to play with.**",
    dmMessage: "Hi {username}, welcome to {server}!\n\nRead {rulesChannel}, pick your roles in {rolesChannel}, and say hello in {chatChannel}.",
    welcomeTitle: "Welcome to {server}",
    goodbyeMessage: "Thanks for spending time with us. See you around!",
    goodbyeTitle: "See you around, {username}",
    rulesChannel: "the rules channel",
    rolesChannel: "the roles channel",
    chatChannel: "the chat channel",
  },
});
