import { Redirect, useIsFocused, useRouter } from 'expo-router';
import { Footprints, MessageCircle } from 'lucide-react-native';
import { useMemo, useRef, useState, type ComponentRef, type ComponentType } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { KeyboardAvoidingView } from '@/platform/keyboard/keyboard';
import { FEATURES } from '@backend/platform/features';
import { characterVenueAtTime, formatGameClock, timeSlotForMinutes } from '@backend/domains/life_episode/clock';
import type { LifeGameState } from '@backend/domains/life_episode/game_model';
import { createWorldNavigation, findVenueApproachPoint, type LifeWorldNavigation } from '@backend/domains/life_episode/navigation';
import { lifeWorldPackForLanguage } from '@backend/domains/life_episode/packs';
import type { LifeCharacter, LifePoint, LifeWorldPack } from '@backend/domains/life_episode/world_pack';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, Screen, Waiting, useColors } from '@/components/ui';
import { ContextualCoachPanel } from '@/domains/coaching/surface-coach';
import { ContextualCompanionFace } from '@/domains/coaching/contextual-companion-face';
import type { SurfaceRequest } from '@/domains/coaching/surface-handoff';
import { useL2 } from '@/shell/l2-provider';
import { LifeDialogue } from './life-dialogue';
import { LifeIntro, LifeNavigation, LifePhaseCards, LifeSheets, LifeTopBar, type LifeSheet } from './life-hud';
import { charactersAt, missionAt, type LifeDestination } from './life-world-model';
import { useLifeGame, type LifeGame } from './use-life-game';
import { TabRedirect } from '@/shell/tab-redirect';

export type LifeWorldProps = {
  game: LifeGame;
  pack: LifeWorldPack;
  state: LifeGameState;
  navigation: LifeWorldNavigation;
  paused: boolean;
  mapOpen: boolean;
  destination: { target: LifeDestination } | null;
  onMove: (position: LifePoint) => LifePoint | undefined;
  onArrive: (target: LifeDestination) => void;
  onBlocked: (notice: string) => void;
  onNearby: (character?: LifeCharacter) => void;
  onMap: () => void;
  onVisit: (target: LifeDestination) => void;
};

type WorldComponent = ComponentType<LifeWorldProps>;

export function LifePlay({ World, overlay = false }: { World: WorldComponent; overlay?: boolean }) {
  const { loading, profile, learningProfileId, user } = useL2();
  const router = useRouter();
  if (!FEATURES.LIFE_EPISODE_ENABLED) return <TabRedirect href="/home" />;
  if (loading) return <Waiting label="Opening Life…" />;
  const pack = profile && lifeWorldPackForLanguage(profile.learningLanguage);
  if (!pack || !learningProfileId) return <Screen title="Life" subtitle="Italian pilot">
    <Label>Explore Borgo delle Tessere with an Italian Learning Profile. More worlds are coming soon.</Label>
    <Button label="Back to Home" variant="secondary" onPress={() => router.dismissTo('/home')} />
  </Screen>;
  const name = user?.displayName;
  return <Borgo key={`${learningProfileId}:${pack.id}`} pack={pack} profileId={learningProfileId} World={World}
    overlay={overlay} defaultName={name && !name.includes('@') ? name.trim().split(/\s+/)[0] : ''} />;
}

function Borgo({ World, pack, profileId, defaultName, overlay }: {
  World: WorldComponent; pack: LifeWorldPack; profileId: Id<'learningProfiles'>; defaultName: string; overlay: boolean;
}) {
  const game = useLifeGame(profileId, pack);
  const navigation = useMemo(() => createWorldNavigation(pack), [pack]);
  const router = useRouter();
  const leave = () => { game.checkpoint(); router.dismissTo('/home'); };
  if (game.loading) return <Waiting label="Opening the Borgo…" />;
  if (!game.state || game.state.phase === 'intro') return <LifeIntro game={game} defaultName={defaultName} leave={leave} />;
  return <LifeExperience game={game} state={game.state} World={World} navigation={navigation} overlay={overlay} leave={leave} />;
}

function LifeExperience({ game, state, World, navigation, overlay, leave }: {
  game: LifeGame; state: LifeGameState; World: WorldComponent; navigation: LifeWorldNavigation; overlay: boolean; leave: () => void;
}) {
  const pack = game.pack;
  const p = useColors();
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const [sheet, setSheet] = useState<LifeSheet | null>(null);
  const [nearby, setNearby] = useState<LifeCharacter>();
  const [destination, setDestination] = useState<LifeWorldProps['destination']>(null);
  const [notice, setNotice] = useState('');
  const [coachOpen, setCoachOpen] = useState(false);
  const face = useRef<ComponentRef<typeof View>>(null);
  const dialogue = state.dialogue;
  const slot = timeSlotForMinutes(state.dayMinutes);
  const nativeNearby = !overlay && state.placeId ? charactersAt(pack, state, state.placeId)[0] : undefined;
  const nearbyCharacter = nearby ?? nativeNearby ?? undefined;
  const lastNpcLine = dialogue?.lines.findLast(line => line.speakerId !== 'learner');

  function arrive(target: LifeDestination) {
    if (overlay) setDestination(null);
    const live = game.event();
    if (live?.phase !== 'exploring') return;
    if (live.placeId !== target.venueId) {
      setNotice('Move a little closer to the entrance.');
      return;
    }
    const venue = pack.venues.find(entry => entry.id === live.placeId);
    if (!venue || !(target.interact || target.characterId)) return;
    const available = missionAt(pack, live, venue, target.characterId, target.missionId);
    if (available && game.event({ type: 'open_mission_dialogue', missionId: available.id })?.dialogue) return;
    if (target.missionId) {
      setNotice('That mission is unavailable at this hour.');
      return;
    }
    const locals = charactersAt(pack, live, venue.id);
    const resident = target.characterId ? locals.find(entry => entry.id === target.characterId) : locals[0];
    if (resident && game.event({ type: 'open_free_talk', characterId: resident.id })?.dialogue) return;
    if (target.characterId) setNotice('They’ve moved on. Check the map to see where they are.');
    else setSheet('venue');
  }

  function walk(target: LifeDestination) {
    const live = game.event();
    if (!live || live.phase !== 'exploring') return;
    const venue = pack.venues.find(entry => entry.id === target.venueId);
    if (!venue) return;
    setNotice('');
    if (overlay) {
      setDestination({ target });
      return;
    }
    const entry = findVenueApproachPoint(navigation, venue);
    const route = entry && navigation.route(live.playerPos, entry);
    if (!route?.length) {
      setNotice('That street is blocked. Try another venue.');
      return;
    }
    game.event(...route.map(position => ({ type: 'move_to' as const, position })));
    arrive(target);
  }

  function openMap() { setSheet(value => value === 'map' ? null : 'map'); }
  function onNearby(character?: LifeCharacter) { setNearby(character); }
  function talkNearby() {
    if (nearbyCharacter) walk({
      venueId: characterVenueAtTime(nearbyCharacter, slot), characterId: nearbyCharacter.id,
    });
  }

  const prompts = dialogue
    ? ['What did they just say?', 'How do I reply naturally here?', 'Help me be polite without sounding stiff']
    : ['What should I try next here?', 'Teach me a natural greeting for this hour', 'How do I ask for directions?'];
  const coach: SurfaceRequest = {
    surface: {
      kind: 'life', packId: pack.id, placeId: state.placeId || undefined, characterId: dialogue?.characterId ?? nearbyCharacter?.id,
      missionId: dialogue?.mode === 'mission' ? dialogue.run.missionId : state.selectedMissionId ?? undefined,
      timeSlot: slot, clockLabel: formatGameClock(state.dayMinutes), recentLine: lastNpcLine?.text,
    },
    prompts: prompts.map(message => ({ label: message, message })),
    placeholder: 'Ask L2 about the Borgo…',
  };
  const exploring = state.phase === 'exploring';
  const activeSheet = exploring ? sheet : null;
  return <KeyboardAvoidingView style={[styles.root, { backgroundColor: p.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {!overlay && <LifeTopBar game={game} state={state} leave={leave} overlay={false} />}
    <World game={game} pack={pack} state={state} navigation={navigation} destination={destination}
      paused={!focused || Boolean(activeSheet) || coachOpen} mapOpen={focused && activeSheet === 'map'} onVisit={walk}
      onMove={position => game.event({ type: 'move_to', position })?.playerPos}
      onArrive={arrive} onNearby={onNearby} onBlocked={message => {
        if (message) setDestination(null);
        setNotice(message);
      }} onMap={openMap} />
    {overlay && <LifeTopBar game={game} state={state} leave={leave} overlay />}
    {!dialogue && <View pointerEvents="box-none" style={overlay ? styles.overlaidHint : styles.hint}>
      {!!game.syncError && <View style={[styles.feedback, { backgroundColor: p.card }]}>
        <Label variant="caption" accessibilityLiveRegion="polite">{game.syncError}</Label>
        {game.syncCanRetry && <Button label="Retry" variant="ghost" onPress={game.checkpoint} />}
      </View>}
      {!!notice && !activeSheet && <View style={[styles.feedback, { backgroundColor: p.card }]}>
        <Label variant="caption" accessibilityLiveRegion="polite">{notice}</Label>
      </View>}
      {overlay && exploring && !activeSheet && nearbyCharacter && <View style={[styles.feedback, { backgroundColor: p.card }]}>
        <Button label={`Talk to ${nearbyCharacter.name}`} icon={MessageCircle} variant="ghost" onPress={talkNearby} />
        <Label variant="caption">{width >= 768 ? 'E / Tap to talk' : 'Tap to talk'}</Label>
      </View>}
      {overlay && exploring && !destination && !activeSheet && !nearbyCharacter && !notice && <View style={[styles.feedback, { backgroundColor: p.card }]}>
        <Footprints size={14} color={p.muted} /><Label variant="caption">Tap a street to walk</Label>
      </View>}
    </View>}
    {!dialogue && <LifeNavigation game={game} state={state} overlay={overlay} onOpen={setSheet} destination={destination?.target} />}
    {dialogue && <LifeDialogue key={dialogue.id} game={game} state={state} dialogue={dialogue} overlay={overlay} coachOpen={coachOpen} showVenue={() => setSheet('venue')} />}
    <LifePhaseCards game={game} state={state} />
    <LifeSheets game={game} state={state} sheet={activeSheet} walk={walk} close={() => setSheet(null)} />
    {FEATURES.OMNIPRESENT_COACH_AI_ENABLED && <ContextualCompanionFace label="Ask L2 about the Borgo"
      expression={dialogue ? 'thinking' : 'happy'} open={coachOpen && focused} trigger={face}
      mobilePlacement="upper" suspended={Boolean(activeSheet) || state.phase === 'ringing'}
      onPress={() => { game.speech.stop(); game.dictation.cancelRecording(); setCoachOpen(true); }}
      onClose={() => setCoachOpen(false)}>
      {anchor => <ContextualCoachPanel learningProfileId={game.learningProfileId}
        open={coachOpen && focused} request={coach} entryKey={null} anchor={anchor} trigger={face} onClose={() => setCoachOpen(false)} />}
    </ContextualCompanionFace>}
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, position: 'relative', overflow: 'hidden' },
  hint: { alignItems: 'center' },
  overlaidHint: { position: 'absolute', bottom: 106, left: 8, right: 8, zIndex: 3, alignItems: 'center', gap: 6 },
  feedback: { flexDirection: 'row', gap: 6, alignItems: 'center', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2, maxWidth: '95%' },
});
