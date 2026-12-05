import { useMutation, useQuery } from 'convex/react';
import { BookOpen, Check, Tags, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Sheet } from '@/components/sheet';
import { Button, Field, Label, useColors } from '@/components/ui';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';

type ConversationFocusPreview = NonNullable<FunctionReturnType<typeof api.domains.coaching.interface.getConversationFocus>>;
type ConversationFocusRequest = FunctionArgs<typeof api.domains.coaching.interface.setConversationFocus>['focus'];
import { CONVERSATION_FOCUS_LIMITS } from '@shared/coaching/policy';
import { FEATURES } from '@shared/features';
import { TermEditor } from '@/domains/vocabulary/term-editor';

const pageSize = 10;

export function ConversationFocusPicker({ open, profileId, sessionId, focus, onClose, onCreated, onClosed }: {
  open: boolean;
  profileId: Id<'learningProfiles'>;
  sessionId: Id<'coachSessions'> | null;
  focus: ConversationFocusPreview | null;
  onClose: () => void;
  onCreated: (id: Id<'coachSessions'>) => void;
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
  onCreated: (id: Id<'coachSessions'>) => void;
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
    FEATURES.EVERYDAY_1000_ENABLED && kind === 'terms' ? { learningProfileId: profileId } : 'skip');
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
  const maxPage = Math.max(1, Math.ceil((entries?.length ?? 0) / pageSize));
  const activePage = Math.min(page, maxPage);

  function changeKind(next: typeof kind) {
    setKind(next);
    setPage(1);
    setSearch('');
    setError('');
  }

  async function apply(request: ConversationFocusRequest) {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    setError('');
    try {
      if (sessionId) await setFocus({ coachSessionId: sessionId, focus: request });
      else onCreated((await create({ learningProfileId: profileId, focus: request })).id);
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

  return <><Sheet open={open && !creating} variant="adaptive" title="Bring into this talk" onClose={onClose}
    focusTarget={!replacement ? searchControl : undefined} dismissible={!working} onClosed={() => { if (creating === 'opening' && open) setCreating('editing'); else if (!open) onClosed(); }}
    footer={footer}>
    {replacement ? <View style={styles.group}>
    <Label variant="heading">Replace what’s in this talk?</Label>
    <Label variant="muted">Your messages stay. L2 will use the new material from your next turn.</Label>
    {error ? <Label color={colors.danger}>{error}</Label> : null}
  </View> : <View style={styles.group}>
    <Label variant="muted">You keep speaking. L2 keeps this language in mind.</Label>
    <View accessibilityRole="tablist" style={styles.row}>
      {([{ kind: 'terms', label: 'Phrases', Icon: Tags }, { kind: 'reading', label: 'Reading', Icon: BookOpen }] as const).map(item => (
        <Pressable key={item.kind} accessibilityRole="tab" aria-selected={item.kind === kind}
          disabled={working} onPress={() => changeKind(item.kind)} style={[styles.tab, {
            borderColor: colors.border, backgroundColor: item.kind === kind ? colors.accentSoft : colors.card,
          }]}>
          <item.Icon size={16} color={item.kind === kind ? colors.accent : colors.muted} />
          <Label>{item.label}</Label>
        </Pressable>
      ))}
    </View>
    <Field {...{ ref: searchControl }} label={kind === 'terms' ? 'Search your words' : 'Search your readings'} value={search}
      editable={!working} onChangeText={next => { setSearch(next); setPage(1); }} />
    <View style={styles.row}>
      {kind === 'terms' ? <>
        {[{ id: 'all', label: 'All' }, ...(journey ? [{ id: 'everyday', label: 'Everyday 1000' }] : []),
          ...labels.map(label => ({ id: 'label:' + label, label }))].map(item => <Button key={item.id} label={item.label}
          variant={filter === item.id ? 'secondary' : 'ghost'} selected={filter === item.id}
          onPress={() => { setFilter(item.id); setPage(1); }} />)}
        <Button label="Add phrase" variant="ghost" disabled={working || selectedTerms.length >= CONVERSATION_FOCUS_LIMITS.maxTerms}
          onPress={() => setCreating('opening')} />
      </> : ([['all', 'Recent'], ['daily', 'Daily reading'], ['imports', 'My reads']] as const).map(([filter, label]) => (
        <Button key={filter} label={label} variant={readingFilter === filter ? 'secondary' : 'ghost'} selected={readingFilter === filter}
          onPress={() => { setReadingFilter(filter); setPage(1); }} />
      ))}
    </View>
    {kind === 'reading' && <View style={styles.row}>
      {([['all', 'Any status'], ['unread', 'Unread'], ['archived', 'Archived']] as const).map(([filter, label]) => (
        <Button key={filter} label={label} variant={readingStatus === filter ? 'secondary' : 'ghost'} selected={readingStatus === filter}
          onPress={() => { setReadingStatus(filter); setPage(1); }} />
      ))}
    </View>}
    {kind === 'terms' && selectedTerms.length > 0 && <ScrollView horizontal
      accessibilityLabel="Selected phrases" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tray}>
      {selectedTerms.map(id => {
        const name = selectedNames.get(id);
        return name && <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Remove ${name}`}
          disabled={working} onPress={() => setSelectedTerms(current => current.filter(termId => termId !== id))}
          style={[styles.phrase, { borderColor: colors.accent + '33' }]}>
          <Label color={colors.accent} variant="caption">{name}</Label><X size={13} color={colors.accent} />
        </Pressable>;
      })}
    </ScrollView>}
    {entries === undefined ? <Label variant="muted">Loading…</Label>
      : !entries.length ? <Label variant="muted">{kind === 'terms' ? 'No matching words.' : 'No matching readings.'}</Label> : null}
    {entries?.slice((activePage - 1) * pageSize, activePage * pageSize).map(row => <Pressable key={row.id}
      accessibilityRole={kind === 'terms' ? 'checkbox' : 'radio'} accessibilityState={{ checked: row.checked }}
      disabled={working} onPress={row.onSelect} style={[styles.choice, { borderColor: colors.border, backgroundColor: row.checked ? colors.accentSoft : colors.card }]}>
      <View style={styles.copy}>
        <Label>{row.title}</Label>
        {row.detail ? <Label variant="caption">{row.detail}</Label> : null}
      </View>
      {row.checked && <Check size={18} color={colors.accent} />}
    </Pressable>)}
    {maxPage > 1 && <View style={styles.row}>
      <Button label="Previous" variant="ghost" disabled={activePage === 1} onPress={() => setPage(activePage - 1)} />
      <Label variant="caption">{activePage} of {maxPage}</Label>
      <Button label="Next" variant="ghost" disabled={activePage === maxPage} onPress={() => setPage(activePage + 1)} />
    </View>}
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
  group: { gap: 8 },
  tray: { gap: 6 },
  phrase: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, borderWidth: 1, borderRadius: 16, paddingHorizontal: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  tab: { minHeight: 44, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderRadius: 12, gap: 6, paddingHorizontal: 10 },
  choice: { minHeight: 44, padding: 10, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1, gap: 2 },
});
