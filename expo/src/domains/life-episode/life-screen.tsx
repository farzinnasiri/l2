import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { Image } from 'expo-image';
import { ArrowRight, LockKeyhole, MapPin, MessageCircle, Star } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { lightingForMinutes, timeSlotLabel, venueOpenAtMinutes } from '@backend/domains/life_episode/clock';
import { Button, Card, Label, useColors } from '@/components/ui';
import { LifePlay, type LifeWorldProps } from './life-play';
import { VenueArt, travertine } from './life-art';
import { charactersAt, familiarity, missionAt, quarterAt, regionLabel } from './life-world-model';

export function LifeScreen() {
  return <LifePlay World={BorgoExplorer} />;
}

function BorgoExplorer({ game, pack, state, paused, onVisit }: LifeWorldProps) {
  const p = useColors();
  const lighting = lightingForMinutes(state.dayMinutes);
  const activeQuarter = quarterAt(pack, state.playerPos) ?? pack.quarters[0];
  const [selected, setSelected] = useState<{ activeId: string; quarterId: string }>();
  const quarterId = selected?.activeId === activeQuarter.id ? selected.quarterId : activeQuarter.id;
  const reduced = useReducedMotion();
  const exploring = state.phase === 'exploring' && !paused;
  const venues = pack.venues.filter(place => place.quarterId === quarterId);
  return <View style={styles.world}>
    <Image alt="" source={travertine} style={StyleSheet.absoluteFill} contentFit="cover" />
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: lighting.tintRgba }]} />
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card style={styles.header}>
        <Label variant="caption" color={p.accent}>{timeSlotLabel(lighting.phase, pack.locale)}</Label>
        <Label variant="title">{pack.name}</Label>
        <View style={styles.row}><MapPin size={14} color={p.muted} /><Label variant="muted">{activeQuarter.name}</Label></View>
      </Card>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {pack.quarters.map(quarter => <Button key={quarter.id} label={quarter.name} selected={quarter.id === quarterId}
          variant={quarter.id === quarterId ? 'primary' : 'secondary'}
          onPress={() => setSelected({ activeId: activeQuarter.id, quarterId: quarter.id })} />)}
      </ScrollView>
      <Animated.View key={quarterId} entering={reduced ? undefined : FadeIn.duration(motionDuration.fast).easing(motionEasing.out)} style={styles.venues}>
        {venues.map(venue => {
          const here = venue.id === state.placeId;
          const open = venueOpenAtMinutes(venue, state.dayMinutes);
          const residents = charactersAt(pack, state, venue.id);
          const mission = missionAt(pack, state, venue);
          return <Card key={venue.id}>
            <View style={styles.row}>
              <View style={[styles.art, { backgroundColor: '#e6d6bcb8' }]}>
                <VenueArt pack={pack} venue={venue} size={72} />
              </View>
              <View style={styles.identity}>
                <Label variant="heading">{venue.name}</Label>
                <View style={styles.row}>
                  {!open && <LockKeyhole size={13} color={p.muted} />}
                  <Label variant="caption" color={open ? p.success : p.muted}>{open ? 'Open' : 'Closed'}{here ? ' · You are here' : ''}</Label>
                </View>
                {mission && <View style={styles.row}><Star size={13} color={p.warning} /><Label variant="caption">{mission.title}</Label></View>}
              </View>
            </View>
            {!here && <Button label="Walk there" icon={ArrowRight} iconAfter variant="secondary" disabled={!exploring}
              onPress={() => onVisit({ venueId: venue.id })} />}
            {residents.map(resident => <View key={resident.id} style={[styles.resident, { borderTopColor: p.border }]}>
              <View style={styles.identity}>
                <Label>{resident.name} · {regionLabel(resident)}</Label>
                <Label variant="caption">{familiarity(state, resident, game.memories[resident.id])}</Label>
              </View>
              <Button label={here ? 'Talk' : 'Meet'} icon={MessageCircle} variant="ghost" disabled={!exploring}
                onPress={() => onVisit({ venueId: venue.id, characterId: resident.id })} />
            </View>)}
          </Card>;
        })}
      </Animated.View>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  world: { flex: 1, backgroundColor: '#cbb895' },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 12, gap: 10, paddingBottom: 18 },
  header: { paddingVertical: 10, gap: 2 },
  tabs: { gap: 6, paddingVertical: 2 },
  venues: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  identity: { flex: 1, minWidth: 0, gap: 2 },
  resident: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  art: { borderRadius: 12, overflow: 'hidden', marginRight: 4 },
});
