import { describe, expect, it } from "vitest";
import { exampleContainsPhrase, inferPhrasePackRequest } from "../../../shared/vocabulary/phrase_pack";

describe("phrase-pack consent", () => {
  it("accepts multilingual confirmations of the exact offered situation and label", () => {
    const request = { place: "Saturday's produce stalls near home", count: 10, label: "Market" };
    const history = [{ role: "assistant", content: "Ne vuoi altre?", phrasePackOffer: request }];
    for (const reply of ["siii", "ja", "oui", "ok do it"]) expect(inferPhrasePackRequest(history, reply)).toEqual(request);
    for (const reply of ["nein", "why?", "just practice", "save them", "", "I had something else in mind", "Not for now", "No, I had a different situation in mind."]) expect(inferPhrasePackRequest(history, reply)).toBeUndefined();
    expect(inferPhrasePackRequest([{ role: "assistant", content: "Would you like to practice?" }], "yes")).toBeUndefined();
  });

});

describe("phrase-pack context validation", () => {
  it("allows a saved phrase to appear inside a longer example with different terminal punctuation", () => {
    expect(exampleContainsPhrase("Grazie per avermi invitato!", "Grazie!")).toBe(true);
    expect(exampleContainsPhrase("Mi dà anche un mazzetto di basilico.", "Mi dà anche un mazzetto di basilico?")).toBe(true);
  });

  it("still rejects an example that drops a meaningful word", () => {
    expect(exampleContainsPhrase("Mi dà un mazzetto di basilico?", "Mi dà anche un mazzetto di basilico?")).toBe(false);
    expect(exampleContainsPhrase("Suono il pianoforte.", "piano")).toBe(false);
  });
});
