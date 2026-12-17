import { describe, expect, test } from "vitest";
import { withoutEchoedQuotes } from "./plain_text";

describe("withoutEchoedQuotes", () => {
  test("removes the quotes a translation model echoes around a reply", () => {
    expect(withoutEchoedQuotes("\"**Well done!** What is the man holding?\"", "**Bravo!** Cosa tiene in mano l'uomo?"))
      .toBe("**Well done!** What is the man holding?");
    expect(withoutEchoedQuotes("“Look at the dog.”", "Guarda il cane.")).toBe("Look at the dog.");
  });

  test("keeps quotes that the source had or that sit inside the text", () => {
    expect(withoutEchoedQuotes("\"Ciao!\"", "\"Hi!\"")).toBe("\"Ciao!\"");
    expect(withoutEchoedQuotes("\"Ciao\", he said, \"come stai?\"", "Hi, he said, how are you?"))
      .toBe("\"Ciao\", he said, \"come stai?\"");
  });
});
