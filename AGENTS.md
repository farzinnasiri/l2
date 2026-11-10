# AGENTS.md

This file is for coding agents. Keep it compact. The code is the source of truth.

## Product Thesis

People do not want to learn a language. They want access to a life that the
language currently keeps them outside of.

The winning language product will optimize for successful participation in
that life, even when this means less time inside the app.

## Project Shape

L2 is a Next.js App Router language-learning app backed by Convex and Clerk.
The main product surfaces are:

- term library and SRS review
- daily reading delivery
- practice sessions
- AI coaching sessions
- onboarding, settings, TTS, and transcription

Use the paired-domain architecture before inventing new boundaries:

- `src/app/` - thin App Router composition entrypoints
- `src/domains/` - frontend domain model, application logic, and domain UI
- `convex/domains/` - backend domain policy, persistence, and orchestration
- `src/components/ui/` - shadcn/Radix primitives
- `src/platform/`, `convex/platform/` - technical adapters
- `src/shell/` - authenticated provider and navigation composition
- `convex/` - framework composition roots only

Before changing structure, trace the relevant flow through the current code and read the high-level architecture docs; do not infer the design from filenames alone.
Preserve the paired-domain direction established by the refactor, including thin composition roots and domain-owned policy, application logic, and UI.
Do not introduce new root-level modules, cross-domain shortcuts, or parallel abstractions until you have confirmed the existing boundary cannot own the change cleanly.

## Commands

```bash
make install
make dev
make lint
make test
make build
pnpm exec convex dev
```

### Local development URL

- Start the frontend with `make dev`; the Makefile runs it through Portless.
- Open `https://l2.localhost`; treat this as the canonical browser URL for local QA.
- Do not choose or hard-code a localhost port. Portless assigns the internal port and keeps this project's browser origin isolated from the other local apps.
- Keep `make dev` running for the duration of browser testing. Use the direct `pnpm run dev` command only when specifically diagnosing Portless itself.

## Deployment

- L2 currently has no active production backend. The active backend is the Convex development deployment `dev:impressive-jay-592`, including for `myl2.app`.
- In this repository, "deploy" or "sync the backend" means deploy to that development environment with `pnpm exec convex dev --once`.
- Do not run `pnpm exec convex deploy` or target the unused `prod:aware-salamander-508` deployment unless the user explicitly authorizes a production deployment in the current conversation.
- Treat `main` as the code source of truth for the deployed frontend and development backend. If development is intentionally deployed from uncommitted code, report that divergence explicitly.

`pnpm run build` intentionally uses webpack through the package script. Do not
change build tooling casually.

## Ground Rules

- Read the relevant code first. Do not rely on this file as an exhaustive map.
- Keep changes narrow and choose the simplest implementation that fully meets
  current requirements. Avoid speculative abstractions, configuration,
  indirection, and stopgaps intended to be replaced later. Do not clean up
  adjacent code, formatting, or old comments unless needed for the task.
- Grow the system in working end-to-end layers. Add each capability on top of a
  product that already works; do not trade working behavior for unfinished
  complexity.
- Never create a Git commit unless the user explicitly asks for a commit in the
  current conversation. Leave completed changes uncommitted by default.
- Before any authorized commit or push, audit every test added or changed in the
  intended change set against Test discipline below, then prune the test set
  before publication.
- Prefer existing constants, helpers, components, and Convex functions over new
  one-off logic. Check installed dependencies' documentation and types before
  reimplementing common functionality or adding a package; prefer established,
  well-maintained libraries when they reduce total complexity or improve
  reliability.
- Keep components modular and concerns within the established domain and
  platform boundaries.
- Do not preserve obsolete application paths with compatibility layers or
  fallbacks; remove them. Use explicit migrations only where durable stored data
  or deployed integrations require a safe transition.
- Before designing a solution, study how established products solve the same
  problem and prefer proven patterns and conventions over novel ones.
- Let Convex derive identity from Clerk auth. Client code should not pass user
  identity manually unless the existing API already requires it.
- Do not add auth bypasses for local testing.
- Keep generated files generated. Do not hand-edit `convex/_generated/**`,
  `.next/**`, service worker output, or build artifacts.
- If you touch Convex code, read `convex/_generated/ai/guidelines.md` first.
- New experimental behavior should be behind `src/constants/features.ts` unless
  the feature is clearly permanent.
- Instrument new features so product usage, outcomes, and failures are observable.
- Trace AI interactions when a feature calls an LLM, with the relevant user and session context.
- Use the existing observability infrastructure; inspect the code before extending it.
- After implementing a sufficiently large feature with multiple touch points,
  briefly report assumptions made where requirements were ambiguous and any
  material design tradeoffs. Examples include (not exhaustive or exlusive) abstraction versus a concrete
  implementation, reuse versus single responsibility, a custom implementation
  versus a library, consistency versus local optimization, and simplicity
  versus extensibility. Treat either choice as potentially valid; state what was
  chosen, why it fit this change, and the main consequence rather than framing
  the alternative as inherently wrong.

## Source-of-Truth Boundaries

- Backend work with secrets or external APIs belongs in Convex actions, not
  Next Server Actions.
- Human-editable AI prompt policy belongs in the owning domain's `prompts/`
  directory and uses `*.prompt.ts`; `docs/ai-prompts.md` is the discovery map.
  Keep provider execution and model routing in `convex/platform/ai/`.
- For AI features or L2 companion/character behavior, consult
  `docs/product/l2-character.md` and `docs/product/l2-intelligence.md`; do not
  load them for unrelated work.

- Read `UBIQUITOUS_LANGUAGE.md` before naming business concepts. Public APIs,
  domain types, URL parameters, and product copy use its canonical terms.
  Persistence and observability adapters may retain legacy names; see
  `docs/architecture/paired-domain-roots.md`.

## UI Expectations

- Before product design, product brainstorming, UX strategy, or feature concept
  work, read `.agents/skills/design-language-learning-products/SKILL.md` and the
  references it routes to for the task.
- Read `DESIGN.md` before changing UI, motion, or sound. Refresh it whenever a
  change adds or alters durable design tokens, shared components, interaction
  patterns, animation rules, or sound conventions. Keep transient feature and
  screen inventories out of it.
- Match the existing app style before introducing a new visual language.
- Use shadcn/Radix primitives from `src/components/ui/` where they exist.
- Use `framer-motion` for gestures, reveal/hide transitions, and layout motion
  that already follows local patterns.
- Use `lucide-react` icons for icon buttons.
- Keep mobile layouts real, not just scaled-down desktop.
- For reader/practice/chat interactions, verify the interaction in a browser when
  possible. If auth blocks browser verification, say that explicitly.

## Convex Notes

Convex is the durable source of truth for backend-backed state. Client caches are
only local acceleration or UI convenience.

Do not reintroduce frontend-only selection for practice terms. The authenticated
selection query and cooldown logic live in `convex/domains/practice/`; final
SRS outcomes are applied through `convex/domains/vocabulary/`.

## Local QA

Clerk development test emails use the `+clerk_test` suffix. If a local
verification code is requested, Clerk's fixed development code is `424242`.

All test user passwords are: AB12CD34ef

Current test users: test1+clerk_test@example.com -> italian

## Verification

For ordinary code changes, run:

```bash
pnpm run lint
pnpm run build
```

Current lint has warnings in existing code. Do not expand the warning set. If a
new dependency or framework rule creates a large unrelated lint refactor, prefer
a scoped config decision over rewriting unrelated app flows.

### Test discipline

- A test earns its cost when it preserves distinct product behavior, a safety
  boundary, a state transition, a persistence or concurrency invariant, or a
  regression worth remembering. Delete it when a product owner would not care
  about the change, a stronger test already protects the rule, or it only checks
  prose, display copy, constants, types, or mocked output.
- Test at the strongest practical boundary and describe behavior in domain
  language. Hide incidental setup in small domain-local fixtures, keep policy
  choices visible, and control time explicitly.
- Merge cases that express the same rule. Keep them separate when their failures
  teach different things or one longer scenario represents a coherent business
  transaction.
- Keep feedback fast and the test system simple. Add E2E coverage or new test
  infrastructure only for an important gap cheaper tests cannot cover. Never
  optimize for test count or coverage percentage.

## Documentation Discipline

Update this file only when adding or changing a durable convention that future
agents need to know. Do not add long file inventories, route tables, or details
that can be found faster with `rg`.

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`pnpm exec convex ai-files install`.

<!-- convex-ai-end -->

## Package manager

Use pnpm 12.16.1, pinned in `package.json`. Run `make install` to install the
locked dependencies with `pnpm install --frozen-lockfile`. Commit `pnpm-lock.yaml`
when changing dependencies. Keep each package root independent; pnpm shares package
contents through its global store. Do not commit `node_modules` or create npm/yarn
lockfiles. Dependency build permissions live in `pnpm-workspace.yaml`.
