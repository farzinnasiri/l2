# Example: UX Critique & Improvement

> This document shows how the Product Design Collaborator skill should respond when asked to critique or improve an existing UX flow.

---

## User Request

> "The practice session feels boring after a few days. Users are dropping off. How can we make it more engaging?"

---

## Design Collaborator Response

### 🎯 Core Insight
Practice sessions are the *retention engine* of L2, but if they feel like chores rather than progress, users will optimize for streaks (or quit) rather than genuine learning.

### 💡 The Opportunity

**Diagnosing "Boring"**:
Let me ask some clarifying questions first:
1. Where specifically are users dropping off? (Mid-session? After session 3? After day 7?)
2. Which practice mode shows the worst retention? (Smart, Newest, Hardest, Random)
3. Are users completing sessions but not returning, or abandoning mid-session?

*Assuming* the issue is **repetition fatigue** (same task types, same flow, predictable experience):

**Root Causes to Explore**:
| Symptom | Possible Cause | Evidence Needed |
|---------|----------------|-----------------|
| Drop-off after day 3-5 | Novelty wore off | Compare Day 1 vs Day 7 completion rates |
| Mid-session abandonment | Sessions too long | Completion rate by session length |
| Skipping to different features | Practice < Digest engagement | Feature time distribution |
| Low return rate | No compelling reason to return | Push notification click rates |

### 🏗️ Proposal: The Engagement Toolkit

#### 1. **Variety in Task Types** (Immediate Impact)

**Current State**: 2 task types (context-inference, sentence-scramble)
**Problem**: Predictable = boring

**Add 3-4 Additional Task Types**:

| Task Type | Description | Cognitive Load |
|-----------|-------------|----------------|
| **Audio Match** | Hear TTS, select correct written term | Low (listening) |
| **Rapid Fire** | 10 terms, 3 seconds each, binary yes/no | Low (speed) |
| **Production Prompt** | Given context, type the full sentence | High (production) |
| **Odd One Out** | 4 terms, pick the one that doesn't belong | Medium (semantic) |

**Implementation**: Randomly mix task types within a session (not A/A/B/B but A/B/C/A/D)

#### 2. **Variable Reward System** (The Hook Model)

**Current State**: Predictable XP per session
**Problem**: No dopamine surprise

**Add Variability**:
- **Bonus Rounds**: 20% chance of a "bonus term" appearing mid-session (+2x XP)
- **Streak Multipliers**: Answering 5 in a row without peeking = XP multiplier
- **Mystery Outcome**: "Today's session theme: Speed Challenge" (random mode injection)
- **Loot Box Mechanic**: End of session reveals a "discovered phrase" (Stealable unlocked)

#### 3. **Progress Visualization Overhaul**

**Current State**: Level Ring shows SRS status
**Problem**: Progress feels abstract

**Make Progress Tangible**:

```
┌─────────────────────────────────────────┐
│  YOUR JOURNEY                           │
├─────────────────────────────────────────┤
│  📚 357 terms in library                │
│                                         │
│  [░░░░░░████████████░░░░░░░░░░░░░░░░]   │
│   New (42)   Learning (189)   Known (126)│
│                                         │
│  🔥 This week: +23 to "Known"           │
│  🎯 At this pace: Fluent by March       │
└─────────────────────────────────────────┘
```

**Key Changes**:
- Show *net progress* ("This week: +23 to Known")
- Predict future ("Fluent by March" creates goal anchoring)
- Celebrate transitions ("🎉 'ciao' graduated to Level 4!")

#### 4. **Session Framing & Theming**

**Current State**: Generic "Start Practice" button
**Problem**: No emotional anticipation

**Create Anticipation**:
- **Daily Theme**: "Today's Focus: Your newest words" (Newest mode)
- **Challenge Modes**: "Beat the Clock" — session timer visible
- **Emotional Framing**: "Let's see how much you remember!" (curiosity trigger)
- **Stakes**: "3 terms are close to leveling up. Can you push them over?"

#### 5. **Social/Comparative Elements** (Longer-term)

**Options**:
- **Ghost Mode**: "You practiced 12 terms. Users like you average 15."
- **Leaderboards**: Weekly ranking among similar-level learners
- **Sharing**: "I just leveled up 5 terms!" → Shareable card

### 🎨 UX Details

**Session Start Screen Redesign**:
```
┌─────────────────────────────────────────┐
│                                         │
│  🌅 MORNING PRACTICE                    │
│                                         │
│  "Let's strengthen what you learned     │
│   yesterday. 3 terms are almost known!" │
│                                         │
│  ┌─────────┐  ┌─────────┐               │
│  │ Quick   │  │ Deep    │               │
│  │ 5 terms │  │ 10 terms│               │
│  │   ⚡    │  │   🧠    │               │
│  └─────────┘  └─────────┘               │
│                                         │
│  Today's mode: Speed Challenge 🏃       │
│                                         │
└─────────────────────────────────────────┘
```

**Mid-Session Micro-Moments**:
- After 5 correct: Subtle confetti + haptic
- Perfect answer (no peek, fast): "Nailed it! 🔥"
- Struggle term mastered: "You finally got [term]! Level up!"

**Session End Redesign**:
```
┌─────────────────────────────────────────┐
│                                         │
│  🎉 SESSION COMPLETE                    │
│                                         │
│  8/10 correct (80%)                     │
│  ⬆️ 2 terms leveled up                  │
│  🔥 3-day streak maintained             │
│                                         │
│  UNLOCKED: "prego" - stealable phrase   │
│            "Non c'è di che!"            │
│                                         │
│  [Share Progress]  [Continue Learning]  │
│                                         │
└─────────────────────────────────────────┘
```

### ⚠️ Considerations

**Risks**:
- **Over-Gamification**: Too many bells and whistles distract from learning
- **Complexity Creep**: More task types = more code to maintain
- **A/B Testing Needed**: Which changes actually improve retention?

**What NOT to Do**:
- Don't add leaderboards without opt-in (some users hate competition)
- Don't make sessions longer to add variety (respect time)
- Don't add notifications nagging users to practice (respects autonomy)

### 📐 Implementation Notes

**Quick Wins (1-2 days each)**:
1. Session framing text (emotionally engaging copy)
2. Mid-session celebration moments (haptic + micro-animation)
3. Session end redesign (progress summary)

**Medium Effort (1 week each)**:
1. 2 new task types (Audio Match, Rapid Fire)
2. Progress visualization dashboard
3. Bonus round mechanics

**Larger Investment (2+ weeks)**:
1. Themeable sessions with daily variety
2. Social/comparative features
3. Full variable reward system

**Metrics to Track**:
- Session completion rate (before/after)
- Sessions per user per week
- D7/D30 retention for practice-active users
- Time between sessions (are users coming back sooner?)

---

## Summary

The core engage loop is Practice → Progress → Pride. Right now, **Progress** feels invisible and **Pride** is absent. 

**Immediate Fixes**: Better framing, celebration moments, visible progress
**Medium-term**: Task variety, variable rewards
**Long-term**: Social proof and competition (carefully)

Start by making users *feel* their progress before adding engagement mechanics. Celebration before gamification.
