import { redirect } from "next/navigation";

/** Lista serwerów bota przeniesiona do Deezy HQ. Stary adres zostaje jako przekierowanie. */
export default function BotServersRedirect() {
  redirect("/admin/servers");
}
