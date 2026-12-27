import { StyleSheet, View } from 'react-native';
import { LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
import type { LearnerLevel } from '@shared/learning-profile/learner_level';
import { PRIORITIES, destinationsAhead, type DestinationId, type PriorityId } from '@shared/learning-profile/goal';
import { Chip, Chips, ChoiceCard, Choices, SetupPage, toggled, type Progress } from './stage';

const PICTURES: Record<DestinationId, string> = { travel: '🧳', conversation: '💬', living: '🏠', mastery: '🎭' };

export function GoalStep({ language, level, destination, priorities, onDestination, onPriorities, progress, onBack, onDone }: {
  language: LanguageCode; level: LearnerLevel; destination: DestinationId | null; priorities: PriorityId[];
  onDestination: (value: DestinationId) => void; onPriorities: (value: PriorityId[]) => void;
  progress?: Progress; onBack: () => void; onDone: () => void;
}) {
  return <SetupPage field="lilac" title={`Where do you want ${LANGUAGES[language].label} to take you?`} progress={progress} onBack={onBack}
    action={{ label: 'Continue', onPress: onDone, disabled: !destination }}>
    <Choices label="Your goal" scroll>
      {destinationsAhead(level).map(option => <ChoiceCard key={option.id} leading={PICTURES[option.id]} label={option.label} note={option.note}
        selected={destination === option.id} onPress={() => onDestination(option.id)} />)}
    </Choices>
    <View style={styles.priorities}>
      <Chips label="What matters to you?">
        {PRIORITIES.map(option => <Chip key={option.id} label={option.label} selected={priorities.includes(option.id)}
          onPress={() => onPriorities(toggled(priorities, option.id))} />)}
      </Chips>
    </View>
  </SetupPage>;
}

const styles = StyleSheet.create({ priorities: { marginTop: 22 } });
