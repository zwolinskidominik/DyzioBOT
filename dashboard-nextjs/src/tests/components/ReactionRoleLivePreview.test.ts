import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReactionRoleLivePreview } from "@/components/reaction-roles/ReactionRoleLivePreview";

describe("ReactionRoleLivePreview", () => {
  it("shows English bot copy with the Polish dashboard hint", () => {
    const html = renderToStaticMarkup(createElement(ReactionRoleLivePreview, {
      botLang: "en",
      reactions: [],
      roles: [],
    }));

    expect(html).toContain("Choose your role");
    expect(html).toContain("Click a reaction to get a role!");
    expect(html).toContain("Dodaj reakcje, aby zobaczyć podgląd wiadomości.");
  });
});
