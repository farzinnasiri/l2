import { useState } from 'react';
import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight, BookOpen, Bookmark, ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { FEATURES } from '@l2/constants/features';
import { Button, Label, useColors } from '@/components/ui';
import { ReadingImport } from '@/domains/reading/reading-import';

const empty = {
  all: 'Readings you import with + or save from Reading Lab appear here.',
  imports: 'You haven’t imported a reading yet.',
  saved_lab: 'Save a piece in Reading Lab to find it here.',
  bookmarks: 'Bookmark a reading to find it here.',
} as const;
type Filter = keyof typeof empty;
type ReadingId = Id<'digestItems'> | Id<'readingLabPieces'>;
const pageSize = 20;

/** The Readings part of the Library. The screen owns the filter and the import, which sit in its header or dock. */
export function LibraryReadingsTab({ learningProfileId, filter, onFilter, importing, onImporting, onPageChange }: {
  learningProfileId: Id<'learningProfiles'>;
  filter: Filter;
  onFilter: (filter: Filter) => void;
  importing: boolean;
  onImporting: (open: boolean) => void;
  onPageChange: () => void;
}) {
  const router = useRouter();
  const colors = useColors();
  const [anchors, setAnchors] = useState<ReadingId[]>([]);
  const [shownFilter, setShownFilter] = useState(filter);
  if (shownFilter !== filter) { setShownFilter(filter); setAnchors([]); }
  const readings = useQuery(api.domains.reading.library_interface.listLibraryReadings, {
    learningProfileId, filter, limit: pageSize + 1, before: anchors.at(-1),
  });
  const page = readings?.slice(0, pageSize);

  function openReader(id: string, kind?: 'lab') {
    router.push({ pathname: '/reading/[id]', params: { id, kind } });
  }

  return <>
    {!page ? <Label variant="muted">Loading readings…</Label>
      : !page.length ? <View style={styles.empty}>
        <Label variant="muted">{empty[filter]}</Label>
        {filter === 'all' && <View style={styles.actions}>
          <Button label="Open Reading Lab" icon={BookOpen} variant="secondary"
            onPress={() => router.push({ pathname: '/chat', params: { readingLab: '1', fromHome: '1' } })} />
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
    {(anchors.length > 0 || (readings?.length ?? 0) > pageSize) && <View style={styles.actions}>
      {anchors.length > 0 && <Button label="Previous page" icon={ArrowLeft} variant="ghost" onPress={() => {
        setAnchors(current => current.slice(0, -1));
        onPageChange();
      }} />}
      {(readings?.length ?? 0) > pageSize && page && <Button label="Next page" icon={ArrowRight} iconAfter variant="ghost"
        onPress={() => { setAnchors(current => [...current, page[page.length - 1].id]); onPageChange(); }} />}
    </View>}
    {FEATURES.READING_IMPORT_ENABLED && <ReadingImport open={importing} learningProfileId={learningProfileId}
      onClose={() => onImporting(false)} onImported={id => {
        onImporting(false);
        onFilter('imports');
        openReader(id);
      }} />}
  </>;
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  empty: { gap: 12, paddingVertical: 8 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 60 },
  icon: { height: 32, width: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
});
