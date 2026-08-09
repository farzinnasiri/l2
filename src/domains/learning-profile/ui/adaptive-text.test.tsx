import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/domains/learning-profile/ui/language-context", () => ({
  useLanguage: () => ({
    language: "it",
    profile: { proficiencyLevel: 6 },
  }),
}));

import { AdaptivePluralText, AdaptiveText } from "./adaptive-text";

describe("adaptive text accessibility", () => {
  it("keeps translated text visible and exposes English without replacing the span's accessible name", () => {
    const html = renderToStaticMarkup(<AdaptiveText id="consistency.title" />);

    expect(html).toContain('lang="it"');
    expect(html).toContain('class="sr-only"');
    expect(html).toContain("Consistency");
    expect(html).not.toContain("aria-label");
    expect(html).not.toContain("<button");
  });

  it("uses the same accessible structure for count-bearing copy", () => {
    const html = renderToStaticMarkup(
      <AdaptivePluralText id="consistency.activeDays" count={2} />,
    );

    expect(html).toContain('lang="it"');
    expect(html).toContain('class="sr-only"');
    expect(html).toContain("active days");
    expect(html).not.toContain("aria-label");
  });
});
