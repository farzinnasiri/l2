import { useEffect, useRef, useState, type ComponentProps, type ComponentRef } from "react";
import { ActivityIndicator, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronDown, List, Star, X } from "lucide-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useConvexAuth, useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@backend/_generated/api";
import type { Doc, Id } from "@backend/_generated/dataModel";
import { FEATURES } from "@l2/constants/features";
import { resolveAdaptivePhrase, type AdaptiveCopyId } from "@l2/domains/learning-profile/adaptive-copy";
import type { OmnipresentCoachPrompt } from "@l2/domains/l2-presence/model";
import { captureEverydayJourneyInteraction } from "@l2/domains/vocabulary/client/everyday-journey-observability";
import { localDateContext } from "@l2/platform/local-date";
import { Button, Card, Label, Screen, useColors } from "@/components/ui";
import { CollectionAddButton, CollectionHeader, CollectionPaper, collectionScrollClearance } from "@/components/collection-header";
import { useL2 } from "@/shell/l2-provider";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { openCoachSurface } from "@/domains/coaching/surface-handoff";
import { uiLayout } from "@/theme/layout";
import { LibraryChallengesTab } from "./library-challenges-tab";
import { LibraryReadingsTab } from "./library-readings-tab";
import { TermCompanion, TermDeleteSheet } from "./term-actions";
import { TermEditor } from "./term-editor";
import { TermRow } from "./term-row";

export { VocabularyErrorBoundary } from "./vocabulary-controls";

const SECTIONS = [
  { value: "words", label: "Words & Phrases" },
  { value: "challenges", label: "Challenges" },
  { value: "readings", label: "Readings" },
] as const;
type Section = typeof SECTIONS[number]["value"];

const ITEMS_PER_PAGE = 10;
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
  { value: "everyday", label: "Everyday 1000", icon: List },
] as const;
type Tab = (typeof TABS)[number]["value"];
type Sort = (typeof SORT_OPTIONS)[number]["value"];
type LibraryFilters = { search: string; sortBy: Sort; sortDir: "asc" | "desc" };
const defaultFilters: LibraryFilters = { search: "", sortBy: "createdAt", sortDir: "desc" };
const filtersByProfile = new Map<Id<"learningProfiles">, LibraryFilters>();

type Control = ComponentRef<typeof Pressable>;
type ControlKeyEvent = Parameters<NonNullable<ComponentProps<typeof Pressable>["onKeyDown"]>>[0];
type BlurEvent = Parameters<NonNullable<ComponentProps<typeof View>["onBlur"]>>[0];

export function LibraryScreen() {
  const { learningProfileId, loading } = useL2();
  const auth = useConvexAuth();
  const params = useLocalSearchParams<{ tab?: string; challengeKey?: string; activity?: string }>();
  const section = !params.activity && (params.tab === "challenges" || params.tab === "readings") ? params.tab : "words";
  if (loading || auth.isLoading) {
    return <Screen title="Library"><ActivityIndicator accessibilityLabel="Loading Library" /></Screen>;
  }
  if (!learningProfileId || !auth.isAuthenticated) {
    return <Screen title="Library"><Label>Choose a Learning Profile to open your Library.</Label></Screen>;
  }
  return section === "words" ? <TermLibrary key={learningProfileId} learningProfileId={learningProfileId} />
    : <LibraryCollection key={`${learningProfileId}:${section}`} learningProfileId={learningProfileId}
      section={section} challengeKey={params.challengeKey} />;
}

function LibraryCollection({ learningProfileId, section, challengeKey }: {
  learningProfileId: Id<"learningProfiles">;
  section: Exclude<Section, "words">;
  challengeKey?: string;
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  return <View style={styles.screen}>
    <CollectionPaper />
    <CollectionHeader title="L2" subtitle="Library" />
    <LibrarySections section={section} />
    <ScrollView ref={scroll} style={styles.screen} keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: collectionScrollClearance }}>
      <View style={styles.lane}>
        {section === "challenges" ? <LibraryChallengesTab learningProfileId={learningProfileId} challengeKey={challengeKey} />
          : <LibraryReadingsTab learningProfileId={learningProfileId}
            onPageChange={() => scroll.current?.scrollTo({ y: 0, animated: false })} />}
      </View>
    </ScrollView>
  </View>;
}

function LibrarySections({ section }: { section: Section }) {
  const router = useRouter();
  const p = useColors();
  const play = useInteractionSound();

  function select(value: Section) {
    if (value === section) return;
    play("navigation.tab");
    router.setParams({ tab: value, challengeKey: undefined, activity: undefined });
    if (Platform.OS === "web" && document.activeElement?.getAttribute("role") === "tab") {
      requestAnimationFrame(() => document.getElementById(`library-section-${value}`)?.focus());
    }
  }

  return <View style={styles.sectionLane}>
    <View accessibilityRole="tablist" accessibilityLabel="Library" style={[styles.tabs, styles.sectionTabs, { backgroundColor: p.mutedSurface }]}>
      {SECTIONS.map(({ value, label }, index) => {
        const selected = section === value;
        return <Pressable key={value} nativeID={`library-section-${value}`} accessibilityRole="tab"
          accessibilityState={{ selected }} tabIndex={selected ? 0 : -1}
          style={({ pressed }) => [styles.tab, styles.sectionTab, selected && styles.tabSelected,
            { backgroundColor: selected ? p.background : "transparent", opacity: pressed ? 0.75 : 1 }]}
          {...Platform.OS === "web" && { onKeyDown: (event: ControlKeyEvent) => {
            const last = SECTIONS.length - 1;
            const keys = { ArrowLeft: (index + last) % SECTIONS.length, ArrowRight: (index + 1) % SECTIONS.length, Home: 0, End: last };
            const target = keys[event.nativeEvent.key as keyof typeof keys];
            if (target === undefined) return;
            event.preventDefault();
            select(SECTIONS[target].value);
          } }}
          onPress={() => select(value)}>
          <Text style={[styles.tabLabel, styles.sectionLabel, { color: selected ? p.text : p.muted }]}>{label}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

function TermLibrary({ learningProfileId }: { learningProfileId: Id<"learningProfiles"> }) {
  const router = useRouter();
  const p = useColors();
  const play = useInteractionSound();
  const { profile } = useL2();
  const params = useLocalSearchParams<{ activity?: string; view?: string }>();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const [tab, setTab] = useState<Tab>(() => params.view === "favorites" || params.view === "everyday" ? params.view : "all");
  const [filters, setFilters] = useState(() => filtersByProfile.get(learningProfileId) ?? defaultFilters);
  const { search, sortBy, sortDir } = filters;
  const [querySearch, setQuerySearch] = useState(() => search.trim());

  function changeFilters(patch: Partial<LibraryFilters>) {
    const next = { ...filters, ...patch };
    filtersByProfile.set(learningProfileId, next);
    setFilters(next);
  }
  const [page, setPage] = useState(1);
  const [requestedPage, setRequestedPage] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [captureActivity, setCaptureActivity] = useState<Id<"masteryMissions">>();
  const [latestTerm, setLatestTerm] = useState<Doc<"terms"> | null>(null);
  const handledActivity = useRef<string | undefined>(undefined);
  const [pendingDelete, setPendingDelete] = useState<Doc<"terms"> | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [notice, setNotice] = useState<{ message: string; error: boolean } | null>(null);
  const [visitedResults, setVisitedResults] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const searchField = useRef<ComponentRef<typeof TextInput>>(null);
  const tabs = useRef<Partial<Record<Tab, Control | null>>>({});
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
  }, { initialNumItems: 20 });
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
  const totalPages = Math.max(1, Math.ceil(displayTerms.length / ITEMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const visibleTerms = displayTerms.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  const loading = !cached && !showLatest && (status === "LoadingFirstPage" || (results.length === 0 && status !== "Exhausted"));
  const hasNextPage = currentPage < totalPages || status === "CanLoadMore" || status === "LoadingMore";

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
    setPage(1);
    setRequestedPage(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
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
      setNotice({ message: "Couldn’t open this Learning Activity.", error: true });
      play("notification.error");
    });
  }, [learningProfileId, openActivity, params.activity, play]);

  useEffect(() => {
    if (!loading) setVisitedResults(true);
  }, [loading]);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    const targetItems = (currentPage + (requestedPage ? 1 : 0)) * ITEMS_PER_PAGE;
    if (results.length < targetItems && status === "CanLoadMore") {
      loadMore(querySearch || activeTab !== "all" ? 100 : 20);
    }
  }, [activeTab, currentPage, loadMore, querySearch, requestedPage, results.length, status]);

  useEffect(() => {
    if (!requestedPage) return;
    if (currentPage < totalPages) {
      setPage(currentPage + 1);
      setRequestedPage(false);
      scroll.current?.scrollTo({ y: 0, animated: false });
    } else if (status === "Exhausted") {
      setRequestedPage(false);
    }
  }, [currentPage, requestedPage, status, totalPages]);

  function dismissSort() {
    if (!sortOpen) return;
    play("overlay.close");
    setSortOpen(false);
  }

  function selectTab(value: Tab) {
    dismissSort();
    if (value === activeTab) return;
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

  function showPage(value: number) {
    play(value > currentPage ? "navigation.forward" : "navigation.backward");
    setPage(value);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function closeAdd() {
    setAdding(false);
    if (params.activity) router.setParams({ activity: undefined });
  }

  function openCompanion() {
    openCoachSurface(learningProfileId, {
      surface: { kind: "term_library", filter: activeTab === "favorites" ? "favorites" : "all", termIds: visibleTerms.map(term => term._id) },
      contextLabel: "Library",
      placeholder: "Ask about these terms…",
      prompts: LIBRARY_COACH_PROMPTS,
    });
  }

  const modalOpen = adding || deleteOpen;
  return (
    <View style={styles.screen}>
      <CollectionPaper />
      <View style={styles.screen} accessibilityElementsHidden={modalOpen} importantForAccessibility={modalOpen ? "no-hide-descendants" : "auto"}>
        <CollectionHeader title="L2" subtitle={copy("library.subtitle")} />
        <LibrarySections section="words" />
        <ScrollView ref={scroll} style={styles.screen} keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={dismissSort}
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"} keyboardDismissMode="on-drag"
          contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: collectionScrollClearance }}>
          <View style={styles.lane}>
            <View accessibilityRole="tablist" accessibilityLabel="Library filters" style={[styles.tabs, { backgroundColor: p.mutedSurface }]}>
              {visibleTabs.map(({ value, label, icon: Icon }, index) => {
                const selected = value === activeTab;
                const tight = width < 420 && visibleTabs.length === 3;
                const color = selected ? p.text : p.muted;
                return (
                  <Pressable key={value} ref={node => { tabs.current[value] = node; }}
                    accessibilityRole="tab" aria-selected={selected} tabIndex={selected ? 0 : -1}
                    style={({ pressed }) => [styles.tab, selected && styles.tabSelected, {
                      backgroundColor: selected ? p.background : "transparent", opacity: pressed ? 0.75 : 1,
                    }]}
                    {...Platform.OS === "web" && { onKeyDown: (event: ControlKeyEvent) => {
                      const last = visibleTabs.length - 1;
                      const keys = { ArrowLeft: (index + last) % visibleTabs.length, ArrowRight: (index + 1) % visibleTabs.length, Home: 0, End: last };
                      const target = keys[event.nativeEvent.key as keyof typeof keys];
                      if (target === undefined) return;
                      event.preventDefault();
                      const next = visibleTabs[target].value;
                      selectTab(next);
                      tabs.current[next]?.focus();
                    } }}
                    onPress={() => selectTab(value)}>
                    <Icon size={tight ? 13 : 16} color={color} />
                    <Text numberOfLines={1} style={[styles.tabLabel, { color, fontSize: tight ? 12 : 14 }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={[styles.filters, wide && styles.filtersWide, { borderColor: p.border, backgroundColor: p.card + "80" }]}>
              <View style={[styles.searchBox, wide && styles.searchWide, { backgroundColor: p.background, borderColor: p.input }]}>
                <TextInput ref={searchField} accessibilityLabel="Search Terms" placeholder="Search Terms…" placeholderTextColor={p.muted}
                  onFocus={dismissSort}
                  value={search} onChangeText={value => changeFilters({ search: value })} autoCapitalize="none" autoCorrect={false} returnKeyType="search"
                  style={[styles.search, { color: p.text }]} />
                {!!search && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={4} style={styles.clearSearch}
                  onPress={() => { changeFilters({ search: "" }); searchField.current?.focus(); }}>
                  <X size={16} color={p.muted} />
                </Pressable>}
              </View>
              <LibrarySort sortBy={sortBy} sortDir={sortDir} sortOpen={sortOpen} setSortOpen={setSortOpen}
                onSort={value => changeFilters({ sortBy: value })}
                onDirection={() => changeFilters({ sortDir: sortDir === "asc" ? "desc" : "asc" })}
                onPractice={() => router.push("/practice")} />
            </View>
            <View style={styles.rows}>
              {loading ? (
                <View accessibilityRole="progressbar" accessibilityLabel="Loading Terms" style={styles.rows}>
                  {[0, 1, 2].map(key => <View key={key} style={[styles.skeleton, { backgroundColor: p.mutedSurface }]} />)}
                </View>
              ) : visibleTerms.length ? visibleTerms.map(term => (
                <TermRow key={term._id} term={term} wide={wide} animate={visitedResults} onError={showError}
                  onLabels={(item, labels) => change(item, { labels }, "Could not update labels.")}
                  onFavorite={async (item) => {
                    if (await change(item, { favorite: !item.favorite }, "Failed to update favorite.")) {
                      play("interaction.toggle");
                      setNotice({ message: item.favorite ? "Removed from favorites" : "Added to favorites", error: false });
                    }
                  }}
                  onDelete={item => { setPendingDelete(item); setDeleteOpen(true); }} />
              )) : (
                <View style={styles.empty}>
                  {activeTab === "favorites" && <Star size={32} color={p.muted} />}
                  <Label variant="heading">{copy(activeTab === "favorites" ? "library.emptyFavoritesTitle" : "library.emptyTermsTitle")}</Label>
                  {activeTab === "favorites" && <Label variant="muted" style={{ textAlign: "center" }}>{copy("library.emptyFavoritesBody")}</Label>}
                </View>
              )}
            </View>
            {!loading && (totalPages > 1 || hasNextPage) && (
              <View style={styles.pagination}>
                <Pressable accessibilityRole="button" accessibilityLabel="Previous page" disabled={currentPage === 1}
                  style={[styles.pageButton, { opacity: currentPage === 1 ? 0.45 : 1 }]} onPress={() => showPage(currentPage - 1)}>
                  <ArrowLeft size={16} color={p.text} />
                </Pressable>
                <View accessibilityLiveRegion="polite"><Label style={styles.controlText}>{currentPage} / {totalPages}{status === "Exhausted" ? "" : "+"}</Label></View>
                <Pressable accessibilityRole="button" accessibilityLabel="Next page" disabled={!hasNextPage || requestedPage}
                  style={[styles.pageButton, { opacity: !hasNextPage || requestedPage ? 0.45 : 1 }]} onPress={() => {
                    if (currentPage < totalPages) showPage(currentPage + 1);
                    else setRequestedPage(true);
                  }}>
                  <ArrowRight size={16} color={p.text} />
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>
        {!modalOpen && !sortOpen && FEATURES.OMNIPRESENT_COACH_AI_ENABLED && (
          <TermCompanion label="Ask L2 about these terms" onPress={openCompanion} />
        )}
        <CollectionAddButton label="Add term" right={Math.max(20, (width - 768) / 2 - 80)} bottom={96} iconSize={16} onPress={() => {
          dismissSort();
          setCaptureActivity(undefined);
          setEditorKey(key => key + 1);
          setAdding(true);
        }} />
        {notice && <View pointerEvents="none" accessibilityRole={notice.error ? "alert" : undefined}
          accessibilityLiveRegion="polite" style={styles.notice}>
          <Card variant="raised" style={styles.noticeCard}>
            <Label color={notice.error ? p.danger : p.text}>{notice.message}</Label>
          </Card>
        </View>}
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

function LibrarySort({ sortBy, sortDir, sortOpen, setSortOpen, onSort, onDirection, onPractice }: {
  sortBy: Sort; sortDir: "asc" | "desc"; sortOpen: boolean; setSortOpen: (open: boolean) => void;
  onSort: (sort: Sort) => void; onDirection: () => void; onPractice: () => void;
}) {
  const p = useColors();
  const play = useInteractionSound();
  const trigger = useRef<Control>(null);
  const choices = useRef<Partial<Record<Sort, Control | null>>>({});
  const selected = SORT_OPTIONS.find(option => option.value === sortBy)!;
  const direction = sortDir === "asc" ? selected.ascending : selected.descending;
  const DirectionIcon = sortDir === "asc" ? ArrowUp : ArrowDown;

  function toggle(open: boolean, restoreFocus = false) {
    if (sortOpen === open) return;
    setSortOpen(open);
    play(open ? "overlay.open" : "overlay.close");
    if (restoreFocus) trigger.current?.focus();
  }

  useEffect(() => {
    if (sortOpen && Platform.OS === "web") choices.current[sortBy]?.focus();
  }, [sortBy, sortOpen]);

  useEffect(() => {
    if (!sortOpen || Platform.OS !== "android") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setSortOpen(false);
      play("overlay.close");
      return true;
    });
    return () => back.remove();
  }, [play, setSortOpen, sortOpen]);

  return (
    <View style={styles.sortRow}>
      <View style={styles.sortAnchor}
        {...Platform.OS === "web" && { onBlur: (event: BlurEvent) => {
          const { currentTarget, relatedTarget } = event as unknown as { currentTarget: HTMLElement; relatedTarget: Node | null };
          if (!currentTarget.contains(relatedTarget)) toggle(false);
        } }}>
        <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={`Sort by: ${selected.label}`}
          accessibilityState={{ expanded: sortOpen }} hitSlop={4} onPress={() => toggle(!sortOpen)}
          style={[styles.control, styles.sort, { borderColor: p.input, backgroundColor: p.card }]}>
          <Label style={styles.controlText}>{selected.label}</Label><ChevronDown size={14} color={p.muted} />
        </Pressable>
        {sortOpen && (
          <Card variant="raised" style={styles.sortOptions}>
            {SORT_OPTIONS.map((option, index) => (
              <Pressable key={option.value} ref={node => { choices.current[option.value] = node; }}
                accessibilityRole="radio" accessibilityState={{ checked: sortBy === option.value }}
                style={({ pressed }) => [styles.sortOption, { backgroundColor: pressed ? p.mutedSurface : "transparent" }]}
                {...Platform.OS === "web" && { onKeyDown: (event: ControlKeyEvent) => {
                  if (event.nativeEvent.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    toggle(false, true);
                  }
                  if (event.nativeEvent.key !== "ArrowDown" && event.nativeEvent.key !== "ArrowUp") return;
                  event.preventDefault();
                  const next = (index + SORT_OPTIONS.length + (event.nativeEvent.key === "ArrowDown" ? 1 : -1)) % SORT_OPTIONS.length;
                  choices.current[SORT_OPTIONS[next].value]?.focus();
                } }}
                onPress={() => { onSort(option.value); toggle(false, true); }}>
                <Label style={styles.controlText}>{option.label}</Label>
                {sortBy === option.value && <Check size={14} color={p.accent} />}
              </Pressable>
            ))}
          </Card>
        )}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Sort order: ${direction}`} hitSlop={4} onPress={() => {
        toggle(false);
        onDirection();
      }} style={[styles.control, styles.direction, { borderColor: p.input, backgroundColor: p.background }]}>
        <DirectionIcon size={17} color={p.text} />
      </Pressable>
      <Button label="Practice" variant="secondary" style={styles.practice} onPress={() => {
        toggle(false);
        onPractice();
      }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  lane: { width: "100%", maxWidth: uiLayout.collectionWidth, alignSelf: "center", paddingHorizontal: uiLayout.mobileGutter, paddingTop: 20, gap: 8 },
  tabs: { minHeight: 44, flexDirection: "row", padding: 4, gap: 2, borderRadius: 10, marginBottom: 16 },
  tab: { flex: 1, minWidth: 0, minHeight: 36, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 8, paddingHorizontal: 2 },
  sectionLane: { width: "100%", maxWidth: uiLayout.collectionWidth, alignSelf: "center", paddingHorizontal: uiLayout.mobileGutter, paddingTop: 12 },
  sectionTabs: { marginBottom: 0 },
  sectionTab: { minHeight: 44, paddingHorizontal: 4 },
  sectionLabel: { fontSize: 13, textAlign: "center" },
  tabSelected: { boxShadow: "0 1px 3px #0d10131a, 0 1px 2px #0d101312" },
  tabLabel: { fontFamily: "Inter-SemiBold", flexShrink: 1 },
  filters: { padding: 8, borderWidth: 1, borderRadius: 10, gap: 8, zIndex: 2 },
  filtersWide: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  searchBox: { borderWidth: 1, borderRadius: 8, minHeight: 36, flexDirection: "row", alignItems: "center", boxShadow: "0 1px 2px #0d101313" },
  searchWide: { width: 200 },
  search: { flex: 1, minWidth: 0, paddingHorizontal: 12, minHeight: 34, paddingVertical: 4, fontFamily: "Inter-Regular", fontSize: 14 },
  clearSearch: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  sortRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sortAnchor: { zIndex: 1, flexBasis: 140, flexShrink: 1, minWidth: 100 },
  control: { borderWidth: 1, borderRadius: 8, minHeight: 36, alignItems: "center", boxShadow: "0 1px 2px #0d101313" },
  sort: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 12, gap: 4 },
  controlText: { fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20, flexShrink: 1 },
  direction: { width: 36, justifyContent: "center" },
  practice: { marginLeft: "auto", minHeight: 36, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  sortOptions: { position: "absolute", top: 40, width: 154, padding: 4, gap: 0, borderRadius: 8 },
  sortOption: { flexDirection: "row", minHeight: 40, gap: 4, paddingHorizontal: 8, alignItems: "center", justifyContent: "space-between", borderRadius: 6 },
  rows: { gap: 8 },
  skeleton: { height: 76, borderRadius: 12 },
  empty: { padding: 32, gap: 10, alignItems: "center" },
  pagination: { flexDirection: "row", gap: 14, alignItems: "center", justifyContent: "center", marginTop: 8 },
  pageButton: { minHeight: 44, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center" },
  notice: { position: "absolute", alignSelf: "center", bottom: collectionScrollClearance, maxWidth: "90%" },
  noticeCard: { paddingHorizontal: 14, paddingVertical: 8 },
});
