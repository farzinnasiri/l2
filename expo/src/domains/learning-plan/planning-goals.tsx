import { Check, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { motionTiming } from '@/theme/motion';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { interestById } from '@l2/domains/learning-profile/interests';

const categories = [
  { label: 'People', ideas: ['Join a dinner conversation', 'Make friends who speak the language', 'Tell a story without losing everyone', 'Keep up with jokes', "Feel at home with my partner's family"] },
  { label: 'Dating', ideas: ['Flirt without freezing', 'Enjoy a first date', 'Message someone I like', 'Say what I feel', 'Sound like myself with someone new'] },
  { label: 'Work', ideas: ['Speak up in meetings', 'Handle a job interview', 'Explain my work to a client', 'Disagree without sounding rude', 'Chat with colleagues over lunch'] },
  { label: 'Everyday life', ideas: ['Handle an appointment on my own', 'Explain a problem over the phone', 'Get through paperwork without help', 'Find a place to live', 'Get to know my neighbors'] },
  { label: 'Travel', ideas: ['Travel without someone translating', 'Ask locals about their city', 'Handle a change of plans', 'Take a cooking class abroad', 'Make friends on a trip'] },
  { label: 'Culture', ideas: ['Watch a film and talk about it', 'Read a book I care about', 'Follow a podcast on my favorite topic', 'Discuss ideas without oversimplifying', 'Understand the songs I love'] },
];
const maxCustomGoals = 5;
const contextSeeds: Record<string, string> = {
  friendships: 'Make friends who speak the language', closeness: 'Say what I feel', work: 'Speak up in meetings',
  independence: 'Handle an appointment on my own', heritage: 'Hear family stories in their own words', culture: 'Discuss ideas without oversimplifying',
};

export function PlanningGoals({ language, busy, onContinue }: {
  language: string;
  busy: boolean;
  onContinue: (goals: string[]) => void;
}) {
  const { profile } = useL2();
  const p = useColors();
  const [category, setCategory] = useState('For you');
  const [chosen, setChosen] = useState<string[]>([]);
  const [custom, setCustom] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const seeds = [
    ...(profile?.desiredLanguageSelf.contexts ?? []).flatMap(key => contextSeeds[key] ? [contextSeeds[key]] : []),
    ...(profile?.interests ?? []).slice(0, 2).map(key => `Talk about ${interestById(key)?.label ?? key}`),
    'Try something completely different',
    'Help me find a direction',
  ];
  const ideas = categories.find(item => item.label === category)?.ideas ?? [...new Set(seeds)];
  const goals = [...chosen, ...custom];


  function addCustom() {
    const goal = text.trim().replace(/\s+/g, ' ');
    if (!goal || custom.length >= maxCustomGoals) return;
    if (goals.some(item => item.toLocaleLowerCase() === goal.toLocaleLowerCase())) {
      setError('That goal is already included.');
      return;
    }
    setError('');
    setCustom(items => [...items, goal]);
    setText('');
  }

  return <View style={styles.body}>
    <View style={{ gap: 4 }}>
      <Label variant="heading">What would you like {language} to make possible?</Label>
      <Label variant="muted">Choose any that fit, then add anything we missed. L2 will help you decide where to start.</Label>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      accessibilityLabel="Idea categories" contentContainerStyle={styles.tabs}>
      {['For you', ...categories.map(item => item.label)].map(label => <Pressable key={label}
        accessibilityRole="tab" accessibilityState={{ selected: category === label, disabled: busy }}
        disabled={busy} onPress={() => setCategory(label)} style={[styles.tab, { borderBottomColor: category === label ? p.accent : 'transparent' }]}>
        <Label variant="caption" color={category === label ? p.text : p.muted} style={category === label && styles.strong}>{label}</Label>
      </Pressable>)}
    </ScrollView>
    <View accessibilityLabel={`${category} ideas`}>
      {ideas.map(idea => {
        const selected = chosen.includes(idea);
        return <Pressable key={idea} accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled: busy }}
          disabled={busy} onPress={() => {
            if (selected) setChosen(items => items.filter(item => item !== idea));
            else {
              setCustom(items => items.filter(item => item.toLocaleLowerCase() !== idea.toLocaleLowerCase()));
              setChosen(items => [...items, idea]);
            }
          }} style={({ pressed }) => [styles.idea, { backgroundColor: selected || pressed ? p.mutedSurface : 'transparent', opacity: busy ? 0.5 : 1 }]}>
          <View style={[styles.check, { borderColor: selected ? p.accent : p.muted, backgroundColor: selected ? p.accent : 'transparent' }]}>
            {selected && <Check size={12} color={p.onAccent} />}
          </View>
          <Label style={{ flex: 1, fontSize: 14 }}>{idea}</Label>
        </Pressable>;
      })}
    </View>
    <View style={[styles.custom, { borderTopColor: p.border }]}>
      <View style={[styles.row, { alignItems: 'flex-start' }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Label style={[styles.strong, { fontSize: 14 }]}>Add your own goals</Label>
          <Label variant="caption">Add anything the suggestions missed.</Label>
        </View>
        <Label variant="caption" accessibilityLiveRegion="polite" style={{ fontVariant: ['tabular-nums'] }}>{custom.length} of {maxCustomGoals}</Label>
      </View>
      <View style={styles.row}>
        <TextInput value={text} onChangeText={value => { setText(value); setError(''); }} maxLength={160}
          editable={!busy && custom.length < maxCustomGoals} accessibilityLabel="Your own goal"
          accessibilityHint="Add anything the suggestions missed." returnKeyType="done" submitBehavior="submit"
          placeholder={custom.length >= maxCustomGoals ? 'You’ve added five goals' : 'Something else you want to make possible'}
          placeholderTextColor={p.muted} onSubmitEditing={() => { if (!busy) addCustom(); }}
          style={[styles.input, { borderColor: p.input, color: p.text, backgroundColor: p.card }]} />
        <Pressable accessibilityRole="button" accessibilityLabel="Add goal"
          accessibilityState={{ disabled: busy || custom.length >= maxCustomGoals || !text.trim() }}
          disabled={busy || custom.length >= maxCustomGoals || !text.trim()} onPress={addCustom}
          style={({ pressed }) => [styles.add, { borderColor: p.border, backgroundColor: pressed ? p.mutedSurface : p.card,
            opacity: busy || custom.length >= maxCustomGoals || !text.trim() ? 0.45 : 1 }]}>
          <Plus size={16} color={p.text} />
          <Label style={[styles.strong, { fontSize: 14 }]}>Add</Label>
        </Pressable>
      </View>
      {!!error && <Label variant="caption" color={p.danger} accessibilityLiveRegion="assertive">{error}</Label>}
      {custom.length > 0 && <View accessibilityLabel="Your added goals" style={{ gap: 4 }}>
        {custom.map(goal => <Animated.View key={goal} entering={goalIn} exiting={goalOut} layout={goalLayout}
          style={[styles.idea, { backgroundColor: p.mutedSurface }]}>
          <View style={[styles.check, { borderColor: p.accent, backgroundColor: p.accent }]}><Check size={12} color={p.onAccent} /></View>
          <Label style={{ flex: 1, fontSize: 14 }}>{goal}</Label>
          <IconButton icon={X} label={`Remove ${goal}`} size={14} disabled={busy}
            onPress={() => setCustom(items => items.filter(item => item !== goal))} />
        </Animated.View>)}
      </View>}
    </View>
    <View style={[styles.actions, { borderTopColor: p.border }]}>
      <Label variant="caption" accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
        {goals.length > 30 ? 'Choose up to 30 starting points' : goals.length
          ? `${goals.length} ${goals.length === 1 ? 'goal' : 'goals'} selected`
          : 'Choose at least one starting point'}
      </Label>
      <Button label={busy ? 'Sending…' : 'Continue with L2'} disabled={busy || !goals.length || goals.length > 30} onPress={() => onContinue(goals)} />
    </View>
  </View>;
}

const goalIn = FadeIn.duration(motionTiming('fast').duration).easing(motionTiming('fast').easing);
const goalOut = FadeOut.duration(motionTiming('fast').duration).easing(motionTiming('fast').easing);
const goalLayout = LinearTransition.duration(motionTiming('fast').duration).easing(motionTiming('fast').easing);
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  custom: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 16, gap: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontFamily: 'Inter-Regular', fontSize: 16 },
  add: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, borderWidth: 1, borderRadius: 8 },
  body: { gap: 12 },
  tabs: { gap: 4 },
  tab: { paddingHorizontal: 9, minHeight: 44, justifyContent: 'center', borderBottomWidth: 2 },
  strong: { fontFamily: 'Inter-SemiBold' },
  idea: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  check: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 4 },
  actions: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8,
    alignItems: 'center', justifyContent: 'space-between' },
});
