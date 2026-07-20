# Refactor Baseline

Recorded from clean `main` commit `5dec5e3a66f4b514037f1d461db37767dc8f005a`
on 2026-07-20.

## Automated checks

- `npm test`: pass — 44 files, 186 tests.
- `npm run lint`: pass with no reported warnings.
- `npm run build`: pass when run with the existing local environment. A clean
  worktree without `NEXT_PUBLIC_CONVEX_URL` fails while prerendering `/chat`, so
  checkpoint builds must load the local environment without committing it.

## Migration order

1. Architecture rails and reading-playback pilot.
2. Identity and learning profile.
3. Vocabulary, practice, and learning plan.
4. Reading.
5. Coach access, schedules, and appointments.
6. Coach sessions and focused conversation.
7. Guided learning and roleplay.
8. Platform extraction and frontend completion.
9. Language and compatibility closeout.

The order establishes stable profile ownership before activity domains, stable
access decisions before coach-session consolidation, and the top-level coach
session before specialized coaching modes.
