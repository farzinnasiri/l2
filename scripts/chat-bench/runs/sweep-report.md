# L2 main chat model sweep

**Recommendation.** Use `google/gemini-4-hydrogen@low` for L2 main chat. It cleared confirmation with 24/24 valid replies and 20/24 scenarios judged on par with Neon. Median turn time fell from 10.48 s to 4.78 s, a 54% reduction. First-token p50 fell from 3.62 s to 2.23 s. The sweep stopped after Hydrogen qualified.

| Model | Setting | Stage | Valid | Turn p50 / p90 | First token p50 | Output tok/s p50 | $/turn | Provider | Verdict |
|---|---|---|---|---|---|---:|---:|---|---|
| `google/gemini-4-neon` | low | Saved baseline, six screen scenarios | 12/12 | 9.80 s / 12.81 s | 3.36 s | 137 | $0.0315 | Google | Screen reference |
| `google/gemini-4-hydrogen` | low | Screen | 6/6 | 4.63 s / 7.42 s | 2.29 s | 226 | $0.0164 | Google | Pass. 53% lower p50, natural callbacks and Naples tool use |
| `google/gemini-4-neon` | low | Saved baseline, all scenarios | 48/48 | 10.48 s / 17.63 s | 3.62 s | 119 | $0.0327 | Google, Google AI Studio | Confirmation reference |
| `google/gemini-4-hydrogen` | low | Confirmation | 24/24 | 4.78 s / 5.83 s | 2.23 s | 207 | $0.0140 | Google | Pass. 20/24 on par, with no embarrassing turns in this sample |

## How Hydrogen texts

Hydrogen picked up learner memory, kept the broken-Italian exchange entirely in simple Italian, and could take a position in the C1 discussion. It used the app guide for progress and ran `inspect` and `offer` for Naples in both runs. I read all 24 confirmation replies alongside both saved Neon replies for each scenario.

- **Dinner callback.** Hydrogen «allora, com'è andata ieri sera a cena coi genitori di chiara? 👀» · Neon «allora, sei sopravvissuto alla cena coi genitori di Chiara ieri? 👀». Both pick up exactly where the learner left off. Neon adds a little more banter.
- **Direct correction.** Hydrogen «*sono andato* e *abbiamo comprato* frutta» · Neon «quasi! si dice "ieri sono andato al mercato con la mia ragazza e abbiamo comprato della frutta"». Both fix the forms. Neon gives Tom the whole sentence and follows with the rule.

Four confirmation replies were below Neon. These are the differences that affected the score.

- `boh` added a second bubble and a question to a low-energy one-word reply. Both Neon replies kept it to one line.
- `correct-this` supplied the corrected forms and skipped the full sentence and the two brief explanations.
- `interview-panic` offered a rehearsal and gave less useful ways to buy time in a real interview. The screen reply skipped the repair line altogether.
- `tired-plan` acknowledged the mood and left it there. Both Neon replies lightened the plan through `inspect` and `change_plan`.

Two formatting slips also showed up. Hydrogen used a raw ISO date in both Naples replies, as did one saved Neon reply. Its progress reply used an em dash while correctly pointing to Plan and Library. These slips are included in the comparison above and did not change those scenarios’ overall ratings. The 20/24 score is a manual assessment from one confirmation reply per scenario.

## Spend and method

**Total OpenRouter spend was $0.43512105.** The screen cost $0.098306625 and confirmation cost $0.336814425, summed from every recorded `steps[].cost`. No step costs were missing. The existing Neon baseline was reused.

The [public OpenRouter catalog](https://openrouter.ai/api/v1/models) listed the exact Hydrogen ID at $1.50 per million input tokens and $7.50 per million output tokens. Neon listed at $3 and $15 respectively. The harness uses low reasoning for Gemini 4. Both new runs used the full prompt, one repetition, and concurrency two. The table follows the harness’s percentile convention. First-token time uses the first stream chunk. Throughput uses the final model call and includes reasoning tokens. Turn latency and cost include all calls in the tool loop.

[Hydrogen screen transcripts](/Users/farzin/MyProjects/L2/scripts/chat-bench/runs/sweep-hydrogen-screen/report.md) · [Hydrogen confirmation transcripts](/Users/farzin/MyProjects/L2/scripts/chat-bench/runs/sweep-hydrogen-confirm/report.md) · [Neon baseline transcripts](/Users/farzin/MyProjects/L2/scripts/chat-bench/runs/neon-full-baseline/report.md)
