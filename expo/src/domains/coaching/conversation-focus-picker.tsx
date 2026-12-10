import { useMutation, useQuery } from 'convex/react';
import { Circle, CircleCheck, Plus, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Sheet } from '@/components/sheet';
import { Button, FilterChip, Label, SearchField, roundFill, useColors } from '@/components/ui';
import { Segmented } from '@/components/segmented';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';

type ConversationFocusPreview = NonNullable<FunctionReturnType<typeof api.domains.coaching.interface.getConversationFocus>>;
type ConversationFocusRequest = FunctionArgs<typeof api.domains.coaching.interface.setConversationFocus>['focus'];
import { CONVERSATION_FOCUS_LIMITS } from '@shared/coaching/policy';
import { TermEditor } from '@/domains/vocabulary/term-editor';

const pageSize = 20;

export function ConversationFocusPicker({ open, profileId, sessionId, focus, onClose, onCreated, onClosed }: {
  open: boolean;
  profileId: Id<'learningProfiles'>;
  sessionId: Id<'coachSessions'> | null;
  focus: ConversationFocusPreview | null;
  onClose: () => void;
  onCreated: (id: Id<'coachSessions'>, label: string) => void;
  onClosed?: () => void;
}) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => { if (open) setMounted(true); }, [open]);
  return (open || mounted) && <FocusChoices {...{ open, profileId, sessionId, focus, onClose, onCreated }} onClosed={() => { setMounted(false); onClosed?.(); }} />;
}

function FocusChoices({ open, profileId, sessionId, focus, onClose, onCreated, onClosed }: {
  open: boolean;
  profileId: Id<'learningProfiles'>;
  sessionId: Id<'coachSessions'> | null;
  focus: ConversationFocusPreview | null;
  onClose: () => void;
  onCreated: (id: Id<'coachSessions'>, label: string) => void;
  onClosed: () => void;
}) {
  const colors = useColors();
  const [kind, setKind] = useState<'terms' | 'reading'>(focus?.kind ?? 'terms');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [creating, setCreating] = useState<'opening' | 'editing' | null>(null);
  const [working, setWorking] = useState(false);
  const [createdTerm, setCreatedTerm] = useState<{ id: Id<'terms'>; title: string; detail?: string }>();
  const [readingStatus, setReadingStatus] = useState<'all' | 'unread' | 'archived'>('all');
  const [readingFilter, setReadingFilter] = useState<'all' | 'daily' | 'imports'>('all');
  const [page, setPage] = useState(1);
  const [selectedTerms, setSelectedTerms] = useState(() => focus?.kind === 'terms' ? focus.terms.map(term => term.id) : []);
  const [selectedReading, setSelectedReading] = useState(() => focus?.kind === 'reading'
    ? { id: focus.readingId, title: focus.title } : null);
  const [error, setError] = useState('');
  const [replacement, setReplacement] = useState<ConversationFocusRequest | null>(null);
  const searchControl = useRef<ComponentRef<typeof TextInput>>(null);
  const lock = useRef(false);
  const create = useMutation(api.domains.coaching.interface.createFocusedGeneral);
  const setFocus = useMutation(api.domains.coaching.interface.setConversationFocus);
  const terms = useQuery(api.domains.vocabulary.interface.list, kind === 'terms'
    ? { learningProfileId: profileId, sortBy: 'createdAt', sortDir: 'desc' } : 'skip');
  const journey = useQuery(api.domains.vocabulary.everyday_journey.get,
    kind === 'terms' ? { learningProfileId: profileId } : 'skip');
  const readings = useQuery(api.domains.reading.interface.list, kind === 'reading' ? { learningProfileId: profileId, filter: readingStatus } : 'skip');
  const query = search.trim().toLocaleLowerCase();
  const labels = Array.from(new Set(terms?.flatMap(term => term.labels ?? []))).sort((left, right) => left.localeCompare(right));
  const termRows = terms?.filter(term => (filter === 'all' || (filter === 'everyday' ? term.catalogTrack === 'everyday_1000' : term.labels?.includes(filter.slice(6))))
    && (!query || term.termLower.includes(query) || term.meanings.some(meaning => meaning.translation.toLowerCase().includes(query))));
  const readingRows = readings?.filter(reading => (readingFilter === 'all'
    || (readingFilter === 'imports' ? reading.origin === 'imported' : reading.origin === 'daily')) && reading.title.toLowerCase().includes(query));
  const entries = kind === 'terms' ? termRows && [
    ...(createdTerm && filter === 'all' && !query && !termRows.some(term => term._id === createdTerm.id) ? [createdTerm] : []),
    ...termRows.map(term => ({ id: term._id, title: term.term, detail: term.meanings[0]?.translation })),
  ].map(term => ({ ...term, checked: selectedTerms.includes(term.id), onSelect: () => setSelectedTerms(current =>
    current.includes(term.id) ? current.filter(id => id !== term.id)
      : current.length < CONVERSATION_FOCUS_LIMITS.maxTerms ? [...current, term.id] : current),
  })) : readingRows?.map(reading => ({
    id: reading._id, title: reading.title, detail: null,
    checked: selectedReading?.id === reading._id, onSelect: () => setSelectedReading({ id: reading._id, title: reading.title }),
  }));
  const selectedNames = new Map(terms?.map(term => [term._id, term.term]));
  if (focus?.kind === 'terms') for (const term of focus.terms) {
    if (!selectedNames.has(term.id)) selectedNames.set(term.id, term.term);
  }
  if (createdTerm) selectedNames.set(createdTerm.id, createdTerm.title);
  const visibleRows = entries?.slice(0, page * pageSize);
  const more = (entries?.length ?? 0) - (visibleRows?.length ?? 0);

  function changeKind(next: typeof kind) {
    setKind(next);
    setPage(1);
    setSearch('');
    setError('');
  }

  function focusLabel(request: ConversationFocusRequest) {
    if (request.kind === 'reading') return selectedReading?.title ?? 'A reading';
    const names = request.termIds.map(id => selectedNames.get(id)).filter(Boolean);
    return names.length ? names.join(', ') : `${request.termIds.length} words`;
  }

  async function apply(request: ConversationFocusRequest) {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    setError('');
    try {
      if (sessionId) await setFocus({ coachSessionId: sessionId, focus: request });
      else onCreated((await create({ learningProfileId: profileId, focus: request })).id, focusLabel(request));
      onClose();
    } catch { setError('Couldn’t bring this into the conversation. Try again.'); }
    finally { setWorking(false); lock.current = false; }
  }

  function confirm() {
    const request: ConversationFocusRequest | null = kind === 'terms' && selectedTerms.length
      ? { kind, source: 'composer', termIds: selectedTerms }
      : kind === 'reading' && selectedReading ? { kind, source: 'composer', readingId: selectedReading.id } : null;
    if (!request) return;
    if (focus && focus.kind !== request.kind) setReplacement(request);
    else void apply(request);
  }

  const footer = replacement ? <View style={styles.row}>
    <Button label="Back" variant="ghost" onPress={() => { setReplacement(null); setError(''); }} disabled={working} />
    <Button label={working ? 'Replacing…' : 'Replace'} onPress={() => void apply(replacement)} disabled={working || !open} />
  </View> : <>
    {kind === 'terms' ? <Label variant="caption">{selectedTerms.length} of {CONVERSATION_FOCUS_LIMITS.maxTerms} selected</Label>
      : selectedReading && <Label variant="caption" numberOfLines={2}>{selectedReading.title}</Label>}
    <Button label={working ? 'Adding…' : 'Bring into this talk'} onPress={confirm}
      disabled={working || !open || (kind === 'terms' ? !selectedTerms.length : !selectedReading)} />
  </>;

  return <><Sheet open={open && !creating} variant="adaptive" tall title="Bring into this talk" onClose={onClose}
    focusTarget={!replacement ? searchControl : undefined} dismissible={!working} onClosed={() => { if (creating === 'opening' && open) setCreating('editing'); else if (!open) onClosed(); }}
    footer={footer}>
    {replacement ? <View style={styles.group}>
    <Label variant="heading">Replace what’s in this talk?</Label>
    <Label variant="muted">Your messages stay. L2 will use the new material from your next turn.</Label>
    {error ? <Label color={colors.danger}>{error}</Label> : null}
  </View> : <View style={styles.group}>
    <Label variant="muted">You keep speaking. L2 keeps these in mind.</Label>
    <Segmented label="What to bring in" value={kind} onChange={changeKind}
      options={[{ value: 'terms', label: 'Phrases' }, { value: 'reading', label: 'Reading' }]} />
    <SearchField ref={searchControl} placeholder={kind === 'terms' ? 'Search your words' : 'Search your readings'} value={search}
      editable={!working} onChangeText={next => { setSearch(next); setPage(1); }} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      style={styles.chipStrip} contentContainerStyle={styles.chips}>
      {kind === 'terms'
        ? [{ id: 'all', label: 'All' }, ...(journey ? [{ id: 'everyday', label: 'Everyday 1000' }] : []),
          ...labels.map(label => ({ id: 'label:' + label, label }))].map(item => <FilterChip key={item.id} label={item.label}
          selected={filter === item.id} onPress={() => { setFilter(item.id); setPage(1); }} />)
        : <>
          {([['all', 'Recent'], ['daily', 'Daily reading'], ['imports', 'My reads']] as const).map(([filter, label]) => (
            <FilterChip key={filter} label={label} selected={readingFilter === filter} onPress={() => { setReadingFilter(filter); setPage(1); }} />
          ))}
          <View style={[styles.chipRule, { backgroundColor: colors.border }]} />
          {([['all', 'Any status'], ['unread', 'Unread'], ['archived', 'Archived']] as const).map(([filter, label]) => (
            <FilterChip key={filter} label={label} selected={readingStatus === filter} onPress={() => { setReadingStatus(filter); setPage(1); }} />
          ))}
        </>}
    </ScrollView>
    {kind === 'terms' && selectedTerms.length > 0 && <ScrollView horizontal keyboardShouldPersistTaps="handled"
      accessibilityLabel="Selected phrases" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tray}>
      {selectedTerms.map(id => {
        const name = selectedNames.get(id);
        return name && <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Remove ${name}`}
          disabled={working} onPress={() => setSelectedTerms(current => current.filter(termId => termId !== id))}
          style={[styles.phrase, { backgroundColor: colors.accentSoft }]}>
          <Label color={colors.accent} variant="caption">{name}</Label><X size={13} color={colors.accent} />
        </Pressable>;
      })}
    </ScrollView>}
    <View style={styles.list}>
      {kind === 'terms' && <Pressable accessibilityRole="button" disabled={working || selectedTerms.length >= CONVERSATION_FOCUS_LIMITS.maxTerms}
        onPress={() => setCreating('opening')} style={({ pressed }) => [styles.choice, pressed && { backgroundColor: roundFill(colors, true) }]}>
        <Plus size={20} color={colors.accent} />
        <Label color={colors.accent} style={styles.copy}>New phrase</Label>
      </Pressable>}
      {entries === undefined ? <Label variant="muted" style={styles.note}>Loading…</Label>
        : !entries.length ? <Label variant="muted" style={styles.note}>{kind === 'terms' ? 'No matching words.' : 'No matching readings.'}</Label> : null}
      {visibleRows?.map(row => <Pressable key={row.id}
        accessibilityRole={kind === 'terms' ? 'checkbox' : 'radio'} accessibilityState={{ checked: row.checked }}
        disabled={working} onPress={row.onSelect}
        style={({ pressed }) => [styles.choice, styles.divided, { borderTopColor: colors.border },
          pressed && { backgroundColor: roundFill(colors, true) }]}>
        <View style={styles.copy}>
          <Label numberOfLines={2}>{row.title}</Label>
          {row.detail ? <Label variant="caption" numberOfLines={1}>{row.detail}</Label> : null}
        </View>
        {row.checked ? <CircleCheck size={22} color={colors.accent} /> : <Circle size={22} color={colors.muted + '80'} />}
      </Pressable>)}
      {more > 0 && <Button label={`Show ${Math.min(more, pageSize)} more`} variant="ghost" onPress={() => setPage(page + 1)} />}
    </View>
    {error ? <Label color={colors.danger}>{error}</Label> : null}
  </View>}
  </Sheet>
  {open && creating === 'editing' && <TermEditor open learningProfileId={profileId} onCancel={() => setCreating(null)} onSave={term => {
    setSelectedTerms(current => current.length < CONVERSATION_FOCUS_LIMITS.maxTerms ? [...current, term._id] : current);
    setCreatedTerm({ id: term._id, title: term.term, detail: term.meanings[0]?.translation });
    setFilter('all'); setSearch(''); setPage(1); setCreating(null);
  }} />}
  </>;
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  tray: { gap: 6 },
  phrase: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30, borderRadius: 15, paddingHorizontal: 11 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  chipStrip: { flexGrow: 0, marginHorizontal: -16 },
  chips: { gap: 6, paddingHorizontal: 16, alignItems: 'center' },
  chipRule: { width: StyleSheet.hairlineWidth, height: 20, marginHorizontal: 4 },
  list: { marginHorizontal: Platform.OS === 'web' ? 0 : -8 },
  note: { paddingHorizontal: 8, paddingVertical: 10 },
  choice: { minHeight: 52, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderRadius: 0 },
  copy: { flex: 1, gap: 2 },
});
