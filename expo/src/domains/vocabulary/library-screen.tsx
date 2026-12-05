import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { BookOpen, ChevronLeft, ChevronRight, Languages, List, Plus, Search, SlidersHorizontal, Sparkle, Star, X } from "lucide-react-native";
import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useConvexAuth, useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@backend/_generated/api";
import type { Doc, Id } from "@backend/_generated/dataModel";
import { FEATURES } from "@backend/platform/features";
import { resolveAdaptivePhrase, type AdaptiveCopyId } from "@/domains/learning-profile/adaptive-copy";
import type { OmnipresentCoachPrompt } from "@backend/domains/coaching/presence/model";
import { captureEverydayJourneyInteraction } from "@/domains/vocabulary/everyday-journey-observability";
import { localDateContext } from "@/platform/local-date";
import { Card, HeaderButton, IconButton, Label, Screen, useColors } from "@/components/ui";
import { ActionMenu } from "@/components/action-menu";
import { CollectionHeader, CollectionPaper } from "@/components/collection-header";
import { useL2 } from "@/shell/l2-provider";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { KeyboardStickyView } from "@/platform/keyboard/keyboard";
import { useBottomChrome } from "@/shell/bottom-chrome";
import { useDockActions, useDocksActions } from "@/shell/coach-dock";
import { openCoachSurface } from "@/domains/coaching/surface-handoff";
import { uiLayout } from "@/theme/layout";
import { duration, easing, enter, exit } from "@/theme/motion";
import { radius, space, type, useLayoutClass } from "@/theme/tokens";
import { ReadingCompanion } from "@/domains/reading/reading-coach";
import { LibraryReadingsTab, useLibraryReadings } from "./library-readings-tab";
import { TermCompanion, TermDeleteSheet } from "./term-actions";
import { TermEditor } from "./term-editor";
import { TermRow } from "./term-row";

export { VocabularyErrorBoundary } from "./vocabulary-controls";

const SECTIONS = [
  { value: "words", label: "Words & phrases", icon: Languages },
  { value: "readings", label: "Readings", icon: BookOpen },
] as const;
type Section = typeof SECTIONS[number]["value"];

// About one screen of rows on a laptop; phones keep scrolling and load more as they go.
const PAGE_SIZE = 10;
const libraryCache = new Map<string, Doc<"terms">[]>();
const LIBRARY_COACH_PROMPTS = [
  { label: "What should I review?", message: "Which visible term should I review first, and why?", quickAction: "terms_prioritize" },
  { label: "Connect these terms", message: "Show me a useful connection among the visible terms.", quickAction: "terms_connect" },
] as const satisfies readonly OmnipresentCoachPrompt[];
const SORT_OPTIONS = [
  { value: "createdAt", label: "Date added", ascending: "oldest first", descending: "newest first" },
  { value: "status", label: "Status", ascending: "lowest status first", descending: "highest status first" },
  { value: "reviewCount", label: "Reviews", ascending: "fewest reviews first", descending: "most reviews first" },
] as const;
const TABS = [
  { value: "all", label: "All", icon: List },
  { value: "favorites", label: "Favorites", icon: Star },
  { value: "everyday", label: "Everyday 1000", icon: Sparkle },
] as const;
type Tab = (typeof TABS)[number]["value"];
type Sort = (typeof SORT_OPTIONS)[number]["value"];
type LibraryFilters = { search: string; sortBy: Sort; sortDir: "asc" | "desc" };
const defaultFilters: LibraryFilters = { search: "", sortBy: "createdAt", sortDir: "desc" };
const filtersByProfile = new Map<Id<"learningProfiles">, LibraryFilters>();


export function LibraryScreen() {
  const { learningProfileId, loading } = useL2();
  const auth = useConvexAuth();
  const params = useLocalSearchParams<{ tab?: string; challengeKey?: string; activity?: string }>();
  const section = !params.activity && params.tab === "readings" ? params.tab : "words";
  // Challenges moved to the Practice tab; older links still arrive here.
  if (params.tab === "challenges") {
    return <Redirect href={{ pathname: "/explore", params: params.challengeKey ? { challengeKey: params.challengeKey } : {} }} />;
  }
  if (loading || auth.isLoading) {
    return <Screen title="Library"><ActivityIndicator accessibilityLabel="Loading Library" /></Screen>;
  }
  if (!learningProfileId || !auth.isAuthenticated) {
    return <Screen title="Library"><Label>Choose a Learning Profile to open your Library.</Label></Screen>;
  }
  return section === "words" ? <TermLibrary key={learningProfileId} learningProfileId={learningProfileId} />
    : <LibraryCollection key={`${learningProfileId}:${section}`} learningProfileId={learningProfileId} section={section} />;
}

function LibraryCollection({ learningProfileId, section }: {
  learningProfileId: Id<"learningProfiles">;
  section: Exclude<Section, "words">;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const focused = useIsFocused();
  const docks = useDocksActions();
  const [filter, setFilter] = useState<ReadingFilter>("all");
  const [importing, setImporting] = useState(false);
  const readings = useLibraryReadings(learningProfileId, filter);
  const ids = <K extends "reader_item" | "lab_piece">(kind: K) => (readings.page ?? []).filter(reading => reading.kind === kind)
    .slice(0, 5).map(reading => reading.id);
  // The coach sees the Readings on this page: Reading Lab pieces when that's what's shown, otherwise the rest.
  const companion = filter === "saved_lab"
    ? { kind: "reading_lab_list" as const, readingLabSessionIds: ids("lab_piece") as Id<"readingLabPieces">[] }
    : { kind: "reading_list" as const, filter: filter === "bookmarks" ? "bookmarked" as const : filter, readingIds: ids("reader_item") as Id<"digestItems">[] };
  useDockActions(FEATURES.READING_IMPORT_ENABLED
    ? [{ key: "import", label: "Import a reading", icon: Plus, onPress: () => setImporting(true) }] : [], docks && focused && !importing);
  return <View style={styles.screen}>
    <CollectionPaper />
    <CollectionHeader title="Library" actions={<>
      <ReadingFilterMenu value={filter} onChange={setFilter} />
      {!docks && FEATURES.READING_IMPORT_ENABLED && <HeaderButton icon={Plus} label="Import a reading" onPress={() => setImporting(true)} />}
    </>} />
    <LibrarySections section={section} />
    {(readings.index > 0 || readings.hasNext) && <View style={[styles.sectionLane, styles.toolbar]}>
      <Pager page={readings.index} hasNext={readings.hasNext}
        onPage={next => { readings.turn(next); scroll.current?.scrollTo({ y: 0, animated: false }); }} />
    </View>}
    <ScrollView ref={scroll} style={styles.screen} keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.collectionContent}>
      <View style={styles.lane}>
        <LibraryReadingsTab learningProfileId={learningProfileId} page={readings.page} filter={filter} onFilter={setFilter}
          importing={importing} onImporting={setImporting} />
      </View>
    </ScrollView>
    <ReadingCompanion learningProfileId={learningProfileId} surface={companion} suspended={importing || !focused} docked />
  </View>;
}

/** Page turns, kept above the list so they stay in reach while it scrolls. */
function Pager({ page, hasNext, onPage }: { page: number; hasNext: boolean; onPage: (page: number) => void }) {
  return <View style={styles.pager}>
    <Label variant="caption" style={styles.pagerLabel}>Page {page + 1}</Label>
    <IconButton icon={ChevronLeft} label="Previous page" disabled={page === 0} onPress={() => onPage(page - 1)} />
    <IconButton icon={ChevronRight} label="Next page" disabled={!hasNext} onPress={() => onPage(page + 1)} />
  </View>;
}

/** The two parts of the Library, as tiles with their icons. */
function LibrarySections({ section }: { section: Section }) {
  const router = useRouter();
  const p = useColors();
  const play = useInteractionSound();
  return <View accessibilityRole="tablist" accessibilityLabel="Library" style={[styles.sectionLane, styles.sections]}>
    {SECTIONS.map(({ value, label, icon: Icon }) => {
      const selected = value === section;
      return <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected }}
        onPress={() => {
          if (selected) return;
          play("interaction.toggle");
          router.setParams({ tab: value, activity: undefined });
        }}
        style={({ pressed }) => [styles.section, {
          backgroundColor: selected ? p.accentSoft : p.card, borderColor: selected ? p.accent + "55" : p.border, opacity: pressed ? .8 : 1,
        }]}>
        <View style={styles.sectionIcon}><Icon size={16} color={selected ? p.accent : p.muted} /></View>
        <Text numberOfLines={1} style={[styles.sectionLabel, { color: selected ? p.onAccentSoft : p.text }]}>{label}</Text>
      </Pressable>;
    })}
  </View>;
}

function TermLibrary({ learningProfileId }: { learningProfileId: Id<"learningProfiles"> }) {
  const router = useRouter();
  const p = useColors();
  const play = useInteractionSound();
  const { profile } = useL2();
  const params = useLocalSearchParams<{ activity?: string; view?: string }>();
  const { wide } = useLayoutClass();
  const focused = useIsFocused();
  const docks = useDocksActions();
  const chrome = useBottomChrome(true);
  const [searching, setSearching] = useState(false);
  const [tab, setTab] = useState<Tab>(() => params.view === "favorites" || params.view === "everyday" ? params.view : "all");
  const [filters, setFilters] = useState(() => filtersByProfile.get(learningProfileId) ?? defaultFilters);
  const { search, sortBy, sortDir } = filters;
  const [querySearch, setQuerySearch] = useState(() => search.trim());

  function changeFilters(patch: Partial<LibraryFilters>) {
    const next = { ...filters, ...patch };
    filtersByProfile.set(learningProfileId, next);
    setFilters(next);
  }
  const [adding, setAdding] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [captureActivity, setCaptureActivity] = useState<Id<"masteryMissions">>();
  const [latestTerm, setLatestTerm] = useState<Doc<"terms"> | null>(null);
  const handledActivity = useRef<string | undefined>(undefined);
  const [pendingDelete, setPendingDelete] = useState<Doc<"terms"> | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null);
  const list = useRef<FlatList<Doc<"terms">>>(null);
  const viewable = useRef<Id<"terms">[]>([]);
  // FlatList requires the same viewability callback for its whole life.
  const trackViewable = useRef(({ viewableItems }: { viewableItems: { item: unknown }[] }) => {
    viewable.current = viewableItems.map(item => (item.item as Doc<"terms">)._id);
  }).current;
  const searchField = useRef<ComponentRef<typeof TextInput>>(null);
  const inFlight = useRef(new Set<Id<"terms">>());
  const [today] = useState(localDateContext);
  const journey = useQuery(api.domains.vocabulary.everyday_journey.get,
    FEATURES.EVERYDAY_1000_ENABLED ? { learningProfileId, localDate: today.localDate } : "skip");
  const everydayEnabled = FEATURES.EVERYDAY_1000_ENABLED && !!journey;
  const activeTab = tab === "everyday" && !everydayEnabled ? "all" : tab;
  const visibleTabs = everydayEnabled ? TABS : TABS.slice(0, 2);
  const { results, status, loadMore } = usePaginatedQuery(api.domains.vocabulary.interface.listPaginated, {
    learningProfileId,
    search: querySearch,
    favoriteOnly: activeTab === "favorites",
    catalogOnly: activeTab === "everyday",
    sortBy,
    sortDir,
  }, { initialNumItems: PAGE_SIZE });
  const update = useMutation(api.domains.vocabulary.interface.update);
  const openActivity = useMutation(api.domains.learning_plan.interface.openActivity);
  const cacheKey = JSON.stringify([learningProfileId, querySearch, activeTab, sortBy, sortDir]);
  const cached = status === "LoadingFirstPage" ? libraryCache.get(cacheKey) : undefined;
  const normalizedSearch = querySearch.toLowerCase();
  const terms = cached ?? results;
  const showLatest = latestTerm && !terms.some(term => term._id === latestTerm._id)
    && (activeTab !== "favorites" || latestTerm.favorite) && (activeTab !== "everyday" || latestTerm.catalogTrack === "everyday_1000")
    && (!normalizedSearch || latestTerm.term.toLowerCase().includes(normalizedSearch)
      || latestTerm.meanings.some(meaning => meaning.translation.toLowerCase().includes(normalizedSearch)));
  const displayTerms = showLatest ? [latestTerm, ...terms] : terms;
  const loading = !cached && !showLatest && status === "LoadingFirstPage";
  // Wide screens page through words like Readings; phones keep scrolling.
  const [paging, setPaging] = useState({ key: cacheKey, page: 0 });
  const page = paging.key === cacheKey ? paging.page : 0;
  const paged = wide;
  const pageStart = page * PAGE_SIZE;
  const shownTerms = paged ? displayTerms.slice(pageStart, pageStart + PAGE_SIZE) : displayTerms;
  const hasNextPage = displayTerms.length > pageStart + PAGE_SIZE || status === "CanLoadMore";
  function turnPage(next: number) {
    if (next > page && displayTerms.length <= (next + 1) * PAGE_SIZE && status === "CanLoadMore") loadMore(PAGE_SIZE);
    setPaging({ key: cacheKey, page: next });
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }

  useEffect(() => {
    if (status !== "LoadingFirstPage" && (results.length || status === "Exhausted")) libraryCache.set(cacheKey, results);
  }, [cacheKey, results, status]);

  useEffect(() => {
    if (!latestTerm) return;
    if (results.some(term => term._id === latestTerm._id)) {
      setLatestTerm(null);
      return;
    }
    const timeout = setTimeout(() => setLatestTerm(null), 5000);
    return () => clearTimeout(timeout);
  }, [latestTerm, results]);

  function copy(id: AdaptiveCopyId) {
    return resolveAdaptivePhrase(id, profile?.learningLanguage ?? "it", profile?.proficiencyLevel ?? 0).text;
  }

  useEffect(() => {
    const timeout = setTimeout(() => setQuerySearch(search.trim()), 250);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [activeTab, querySearch, sortBy, sortDir]);

  useEffect(() => {
    if (params.view === "everyday" || params.view === "favorites") setTab(params.view);
  }, [params.view]);

  useEffect(() => {
    if (!params.activity || handledActivity.current === params.activity) return;
    const activityId = params.activity as Id<"masteryMissions">;
    handledActivity.current = activityId;
    void openActivity({ learningProfileId, activityId }).then(launch => {
      if (handledActivity.current !== activityId) return;
      if (launch.kind !== "capture") throw new Error("The Activity does not open Term capture.");
      setCaptureActivity(activityId);
      setEditorKey(key => key + 1);
      setAdding(true);
    }).catch(() => {
      if (handledActivity.current !== activityId) return;
      setNotice({ message: "Couldn’t open this activity.", error: true });
      play("notification.error");
    });
  }, [learningProfileId, openActivity, params.activity, play]);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(timeout);
  }, [notice]);

  function selectTab(value: Tab) {
    if (value === activeTab) return;
    play("interaction.toggle");
    if (value === "everyday") captureEverydayJourneyInteraction(String(learningProfileId), "library_filter_selected");
    setTab(value);
  }

  function showError(message: string) {
    play("notification.error");
    setNotice({ message, error: true });
  }

  async function change(term: Doc<"terms">, fields: { labels: string[] } | { favorite: boolean }, error: string) {
    if (inFlight.current.has(term._id)) return false;
    inFlight.current.add(term._id);
    try {
      await update({ id: term._id, ...fields });
      return true;
    } catch {
      showError(error);
      return false;
    } finally {
      inFlight.current.delete(term._id);
    }
  }

  function closeAdd() {
    setAdding(false);
    if (params.activity) router.setParams({ activity: undefined });
  }

  function openAdd() {
    setCaptureActivity(undefined);
    setEditorKey(key => key + 1);
    setAdding(true);
  }

  function openCompanion() {
    openCoachSurface(learningProfileId, {
      surface: { kind: "term_library", filter: activeTab === "favorites" ? "favorites" : "all",
        termIds: (viewable.current.length ? viewable.current : displayTerms.slice(0, PAGE_SIZE).map(term => term._id)) },
      contextLabel: "Library",
      placeholder: "Ask about your words…",
      prompts: LIBRARY_COACH_PROMPTS,
    });
  }

  const modalOpen = adding || deleteOpen;
  // Phones put search and add by the thumb, in the dock above the tab bar;
  // wider windows and Android keep them at the top.
  useDockActions([
    { key: "search", label: "Search your words", icon: Search, onPress: () => setSearching(true) },
    { key: "add", label: "Add a word or phrase", icon: Plus, onPress: openAdd },
  ], docks && focused && !searching && !modalOpen);
  const filtered = activeTab !== "all";
  // At the bottom the capsule itself shows focus, in the accent.
  const searchBox = (bottom: boolean) => <View style={[styles.searchBox, bottom && styles.searchBoxDocked,
    { backgroundColor: bottom ? p.card : p.mutedSurface, borderColor: bottom ? p.accent : p.border }]}>
    <Search size={18} color={p.muted} />
    <TextInput ref={searchField} accessibilityLabel="Search your words" placeholder="Search your words" placeholderTextColor={p.muted}
      value={search} onChangeText={value => changeFilters({ search: value })} autoCapitalize="none" autoCorrect={false} autoFocus={bottom}
      returnKeyType="search" clearButtonMode="while-editing"
      style={[styles.search, { color: p.text }, bottom && Platform.OS === "web" && styles.webField]} />
    {!!search && Platform.OS !== "ios" && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={6}
      onPress={() => { changeFilters({ search: "" }); searchField.current?.focus(); }}>
      <X size={16} color={p.muted} />
    </Pressable>}
  </View>;
  const showPager = paged && !loading && (page > 0 || hasNextPage);
  const toolbar = (!docks || showPager) && <View style={[styles.sectionLane, styles.toolbar]}>
    {!docks && searchBox(false)}
    {showPager && <Pager page={page} hasNext={hasNextPage} onPage={turnPage} />}
  </View>;
  const header = <View style={styles.listHeader}>
    {(filtered || (docks && !!search && !searching)) && <View style={styles.activeRow}>
      {filtered && <ActiveFilter label={TABS.find(item => item.value === activeTab)!.label} onClear={() => selectTab("all")} />}
      {docks && !!search && !searching && <ActiveFilter label={`“${search}”`} onClear={() => changeFilters({ search: "" })} />}
    </View>}
    {loading && <View accessibilityRole="progressbar" accessibilityLabel="Loading your words" style={styles.rows}>
      {[0, 1, 2].map(key => <View key={key} style={[styles.skeleton, { backgroundColor: p.mutedSurface }]} />)}
    </View>}
  </View>;

  return (
    <View style={styles.screen}>
      <CollectionPaper />
      <View style={styles.screen} accessibilityElementsHidden={modalOpen} importantForAccessibility={modalOpen ? "no-hide-descendants" : "auto"}>
        <CollectionHeader title="Library" actions={<>
          <WordFilterMenu tabs={visibleTabs} tab={activeTab} onTab={selectTab} sortBy={sortBy} sortDir={sortDir} onSort={changeFilters} />
          {!docks && <HeaderButton icon={Plus} label="Add a word or phrase" onPress={openAdd} />}
        </>} />
        <LibrarySections section="words" />
        {toolbar}
        <Animated.FlatList ref={list} data={loading ? [] : shownTerms} keyExtractor={term => term._id}
          itemLayoutAnimation={rowLayout}
          style={styles.screen} contentContainerStyle={[styles.listContent, searching && { paddingBottom: 96 }]}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentInsetAdjustmentBehavior="automatic"
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          ListHeaderComponent={header}
          ItemSeparatorComponent={RowGap}
          renderItem={({ item: term }) => <View style={styles.row}>
            <TermRow term={term} wide={wide}
              onFavorite={async (item) => {
                if (await change(item, { favorite: !item.favorite }, "Failed to update favorite.")) {
                  play("interaction.toggle");
                  setNotice({ message: item.favorite ? "Removed from favorites" : "Added to favorites", error: false });
                }
              }}
              onDelete={item => { setPendingDelete(item); setDeleteOpen(true); }} />
          </View>}
          onViewableItemsChanged={trackViewable}
          onEndReachedThreshold={0.6}
          onEndReached={() => { if (!paged && status === "CanLoadMore") loadMore(querySearch || activeTab !== "all" ? 60 : PAGE_SIZE); }}
          ListEmptyComponent={loading ? undefined : <View style={styles.empty}>
            {activeTab === "favorites" && <Star size={32} color={p.muted} />}
            <Label variant="heading">{copy(activeTab === "favorites" ? "library.emptyFavoritesTitle" : "library.emptyTermsTitle")}</Label>
            {activeTab === "favorites" && <Label variant="muted" style={{ textAlign: "center" }}>{copy("library.emptyFavoritesBody")}</Label>}
          </View>}
          ListFooterComponent={status === "LoadingMore" && shownTerms.length < PAGE_SIZE ? <ActivityIndicator style={styles.more} color={p.muted} /> : undefined} />
        {!modalOpen && FEATURES.OMNIPRESENT_COACH_AI_ENABLED && (
          <TermCompanion label="Ask L2 about your words" onPress={openCompanion} suspended={searching} />
        )}
        {searching && <KeyboardStickyView offset={{ closed: 0, opened: Platform.OS === "web" ? 0 : chrome }}
          style={[styles.searchDock, { bottom: Platform.OS === "web" ? 0 : chrome }]}>
          {searchBox(true)}
          <Pressable accessibilityRole="button" onPress={() => setSearching(false)} hitSlop={6} style={styles.searchDone}>
            <Label color={p.accent} style={styles.strong}>Done</Label>
          </Pressable>
        </KeyboardStickyView>}
        {notice && <Animated.View entering={enter.rise} exiting={exit.fade} pointerEvents="none"
          accessibilityRole={notice.error ? "alert" : undefined} accessibilityLiveRegion="polite" style={styles.notice}>
          <Card variant="raised" style={styles.noticeCard}>
            <Label color={notice.error ? p.danger : p.text}>{notice.message}</Label>
          </Card>
        </Animated.View>}
      </View>
      <TermDeleteSheet term={pendingDelete} open={deleteOpen} onClose={() => setDeleteOpen(false)}
        onRemoved={message => {
          if (latestTerm?._id === pendingDelete?._id) setLatestTerm(null);
          setNotice({ message, error: false });
        }} />
      <TermEditor key={editorKey} open={adding} learningProfileId={learningProfileId} activityId={captureActivity}
        activityAlreadyOpened={!!captureActivity} onCancel={closeAdd}
        onSave={term => { setLatestTerm(term); closeAdd(); setNotice({ message: "Term added!", error: false }); }} />
    </View>
  );
}

function RowGap() {
  return <View style={styles.rowGap} />;
}

/** Which words to show and in what order, behind one button. */
function WordFilterMenu({ tabs, tab, onTab, sortBy, sortDir, onSort }: {
  tabs: readonly (typeof TABS)[number][]; tab: Tab; onTab: (tab: Tab) => void;
  sortBy: Sort; sortDir: "asc" | "desc"; onSort: (patch: Partial<LibraryFilters>) => void;
}) {
  const selected = SORT_OPTIONS.find(option => option.value === sortBy)!;
  const changed = tab !== "all" || sortBy !== defaultFilters.sortBy || sortDir !== defaultFilters.sortDir;
  return <ActionMenu title="Show and sort" label={`Show and sort. ${tabs.find(item => item.value === tab)?.label}, ${selected.label}`}
    items={[
      ...tabs.map(item => ({ id: `show:${item.value}`, title: item.value === "all" ? "All words" : item.label, checked: item.value === tab,
        sf: item.value === "favorites" ? "star" as const : item.value === "everyday" ? "sparkle" as const : "list.bullet" as const })),
      ...SORT_OPTIONS.map(option => ({ id: `sort:${option.value}`, title: `Sort by ${option.label.toLowerCase()}`, checked: option.value === sortBy })),
      { id: "dir:desc", title: capitalize(selected.descending), checked: sortDir === "desc", sf: "arrow.down" as const },
      { id: "dir:asc", title: capitalize(selected.ascending), checked: sortDir === "asc", sf: "arrow.up" as const },
    ]}
    onSelect={id => {
      const [kind, value] = id.split(":");
      if (kind === "show") onTab(value as Tab);
      else if (kind === "sort") onSort({ sortBy: value as Sort });
      else onSort({ sortDir: value as "asc" | "desc" });
    }}>
    <MenuTrigger changed={changed} />
  </ActionMenu>;
}

type ReadingFilter = "all" | "imports" | "saved_lab" | "bookmarks";
const READING_FILTERS = [
  { value: "all", label: "All readings" }, { value: "imports", label: "Imported" },
  { value: "saved_lab", label: "From Reading Lab" }, { value: "bookmarks", label: "Bookmarked" },
] as const satisfies readonly { value: ReadingFilter; label: string }[];

function ReadingFilterMenu({ value, onChange }: { value: ReadingFilter; onChange: (value: ReadingFilter) => void }) {
  return <ActionMenu title="Show" label={`Show ${READING_FILTERS.find(item => item.value === value)?.label}`}
    items={READING_FILTERS.map(item => ({ id: item.value, title: item.label, checked: item.value === value }))}
    onSelect={id => onChange(id as ReadingFilter)}>
    <MenuTrigger changed={value !== "all"} />
  </ActionMenu>;
}

function MenuTrigger({ changed }: { changed: boolean }) {
  const p = useColors();
  return <View style={[styles.menuTrigger, { borderColor: p.border, backgroundColor: changed ? p.accentSoft : p.card }]}>
    <SlidersHorizontal size={19} color={changed ? p.accent : p.text} />
  </View>;
}

function ActiveFilter({ label, onClear }: { label: string; onClear: () => void }) {
  const p = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} onPress={onClear}
    style={({ pressed }) => [styles.chip, { backgroundColor: p.accentSoft, borderColor: p.accent + "55", opacity: pressed ? .7 : 1 }]}>
    <Text numberOfLines={1} style={[styles.chipLabel, { color: p.accent }]}>{label}</Text>
    <X size={14} color={p.accent} />
  </Pressable>;
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const rowLayout = LinearTransition.duration(duration.ui).easing(easing.inOut);

const styles = StyleSheet.create({
  screen: { flex: 1 },
  lane: { width: "100%", maxWidth: uiLayout.collectionWidth, alignSelf: "center", paddingHorizontal: uiLayout.mobileGutter, paddingTop: space.lg, gap: space.sm },
  collectionContent: { paddingBottom: space.xxl },
  sectionLane: { width: "100%", maxWidth: uiLayout.collectionWidth, alignSelf: "center", paddingHorizontal: uiLayout.mobileGutter, paddingBottom: space.xs },
  listContent: { width: "100%", maxWidth: uiLayout.collectionWidth, alignSelf: "center", paddingBottom: space.xxl },
  listHeader: { gap: space.md, paddingTop: space.md, paddingBottom: space.md },
  sections: { flexDirection: "row", gap: space.sm, paddingTop: space.xs },
  section: { flex: 1, minWidth: 0, minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm,
    paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1 },
  sectionIcon: { alignItems: "center", justifyContent: "center" },
  sectionLabel: { ...type.label, fontSize: 14, flexShrink: 1 },
  activeRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingHorizontal: uiLayout.mobileGutter },
  menuTrigger: { width: 44, height: 44, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  searchBoxDocked: { minHeight: 52, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg },
  searchDock: { position: "absolute", left: uiLayout.mobileGutter, right: uiLayout.mobileGutter, flexDirection: "row", alignItems: "center",
    gap: space.md, paddingBottom: space.sm },
  searchDone: { minHeight: 44, justifyContent: "center" },
  webField: { outlineWidth: 0 } as object,
  strong: { fontFamily: "Inter-SemiBold" },
  chip: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1 },
  chipLabel: { ...type.label, fontSize: 13, lineHeight: 18 },
  searchBox: { flex: 1, minWidth: 0, minHeight: 40, borderRadius: radius.md, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10 },
  search: { ...type.body, flex: 1, minWidth: 0, minHeight: 38, paddingVertical: 0 },
  rows: { gap: space.sm, paddingHorizontal: uiLayout.mobileGutter },
  row: { paddingHorizontal: uiLayout.mobileGutter },
  rowGap: { height: space.sm },
  more: { paddingVertical: space.lg },
  toolbar: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingTop: space.sm, paddingBottom: 0 },
  pager: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 2 },
  pagerLabel: { fontVariant: ["tabular-nums"], marginRight: space.xs },
  skeleton: { height: 76, borderRadius: radius.lg },
  empty: { padding: space.xxl, gap: 10, alignItems: "center" },
  notice: { position: "absolute", alignSelf: "center", bottom: space.xl, maxWidth: "90%" },
  noticeCard: { paddingHorizontal: 14, paddingVertical: space.sm },
});
