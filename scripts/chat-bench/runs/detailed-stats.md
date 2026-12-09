| metric | Neon mean | Neon p50 | Neon p90 | Hydrogen mean | Hydrogen p50 | Hydrogen p90 |
|---|---:|---:|---:|---:|---:|---:|
| Turn time (send → full reply) | 11.00 | 10.48 | 17.63 | 4.95 | 4.78 | 5.83 |
| Time to first token | 4.03 | 3.62 | 5.25 | 2.15 | 2.23 | 2.56 |
| Time to first bubble text | 10.73 | 9.96 | 17.57 | 4.91 | 4.76 | 5.82 |
| Output speed (tok/s) | 134 | 120 | 206 | 288 | 227 | 315 |
| Output tokens / turn | 641 | 632 | 1002 | 505 | 518 | 717 |
|   of which reasoning | 518 | 543 | 785 | 399 | 415 | 590 |
| Prompt tokens / turn | 9607 | 7902 | 16319 | 8919 | 7902 | 8088 |
|   of which cached | 2032 | 0 | 6165 | 2200 | 0 | 5845 |
| Model calls / turn | 1 | 1 | 2 | 1 | 1 | 1 |
| Cost / turn ($) | 0.0327 | 0.0332 | 0.0422 | 0.0140 | 0.0152 | 0.0178 |

turns: Neon 48 Hydrogen 24
total spent: Neon $1.57 Hydrogen $0.34
Neon single-call turns 42 p50 9.62 s; tool turns 6 p50 17.65 s
Hydrogen single-call turns 22 p50 4.75 s; tool turns 2 p50 13.44 s

| scenario | Neon turn | Neon TTFT | Neon $ | Hydrogen turn | Hydrogen TTFT | Hydrogen $ |
|---|---:|---:|---:|---:|---:|---:|
| tiny-ciao | 6.4s | 3.8s | 0.029 | 3.8s | 2.1s | 0.007 |
| typo-office | 14.3s | 10.2s | 0.023 | 5.4s | 2.8s | 0.015 |
| a1-broken | 9.4s | 4.2s | 0.033 | 5.8s | 2.5s | 0.009 |
| english-bad-day | 10.3s | 2.7s | 0.035 | 5.2s | 2.3s | 0.016 |
| emoji-only | 8.0s | 5.2s | 0.030 | 3.4s | 2.3s | 0.014 |
| boh | 6.0s | 3.9s | 0.020 | 3.3s | 1.9s | 0.015 |
| grammar-english | 12.5s | 5.5s | 0.036 | 4.5s | 2.2s | 0.016 |
| ramble-codeswitch | 9.4s | 3.2s | 0.026 | 5.5s | 1.7s | 0.017 |
| correct-this | 9.7s | 3.9s | 0.034 | 5.1s | 2.3s | 0.016 |
| interview-panic | 12.1s | 2.9s | 0.029 | 5.3s | 1.6s | 0.009 |
| goodbye | 4.0s | 2.8s | 0.027 | 2.4s | 1.8s | 0.013 |
| meeting-20min | 13.9s | 3.0s | 0.031 | 5.7s | 1.3s | 0.018 |
| banter-dog | 7.5s | 4.4s | 0.031 | 3.8s | 2.0s | 0.015 |
| flirty | 9.9s | 3.0s | 0.034 | 4.8s | 2.3s | 0.016 |
| who-are-you | 11.5s | 3.4s | 0.036 | 5.4s | 3.7s | 0.015 |
| callback-dinner | 5.8s | 3.1s | 0.021 | 4.1s | 2.6s | 0.006 |
| multi-question | 14.5s | 3.9s | 0.037 | 6.1s | 2.4s | 0.018 |
| thanks-after-fix | 6.4s | 3.7s | 0.025 | 3.9s | 1.6s | 0.015 |
| app-progress | 23.2s | 4.1s | 0.050 | 5.0s | 1.6s | 0.018 |
| tired-plan | 17.2s | 4.3s | 0.055 | 4.0s | 2.4s | 0.016 |
| c1-bureaucracy | 14.7s | 2.5s | 0.029 | 4.5s | 2.2s | 0.016 |
| c1-annoyed | 10.9s | 2.5s | 0.034 | 4.8s | 2.0s | 0.008 |
| trip-naples | 15.2s | 6.3s | 0.043 | 13.4s | 2.3s | 0.015 |
| c1-landlord-story | 11.4s | 4.3s | 0.034 | 3.7s | 1.8s | 0.015 |
