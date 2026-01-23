# Example: Feature Design Review

> This document shows how the Product Design Collaborator skill should respond when asked to evaluate or propose a feature.

---

## User Request

> "I want to add a feature where users can record themselves speaking and the AI gives feedback on pronunciation. Is this a good idea?"

---

## Design Collaborator Response

### 🎯 Core Insight
Pronunciation feedback is high-value but high-risk—the technical accuracy of AI speech assessment directly impacts user trust. A poorly calibrated system can *harm* confidence and retention.

### 💡 The Opportunity
**The User Need is Real**: Speaking is the #1 goal for most language learners, yet it's the least practiced skill. Fear of "sounding wrong" creates a production barrier.

**Current Gap in L2**: 
- TTS provides *input* (hearing native pronunciation)
- Practice sessions test *recognition* and *production* (typing)
- Nothing tests *oral production*

**JTBD Frame**: *"When I practice vocabulary, I want to know if I'm pronouncing it correctly, so I don't build bad habits I'll have to unlearn later."*

### 🏗️ Proposal

**Phased Approach**:

#### Phase 1: "Shadow Mode" (Low Risk, High Value)
- **Concept**: User listens to TTS, then records themselves *without AI scoring*
- **UX**: Side-by-side audio comparison (native vs. user)
- **Value**: Self-assessment builds awareness + creates recording habit
- **Risk**: Zero—no AI judgment to be wrong

#### Phase 2: "Fluency Indicators" (Medium Risk)
- **Concept**: AI evaluates *holistic fluency* (pace, hesitation, completion) not phoneme accuracy
- **Feedback**: "You spoke fluently!" / "Try again with fewer pauses"
- **Value**: Encourages smooth production without micro-judgment
- **Risk**: Low—coarse feedback is hard to "get wrong"

#### Phase 3: "Pronunciation Coaching" (High Risk, High Reward)
- **Concept**: Phoneme-level feedback on specific sounds
- **Feedback**: "Your 'r' in 'carro' sounds like English 'r'. Italian 'r' is rolled."
- **Prerequisite**: Validated speech recognition model for target languages
- **Risk**: High—incorrect feedback destroys trust

### 🎨 UX Details

**Shadow Mode UI**:
```
┌─────────────────────────────────┐
│  "caffè"                        │
│  ☕ /kafˈfɛ/                    │
├─────────────────────────────────┤
│  🔊 [▶ Listen]      [● Record]  │
├─────────────────────────────────┤
│  Native:  ▓▓▓▒░░░░░  0:02      │
│  You:     ▓▓░░░░░░░  0:01      │
│                                 │
│  [↻ Try Again]  [✓ Sounds Good] │
└─────────────────────────────────┘
```

**Interaction Flow**:
1. User taps term card → Detail page
2. Taps "Practice Pronunciation" button
3. Listens to TTS (auto-play or tap)
4. Records themselves (hold-to-record pattern)
5. Sees waveform comparison
6. Self-assesses or tries again

**Micro-copy**:
- Button: "Practice Pronunciation" (not "Test" which implies judgment)
- Prompt: "Listen, then record yourself" (clear sequence)
- Success: "Nice practice! Keep at it."
- Try Again: "Want to try once more?"

### ⚠️ Considerations

**Technical Challenges**:
- Speech-to-text quality varies by language (Italian > less common languages)
- Accent tolerance—learner accents are valid, not "wrong"
- Background noise handling on mobile

**Product Risks**:
- **Confidence Damage**: Harsh or incorrect feedback discourages speaking
- **Scope Creep**: Full pronunciation coaching is a product in itself
- **Distraction**: Could detract from core reading/vocabulary loop

**Alternative Approaches**:
1. **Partner with Existing Tech**: Use ELSA or Speechace API instead of building
2. **Human Feedback**: Allow users to share recordings to community for feedback
3. **Skip It**: Keep focus on reading/vocabulary, accept speaking gap

### 📐 Implementation Notes

**Phase 1 (Shadow Mode) Estimate**:
- **Effort**: 1-2 weeks (audio recording + playback UI)
- **Dependencies**: None (uses existing TTS)
- **New Components**: RecordingContext, AudioPlayer, WaveformVisualizer

**Success Metrics**:
- % of users who try pronunciation practice
- Retention lift for pronunciation-active users
- Qualitative: "Do you feel more confident speaking?" (survey)

**Feature Flag**: `FEATURES.PRONUNCIATION_PRACTICE`

---

## Summary

Start with **Shadow Mode**—it's low-risk, validates user interest, and builds the recording habit. Only advance to AI feedback after (a) proving demand and (b) validating speech recognition quality for Italian/German/Spanish.

**Recommendation**: ✅ Yes to Shadow Mode, 🟡 Wait-and-see on AI scoring.
