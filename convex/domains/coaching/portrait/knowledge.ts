import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../../_generated/server";
import {
  cleanNote,
  emptyLearnerPortraitNotes,
  LEARNER_AUTHORITY_LIMITS,
  LEARNER_PORTRAIT_LIMITS,
  LEARNER_PORTRAIT_SECTIONS,
  LEARNER_PORTRAIT_TITLES_FOR_LEARNER,
  normalizeLearnerPortrait,
  parseWhatL2Knows,
  sameNote,
  WHAT_L2_KNOWS_FORMAT,
  WHAT_L2_KNOWS_VERSION,
  whatL2KnowsMarkdown,
  withLearnerAuthority,
  type LearnerPortrait,
  type LearnerPortraitKept,
  type LearnerPortraitSectionKey,
} from "../learner_portrait";

export async function portraitDoc(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  return await ctx.db.query("learnerPortraits")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId))
    .unique();
}

export function portraitFromDoc(doc: Doc<"learnerPortraits"> | null): LearnerPortrait {
  if (!doc) return { notes: emptyLearnerPortraitNotes(), recentConversations: [] };
  return withLearnerAuthority(
    normalizeLearnerPortrait({ notes: doc.notes, recentConversations: doc.recentConversations }),
    doc.kept ?? [],
    doc.forgotten ?? [],
  );
}

async function ensurePortraitDoc(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">) {
  const existing = await portraitDoc(ctx, learningProfileId);
  if (existing) return existing;
  const now = Date.now();
  const id = await ctx.db.insert("learnerPortraits", {
    learningProfileId,
    notes: emptyLearnerPortraitNotes(),
    recentConversations: [],
    processedThrough: 0,
    updatedAt: now,
  });
  return (await ctx.db.get(id))!;
}

export function whatL2KnowsView(doc: Doc<"learnerPortraits"> | null) {
  const portrait = portraitFromDoc(doc);
  const kept = doc?.kept ?? [];
  return {
    sections: LEARNER_PORTRAIT_SECTIONS.map(({ key }) => ({
      key,
      title: LEARNER_PORTRAIT_TITLES_FOR_LEARNER[key],
      items: portrait.notes[key].map((text) => ({
        text,
        yours: kept.some((item) => item.section === key && sameNote(item.text, text)),
      })),
    })),
    recentConversations: portrait.recentConversations,
    updatedAt: doc?.updatedAt ?? null,
  };
}

async function writeLearnerAuthority(ctx: MutationCtx, doc: Doc<"learnerPortraits">, change: {
  kept: LearnerPortraitKept[];
  forgotten: NonNullable<Doc<"learnerPortraits">["forgotten"]>;
}) {
  const forgotten = change.forgotten.slice(-LEARNER_AUTHORITY_LIMITS.forgotten);
  const portrait = withLearnerAuthority(portraitFromDoc(doc), change.kept, forgotten);
  await ctx.db.patch(doc._id, {
    notes: portrait.notes,
    kept: change.kept,
    forgotten,
    updatedAt: Date.now(),
  });
}

function requireNote(text: string) {
  const note = cleanNote(text);
  if (!note) throw new ConvexError("Write something for L2 to remember");
  return note;
}

export async function correctNote(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, input: {
  section: LearnerPortraitSectionKey; from: string; to: string;
}) {
  const doc = await ensurePortraitDoc(ctx, learningProfileId);
  const to = requireNote(input.to);
  const now = Date.now();
  const kept = (doc.kept ?? []).filter((item) => !(item.section === input.section && (sameNote(item.text, input.from) || sameNote(item.text, to))));
  if (kept.filter((item) => item.section === input.section).length >= LEARNER_AUTHORITY_LIMITS.keptPerSection) {
    throw new ConvexError("This section is full. Forget something in it first.");
  }
  const forgotten = sameNote(input.from, to) ? doc.forgotten ?? [] : [
    ...(doc.forgotten ?? []).filter((item) => !(item.section === input.section && sameNote(item.text, to))),
    { section: input.section, text: cleanNote(input.from), at: now },
  ];
  await writeLearnerAuthority(ctx, doc, { kept: [{ section: input.section, text: to, source: "corrected", at: now }, ...kept], forgotten });
}

export async function addNote(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, input: {
  section: LearnerPortraitSectionKey; text: string;
}) {
  const doc = await ensurePortraitDoc(ctx, learningProfileId);
  const text = requireNote(input.text);
  const now = Date.now();
  const kept = (doc.kept ?? []).filter((item) => !(item.section === input.section && sameNote(item.text, text)));
  if (kept.filter((item) => item.section === input.section).length >= LEARNER_AUTHORITY_LIMITS.keptPerSection) {
    throw new ConvexError("This section is full. Forget something in it first.");
  }
  const forgotten = (doc.forgotten ?? []).filter((item) => !(item.section === input.section && sameNote(item.text, text)));
  await writeLearnerAuthority(ctx, doc, { kept: [{ section: input.section, text, source: "written", at: now }, ...kept], forgotten });
}

export async function forgetNote(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, input: {
  section: LearnerPortraitSectionKey; text: string;
}) {
  const doc = await portraitDoc(ctx, learningProfileId);
  if (!doc) return;
  const kept = (doc.kept ?? []).filter((item) => !(item.section === input.section && sameNote(item.text, input.text)));
  const forgotten = [...(doc.forgotten ?? []), { section: input.section, text: cleanNote(input.text), at: Date.now() }];
  await writeLearnerAuthority(ctx, doc, { kept, forgotten });
}

export async function forgetConversation(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, input: { date: string; gist: string }) {
  const doc = await portraitDoc(ctx, learningProfileId);
  if (!doc) return;
  await ctx.db.patch(doc._id, {
    recentConversations: doc.recentConversations.filter((item) => !(item.date === input.date && sameNote(item.gist, input.gist))),
    updatedAt: Date.now(),
  });
}

export async function forgetEverything(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, now: number) {
  const doc = await ensurePortraitDoc(ctx, learningProfileId);
  await ctx.db.patch(doc._id, {
    notes: emptyLearnerPortraitNotes(),
    recentConversations: [],
    kept: [],
    forgotten: [],
    forgottenBefore: now,
    processedThrough: Math.max(doc.processedThrough, now),
    refreshClaimedAt: undefined,
    updatedAt: now,
  });
}

export const FORGET_RECALL_BATCH = 100;

export async function deleteForgottenRecall(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, before: number) {
  const chunks = await ctx.db.query("conversationRecallChunks")
    .withIndex("by_learningProfileId_and_sourceCreatedAt", (q) => q.eq("learningProfileId", learningProfileId).lt("sourceCreatedAt", before))
    .take(FORGET_RECALL_BATCH);
  for (const chunk of chunks) await ctx.db.delete(chunk._id);
  return chunks.length;
}

export function whatL2KnowsExport(doc: Doc<"learnerPortraits"> | null, language: string, now: number) {
  const portrait = portraitFromDoc(doc);
  const exportedOn = new Date(now).toISOString().slice(0, 10);
  return {
    fileName: `what-l2-knows-${language}-${exportedOn}`,
    json: JSON.stringify({
      format: WHAT_L2_KNOWS_FORMAT,
      version: WHAT_L2_KNOWS_VERSION,
      exportedAt: new Date(now).toISOString(),
      language,
      notes: portrait.notes,
      recentConversations: portrait.recentConversations,
    }, null, 2),
    markdown: whatL2KnowsMarkdown(portrait, exportedOn),
  };
}

export const IMPORT_MAX_CHARACTERS = 100_000;

function readImport(json: string) {
  const imported = json.length <= IMPORT_MAX_CHARACTERS ? parseWhatL2Knows(json) : null;
  if (!imported) throw new ConvexError("This isn't a What L2 knows export");
  return imported;
}

export function importPreview(doc: Doc<"learnerPortraits"> | null, json: string) {
  const current = portraitFromDoc(doc);
  const imported = readImport(json);
  return {
    sections: LEARNER_PORTRAIT_SECTIONS.map(({ key }) => ({
      key,
      title: LEARNER_PORTRAIT_TITLES_FOR_LEARNER[key],
      adds: imported.notes[key].filter((item) => !current.notes[key].some((known) => sameNote(known, item))),
      known: imported.notes[key].filter((item) => current.notes[key].some((known) => sameNote(known, item))).length,
    })).filter((section) => section.adds.length || section.known),
    conversations: imported.recentConversations.filter((item) =>
      !current.recentConversations.some((known) => known.date === item.date && sameNote(known.gist, item.gist))).length,
  };
}

export async function importWhatL2Knows(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, json: string) {
  const imported = readImport(json);
  const doc = await ensurePortraitDoc(ctx, learningProfileId);
  const now = Date.now();
  const current = portraitFromDoc(doc);
  const kept = [...(doc.kept ?? [])];
  for (const { key } of LEARNER_PORTRAIT_SECTIONS) {
    for (const text of imported.notes[key]) {
      if (current.notes[key].some((known) => sameNote(known, text))) continue;
      if (kept.filter((item) => item.section === key).length >= LEARNER_AUTHORITY_LIMITS.keptPerSection) break;
      kept.push({ section: key, text, source: "imported", at: now });
    }
  }
  const forgotten = (doc.forgotten ?? []).filter((gone) => !kept.some((item) => item.section === gone.section && sameNote(item.text, gone.text)));
  const recentConversations = normalizeLearnerPortrait({
    notes: {},
    recentConversations: [...current.recentConversations, ...imported.recentConversations.filter((item) =>
      !current.recentConversations.some((known) => known.date === item.date && sameNote(known.gist, item.gist)))],
  }).recentConversations.slice(0, LEARNER_PORTRAIT_LIMITS.recentConversations);
  await ctx.db.patch(doc._id, { recentConversations });
  await writeLearnerAuthority(ctx, (await ctx.db.get(doc._id))!, { kept, forgotten });
}
