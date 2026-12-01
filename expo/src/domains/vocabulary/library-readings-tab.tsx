import { useState } from 'react';
import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight, BookOpen, Bookmark, ChevronRight, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { FEATURES } from '@l2/constants/features';
import { Button, Label, useColors } from '@/components/ui';
import { ReadingImport } from '@/domains/reading/reading-import';
import { useInteractionSound } from '@/platform/audio/interaction-sound';

const filters = [
  { value: 'all', label: 'All', empty: 'Your readings will appear here.' },
  { value: 'imports', label: 'Imports', empty: 'You haven’t imported a reading yet.' },
  { value: 'saved_lab', label: 'Saved Lab', empty: 'Save a piece in Reading Lab to find it here.' },
  { value: 'bookmarks', label: 'Bookmarks', empty: 'Bookmark a reading to find it here.' },
] as const;
type Filter = typeof filters[number];
type ReadingId = Id<'digestItems'> | Id<'readingLabPieces'>;
const pageSize = 20;

export function LibraryReadingsTab({ learningProfileId, onPageChange }: {
  learningProfileId: Id<'learningProfiles'>;
  onPageChange: () => void;
}) {
  const router = useRouter();
  const colors = useColors();
  const play = useInteractionSound();
  const [filter, setFilter] = useState<Filter>(filters[0]);
  const [anchors, setAnchors] = useState<ReadingId[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const readings = useQuery(api.domains.reading.library_interface.listLibraryReadings, {
    learningProfileId, filter: filter.value, limit: pageSize + 1, before: anchors.at(-1),
  });
  const page = readings?.slice(0, pageSize);

  function selectFilter(next: Filter) {
    if (next === filter) return;
    play('navigation.tab');
    setFilter(next);
    setAnchors([]);
  }

  function openReader(id: string, kind?: 'lab') {
    router.push({ pathname: '/reading/[id]', params: { id, kind } });
  }

  return <>
    <View style={styles.actions}>
      {FEATURES.READING_IMPORT_ENABLED && <Button label="Import reading" icon={Plus} onPress={() => setImportOpen(true)} />}
      <Button label="Open Reading Lab" icon={BookOpen} variant={FEATURES.READING_IMPORT_ENABLED ? 'ghost' : 'secondary'}
        onPress={() => router.push({ pathname: '/chat', params: { readingLab: '1', fromHome: '1' } })} />
    </View>
    <View accessibilityLabel="Reading filters" style={styles.chips}>
      {filters.map(item => {
        const selected = item === filter;
        return <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected }}
          style={({ pressed }) => [styles.chip, {
            backgroundColor: selected ? colors.accentSurface : colors.card,
            borderColor: selected ? colors.accent : colors.border,
            opacity: pressed ? 0.75 : 1,
          }]} onPress={() => selectFilter(item)}>
          <Label variant="caption" color={selected ? colors.accent : colors.text}>{item.label}</Label>
        </Pressable>;
      })}
    </View>
    {!page ? <Label variant="muted">Loading readings…</Label>
      : !page.length ? <Label variant="muted">{filter.empty}</Label>
      : page.map(reading => (
        <Pressable key={reading.id} accessibilityRole="link" style={({ pressed }) => [styles.row, {
          backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.75 : 1,
        }]} onPress={() => openReader(reading.id, reading.kind === 'lab_piece' ? 'lab' : undefined)}>
          <View style={[styles.icon, { backgroundColor: colors.accentSurface }]}>
            <BookOpen size={16} color={colors.accent} />
          </View>
          <View style={styles.rowCopy}>
            <Label numberOfLines={2}>{reading.title}</Label>
            <Label variant="caption">
              {reading.kind === 'lab_piece' ? 'Reading Lab' : reading.origin === 'imported' ? 'Imported' : 'Reading'}
              {reading.isCompleted ? ' · Complete' : ''}
            </Label>
          </View>
          {reading.kind === 'reader_item' && reading.isBookmarked && <Bookmark size={15} color={colors.accent} />}
          <ChevronRight size={16} color={colors.muted} />
        </Pressable>
      ))}
    {(anchors.length > 0 || (readings?.length ?? 0) > pageSize) && <View style={styles.actions}>
      {anchors.length > 0 && <Button label="Previous page" icon={ArrowLeft} variant="ghost" onPress={() => {
        setAnchors(current => current.slice(0, -1));
        onPageChange();
      }} />}
      {(readings?.length ?? 0) > pageSize && page && <Button label="Next page" icon={ArrowRight} iconAfter variant="ghost"
        onPress={() => { setAnchors(current => [...current, page[page.length - 1].id]); onPageChange(); }} />}
    </View>}
    {FEATURES.READING_IMPORT_ENABLED && <ReadingImport open={importOpen} learningProfileId={learningProfileId}
      onClose={() => setImportOpen(false)} onImported={id => {
        setImportOpen(false);
        setFilter(filters[1]);
        setAnchors([]);
        openReader(id);
      }} />}
  </>;
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 4 },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 18, borderWidth: 1 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 60 },
  icon: { height: 32, width: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
});
