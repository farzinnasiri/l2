# Life and Roleplay

`/life` is an experimental persistent world for situated Italian conversations.
It supplements Roleplay; this build does not remove its entry point or sessions.

| Capability | Life now | Relationship to Roleplay |
| --- | --- | --- |
| Situation selection | A reproducible daily board: one story mission, three side missions, and occasional favors/calls | Pack templates replace free-form scenario generation; one station variant generates private character context in its first AI turn |
| Character prompts | Eight pack-owned cards, schedules, daily moods, motives, relationships and distinct voices | Uses the same shared model execution and trace infrastructure; adds persistent character-specific memory |
| Conversation | Real Convex actions, bounded history, mission-defined permitted facts/outcomes, deterministic consequences | Reuses Coach Access reservation/consumption and the Roleplay turn allowance; the old `life_episode.turn` remains available for the deployed frontend |
| Coaching | The standard L2 production dock: next step, draft checking, expression support and templates | Reuses Production Assistance directly in real mode; authored adapters only with `?mock=1` |
| Suggestions | Authored task-specific phrase chunks and sample replies, plus real composer suggestions | Does not yet reuse Roleplay's separate scenario-aware suggestions action |
| Review | Bounded evidence-based expression notes during turns, completed mission summaries, actual learner phrases and free repair moves on a day postcard | Adopts Roleplay's evidence/next-phrase approach; does not run the full scored three-criterion Roleplay review or write recurring Learning Focus Evidence |
| Continuity | Convex day saves, wallet, bag, seeded board, character familiarity/warmth, quoted facts, open threads and episode logs | New Life domain persistence; no migration of existing Roleplay sessions |
| Speech | Shared real speech/transcription in real mode; authored ambient walker lines | Eight named voices; offline mode uses browser speech without requesting generated speech |

The referee accepts only current-stage facts, speakers and outcomes. It requires
all stage facts before advancing, charges integer cents only on completion, and
never awards purchases because a learner stayed silent or reached a turn limit.
Repair requests remain free. Drafting, recording, model latency, speech, pause
and hidden tabs do not consume patience.

Coach Appointment access is inherited from the existing capability boundary.
Whether a persistent world conversation should require a Coach Appointment is
an unresolved product decision; this implementation does not relax that gate.

Before Roleplay can become an entry point into Life:

- Decide how arbitrary Roleplay situations map to places, cast and allowed
  mission outcomes. This build supports authored missions rather than arbitrary
  client-authored goals.
- Carry Coach Session identity and completion into the existing Learning Plan,
  Learning Activity Evidence and recurring Learning Focus workflows. Life saves
  and mission runs are separate records today.
- Connect the full Roleplay review and retries to the day loop without adding a
  model call to every walker or frame.
- Decide how to resolve/retire open character threads. This build bounds and
  recalls them; it does not infer that a promise was fulfilled in the real world.
- Develop a longer story arc, a replenishing economy and further city packs.
  Today the recurring market story anchors each day, while side missions unlock
  by day, language band and relationship. Berlin is a deterministic engine
  fixture, not a selectable experience.

A mission completion is game evidence, not proof of real-world proficiency.
