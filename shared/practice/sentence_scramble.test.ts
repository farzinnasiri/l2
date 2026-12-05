import { describe, expect, it } from "vitest";

import {
  createSentenceScrambleState,
  reduceSentenceScramble,
} from "./sentence_scramble";

describe("sentence reconstruction", () => {
  it("ends guided placement after three wrong choices", () => {
    let state = createSentenceScrambleState(["Il", "museo", "è", "qui."], "guided", "guided");
    const wrong = state.remainingTokens.find((token) => token.text !== "Il");
    expect(wrong).toBeDefined();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      state = reduceSentenceScramble(state, { type: "select", tokenId: wrong!.id });
    }

    expect(state.mistakeCount).toBe(3);
    expect(state.phase).toBe("settling");
    expect(state.success).toBe(false);
    expect(state.rejectedTokenId).toBe(wrong!.id);

    state = reduceSentenceScramble(state, { type: "show-feedback" });
    expect(state.phase).toBe("feedback");
  });

  it("lets free placement be edited and checks only after every tile is placed", () => {
    let state = createSentenceScrambleState(["Il", "museo", "è", "qui."], "free", "free");
    const wrongFirst = state.remainingTokens.find((token) => token.text !== "Il")!;
    state = reduceSentenceScramble(state, { type: "select", tokenId: wrongFirst.id });
    expect(reduceSentenceScramble(state, { type: "check" })).toEqual(state);

    state = reduceSentenceScramble(state, { type: "remove", tokenId: wrongFirst.id });
    for (const expectedWord of state.answerWords) {
      const token = state.remainingTokens.find((candidate) => candidate.text === expectedWord)!;
      state = reduceSentenceScramble(state, { type: "select", tokenId: token.id });
    }
    state = reduceSentenceScramble(state, { type: "check" });

    expect(state.phase).toBe("settling");
    expect(state.success).toBe(true);

    state = reduceSentenceScramble(state, { type: "show-feedback" });
    expect(state.phase).toBe("feedback");
  });

  it("moves a placed word to a new position in free placement", () => {
    let state = createSentenceScrambleState(["Il", "museo", "è", "qui."], "move", "free");
    for (const expectedWord of state.answerWords) {
      const token = state.remainingTokens.find((candidate) => candidate.text === expectedWord)!;
      state = reduceSentenceScramble(state, { type: "select", tokenId: token.id });
    }

    const firstToken = state.placedTokens[0];
    state = reduceSentenceScramble(state, {
      type: "move",
      tokenId: firstToken.id,
      toIndex: state.placedTokens.length,
    });

    expect(state.placedTokens.map((token) => token.text)).toEqual(["museo", "è", "qui.", "Il"]);
  });
});
