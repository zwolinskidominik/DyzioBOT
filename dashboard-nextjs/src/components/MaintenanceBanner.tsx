"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Wrench, X } from "lucide-react";
import { useMessages } from "@/i18n/LanguageProvider";
import { helpMessages } from "@/i18n/messages/help";

/** Baner przerwy technicznej (włączanej w Deezy HQ → Narzędzia). Tylko dla zalogowanych. */
export function MaintenanceBanner() {
  const { status } = useSession();
  const t = useMessages(helpMessages);
  const [state, setState] = useState<{ enabled: boolean; message: string } | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/maintenance")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { enabled: boolean; message: string } | null) => setState(json))
      .catch(() => setState(null));
  }, [status]);

  if (!state?.enabled || dismissed) return null;

  return (
    <div className="fixed bottom-5 left-5 z-[60] flex max-w-[min(420px,calc(100vw-40px))] items-start gap-3 rounded-lg border border-amber-500/40 bg-dark-800 px-4 py-3 text-sm text-amber-200 shadow-2xl">
      <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
      <p className="flex-1">{state.message || t.maintenance}</p>
      <button type="button" onClick={() => setDismissed(true)} className="text-amber-300/70 hover:text-amber-200" aria-label={t.close}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
