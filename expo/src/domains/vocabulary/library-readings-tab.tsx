import { useState } from 'react';
import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { BookOpen, Bookmark, ChevronRight, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, useColors } from '@/components/ui';
import { ReadingImport } from '@/domains/reading/reading-import';

const empty = {
  all: 'Readings you import or save from Reading Lab appear here.',
  imports: 'You haven’t imported a reading yet.',
  saved_lab: 'Save a piece in Reading Lab to find it here.',
  bookmarks: 'Bookmark a reading to find it here.',
} as const;
type Filter = keyof typeof empty;
type ReadingId = Id<'digestItems'> | Id<'readingLabPieces'>;
const pageSize = 10;

/** One page of the Library's Readings. The screen keeps the pager in view above the list. */
export function useLibraryReadings(learningProfileId: Id<'learningProfiles'>, filter: Filter) {
  const [anchors, setAnchors] = useState<ReadingId[]>([]);
  const [shownFilter, setShownFilter] = useState(filter);
  if (shownFilter !== filter) { setShownFilter(filter); setAnchors([]); }
  const readings = useQuery(api.domains.reading.library_interface.listLibraryReadings, {
    learningProfileId, filter, limit: pageSize + 1, before: anchors.at(-1),
  });
  const page = readings?.slice(0, pageSize);
  return {
    page,
    index: anchors.length,
    hasNext: (readings?.length ?? 0) > pageSize,
    turn: (next: number) => {
      if (next < anchors.length) setAnchors(current => current.slice(0, next));
      else if (page?.length) setAnchors(current => [...current, page[page.length - 1].id]);
    },
  };
}

/** The Readings part of the Library. The screen owns the filter, the pager and the import, which sit in its header or dock. */
export function LibraryReadingsTab({ learningProfileId, page, filter, onFilter, importing, onImporting }: {
  learningProfileId: Id<'learningProfiles'>;
  page: ReturnType<typeof useLibraryReadings>['page'];
  filter: Filter;
  onFilter: (filter: Filter) => void;
  importing: boolean;
  onImporting: (open: boolean) => void;
}) {
  const router = useRouter();
  const colors = useColors();

  function openReader(id: string, kind?: 'lab') {
    router.push({ pathname: '/reading/[id]', params: { id, kind } });
  }

  return <>
    {!page ? <Label variant="muted">Loading readings…</Label>
      : !page.length ? <View style={styles.empty}>
        <Label variant="muted">{empty[filter]}</Label>
        {(filter === 'all' || filter === 'imports') && <View style={styles.actions}>
          <Button label="Import a reading" icon={Plus} onPress={() => onImporting(true)} />
          {filter === 'all' && <Button label="Open Reading Lab" icon={BookOpen} variant="secondary"
            onPress={() => router.push({ pathname: '/chat', params: { readingLab: '1', fromHome: '1' } })} />}
        </View>}
      </View>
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
    <ReadingImport open={importing} learningProfileId={learningProfileId}
      onClose={() => onImporting(false)} onImported={id => {
        onImporting(false);
        onFilter('imports');
        openReader(id);
      }} />
  </>;
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  empty: { gap: 12, paddingVertical: 8 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 60 },
  icon: { height: 32, width: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
});
