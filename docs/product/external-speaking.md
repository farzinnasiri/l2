# Speaking with your own AI

Speak with L2 now offers a choice before microphone permission or paid admission:
Start in L2, or Use my own AI. The second path copies a provider-independent
prompt, then accepts the conversation result when the learner returns.

## Handoff

The export uses the same L2 character, comprehension, learner-level, and
turn-taking policy as live Speaking. Live backend delegation instructions are
excluded because an external app has no access to L2 tools. The snapshot contains
the Learning Language, Coach Style guidance, interest or linked Speaking
Activity’s topic and communication aim. It contains no credentials, email address,
or unrelated conversation history.

The learner pastes the prompt into their preferred app and starts voice mode.
When they say they are finished, the agent closes conversationally. The learner
leaves voice mode and asks for the result in text. A prompt cannot guarantee that
an external app will end its voice connection or retain an exact transcript.
The prompt tells it to mark missing turns rather than invent them.

The returned JSON has version 1, sessionId, learningLanguage, transcriptComplete,
ordered turns with speaker learner or l2 and text, and a conclusion. Plain JSON
or one fenced JSON block is accepted. The paste field runs the same validator immediately and disables Save for malformed JSON or missing fields. The backend validates again before saving. The parser limits results to 128,000
characters, 200 turns, 4,000 characters per turn, and a 2,000-character conclusion.

## Completion and evidence

- An export is durable and resumable per Learning Profile and linked Activity.
  Reopening it reuses the same session and its context snapshot.
- Exporting does not start a paid call, reserve speaking time, require an
  Appointment, or mark a Learning Activity as started.
- Import requires the owning authenticated learner, the exported session ID,
  and the original Learning Language. It cannot replace a live transcript.
- Transcript, conclusion, Coach Session history, and Activity Evidence save in
  one mutation. Retrying the same result has no additional effect; a different
  result cannot overwrite a saved conversation.
- Imports retain external provenance. Audio timing is unavailable, and the
  external agent’s conclusion remains its recap, not an L2 assessment.
- The same Speaking participation policy requires at least three meaningful
  learner turn groups with at least eight words in total. Assistant-only words,
  fillers, a brief exchange, or an incomplete transcript do not earn credit.
- Qualifying imports earn 0.75 Battery credit, the minimum native Speaking
  participation credit. We do not invent durations or award duration-based
  credit from self-reported timing. Pronunciation and Language Level are not
  assessed.
- A qualifying import fulfills its still-available linked Speaking Activity
  through the existing Activity Evidence pipeline. If that Activity has been
  completed, replaced, blocked, or deleted, the conversation still saves as
  unplanned evidence and does not fulfill a different Activity.
- Evidence is dated at import, rather than at prompt export. Imported sessions
  do not consume the daily or cycle voice allowance or occupy live pilot capacity.

## Operation

Frontend discovery is controlled by EXTERNAL_SPEAKING_ENABLED in feature flags.
Exports also honor the backend SPEAKING_ENABLED switch. Existing exported
conversations remain importable if live Speaking is later disabled.

speaking_external_export records creation and its context/version identifiers.
speaking_external_import records success, learner participation, completeness,
and evidence outcome, or a validation failure without saving transcript/evidence.
Neither event includes the prompt, spoken words, or conclusion. No L2 LLM call
is made to export or import; therefore this path has no server model trace or
voice-provider charge.

Prompt discovery: docs/ai-prompts.md.
