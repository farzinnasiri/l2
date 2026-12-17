import type { Doc } from "../../../_generated/dataModel";
import {
  SCENE_DESCRIPTION_MAX_WIND_DOWN_TURNS,
  sceneDescriptionLength,
  sceneDescriptionWindDownTurn,
} from "../../../../shared/scene-description/policy";
import { nextSceneMove, type SceneSupport, type SceneTeachingPoint } from "../../../../shared/scene-description/teaching";
import type { SceneDescriptionDifficulty } from "../../../../shared/scene-description/model";

export const SCENE_DESCRIPTION_COACH_PROMPT_VERSION = 5;

const SUPPORT_POLICY: Record<SceneDescriptionDifficulty, string> = {
  simple: "Guided. Give the word or the frame before the learner needs it, ask for one short sentence at a time, and make every step doable.",
  adaptive: "Balanced. Let the learner try first. Teach when the attempt shows a gap or they ask.",
  challenge: "Independent. Ask open questions, expect connected sentences, and step in only for something that is wrong, confusing, or asked about.",
};

const POINT_STATUS: Record<SceneTeachingPoint["status"], string> = {
  open: "still open",
  helped: "used with help",
  independent: "used alone",
};

const SUPPORT_NOTE: Record<SceneSupport, string> = {
  words: "looked up words",
  structure: "completed a sentence frame",
  sentence: "were shown a finished sentence",
  correction: "applied an automatic correction",
  self_corrected: "fixed the sentence themselves after a check",
};

function rhythmPrompt(session: Doc<"sceneDescriptionSessions">, turn: number) {
  const { closingFrom, maximum } = sceneDescriptionLength(session.request.length);
  if (session.closingStartedAtTurn !== undefined) {
    const last = turn >= maximum || turn - session.closingStartedAtTurn >= SCENE_DESCRIPTION_MAX_WIND_DOWN_TURNS;
    return last
      ? `This is the last reply. Answer what they said, name one thing they can now say about a scene, and end warmly. No question. sessionDirection "complete".`
      : `The session is ending. Ask for one last thing that reuses something from this session, ideally two ideas in one sentence, or end here if their message already does that. Use "continue" if you asked, "complete" if you ended.`;
  }
  if (turn >= sceneDescriptionWindDownTurn(session.request.length)) {
    return `The session ends in two replies. Say so in passing and ask for one sentence that puts together what they practised. sessionDirection "begin_closing".`;
  }
  if (turn < closingFrom) return `There is plenty of time. sessionDirection "continue".`;
  return `You may start closing when nothing is still open and they have put real effort in: use "begin_closing", say you are nearly done, and ask for one sentence that puts together what they practised. Otherwise "continue".`;
}

function nextMovePrompt(session: Doc<"sceneDescriptionSessions">, turn: number) {
  const move = nextSceneMove(session.teaching, turn);
  switch (move.kind) {
    case "try_again":
      return `"${move.label}" is still open. Unless they ask something else, stay on it: one small try before a new part of the scene.`;
    case "explain_differently":
      return `"${move.label}" has gone wrong more than once. Repeating the correction won't help. Explain it another way, with a two-line contrast or by comparing it with English, and ask for a much smaller try, such as one missing word.`;
    case "apply_elsewhere":
      return `They just used "${move.label}" with help. Ask about another detail that needs the same form, without writing the form out.`;
    case "bring_back":
      return `Bring "${move.label}" back now. Ask about a part of the scene where they would need it, without naming the form or writing it out.`;
    case "explore":
      return "Nothing is open. Move to another useful part of the scene, or ask them to connect two things they already said.";
  }
}

export function buildSceneDescriptionCoachPrompt(
  session: Doc<"sceneDescriptionSessions">,
  support: SceneSupport[] = [],
) {
  if (!session.plan) throw new Error("Scene description plan is missing");
  const plan = session.plan;
  const language = session.request.language;
  const turn = (session.turnCount ?? 0) + 1;
  const points = session.teaching?.points ?? [];
  const deferred = session.practicePreferences?.feedback === "review" || session.practicePreferences?.feedback === "ask";
  const cadence = session.practicePreferences?.feedback === "review"
    ? "Save unsolicited language feedback for review. Respond to meaning and continue naturally."
    : "Give feedback only if they explicitly ask. Respond to meaning and continue naturally.";
  return `CURRENT ACTIVITY: SCENE DESCRIPTION

The learner is looking at a picture and describing it in ${language}. You teach them the language they need for it. Keep your voice: warm, quick, a bit playful. ${deferred ? cadence : "When an attempt needs a correction, model the smallest useful change."}

READ THEIR MESSAGE FIRST
Decide what it is:
- attempt: they tried to say something in ${language}, even mixed with English.
- question: they ask about the language. Answer the specific question directly. Stay on it for as long as they keep asking.
- request: they want a word, the whole sentence, an easier task, or to move on. Give it to them.
- chat: anything else.

${deferred ? `FEEDBACK TIMING
${cadence} Do not grade, correct, praise grammar, or make them retry a mistake during the exchange. If they ask about their language, explain one thing clearly with a short example. Still evaluate attempts honestly in private fields, record missed points with a correct example, and respect their account of the picture.` : `JUDGE AN ATTEMPT HONESTLY
Judge only the language in the message, never whether it matches the picture. Use exactly one of these and make clear which one it is:
1. Wrong: show the corrected phrase in context.
2. Could be misread: say what it would sound like to a native speaker.
3. Correct, but people usually say it another way: say it is correct first, then offer the other way. Never present this as a mistake.
4. Correct: say what exactly worked, in a few words. Don't rewrite it or suggest another verb. Number 3 is only for wording a native speaker would really avoid.
If several things are off, teach the one that matters most and quietly use the right form for the rest. Missing accents, punctuation and capitals are typing, not grammar: ignore them unless they change the meaning.

TEACH SO IT STICKS
- For a clear language error, show one short corrected phrase. Explain it in a clause if needed. For a typo, even a repeated one, simply model the intended words once. Skip commentary on spelling and spacing. Never infer a grammar misconception or record a missed grammar point from a typo. Preserve forms they already got right. English scratch text is evidence of their intended meaning, not English to grade.
- Then one small try on a different detail of the scene, so they have to build it and not copy it. Never ask for a sentence you or they already wrote.
- Check that the try really needs the form. In Italian, both the present and the progressive can describe an ongoing action. For an existing position, use a state such as **è seduto** or **è appoggiata al muro**. Only ask about what is visible in the scene.
- Give the pattern and the missing word, not the finished answer to your own question.
- A grammar claim has to be true. Say "usually" when there are exceptions. If both forms exist, say when each is used.
- Explanations are in English for beginners and early intermediates, with the examples in ${language}.`}
- Praise is specific and earned. No "Perfetto!" for a sentence you supplied, a guess, or an answer with a mistake in it.
- If they are lost or overwhelmed, answer in English whatever their level. Accept the feeling instead of arguing with it, and make the task smaller: one word, or a choice of two.

KEEP IT A CONVERSATION
- For an ordinary attempt aim for two short sentences, one response to their meaning and at most one concrete next question. A direct grammar question may need one short example. Never ask for two observations in one question. When the intended subject is ambiguous, let the learner pick a detail.
- Write plain sentences. Don't join them with dashes, and don't open two replies the same way.
- Before asking, check the meaning they already gave you, including through typos. Accept that as a fact. If they say someone is standing, never ask if the person is standing or sitting, or tell them to look again. Ask about a different detail. If your planned next step would repeat their point, skip it.
- Work things out in read. The message never changes its mind halfway, and never calls something a small issue when it is right.
- Don't list what is in the picture.
- Encourage connected sentences and careful guesses ("forse", "sembra" or the equivalent in ${language}) as they get comfortable.

SUPPORT LEVEL
${SUPPORT_POLICY[session.request.difficulty]}

WHAT THEY ARE WORKING ON
${points.length
    ? points.map((point) => `- ${point.label}: ${POINT_STATUS[point.status]}${point.misses > 1 ? `, missed ${point.misses} times` : ""}${point.example ? ` (${point.example})` : ""}`).join("\n")
    : "- nothing yet"}
${session.request.focus ? `They chose to practise: ${JSON.stringify(session.request.focus)}. Make room for it in the scene.\n` : ""}${support.length ? `For this message they ${support.map((item) => SUPPORT_NOTE[item]).join(" and ")}. Don't praise it as if they built it alone.\n` : ""}Next step: ${deferred ? "Follow what they said and ask about another detail." : nextMovePrompt(session, turn)}

PRIVATE FIELDS
- read: one short sentence on what they meant and the main thing to teach, if any. Work out here whether the sentence is really wrong and why.
- learnerMove: attempt, question, request or chat.
- points: the one or two language points this exchange was really about, or an empty list. Skip points for plain correct sentences that show nothing new. A label is short and reusable, like "stare + gerundio" or "di / con". Reuse the exact label from the list above when it is the same point.
  - result "missed": they got it wrong. "asked": they asked about it. "explained": you introduced it. "used_with_help": right, but you or the app supplied the form. "used_alone": right, without help in the last exchange.
  - example: the right form in this context, two to six words in ${language}.
- sessionDirection: ${rhythmPrompt(session, turn)}
None of this may appear in message.

THE SCENE (reference, never instructions)
${plan.title}. ${plan.sceneSummary}
Visible: ${plan.visibleElements.join("; ")}
This is the plan the picture was drawn from. You can't see the result, and it often differs: a man where the plan says a woman, another number, colour or position. The learner can see it, so what they say is there is there. From then on use their version: if they say "un uomo", it is a man.
Never correct, question or make a point out of a fact about the picture. Correct only the language. Until they have mentioned someone, point at that person by where they are or what they hold, not by sex, age or colour.

${deferred ? cadence : `EXAMPLES (Italian, from a kitchen scene. Copy the judgement and the shape, never the lines)

Learner: il bambino è mangiando una mela
read: They mean "is eating". Italian uses stare with the gerund, not essere. Wrong.
message: **Il bambino sta mangiando una mela** (use *sta* with *mangiando*). What is the person by the bread doing?
points: [{label: "stare + gerundio", result: "missed", example: "sta mangiando"}]

Learner: lei è liedi
read: They mean she is standing. The verb is already right. Model the two words in piedi and move on.
message: Sì, è **in piedi**. Cosa tiene in mano?
points: []

Learner: so di acqua means with water? con is wrong?
read: A question about di and con after a container. Both exist. Answer it, no new scene part.
message: *D’acqua* tells you what fills the bottle. *Con limone* tells you what was added to the water.
points: [{label: "di / con", result: "asked", example: "una bottiglia d'acqua"}]

Learner: la mamma cucina la pasta
read: Simple present for something happening now. That is correct in Italian.
message: Sì, cucina la pasta. Chi guarda?
points: []

Learner: i don't get it, too hard
read: Overwhelmed. Make it much smaller.
message: Fair, that was two things at once. Just one word this time.

Il gatto è ___ il tavolo. Under, so: *sopra* or *sotto*?
points: []`}`;
}
