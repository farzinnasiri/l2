import { describe, expect, it } from "vitest";
import {
  conversationRecallSearchText,
  conversationRecallLearnerText,
  conversationRecallVectorPartition,
  isConversationRecallQuestionOnlyText,
  selectConversationRecallCandidates,
  shouldRetrieveConversationRecall,
} from "./policy";

describe("conversation recall policy", () => {
  it("partitions vector search by learner and embedding version", () => {
    expect(conversationRecallVectorPartition("profile-123", 2)).toBe("profile-123:v2");
  });

  it("keeps distinctive multilingual search terms and skips greetings", () => {
    expect(conversationRecallSearchText("Dove sono adesso, a Praga o Milano?")).toBe("adesso praga milano");
    expect(conversationRecallSearchText("Was habe ich über meinen Kletterkurs gesagt?")).toBe("kletterkurs");
    expect(shouldRetrieveConversationRecall("Ciao")).toBe(false);
    expect(shouldRetrieveConversationRecall("Hello!")).toBe(false);
    expect(shouldRetrieveConversationRecall("Ciao, dove sono adesso?")).toBe(true);
    expect(shouldRetrieveConversationRecall("Dove sono adesso?")).toBe(true);
  });

  it("bounds learner source text without adding generated assistant prose", () => {
    const source = conversationRecallLearnerText("u".repeat(2_100));
    expect(source).toHaveLength(2_048);
    expect(source).toContain("[source continues in the original conversation]");
    expect(source).not.toContain("L2 replied");
  });

  it("prefers the newer source when relevance scores are close", () => {
    const selected = selectConversationRecallCandidates([
      {
        id: "older",
        sourceConversationId: "one",
        sourceCreatedAt: 100,
        text: "Learner said:\nI am in Milan.",
        vectorRank: 0,
        vectorScore: 0.76,
      },
      {
        id: "newer",
        sourceConversationId: "two",
        sourceCreatedAt: 200,
        text: "Learner said:\nI am in Prague.",
        vectorRank: 1,
        vectorScore: 0.74,
      },
    ]);
    expect(selected.map((candidate) => candidate.id)).toEqual(["newer"]);
  });

  it("drops weak vector matches and supplies only the strongest earlier thread", () => {
    const selected = selectConversationRecallCandidates([
      { id: "weak", sourceConversationId: "one", sourceCreatedAt: 4, text: "weak", vectorScore: 0.2 },
      { id: "one", sourceConversationId: "one", sourceCreatedAt: 3, text: "one", lexicalRank: 0 },
      { id: "two", sourceConversationId: "two", sourceCreatedAt: 2, text: "two", lexicalRank: 1 },
      { id: "three", sourceConversationId: "three", sourceCreatedAt: 1, text: "three", lexicalRank: 2 },
    ]);
    expect(selected.map((candidate) => candidate.id)).toEqual(["one"]);
  });

  it("does not treat an earlier question as evidence for its unanswered fact", () => {
    const selected = selectConversationRecallCandidates([
      {
        id: "question",
        sourceConversationId: "older-question",
        sourceCreatedAt: 100,
        text: "Learner said:\nDove sono rimasto questa settimana? E Brno che fine ha fatto?",
        vectorScore: 0.395,
      },
      {
        id: "statement",
        sourceConversationId: "newer-statement",
        sourceCreatedAt: 200,
        text: "Learner said:\nOggi sono arrivato a Trieste per qualche giorno.",
        vectorScore: 0.371,
      },
    ]);
    expect(selected.map((candidate) => candidate.id)).toEqual(["statement"]);
  });

  it("recognizes question-only source text despite emoji or source truncation", () => {
    expect(isConversationRecallQuestionOnlyText("Dove sono? 😅")).toBe(true);
    expect(isConversationRecallQuestionOnlyText("Dove sono? Ma quando torno? ✨")).toBe(true);
    expect(isConversationRecallQuestionOnlyText("Sono a Praga, e tu dove sei?")).toBe(false);

    const selected = selectConversationRecallCandidates([
      {
        id: "truncated-question",
        sourceConversationId: "older-question",
        sourceCreatedAt: 100,
        text: `Learner said:\n${conversationRecallLearnerText("Dove sono? ".repeat(220))}`,
        vectorScore: 0.8,
      },
    ]);
    expect(selected).toEqual([]);
  });

  it("keeps a relevant 0.39 match and drops an unrelated 0.37 match", () => {
    const selected = selectConversationRecallCandidates([
      {
        id: "relevant",
        sourceConversationId: "travel",
        sourceCreatedAt: 2,
        text: "I currently live in Vienna",
        vectorScore: 0.39,
      },
      {
        id: "unrelated",
        sourceConversationId: "grammar",
        sourceCreatedAt: 1,
        text: "Explain the passato prossimo",
        vectorScore: 0.37,
      },
    ]);

    expect(selected.map((candidate) => candidate.id)).toEqual(["relevant"]);
  });

  it("uses at most one earlier source conversation", () => {
    const selected = selectConversationRecallCandidates([
      { id: "luca-1", sourceConversationId: "running", sourceCreatedAt: 3, text: "Luca lives in Bologna", lexicalRank: 0 },
      { id: "luca-2", sourceConversationId: "running", sourceCreatedAt: 2, text: "Luca runs in Bologna", lexicalRank: 1 },
      { id: "learner", sourceConversationId: "travel", sourceCreatedAt: 1, text: "I now live in Vienna", vectorScore: 0.7 },
    ]);
    expect(selected.map((candidate) => candidate.id)).toEqual(["learner"]);
    expect(new Set(selected.map((candidate) => candidate.sourceConversationId)).size).toBe(1);
  });
});
