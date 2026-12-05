import { Image } from 'expo-image';
import { ArrowLeft, ArrowRight, BatteryCharging, Check, Compass, ListTodo, MapPin, Moon, Phone, PhoneOff, ShoppingBag, Sun, Sunset, Volume2, VolumeX } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { formatGameClock, timeSlotForMinutes, timeSlotLabel, venueOpenAtMinutes } from '@backend/domains/life_episode/clock';
import { interpolateLifeText } from '@backend/domains/life_episode/game_engine';
import type { LifeAvatar, LifeGameState } from '@backend/domains/life_episode/game_model';
import { Button, Card, Field, IconButton, Label, useColors } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { AvatarArt, travertine } from './life-art';
import { charactersAt, familiarity, lifeMoney, missionAt, quarterAt, type LifeDestination } from './life-world-model';
import type { LifeGame } from './use-life-game';

export type LifeSheet = 'missions' | 'map' | 'bag' | 'venue';

const borgoWeekdays = ['Sabato', 'Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì'];

export function LifeIntro({ game, defaultName, leave }: { game: LifeGame; defaultName: string; leave: () => void }) {
  const p = useColors();
  const [name, setName] = useState(defaultName);
  const [avatar, setAvatar] = useState<LifeAvatar>('male');
  return <View style={[styles.fill, { backgroundColor: '#cbb895' }]}>
    <Image alt="" source={travertine} contentFit="cover" style={[StyleSheet.absoluteFill, { opacity: .55 }]} />
    <ScrollView contentContainerStyle={styles.intro} keyboardShouldPersistTaps="handled">
      <Card variant="raised" style={styles.welcome}>
        <IconButton icon={ArrowLeft} label="Back to Home" onPress={leave} />
        <View style={styles.group}>
          <Label variant="caption" color={p.accent}>L2 Life</Label>
          <Label variant="title">{game.pack.name}</Label>
          <Label variant="muted">Five quarters. Ten locals from across Italy. Walk the streets, run daily errands, or stop for an espresso and talk.</Label>
        </View>
        <Field label="What should your neighbors call you?" value={name} onChangeText={setName} maxLength={32}
          placeholder="Your first name" autoComplete="given-name" />
        <View style={styles.group}>
          <Label variant="caption">Choose your avatar</Label>
          <View style={styles.row}>
            {(['male', 'female'] as const).map(option => <Pressable key={option} accessibilityRole="button"
              accessibilityState={{ selected: avatar === option }} onPress={() => setAvatar(option)}
              style={[styles.avatar, { borderColor: avatar === option ? p.accent : p.border,
                backgroundColor: avatar === option ? p.accentSurface : p.background }]}>
              <AvatarArt avatar={option} size={82} />
              <Label variant="caption">{option === 'male' ? 'Male' : 'Female'}</Label>
            </Pressable>)}
          </View>
        </View>
        {!!game.initError && <Label accessibilityLiveRegion="polite" color={p.danger}>{game.initError}</Label>}
        <Button label={game.starting ? 'Opening the door…' : 'Step outside'} icon={ArrowRight} iconAfter
          disabled={game.starting || !name.trim()} onPress={() => { void game.begin(name, avatar); }} />
      </Card>
    </ScrollView>
  </View>;
}

export function LifeTopBar({ game, state, leave, overlay }: {
  game: LifeGame; state: LifeGameState; leave: () => void; overlay: boolean;
}) {
  const p = useColors();
  const { width } = useWindowDimensions();
  const slot = timeSlotForMinutes(state.dayMinutes);
  const Clock = slot === 'night' ? Moon : slot === 'evening' ? Sunset : Sun;
  const quarter = quarterAt(game.pack, state.playerPos);
  const day = game.pack.locale === 'it-IT' ? borgoWeekdays[(state.day - 1) % borgoWeekdays.length] : `Day ${state.day}`;
  const charge = Math.round(game.engagement?.batteryGainEstimate ?? 0);
  const minutes = Math.floor((game.engagement?.activeSeconds ?? 0) / 60);
  return <View style={[styles.topBar, { backgroundColor: p.card, borderColor: p.border }, overlay && styles.floatingTop]}>
    <IconButton icon={ArrowLeft} label="Back to Home" onPress={leave} />
    <View style={styles.clock}>
      <View style={[styles.pill, { backgroundColor: p.accentSurface, alignSelf: 'flex-start' }]}>
        <Clock size={15} color={p.accent} />
        <Label variant="caption" color={p.text} numberOfLines={1}>{`${day} · ${formatGameClock(state.dayMinutes)}`}{width >= 460 && ` · ${timeSlotLabel(slot, game.pack.locale)}`}</Label>
      </View>
      {(quarter || width < 460) && <Label variant="caption" numberOfLines={1}>
        {width < 460 ? timeSlotLabel(slot, game.pack.locale) : quarter?.name}
      </Label>}
    </View>
    <Label variant="caption" color={p.text}>{lifeMoney(game.pack, state.walletCents)}</Label>
    <View style={[styles.pill, { backgroundColor: p.accentSurface }]} accessible
      accessibilityLabel={charge ? `Plus ${charge}% Battery today` : `${minutes} minutes. Life charges your Battery.`}>
      <BatteryCharging size={14} color={p.success} />
      <Label variant="caption" color={p.success}>
        {charge > 0 ? `+${charge}%${width >= 650 ? ' Battery today' : ''}` : `${minutes} min${width >= 650 ? ' · Life charges your Battery' : ''}`}
      </Label>
    </View>
    <IconButton icon={game.sound ? Volume2 : VolumeX} label={game.sound ? 'Mute Life' : 'Enable Life audio'} onPress={game.toggleSound} />
  </View>;
}

export function LifeNavigation({ game, state, overlay, onOpen, destination }: {
  game: LifeGame; state: LifeGameState; overlay: boolean; onOpen: (sheet: LifeSheet) => void;
  destination?: LifeDestination;
}) {
  const p = useColors();
  const completed = state.board.filter(run => run.status === 'completed').length;
  const venue = game.pack.venues.find(entry => entry.id === state.placeId);
  const mission = game.pack.missions.find(entry => entry.id === state.selectedMissionId);
  const next = game.pack.venues.find(entry => entry.id === (destination?.venueId ?? mission?.placeId));
  return <View pointerEvents="box-none" style={[styles.bottom, overlay && styles.floatingBottom]}>
    {!!state.notice && <View style={[styles.notice, { backgroundColor: p.card }]}><Label variant="caption" accessibilityLiveRegion="polite">{state.notice}</Label></View>}
    {state.phase === 'exploring' && next && next.id !== venue?.id &&
      <View style={[styles.pill, { backgroundColor: p.card }]}>
        <MapPin size={14} color={p.accent} />
        <Label variant="caption" accessibilityLiveRegion="polite">{destination ? 'Walking to' : 'Next'} · {next.name}</Label>
      </View>}
    <View style={[styles.bar, { backgroundColor: p.card, borderColor: p.border }]}>
      <Button variant="ghost" label={`Missions ${completed}/${state.board.length}`} icon={ListTodo} style={styles.navButton} onPress={() => onOpen('missions')} />
      <Button variant="ghost" label="Map" icon={Compass} style={styles.navButton} onPress={() => onOpen('map')} />
      <Button variant="ghost" label="Bag & day" icon={ShoppingBag} style={styles.navButton} onPress={() => onOpen('bag')} />
      {venue && (venue.shop || venue.shift || venue.id === game.pack.homeId) &&
        <IconButton icon={MapPin} label={`Actions at ${venue.name}`} color={p.accent} onPress={() => onOpen('venue')} />}
    </View>
  </View>;
}

export function LifeSheets({ game, state, sheet, close, walk }: {
  game: LifeGame; state: LifeGameState; sheet: LifeSheet | null; close: () => void; walk: (to: LifeDestination) => void;
}) {
  const { pack } = game;
  const p = useColors();
  const venue = pack.venues.find(entry => entry.id === state.placeId);
  const exploring = state.phase === 'exploring';
  const now = state.dayMinutes;
  const slot = timeSlotForMinutes(now);
  const selected = state.board.find(run => run.missionId === state.selectedMissionId && run.status === 'available');
  return <>
    <Sheet title="Daily missions" open={sheet === 'missions'} onClose={close} variant="adaptive" sound={game.sound}>
      <View style={styles.list}>
        {state.board.map(run => {
          const mission = pack.missions.find(entry => entry.id === run.missionId);
          const place = pack.venues.find(entry => entry.id === mission?.placeId);
          if (!mission || !place) return null;
          const interpolate = (text: string) => interpolateLifeText(text, run.parameters, state.name);
          const rewards = [
            mission.rewards?.cents ? lifeMoney(pack, mission.rewards.cents) : undefined,
            ...mission.rewards?.items?.map(item => {
              const resolvedId = interpolate(item.itemId);
              const label = pack.items.find(entry => entry.id === resolvedId)?.label ?? resolvedId;
              return `${item.count} × ${label}`;
            }) ?? [],
          ].filter(Boolean);
          const available = missionAt(pack, state, place, mission.characterId)?.id === mission.id;
          return <Card key={run.id} variant={selected?.id === run.id ? 'quiet' : 'plain'}>
            <View style={styles.spread}><Label variant="heading" style={styles.flex}>{mission.title}</Label>
              {run.status === 'completed' && <Check size={18} color={p.success} />}
            </View>
            <Label>{interpolate(mission.goal)}</Label>
            <Label variant="caption">{place.name}{rewards.length ? ` · Reward ${rewards.join(', ')}` : ''}{run.costCents ? ` · Cost ${lifeMoney(pack, run.costCents)}` : ''}</Label>
            {run.status === 'available' && <>
              {!available && <Label variant="caption">{mission.timeSlots
                ? `Try ${mission.timeSlots.map(time => timeSlotLabel(time, pack.locale)).join(' or ')} while the venue is open.`
                : 'The venue or resident is unavailable right now.'}</Label>}
              <View style={styles.inline}>
                <Button label="Walk there" disabled={!exploring} variant={selected?.id === run.id ? 'primary' : 'secondary'}
                  onPress={() => { game.event({ type: 'select_mission', missionId: mission.id }); walk({ venueId: place.id, characterId: mission.characterId, missionId: mission.id }); close(); }} />
              </View>
            </>}
          </Card>;
        })}
      </View>
    </Sheet>
    <Sheet title="Borgo map" open={sheet === 'map'} onClose={close} variant="adaptive" sound={game.sound}>
      <View style={styles.list}>
        {pack.quarters.map(quarter => <View key={quarter.id} style={styles.group}>
          <Label variant="heading">{quarter.name}</Label>
          {pack.venues.filter(place => place.quarterId === quarter.id).map(place => {
            const open = venueOpenAtMinutes(place, now);
            const residents = charactersAt(pack, state, place.id);
            return <Card key={place.id}>
              <View style={styles.spread}><Label style={styles.flex}>{place.name}</Label>
                <Label color={open ? p.success : p.muted} variant="caption">{open ? 'Open' : 'Closed'}</Label>
              </View>
              {residents.map(resident => <View key={resident.id} style={styles.spread}>
                <Label variant="caption" style={styles.flex}>{resident.name} · {familiarity(state, resident, game.memories[resident.id])}</Label>
                <Button label={venue?.id === place.id ? 'Talk' : `Meet ${resident.name}`} variant="ghost" disabled={!exploring}
                  onPress={() => { walk({ venueId: place.id, characterId: resident.id }); close(); }} />
              </View>)}
              <View style={styles.inline}><Button label="Walk there" icon={MapPin} variant="secondary" disabled={!exploring}
                onPress={() => { walk({ venueId: place.id }); close(); }} /></View>
            </Card>;
          })}
        </View>)}
      </View>
    </Sheet>
    <Sheet title="Bag & day" open={sheet === 'bag'} onClose={close} variant="adaptive" sound={game.sound}>
      <View style={styles.list}>
        <LifeInventory label="Satchel" items={state.bag} />
        <LifeInventory label="Pantry at Casa tua" items={state.pantry} />
        <Card>
          <Label variant="heading">Bar Aurora</Label>
          <Label variant="caption">{state.workedShiftToday
            ? `Today’s shift earned ${lifeMoney(pack, pack.venues.find(entry => entry.shift)?.shift?.payCents ?? 0)}.`
            : 'Ask Matteo about a short shift when you stop by.'}</Label>
        </Card>
        {state.placeId === pack.homeId
          ? <Button label={`Rest until morning · Day ${state.day + 1}`} disabled={!exploring}
            onPress={() => { game.event({ type: 'rest_new_day' }); close(); }} />
          : <Button label="Walk home to rest" icon={Moon} variant="secondary" disabled={!exploring}
            onPress={() => { walk({ venueId: pack.homeId }); close(); }} />}
      </View>
    </Sheet>
    <Sheet title={venue?.name ?? 'Venue'} open={sheet === 'venue' && Boolean(venue)} onClose={close} variant="adaptive" sound={game.sound}>
      <View style={styles.list}>
        <Label variant="caption">{timeSlotLabel(slot, pack.locale)} · {formatGameClock(now)}</Label>
        <LifeVenueActions game={game} state={state} footer={close} />
        {venue && charactersAt(pack, state, venue.id).map(resident => <Button key={resident.id} label={`Talk with ${resident.name}`}
          variant="secondary" onPress={() => { walk({ venueId: venue.id, characterId: resident.id }); close(); }} />)}
      </View>
    </Sheet>
  </>;
}

function LifeInventory({ label, items }: { label: string; items: LifeGameState['bag'] }) {
  const stacks = Object.entries(items);
  return <Card><Label variant="heading">{label}</Label>
    {stacks.length ? stacks.map(([id, item]) => <Label key={id}>{item.count} × {item.label}</Label>) : <Label variant="caption">Empty</Label>}
  </Card>;
}

export function LifeVenueActions({ game, state, footer }: { game: LifeGame; state: LifeGameState; footer?: () => void }) {
  const { pack } = game;
  const venue = pack.venues.find(entry => entry.id === state.placeId);
  if (!venue) return null;
  const outside = state.phase === 'exploring';
  const open = venueOpenAtMinutes(venue, state.dayMinutes);
  const shift = venue.shift;
  const canWork = shift && open && !state.workedShiftToday && charactersAt(pack, state, venue.id).some(resident => resident.id === shift.characterId);
  return <View style={styles.group}>
    {!open && <Label variant="caption">Closed right now</Label>}
    {open && venue.shop?.map(offer => {
      const item = pack.items.find(entry => entry.id === offer.itemId);
      if (!item) return null;
      return <Button key={offer.itemId} variant="secondary" disabled={!outside}
        label={`Buy ${item.label} · ${lifeMoney(pack, offer.costCents)}`} onPress={() => { game.event({ type: 'buy_item', itemId: offer.itemId }); footer?.(); }} />;
    })}
    {canWork && <Button label={`Work a short shift · ${lifeMoney(pack, shift.payCents)}`} variant="secondary"
      disabled={!outside} onPress={() => { game.event({ type: 'work_shift' }); footer?.(); }} />}
    {venue.id === pack.homeId && <>
      {pack.items.some(item => item.grocery && state.bag[item.id]) && <Button label="Unpack groceries" variant="secondary"
        disabled={!outside} onPress={() => { game.event({ type: 'unpack_groceries' }); footer?.(); }} />}
      <Button label={`Rest until morning · Day ${state.day + 1}`} icon={Moon}
        disabled={!outside} onPress={() => { game.event({ type: 'rest_new_day' }); footer?.(); }} />
    </>}
  </View>;
}

export function LifePhaseCards({ game, state }: { game: LifeGame; state: LifeGameState }) {
  const p = useColors();
  const play = useInteractionSound();
  const call = state.pendingCall;
  const caller = game.pack.characters.find(character => character.id === call?.characterId);
  const { sound } = game;
  useEffect(() => {
    if (call?.eventId && sound) play('notification.info');
  }, [call?.eventId, play, sound]);
  if (state.phase === 'ringing' && call) return <LifeOverlay>
    <Card variant="raised" style={styles.incomingCall}>
      <Label variant="caption" color={p.accent} accessibilityLanguage="it-IT">Chiamata in arrivo</Label>
      <Label variant="heading">{caller?.name ?? 'Numero sconosciuto'}</Label>
      <RingingPhone />
      <Label style={styles.center}>{call.text}</Label>
      <Label variant="caption" style={styles.center}>{call.translation}</Label>
      <Label variant="muted">One word is enough to begin.</Label>
      <Label variant="heading" accessibilityLanguage="it-IT">Pronto?</Label>
      <View style={styles.row}>
        <Button label="Not now" icon={PhoneOff} variant="secondary" onPress={() => game.event({ type: 'dismiss_call', eventId: call.eventId })} />
        <Button label="Answer" icon={Phone} onPress={() => game.event({ type: 'answer_call', eventId: call.eventId })} />
      </View>
    </Card>
  </LifeOverlay>;
  if (state.phase !== 'day_summary') return null;
  return <LifeOverlay>
    <Card variant="raised" style={styles.postcard}>
      <Label variant="caption">{game.pack.name} · Day {state.day}</Label>
      <Label variant="title">Buonanotte</Label>
      <Label>{state.completedMissionIdsToday.length} missions completed · {state.freeTalkTurnsToday} free-talk turns</Label>
      <Label variant="muted">{Object.keys(state.moods).length} neighbors spoken with today · {state.notes.length} language notes collected in the Borgo</Label>
      <Label variant="muted">+{Math.round(game.engagement?.batteryGainEstimate ?? 0)}% Battery today</Label>
      <Button label={`Wake up tomorrow · Day ${state.day + 1}`} icon={Sun} onPress={() => game.event({ type: 'rest_new_day' })} />
    </Card>
  </LifeOverlay>;
}

function RingingPhone() {
  const p = useColors();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!reduced) pulse.set(withRepeat(withTiming(1, { duration: 1250 }), -1));
    return () => cancelAnimation(pulse);
  }, [pulse, reduced]);
  const ring = useAnimatedStyle(() => ({
    opacity: reduced ? 0.35 : (1 - pulse.get()) * 0.65,
    transform: [{ scale: reduced ? 1 : 0.84 + pulse.get() * 0.44 }],
  }));
  return <View style={styles.ringingPhone} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Animated.View style={[styles.phoneRing, { borderColor: p.accent }, ring]} />
    <View style={[styles.phoneFace, { backgroundColor: p.accentSurface }]}>
      <Phone size={31} color={p.accent} />
    </View>
  </View>;
}

function LifeOverlay({ children }: { children: ReactNode }) {
  return <View pointerEvents="box-none" style={styles.overlay}>{children}</View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  group: { gap: 8 },
  list: { gap: 12 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  inline: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  intro: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  welcome: { width: '100%', maxWidth: 470, padding: 20, gap: 18 },
  avatar: { minWidth: 92, padding: 5, borderWidth: 1, borderRadius: 12, alignItems: 'center', paddingBottom: 8 },
  topBar: { zIndex: 2, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4, minHeight: 54, borderBottomWidth: 1 },
  floatingTop: { position: 'absolute', top: 12, left: 10, right: 10, marginHorizontal: 'auto', width: 'auto', maxWidth: 680, borderWidth: 1, borderRadius: 18, boxShadow: '0 6px 24px #24201624' },
  clock: { flex: 1, gap: 2, minWidth: 64 },
  pill: { paddingVertical: 5, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 99 },
  bottom: { alignItems: 'center', gap: 6, paddingHorizontal: 6, paddingBottom: 6 },
  floatingBottom: { position: 'absolute', bottom: 12, left: 4, right: 4, zIndex: 2 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2, borderWidth: 1, borderRadius: 16 },
  navButton: { paddingHorizontal: 7 },
  notice: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 5 },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 5 },
  postcard: { width: '100%', maxWidth: 440, padding: 22 },
  incomingCall: { width: '100%', maxWidth: 360, padding: 22, alignItems: 'center' },
  center: { textAlign: 'center' },
  ringingPhone: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center' },
  phoneRing: { position: 'absolute', width: 88, height: 88, borderRadius: 44, borderWidth: 1 },
  phoneFace: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
});
