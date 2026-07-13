# UI/UX Remediation Log

The first motion and sound-design pass was structurally correct but experientially too subtle. The second pass below records the corrective implementation so future work does not confuse infrastructure changes with perceptible product craft.

| Issue | Resolution |
| --- | --- |
| Voice selection used clickable rows with ambiguous nested controls | Settings and onboarding now use native radio inputs with separate preview buttons, keyboard selection, labels, and accessible names. |
| Feature-local motion used broad `transition-all` and 300–500ms control timing | Onboarding, chat, roleplay, reading lab, and practice mode selection now use explicit properties and the shared 120/160/220/280ms vocabulary. |
| Practice feedback used raw green, amber, orange, and red utilities | Practice feedback now uses semantic success, learning-warning, and destructive tokens in light and dark themes. |
| Chat and roleplay coach duplicated composer interaction styling | `src/components/chat/composer-parts.tsx` now owns the shared surface, mic action, send action, and send reveal. |
| Onboarding hover and selection motion was too large and slow | Hover scale is capped at 1.03 and selection motion uses the shared fast/UI timing. |
| Home panels had equal visual weight | The quick-action surface is accented; consistency and recent terms are quieter divided sections. |
| Icon-only controls mixed native titles, absent help, and local tooltips | `src/components/ui/icon-tooltip.tsx` provides one delayed tooltip treatment while controls retain `aria-label`. |
| The first procedural engine imitated Sensory UI instead of using it | The official Sensory UI core is installed under `src/lib/sensory-ui/` and covered by an integration test for all 17 semantic roles. |
| Motion existed mostly as generic component transitions | Home arrival, library result changes, directional onboarding, and practice completion now have explicit state-change choreography. |
| Obsolete WAV files remained after procedural sound replaced them | The unreferenced files under `public/sounds/` were removed. |
| The default accent was neutral/black and reload could flash it before the saved accent arrived | Blue is now the static and runtime default. A pre-paint bootstrap applies cache immediately; without cache, content waits for auth and Convex settings before becoming visible. |
| One organic timbre was applied indiscriminately to every semantic role | The extensible `l2` pack now composes crisp control, aero surface, glass information, organic progress, and soft warning/error timbres at a quieter master volume. |
| Dialogs, dropdowns, selects, tabs, switches, and pagination depended on scattered feature calls | Structural cues now live in shared primitives, including controlled dialogs opened by feature state. Duplicate feature-level structural cues were removed. |
| Level editing, inbox, practice setup, appearance, learning actions, and reading cards had missing or incorrectly weighted cues | These surfaces now distinguish subtle adjustment, toggle, direction, confirmation, overlay, notification, and hero intent. |

No open issues remain from this audit.
