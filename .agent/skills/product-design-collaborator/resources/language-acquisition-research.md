# Language Acquisition Research Reference

> Quick reference for evidence-based language learning principles to inform product design decisions.

---

## Core Theories

### 1. Krashen's Input Hypothesis (i+1)
**Key Insight**: Learners acquire language when exposed to input slightly above their current level.

**Product Implications**:
- Content complexity must scale with proficiency
- L2's "Grime Matrix" directly implements this
- The 6 proficiency levels should have distinct vocabulary/grammar ceilings

### 2. Swain's Output Hypothesis
**Key Insight**: Producing language (speaking/writing) is *different* from understanding. Production forces learners to notice gaps in their knowledge.

**Product Implications**:
- Passive reading (Digest) alone is insufficient
- The Co-Pilot scaffolding system enables safe production
- Roleplay Mode is critical for production practice
- Error correction should focus on *noticing*, not punishment

### 3. Spaced Repetition (Ebbinghaus)
**Key Insight**: Memory decays predictably. Reviewing at optimal intervals maximizes retention.

**Product Implications**:
- L2's 5-level SRS system mirrors this research
- Intervals: [0, 1, 3, 7, 30] days maps to forgetting curve
- "Overdue" prioritization in Smart Mode is scientifically grounded

### 4. Elaborative Rehearsal
**Key Insight**: Items connected to existing knowledge are remembered better than isolated items.

**Product Implications**:
- "Bridge Terms" leverage associative memory
- Context phrases in TermMeaning connect words to situations
- Vocabulary Seeding injects known terms into new content

### 5. Incidental vs. Intentional Learning
**Key Insight**: Learning through meaningful context (incidental) creates stronger, more usable knowledge than rote memorization (intentional).

**Product Implications**:
- Digest content = incidental learning (natural exposure)
- Practice sessions = intentional learning (deliberate review)
- The combination is more effective than either alone

---

## Cognitive Load Theory

### Types of Cognitive Load
1. **Intrinsic**: Difficulty inherent to the material
2. **Extraneous**: Difficulty from poor instructional design
3. **Germane**: Effort used to create mental schemas

### Design Implications
- **Reduce Extraneous Load**: Clean UI, no visual clutter
- **Manage Intrinsic Load**: Progressive complexity (proficiency levels)
- **Increase Germane Load**: Encourage deep processing (explain, produce, connect)

### Specific Recommendations
| Load Type | Good Example | Bad Example |
|-----------|--------------|-------------|
| Extraneous | One action per screen | 10 buttons visible at once |
| Intrinsic | Present → Past → Subjunctive | All tenses simultaneously |
| Germane | "Use this word in a sentence" | "Match translation" |

---

## Motivation Research

### Self-Determination Theory (Deci & Ryan)
Three innate psychological needs:
1. **Autonomy**: Control over learning choices
2. **Competence**: Feeling of mastery and progress
3. **Relatedness**: Connection to others

**L2 Implementation**:
- Autonomy: Multiple Personas, Missions, Practice Modes
- Competence: SRS levels, Progress visualization, Competency markers
- Relatedness: (Future) Community features, Shared progress

### Flow State (Csikszentmihalyi)
Optimal engagement occurs when:
- Challenge ≈ Skill level
- Clear goals
- Immediate feedback
- Sense of control

**Design for Flow**:
- Practice difficulty should adapt to performance
- Clear session goals (5 terms, 10 terms)
- Instant right/wrong feedback with color coding
- Co-Pilot provides control without dependency

---

## Error Correction Research

### Best Practices (from SLA literature)
1. **Recasts > Explicit Correction**: Repeat the correct form naturally rather than saying "You made an error"
2. **Focus on Form (Not Forms)**: Correct errors in context, not in isolation
3. **Selective Correction**: Don't correct everything; focus on target structures
4. **Delayed Correction**: In production practice, let them finish, then address errors

**L2 Implementation**:
- Yellow glow for errors (non-intrusive)
- Tooltips show correct form (recast, not scolding)
- Co-Pilot's Silent Correction pattern
- Session summary can aggregate errors

---

## Vocabulary Acquisition Research

### Key Findings
| Factor | Research Finding |
|--------|------------------|
| **Encounters** | 10-15 exposures needed for acquisition |
| **Spacing** | Distributed practice > Massed practice |
| **Context** | Words in sentences > Isolated lists |
| **Depth** | Multiple meanings, collocations, usage patterns |
| **Production** | Active use cements memory more than recognition |

### Implications for L2
- Vocabulary Seeding ensures repeated encounters in content
- Hot/Cold pools balance recency and retrieval practice
- TermMeaning includes context phrase + grammatical context
- Practice tasks require production (sentence-scramble), not just recognition

---

## Mobile Learning Research

### Micro-Learning Effectiveness
- Optimal session: 3-7 minutes for retention
- L2's Short (5 terms ≈ 3-5 min) aligns with this
- Long (10 terms ≈ 8-12 min) for committed sessions

### Attention & Distraction
- Mobile users are frequently interrupted
- Design for resumability (session state persistence)
- Chunked content (Reading Modes: sentence, paragraph, article)

---

## References for Deep Dives

1. **Krashen, S.** (1982). *Principles and Practice in Second Language Acquisition*
2. **Nation, I.S.P.** (2001). *Learning Vocabulary in Another Language*
3. **DeKeyser, R.** (2007). *Practice in a Second Language*
4. **Sweller, J.** (1988). *Cognitive Load During Problem Solving*
5. **Laufer, B. & Hulstijn, J.** (2001). "Incidental vocabulary acquisition"
6. **Pimsleur, P.** (1967). "A memory schedule" (SRS origins)
